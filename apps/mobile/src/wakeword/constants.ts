/**
 * Wake Word Detection Constants
 */

/** The wake word phrase */
export const WAKE_WORD = 'Hey WaDE';

/** 
 * Default detection threshold (0-1)
 * Matches Edge Impulse model's performance calibration threshold (98.3%)
 */
export const DEFAULT_THRESHOLD = 0.983;

/** Sample rate for audio processing (Hz) */
export const SAMPLE_RATE = 16000;

/** Audio buffer size for processing */
export const BUFFER_SIZE = 512;

/** Debounce time for detection events (ms) */
export const DETECTION_DEBOUNCE_MS = 2000;

/** Score update interval (ms) */
export const SCORE_UPDATE_INTERVAL_MS = 100;

/** Native module event names */
export const EVENTS = {
  SCORE: 'onWakeWordScore',
  DETECTION: 'onWakeWordDetection',
  ERROR: 'onWakeWordError',
  STATE_CHANGE: 'onWakeWordStateChange',
} as const;
