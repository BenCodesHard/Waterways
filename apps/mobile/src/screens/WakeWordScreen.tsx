/**
 * WakeWordScreen - Production-grade wake word detection UI
 *
 * Features:
 * - Clean, intuitive interface
 * - Real-time visual feedback
 * - Confidence scoring display
 * - Error handling with user guidance
 * - Debug information for development
 * - Accessible design with clear status indicators
 */

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { useWakeWord, WakeWordState } from '../hooks/useWakeWord';
import { WakeWordMatch } from '../utils/stringMatching';
import { RecognitionError } from '../services/VoiceRecognitionService';

const WAKE_WORD = 'hey wade';

export default function WakeWordScreen() {
  const [showDebug, setShowDebug] = useState(false);
  const pulseAnim = useMemo(() => new Animated.Value(1), []);

  const wakeWord = useWakeWord({
    wakeWord: WAKE_WORD,
    threshold: 0.85,
    continuous: true,

    onWakeWordDetected: (match: WakeWordMatch) => {
      console.log(
        `[WakeWordScreen] Wake word detected! Confidence: ${match.confidence.toFixed(2)}`
      );
      // Trigger haptic feedback or animation
      startPulseAnimation();
    },

    onTranscript: (text: string, isFinal: boolean) => {
      console.log(`[WakeWordScreen] Transcript (${isFinal ? 'final' : 'partial'}): ${text}`);
    },

    onError: (error: RecognitionError) => {
      console.error('[WakeWordScreen] Error:', error);
    },

    onStateChange: (state: WakeWordState) => {
      console.log('[WakeWordScreen] State changed:', state);
    },
  });

  const startPulseAnimation = () => {
    Animated.sequence([
      Animated.timing(pulseAnim, {
        toValue: 1.2,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleMainButtonPress = useCallback(async () => {
    if (wakeWord.isListening || wakeWord.isRecording) {
      await wakeWord.stop();
    } else {
      await wakeWord.startListening();
    }
  }, [wakeWord]);

  const getMainButtonText = () => {
    switch (wakeWord.state) {
      case 'idle':
        return 'Start Listening';
      case 'initializing':
        return 'Initializing...';
      case 'listening':
        return 'Stop Listening';
      case 'detected':
        return 'Wake Word Detected!';
      case 'recording':
        return 'Recording...';
      case 'processing':
        return 'Processing...';
      case 'error':
        return 'Error - Tap to Retry';
      default:
        return 'Start Listening';
    }
  };

  const getStatusText = () => {
    switch (wakeWord.state) {
      case 'idle':
        return '⏸️ Ready to start';
      case 'initializing':
        return '🔄 Initializing...';
      case 'listening':
        return `👂 Listening for "${WAKE_WORD}"...`;
      case 'detected':
        return '✅ Wake word detected!';
      case 'recording':
        return '🎤 Recording your message...';
      case 'processing':
        return '⚙️ Processing...';
      case 'error':
        return '⚠️ Error occurred';
      default:
        return '⏸️ Ready';
    }
  };

  const getStatusColor = () => {
    switch (wakeWord.state) {
      case 'listening':
        return '#FF9500';
      case 'detected':
        return '#4CD964';
      case 'recording':
        return '#FF3B30';
      case 'error':
        return '#FF3B30';
      default:
        return '#007AFF';
    }
  };

  const getButtonStyle = () => {
    switch (wakeWord.state) {
      case 'listening':
        return styles.listeningButton;
      case 'detected':
        return styles.detectedButton;
      case 'recording':
        return styles.recordingButton;
      case 'error':
        return styles.errorButton;
      default:
        return styles.idleButton;
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Wake Word Detection</Text>

      {!wakeWord.isAvailable && (
        <View style={styles.warningContainer}>
          <Text style={styles.warningTitle}>⚠️ Voice Recognition Unavailable</Text>
          <Text style={styles.warningText}>This feature requires:</Text>
          <Text style={styles.warningItem}>• A physical device (not Expo Go)</Text>
          <Text style={styles.warningItem}>• Microphone permissions granted</Text>
          <Text style={styles.warningItem}>• Speech recognition services enabled</Text>
        </View>
      )}

      {/* Main Status Display */}
      <Animated.View
        style={[
          styles.statusContainer,
          {
            borderLeftColor: getStatusColor(),
            transform: [{ scale: pulseAnim }],
          },
        ]}
      >
        <Text style={styles.statusText}>{getStatusText()}</Text>
        {(wakeWord.state === 'initializing' || wakeWord.state === 'processing') && (
          <ActivityIndicator size="small" color={getStatusColor()} style={styles.statusSpinner} />
        )}
      </Animated.View>

      {/* Main Control Button */}
      <TouchableOpacity
        style={[
          styles.mainButton,
          getButtonStyle(),
          !wakeWord.isAvailable && styles.disabledButton,
        ]}
        onPress={handleMainButtonPress}
        disabled={!wakeWord.isAvailable}
        activeOpacity={0.7}
      >
        <Text style={styles.buttonText}>{getMainButtonText()}</Text>
      </TouchableOpacity>

      {/* Wake Word Detection Confidence */}
      {wakeWord.lastWakeWordMatch && wakeWord.state === 'recording' && (
        <View style={styles.confidenceContainer}>
          <Text style={styles.confidenceLabel}>Detection Confidence:</Text>
          <View style={styles.confidenceBar}>
            <View
              style={[
                styles.confidenceFill,
                { width: `${wakeWord.lastWakeWordMatch.confidence * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.confidenceText}>
            {(wakeWord.lastWakeWordMatch.confidence * 100).toFixed(0)}%
          </Text>
        </View>
      )}

      {/* Real-time Transcription */}
      {(wakeWord.isListening || wakeWord.isRecording) && (
        <View style={styles.transcriptContainer}>
          <Text style={styles.sectionTitle}>
            {wakeWord.isRecording ? '🎤 Your Message:' : '👂 Listening...'}
          </Text>

          {wakeWord.partialTranscript && (
            <View style={styles.transcriptBox}>
              <Text style={styles.partialText}>{wakeWord.partialTranscript}</Text>
            </View>
          )}

          {wakeWord.finalTranscript && (
            <View style={[styles.transcriptBox, styles.finalTranscriptBox]}>
              <Text style={styles.finalText}>{wakeWord.finalTranscript}</Text>
            </View>
          )}

          {!wakeWord.partialTranscript && !wakeWord.finalTranscript && (
            <Text style={styles.emptyTranscript}>
              {wakeWord.isRecording ? 'Start speaking...' : `Say "${WAKE_WORD}" to begin`}
            </Text>
          )}
        </View>
      )}

      {/* Error Display */}
      {wakeWord.lastError && !wakeWord.lastError.isRecoverable && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>❌ Error</Text>
          <Text style={styles.errorText}>{wakeWord.lastError.message || 'An error occurred'}</Text>
          <Text style={styles.errorHint}>Code: {wakeWord.lastError.code || 'Unknown'}</Text>
        </View>
      )}

      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <Text style={styles.instructionsTitle}>💡 How It Works</Text>
        <Text style={styles.instructionItem}>1. Tap &quot;Start Listening&quot;</Text>
        <Text style={styles.instructionItem}>2. Say &quot;{WAKE_WORD}&quot;</Text>
        <Text style={styles.instructionItem}>3. Speak your message</Text>
        <Text style={styles.instructionItem}>4. The app will transcribe automatically</Text>
      </View>

      {/* Debug Info Toggle */}
      <TouchableOpacity style={styles.debugToggle} onPress={() => setShowDebug(!showDebug)}>
        <Text style={styles.debugToggleText}>{showDebug ? '▼' : '▶'} Debug Info</Text>
      </TouchableOpacity>

      {/* Debug Information */}
      {showDebug && (
        <ScrollView style={styles.debugContainer}>
          <Text style={styles.debugTitle}>Debug Information</Text>
          <View style={styles.debugRow}>
            <Text style={styles.debugLabel}>State:</Text>
            <Text style={styles.debugValue}>{wakeWord.state}</Text>
          </View>
          <View style={styles.debugRow}>
            <Text style={styles.debugLabel}>Available:</Text>
            <Text style={styles.debugValue}>{wakeWord.isAvailable ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.debugRow}>
            <Text style={styles.debugLabel}>Listening:</Text>
            <Text style={styles.debugValue}>{wakeWord.isListening ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.debugRow}>
            <Text style={styles.debugLabel}>Recording:</Text>
            <Text style={styles.debugValue}>{wakeWord.isRecording ? 'Yes' : 'No'}</Text>
          </View>
          <View style={styles.debugRow}>
            <Text style={styles.debugLabel}>Total Detections:</Text>
            <Text style={styles.debugValue}>{wakeWord.debugInfo.totalDetections}</Text>
          </View>
          <View style={styles.debugRow}>
            <Text style={styles.debugLabel}>Consecutive Errors:</Text>
            <Text style={styles.debugValue}>{wakeWord.debugInfo.consecutiveErrors}</Text>
          </View>
          {wakeWord.debugInfo.lastDetectionTime && (
            <View style={styles.debugRow}>
              <Text style={styles.debugLabel}>Last Detection:</Text>
              <Text style={styles.debugValue}>
                {new Date(wakeWord.debugInfo.lastDetectionTime).toLocaleTimeString()}
              </Text>
            </View>
          )}
          {wakeWord.lastWakeWordMatch && (
            <>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>Match Text:</Text>
                <Text style={styles.debugValue}>{wakeWord.lastWakeWordMatch.matchedText}</Text>
              </View>
              <View style={styles.debugRow}>
                <Text style={styles.debugLabel}>Match Confidence:</Text>
                <Text style={styles.debugValue}>
                  {(wakeWord.lastWakeWordMatch.confidence * 100).toFixed(1)}%
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f8f9fa',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 20,
    color: '#1a1a1a',
    letterSpacing: 0.5,
  },

  // Status
  statusContainer: {
    backgroundColor: '#ffffff',
    padding: 24,
    borderRadius: 16,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderLeftWidth: 4,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  statusText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  statusSpinner: {
    marginLeft: 12,
  },

  // Main Button
  mainButton: {
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  idleButton: {
    backgroundColor: '#007AFF',
  },
  listeningButton: {
    backgroundColor: '#FF9500',
  },
  detectedButton: {
    backgroundColor: '#4CD964',
  },
  recordingButton: {
    backgroundColor: '#FF3B30',
  },
  errorButton: {
    backgroundColor: '#8E8E93',
  },
  disabledButton: {
    backgroundColor: '#d1d1d6',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 0.5,
  },

  // Warning
  warningContainer: {
    backgroundColor: '#fff9e6',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#ff9800',
  },
  warningTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#856404',
    marginBottom: 8,
  },
  warningText: {
    color: '#856404',
    fontSize: 14,
    marginBottom: 4,
  },
  warningItem: {
    color: '#856404',
    fontSize: 14,
    marginLeft: 8,
    marginTop: 2,
  },

  // Confidence Display
  confidenceContainer: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  confidenceLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  confidenceBar: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  confidenceFill: {
    height: '100%',
    backgroundColor: '#4CD964',
    borderRadius: 4,
  },
  confidenceText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CD964',
    textAlign: 'right',
  },

  // Transcript Display
  transcriptContainer: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    minHeight: 120,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#1a1a1a',
  },
  transcriptBox: {
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  finalTranscriptBox: {
    backgroundColor: '#e8f4fd',
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
  },
  partialText: {
    fontSize: 16,
    color: '#666',
    fontStyle: 'italic',
    lineHeight: 24,
  },
  finalText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
    lineHeight: 24,
  },
  emptyTranscript: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 20,
  },

  // Error Display
  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#FF3B30',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#c62828',
    marginBottom: 8,
  },
  errorText: {
    color: '#c62828',
    fontSize: 14,
    marginBottom: 4,
  },
  errorHint: {
    color: '#c62828',
    fontSize: 12,
    opacity: 0.7,
  },

  // Instructions
  instructionsContainer: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  instructionItem: {
    fontSize: 14,
    color: '#666',
    marginBottom: 6,
    paddingLeft: 8,
  },

  // Debug Toggle
  debugToggle: {
    padding: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  debugToggleText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
  },

  // Debug Container
  debugContainer: {
    backgroundColor: '#2c3e50',
    padding: 16,
    borderRadius: 12,
    maxHeight: 300,
  },
  debugTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ecf0f1',
    marginBottom: 12,
  },
  debugRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#34495e',
  },
  debugLabel: {
    fontSize: 13,
    color: '#95a5a6',
    fontWeight: '600',
  },
  debugValue: {
    fontSize: 13,
    color: '#ecf0f1',
    fontFamily: 'monospace',
  },
});
