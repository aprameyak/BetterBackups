import React, { useState } from 'react';
import {
  View,
  Text,
  Switch,
  TouchableOpacity,
  Alert,
  ScrollView,
  SafeAreaView,
  StyleSheet,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { useAppContext } from '../context/AppContext';
import { setSetting, clearLocalIndex } from '../lib/db';

const HOW_IT_WORKS = `FreePack reads your camera roll and finds photos added since your last sync.

Each photo is checked for sharpness — blurry shots below your threshold are skipped. Duplicate photos are detected by hashing a tiny thumbnail so you never upload the same image twice.

Clean photos are distributed across your connected cloud accounts, spreading the load to make the most of each provider's free storage tier.

Your OAuth tokens are stored only on-device in the secure enclave. No data passes through a FreePack server — everything goes directly from your phone to the cloud accounts you own.`;

export default function SettingsScreen() {
  const { state, dispatch } = useAppContext();
  const { sharpnessThreshold, notificationsEnabled } = state.settings;
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  async function handleSharpnessChange(value) {
    const rounded = Math.round(value);
    dispatch({ type: 'UPDATE_SETTING', key: 'sharpnessThreshold', value: rounded });
    await setSetting('sharpnessThreshold', String(rounded));
  }

  async function handleNotificationsToggle(value) {
    dispatch({ type: 'UPDATE_SETTING', key: 'notificationsEnabled', value });
    await setSetting('notificationsEnabled', String(value));
  }

  function handleClearIndex() {
    Alert.alert(
      'Clear Local Index',
      "This deletes FreePack's record of which photos have been backed up. Your cloud copies are not deleted. The next sync will re-scan all photos.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await clearLocalIndex();
            dispatch({ type: 'SYNC_IDLE' });
            Alert.alert('Done', 'Local index cleared. Next sync will start fresh.');
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Settings</Text>

        {/* Sharpness threshold slider */}
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Sharpness Threshold</Text>
            <Text style={styles.valueLabel}>{sharpnessThreshold}</Text>
          </View>
          <Text style={styles.hint}>
            Skip blurry photos below this score. 0 = keep all, 100 = sharpest only. Default: 80.
          </Text>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={100}
            step={1}
            value={sharpnessThreshold}
            onSlidingComplete={handleSharpnessChange}
            minimumTrackTintColor="#6366f1"
            maximumTrackTintColor="#e5e7eb"
            thumbTintColor="#6366f1"
          />
          <View style={styles.sliderEnds}>
            <Text style={styles.sliderEnd}>0</Text>
            <Text style={styles.sliderEnd}>100</Text>
          </View>
        </View>

        {/* Daily notification toggle */}
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Daily Backup Notification</Text>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleNotificationsToggle}
              trackColor={{ false: '#e5e7eb', true: '#6366f1' }}
              thumbColor="#fff"
            />
          </View>
          <Text style={styles.hint}>
            Receive a daily summary of your backup status.
          </Text>
        </View>

        {/* Clear local index */}
        <TouchableOpacity style={[styles.card, styles.dangerCard]} onPress={handleClearIndex}>
          <Text style={styles.dangerLabel}>Clear Local Index</Text>
          <Text style={styles.hint}>
            Resets FreePack's photo tracking. Cloud copies are not deleted.
          </Text>
        </TouchableOpacity>

        {/* How It Works expandable */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => setHowItWorksOpen(o => !o)}
          activeOpacity={0.8}
        >
          <View style={styles.row}>
            <Text style={styles.label}>How It Works</Text>
            <Text style={styles.chevron}>{howItWorksOpen ? '▲' : '▼'}</Text>
          </View>
          {howItWorksOpen && (
            <Text style={styles.body}>{HOW_IT_WORKS}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8f9fa' },
  container: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', color: '#1f2937', marginBottom: 16 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  dangerCard: { borderWidth: 1, borderColor: '#fecaca' },

  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 16, fontWeight: '600', color: '#1f2937', flex: 1 },
  dangerLabel: { fontSize: 16, fontWeight: '600', color: '#dc2626' },
  valueLabel: { fontSize: 16, fontWeight: '700', color: '#6366f1' },
  hint: { fontSize: 13, color: '#9ca3af', marginTop: 4, lineHeight: 18 },

  slider: { marginTop: 12 },
  sliderEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  sliderEnd: { fontSize: 12, color: '#9ca3af' },

  chevron: { fontSize: 14, color: '#9ca3af', marginLeft: 8 },
  body: { marginTop: 12, fontSize: 14, color: '#4b5563', lineHeight: 22 },
});
