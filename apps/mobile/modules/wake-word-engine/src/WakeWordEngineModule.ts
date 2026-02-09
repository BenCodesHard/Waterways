import { requireNativeModule } from 'expo-modules-core';
import type { EventSubscription } from 'expo-modules-core';
import type { WakeWordEvent, WakeWordScores, WakeWordDebug } from './WakeWordEngine.types';

/** Map of events emitted by the native module. */
type WakeWordEventsMap = {
  onWakeWordDetected: (event: WakeWordEvent) => void;
  onWakeWordScores: (event: WakeWordScores) => void;
  onWakeWordDebug: (event: WakeWordDebug) => void;
};

/** Full type of the native module (functions + events). */
export type WakeWordEngineType = {
  startListening(): Promise<void>;
  stopListening(): Promise<void>;
  addListener<K extends keyof WakeWordEventsMap>(
    eventName: K,
    listener: WakeWordEventsMap[K]
  ): EventSubscription;
  removeListener<K extends keyof WakeWordEventsMap>(
    eventName: K,
    listener: WakeWordEventsMap[K]
  ): void;
  removeAllListeners(eventName: keyof WakeWordEventsMap): void;
};

/**
 * Native WakeWordEngine module providing startListening / stopListening
 * and emitting "onWakeWordDetected" events.
 *
 * As of Expo SDK 52+ the returned object is already an EventEmitter.
 */
const WakeWordEngine = requireNativeModule<WakeWordEngineType>('WakeWordEngine');

export default WakeWordEngine;
