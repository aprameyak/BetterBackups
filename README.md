# BetterBackups

An Expo app for backing up device files to cloud storage accounts.

## Overview

BetterBackups is a React Native app built with Expo. It signs in to Dropbox, Google and OneDrive accounts, tracks storage quota and sync progress, and uses the device's file system and media library as the source of files to back up. The iOS project is named FreePack.

## Features

- Sign in to Dropbox, Google and OneDrive
- Per-account rows with a storage quota bar
- Sync status card and progress bar
- Access to device files and media through Expo modules
- Notifications through Expo Notifications

## Tech Stack

- **Language:** JavaScript
- **Framework:** React Native, Expo, React Navigation
- **Tools:** expo-auth-session, expo-file-system, expo-media-library, expo-notifications

## Architecture

`App.js` sets up navigation. Provider-specific sign-in lives in `auth/` (`dropboxAuth.js`, `googleAuth.js`, `oneDriveAuth.js`). Shared state is in `context/AppContext.js`, the `useAccounts` and `useSyncEngine` hooks in `hooks/` manage accounts and syncing, and the UI pieces are in `components/`. The `ios/` folder holds the native project.

## Getting Started

### Prerequisites

- Node.js and npm
- Expo tooling and the Expo Go app or a simulator
- OAuth client IDs for the providers you want to use

### Installation

```sh
git clone https://github.com/aprameyak/BetterBackups.git
cd BetterBackups
npm install
```

### Usage

Set `EXPO_PUBLIC_DROPBOX_APP_KEY`, `EXPO_PUBLIC_GOOGLE_CLIENT_ID` and `EXPO_PUBLIC_ONEDRIVE_CLIENT_ID` in your environment, then start the app:

```sh
npm start
```

Use `npm run ios` or `npm run android` to open it on a simulator.

## License

MIT. See [LICENSE](LICENSE).
