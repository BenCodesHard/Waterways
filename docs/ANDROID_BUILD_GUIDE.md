# Android Build and Deploy Guide

This guide explains how to build the Android APK for the Waterways mobile app, install it on your phone, and start the Expo development server.

## Prerequisites
- Android SDK installed and configured
- ADB (Android Debug Bridge) installed and phone connected via USB with USB debugging enabled
- Node.js and npm installed

## Building the APK
1. Navigate to the mobile app directory:
   ```
   cd apps/mobile/android
   ```

2. Build the debug APK:
   ```
   .\gradlew.bat assembleDebug
   ```
   The APK will be generated at `app/build/outputs/apk/debug/app-debug.apk`

## Installing on Phone
1. Ensure your phone is connected and USB debugging is enabled
2. Install the APK:
   ```
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```

## Starting Expo Dev Server
1. From the project root directory:
   ```
   npm run mobile
   ```
   This starts the Expo development server for live reloading during development.

## Notes
- For production builds, use EAS Build: `eas build --profile production --platform android`
- Make sure to clean the build if needed: `.\gradlew.bat clean`
- If you encounter issues, check that all dependencies are installed with `npm install`
