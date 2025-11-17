/**
 * VoiceRecognitionService - Production-grade speech recognition service
 *
 * This service provides a robust abstraction over @react-native-voice/voice with:
 * - Proper lifecycle management and cleanup
 * - Intelligent error handling and recovery
 * - Event categorization and filtering
 * - Continuous listening support with automatic restart
 * - Wake word detection with confidence scoring
 *
 * Architecture:
 * - Singleton pattern ensures single Voice instance
 * - State machine prevents race conditions
 * - Event debouncing prevents duplicate callbacks
 * - Exponential backoff for error recovery
 *
 * Based on Android SpeechRecognizer best practices:
 * - Always call destroy() when done
 * - Handle ERROR_CLIENT (5), ERROR_NO_MATCH (7), ERROR_RECOGNIZER_BUSY (8)
 * - Restart after onResults/onError for continuous listening
 */

import Voice, {
  SpeechResultsEvent,
  SpeechErrorEvent,
  SpeechStartEvent,
  SpeechEndEvent,
  SpeechRecognizedEvent,
} from '@react-native-voice/voice';

// Error codes from Android SpeechRecognizer
export enum SpeechErrorCode {
  NETWORK_TIMEOUT = 1,
  NETWORK = 2,
  AUDIO = 3,
  SERVER = 4,
  CLIENT = 5,
  SPEECH_TIMEOUT = 6,
  NO_MATCH = 7,
  RECOGNIZER_BUSY = 8,
  INSUFFICIENT_PERMISSIONS = 9,
}

export interface VoiceRecognitionConfig {
  locale?: string;
  continuous?: boolean;
  maxAlternatives?: number;
  returnPartialResults?: boolean;
  // Wake word specific
  wakeWord?: string;
  wakeWordThreshold?: number; // Confidence threshold 0-1
}

export interface RecognitionResult {
  text: string;
  confidence?: number;
  isFinal: boolean;
  timestamp: number;
}

export interface RecognitionError {
  code?: string | number;
  message?: string;
  isRecoverable: boolean;
  timestamp: number;
}

export type RecognitionState =
  | 'idle'
  | 'initializing'
  | 'listening'
  | 'recognizing'
  | 'stopping'
  | 'error';

export interface VoiceEventCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onResults?: (results: RecognitionResult[]) => void;
  onPartialResults?: (results: RecognitionResult[]) => void;
  onError?: (error: RecognitionError) => void;
  onStateChange?: (state: RecognitionState) => void;
}

class VoiceRecognitionService {
  private static instance: VoiceRecognitionService | null = null;

  private state: RecognitionState = 'idle';
  private callbacks: VoiceEventCallbacks = {};
  private config: VoiceRecognitionConfig = {
    locale: 'en-US',
    continuous: false,
    maxAlternatives: 5,
    returnPartialResults: true,
  };

  // Debouncing
  private lastEventTimestamp: number = 0;
  private readonly EVENT_DEBOUNCE_MS = 50;

  // Error recovery
  private consecutiveErrors = 0;
  private readonly MAX_CONSECUTIVE_ERRORS = 3;
  private restartTimeout: ReturnType<typeof setTimeout> | null = null;
  private readonly RESTART_DELAY_BASE_MS = 300;

  // Lifecycle tracking
  private isInitialized = false;
  private shouldContinue = false;

  // Bound event handlers (stored as properties)
  private boundSpeechStart: ((event: SpeechStartEvent) => void) | null = null;
  private boundSpeechEnd: ((event: SpeechEndEvent) => void) | null = null;
  private boundSpeechResults: ((event: SpeechResultsEvent) => void) | null = null;
  private boundSpeechPartialResults: ((event: SpeechResultsEvent) => void) | null = null;
  private boundSpeechError: ((event: SpeechErrorEvent) => void) | null = null;
  private boundSpeechRecognized: ((event: SpeechRecognizedEvent) => void) | null = null;

  // Event listener subscriptions
  private subscriptions: Array<{ remove: () => void }> = [];

  private constructor() {
    // Private constructor for singleton
    // Event listeners will be set up after Voice.isAvailable() confirms module is ready
    console.log('[VoiceService] Constructor called');
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): VoiceRecognitionService {
    if (!VoiceRecognitionService.instance) {
      VoiceRecognitionService.instance = new VoiceRecognitionService();
    }
    return VoiceRecognitionService.instance;
  }

