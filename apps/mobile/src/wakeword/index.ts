/**
 * Wake Word Detection Module
 *
 * Provides on-device wake word detection for "Hey WaDE" using Edge Impulse.
 *
 * - In Expo Go: Uses mock mode for development and testing
 * - In EAS dev client / APK: Uses native Edge Impulse C++ library
 */

// Main hook
export { useWakeWord, default as useWakeWordDefault } from './useWakeWord';

// Mock providers and hooks for Expo Go
export { MockWakeWordProvider, useMockWakeWord, useMockWakeWordOptional } from './mock/MockContext';

// Native module interface (for advanced usage)
export {
  WakeWordModule,
  isNativeModuleAvailable,
  subscribeToScore,
  subscribeToDetection,
  subscribeToError,
} from './native/WakeWordModule';

// Types
export type {
  WakeWordMode,
  WakeWordState,
  UseWakeWordReturn,
  MockWakeWordContextValue,
  WakeWordScoreEvent,
  WakeWordDetectionEvent,
  WakeWordErrorEvent,
  WakeWordNativeModule,
} from './types';

// Constants
export {
  WAKE_WORD,
  DEFAULT_THRESHOLD,
  SAMPLE_RATE,
  BUFFER_SIZE,
  DETECTION_DEBOUNCE_MS,
  SCORE_UPDATE_INTERVAL_MS,
  EVENTS,
} from './constants';
