
export interface AccentOption {
  id: string;
  name: string;
  flag: string;
  voiceName: string; // Gemini voice name
  instruction: string;
}

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  isPartial?: boolean;
}

export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export type AppView = 'studio' | 'logic' | 'mistakes' | 'placement';
