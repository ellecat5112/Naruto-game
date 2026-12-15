import { SAVE_KEY } from '../config';

export interface SaveData {
  version: 1;
  savedAt: number;
  state: Record<string, unknown>;
  player: { x: number; y: number; hp: number; chakra: number; selected: number };
  diffs: [number, number][];
}

export function writeSave(data: SaveData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Save failed', err);
    return false;
  }
}

export function readSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    return data.version === 1 ? data : null;
  } catch {
    return null;
  }
}
