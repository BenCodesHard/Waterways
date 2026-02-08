import { useCallback, useEffect, useState } from 'react';
import { Alert, PermissionsAndroid, Platform } from 'react-native';
import { useWakeWord } from 'wake-word-engine';

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });

interface WakeWordListenerProps {
  enabled: boolean;
  onDetection: (confidence: number) => void;
}

export function WakeWordListener({ enabled, onDetection }: WakeWordListenerProps) {
  const [hasPermission, setHasPermission] = useState(false);

  const handleWakeWordDetected = useCallback(
    (confidence: number) => {
      console.log('🔔🔔🔔 [WakeWordListener] WAKE WORD CALLBACK TRIGGERED!');
      console.log(`🔔 [WakeWordListener] Confidence: ${confidence.toFixed(4)}`);

      if (enabled && hasPermission) {
        console.log('✅✅✅ [WakeWordListener] Calling onDetection handler');
        onDetection(confidence);
      } else {
        console.log(
          `⏸️ [WakeWordListener] Wake word detected but not ready - enabled: ${enabled}, permission: ${hasPermission}`
        );
      }
    },
    [enabled, hasPermission, onDetection]
  );

  const shouldListen = enabled && hasPermission;
  console.log(`🔊 [WakeWordListener] Calling useWakeWord with enabled: ${shouldListen}`);
  useWakeWord(handleWakeWordDetected, shouldListen);

  // Request microphone permission when enabled
  useEffect(() => {
    const requestPermission = async () => {
      console.log(`🎤 [WakeWordListener] Permission effect triggered - enabled: ${enabled}`);

      if (!enabled) {
        console.log('🔇 [WakeWordListener] Wake word disabled, skipping permission check');
        setHasPermission(false);
        return;
      }

      console.log(
        '🎤 [WakeWordListener] Wake word enabled & module loaded, checking microphone permission...'
      );

      if (Platform.OS === 'android') {
        try {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
            {
              title: 'Microphone Permission',
              message: 'Waterways needs access to your microphone to detect "Hey Wade" wake word.',
              buttonNeutral: 'Ask Me Later',
              buttonNegative: 'Cancel',
              buttonPositive: 'OK',
            }
          );

          console.log('🎤 [WakeWordListener] Permission result:', granted);

          if (granted === PermissionsAndroid.RESULTS.GRANTED) {
            console.log('✅ [WakeWordListener] Microphone permission granted');
            console.log('⏳ [WakeWordListener] Waiting 300ms for permission to propagate...');

            // Wait for Android to fully propagate the permission before enabling the hook
            await sleep(300);

            console.log('✅ [WakeWordListener] Permission propagation complete, enabling hook');
            setHasPermission(true);
          } else {
            console.error('❌ [WakeWordListener] Microphone permission denied');
            setHasPermission(false);
            Alert.alert(
              'Permission Required',
              'Microphone permission is required for wake word detection. Please enable it in app settings.'
            );
          }
        } catch (err) {
          console.error('❌ [WakeWordListener] Permission request failed:', err);
          setHasPermission(false);
        }
      } else {
        console.log('📱 [WakeWordListener] iOS - assuming permission handled by Info.plist');
        setHasPermission(true);
      }
    };

    requestPermission();
  }, [enabled]);

  return null;
}
