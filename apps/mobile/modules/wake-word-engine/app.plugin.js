import { withAndroidManifest } from '@expo/config-plugins';

export default function withWakeWordEngine(config) {
  return withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults.manifest;

    // Ensure permissions array exists
    if (!androidManifest['uses-permission']) {
      androidManifest['uses-permission'] = [];
    }

    // Add RECORD_AUDIO if it doesn't exist
    const hasPermission = androidManifest['uses-permission'].some(
      (p) => p.$['android:name'] === 'android.permission.RECORD_AUDIO'
    );

    if (!hasPermission) {
      androidManifest['uses-permission'].push({
        $: { 'android:name': 'android.permission.RECORD_AUDIO' },
      });
    }

    return config;
  });
};
