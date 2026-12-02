export interface Milestone {
  id: number;
  name: string;
  tagline: string;
  locationName: string;
  position: [number, number, number]; // x, y, z coordinates
  npcName: string;
  npcRole: string;
  npcPosition: [number, number, number];
  npcRotation: number;
  unlocked: boolean;
  completed: boolean;
  inventoryItem?: {
    id: string;
    name: string;
    description: string;
    icon: string;
  };
  dialogue: {
    speaker: string;
    lines: string[];
    actionPrompt?: string;
  };
}

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export type GameState = 'title' | 'playing' | 'paused' | 'dialogue' | 'riddle' | 'minitask' | 'victory';

export interface PlayerInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  analogX?: number;
  analogY?: number;
  sprint: boolean;
  interact: boolean;
}
