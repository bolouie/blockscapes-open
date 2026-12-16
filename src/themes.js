/**
 * Unlockable Scenic Wallpapers, Block Materials & Stepped Journey Progression.
 */

export const MASTERY_XP_STEP = 10000;
export const MASTERY_COIN_REWARD = 30;

export const WALLPAPERS = [
  {
    id: 'coast',
    name: 'Tropical Coast',
    price: 0,
    xpStart: 0,
    xpMilestone: 0,
    previewGradient: 'linear-gradient(180deg, #0c7ae0 0%, #6ac2ff 68%, #0e6396 100%)',
    themeColor: '#0c7ae0',
    isDark: false,
  },
  {
    id: 'sunset',
    name: 'Sunset Dunes',
    price: 150,
    xpStart: 0,
    xpMilestone: 2500,
    previewGradient: 'linear-gradient(180deg, #ff6b4a 0%, #ffc46b 65%, #8c3f2b 100%)',
    themeColor: '#ff6b4a',
    isDark: false,
  },
  {
    id: 'mountains',
    name: 'Misty Pines',
    price: 275,
    xpStart: 2500,
    xpMilestone: 7500, // +5,000 XP
    previewGradient: 'linear-gradient(180deg, #3c7d9c 0%, #a5d4dc 62%, #1d4a4f 100%)',
    themeColor: '#3c7d9c',
    isDark: false,
  },
  {
    id: 'sakura',
    name: 'Sakura Lake',
    price: 450,
    xpStart: 7500,
    xpMilestone: 17500, // +10,000 XP
    previewGradient: 'linear-gradient(180deg, #6ba8e5 0%, #ffd6e7 66%, #456896 100%)',
    themeColor: '#6ba8e5',
    isDark: false,
  },
  {
    id: 'aurora',
    name: 'Aurora Night',
    price: 700,
    xpStart: 17500,
    xpMilestone: 37500, // +20,000 XP
    previewGradient: 'linear-gradient(180deg, #071224 0%, #197b68 58%, #091d2e 100%)',
    themeColor: '#071224',
    isDark: true,
  },
];

export const MATERIALS = [
  {
    id: 'timber',
    name: 'Classic Timber',
    description: 'Golden maple, honey oak, cedar & walnut',
    price: 0,
    swatches: ['#e8a653', '#d48534', '#efc174', '#b86a24'],
  },
  {
    id: 'mahogany',
    name: 'Dark Mahogany',
    description: 'Rich roasted cherry & espresso walnut',
    price: 200,
    swatches: ['#a9522c', '#85381b', '#c66d3c', '#632612'],
  },
  {
    id: 'bamboo',
    name: 'Bamboo Grove',
    description: 'Sunlit golden bamboo with node rings',
    price: 350,
    swatches: ['#e9cf7c', '#d4b252', '#f2de9b', '#bfa042'],
  },
  {
    id: 'jade',
    name: 'Ocean Jade',
    description: 'Polished coastal sea-glass & jade stone',
    price: 550,
    swatches: ['#5cc9b5', '#349f96', '#82dfd0', '#247e7a'],
  },
];

export const WALLPAPER_MAP = Object.fromEntries(WALLPAPERS.map((w) => [w.id, w]));
export const MATERIAL_MAP = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));

export const MAX_WALLPAPER_XP = WALLPAPERS[WALLPAPERS.length - 1].xpMilestone;

/**
 * Computes tier-local Journey Level & progress bar state.
 * - Levels 1..4 track toward each wallpaper's stepped XP band (2.5k, 5k, 10k, 20k).
 * - Level 5+ tracks repeatable 10,000 XP Mastery Levels (+30 coins each).
 */
export function getJourneyStatus(unlockedWallpapers, totalXp = 0) {
  const locked = WALLPAPERS.filter(
    (w) => w.xpMilestone > 0 && !unlockedWallpapers.includes(w.id)
  ).sort((a, b) => a.xpMilestone - b.xpMilestone);

  if (locked.length > 0) {
    const target = locked[0];
    const level = WALLPAPERS.findIndex((w) => w.id === target.id);
    const tierSpan = target.xpMilestone - target.xpStart;
    const tierProgress = Math.max(0, Math.min(tierSpan, totalXp - target.xpStart));
    return {
      isMastery: false,
      level,
      wallpaper: target,
      tierProgress,
      tierSpan,
    };
  }

  const extraXp = Math.max(0, totalXp - MAX_WALLPAPER_XP);
  const masteryTier = Math.floor(extraXp / MASTERY_XP_STEP);
  return {
    isMastery: true,
    level: WALLPAPERS.length + masteryTier,
    wallpaper: null,
    tierProgress: extraXp % MASTERY_XP_STEP,
    tierSpan: MASTERY_XP_STEP,
  };
}
