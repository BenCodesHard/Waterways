import { Audio } from 'expo-av';
import { InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av/build/Audio.types';

export type RecordingStopReason = 'manual' | 'timeout';

export interface RecordingResult {
  uri: string;
  durationMillis: number;
  reason: RecordingStopReason;
  startedAt: number;
  endedAt: number;
}

class AudioRecordingService {
  private static instance: AudioRecordingService | null = null;

  private recording: Audio.Recording | null = null;
  private isConfigured = false;
  private recordingStartedAt = 0;

  private constructor() {}

  public static getInstance(): AudioRecordingService {
    if (!AudioRecordingService.instance) {
      AudioRecordingService.instance = new AudioRecordingService();
    }
    return AudioRecordingService.instance;
  }

  private async ensurePermissions(): Promise<void> {
    const permission = await Audio.requestPermissionsAsync();
    if (permission.status !== 'granted') {
      throw new Error('Microphone permission is required for audio recording');
    }
  }

  private async configureAudioMode(): Promise<void> {
    if (this.isConfigured) {
      return;
    }

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      interruptionModeIOS: InterruptionModeIOS.DoNotMix,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    this.isConfigured = true;
  }

  public async startRecording(): Promise<void> {
    await this.ensurePermissions();
    await this.configureAudioMode();

    if (this.recording) {
      await this.stopRecording('manual');
    }

    const recording = new Audio.Recording();
    await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
    await recording.startAsync();

    this.recording = recording;
    this.recordingStartedAt = Date.now();
  }

  public async stopRecording(reason: RecordingStopReason): Promise<RecordingResult | null> {
    if (!this.recording) {
      return null;
    }

    try {
      await this.recording.stopAndUnloadAsync();
    } catch (_error) {
      // Ignore stop errors if already stopped
    }

    const uri = this.recording.getURI();
    const status = await this.recording.getStatusAsync();
    const durationMillis =
      'durationMillis' in status && typeof status.durationMillis === 'number'
        ? status.durationMillis
        : Math.max(0, Date.now() - this.recordingStartedAt);

    const result = uri
      ? {
          uri,
          durationMillis,
          reason,
          startedAt: this.recordingStartedAt,
          endedAt: Date.now(),
        }
      : null;

    this.recording = null;
    return result;
  }

  public isRecording(): boolean {
    return this.recording !== null;
  }
}

export default AudioRecordingService;