  /**
   * Initialize the service and check availability
   */
  public async initialize(config?: Partial<VoiceRecognitionConfig>): Promise<boolean> {
    if (this.isInitialized) {
      console.log('[VoiceService] Already initialized, updating config');
      if (config) {
        this.config = { ...this.config, ...config };
      }
      return true;
    }

    try {
      // Check if voice recognition is available
      console.log('[VoiceService] Checking Voice.isAvailable()');
      const available = await Voice.isAvailable();
      console.log('[VoiceService] Voice.isAvailable() returned:', available);

      if (!available) {
        console.error('[VoiceService] Voice recognition not available');
        this.setState('error');
        return false;
      }

      // Set up event listeners AFTER confirming Voice module is available
      console.log('[VoiceService] Setting up event listeners');
      
      // Create bound handlers
      this.boundSpeechStart = this.handleSpeechStart.bind(this);
      this.boundSpeechEnd = this.handleSpeechEnd.bind(this);
      this.boundSpeechResults = this.handleSpeechResults.bind(this);
      this.boundSpeechPartialResults = this.handleSpeechPartialResults.bind(this);
      this.boundSpeechError = this.handleSpeechError.bind(this);
      this.boundSpeechRecognized = this.handleSpeechRecognized.bind(this);
      
      // Voice module uses NativeEventEmitter internally with _events registry
      // Assign handlers directly to the _events object properties
      const voiceEvents = (Voice as any)._events;
      if (voiceEvents) {
        voiceEvents.onSpeechStart = this.boundSpeechStart;
        voiceEvents.onSpeechEnd = this.boundSpeechEnd;
        voiceEvents.onSpeechResults = this.boundSpeechResults;
        voiceEvents.onSpeechPartialResults = this.boundSpeechPartialResults;
        voiceEvents.onSpeechError = this.boundSpeechError;
        voiceEvents.onSpeechRecognized = this.boundSpeechRecognized;
        
        // Verify assignment
        console.log('[VoiceService] Event listeners attached:', {
          onSpeechStart: voiceEvents.onSpeechStart === this.boundSpeechStart,
          onSpeechEnd: voiceEvents.onSpeechEnd === this.boundSpeechEnd,
          onSpeechResults: voiceEvents.onSpeechResults === this.boundSpeechResults,
        });
      } else {
        console.error('[VoiceService] Cannot access Voice._events');
      }

      // Apply configuration
      if (config) {
        this.config = { ...this.config, ...config };
      }

      this.isInitialized = true;
      this.setState('idle');
      console.log('[VoiceService] Initialized successfully');
      return true;
    } catch (error) {
      console.error('[VoiceService] Initialization failed:', error);
      this.setState('error');
      return false;
    }
  }

  /**
   * Start voice recognition
   */
  public async start(callbacks?: VoiceEventCallbacks): Promise<boolean> {
    if (!this.isInitialized) {
      console.error('[VoiceService] Not initialized - call initialize() first');
      return false;
    }

    if (this.state === 'listening' || this.state === 'recognizing') {
      console.log('[VoiceService] Already listening');
      return true;
    }

    try {
      // Update callbacks if provided
      if (callbacks) {
        this.callbacks = { ...this.callbacks, ...callbacks };
      }

      this.shouldContinue = this.config.continuous || false;
      this.setState('initializing');

      // Clear any pending restarts
      this.clearRestartTimeout();

      // Start voice recognition
      console.log('[VoiceService] Starting Voice.start with locale:', this.config.locale);
      console.log('[VoiceService] Continuous mode:', this.shouldContinue);
      console.log('[VoiceService] Current state before start:', this.state);
      
      await Voice.start(this.config.locale || 'en-US');

      this.setState('listening');
      console.log('[VoiceService] Started listening successfully, shouldContinue:', this.shouldContinue);
      return true;
    } catch (error) {
      console.error('[VoiceService] Failed to start:', error);
      this.handleError({
        message: error instanceof Error ? error.message : 'Failed to start',
        isRecoverable: true,
        timestamp: Date.now(),
      });
      return false;
    }
  }

  /**
   * Stop voice recognition
   */
  public async stop(): Promise<void> {
    if (this.state === 'idle' || this.state === 'stopping') {
      return;
    }

    try {
      this.shouldContinue = false;
      this.clearRestartTimeout();
      this.setState('stopping');

      await Voice.stop();

      this.setState('idle');
      console.log('[VoiceService] Stopped');
    } catch (error) {
      console.error('[VoiceService] Error stopping:', error);
      this.setState('error');
    }
  }

