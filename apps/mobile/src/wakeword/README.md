# Hey WaDE - Wake Word Detection System

On-device wake word detection for the Waterways mobile app using Edge Impulse.

## Overview

| Feature | Value |
|---------|-------|
| Wake Word | **"Hey WaDE"** |
| Detection Threshold | 70% confidence |
| Sample Rate | 16kHz |
| Engine | Edge Impulse C++ (native) |

## Quick Start

### 1. Basic Usage

```tsx
import { useWakeWord } from '../wakeword';

function MyComponent() {
  const { isListening, detected, score, startListening, stopListening } = useWakeWord();

  return (
    <View>
      <Button onPress={startListening} title="Start Listening" />
      {detected && <Text>Wake word detected! (Score: {score})</Text>}
    </View>
  );
}
```

### 2. With Detection Callback (JourneyScreen pattern)

```tsx
import { WakeWordLogic } from '../components/wakeword';

function JourneyScreen() {
  const [isWakeWordActive, setIsWakeWordActive] = useState(false);

  const handleDetection = () => {
    // Start recording, show UI, etc.
    console.log('Wake word detected!');
  };

  return (
    <View>
      <WakeWordLogic
        isActive={isWakeWordActive}
        onDetection={handleDetection}
        onError={(msg) => console.error(msg)}
      />
      <Button onPress={() => setIsWakeWordActive(true)} title="Enable Wake Word" />
    </View>
  );
}
```

### 3. Debug Screen

Navigate to **Settings → Wake Word Debug** to test detection and see real-time scores.

## Modes

| Mode | Environment | Detection |
|------|-------------|-----------|
| **Mock** | Expo Go | Simulated via UI buttons |
| **Native** | EAS Dev Client / APK | Real audio processing |

The mode is automatically detected. No code changes needed.

## Key Components

| Component | Purpose |
|-----------|---------|
| `useWakeWord()` | Main hook - state + controls |
| `WakeWordLogic` | Headless controller with callbacks |
| `WakeWordStatusBanner` | Animated detection banner |
| `WakeWordMockControls` | Debug controls for Expo Go |
| `MockWakeWordProvider` | Context provider (in _layout.tsx) |

## JourneyScreen Integration

The wake word is integrated into JourneyScreen:

1. User taps "Start listening" → `isWakeWordActive = true`
2. User says "Hey WaDE" → `handleWakeWordDetection()` fires
3. Recording starts automatically for observation capture
4. User ends journey → wake word stops

## Building

### Expo Go (Development)
```bash
npx expo start
```
Uses **mock mode** - test with on-screen buttons.

### EAS Dev Client (Native)
```bash
eas build --profile development --platform android
```
Uses **native mode** - real audio detection.

## Configuration

Edit `constants.ts`:

```typescript
export const WAKE_WORD = 'Hey WaDE';      // Display name
export const DEFAULT_THRESHOLD = 0.7;      // 0-1 confidence
export const SAMPLE_RATE = 16000;          // Hz
```

## Model Updates

1. Train new model in Edge Impulse Studio
2. Export as "C++ Library"
3. Replace contents of `models/edge impulse/`
4. Rebuild with EAS

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    App Layer                         │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────┐  │
│  │JourneyScreen│  │DebugScreen   │  │SettingsNav │  │
│  └──────┬──────┘  └───────┬──────┘  └────────────┘  │
│         │                 │                          │
│  ┌──────▼─────────────────▼──────┐                  │
│  │       useWakeWord Hook         │                  │
│  └──────┬──────────────────┬─────┘                  │
│         │                  │                         │
│  ┌──────▼──────┐    ┌──────▼──────┐                 │
│  │ MockContext │    │ WakeWordModule│                │
│  │ (Expo Go)   │    │ (Native)      │                │
│  └─────────────┘    └───────┬───────┘               │
│                             │                        │
└─────────────────────────────│────────────────────────┘
                              │
┌─────────────────────────────▼────────────────────────┐
│              Native Module (Android)                  │
│  ┌────────────────┐  ┌─────────────────────────────┐ │
│  │ Kotlin Bridge  │──│ C++ Edge Impulse Engine     │ │
│  └────────────────┘  └─────────────────────────────┘ │
└───────────────────────────────────────────────────────┘
```

## Files

```
apps/mobile/src/
├── wakeword/
│   ├── index.ts           # Exports
│   ├── types.ts           # TypeScript types
│   ├── constants.ts       # Configuration
│   ├── useWakeWord.ts     # Main hook
│   ├── mock/
│   │   └── MockContext.tsx
│   └── native/
│       └── WakeWordModule.ts
├── components/wakeword/
│   ├── WakeWordLogic.tsx
│   ├── WakeWordStatusBanner.tsx
│   └── WakeWordMockControls.tsx
└── screens/
    └── WakeWordDebugScreen.tsx
```
