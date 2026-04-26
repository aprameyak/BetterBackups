import { useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useAppContext } from '../context/AppContext';
import { getAccounts, upsertAccount, deleteAccount as dbDeleteAccount } from '../lib/db';
import { getGoogleDriveQuota } from '../auth/googleAuth';
import { getOneDriveQuota } from '../auth/oneDriveAuth';
import { getDropboxQuota } from '../auth/dropboxAuth';

export function useAccounts() {
  const { state, dispatch } = useAppContext();

  const loadAccounts = useCallback(async () => {
    const rows = await getAccounts();
    dispatch({
      type: 'SET_ACCOUNTS',
      payload: rows.map(row => ({
        id: row.id,
        provider: row.provider,
        email: row.email,
        usedBytes: row.used_bytes,
        totalBytes: row.total_bytes,
        needsReauth: row.needs_reauth === 1,
        createdAt: row.created_at,
      })),
    });
  }, [dispatch]);

  // Persists account + tokens, then updates state.
  const saveAccount = useCallback(async (account, tokens) => {
    await SecureStore.setItemAsync(`token_${account.id}`, tokens.access_token);
    if (tokens.refresh_token) {
      await SecureStore.setItemAsync(`refresh_${account.id}`, tokens.refresh_token);
    }
    await upsertAccount(account);
    dispatch({ type: 'ADD_ACCOUNT', payload: account });
  }, [dispatch]);

  const removeAccount = useCallback(async (id) => {
    await SecureStore.deleteItemAsync(`token_${id}`).catch(() => {});
    await SecureStore.deleteItemAsync(`refresh_${id}`).catch(() => {});
    await dbDeleteAccount(id);
    dispatch({ type: 'REMOVE_ACCOUNT', payload: id });
  }, [dispatch]);

  // Refreshes used/total bytes for all accounts. Marks accounts as needsReauth on 401.
  const refreshQuotas = useCallback(async () => {
    for (const account of state.accounts) {
      try {
        const token = await SecureStore.getItemAsync(`token_${account.id}`);
        if (!token) continue;

        let quota;
        if (account.provider === 'google') quota = await getGoogleDriveQuota(token);
        else if (account.provider === 'onedrive') quota = await getOneDriveQuota(token);
        else if (account.provider === 'dropbox') quota = await getDropboxQuota(token);

        if (quota) {
          const updated = { ...account, usedBytes: quota.usedBytes, totalBytes: quota.totalBytes };
          await upsertAccount(updated);
          dispatch({ type: 'UPDATE_ACCOUNT', payload: updated });
        }
      } catch (err) {
        if (err.status === 401) {
          await upsertAccount({ ...account, needsReauth: true });
          dispatch({ type: 'UPDATE_ACCOUNT', payload: { id: account.id, needsReauth: true } });
        }
      }
    }
  }, [state.accounts, dispatch]);

  return {
    accounts: state.accounts,
    loadAccounts,
    saveAccount,
    removeAccount,
    refreshQuotas,
  };
}
