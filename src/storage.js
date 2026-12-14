import { GRID_SIZE } from './engine.js';

const STORAGE_KEY = 'blockscapes_open_v3';
const PREV_STORAGE_KEY = 'blockscapes_open_v2';

const DEFAULT_DATA = {
  soundEnabled: true,
  hapticsEnabled: true,
  bestScore: 0,
  coins: 0,
  totalXp: 0,
  powerupsUnlocked: false,
  activeWallpaper: 'coast',
  activeMaterial: 'timber',
  unlockedWallpapers: ['coast'],
  unlockedMaterials: ['timber'],
  currentGame: null,
};

export function loadStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_DATA),
        ...parsed,
        unlockedWallpapers: Array.isArray(parsed.unlockedWallpapers)
          ? Array.from(new Set(['coast', ...parsed.unlockedWallpapers]))
          : ['coast'],
        unlockedMaterials: Array.isArray(parsed.unlockedMaterials)
          ? Array.from(new Set(['timber', ...parsed.unlockedMaterials]))
          : ['timber'],
      };
    }

    // Migrate bestScore & powerup unlock status from v2 if present
    const prevRaw = localStorage.getItem(PREV_STORAGE_KEY);
    if (prevRaw) {
      const prev = JSON.parse(prevRaw);
      return {
        ...structuredClone(DEFAULT_DATA),
        soundEnabled: prev.soundEnabled ?? true,
        hapticsEnabled: prev.hapticsEnabled ?? true,
        bestScore: prev.bestScore || 0,
        powerupsUnlocked: Boolean(prev.powerupsUnlocked),
      };
    }

    return structuredClone(DEFAULT_DATA);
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
