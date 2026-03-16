import Constants from 'expo-constants';
import * as Sentry from '@sentry/react-native';

const dsn =
  Constants.expoConfig?.extra?.EXPO_PUBLIC_SENTRY_DSN ??
  process.env.EXPO_PUBLIC_SENTRY_DSN ??
  null;

if (typeof dsn === 'string' && dsn.length > 0) {
  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    tracesSampleRate: __DEV__ ? 1.0 : 0.1,
    enableNativeFramesTracking: true,
  });
} else {
  console.log('[Sentry] DSN not configured; Sentry is disabled.');
}