import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  StyleSheet,
} from 'react-native';
import * as AuthSession from 'expo-auth-session';
import { useAppContext } from '../context/AppContext';
import { useAccounts } from '../hooks/useAccounts';
import AccountRow from '../components/AccountRow';
import { useGoogleAuth, exchangeGoogleCode, getGoogleProfile, getGoogleDriveQuota } from '../auth/googleAuth';
import { useOneDriveAuth, exchangeOneDriveCode, getOneDriveProfile, getOneDriveQuota } from '../auth/oneDriveAuth';
import { useDropboxAuth, exchangeDropboxCode, getDropboxProfile, getDropboxQuota } from '../auth/dropboxAuth';

const PROVIDERS = ['google', 'onedrive', 'dropbox'];
const PROVIDER_LABELS = { google: 'Google Drive', onedrive: 'OneDrive', dropbox: 'Dropbox' };

function toGB(bytes) {
  return (bytes / (1024 ** 3)).toFixed(1);
}

export default function StorageScreen() {
  const { state } = useAppContext();
  const { saveAccount, removeAccount } = useAccounts();
  const [connecting, setConnecting] = useState(null);

  const googleAuth = useGoogleAuth();
  const oneDriveAuth = useOneDriveAuth();
  const dropboxAuth = useDropboxAuth();

  const byProvider = PROVIDERS.reduce((map, p) => {
    map[p] = state.accounts.filter(a => a.provider === p);
    return map;
  }, {});

  const totalFreeBytes = state.accounts.reduce(
    (sum, a) => sum + Math.max(0, (a.totalBytes ?? 0) - (a.usedBytes ?? 0)),
    0
  );

  const handleAdd = useCallback(async (provider) => {
    setConnecting(provider);
    try {
      if (provider === 'google') {
        const result = await googleAuth.promptAsync();
        if (result.type !== 'success') return;
        const tokens = await exchangeGoogleCode(result.params.code, googleAuth.redirectUri);
        const profile = await getGoogleProfile(tokens.access_token);
        const quota = await getGoogleDriveQuota(tokens.access_token);
        await saveAccount(
          {
            id: `google_${profile.id}`,
            provider: 'google',
            email: profile.email,
            usedBytes: quota.usedBytes,
            totalBytes: quota.totalBytes,
            needsReauth: false,
            createdAt: Date.now(),
          },
          tokens
        );
      } else if (provider === 'onedrive') {
        const result = await oneDriveAuth.promptAsync();
        if (result.type !== 'success') return;
        const tokens = await exchangeOneDriveCode(result.params.code, oneDriveAuth.redirectUri);
        const profile = await getOneDriveProfile(tokens.access_token);
        const quota = await getOneDriveQuota(tokens.access_token);
        await saveAccount(
          {
            id: `onedrive_${Date.now()}`,
            provider: 'onedrive',
            email: profile.email,
            usedBytes: quota.usedBytes,
            totalBytes: quota.totalBytes,
            needsReauth: false,
            createdAt: Date.now(),
          },
          tokens
        );
      } else if (provider === 'dropbox') {
        const result = await dropboxAuth.promptAsync();
        if (result.type !== 'success') return;
        const tokens = await exchangeDropboxCode(
          result.params.code,
          dropboxAuth.redirectUri,
          dropboxAuth.request?.codeVerifier
        );
        const profile = await getDropboxProfile(tokens.access_token);
        const quota = await getDropboxQuota(tokens.access_token);
        await saveAccount(
          {
            id: `dropbox_${Date.now()}`,
            provider: 'dropbox',
            email: profile.email,
            usedBytes: quota.usedBytes,
            totalBytes: quota.totalBytes,
            needsReauth: false,
            createdAt: Date.now(),
          },
          tokens
        );
      }
    } catch (err) {
      Alert.alert('Connection Failed', err.message ?? 'Unknown error');
    } finally {
      setConnecting(null);
    }
  }, [googleAuth, oneDriveAuth, dropboxAuth, saveAccount]);

  const handleRemove = useCallback((account) => {
    Alert.alert(
      'Remove Account',
      `Remove ${account.email}?\n\nPhotos already backed up will remain in the cloud.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeAccount(account.id) },
      ]
    );
  }, [removeAccount]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Storage</Text>

        {/* Total free storage summary card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total Free Storage</Text>
          <Text style={styles.summaryValue}>{toGB(totalFreeBytes)} GB</Text>
          <Text style={styles.summarySubLabel}>
            across {state.accounts.length} account{state.accounts.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {PROVIDERS.map(provider => (
          <View key={provider} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>{PROVIDER_LABELS[provider]}</Text>
              <TouchableOpacity
                style={[styles.addBtn, connecting === provider && styles.addBtnDisabled]}
                onPress={() => handleAdd(provider)}
                disabled={!!connecting}
              >
                <Text style={styles.addBtnText}>
                  {connecting === provider ? 'Connecting…' : '+ Add Account'}
                </Text>
              </TouchableOpacity>
            </View>

            {byProvider[provider].length === 0 ? (
              <Text style={styles.empty}>No {PROVIDER_LABELS[provider]} accounts connected.</Text>
            ) : (
              byProvider[provider].map(account => (
                <AccountRow
                  key={account.id}
                  account={account}
                  onRemove={() => handleRemove(account)}
                />
              ))
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8f9fa' },
  container: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: '#1f2937', marginBottom: 16 },

  summaryCard: {
    backgroundColor: '#6366f1',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    alignItems: 'center',
    shadowColor: '#6366f1',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  summaryLabel: { color: '#e0e7ff', fontSize: 14, fontWeight: '500' },
  summaryValue: { color: '#fff', fontSize: 44, fontWeight: '800', marginVertical: 4 },
  summarySubLabel: { color: '#c7d2fe', fontSize: 13 },

  section: { marginBottom: 24 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionLabel: { fontSize: 17, fontWeight: '700', color: '#1f2937' },

  addBtn: {
    backgroundColor: '#e0e7ff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  addBtnDisabled: { backgroundColor: '#f3f4f6' },
  addBtnText: { color: '#6366f1', fontSize: 14, fontWeight: '600' },

  empty: { color: '#9ca3af', fontSize: 14, paddingVertical: 8 },
});
