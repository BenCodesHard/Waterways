/**
 * Mock Wake Word Context for Expo Go
 *
 * Provides mock wake word detection for development and testing
 * in Expo Go where native modules are not available.
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { WakeWordState, MockWakeWordContextValue } from '../types';
import { DEFAULT_THRESHOLD } from '../constants';

const initialState: WakeWordState = {
  isListening: false,
  isLoading: false,
  detected: false,
  score: 0,
  error: null,
  mode: 'mock',
};

const MockWakeWordContext = createContext<MockWakeWordContextValue | undefined>(undefined);

interface MockWakeWordProviderProps {
  children: React.ReactNode;
}

/**
 * Provider for mock wake word detection in Expo Go.
 * Exposes controls to simulate detection events for testing.
 */
export const MockWakeWordProvider: React.FC<MockWakeWordProviderProps> = ({ children }) => {
  const [state, setState] = useState<WakeWordState>(initialState);

  const simulateDetection = useCallback(() => {
    setState((prev) => ({
      ...prev,
      detected: true,
      score: 1.0,
    }));

    // Auto-reset detection after a short delay
    globalThis.setTimeout(() => {
      setState((prev) => ({
        ...prev,
        detected: false,
        score: 0,
      }));
    }, 1500);
  }, []);

  const simulateScore = useCallback((score: number) => {
    setState((prev) => ({
      ...prev,
      score: Math.max(0, Math.min(1, score)),
      detected: score >= DEFAULT_THRESHOLD,
    }));
  }, []);

  const setListening = useCallback((listening: boolean) => {
    setState((prev) => ({
      ...prev,
      isListening: listening,
      isLoading: false,
      // Reset detection when stopping
      ...(listening ? {} : { detected: false, score: 0 }),
    }));
  }, []);

  const reset = useCallback(() => {
    setState(initialState);
  }, []);

  const value = useMemo<MockWakeWordContextValue>(
    () => ({
      state,
      simulateDetection,
      simulateScore,
      setListening,
      reset,
    }),
    [state, simulateDetection, simulateScore, setListening, reset]
  );

  return <MockWakeWordContext.Provider value={value}>{children}</MockWakeWordContext.Provider>;
};

/**
 * Hook to access mock wake word context.
 * Only available within MockWakeWordProvider.
 */
export const useMockWakeWord = (): MockWakeWordContextValue => {
  const context = useContext(MockWakeWordContext);
  if (!context) {
    throw new Error('useMockWakeWord must be used within MockWakeWordProvider');
  }
  return context;
};

/**
 * Safe hook that returns undefined if not within provider.
 * Useful for checking if mock mode is available.
 */
export const useMockWakeWordOptional = (): MockWakeWordContextValue | undefined => {
  return useContext(MockWakeWordContext);
};

export default MockWakeWordContext;
