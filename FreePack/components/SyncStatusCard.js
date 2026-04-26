import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

function formatDate(ts) {
  if (!ts) return 'Never';
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_CONFIG = {
  syncing: { bg: '#e0e7ff', headline: null, sub: 'Backing up your photos…' },
  done:    { bg: '#d1fae5', headline: null, sub: null },
  error:   { bg: '#fee2e2', headline: 'Sync failed', sub: 'Tap Sync Now to try again.' },
  offline: { bg: '#fef3c7', headline: 'No Connection', sub: 'Connect to the internet to sync.' },
  idle:    { bg: '#f9fafb', headline: null, sub: 'Tap Sync Now to start.' },
};

export default function SyncStatusCard({ status, progress, lastSyncAt, totalBacked }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.idle;

  let headline = cfg.headline;
  let sub = cfg.sub;

  if (status === 'syncing') {
    headline = `Syncing ${progress.current} of ${progress.total}`;
  } else if (status === 'done') {
    headline = `${totalBacked ?? progress.total} photos backed up`;
    sub = `Last sync: ${formatDate(lastSyncAt)}`;
  } else if (status === 'idle' && lastSyncAt) {
    headline = `Last sync: ${formatDate(lastSyncAt)}`;
  } else if (!headline) {
    headline = 'Not synced yet';
  }

  return (
    <View style={[styles.card, { backgroundColor: cfg.bg }]}>
      <Text style={styles.headline}>{headline}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 32,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  headline: { fontSize: 24, fontWeight: '800', color: '#1f2937', textAlign: 'center' },
  sub: { fontSize: 14, color: '#6b7280', marginTop: 8, textAlign: 'center' },
});