  /**
   * Cancel current recognition (no final results)
   */
  public async cancel(): Promise<void> {
    try {
      this.shouldContinue = false;
      this.clearRestartTimeout();

      await Voice.cancel();

      this.setState('idle');
      console.log('[VoiceService] Cancelled');
    } catch (error) {
      console.error('[VoiceService] Error cancelling:', error);
    }
  }

  /**
   * Destroy service and cleanup
   */
  public async destroy(): Promise<void> {
    try {
      this.shouldContinue = false;
      this.clearRestartTimeout();

      await Voice.destroy();
      Voice.removeAllListeners();

      this.isInitialized = false;
      this.state = 'idle';
      this.callbacks = {};
      this.consecutiveErrors = 0;

      console.log('[VoiceService] Destroyed');
    } catch (error) {
      console.error('[VoiceService] Error destroying:', error);
    }
  }

  /**
   * Update configuration
   */
  public updateConfig(config: Partial<VoiceRecognitionConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current state
   */
  public getState(): RecognitionState {
    return this.state;
  }

  /**
   * Check if currently listening
   */
  public isListening(): boolean {
    return this.state === 'listening' || this.state === 'recognizing';
  }

  /**
   * Test if Voice module is working
   */
  public async testVoiceModule(): Promise<void> {
    console.log('[VoiceService] Testing Voice module...');
    try {
      const available = await Voice.isAvailable();
      console.log('[VoiceService] Voice.isAvailable():', available);
      
      console.log('[VoiceService] Voice module methods:', {
        start: typeof Voice.start,
        stop: typeof Voice.stop,
        cancel: typeof Voice.cancel,
        destroy: typeof Voice.destroy,
        isAvailable: typeof Voice.isAvailable,
      });
      
      console.log('[VoiceService] Voice module:', Voice);
    } catch (error) {
      console.error('[VoiceService] Error testing Voice module:', error);
    }
  }

  // Private methods

  private handleSpeechStart(_event: SpeechStartEvent): void {
    console.log('[VoiceService] ===== SPEECH START EVENT FIRED =====');
    console.log('[VoiceService] Current state:', this.state);
    console.log('[VoiceService] shouldContinue:', this.shouldContinue);
    
    if (this.shouldDebounce()) {
      console.log('[VoiceService] Event debounced');
      return;
    }
    
    if (this.state !== 'listening' && this.state !== 'recognizing') {
      console.log('[VoiceService] Ignoring speech start - not actively listening');
      return;
    }

    console.log('[VoiceService] Speech detected - processing');
    this.setState('recognizing');
    this.callbacks.onStart?.();
  }

  private handleSpeechEnd(_event: SpeechEndEvent): void {
    if (this.shouldDebounce()) return;
    if (this.state !== 'listening' && this.state !== 'recognizing') {
      console.log('[VoiceService] Ignoring speech end - not actively listening');
      return;
    }

    console.log('[VoiceService] Speech ended, continuous:', this.shouldContinue);
    this.callbacks.onEnd?.();

    // Restart if continuous mode and not manually stopped
    if (this.shouldContinue && this.state !== 'stopping') {
      console.log('[VoiceService] Scheduling restart for continuous listening');
      this.scheduleRestart();
    } else {
      this.setState('idle');
    }
  }

  private handleSpeechResults(event: SpeechResultsEvent): void {
    if (this.shouldDebounce()) return;
    if (this.state !== 'listening' && this.state !== 'recognizing') {
      console.log('[VoiceService] Ignoring results - not actively listening');
      return;
    }

    console.log('[VoiceService] Final results raw event:', JSON.stringify(event));
    console.log('[VoiceService] Final results:', event.value, 'continuous:', this.shouldContinue);

    // Reset error counter on successful recognition
    this.consecutiveErrors = 0;

    if (event.value && event.value.length > 0) {
      const results: RecognitionResult[] = event.value.map((text, index) => ({
        text,
        confidence: this.estimateConfidence(text, index),
        isFinal: true,
        timestamp: Date.now(),
      }));

      this.callbacks.onResults?.(results);
    }

    // Restart if continuous mode
    if (this.shouldContinue && this.state !== 'stopping') {
      this.scheduleRestart();
    } else {
      this.setState('idle');
    }
  }

  private handleSpeechPartialResults(event: SpeechResultsEvent): void {
    if (this.shouldDebounce()) return;
    if (this.state !== 'listening' && this.state !== 'recognizing') {
      return; // Silently ignore
    }

    console.log('[VoiceService] Partial results raw event:', JSON.stringify(event));
    console.log('[VoiceService] Partial results:', event.value, 'Text:', event.value?.[0]);

    if (event.value && event.value.length > 0) {
      const results: RecognitionResult[] = event.value.map((text, index) => ({
        text,
        confidence: this.estimateConfidence(text, index),
        isFinal: false,
        timestamp: Date.now(),
      }));

      this.callbacks.onPartialResults?.(results);
    }
  }

  private handleSpeechRecognized(_event: SpeechRecognizedEvent): void {
    // Recognition started - state machine already updated
  }

  private handleSpeechError(event: SpeechErrorEvent): void {
    const errorCode = event.error?.code;
    const errorMessage = event.error?.message || 'Unknown error';

    // Filter out expected/recoverable errors
    const isRecoverable = this.isRecoverableError(errorCode);

    // Only log non-recoverable errors
    if (!isRecoverable) {
      console.log('[VoiceService] Error:', errorCode, errorMessage);
    } else {
      console.log('[VoiceService] Recoverable error (ignored):', errorCode);
    }

    if (!isRecoverable) {
      // Only increment for non-recoverable errors
      this.consecutiveErrors++;

      const error: RecognitionError = {
        code: errorCode,
        message: errorMessage,
        isRecoverable,
        timestamp: Date.now(),
      };

      this.callbacks.onError?.(error);
    }

    // Check if we should stop due to too many errors
    if (this.consecutiveErrors >= this.MAX_CONSECUTIVE_ERRORS) {
      console.error('[VoiceService] Too many consecutive errors, stopping');
      this.shouldContinue = false;
      this.setState('error');
      return;
    }

    // Restart if continuous mode and error is recoverable
    if (this.shouldContinue && isRecoverable && this.state !== 'stopping') {
      this.scheduleRestart(true);
    } else if (!isRecoverable) {
      this.setState('error');
    }
  };

  private isRecoverableError(errorCode?: string | number): boolean {
    if (errorCode === undefined || errorCode === null) {
      return true;
    }

    const code = typeof errorCode === 'string' ? parseInt(errorCode, 10) : errorCode;

    // These errors are expected and recoverable
    const recoverableErrors = [
      SpeechErrorCode.CLIENT, // 5 - Other client side errors
      SpeechErrorCode.NO_MATCH, // 7 - No recognition result matched
      SpeechErrorCode.SPEECH_TIMEOUT, // 6 - No speech input
      11, // Server didn't understand - common with wake words
    ];

    return recoverableErrors.includes(code);
  }

  private scheduleRestart(isErrorRecovery = false): void {
    if (!this.shouldContinue) return;

    this.clearRestartTimeout();

    // Use exponential backoff for error recovery
    const delay = isErrorRecovery
      ? this.RESTART_DELAY_BASE_MS * Math.pow(2, Math.min(this.consecutiveErrors, 3))
      : this.RESTART_DELAY_BASE_MS;

    console.log(`[VoiceService] Scheduling restart in ${delay}ms`);

    this.restartTimeout = setTimeout(async () => {
      try {
        console.log('[VoiceService] Restarting...');
        await Voice.start(this.config.locale || 'en-US');
        this.setState('listening');
      } catch (error) {
        console.error('[VoiceService] Restart failed:', error);
        this.handleError({
          message: 'Failed to restart',
          isRecoverable: true,
          timestamp: Date.now(),
        });
      }
    }, delay);
  }

  private clearRestartTimeout(): void {
    if (this.restartTimeout) {
      clearTimeout(this.restartTimeout);
      this.restartTimeout = null;
    }
  }

  private handleError(error: RecognitionError): void {
    this.setState('error');
    this.callbacks.onError?.(error);
  }

  private setState(newState: RecognitionState): void {
    if (this.state !== newState) {
      console.log(`[VoiceService] State: ${this.state} -> ${newState}`);
      this.state = newState;
      this.callbacks.onStateChange?.(newState);
    }
  }

  private shouldDebounce(): boolean {
    const now = Date.now();
    if (now - this.lastEventTimestamp < this.EVENT_DEBOUNCE_MS) {
      return true;
    }
    this.lastEventTimestamp = now;
    return false;
  }

  private estimateConfidence(text: string, index: number): number {
    // First result typically has highest confidence
    // This is an estimation since Voice library doesn't provide confidence scores
    const baseConfidence = 0.95 - index * 0.1;
    const lengthBonus = Math.min(text.length / 100, 0.05); // Longer = slightly more confident
    return Math.max(0.5, Math.min(1.0, baseConfidence + lengthBonus));
  }
}

export default VoiceRecognitionService;
