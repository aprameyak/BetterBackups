import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { initDB, getSetting } from '../lib/db';

const AppContext = createContext(null);

const initialState = {
  sync: {
    status: 'idle', // 'idle' | 'syncing' | 'done' | 'error' | 'offline'
    progress: { current: 0, total: 0 },
    stats: { duplicatesRemoved: 0, gbSaved: 0 },
    lastSyncAt: null,
  },
  accounts: [],
  settings: {
    sharpnessThreshold: 80,
    notificationsEnabled: false,
    lastSyncAt: null,
    schemaVersion: 1,
  },
  dbReady: false,
};

function reducer(state, action) {
  switch (action.type) {
    case 'DB_READY':
      return { ...state, dbReady: true };

    case 'SETTINGS_LOADED':
      return { ...state, settings: { ...state.settings, ...action.payload } };

    case 'SET_ACCOUNTS':
      return { ...state, accounts: action.payload };

    case 'ADD_ACCOUNT':
      return {
        ...state,
        accounts: [...state.accounts.filter(a => a.id !== action.payload.id), action.payload],
      };

    case 'REMOVE_ACCOUNT':
      return { ...state, accounts: state.accounts.filter(a => a.id !== action.payload) };

    case 'UPDATE_ACCOUNT':
      return {
        ...state,
        accounts: state.accounts.map(a =>
          a.id === action.payload.id ? { ...a, ...action.payload } : a
        ),
      };

    case 'SYNC_START':
      return {
        ...state,
        sync: {
          ...state.sync,
          status: 'syncing',
          progress: { current: 0, total: action.payload.total },
        },
      };

    case 'SYNC_PROGRESS':
      return {
        ...state,
        sync: {
          ...state.sync,
          progress: { current: action.payload.current, total: action.payload.total },
          stats: action.payload.stats ?? state.sync.stats,
        },
      };

    case 'SYNC_DONE':
      return {
        ...state,
        sync: {
          ...state.sync,
          status: 'done',
          lastSyncAt: action.payload.lastSyncAt,
          stats: action.payload.stats,
        },
      };

    case 'SYNC_ERROR':
      return { ...state, sync: { ...state.sync, status: 'error' } };

    case 'SYNC_OFFLINE':
      return { ...state, sync: { ...state.sync, status: 'offline' } };

    case 'SYNC_IDLE':
      return { ...state, sync: { ...state.sync, status: 'idle' } };

    case 'UPDATE_SETTING':
      return { ...state, settings: { ...state.settings, [action.key]: action.value } };

    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    async function bootstrap() {
      await initDB();
      dispatch({ type: 'DB_READY' });

      const sharpnessThreshold = await getSetting('sharpnessThreshold');
      const notificationsEnabled = await getSetting('notificationsEnabled');
      const lastSyncAt = await getSetting('lastSyncAt');

      dispatch({
        type: 'SETTINGS_LOADED',
        payload: {
          sharpnessThreshold: sharpnessThreshold != null ? Number(sharpnessThreshold) : 80,
          notificationsEnabled: notificationsEnabled === 'true',
          lastSyncAt: lastSyncAt ? Number(lastSyncAt) : null,
        },
      });
    }
    bootstrap();
  }, []);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
}
