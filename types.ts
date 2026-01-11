
export type GameState = 'LOBBY' | 'PLAYING' | 'GAMEOVER' | 'LOADING' | 'LEVEL_TRANSITION';
export type TargetType = 'NORMAL' | 'BOMB' | 'BONUS' | 'TANK' | 'FREEZE' | 'GHOST' | 'SHIELD';

export interface GameTheme {
  name: string;
  emoji: string;
  targetEmoji: string;
  backgroundColor: string;
  accentColor: string;
  description: string;
}

export interface LevelBrief {
  title: string;
  objective: string;
  commentary: string;
}

export interface Target {
  id: number;
  x: number;
  y: number;
  size: number;
  points: number;
  createdAt: number;
  expiresAt: number;
  type: TargetType;
  driftX: number;
  driftY: number;
  hp: number; // For TANK types
}

export interface GameFeedback {
  comment: string;
  rank: string;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}
