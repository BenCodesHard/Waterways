/**
 * useWakeWord - Production-grade React hook for wake word detection
 *
 * This hook provides a complete wake word detection solution with:
 * - Continuous listening for wake word
 * - Automatic transition to recording mode after detection
 * - Robust error handling and recovery
 * - Fuzzy matching for improved accuracy
 * - Proper cleanup and lifecycle management
 *
 * Usage:
 * ```tsx
 * const wakeWord = useWakeWord({
 *   wakeWord: 'hey wade',
 *   onWakeWordDetected: () => console.log('Wake word detected!'),
 *   onTranscript: (text) => console.log('Transcribed:', text),
 * });
 *
 * // Start listening
 * await wakeWord.startListening();
 *
 * // Stop
 * await wakeWord.stop();
 * ```
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import VoiceRecognitionService, {
  RecognitionResult,
  RecognitionError,
  RecognitionState,
} from '../services/VoiceRecognitionService';
import { detectWakeWordWithVariations, WakeWordMatch } from '../utils/stringMatching';

export type WakeWordState =
  | 'idle' // Not active
  | 'initializing' // Starting up
  | 'listening' // Listening for wake word
  | 'detected' // Wake word detected, transitioning
  | 'recording' // Recording user's command/input
  | 'processing' // Processing final results
  | 'error'; // Error state

export interface WakeWordConfig {
  wakeWord: string;
  threshold?: number; // Confidence threshold for wake word detection (0-1)
  locale?: string;
  continuous?: boolean; // Keep listening after wake word
  maxAlternatives?: number;
  onWakeWordDetected?: (match: WakeWordMatch) => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onError?: (error: RecognitionError) => void;
  onStateChange?: (state: WakeWordState) => void;
}

export interface WakeWordControls {
  // Control methods
  startListening: () => Promise<boolean>;
  stop: () => Promise<void>;
  reset: () => void;

  // State
  state: WakeWordState;
  isListening: boolean;
  isRecording: boolean;
  isAvailable: boolean;

  // Results
  partialTranscript: string;
  finalTranscript: string;
  lastWakeWordMatch: WakeWordMatch | null;
  lastError: RecognitionError | null;

  // Debugging
  debugInfo: {
    consecutiveErrors: number;
    totalDetections: number;
    lastDetectionTime: number | null;
  };
}

export function useWakeWord(config: WakeWordConfig): WakeWordControls {
  const {
    wakeWord,
    threshold = 0.85,
    locale = 'en-US',
    continuous = true,
    maxAlternatives = 5,
    onWakeWordDetected,
    onTranscript,
    onError,
    onStateChange,
  } = config;

  // State
  const [state, setState] = useState<WakeWordState>('idle');
  const [isAvailable, setIsAvailable] = useState(false);
  const [partialTranscript, setPartialTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [lastWakeWordMatch, setLastWakeWordMatch] = useState<WakeWordMatch | null>(null);
  const [lastError, setLastError] = useState<RecognitionError | null>(null);

  // Debug state
  const [debugInfo, setDebugInfo] = useState({
    consecutiveErrors: 0,
    totalDetections: 0,
    lastDetectionTime: null as number | null,
  });

  // Refs for stable references
  const voiceService = useRef(VoiceRecognitionService.getInstance());
  const isRecordingMode = useRef(false);
  const transitionTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onStateChangeRef = useRef(onStateChange);

  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  }, [onStateChange]);

  // Update state with callback
  const updateState = useCallback((newState: WakeWordState) => {
    setState(newState);
    onStateChangeRef.current?.(newState);
  }, []);

  // Initialize service
  useEffect(() => {
    const init = async () => {
      const success = await voiceService.current.initialize({
        locale,
        continuous: true, // Always use continuous mode internally
        maxAlternatives,
        returnPartialResults: true,
        wakeWord,
        wakeWordThreshold: threshold,
      });

      setIsAvailable(success);

      if (!success) {
        updateState('error');
      }
    };

    init();

    // Cleanup - stop listening but don't destroy singleton service
    return () => {
      const service = voiceService.current;
      if (service.isListening()) {
        service.stop();
      }
      if (transitionTimeout.current) {
        clearTimeout(transitionTimeout.current);
      }
    };
  }, [locale, maxAlternatives, wakeWord, threshold]);

  // Handle recognition results
  const handleResults = useCallback(
    (results: RecognitionResult[]) => {
      if (results.length === 0) return;

      const bestResult = results[0];
      const text = bestResult.text;

      console.log(
        `[useWakeWord] Results - Mode: ${isRecordingMode.current ? 'recording' : 'listening'}, Text: "${text}"`
      );

      if (isRecordingMode.current) {
        // Recording mode - capture transcription
        setFinalTranscript(text);
        onTranscript?.(text, true);

        if (!continuous) {
          // Stop after recording if not continuous
          updateState('processing');
          voiceService.current.stop();
        }
      } else {
        // Listening mode - check for wake word
        const match = detectWakeWordWithVariations(text, wakeWord, threshold);

        console.log(
          `[useWakeWord] Wake word check - Match: ${match.isMatch}, Confidence: ${match.confidence.toFixed(2)}`
        );

        if (match.isMatch) {
          // Wake word detected!
          setLastWakeWordMatch(match);
          setDebugInfo((prev) => ({
            ...prev,
            totalDetections: prev.totalDetections + 1,
            lastDetectionTime: Date.now(),
          }));

          updateState('detected');
          onWakeWordDetected?.(match);

          // Transition to recording mode
          isRecordingMode.current = true;
          setPartialTranscript('');
          setFinalTranscript('');

          // Brief pause before continuing (allows for better audio segmentation)
          transitionTimeout.current = setTimeout(() => {
            updateState('recording');
          }, 200);
        }
      }
    },
    [wakeWord, threshold, continuous, onWakeWordDetected, onTranscript, updateState]
  );

  // Handle partial results
  const handlePartialResults = useCallback(
    (results: RecognitionResult[]) => {
      if (results.length === 0) return;

      const text = results[0].text;
      setPartialTranscript(text);

      if (isRecordingMode.current) {
        // Show partial transcription
        onTranscript?.(text, false);
      } else {
        // In listening mode, check partial results for wake word too (faster response)
        const match = detectWakeWordWithVariations(text, wakeWord, threshold);

        if (match.isMatch && match.confidence >= 0.9) {
          // High confidence partial match - trigger immediately
          console.log(
            `[useWakeWord] Wake word detected in partial results (confidence: ${match.confidence.toFixed(2)})`
          );
          handleResults([
            { text, confidence: match.confidence, isFinal: false, timestamp: Date.now() },
          ]);
        }
      }
    },
    [wakeWord, threshold, onTranscript, handleResults]
  );

  // Handle errors
  const handleError = useCallback(
    (error: RecognitionError) => {
      console.error('[useWakeWord] Error:', error);

      setLastError(error);
      onError?.(error);

      if (!error.isRecoverable) {
        setDebugInfo((prev) => ({
          ...prev,
          consecutiveErrors: prev.consecutiveErrors + 1,
        }));

        // Non-recoverable error
        updateState('error');
      }

      // Reset to listening mode after recoverable error
      if (error.isRecoverable && isRecordingMode.current) {
        isRecordingMode.current = false;
        updateState('listening');
      }
    },
    [onError, updateState]
  );

  // Handle state changes from service
  const handleServiceStateChange = useCallback(
    (serviceState: RecognitionState) => {
      console.log(`[useWakeWord] Service state: ${serviceState}`);

      // Map service state to wake word state
      switch (serviceState) {
        case 'idle':
          if (state !== 'idle') {
            updateState('idle');
          }
          break;
        case 'initializing':
          updateState('initializing');
          break;
        case 'listening':
          if (!isRecordingMode.current) {
            updateState('listening');
          }
          break;
        case 'error':
          updateState('error');
          break;
      }
    },
    [state, updateState]
  );

  // Start listening for wake word
  const startListening = useCallback(async (): Promise<boolean> => {
    if (!isAvailable) {
      console.error('[useWakeWord] Voice recognition not available');
      return false;
    }

    // Reset state
    isRecordingMode.current = false;
    setPartialTranscript('');
    setFinalTranscript('');
    setLastError(null);
    setDebugInfo((prev) => ({ ...prev, consecutiveErrors: 0 }));

    updateState('initializing');

    const success = await voiceService.current.start({
      onResults: handleResults,
      onPartialResults: handlePartialResults,
      onError: handleError,
      onStateChange: handleServiceStateChange,
    });

    if (success) {
      updateState('listening');
    } else {
      updateState('error');
    }

    return success;
  }, [
    isAvailable,
    handleResults,
    handlePartialResults,
    handleError,
    handleServiceStateChange,
    updateState,
  ]);

  // Stop listening
  const stop = useCallback(async () => {
    if (transitionTimeout.current) {
      clearTimeout(transitionTimeout.current);
      transitionTimeout.current = null;
    }

    isRecordingMode.current = false;
    await voiceService.current.stop();
    updateState('idle');
  }, [updateState]);

  // Reset to initial state
  const reset = useCallback(() => {
    isRecordingMode.current = false;
    setPartialTranscript('');
    setFinalTranscript('');
    setLastWakeWordMatch(null);
    setLastError(null);
    setDebugInfo({
      consecutiveErrors: 0,
      totalDetections: 0,
      lastDetectionTime: null,
    });
  }, []);

  return {
    // Control methods
    startListening,
    stop,
    reset,

    // State
    state,
    isListening: state === 'listening' || state === 'detected',
    isRecording: state === 'recording' || state === 'processing',
    isAvailable,

    // Results
    partialTranscript,
    finalTranscript,
    lastWakeWordMatch,
    lastError,

    // Debugging
    debugInfo,
  };
}
