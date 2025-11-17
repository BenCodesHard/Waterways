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

import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { Audio } from 'expo-av';
import { useWakeWord, WakeWordState } from '../hooks/useWakeWord';
import { WakeWordMatch, WakeWordSegmentMatch } from '../utils/stringMatching';
import { RecognitionError, BatteryUsageStats } from '../services/VoiceRecognitionService';
import { RecordingResult } from '../services/AudioRecordingService';

const WAKE_WORD = 'hey wade start recording';
const WAKE_WORD_DISPLAY = 'Hey Wade, start recording';
const FIXED_RECORDING_DURATION_MS = 10000;

const STAGE_LABELS: Record<NonNullable<WakeWordMatch['stage']>, string> = {
  prefix: 'Wake Phrase Prefix',
  full: 'Complete Wake Phrase',
  variation: 'Variation Match',
};

const STAGE_DESCRIPTIONS: Record<NonNullable<WakeWordMatch['stage']>, string> = {
  prefix: 'We heard the "Hey Wade" lead-in. Waiting for the rest.',
  full: 'The entire wake phrase cleared the threshold. Recording can begin.',
  variation: 'A fuzzy phrase variation hit the target confidence.',
};

const STAGE_COLORS: Record<string, string> = {
  prefix: '#FF9500',
  full: '#4CD964',
  variation: '#AF52DE',
  default: '#007AFF',
};

function formatStageLabel(stage?: WakeWordMatch['stage']): string {
  if (!stage) {
    return 'Listening for wake phrase';
  }
  return STAGE_LABELS[stage] ?? 'Wake Phrase Signal';
}

function formatStageDescription(stage?: WakeWordMatch['stage']): string {
  if (!stage) {
    return 'Say the full wake phrase to begin recording.';
  }
  return STAGE_DESCRIPTIONS[stage] ?? 'Wake phrase activity detected.';
}

function getStageColor(stage?: WakeWordMatch['stage']): string {
  if (!stage) {
    return STAGE_COLORS.default;
  }
  return STAGE_COLORS[stage] ?? STAGE_COLORS.default;
}

