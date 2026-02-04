/**
 * Wake Word Status Banner
 *
 * Shows the current wake word detection status.
 * Displays a banner when wake word is detected.
 */

import React, { useEffect, useMemo } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { useWakeWord, WAKE_WORD } from '../../wakeword';

interface WakeWordStatusBannerProps {
  /** Whether to show the banner */
  visible?: boolean;
  /** Optional style overrides */
  style?: object;
}

/**
 * Animated banner that shows when wake word is detected.
 */
export const WakeWordStatusBanner: React.FC<WakeWordStatusBannerProps> = ({
  visible = true,
  style,
}) => {
  const { detected, score, isListening, mode } = useWakeWord();
  // Use useMemo for Animated.Value to avoid lint warning about refs during render
  const animatedValue = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (detected) {
      // Animate in
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        // Stay visible
        Animated.delay(1500),
        // Animate out
        Animated.timing(animatedValue, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [detected, animatedValue]);

  if (!visible || !isListening) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        style,
        {
          opacity: animatedValue,
          transform: [
            {
              translateY: animatedValue.interpolate({
                inputRange: [0, 1],
                outputRange: [-50, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View style={styles.content}>
        <Text style={styles.icon}>🎯</Text>
        <Text style={styles.text}>&ldquo;{WAKE_WORD}&rdquo; detected!</Text>
        <Text style={styles.score}>{(score * 100).toFixed(0)}%</Text>
      </View>
      {mode === 'mock' && <Text style={styles.modeText}>(Mock Mode)</Text>}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
  content: {
    backgroundColor: '#166534',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  icon: {
    fontSize: 20,
  },
  text: {
    fontSize: 16,
    fontWeight: '700',
    color: '#dcfce7',
  },
  score: {
    fontSize: 14,
    fontWeight: '600',
    color: '#86efac',
    marginLeft: 4,
  },
  modeText: {
    textAlign: 'center',
    fontSize: 10,
    color: '#86efac',
    paddingBottom: 4,
    backgroundColor: '#166534',
  },
});

export default WakeWordStatusBanner;
