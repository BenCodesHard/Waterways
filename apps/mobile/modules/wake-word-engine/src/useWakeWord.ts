import { useEffect, useRef } from 'react';
import type { EventSubscription } from 'expo-modules-core';
import WakeWordEngine from './WakeWordEngineModule';

/**
 * React hook that starts listening for the "hey wade" wake word.
 *
 * Calls `callback` with the detection confidence each time the wake word
 * is recognised. Automatically starts / stops the native audio pipeline
 * on mount / unmount.
 */
export function useWakeWord(callback: (confidence: number) => void) {
  const callbackRef = useRef(callback);

  console.log('🎯 [useWakeWord] Hook initialized');

  useEffect(() => {
    callbackRef.current = callback;
    console.log('🔄 [useWakeWord] Callback updated');
  }, [callback]);

  useEffect(() => {
    let subscription: EventSubscription | undefined;

    const start = async () => {
      try {
        console.log('🎧 [useWakeWord] Setting up event listener...');

        subscription = WakeWordEngine.addListener('onWakeWordDetected', (event) => {
          console.log(
            `🔔 [useWakeWord] Event received from native module! Confidence: ${event.confidence}`
          );
          callbackRef.current(event.confidence);
        });

        console.log('✅ [useWakeWord] Event listener registered');
        console.log('🚀 [useWakeWord] Starting native audio listening...');

        await WakeWordEngine.startListening();

        console.log('✅ [useWakeWord] Native audio listening started successfully');
      } catch (error) {
        console.error('❌ [useWakeWord] Error starting wake word detection:', error);
      }
    };

    start();

    return () => {
      console.log('🛑 [useWakeWord] Cleanup - stopping wake word detection');

      if (subscription) {
        subscription.remove();
        console.log('✅ [useWakeWord] Event subscription removed');
      }

      try {
        WakeWordEngine.stopListening();
        console.log('✅ [useWakeWord] Native audio listening stopped');
      } catch (error) {
        console.error('❌ [useWakeWord] Error stopping wake word detection:', error);
      }
    };
  }, []);
}
