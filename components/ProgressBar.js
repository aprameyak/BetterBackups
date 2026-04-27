import React from 'react';
import { View, StyleSheet } from 'react-native';

export default function ProgressBar({ progress = 0, height = 8, color = '#6366f1' }) {
  const pct = Math.min(1, Math.max(0, progress));
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View
        style={[
          styles.fill,
          { width: `${pct * 100}%`, height, borderRadius: height / 2, backgroundColor: color },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: '#e5e7eb', overflow: 'hidden', width: '100%' },
  fill: {},
});
