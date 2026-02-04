/**
 * Wake Word Detection Types
 *
 * Type definitions for the wake word detection system.
 */

/**
 * Wake word detection mode
 */
export type WakeWordMode = 'mock' | 'native';

/**
 * Wake word engine state
 */
export interface WakeWordState {
  /** Whether the engine is currently listening for the wake word */
  isListening: boolean;
  /** Whether the engine is loading/initializing */
  isLoading: boolean;
  /** Whether a wake word detection has occurred */
  detected: boolean;
  /** Current confidence score (0-1) */
  score: number;
  /** Error message if any */
  error: string | null;
  /** Current mode (mock for Expo Go, native for dev client/APK) */
  mode: WakeWordMode;
}

/**
 * Wake word hook return type
 */
export interface UseWakeWordReturn extends WakeWordState {
  /** Start listening for wake word */
  startListening: () => Promise<void>;
  /** Stop listening for wake word */
  stopListening: () => Promise<void>;
  /** Reset detection state (clear detected flag) */
  resetDetection: () => void;
}

/**
 * Mock context value for Expo Go testing
 */
export interface MockWakeWordContextValue {
  /** Current state */
  state: WakeWordState;
  /** Simulate a detection event */
  simulateDetection: () => void;
  /** Simulate a score update */
  simulateScore: (score: number) => void;
  /** Set listening state */
  setListening: (listening: boolean) => void;
  /** Reset state */
  reset: () => void;
}

/**
 * Native module event types
 */
export interface WakeWordScoreEvent {
  score: number;
}

export interface WakeWordDetectionEvent {
  timestamp: number;
  score: number;
}

export interface WakeWordErrorEvent {
  message: string;
  code?: string;
}

/**
 * Native module interface
 */
export interface WakeWordNativeModule {
  /** Start the wake word detection engine */
  start: () => Promise<void>;
  /** Stop the wake word detection engine */
  stop: () => Promise<void>;
  /** Check if the engine is available on this device */
  isAvailable: () => Promise<boolean>;
  /** Get the detection threshold */
  getThreshold: () => Promise<number>;
  /** Set the detection threshold */
  setThreshold: (threshold: number) => Promise<void>;
}
