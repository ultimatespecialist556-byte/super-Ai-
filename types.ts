
export enum AppMode {
  CHAT = 'CHAT',
  VOICE = 'VOICE',
  PROBLEM_SOLVER = 'PROBLEM_SOLVER'
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  mode?: AppMode;
}

export interface TranscriptionItem {
  text: string;
  role: 'user' | 'assistant';
}
