/**
 * Wake Word Logic Component
 *
 * This component handles the wake word detection logic in native builds.
 * It safely imports native modules and provides callbacks for detection events.
 *
 * IMPORTANT: This component should only be mounted in native builds (EAS dev client / APK).
 * In Expo Go, use the mock controls instead.
 */

import React, { useEffect, useRef } from 'react';
import { useWakeWord } from '../../wakeword';
import type { WakeWordDetectionEvent, WakeWordScoreEvent } from '../../wakeword/types';

interface WakeWordLogicProps {
  /** Called when wake word is detected */
  onDetection?: (event: WakeWordDetectionEvent) => void;
  /** Called with score updates (optional, can be noisy) */
  onScore?: (event: WakeWordScoreEvent) => void;
  /** Called when an error occurs */
  onError?: (message: string) => void;
  /** Whether listening should be active */
  isActive?: boolean;
}

/**
 * Manages wake word detection lifecycle in native builds.
 * Does not render any UI elements.
 */
export const WakeWordLogic: React.FC<WakeWordLogicProps> = ({
  onDetection,
  onScore,
  onError,
  isActive = false,
}) => {
  const {
    isListening,
    detected,
    score,
    error,
    mode: _mode,
    startListening,
    stopListening,
  } = useWakeWord();

  const prevDetectedRef = useRef(false);
  const prevScoreRef = useRef(0);

  // Start/stop based on isActive prop
  useEffect(() => {
    if (isActive && !isListening) {
      startListening().catch((err) => {
        onError?.(err.message || 'Failed to start wake word');
      });
    } else if (!isActive && isListening) {
      stopListening().catch((err) => {
        onError?.(err.message || 'Failed to stop wake word');
      });
    }
  }, [isActive, isListening, startListening, stopListening, onError]);

  // Handle detection events
  useEffect(() => {
    if (detected && !prevDetectedRef.current) {
      onDetection?.({
        timestamp: Date.now(),
        score,
      });
    }
    prevDetectedRef.current = detected;
  }, [detected, score, onDetection]);

  // Handle score updates (throttled to avoid too many updates)
  useEffect(() => {
    // Only report significant score changes
    if (Math.abs(score - prevScoreRef.current) > 0.05) {
      onScore?.({ score });
      prevScoreRef.current = score;
    }
  }, [score, onScore]);

  // Handle errors
  useEffect(() => {
    if (error) {
      onError?.(error);
    }
  }, [error, onError]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening().catch(() => {
        // Ignore errors during cleanup
      });
    };
  }, [stopListening]);

  // This component doesn't render anything
  return null;
};

export default WakeWordLogic;
