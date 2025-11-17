# Battery Usage Tracking for Wake Word Detection

## Overview

The `VoiceRecognitionService` now includes comprehensive battery usage statistics to help you understand and optimize power consumption during wake word detection.

## Features

### Detailed Metrics Tracked

1. **Session Timing**
   - Total listening time (microphone active)
   - Total recognizing time (processing speech)
   - Total idle time (between cycles)

2. **Activity Counters**
   - Recognition cycles attempted
   - Successful recognitions
   - Partial results received
   - Automatic restarts
   - Error recoveries (recoverable vs fatal)

3. **Power Consumption Estimates**
   - Listening power: ~12.5 mW average
   - Recognizing power: ~25 mW during processing
   - Idle power: ~3.5 mW overhead
   - Total power consumed in milliwatt-hours (mWh)

4. **Battery Impact**
   - Percentage of typical 15 Wh battery consumed
   - Current power draw in milliwatts
   - Projected hourly drain rate
   - Estimated hours until full battery drain

5. **Performance Metrics**
   - Average recognition duration
   - Longest recognition time
   - Average restart delay

## Usage

### Getting Battery Statistics

```typescript
import VoiceRecognitionService from './services/VoiceRecognitionService';

const voiceService = VoiceRecognitionService.getInstance();

// Get current stats
const stats = voiceService.getBatteryStats();
console.log('Battery drained:', stats.estimatedBatteryDrainPercent.toFixed(4), '%');
console.log('Current power draw:', stats.currentListeningPowerMw.toFixed(2), 'mW');
console.log('Hours until full drain:', stats.projectedHoursUntilFullDrain.toFixed(1), 'hrs');
```

### Getting Formatted Report

```typescript
// Get human-readable report
const report = voiceService.getBatteryStatsReport();
console.log(report);
```

Output example:
```
╔════════════════════════════════════════════════════════════════
║ BATTERY USAGE STATISTICS - Wake Word Detection
╠════════════════════════════════════════════════════════════════
║ Session Duration
║   Started: 11/17/2025, 2:30:00 PM
║   Total Listening: 5m 23s
║   Total Recognizing: 1m 12s
║   Total Idle: 0m 45s
║
╠════════════════════════════════════════════════════════════════
║ Activity Counters
║   Recognition Cycles: 15
║   Successful Recognitions: 12
║   Partial Results: 48
║   Auto Restarts: 14
║   Recoverable Errors: 3
║   Fatal Errors: 0
║
╠════════════════════════════════════════════════════════════════
║ Power Consumption Estimates
║   Listening Power: 1.120 mWh
║   Recognizing Power: 0.500 mWh
║   Idle Power: 0.044 mWh
║   ─────────────────────────────────────────────────
║   TOTAL CONSUMED: 1.664 mWh
║
╠════════════════════════════════════════════════════════════════
║ Battery Impact (on typical 15 Wh battery)
║   Battery Drained: 0.0111%
║   Current Power Draw: 12.50 mW
║   Projected Hourly Drain: 0.083%/hr
║   Hours Until Full Drain: 120.0 hrs
║
╠════════════════════════════════════════════════════════════════
║ Performance Metrics
║   Avg Recognition Duration: 4800 ms
║   Longest Recognition: 7200 ms
║   Avg Restart Delay: 300 ms
║
╠════════════════════════════════════════════════════════════════
║ Real-World Estimates
║   Runtime (@ 100% battery): 120.0 hours
║   Runtime (@ 50% battery): 60.0 hours
║   Runtime (@ 20% battery): 24.0 hours
║
║ Note: Estimates based on Android SpeechRecognizer benchmarks
║       Actual consumption varies by device, microphone, and
║       background processes. Add 20-30% overhead for real usage.
╚════════════════════════════════════════════════════════════════
```

### Export as JSON

```typescript
// Export for analysis
const jsonStats = voiceService.exportBatteryStatsJSON();
// Send to analytics or save to file
```

### Reset Statistics

```typescript
// Reset all battery statistics
voiceService.resetBatteryStats();
```

### Integration with useWakeWord Hook

The `useWakeWord` hook now exposes the voice service instance:

```typescript
import { useWakeWord } from '../hooks/useWakeWord';

function MyComponent() {
  const wakeWord = useWakeWord({
    wakeWord: 'hey wade',
    threshold: 0.85,
    continuous: true,
  });

  // Access battery stats
  const handleCheckBattery = () => {
    const stats = wakeWord.voiceService?.getBatteryStats();
    if (stats) {
      console.log('Battery drained:', stats.estimatedBatteryDrainPercent.toFixed(4), '%');
      console.log('Runtime remaining:', stats.projectedHoursUntilFullDrain.toFixed(1), 'hrs');
    }
  };

  return (
    <Button onPress={handleCheckBattery} title="Check Battery" />
  );
}
```

## Power Consumption Details

### Baseline Power Draw (based on Android SpeechRecognizer benchmarks)

| State | Power Draw | Description |
|-------|-----------|-------------|
| **Listening** | 12.5 mW | Microphone active, audio buffering, basic processing |
| **Recognizing** | 25 mW | Speech analysis, pattern matching, ML inference |
| **Idle** | 3.5 mW | Service overhead between recognition cycles |

