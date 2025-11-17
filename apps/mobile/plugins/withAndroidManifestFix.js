const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withAndroidManifestFix(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;

    // Add tools namespace if not present
    if (!androidManifest.manifest.$) {
      androidManifest.manifest.$ = {};
    }
    
    androidManifest.manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    
    // Add appComponentFactory with tools:replace to application element
    // This fixes AndroidX migration issues with legacy support libraries
    if (androidManifest.manifest.application && androidManifest.manifest.application[0]) {
      if (!androidManifest.manifest.application[0].$) {
        androidManifest.manifest.application[0].$ = {};
      }
      
      // Set the appComponentFactory value explicitly to the AndroidX version
      // This is required when using tools:replace - you MUST provide a value
      androidManifest.manifest.application[0].$['android:appComponentFactory'] = 'androidx.core.app.CoreComponentFactory';
      
      // Only replace appComponentFactory to resolve conflicts with legacy libraries
      androidManifest.manifest.application[0].$['tools:replace'] = 'android:appComponentFactory';
    }
    
    return config;
  });
};
