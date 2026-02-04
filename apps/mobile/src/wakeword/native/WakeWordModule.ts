/**
 * Wake Word Native Module Interface
 *
 * This module provides the JavaScript interface to the native wake word
 * detection engine built with Edge Impulse.
 *
 * In native builds (EAS dev client / APK), this module bridges to the
 * actual C++ Edge Impulse library. In Expo Go, this module will not be
 * available and the mock implementation should be used instead.
 */

import { NativeModules, NativeEventEmitter } from 'react-native';
import type {
  WakeWordNativeModule,
  WakeWordScoreEvent,
  WakeWordDetectionEvent,
  WakeWordErrorEvent,
} from '../types';
import { EVENTS, DEFAULT_THRESHOLD } from '../constants';

// Native module reference - will be null in Expo Go
const WakeWordEngineNative = NativeModules.WakeWordEngine as WakeWordNativeModule | undefined;

/**
 * Check if the native wake word module is available.
 * Returns false in Expo Go.
 */
export const isNativeModuleAvailable = (): boolean => {
  return WakeWordEngineNative !== undefined && WakeWordEngineNative !== null;
};

/**
 * Get the native event emitter for wake word events.
 * Returns null if native module is not available.
 */
export const getEventEmitter = (): NativeEventEmitter | null => {
  if (!isNativeModuleAvailable()) {
    return null;
  }
  return new NativeEventEmitter(NativeModules.WakeWordEngine);
};

/**
 * Native module wrapper with safe fallbacks.
 */
export const WakeWordModule = {
  /**
   * Start the wake word detection engine.
   * @throws Error if native module is not available
   */
  start: async (): Promise<void> => {
    if (!isNativeModuleAvailable()) {
      throw new Error('Wake word native module is not available. Use mock mode in Expo Go.');
    }
    await WakeWordEngineNative!.start();
  },

  /**
   * Stop the wake word detection engine.
   * @throws Error if native module is not available
   */
  stop: async (): Promise<void> => {
    if (!isNativeModuleAvailable()) {
      throw new Error('Wake word native module is not available. Use mock mode in Expo Go.');
    }
    await WakeWordEngineNative!.stop();
  },

  /**
   * Check if the engine is available on this device.
   */
  isAvailable: async (): Promise<boolean> => {
    if (!isNativeModuleAvailable()) {
      return false;
    }
    try {
      return await WakeWordEngineNative!.isAvailable();
    } catch {
      return false;
    }
  },

  /**
   * Get the current detection threshold.
   */
  getThreshold: async (): Promise<number> => {
    if (!isNativeModuleAvailable()) {
      return DEFAULT_THRESHOLD;
    }
    return await WakeWordEngineNative!.getThreshold();
  },

  /**
   * Set the detection threshold.
   */
  setThreshold: async (threshold: number): Promise<void> => {
    if (!isNativeModuleAvailable()) {
      console.warn('[WakeWordModule] Cannot set threshold - native module not available');
      return;
    }
    await WakeWordEngineNative!.setThreshold(threshold);
  },
};

/**
 * Event subscription helpers
 */
export type WakeWordEventSubscription = {
  remove: () => void;
};

export const subscribeToScore = (
  callback: (event: WakeWordScoreEvent) => void
): WakeWordEventSubscription | null => {
  const emitter = getEventEmitter();
  if (!emitter) return null;

  const subscription = emitter.addListener(EVENTS.SCORE, callback);
  return { remove: () => subscription.remove() };
};

export const subscribeToDetection = (
  callback: (event: WakeWordDetectionEvent) => void
): WakeWordEventSubscription | null => {
  const emitter = getEventEmitter();
  if (!emitter) return null;

  const subscription = emitter.addListener(EVENTS.DETECTION, callback);
  return { remove: () => subscription.remove() };
};

export const subscribeToError = (
  callback: (event: WakeWordErrorEvent) => void
): WakeWordEventSubscription | null => {
  const emitter = getEventEmitter();
  if (!emitter) return null;

  const subscription = emitter.addListener(EVENTS.ERROR, callback);
  return { remove: () => subscription.remove() };
};

export default WakeWordModule;