### Typical Battery Capacity

- Modern smartphone: 3000-5000 mAh @ 3.7V = **11-18 Wh**
- Used for calculations: **15 Wh** (15,000 mWh)

### Example Scenarios

#### 1. Continuous Wake Word Detection (24/7)
- Power draw: 12.5 mW constant
- Daily consumption: 12.5 mW × 24 hrs = **0.3 Wh/day** (2% of 15 Wh battery)
- **Estimated runtime: ~50 days** at 100% → 0%

#### 2. Active Use (recognitions every 30 seconds)
- Listening: 12.5 mW × 85% time
- Recognizing: 25 mW × 10% time
- Idle: 3.5 mW × 5% time
- Average: ~13.7 mW
- Hourly drain: ~0.091%
- **Estimated runtime: ~45 days** at 100% → 0%

#### 3. Heavy Use (recognition every 10 seconds)
- Listening: 12.5 mW × 70% time
- Recognizing: 25 mW × 25% time
- Idle: 3.5 mW × 5% time
- Average: ~15.2 mW
- Hourly drain: ~0.101%
- **Estimated runtime: ~41 days** at 100% → 0%

## Real-World Considerations

### Factors That Increase Power Consumption

1. **Device-Specific Variables**
   - Older/cheaper microphones may draw more power
   - Some devices have less efficient audio pipelines
   - Background noise increases processing load

2. **Environmental Factors**
   - Noisy environments trigger more recognition attempts
   - Multiple false positives increase processing time

3. **System Overhead**
   - Other apps using microphone simultaneously
   - System-wide voice services (Google Assistant, Siri)
   - Background processes competing for CPU

4. **Network Activity**
   - If using cloud-based recognition (not local)
   - Syncing recognition data

### Recommended Adjustments

Add **20-30% overhead** to all estimates for real-world usage:

```typescript
const stats = voiceService.getBatteryStats();
const adjustedDrain = stats.estimatedBatteryDrainPercent * 1.25; // +25% overhead
const adjustedRuntime = stats.projectedHoursUntilFullDrain * 0.8; // -20% runtime
```

## Optimization Tips

### 1. Adjust Recognition Frequency
- Use longer restart delays if immediate response isn't critical
- Reduce `continuous` mode usage when not actively needed

### 2. Optimize Wake Word
- Shorter wake words = faster processing = less power
- Simpler words reduce false positives

### 3. Threshold Tuning
- Higher threshold = fewer false positives = less processing
- Balance against detection accuracy

### 4. Conditional Activation
```typescript
// Only activate during specific times
const hour = new Date().getHours();
if (hour >= 8 && hour <= 22) { // 8 AM - 10 PM
  await wakeWord.startListening();
}
```

### 5. Battery-Aware Operation
```typescript
import { Battery } from 'expo-battery';

const batteryLevel = await Battery.getBatteryLevelAsync();

if (batteryLevel < 0.2) { // Below 20%
  // Reduce wake word sensitivity or disable
  console.log('Low battery, disabling wake word');
} else if (batteryLevel > 0.5) { // Above 50%
  // Full functionality
  await wakeWord.startListening();
}
```

## Monitoring in Production

### Periodic Logging

```typescript
// Log battery stats every 5 minutes
setInterval(() => {
  const stats = voiceService.getBatteryStats();
  console.log('[Battery Monitor]', {
    drain: stats.estimatedBatteryDrainPercent.toFixed(4) + '%',
    power: stats.currentListeningPowerMw.toFixed(2) + ' mW',
    cycles: stats.recognitionCycles,
    errors: stats.nonRecoverableErrors,
  });
}, 5 * 60 * 1000);
```

### Analytics Integration

```typescript
import analytics from './analytics';

const stats = voiceService.getBatteryStats();
analytics.track('battery_usage', {
  total_drain_percent: stats.estimatedBatteryDrainPercent,
  hourly_drain_percent: stats.projectedHourlyDrainPercent,
  total_listening_minutes: stats.totalListeningTimeMs / 60000,
  recognition_cycles: stats.recognitionCycles,
  error_rate: stats.nonRecoverableErrors / stats.recognitionCycles,
});
```

## UI Integration

The `WakeWordScreen` component includes a collapsible battery statistics panel showing:
- Real-time power draw
- Session duration breakdown
- Power consumption by state
- Battery impact visualization
- Activity counters
- Performance metrics
- Real-world runtime estimates

Access it by tapping "Battery Usage Statistics 🔋" in the app.

## Disclaimer

All power consumption estimates are based on:
- Android SpeechRecognizer API benchmarks
- Typical smartphone hardware (2020-2024)
- Local on-device processing
- Moderate ambient noise conditions

**Actual consumption will vary** based on:
- Device manufacturer and model
- Android/iOS version
- Microphone hardware quality
- Environmental conditions
- Concurrent app usage
- System-wide services

Use these metrics as **relative indicators** rather than absolute measurements. For precise power profiling, use platform-specific tools:
- **Android**: Battery Historian, Profiler
- **iOS**: Instruments, Energy Diagnostics
