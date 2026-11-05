import { useCallback } from 'react';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useAppContext } from '../context/AppContext';
import { useAccounts } from './useAccounts';
import { isDuplicate, computeSharpness } from '../lib/dedup';
import { distributeUploads } from '../lib/router';
import { uploadBatch, checkConnectivity } from '../lib/uploader';
import { setSetting, getUploadedStats, upsertPhoto } from '../lib/db';

const PAGE_SIZE = 50;

export function useSyncEngine() {
  const { state, dispatch } = useAppContext();
  const { accounts, refreshQuotas } = useAccounts();

  // Reads photos from the camera roll created after lastSyncAt.
  async function fetchNewPhotos(lastSyncAt) {
    const createdAfter = lastSyncAt ? new Date(lastSyncAt) : new Date(0);
    const allAssets = [];
    let after;
    let hasMore = true;

    while (hasMore) {
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: MediaLibrary.MediaType.photo,
        createdAfter,
        first: PAGE_SIZE,
        after,
        sortBy: [[MediaLibrary.SortBy.creationTime, true]],
      });
      allAssets.push(...page.assets);
      hasMore = page.hasNextPage;
      after = page.endCursor;
    }

    return allAssets;
  }

  const startSync = useCallback(async () => {
    if (state.sync.status === 'syncing') return;

    const connected = await checkConnectivity();
    if (!connected) {
      dispatch({ type: 'SYNC_OFFLINE' });
      return;
    }

    const activeAccounts = accounts.filter(a => !a.needsReauth);
    if (!activeAccounts.length) {
      dispatch({ type: 'SYNC_ERROR' });
      return;
    }

    const assets = await fetchNewPhotos(state.settings.lastSyncAt);

    if (!assets.length) {
      const now = Date.now();
      await setSetting('lastSyncAt', String(now));
      dispatch({ type: 'UPDATE_SETTING', key: 'lastSyncAt', value: now });
      dispatch({
        type: 'SYNC_DONE',
        payload: { lastSyncAt: now, stats: state.sync.stats },
      });
      return;
    }

    dispatch({ type: 'SYNC_START', payload: { total: assets.length } });

    const threshold = state.settings.sharpnessThreshold;
    const photosToUpload = [];
    let duplicatesRemoved = 0;

    for (let i = 0; i < assets.length; i++) {
      const asset = assets[i];
      const info = await MediaLibrary.getAssetInfoAsync(asset.id);
      const uri = info.localUri || asset.uri;

      // Sharpness gate.
      const sharpness = await computeSharpness(uri);
      if (sharpness < threshold) {
        duplicatesRemoved++;
        dispatch({
          type: 'SYNC_PROGRESS',
          payload: {
            current: i + 1,
            total: assets.length,
            stats: { duplicatesRemoved, gbSaved: state.sync.stats.gbSaved },
          },
        });
        continue;
      }

      // Dedup gate.
      const dup = await isDuplicate(uri, asset.id);
      if (dup) {
        duplicatesRemoved++;
        dispatch({
          type: 'SYNC_PROGRESS',
          payload: {
            current: i + 1,
            total: assets.length,
            stats: { duplicatesRemoved, gbSaved: state.sync.stats.gbSaved },
          },
        });
        continue;
      }

      const photo = {
        id: asset.id,
        uri,
        filename: asset.filename,
        sizeBytes: asset.fileSize ?? 0,
        createdAt: asset.creationTime,
        sharpnessScore: sharpness,
      };
      await upsertPhoto({ ...photo, status: 'pending' });
      photosToUpload.push(photo);
    }

    const { assignments } = distributeUploads(photosToUpload, activeAccounts);

    if (!assignments.length) {
      const now = Date.now();
      await setSetting('lastSyncAt', String(now));
      dispatch({ type: 'UPDATE_SETTING', key: 'lastSyncAt', value: now });
      dispatch({
        type: 'SYNC_DONE',
        payload: { lastSyncAt: now, stats: { duplicatesRemoved, gbSaved: 0 } },
      });
      return;
    }

    const result = await uploadBatch(assignments, ({ current, total }) => {
      dispatch({
        type: 'SYNC_PROGRESS',
        payload: { current, total, stats: { duplicatesRemoved, gbSaved: state.sync.stats.gbSaved } },
      });
    });

    if (result.offline) {
      dispatch({ type: 'SYNC_OFFLINE' });
      return;
    }

    for (const id of result.needsReauth) {
      dispatch({ type: 'UPDATE_ACCOUNT', payload: { id, needsReauth: true } });
    }

    const uploadedStats = await getUploadedStats();
    const gbSaved = parseFloat((uploadedStats.totalBytes / (1024 ** 3)).toFixed(2));
    const now = Date.now();

    await setSetting('lastSyncAt', String(now));
    dispatch({ type: 'UPDATE_SETTING', key: 'lastSyncAt', value: now });

    await refreshQuotas();

    dispatch({
      type: 'SYNC_DONE',
      payload: { lastSyncAt: now, stats: { duplicatesRemoved, gbSaved } },
    });
  }, [state, accounts, dispatch, refreshQuotas]);

  return {
    syncStatus: state.sync.status,
    syncProgress: state.sync.progress,
    syncStats: state.sync.stats,
    lastSyncAt: state.sync.lastSyncAt ?? state.settings.lastSyncAt,
    startSync,
  };
}
