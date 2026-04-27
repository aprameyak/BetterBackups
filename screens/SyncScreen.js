import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { useAppContext } from '../context/AppContext';
import { useSyncEngine } from '../hooks/useSyncEngine';
import SyncStatusCard from '../components/SyncStatusCard';
import ProgressBar from '../components/ProgressBar';

export default function SyncScreen() {
  const { state } = useAppContext();
  const { syncStatus, syncProgress, syncStats, lastSyncAt, startSync } = useSyncEngine();

  const reauthAccounts = state.accounts.filter(a => a.needsReauth);
  const isSyncing = syncStatus === 'syncing';
  const isOffline = syncStatus === 'offline';
  const progressRatio =
    syncProgress.total > 0 ? syncProgress.current / syncProgress.total : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>FreePack</Text>

        {/* Yellow re-auth warning banner */}
        {reauthAccounts.length > 0 && (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>
              ⚠️{' '}
              {reauthAccounts.length === 1
                ? `${reauthAccounts[0].email} needs re-authorization.`
                : `${reauthAccounts.length} accounts need re-authorization.`}{' '}
              Go to Storage to fix.
            </Text>
          </View>
        )}

        {/* Red offline banner */}
        {isOffline && (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineText}>
              No Connection — connect to the internet to sync.
            </Text>
          </View>
        )}

        <SyncStatusCard
          status={syncStatus}
          progress={syncProgress}
          lastSyncAt={lastSyncAt}
        />

        {/* Live progress bar (only during sync) */}
        {isSyncing && (
          <View style={styles.progressSection}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>
                Syncing {syncProgress.current} of {syncProgress.total}
              </Text>
              <Text style={styles.progressPct}>{Math.round(progressRatio * 100)}%</Text>
            </View>
            <ProgressBar progress={progressRatio} height={10} />
          </View>
        )}

        <TouchableOpacity
          style={[styles.syncBtn, isSyncing && styles.syncBtnDisabled]}
          onPress={startSync}
          disabled={isSyncing}
          activeOpacity={0.85}
        >
          <Text style={styles.syncBtnText}>{isSyncing ? 'Syncing…' : 'Sync Now'}</Text>
        </TouchableOpacity>

        {/* Stat pills */}
        <View style={styles.pillRow}>
          <View style={styles.pill}>
            <Text style={styles.pillValue}>{syncStats.duplicatesRemoved}</Text>
            <Text style={styles.pillLabel}>Duplicates{'\n'}removed</Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillValue}>{syncStats.gbSaved}</Text>
            <Text style={styles.pillLabel}>GB{'\n'}backed up</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8f9fa' },
  container: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: '#1f2937', marginBottom: 16 },

  warningBanner: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  warningText: { color: '#92400e', fontSize: 14, fontWeight: '500' },

  offlineBanner: {
    backgroundColor: '#fee2e2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  offlineText: { color: '#991b1b', fontSize: 14, fontWeight: '500' },

  progressSection: { marginBottom: 16 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressLabel: { fontSize: 14, color: '#6b7280' },
  progressPct: { fontSize: 14, color: '#6366f1', fontWeight: '600' },

  syncBtn: {
    backgroundColor: '#6366f1',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#6366f1',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  syncBtnDisabled: { backgroundColor: '#a5b4fc', shadowOpacity: 0 },
  syncBtnText: { color: '#fff', fontSize: 18, fontWeight: '700' },

  pillRow: { flexDirection: 'row', gap: 12 },
  pill: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  pillValue: { fontSize: 28, fontWeight: '800', color: '#1f2937' },
  pillLabel: { fontSize: 12, color: '#6b7280', marginTop: 4, textAlign: 'center' },
});
