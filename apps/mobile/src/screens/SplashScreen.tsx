import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import waterwaysLogo from '../../assets/logo/Waterways Logo.png';
import { useEffect, useState } from 'react';
import { initializeDatabase } from '../database/db';
import { getSession } from '@waterways/shared/src/supabase/auth';
import RippleSplash from '../components/RippleSplash';
import { useRouter } from 'expo-router';
import { ROUTES } from '../constants/routes';
import { performAutoSyncTaskOnce, startNetworkListener } from '../services/NetworkService';
import { updateAndSyncOfflineDataToCurrentUser } from '../services/OfflineService';

const SplashScreen = () => {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    console.log('Splash screen...');

    // Initialize everything on the app start
    (async () => {
      try {
        // Initialize database
        console.log('Initializing database...');
        await initializeDatabase();
        
        // start network listener to auto-sync when connectivity is regained
        console.log('Starting network listener...');
        await startNetworkListener();
        
        // Check for existing user session
        console.log('Checking existing user session...');
        const { data, error } = await getSession();

        if (!isMounted) return;

        if (error) {
          console.error('Session check error:', error);
          setError(`Session error: ${error.message}`);
          return;
        }

        if (data?.session) {
          // Valid session exists -> Navigate to home screen

          // Attempt to update any offline data to the current user and fire auto-sync
          try {
            await updateAndSyncOfflineDataToCurrentUser();
          } catch (syncError) {
            console.warn('Sync error (non-critical):', syncError);
          }

          console.log('Valid session found, navigating to home...');
          router.replace(ROUTES.home);
        } else {
          // No session -> Go to the login screen
          console.log('No valid session, navigating to login...');
          router.replace(ROUTES.login);
        }
      } catch (err) {
        console.error('Unexpected error:', err);
        setError(`Startup error: ${err instanceof Error ? err.message : 'Unknown error'}`);
        // Go to the login screen on error
        if (isMounted) {
          router.replace(ROUTES.login);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <View style={styles.container}>
      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.errorSubtext}>Please check your internet connection and restart the app.</Text>
        </View>
      ) : (
        <RippleSplash source={waterwaysLogo} backgroundColor="#020617" color="#1D4ED8" size={72} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    padding: 20,
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  errorSubtext: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
  },
});

export default SplashScreen;
