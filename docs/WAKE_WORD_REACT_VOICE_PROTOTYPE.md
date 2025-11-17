# Wake Word Detection Prototype - "Hey Wade"

**Project**: Waterways Mobile App  
**Latest Build**: [Android APK (Expo)](https://expo.dev/accounts/tterry05/projects/mobile/builds/7c6f1044-4100-49bf-b7c5-d167b79e5a64)  
**Technology**: React Native + `@react-native-voice/voice` + Expo AV  

---

## Overview

This is a standalone voice-activated recording system that listens for "Hey Wade, start recording" and captures 10 seconds of audio. The implementation uses React Native with native iOS/Android speech APIs wrapped in singleton services, orchestrated by a custom hook managing the state machine.

**Core Flow**: Continuous listening → Wake word detection → 1-second delay → 10-second audio recording → Save with metadata

---

## System Architecture

```mermaid
graph TB
    subgraph UI["User Interface"]
        Screen["WakeWordScreen.tsx"]
    end
    
    subgraph Logic["Business Logic"]
        Hook["useWakeWord Hook"]
    end
    
    subgraph Services["Services"]
        Voice["VoiceRecognitionService"]
        Audio["AudioRecordingService"]
    end
    
    subgraph Native["Native APIs"]
        SpeechAPI["iOS Speech / Android SpeechRecognizer"]
        AudioAPI["AVFoundation / MediaRecorder"]
    end
    
    subgraph Utils["Utilities"]
        Matching["stringMatching.ts"]
    end
    
    Screen --> Hook
    Hook --> Voice
    Hook --> Audio
    Hook --> Matching
    Voice --> SpeechAPI
    Audio --> AudioAPI
```

**Data Flow**:

```mermaid
sequenceDiagram
    participant User
    participant Hook as useWakeWord
    participant Voice as VoiceService
    participant Audio as AudioService
    
    User->>Hook: startListening()
    Hook->>Voice: start()
    
    loop Continuous Recognition
        Voice-->>Hook: Streaming transcripts
        Hook->>Hook: Check wake word match
    end
    
    Note over Hook: "Hey Wade, start recording" detected
    
    Hook->>Hook: State: detected
    Hook->>Hook: Wait 1 second
    Hook->>Audio: startRecording()
    Hook->>Hook: Set 10s timer
    Hook->>Hook: State: recording
    
    par Recording
        Voice-->>Hook: Transcription
    and
        Note over Hook: 10s timer running
    end
    
    alt Manual stop requested
      Hook->>Audio: stopRecording('manual')
    else Timer expires
        Hook->>Audio: stopRecording('timeout')
    end
    
    Audio-->>Hook: RecordingResult {uri, duration, timestamps}
    Hook->>Hook: State: processing → listening
```

---

## Component Breakdown

### 1. `useWakeWord.ts` - State Machine Hook

**Location**: `apps/mobile/src/hooks/useWakeWord.ts`

Core orchestration logic. Manages lifecycle, detection, and recording coordination.

**State Machine**:

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> initializing: startListening()
    initializing --> listening: Services ready
    initializing --> error: Init failed
    
    listening --> detected: Wake word match
    detected --> recording: After 1s delay
    
    recording --> processing: 10s timeout
    recording --> processing: Manual stop
    
    processing --> listening: continuous mode
    processing --> idle: single-shot mode
    
    error --> idle: reset()
```

**Key Configuration**:
```typescript
interface WakeWordConfig {
  wakeWord: string;                   // Target phrase
  threshold?: number;                 // Match confidence 0-1 (default 0.85)
  recordingDurationMs?: number;       // Fixed duration (default 10000)
  recordingDelayMs?: number;          // Pre-record delay (default 1000)
  continuous?: boolean;               // Keep listening after record (default true)
  onWakeWordDetected?: (match: WakeWordMatch) => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onRecordingComplete?: (result: RecordingResult) => void;
}
```

**Returns**:
```typescript
{
  startListening: () => Promise<boolean>,
  stop: () => Promise<void>,
  reset: () => void,
  state: WakeWordState,
  isListening: boolean,
  isRecording: boolean,
  partialTranscript: string,
  finalTranscript: string,
  recordings: RecordingResult[],
  // ... more state
}
```

---

### 2. `VoiceRecognitionService.ts` - Speech Recognition Wrapper

**Location**: `apps/mobile/src/services/VoiceRecognitionService.ts`

Singleton wrapping `@react-native-voice/voice` for consistent cross-platform behavior.

**API**:
```typescript
class VoiceRecognitionService {
  static getInstance(): VoiceRecognitionService
  
  async initialize(config: {
    locale: string,
    continuous: boolean,
    maxAlternatives: number,
    returnPartialResults: boolean
  }): Promise<boolean>
  
  async start(callbacks: {
    onResults: (results: RecognitionResult[]) => void,
    onPartialResults: (results: RecognitionResult[]) => void,
    onError: (error: RecognitionError) => void,
    onStateChange: (state: RecognitionState) => void
  }): Promise<boolean>
  
  stop(): void
  isListening(): boolean
}
```

**Platform Requirements**:
- iOS: `NSSpeechRecognitionUsageDescription` in Info.plist
- Android: `RECORD_AUDIO` permission
- Physical device required (not Expo Go)

---

### 3. `AudioRecordingService.ts` - Audio Capture Wrapper

**Location**: `apps/mobile/src/services/AudioRecordingService.ts`

Singleton wrapping Expo AV for consistent recording with metadata tracking.

**API**:
```typescript
class AudioRecordingService {
  static getInstance(): AudioRecordingService
  
  async startRecording(): Promise<void>
  async stopRecording(reason: RecordingStopReason): Promise<RecordingResult | null>
  isRecording(): boolean
}

interface RecordingResult {
  uri: string;              // Local file path
  durationMillis: number;   // Actual duration
  reason: 'manual' | 'timeout';
  startedAt: number;        // Unix timestamp
  endedAt: number;          // Unix timestamp
}
```

**Configuration**:
- Audio mode: `HIGH_QUALITY` preset
- iOS: `allowsRecordingIOS: true`
- Android: `DoNotMix` interruption mode

---

### 4. `stringMatching.ts` - Wake Word Detection

**Location**: `apps/mobile/src/utils/stringMatching.ts`

Fuzzy matching algorithm with segmented confidence scoring.

**Algorithm**:
1. Normalize input: lowercase, strip punctuation
2. Calculate Levenshtein distance for variations
3. Split phrase into prefix ("hey wade") and suffix ("start recording")
4. Compute per-segment confidence scores
5. Apply threshold with primed-window logic

**Detection Flow**:

```mermaid
stateDiagram-v2
    [*] --> Listening
    
    Listening --> PrefixMatch: Strong prefix detected
    Listening --> FullMatch: Complete phrase detected
    Listening --> VariationMatch: Fuzzy variation detected
    
    PrefixMatch --> PrimedWindow: Enter boosted state
    PrimedWindow --> FullMatch: Lower threshold for suffix
    PrimedWindow --> Listening: Timeout
    
    FullMatch --> [*]: Trigger recording
    VariationMatch --> [*]: Trigger recording
```

**Primed Window**:
After detecting "Hey Wade" with high confidence, the system enters a 1.8-second window where it accepts lower-confidence completions (0.73 vs 0.85). This handles natural speech pauses.

**Example Matches**:

| Input | Normalized | Stage | Confidence | Triggered? |
|-------|-----------|-------|-----------|-----------|
| "Hey Wade, start recording" | "hey wade start recording" | Full | 1.0 | ✅ |
| "Hey Wade start the recording" | "hey wade start the recording" | Variation | 0.87 | ✅ |
| "Hey wait start recording" | "hey wait start recording" | Variation | 0.72 | ❌ (below threshold) |
| "Hey Wade" | "hey wade" | Prefix | 0.95 | ⚠️ Primes system |

---

### 5. `WakeWordScreen.tsx` - UI Implementation

**Location**: `apps/mobile/src/screens/WakeWordScreen.tsx`

Reference implementation showing hook integration with UI controls, real-time transcription display, and playback functionality.

**Key Features**:
- Visual state indicators (color-coded by state)
- Live transcription streaming
- Recording elapsed time counter
- Playback controls for saved recordings
- Debug panel with confidence metrics

---

## Wake Word Detection Technical Details

### Fuzzy Matching Parameters

```typescript
{
  threshold: 0.85,                      // Base confidence
  secondaryThresholdOffset: 0.12,       // Primed reduction (0.85 - 0.12 = 0.73)
  boostedSensitivityDurationMs: 4000,   // Boosted state duration
  primedWindowMs: 1800,                 // Prefix→suffix window
  minPrefixConfidence: 0.78             // Minimum to trigger priming
}
```

### Segment Confidence Calculation

```typescript
interface WakeWordMatch {
  isMatch: boolean;
  confidence: number;           // Overall confidence 0-1
  matchedText: string;          // What user actually said
  stage: 'prefix' | 'full' | 'variation';
  segments?: {
    prefix: { text: string, confidence: number },
    suffix: { text: string, confidence: number }
  };
}
```

---

## Recording Implementation Details

### Fixed Duration Design

**Why 10 seconds fixed?**
- Avoids premature stops from silence detection false positives
- Eliminates complex audio metering/threshold tuning
- Predictable battery usage (no continuous audio analysis)

### Recording Timer Flow

```typescript
// In useWakeWord.ts
const startAudioRecording = useCallback(async () => {
  await audioService.current.startRecording();
  setIsAudioRecording(true);
  
  // Start 10-second timer
  if (recordingDurationMs > 0) {
    recordingStopTimeout.current = setTimeout(() => {
      recordingStopTimeout.current = null;
      void stopAudioRecording('timeout');
    }, recordingDurationMs);
  }
}, [recordingDurationMs, stopAudioRecording]);
```



## Building From Scratch

### Required Dependencies

```bash
npm install @react-native-voice/voice expo-av
```

### Required Files

```
src/
├── hooks/
│   └── useWakeWord.ts              # State machine & orchestration
├── services/
│   ├── VoiceRecognitionService.ts  # Speech recognition wrapper
│   └── AudioRecordingService.ts    # Audio recording wrapper
└── utils/
    └── stringMatching.ts           # Wake word detection algorithm
```

### Permissions Configuration

**iOS** (`app.json`):
```json
{
  "expo": {
    "ios": {
      "infoPlist": {
        "NSMicrophoneUsageDescription": "Required for voice recording",
        "NSSpeechRecognitionUsageDescription": "Required for wake word detection"
      }
    }
  }
}
```

**Android** (`app.json`):
```json
{
  "expo": {
    "android": {
      "permissions": ["android.permission.RECORD_AUDIO"]
    }
  }
}
```

### Basic Usage

```typescript
import { useWakeWord } from './hooks/useWakeWord';

function MyComponent() {
  const wakeWord = useWakeWord({
    wakeWord: 'hey wade start recording',
    recordingDurationMs: 10000,
    onRecordingComplete: (recording) => {
      // Handle recording: upload, save to DB, etc.
      console.log('Saved:', recording.uri);
    }
  });

  return (
    <Button 
      onPress={() => wakeWord.isListening ? wakeWord.stop() : wakeWord.startListening()}
      title={wakeWord.isListening ? "Stop" : "Start"}
    />
  );
}
```

### Build Requirements

**Expo**:
```bash
# Requires custom dev client (not Expo Go)
eas build --profile development --platform android
eas build --profile development --platform ios
```

**React Native CLI**:
```bash
npx react-native run-android
npx react-native run-ios
```

---

## Customization

### Different Wake Phrase
```typescript
const wakeWord = useWakeWord({
  wakeWord: 'start voice note',
  threshold: 0.80  // Adjust as needed
});
```

### Variable Duration
```typescript
const wakeWord = useWakeWord({
  recordingDurationMs: userSettings.recordingLength  // e.g., 30000 for 30s
});
```

### Server Upload
```typescript
onRecordingComplete: async (recording) => {
  const formData = new FormData();
  formData.append('audio', {
    uri: recording.uri,
    type: 'audio/m4a',
    name: `${recording.startedAt}.m4a`
  });
  await fetch('https://api.example.com/recordings', {
    method: 'POST',
    body: formData
  });
}
```

### Database Integration
```typescript
onRecordingComplete: async (recording) => {
  await db.insert('recordings', {
    file_path: recording.uri,
    duration_ms: recording.durationMillis,
    created_at: new Date(recording.startedAt)
  });
}
```

---

## Troubleshooting

### Voice Recognition Not Available
- **Cause**: Running in Expo Go or simulator
- **Fix**: Build custom dev client with `eas build --profile development`

### Wake Word Not Detecting
- **Debug**: Enable debug panel, check `match.confidence` vs `threshold`
- **Fix**: Lower threshold to 0.75-0.80 or verify microphone permissions

### Recording Starts Immediately
- **Cause**: `recordingDelayMs` not set
- **Fix**: Ensure config includes `recordingDelayMs: 1000`

### Platform-Specific Issues

**iOS**:
- Requires physical device or simulator with Xcode 14+
- First launch triggers permission prompts
- Works offline with basic recognition, online for advanced

**Android**:
- Requires Google Play Services for best accuracy
- Test on API 24+ (Android 7.0+)
- Some OEM skins need manual permission grants

---

## Performance Characteristics

**Battery**: ~2-5% per hour during continuous listening  
**Memory**: Recordings written to disk, not held in memory  
**Network**: Speech recognition works offline on both platforms  
**CPU**: Minimal during listening, spikes during detection/recording  

---

## Technical Notes

- **Singleton Pattern**: Services prevent multiple instances competing for microphone
- **State Machine**: Prevents race conditions between detection and recording
- **Fuzzy Matching**: Levenshtein distance handles speech recognition errors
- **Primed Window**: Statistical boost after prefix detection improves UX
- **Fixed Duration**: Removes complexity and unpredictability of silence detection
- **TypeScript**: Full type safety across state machine and service boundaries

---

## Resources

- **Source Code**: `apps/mobile/src/` in this repository
- **Latest Build**: [Android APK](https://expo.dev/accounts/tterry05/projects/mobile/builds/7c6f1044-4100-49bf-b7c5-d167b79e5a64)
- **Dependencies**:
  - [@react-native-voice/voice](https://github.com/react-native-voice/voice) - Native speech recognition
  - [Expo AV](https://docs.expo.dev/versions/latest/sdk/av/) - Audio recording

---

## Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| Singleton services | Prevent microphone conflicts |
| Fixed 10s duration | Eliminate silence detection complexity |
| Primed window | Handle natural speech pauses |
| State machine hook | Centralize lifecycle management |
| Fuzzy matching | Handle speech recognition variations |
| TypeScript throughout | Type safety across async boundaries |
| Expo AV over native | Simpler API, cross-platform consistency |
