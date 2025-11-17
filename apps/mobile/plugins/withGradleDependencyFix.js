const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withGradleDependencyFix(config) {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.contents) {
      // Add configuration to exclude ALL support libraries and force AndroidX versions
      const gradleConfig = `
configurations.all {
    // Exclude ALL legacy Android Support Library modules
    exclude group: 'com.android.support'
    
    resolutionStrategy {
        // Force specific AndroidX versions to avoid conflicts
        force 'androidx.core:core:1.15.0'
        force 'androidx.appcompat:appcompat:1.7.0'
        force 'androidx.fragment:fragment:1.8.5'
        force 'androidx.legacy:legacy-support-v4:1.0.0'
    }
}
`;
      
      // Insert before dependencies block
      config.modResults.contents = config.modResults.contents.replace(
        /dependencies\s*{/,
        `${gradleConfig}\ndependencies {`
      );
    }
    
    return config;
  });
};
