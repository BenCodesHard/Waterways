/**
 * Wake Word Debug Controls
 *
 * Mock controls for testing wake word detection in Expo Go.
 * Shows buttons to simulate detection events.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useMockWakeWord } from '../../wakeword';
import { WAKE_WORD } from '../../wakeword/constants';

interface WakeWordMockControlsProps {
  /** Optional style overrides */
  style?: object;
}

/**
 * Debug controls for simulating wake word events in Expo Go.
 */
export const WakeWordMockControls: React.FC<WakeWordMockControlsProps> = ({ style }) => {
  const { state, simulateDetection, simulateScore, setListening, reset } = useMockWakeWord();

  return (
    <View style={[styles.container, style]}>
      <Text style={styles.title}>🎤 Wake Word Mock Controls</Text>
      <Text style={styles.subtitle}>(Expo Go development mode)</Text>

      <View style={styles.statusRow}>
        <Text style={styles.label}>Status:</Text>
        <Text style={[styles.status, state.isListening && styles.statusActive]}>
          {state.isListening ? 'Listening' : 'Not Listening'}
        </Text>
      </View>

      <View style={styles.statusRow}>
        <Text style={styles.label}>Score:</Text>
        <Text style={styles.score}>{(state.score * 100).toFixed(0)}%</Text>
      </View>

      {state.detected && (
        <View style={styles.detectedBanner}>
          <Text style={styles.detectedText}>🎯 &ldquo;{WAKE_WORD}&rdquo; detected!</Text>
        </View>
      )}

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.button, state.isListening && styles.buttonActive]}
          onPress={() => setListening(!state.isListening)}
        >
          <Text style={styles.buttonText}>{state.isListening ? 'Stop' : 'Start'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.buttonDetect]}
          onPress={simulateDetection}
          disabled={!state.isListening}
        >
          <Text style={styles.buttonText}>Simulate &ldquo;{WAKE_WORD}&rdquo;</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sliderRow}>
        <Text style={styles.label}>Test Scores:</Text>
        <View style={styles.scoreButtons}>
          {[0.2, 0.5, 0.7, 0.9].map((scoreValue) => (
            <TouchableOpacity
              key={scoreValue}
              style={styles.scoreButton}
              onPress={() => simulateScore(scoreValue)}
              disabled={!state.isListening}
            >
              <Text style={styles.scoreButtonText}>{(scoreValue * 100).toFixed(0)}%</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <TouchableOpacity style={[styles.button, styles.buttonReset]} onPress={reset}>
        <Text style={styles.buttonText}>Reset</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    margin: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    color: '#94a3b8',
    marginRight: 8,
  },
  status: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  statusActive: {
    color: '#22c55e',
  },
  score: {
    fontSize: 14,
    color: '#38bdf8',
    fontWeight: '600',
  },
  detectedBanner: {
    backgroundColor: '#166534',
    borderRadius: 8,
    padding: 12,
    marginVertical: 12,
    alignItems: 'center',
  },
  detectedText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#dcfce7',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 8,
  },
  button: {
    flex: 1,
    backgroundColor: '#334155',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  buttonActive: {
    backgroundColor: '#dc2626',
  },
  buttonDetect: {
    backgroundColor: '#2563eb',
  },
  buttonReset: {
    backgroundColor: '#475569',
    marginTop: 12,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
  sliderRow: {
    marginTop: 16,
  },
  scoreButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 8,
  },
  scoreButton: {
    flex: 1,
    backgroundColor: '#475569',
    borderRadius: 6,
    paddingVertical: 8,
    alignItems: 'center',
  },
  scoreButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e2e8f0',
  },
});

export default WakeWordMockControls;
