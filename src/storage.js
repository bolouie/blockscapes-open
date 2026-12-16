import { GRID_SIZE } from './engine.js';

const STORAGE_KEY = 'blockscapes_open_v4';
const V3_STORAGE_KEY = 'blockscapes_open_v3';
const V2_STORAGE_KEY = 'blockscapes_open_v2';

const DEFAULT_DATA = {
  soundEnabled: true,
  hapticsEnabled: true,
  bestScore: 0,
  legacyBestScore: 0,
  coins: 0,
  totalXp: 0,
  lastMasteryLevelAwarded: 0,
  powerupsUnlocked: false,
  activeWallpaper: 'coast',
  activeMaterial: 'timber',
  unlockedWallpapers: ['coast'],
  unlockedMaterials: ['timber'],
  currentGame: null,
};

function readJsonSafe(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function loadStorage() {
  try {
    const current = readJsonSafe(STORAGE_KEY);
    if (current) {
      return {
        ...structuredClone(DEFAULT_DATA),
        ...current,
        unlockedWallpapers: Array.isArray(current.unlockedWallpapers)
          ? Array.from(new Set(['coast', ...current.unlockedWallpapers]))
          : ['coast'],
        unlockedMaterials: Array.isArray(current.unlockedMaterials)
          ? Array.from(new Set(['timber', ...current.unlockedMaterials]))
          : ['timber'],
      };
    }

    // Clean v4 economy reset while keeping Legacy Best Record and audio/haptic preferences
    const v3 = readJsonSafe(V3_STORAGE_KEY);
    const v2 = readJsonSafe(V2_STORAGE_KEY);
    const legacyBest = Math.max(v3?.bestScore || 0, v2?.bestScore || 0);

    return {
      ...structuredClone(DEFAULT_DATA),
      soundEnabled: v3?.soundEnabled ?? v2?.soundEnabled ?? true,
      hapticsEnabled: v3?.hapticsEnabled ?? v2?.hapticsEnabled ?? true,
      legacyBestScore: legacyBest,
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
