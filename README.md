# BetterBackups

![React Native](https://img.shields.io/badge/React_Native-20232A?logo=react&logoColor=61DAFB&style=for-the-badge)
![Expo](https://img.shields.io/badge/Expo-000020?logo=expo&logoColor=white&style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black&style=for-the-badge)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white&style=for-the-badge)

## About

**BetterBackups** is a cross-platform mobile app built with **React Native** and **Expo** that simplifies backing up your photos and files to multiple cloud storage providers at once. It supports **Dropbox**, **Google Drive**, and **OneDrive** through a unified interface, with deduplication and sync status tracking built in.

## Features

- Multi-provider cloud backup supporting Dropbox, Google Drive, and OneDrive
- Deduplication engine to avoid uploading files that already exist in the cloud
- Real-time sync progress tracking with per-provider status cards
- Storage quota visualization across all connected accounts
- Secure OAuth authentication for each cloud provider
- Local SQLite database for tracking sync state and file history
- Push notifications via Expo for sync completion and errors

## Technology Stack

- **Mobile**: React Native, Expo
- **Storage Providers**: Dropbox API, Google Drive API, OneDrive API
- **Local Storage**: SQLite (expo-sqlite), Expo Secure Store
- **Auth**: Expo Auth Session, Expo Web Browser
