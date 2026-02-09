import { useEffect, useRef } from 'react';
import { Platform, PermissionsAndroid } from 'react-native';
import type { EventSubscription } from 'expo-modules-core';
import WakeWordEngine from './WakeWordEngineModule';

/**
 * React hook that starts listening for the "hey wade" wake word.
 *
 * Now accepts an optional `enabled` parameter - if false, won't start listening.
 * This allows the parent component to control when listening starts based on permission state.
 *
 * Calls `callback` with the detection confidence each time the wake word
 * is recognised. Automatically starts / stops the native audio pipeline
 * on mount / unmount.
 */
export function useWakeWord(callback: (confidence: number) => void, enabled = true) {
  const callbackRef = useRef(callback);
  const enabledRef = useRef(enabled);

  console.log(`🎯 [useWakeWord] Hook initialized - enabled: ${enabled}`);

  useEffect(() => {
    callbackRef.current = callback;
    console.log('🔄 [useWakeWord] Callback updated');
  }, [callback]);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      console.log('⏸️ [useWakeWord] Skipping initialization - hook is disabled');
      return;
    }

    let subscription: EventSubscription | undefined;
    let scoresSubscription: EventSubscription | undefined;
    let debugSubscription: EventSubscription | undefined;
    let isMounted = true;
    let isListening = false;

    const start = async () => {
      try {
        console.log('🎧 [useWakeWord] Checking audio permissions...');
        
        // Use native Android permissions on Android platform
        if (Platform.OS === 'android') {
          const hasPermission = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
          );
          
          if (!hasPermission) {
            console.error('❌ [useWakeWord] RECORD_AUDIO permission not granted - cannot start');
            console.error('❌ [useWakeWord] Permission should be requested by parent component first');
            return;
          }
          
          console.log('✅ [useWakeWord] RECORD_AUDIO permission is granted');
          
          // CRITICAL: Wait for Android to fully propagate permission to native layer
          // Without this delay, the native module may still see permission as denied
          console.log('⏳ [useWakeWord] Waiting 500ms for Android permission propagation...');
          await new Promise(resolve => setTimeout(resolve, 500));
          console.log('✅ [useWakeWord] Permission propagation delay complete');
        }

        if (!isMounted || !enabledRef.current) {
          console.log('⏸️ [useWakeWord] Component unmounted or disabled before starting');
          return;
        }

        console.log('🎧 [useWakeWord] Setting up event listener...');

        subscription = WakeWordEngine.addListener('onWakeWordDetected', (event) => {
          console.log(
            `🔔 [useWakeWord] Event received from native module! Confidence: ${event.confidence}`
          );
          if (enabledRef.current) {
            callbackRef.current(event.confidence);
          }
        });

        if (__DEV__) {
          scoresSubscription = WakeWordEngine.addListener('onWakeWordScores', (event) => {
            console.log(
              `📈 [useWakeWord] Scores noise=${event.noise.toFixed(4)} unknown=${event.unknown.toFixed(4)} heyWade=${event.heyWade.toFixed(4)}`
            );
          });

          debugSubscription = WakeWordEngine.addListener('onWakeWordDebug', (event) => {
            console.log(`🧪 [useWakeWord] Native debug: ${event.message}`);
          });
        }

        console.log('✅ [useWakeWord] Event listener registered');
        
        // Final permission triple-check RIGHT before calling native code
        if (Platform.OS === 'android') {
          const finalCheck = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
          );
          if (!finalCheck) {
            console.error('❌ [useWakeWord] RECORD_AUDIO permission revoked before startListening');
            throw new Error('Microphone permission was revoked');
          }
          console.log('✅ [useWakeWord] Final permission check passed');
        }
        
        if (!isMounted || !enabledRef.current) {
          console.log('⏸️ [useWakeWord] Component unmounted or disabled before native call');
          return;
        }
        
        console.log('🚀 [useWakeWord] Calling native startListening()...');

        await WakeWordEngine.startListening();
        isListening = true;

        console.log('✅✅✅ [useWakeWord] Native audio listening started successfully!');
      } catch (error) {
        console.error('❌ [useWakeWord] Error starting wake word detection:', error);
        isListening = false;
      }
    };

    start();

    return () => {
      isMounted = false;
      console.log('🛑 [useWakeWord] Cleanup - stopping wake word detection');

      if (subscription) {
        subscription.remove();
        console.log('✅ [useWakeWord] Event subscription removed');
      }

      if (scoresSubscription) {
        scoresSubscription.remove();
        console.log('✅ [useWakeWord] Scores subscription removed');
      }

      if (debugSubscription) {
        debugSubscription.remove();
        console.log('✅ [useWakeWord] Debug subscription removed');
      }

      if (isListening) {
        try {
          WakeWordEngine.stopListening();
          console.log('✅ [useWakeWord] Native audio listening stopped');
        } catch (error) {
          console.warn('⚠️ [useWakeWord] Warning stopping wake word detection:', error);
        }
      }
    };
  }, [enabled]);
}
