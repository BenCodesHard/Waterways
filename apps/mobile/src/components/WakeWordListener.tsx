import { useEffect, useRef, useState } from 'react';
import { Alert, PermissionsAndroid, Platform } from 'react-native';

console.log('🔍 [WakeWordListener] File imported - attempting to load wake word module...');

// Dynamically import wake word hook (use explicit requires for Metro bundler compatibility)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let useWakeWordHook: ((callback: (confidence: number) => void) => void) | null = null;
let moduleLoadError: Error | null = null;

// Try explicit imports (Metro requires static paths, not variables)
try {
  console.log('🔍 [WakeWordListener] Trying package name: wake-word-engine');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const wakeWordModule = require('wake-word-engine');
  if (wakeWordModule?.useWakeWord) {
    useWakeWordHook = wakeWordModule.useWakeWord;
    console.log('✅✅✅ [WakeWordListener] SUCCESS with package name!');
  } else if (wakeWordModule?.default?.useWakeWord) {
    useWakeWordHook = wakeWordModule.default.useWakeWord;
    console.log('✅✅✅ [WakeWordListener] SUCCESS with package name (default export)!');
  }
} catch (e) {
  console.error('❌ [WakeWordListener] Package name failed:', e instanceof Error ? e.message : String(e));
  moduleLoadError = e as Error;
}

// Fall back to relative paths
if (!useWakeWordHook) {
  try {
    console.log('🔍 [WakeWordListener] Trying relative path: ../../modules/wake-word-engine');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const wakeWordModule = require('../../modules/wake-word-engine');
    if (wakeWordModule?.useWakeWord) {
      useWakeWordHook = wakeWordModule.useWakeWord;
      console.log('✅✅✅ [WakeWordListener] SUCCESS with relative path!');
    } else if (wakeWordModule?.default?.useWakeWord) {
      useWakeWordHook = wakeWordModule.default.useWakeWord;
      console.log('✅✅✅ [WakeWordListener] SUCCESS with relative path (default export)!');
    }
  } catch (e) {
    console.error('❌ [WakeWordListener] Relative path failed:', e instanceof Error ? e.message : String(e));
    moduleLoadError = e as Error;
  }
}

// Try index file
if (!useWakeWordHook) {
  try {
    console.log('🔍 [WakeWordListener] Trying index file: ../../modules/wake-word-engine/index');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const wakeWordModule = require('../../modules/wake-word-engine/index');
    if (wakeWordModule?.useWakeWord) {
      useWakeWordHook = wakeWordModule.useWakeWord;
      console.log('✅✅✅ [WakeWordListener] SUCCESS with index file!');
    } else if (wakeWordModule?.default?.useWakeWord) {
      useWakeWordHook = wakeWordModule.default.useWakeWord;
      console.log('✅✅✅ [WakeWordListener] SUCCESS with index file (default export)!');
    }
  } catch (e) {
    console.error('❌ [WakeWordListener] Index file failed:', e instanceof Error ? e.message : String(e));
    moduleLoadError = e as Error;
  }
}

if (!useWakeWordHook) {
  console.error('❌❌❌ [WakeWordListener] ALL IMPORT STRATEGIES FAILED');
  console.error('❌ [WakeWordListener] Last error:', moduleLoadError?.message);
}

interface WakeWordListenerProps {
  enabled: boolean;
  onDetection: (confidence: number) => void;
}

// Wrapper component that safely calls the useWakeWord hook
// This is needed because useWakeWord is itself a React hook and must be called
// from a component body, not from another function
function WakeWordHookWrapper({
  enabled,
  hasPermission,
  onDetection,
}: {
  enabled: boolean;
  hasPermission: boolean;
  onDetection: (confidence: number) => void;
}) {
  const onDetectionRef = useRef(onDetection);
  const enabledRef = useRef(enabled);
  const hasPermissionRef = useRef(hasPermission);

  useEffect(() => {
    onDetectionRef.current = onDetection;
    enabledRef.current = enabled;
    hasPermissionRef.current = hasPermission;
  }, [onDetection, enabled, hasPermission]);

  // Always call the hook unconditionally (at top level)
  // The hook internally manages its lifecycle with useEffect
  const handleWakeWordDetected = (confidence: number) => {
    console.log('🔔🔔🔔 [WakeWordHookWrapper] WAKE WORD CALLBACK TRIGGERED!');
    console.log(`🔔 [WakeWordHookWrapper] Confidence: ${confidence.toFixed(4)}`);

    // Only call onDetection if both conditions are met (check refs for current state)
    if (enabledRef.current && hasPermissionRef.current) {
      console.log('✅✅✅ [WakeWordHookWrapper] Calling onDetection handler');
      onDetectionRef.current(confidence);
    } else {
      console.log(
        `⏸️ [WakeWordHookWrapper] Wake word detected but not ready - enabled: ${enabledRef.current}, permission: ${hasPermissionRef.current}`
      );
    }
  };

  try {
    if (useWakeWordHook) {
      useWakeWordHook(handleWakeWordDetected);
    }
  } catch (err) {
    console.error('❌❌❌ [WakeWordHookWrapper] Hook failed:', err);
  }

  return null;
}

export function WakeWordListener({ enabled, onDetection }: WakeWordListenerProps) {
  console.log(
    `🎯 [WakeWordListener] Component rendered - enabled: ${enabled}, hook available: ${!!useWakeWordHook}`
  );

  const [hasPermission, setHasPermission] = useState(false);

  // Log module availability
  useEffect(() => {
    if (!useWakeWordHook) {
      console.error('❌❌❌ [WakeWordListener] MODULE NOT AVAILABLE IN COMPONENT');
      if (moduleLoadError) {
        console.error('❌ [WakeWordListener] Load error was:', moduleLoadError.message);
      }

      Alert.alert(
        'Wake Word Module Error',
        `The wake word module failed to load:\n\n${moduleLoadError?.message || 'Unknown error'}`
      );
    } else {
      console.log('✅ [WakeWordListener] Module is available, proceeding with setup');
    }
  }, []);

  // Request microphone permission when enabled
  useEffect(() => {
    const requestPermission = async () => {
      console.log(`🎤 [WakeWordListener] Permission effect triggered - enabled: ${enabled}`);

      if (!enabled) {
        console.log('🔇 [WakeWordListener] Wake word disabled, skipping permission check');
        setHasPermission(false);
        return;
      }

      if (!useWakeWordHook) {
        console.error('❌ [WakeWordListener] Cannot request permission - module not loaded');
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

  // Render the hook wrapper only when conditions are met
  return <WakeWordHookWrapper enabled={enabled} hasPermission={hasPermission} onDetection={onDetection} />;
}
