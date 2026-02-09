export interface WakeWordEvent {
  confidence: number;
}

export interface WakeWordScores {
  noise: number;
  unknown: number;
  heyWade: number;
}

export interface WakeWordDebug {
  message: string;
}
