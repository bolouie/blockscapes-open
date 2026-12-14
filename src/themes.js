/**
 * Unlockable Scenic Wallpapers & Block Material Themes.
 * Wallpapers can be unlocked via cumulative Journey XP OR bought early with Coins.
 */

export const WALLPAPERS = [
  {
    id: 'coast',
    name: 'Tropical Coast',
    price: 0,
    xpMilestone: 0,
    previewGradient: 'linear-gradient(180deg, #0c7ae0 0%, #6ac2ff 68%, #0e6396 100%)',
    themeColor: '#0c7ae0',
    isDark: false,
  },
  {
    id: 'sunset',
    name: 'Sunset Dunes',
    price: 100,
    xpMilestone: 3000,
    previewGradient: 'linear-gradient(180deg, #ff6b4a 0%, #ffc46b 65%, #8c3f2b 100%)',
    themeColor: '#ff6b4a',
    isDark: false,
  },
  {
    id: 'mountains',
    name: 'Misty Pines',
    price: 175,
    xpMilestone: 6000,
    previewGradient: 'linear-gradient(180deg, #3c7d9c 0%, #a5d4dc 62%, #1d4a4f 100%)',
    themeColor: '#3c7d9c',
    isDark: false,
  },
  {
    id: 'sakura',
    name: 'Sakura Lake',
    price: 250,
    xpMilestone: 10000,
    previewGradient: 'linear-gradient(180deg, #6ba8e5 0%, #ffd6e7 66%, #456896 100%)',
    themeColor: '#6ba8e5',
    isDark: false,
  },
  {
    id: 'aurora',
    name: 'Aurora Night',
    price: 350,
    xpMilestone: 15000,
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
    price: 150,
    swatches: ['#a9522c', '#85381b', '#c66d3c', '#632612'],
  },
  {
    id: 'bamboo',
    name: 'Bamboo Grove',
    description: 'Sunlit golden bamboo with node rings',
    price: 200,
    swatches: ['#e9cf7c', '#d4b252', '#f2de9b', '#bfa042'],
  },
  {
    id: 'jade',
    name: 'Ocean Jade',
    description: 'Polished coastal sea-glass & jade stone',
    price: 300,
    swatches: ['#5cc9b5', '#349f96', '#82dfd0', '#247e7a'],
  },
];

export const WALLPAPER_MAP = Object.fromEntries(WALLPAPERS.map((w) => [w.id, w]));
export const MATERIAL_MAP = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));

export function getNextJourneyWallpaper(unlockedWallpapers, totalXp) {
  const locked = WALLPAPERS.filter(
    (w) => w.xpMilestone > 0 && !unlockedWallpapers.includes(w.id)
  );
  if (locked.length === 0) return null;
  locked.sort((a, b) => a.xpMilestone - b.xpMilestone);
  return {
    wallpaper: locked[0],
    currentXp: totalXp,
    targetXp: locked[0].xpMilestone,
  };
}
