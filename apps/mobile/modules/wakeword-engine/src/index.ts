/**
 * Wake Word Engine - Expo Module Entry Point
 *
 * This module exposes the native Edge Impulse wake word detection
 * engine to React Native.
 */

import { NativeModulesProxy, EventEmitter } from 'expo-modules-core';

// Import the native module
import WakeWordEngineModule from './WakeWordEngineModule';

// Define subscription type
export type EventSubscription = { remove: () => void };

// Event types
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

// Event map for wake word events
interface WakeWordEventMap {
  onWakeWordScore: WakeWordScoreEvent;
  onWakeWordDetection: WakeWordDetectionEvent;
  onWakeWordError: WakeWordErrorEvent;
}

// Event emitter with typed events
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const nativeModule = (WakeWordEngineModule ?? NativeModulesProxy.WakeWordEngine) as any;
const emitter = new EventEmitter(nativeModule);

// Helper to add listener with proper typing
function addTypedListener<K extends keyof WakeWordEventMap>(
  eventName: K,
  listener: (event: WakeWordEventMap[K]) => void
): EventSubscription {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (emitter as any).addListener(eventName, listener);
}

/** Start the wake word detection engine. */
export async function start(): Promise<void> {
  return await WakeWordEngineModule.start();
}

/** Stop the wake word detection engine. */
export async function stop(): Promise<void> {
  return await WakeWordEngineModule.stop();
}

/** Check if the wake word engine is available on this device. */
export async function isAvailable(): Promise<boolean> {
  return await WakeWordEngineModule.isAvailable();
}

/** Get the current detection threshold (0-1). */
export async function getThreshold(): Promise<number> {
  return await WakeWordEngineModule.getThreshold();
}

/** Set the detection threshold (0-1). */
export async function setThreshold(threshold: number): Promise<void> {
  return await WakeWordEngineModule.setThreshold(threshold);
}

/** Subscribe to score updates during listening. */
export function addScoreListener(listener: (event: WakeWordScoreEvent) => void): EventSubscription {
  return addTypedListener('onWakeWordScore', listener);
}

/** Subscribe to detection events. */
export function addDetectionListener(
  listener: (event: WakeWordDetectionEvent) => void
): EventSubscription {
  return addTypedListener('onWakeWordDetection', listener);
}

/** Subscribe to error events. */
export function addErrorListener(listener: (event: WakeWordErrorEvent) => void): EventSubscription {
  return addTypedListener('onWakeWordError', listener);
}

export { WakeWordEngineModule };