export default function WakeWordScreen() {
  const [showDebug, setShowDebug] = useState(false);
  const [showBatteryStats, setShowBatteryStats] = useState(false);
  const [batteryStats, setBatteryStats] = useState<BatteryUsageStats | null>(null);
  const pulseAnim = useMemo(() => new Animated.Value(1), []);

  const wakeWord = useWakeWord({
    wakeWord: WAKE_WORD,
    threshold: 0.85,
    continuous: true,
    recordingDurationMs: FIXED_RECORDING_DURATION_MS,

    onWakeWordDetected: (match: WakeWordMatch) => {
      console.log(
        `[WakeWordScreen] Wake phrase detected! Stage: ${match.stage ?? 'unknown'} | Confidence: ${match.confidence.toFixed(2)}`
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

  const playbackRef = useRef<Audio.Sound | null>(null);
  const [playingUri, setPlayingUri] = useState<string | null>(null);
  const [isPlaybackLoading, setIsPlaybackLoading] = useState(false);
  const [recordingElapsed, setRecordingElapsed] = useState(0);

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

  const formatDuration = useCallback((millis: number) => {
    const totalSeconds = Math.max(0, Math.floor(millis / 1000));
    const minutes = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }, []);

  const formatStopReason = useCallback((reason?: string | null) => {
    switch (reason) {
      case 'manual':
        return 'Manual stop';
      case 'timeout':
        return '10-second limit';
      default:
        return 'Unknown';
    }
  }, []);

  const renderSegmentConfidence = useCallback(
    (label: string, segment?: WakeWordSegmentMatch | null) => {
      if (!segment) {
        return null;
      }

      const clampedWidth = Math.min(Math.max(segment.confidence * 100, 0), 100);

      return (
        <View style={styles.segmentRow} key={label}>
          <Text style={styles.segmentLabel}>{label}</Text>
          <View style={styles.segmentBar}>
            <View style={[styles.segmentFill, { width: `${clampedWidth}%` }]} />
          </View>
          <Text style={styles.segmentValue}>{(segment.confidence * 100).toFixed(0)}%</Text>
        </View>
      );
    },
    []
  );

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (wakeWord.isAudioRecording && wakeWord.recording.startedAt) {
      interval = setInterval(() => {
        setRecordingElapsed(Date.now() - (wakeWord.recording.startedAt ?? Date.now()));
      }, 200);
    } else {
      setRecordingElapsed(0);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [wakeWord.isAudioRecording, wakeWord.recording.startedAt]);

  useEffect(() => {
    return () => {
      if (playbackRef.current) {
        playbackRef.current.unloadAsync().catch(() => {
          /* noop */
        });
      }
    };
  }, []);

  // Update battery stats periodically when listening
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (wakeWord.isListening || wakeWord.isRecording) {
      // Update battery stats every 2 seconds while active
      interval = setInterval(() => {
        const stats = wakeWord.voiceService?.getBatteryStats();
        if (stats) {
          setBatteryStats(stats);
        }
      }, 2000);

      // Get initial stats
      const stats = wakeWord.voiceService?.getBatteryStats();
      if (stats) {
        setBatteryStats(stats);
      }
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [wakeWord.isListening, wakeWord.isRecording, wakeWord.voiceService]);

  const handleStopPlayback = useCallback(async () => {
    if (playbackRef.current) {
      try {
        await playbackRef.current.stopAsync();
      } catch (error) {
        console.warn('[WakeWordScreen] stopAsync failed:', error);
      }
      try {
        await playbackRef.current.unloadAsync();
      } catch (error) {
        console.warn('[WakeWordScreen] unloadAsync failed:', error);
      }
      playbackRef.current = null;
    }
    setPlayingUri(null);
  }, []);

  const handlePlayRecording = useCallback(
    async (recording: RecordingResult) => {
      try {
        setIsPlaybackLoading(true);
        await handleStopPlayback();

        const { sound } = await Audio.Sound.createAsync(
          { uri: recording.uri },
          { shouldPlay: true }
        );

        playbackRef.current = sound;
        setPlayingUri(recording.uri);

        sound.setOnPlaybackStatusUpdate((status) => {
          if (!status.isLoaded) {
            return;
          }
          if (status.didJustFinish) {
            setPlayingUri(null);
            sound.unloadAsync().catch(() => {
              /* noop */
            });
            playbackRef.current = null;
          }
        });

        await sound.playAsync();
      } catch (error) {
        console.error('[WakeWordScreen] Failed to play recording:', error);
        setPlayingUri(null);
      } finally {
        setIsPlaybackLoading(false);
      }
    },
    [handleStopPlayback]
  );

  const handleTogglePlayback = useCallback(
    async (recording: RecordingResult) => {
      if (playingUri === recording.uri) {
        await handleStopPlayback();
        return;
      }
      await handlePlayRecording(recording);
    },
    [handlePlayRecording, handleStopPlayback, playingUri]
  );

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
        return `👂 Listening for "${WAKE_WORD_DISPLAY}"...`;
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
    <View style={styles.screen}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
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

        {/* Wake Phrase Telemetry */}
        {wakeWord.lastWakeWordMatch && (
          <View style={styles.stageContainer}>
            <View style={styles.stageHeader}>
              <View
                style={[
                  styles.stageBadge,
                  { backgroundColor: getStageColor(wakeWord.lastWakeWordMatch.stage) },
                ]}
              >
                <Text style={styles.stageBadgeText}>
                  {formatStageLabel(wakeWord.lastWakeWordMatch.stage)}
                </Text>
              </View>
              <View style={styles.stageConfidenceChip}>
                <Text style={styles.stageConfidenceValue}>
                  {(wakeWord.lastWakeWordMatch.confidence * 100).toFixed(0)}%
                </Text>
                <Text style={styles.stageConfidenceLabel}>overall</Text>
              </View>
            </View>
            <Text style={styles.stageDescription}>
              {formatStageDescription(wakeWord.lastWakeWordMatch.stage)}
            </Text>

            <View style={styles.stageSegments}>
              {renderSegmentConfidence(
                'Wake prefix signal',
                wakeWord.lastWakeWordMatch.segments?.prefix ?? null
              )}
              {renderSegmentConfidence(
                'Command tail signal',
                wakeWord.lastWakeWordMatch.segments?.suffix ?? null
              )}
              {!wakeWord.lastWakeWordMatch.segments && (
                <Text style={styles.segmentPlaceholder}>Waiting for segments…</Text>
              )}
            </View>

            {wakeWord.lastWakeWordMatch.source && (
              <Text style={styles.stageSourceText}>
                Source: {wakeWord.lastWakeWordMatch.source}
              </Text>
            )}
            <Text style={styles.silenceHint}>
              Recording runs for {(FIXED_RECORDING_DURATION_MS / 1000).toFixed(0)} seconds
              automatically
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
                {wakeWord.isRecording ? 'Start speaking...' : `Say "${WAKE_WORD_DISPLAY}" to begin`}
              </Text>
            )}
          </View>
        )}

        {wakeWord.isAudioRecording && wakeWord.recording.startedAt && (
          <View style={styles.liveRecordingContainer}>
            <Text style={styles.liveRecordingText}>
              🔴 Recording • {formatDuration(recordingElapsed)}
            </Text>
          </View>
        )}

        {/* Error Display */}
        {wakeWord.lastError && !wakeWord.lastError.isRecoverable && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>❌ Error</Text>
            <Text style={styles.errorText}>
              {wakeWord.lastError.message || 'An error occurred'}
            </Text>
            <Text style={styles.errorHint}>Code: {wakeWord.lastError.code || 'Unknown'}</Text>
          </View>
        )}

        {/* Instructions */}
        <View style={styles.instructionsContainer}>
          <Text style={styles.instructionsTitle}>💡 How It Works</Text>
          <Text style={styles.instructionItem}>1. Tap &quot;Start Listening&quot;</Text>
          <Text style={styles.instructionItem}>2. Say &quot;{WAKE_WORD_DISPLAY}&quot;</Text>
          <Text style={styles.instructionItem}>3. Watch the stage card turn green</Text>
          <Text style={styles.instructionItem}>4. Deliver your message clearly</Text>
          <Text style={styles.instructionItem}>
            5. Recording ends automatically after 10 seconds
          </Text>
        </View>

        {wakeWord.recordings.length > 0 && (
          <View style={styles.recordingsContainer}>
            <Text style={styles.sectionTitle}>🎧 Saved Recordings</Text>
            <ScrollView
              style={styles.recordingsList}
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
            >
              {wakeWord.recordings.map((recording, index) => {
                const label = `Recording #${wakeWord.recordings.length - index}`;
                return (
                  <View
                    key={`${recording.uri}-${recording.startedAt}-${recording.reason}`}
                    style={styles.recordingRow}
                  >
                    <View style={styles.recordingMeta}>
                      <Text style={styles.recordingTitle}>{label}</Text>
                      <Text style={styles.recordingSubtitle}>
                        {formatDuration(recording.durationMillis)} ·{' '}
                        {new Date(recording.startedAt).toLocaleTimeString()}
                      </Text>
                      <Text style={styles.recordingReason}>
                        Stopped: {formatStopReason(recording.reason)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.playButton,
                        playingUri === recording.uri && styles.playButtonActive,
                      ]}
                      onPress={() => handleTogglePlayback(recording)}
                      disabled={isPlaybackLoading && playingUri !== recording.uri}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.playButtonText}>
                        {playingUri === recording.uri
                          ? 'Stop'
                          : isPlaybackLoading && playingUri !== recording.uri
                            ? 'Loading...'
                            : 'Play'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Debug Info Toggle */}
        <TouchableOpacity style={styles.debugToggle} onPress={() => setShowDebug(!showDebug)}>
          <Text style={styles.debugToggleText}>{showDebug ? '▼' : '▶'} Debug Info</Text>
        </TouchableOpacity>

        {/* Battery Stats Toggle */}
        <TouchableOpacity
          style={styles.batteryToggle}
          onPress={() => {
            setShowBatteryStats(!showBatteryStats);
            if (!showBatteryStats) {
              const stats = wakeWord.voiceService?.getBatteryStats();
              if (stats) setBatteryStats(stats);
            }
          }}
        >
          <Text style={styles.batteryToggleText}>
            {showBatteryStats ? '▼' : '▶'} Battery Usage Statistics 🔋
          </Text>
        </TouchableOpacity>

        {/* Battery Statistics Display */}
        {showBatteryStats && batteryStats && (
          <View style={styles.batteryStatsContainer}>
            <Text style={styles.batteryStatsTitle}>⚡ Detailed Power Consumption</Text>

            {/* Real-time Impact */}
            <View style={styles.batterySection}>
              <Text style={styles.batterySectionTitle}>📊 Current Impact</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Power Draw:</Text>
                <Text style={[styles.batteryValue, styles.batteryHighlight]}>
                  {batteryStats.currentListeningPowerMw.toFixed(1)} mW
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Hourly Drain:</Text>
                <Text style={[styles.batteryValue, styles.batteryHighlight]}>
                  {batteryStats.projectedHourlyDrainPercent.toFixed(3)}%/hr
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Runtime @ Current:</Text>
                <Text style={[styles.batteryValue, styles.batteryHighlight]}>
                  {batteryStats.projectedHoursUntilFullDrain.toFixed(1)} hours
                </Text>
              </View>
            </View>

            {/* Session Overview */}
            <View style={styles.batterySection}>
              <Text style={styles.batterySectionTitle}>⏱️ Session Duration</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Listening Time:</Text>
                <Text style={styles.batteryValue}>
                  {formatDuration(batteryStats.totalListeningTimeMs)}
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Processing Time:</Text>
                <Text style={styles.batteryValue}>
                  {formatDuration(batteryStats.totalRecognizingTimeMs)}
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Idle Time:</Text>
                <Text style={styles.batteryValue}>
                  {formatDuration(batteryStats.totalIdleTimeMs)}
                </Text>
              </View>
            </View>

            {/* Power Breakdown */}
            <View style={styles.batterySection}>
              <Text style={styles.batterySectionTitle}>🔌 Power Consumption</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Listening:</Text>
                <Text style={styles.batteryValue}>
                  {batteryStats.estimatedListeningPowerMwh.toFixed(3)} mWh
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Processing:</Text>
                <Text style={styles.batteryValue}>
                  {batteryStats.estimatedRecognizingPowerMwh.toFixed(3)} mWh
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Idle:</Text>
                <Text style={styles.batteryValue}>
                  {batteryStats.estimatedIdlePowerMwh.toFixed(3)} mWh
                </Text>
              </View>
              <View style={[styles.batteryRow, styles.batteryTotalRow]}>
                <Text style={styles.batteryLabelBold}>TOTAL:</Text>
                <Text style={[styles.batteryValue, styles.batteryValueBold]}>
                  {batteryStats.estimatedTotalPowerMwh.toFixed(3)} mWh
                </Text>
              </View>
            </View>

            {/* Battery Impact */}
            <View style={styles.batterySection}>
              <Text style={styles.batterySectionTitle}>🔋 Battery Impact (15 Wh typical)</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Battery Drained:</Text>
                <Text style={[styles.batteryValue, styles.batteryDanger]}>
                  {batteryStats.estimatedBatteryDrainPercent.toFixed(4)}%
                </Text>
              </View>
              <View style={styles.batteryProgressBar}>
                <View
                  style={[
                    styles.batteryProgressFill,
                    {
                      width: `${Math.min(batteryStats.estimatedBatteryDrainPercent * 10, 100)}%`,
                      backgroundColor:
                        batteryStats.estimatedBatteryDrainPercent > 1 ? '#FF3B30' : '#4CD964',
                    },
                  ]}
                />
              </View>
            </View>

            {/* Activity Stats */}
            <View style={styles.batterySection}>
              <Text style={styles.batterySectionTitle}>📈 Activity Counters</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Recognition Cycles:</Text>
                <Text style={styles.batteryValue}>{batteryStats.recognitionCycles}</Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Successful:</Text>
                <Text style={styles.batteryValue}>{batteryStats.successfulRecognitions}</Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Partial Results:</Text>
                <Text style={styles.batteryValue}>{batteryStats.partialResultsReceived}</Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Auto Restarts:</Text>
                <Text style={styles.batteryValue}>{batteryStats.restarts}</Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Error Recoveries:</Text>
                <Text style={styles.batteryValue}>{batteryStats.errorRecoveries}</Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Fatal Errors:</Text>
                <Text style={styles.batteryValue}>{batteryStats.nonRecoverableErrors}</Text>
              </View>
            </View>

            {/* Performance Metrics */}
            <View style={styles.batterySection}>
              <Text style={styles.batterySectionTitle}>⚡ Performance</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Avg Recognition:</Text>
                <Text style={styles.batteryValue}>
                  {batteryStats.averageRecognitionDurationMs.toFixed(0)} ms
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Longest Recognition:</Text>
                <Text style={styles.batteryValue}>{batteryStats.longestRecognitionMs} ms</Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>Avg Restart Delay:</Text>
                <Text style={styles.batteryValue}>
                  {batteryStats.averageRestartDelayMs.toFixed(0)} ms
                </Text>
              </View>
            </View>

            {/* Real-World Estimates */}
            <View style={styles.batterySection}>
              <Text style={styles.batterySectionTitle}>🌍 Real-World Estimates</Text>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>@ 100% Battery:</Text>
                <Text style={styles.batteryValue}>
                  {(100 / batteryStats.projectedHourlyDrainPercent).toFixed(1)} hours
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>@ 50% Battery:</Text>
                <Text style={styles.batteryValue}>
                  {(50 / batteryStats.projectedHourlyDrainPercent).toFixed(1)} hours
                </Text>
              </View>
              <View style={styles.batteryRow}>
                <Text style={styles.batteryLabel}>@ 20% Battery:</Text>
                <Text style={styles.batteryValue}>
                  {(20 / batteryStats.projectedHourlyDrainPercent).toFixed(1)} hours
                </Text>
              </View>
            </View>

            <View style={styles.batteryDisclaimer}>
              <Text style={styles.batteryDisclaimerText}>
                ⚠️ Estimates based on Android SpeechRecognizer benchmarks. Actual consumption varies
                by device, microphone sensitivity, and background processes. Add 20-30% overhead for
                real-world usage.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.batteryResetButton}
              onPress={() => {
                wakeWord.voiceService?.resetBatteryStats();
                const stats = wakeWord.voiceService?.getBatteryStats();
                if (stats) setBatteryStats(stats);
              }}
            >
              <Text style={styles.batteryResetButtonText}>Reset Statistics</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Debug Information */}
        {showDebug && (
          <ScrollView style={styles.debugContainer} nestedScrollEnabled>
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
                <View style={styles.debugRow}>
                  <Text style={styles.debugLabel}>Stage:</Text>
                  <Text style={styles.debugValue}>
                    {formatStageLabel(wakeWord.lastWakeWordMatch.stage)}
                  </Text>
                </View>
                {wakeWord.lastWakeWordMatch.source && (
                  <View style={styles.debugRow}>
                    <Text style={styles.debugLabel}>Source:</Text>
                    <Text style={styles.debugValue}>{wakeWord.lastWakeWordMatch.source}</Text>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        )}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollView: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 40,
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

  // Stage Telemetry
  stageContainer: {
    backgroundColor: '#ffffff',
    padding: 18,
    borderRadius: 14,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  stageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  stageBadge: {
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  stageBadgeText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  stageConfidenceChip: {
    backgroundColor: '#f2f2f7',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignItems: 'flex-end',
  },
  stageConfidenceValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  stageConfidenceLabel: {
    fontSize: 12,
    color: '#6c6c70',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stageDescription: {
    fontSize: 14,
    color: '#4a4a4a',
    marginBottom: 12,
    lineHeight: 20,
  },
  stageSegments: {
    marginBottom: 8,
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  segmentLabel: {
    width: 130,
    fontSize: 12,
    color: '#6c6c70',
    fontWeight: '600',
  },
  segmentBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#ededed',
    borderRadius: 4,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  segmentFill: {
    height: '100%',
    backgroundColor: '#4CD964',
    borderRadius: 4,
  },
  segmentValue: {
    width: 50,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  segmentPlaceholder: {
    fontSize: 12,
    color: '#8e8e93',
    fontStyle: 'italic',
  },
  stageSourceText: {
    fontSize: 12,
    color: '#8e8e93',
    marginTop: 6,
  },
  silenceHint: {
    fontSize: 11,
    color: '#8e8e93',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  liveRecordingContainer: {
    backgroundColor: '#ffecec',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ff9da3',
  },
  liveRecordingText: {
    color: '#d70015',
    fontWeight: '600',
    textAlign: 'center',
  },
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
  recordingsContainer: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  recordingsList: {
    maxHeight: 280,
    marginTop: 8,
  },
  recordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  recordingMeta: {
    flex: 1,
    marginRight: 12,
  },
  recordingTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1a1a1a',
  },
  recordingSubtitle: {
    fontSize: 13,
    color: '#6c6c70',
    marginTop: 2,
  },
  recordingReason: {
    fontSize: 12,
    color: '#8e8e93',
    marginTop: 2,
  },
  playButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#007AFF',
  },
  playButtonActive: {
    backgroundColor: '#FF3B30',
  },
  playButtonText: {
    color: '#ffffff',
    fontWeight: '600',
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

  // Battery Stats Toggle
  batteryToggle: {
    padding: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  batteryToggleText: {
    fontSize: 14,
    color: '#4CD964',
    fontWeight: '600',
  },

  // Battery Stats Container
  batteryStatsContainer: {
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  batteryStatsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CD964',
    marginBottom: 16,
    textAlign: 'center',
  },
  batterySection: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  batterySectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FF9500',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  batteryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  batteryLabel: {
    fontSize: 13,
    color: '#999',
    fontWeight: '500',
  },
  batteryValue: {
    fontSize: 13,
    color: '#fff',
    fontFamily: 'monospace',
  },
  batteryLabelBold: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '700',
  },
  batteryValueBold: {
    fontSize: 14,
    fontWeight: '700',
  },
  batteryHighlight: {
    color: '#4CD964',
    fontWeight: '700',
    fontSize: 14,
  },
  batteryDanger: {
    color: '#FF3B30',
    fontWeight: '700',
  },
  batteryTotalRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#444',
  },
  batteryProgressBar: {
    height: 24,
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    marginTop: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#444',
  },
  batteryProgressFill: {
    height: '100%',
    borderRadius: 12,
  },
  batteryDisclaimer: {
    backgroundColor: '#2a2a2a',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#FF9500',
  },
  batteryDisclaimerText: {
    fontSize: 11,
    color: '#999',
    lineHeight: 16,
  },
  batteryResetButton: {
    backgroundColor: '#FF3B30',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  batteryResetButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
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
  bottomSpacer: {
    height: 32,
  },
});
