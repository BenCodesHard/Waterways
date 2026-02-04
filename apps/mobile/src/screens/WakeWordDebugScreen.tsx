/**
 * Wake Word Debug Screen
 *
 * A development/QA screen for testing wake word detection.
 * Accessible from Settings screen in development mode.
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { useWakeWord, WAKE_WORD, DEFAULT_THRESHOLD } from '../wakeword';
import { WakeWordLogic, WakeWordMockControls, WakeWordStatusBanner } from '../components/wakeword';
import PrimaryButton from '../components/form/PrimaryButton';

const WakeWordDebugScreen: React.FC = () => {
  const router = useRouter();
  const [isActive, setIsActive] = useState(false);
  const { isListening, isLoading, detected, score, error, mode, startListening, stopListening } =
    useWakeWord();

  const handleToggle = async () => {
    if (isListening) {
      await stopListening();
      setIsActive(false);
    } else {
      await startListening();
      setIsActive(true);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Wake Word Logic for native mode */}
      <WakeWordLogic
        isActive={isActive && mode === 'native'}
        onDetection={() => console.log('[Debug] Detection!')}
        onScore={(event) => console.log('[Debug] Score:', event.score)}
        onError={(msg) => console.error('[Debug] Error:', msg)}
      />

      {/* Detection Banner */}
      <WakeWordStatusBanner visible={isActive} />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>🎤 Wake Word Debug</Text>
          <Text style={styles.subtitle}>Test &ldquo;{WAKE_WORD}&rdquo; detection</Text>
        </View>

        {/* Status Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Engine Status</Text>

          <View style={styles.statusRow}>
            <Text style={styles.label}>Mode:</Text>
            <Text style={[styles.value, mode === 'native' && styles.valueNative]}>
              {mode === 'native' ? '🟢 Native' : '🟡 Mock'}
            </Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.label}>State:</Text>
            <Text style={styles.value}>
              {isLoading ? '⏳ Loading...' : isListening ? '🎧 Listening' : '⏸️ Stopped'}
            </Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.label}>Score:</Text>
            <View style={styles.scoreBar}>
              <View style={[styles.scoreBarFill, { width: `${score * 100}%` }]} />
            </View>
            <Text style={styles.scoreText}>{(score * 100).toFixed(0)}%</Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.label}>Threshold:</Text>
            <Text style={styles.value}>{(DEFAULT_THRESHOLD * 100).toFixed(0)}%</Text>
          </View>

          <View style={styles.statusRow}>
            <Text style={styles.label}>Detected:</Text>
            <Text style={[styles.value, detected && styles.valueDetected]}>
              {detected ? '✅ YES' : '❌ No'}
            </Text>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>Error: {error}</Text>
            </View>
          )}
        </View>

        {/* Controls */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Controls</Text>

          <PrimaryButton
            label={isListening ? 'Stop Listening' : 'Start Listening'}
            onPress={handleToggle}
            style={[styles.button, isListening && styles.buttonActive]}
          />

          {mode === 'mock' && (
            <Text style={styles.mockNote}>
              Running in Mock mode (Expo Go). Use the controls below to simulate detection.
            </Text>
          )}
        </View>

        {/* Mock Controls (only in mock mode) */}
        {mode === 'mock' && <WakeWordMockControls style={styles.mockControls} />}

        {/* Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>How to Test</Text>
          <Text style={styles.infoText}>
            <Text style={styles.bold}>Native Mode (EAS Dev Client):</Text>
            {'\n'}1. Tap &ldquo;Start Listening&rdquo;
            {'\n'}2. Say &ldquo;{WAKE_WORD}&rdquo; clearly
            {'\n'}3. Watch for score and detection
          </Text>
          <Text style={[styles.infoText, { marginTop: 12 }]}>
            <Text style={styles.bold}>Mock Mode (Expo Go):</Text>
            {'\n'}1. Tap &ldquo;Start Listening&rdquo;
            {'\n'}2. Use mock controls to simulate
            {'\n'}3. Test UI feedback
          </Text>
        </View>

        {/* Back Button */}
        <PrimaryButton
          label="← Back to Settings"
          onPress={() => router.back()}
          style={styles.backButton}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#94a3b8',
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    color: '#94a3b8',
    width: 80,
  },
  value: {
    fontSize: 14,
    color: '#e2e8f0',
    fontWeight: '600',
    flex: 1,
  },
  valueNative: {
    color: '#22c55e',
  },
  valueDetected: {
    color: '#22c55e',
  },
  scoreBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#334155',
    borderRadius: 4,
    marginRight: 8,
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
    borderRadius: 4,
  },
  scoreText: {
    fontSize: 14,
    color: '#38bdf8',
    fontWeight: '600',
    width: 40,
    textAlign: 'right',
  },
  errorBox: {
    backgroundColor: '#7f1d1d',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  errorText: {
    fontSize: 12,
    color: '#fecaca',
  },
  button: {
    marginTop: 0,
  },
  buttonActive: {
    backgroundColor: '#dc2626',
  },
  mockNote: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 12,
    textAlign: 'center',
  },
  mockControls: {
    marginBottom: 16,
  },
  infoText: {
    fontSize: 14,
    color: '#cbd5e1',
    lineHeight: 22,
  },
  bold: {
    fontWeight: '700',
    color: '#f8fafc',
  },
  backButton: {
    marginTop: 8,
    backgroundColor: '#475569',
  },
});

export default WakeWordDebugScreen;
