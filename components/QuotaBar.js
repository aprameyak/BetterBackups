import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

function toGB(bytes) {
  return (bytes / (1024 ** 3)).toFixed(1);
}

export default function QuotaBar({ usedBytes = 0, totalBytes = 0 }) {
  const pct = totalBytes > 0 ? Math.min(1, usedBytes / totalBytes) : 0;
  const barColor = pct > 0.9 ? '#ef4444' : pct > 0.7 ? '#f59e0b' : '#6366f1';

  return (
    <View style={styles.container}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
      </View>
      <View style={styles.labels}>
        <Text style={styles.label}>{toGB(usedBytes)} GB used</Text>
        <Text style={styles.label}>{toGB(totalBytes)} GB total</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 8 },
  track: { height: 6, backgroundColor: '#e5e7eb', borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  label: { fontSize: 12, color: '#9ca3af' },
});
