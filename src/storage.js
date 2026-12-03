import { GRID_SIZE } from './engine.js';

const STORAGE_KEY = 'blockscapes_open_v2';

const DEFAULT_DATA = {
  soundEnabled: true,
  hapticsEnabled: true,
  bestScore: 0,
  powerupsUnlocked: false,
  currentGame: null,
};

export function loadStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_DATA),
      ...parsed,
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

export function saveStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function isValidSavedGame(game) {
  if (!game) return false;
  if (!Array.isArray(game.board) || game.board.length !== GRID_SIZE) return false;
  if (!Array.isArray(game.tray) || game.tray.length !== 3) return false;
  return true;
}
