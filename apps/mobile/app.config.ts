import path from 'path';
import dotenv from 'dotenv';

// Load environment variables from the mobile .env file
dotenv.config({
  path: path.resolve(__dirname, '.env'),
});

export default {
  expo: {
    name: 'mobile',
    scheme: 'waterways',
    slug: 'mobile',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    newArchEnabled: false,

    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff',
    },

    android: {
      package: 'com.waterways.mobile',
      permissions: ['android.permission.RECORD_AUDIO', 'android.permission.INTERNET'],
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#ffffff',
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
    },

    plugins: ['expo-router', './plugins/withAndroidCompatibility.js'],

    experiments: {
      typedRoutes: true,
    },

    extra: {
      eas: {
        projectId: 'b47ea3d1-f5e6-4d5a-b653-bef7b3cb170d',
      },
      router: {
        root: 'src/app',
      },
      // Supabase credentials come from environment variables
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    },
  },
};
