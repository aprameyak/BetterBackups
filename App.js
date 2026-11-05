import React, { useEffect } from 'react';
import { View, Text, Alert, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Notifications from 'expo-notifications';

import { AppProvider, useAppContext } from './context/AppContext';
import { useAccounts } from './hooks/useAccounts';
import SyncScreen from './screens/SyncScreen';
import StorageScreen from './screens/StorageScreen';
import SettingsScreen from './screens/SettingsScreen';

const Tab = createBottomTabNavigator();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

// Ask for permissions with plain-English explanations before the system prompt.
async function requestPermissionsSequentially() {
  const { status: mediaStatus } = await MediaLibrary.getPermissionsAsync();
  if (mediaStatus !== 'granted') {
    await new Promise(resolve =>
      Alert.alert(
        'Photo Access',
        'FreePack needs access to your camera roll to back up your photos. Your photos stay on your device — we only read them to upload to your own cloud accounts.',
        [
          {
            text: 'Continue',
            onPress: async () => {
              await MediaLibrary.requestPermissionsAsync();
              resolve();
            },
          },
        ],
        { cancelable: false }
      )
    );
  }

  const { status: notifStatus } = await Notifications.getPermissionsAsync();
  if (notifStatus !== 'granted') {
    await new Promise(resolve =>
      Alert.alert(
        'Notifications (Optional)',
        'FreePack can send you a daily summary of your backup status. You can turn this off at any time in Settings.',
        [
          { text: 'Allow', onPress: async () => { await Notifications.requestPermissionsAsync(); resolve(); } },
          { text: 'Skip', style: 'cancel', onPress: resolve },
        ]
      )
    );
  }
}

function TabIcon({ name, focused }) {
  const icons = { Sync: '☁️', Storage: '💾', Settings: '⚙️' };
  return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{icons[name]}</Text>;
}

function AppNavigator() {
  const { state } = useAppContext();
  const { loadAccounts } = useAccounts();

  useEffect(() => {
    if (state.dbReady) loadAccounts();
  }, [state.dbReady]);

  if (!state.dbReady) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashText}>FreePack</Text>
        <Text style={styles.splashSub}>Setting up…</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
          tabBarActiveTintColor: '#6366f1',
          tabBarInactiveTintColor: '#9ca3af',
          tabBarStyle: { paddingBottom: 4, paddingTop: 4, height: 60 },
          headerShown: false,
        })}
      >
        <Tab.Screen name="Sync" component={SyncScreen} />
        <Tab.Screen name="Storage" component={StorageScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  useEffect(() => {
    requestPermissionsSequentially();
  }, []);

  return (
    <AppProvider>
      <StatusBar style="auto" />
      <AppNavigator />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#6366f1',
  },
  splashText: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: 2,
  },
  splashSub: {
    color: '#c7d2fe',
    fontSize: 14,
    marginTop: 8,
  },
});
