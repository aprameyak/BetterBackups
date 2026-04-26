import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import QuotaBar from './QuotaBar';

const BADGE = { google: 'G', onedrive: 'OD', dropbox: 'DB' };

export default function AccountRow({ account, onRemove }) {
  return (
    <View style={[styles.row, account.needsReauth && styles.rowWarning]}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{BADGE[account.provider] ?? '?'}</Text>
      </View>

      <View style={styles.info}>
        <Text style={styles.email} numberOfLines={1}>{account.email}</Text>
        {account.needsReauth && (
          <Text style={styles.reauthLabel}>Re-authorization needed</Text>
        )}
        <QuotaBar usedBytes={account.usedBytes} totalBytes={account.totalBytes} />
      </View>

      <TouchableOpacity
        style={styles.removeBtn}
        onPress={onRemove}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.removeBtnText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  rowWarning: { borderWidth: 1, borderColor: '#fcd34d' },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#e0e7ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  badgeText: { fontWeight: '700', color: '#6366f1', fontSize: 12 },
  info: { flex: 1 },
  email: { fontSize: 15, fontWeight: '600', color: '#1f2937' },
  reauthLabel: { fontSize: 12, color: '#d97706', marginTop: 2 },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    flexShrink: 0,
  },
  removeBtnText: { color: '#ef4444', fontSize: 14, fontWeight: '700' },
});
