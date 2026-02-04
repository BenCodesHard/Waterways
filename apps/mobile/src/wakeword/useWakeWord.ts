/**
 * Unified Wake Word Hook
 *
 * This hook provides a unified interface for wake word detection that
 * works in both Expo Go (mock mode) and native builds (real detection).
 *
 * Usage:
 * ```tsx
 * const { isListening, detected, score, startListening, stopListening } = useWakeWord();
 * ```
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { UseWakeWordReturn, WakeWordState } from './types';
import { useMockWakeWordOptional } from './mock/MockContext';
import {
  WakeWordModule,
  isNativeModuleAvailable,
  subscribeToScore,
  subscribeToDetection,
  subscribeToError,
} from './native/WakeWordModule';

/**
 * Check if running in Expo Go (where native modules are not available)
 */
const isExpoGo = (): boolean => {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
};

/** Determine mode once at module load */
const determinedMode = isExpoGo() || !isNativeModuleAvailable() ? 'mock' : 'native';

const initialNativeState: WakeWordState = {
  isListening: false,
  isLoading: false,
  detected: false,
  score: 0,
  error: null,
  mode: 'native',
};

/**
 * Unified wake word detection hook.
 *
 * Automatically uses mock mode in Expo Go and native mode in dev client/APK.
 */
export const useWakeWord = (): UseWakeWordReturn => {
  // Native state - only used when in native mode
  const [nativeState, setNativeState] = useState<WakeWordState>(initialNativeState);
  const subscriptionsRef = useRef<Array<{ remove: () => void }>>([]);
  const isMockMode = determinedMode === 'mock';

  // Try to get mock context if available
  const mockContext = useMockWakeWordOptional();

  // Derive current state based on mode
  // In mock mode, use mock context state directly (no syncing needed)
  // In native mode, use local native state
  const state: WakeWordState = useMemo(() => {
    if (isMockMode && mockContext) {
      return mockContext.state;
    }
    return nativeState;
  }, [isMockMode, mockContext, nativeState]);

  // Setup native subscriptions when in native mode
  useEffect(() => {
    if (isMockMode) return;

    const scoreSubscription = subscribeToScore(({ score }) => {
      setNativeState((prev) => ({ ...prev, score }));
    });

    const detectionSubscription = subscribeToDetection(({ score }) => {
      setNativeState((prev) => ({
        ...prev,
        detected: true,
        score,
      }));
    });

    const errorSubscription = subscribeToError(({ message }) => {
      setNativeState((prev) => ({
        ...prev,
        error: message,
        isListening: false,
        isLoading: false,
      }));
    });

    // Store subscriptions for cleanup
    if (scoreSubscription) subscriptionsRef.current.push(scoreSubscription);
    if (detectionSubscription) subscriptionsRef.current.push(detectionSubscription);
    if (errorSubscription) subscriptionsRef.current.push(errorSubscription);

    return () => {
      subscriptionsRef.current.forEach((sub) => sub.remove());
      subscriptionsRef.current = [];
    };
  }, [isMockMode]);

  const startListening = useCallback(async (): Promise<void> => {
    if (state.isListening || state.isLoading) return;

    if (isMockMode) {
      // In mock mode, use the context directly
      if (mockContext) {
        mockContext.setListening(true);
      }
    } else {
      // In native mode, update local state and start the real engine
      setNativeState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        await WakeWordModule.start();
        setNativeState((prev) => ({
          ...prev,
          isListening: true,
          isLoading: false,
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to start wake word engine';
        setNativeState((prev) => ({
          ...prev,
          isLoading: false,
          error: message,
        }));
      }
    }
  }, [state.isListening, state.isLoading, isMockMode, mockContext]);

  const stopListening = useCallback(async (): Promise<void> => {
    if (!state.isListening) return;

    if (isMockMode) {
      // In mock mode, use the context directly
      if (mockContext) {
        mockContext.setListening(false);
      }
    } else {
      // In native mode, stop the real engine
      try {
        await WakeWordModule.stop();
        setNativeState((prev) => ({
          ...prev,
          isListening: false,
          detected: false,
          score: 0,
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to stop wake word engine';
        setNativeState((prev) => ({
          ...prev,
          error: message,
        }));
      }
    }
  }, [state.isListening, isMockMode, mockContext]);

  const resetDetection = useCallback((): void => {
    if (isMockMode) {
      // In mock mode, reset is handled by the context
      if (mockContext) {
        mockContext.reset();
      }
    } else {
      setNativeState((prev) => ({
        ...prev,
        detected: false,
        score: 0,
      }));
    }
  }, [isMockMode, mockContext]);

  return {
    ...state,
    startListening,
    stopListening,
    resetDetection,
  };
};

export default useWakeWord;
