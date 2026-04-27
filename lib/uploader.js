import * as Network from 'expo-network';
import * as SecureStore from 'expo-secure-store';
import { uploadToGoogle } from '../auth/googleAuth';
import { uploadToOneDrive } from '../auth/oneDriveAuth';
import { uploadToDropbox } from '../auth/dropboxAuth';
import { upsertPhoto } from './db';

const MAX_RETRIES = 3;
const BASE_BACKOFF_MS = 1000;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export async function checkConnectivity() {
  const state = await Network.getNetworkStateAsync();
  return !!(state.isConnected && state.isInternetReachable);
}

async function dispatchUpload(photo, account, token) {
  switch (account.provider) {
    case 'google':
      return uploadToGoogle(token, photo.uri, photo.filename || `${photo.id}.jpg`);
    case 'onedrive':
      return uploadToOneDrive(token, photo.uri, photo.filename || `${photo.id}.jpg`);
    case 'dropbox':
      return uploadToDropbox(token, photo.uri, photo.filename || `${photo.id}.jpg`);
    default:
      throw new Error('Unknown provider: ' + account.provider);
  }
}

// Upload a single photo with exponential backoff. Returns { success, needsReauth, error }.
export async function uploadWithRetry(photo, account) {
  const token = await SecureStore.getItemAsync(`token_${account.id}`);
  if (!token) return { success: false, error: new Error('No token stored for account') };

  let lastError;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      await dispatchUpload(photo, account, token);
      await upsertPhoto({ ...photo, status: 'uploaded', uploadedAt: Date.now(), accountId: account.id });
      return { success: true };
    } catch (err) {
      lastError = err;
      if (err.status === 401) {
        return { success: false, needsReauth: true, error: err };
      }
      if (attempt < MAX_RETRIES - 1) {
        await sleep(BASE_BACKOFF_MS * Math.pow(2, attempt));
      }
    }
  }

  await upsertPhoto({ ...photo, status: 'failed' });
  return { success: false, error: lastError };
}

// Upload all assigned {photo, account} pairs.
// Calls onProgress({ current, total, uploaded, failed }) after each file.
// Returns { offline, uploaded, failed, needsReauth: [accountId] }.
export async function uploadBatch(assignments, onProgress) {
  const connected = await checkConnectivity();
  if (!connected) return { offline: true, uploaded: 0, failed: 0, needsReauth: [] };

  let uploaded = 0;
  let failed = 0;
  const needsReauth = [];

  for (let i = 0; i < assignments.length; i++) {
    // Re-check connectivity every 10 uploads to catch mid-sync drops.
    if (i > 0 && i % 10 === 0) {
      const stillConnected = await checkConnectivity();
      if (!stillConnected) {
        return { offline: true, uploaded, failed, needsReauth };
      }
    }

    const { photo, account } = assignments[i];
    const result = await uploadWithRetry(photo, account);

    if (result.success) {
      uploaded++;
    } else {
      failed++;
      if (result.needsReauth && !needsReauth.includes(account.id)) {
        needsReauth.push(account.id);
      }
    }

    onProgress?.({ current: i + 1, total: assignments.length, uploaded, failed });
  }

  return { offline: false, uploaded, failed, needsReauth };
}
