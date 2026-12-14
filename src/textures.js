/**
 * Procedural Canvas wood-grain & stone texture generator.
 * Produces rich, organic curved grain textures cached into CSS custom properties.
 */

const MATERIAL_PALETTES = {
  timber: [
    { base: ['#ebb05d', '#d78c38', '#ad611b'], dark: 'rgba(104, 46, 8, 0.24)', light: 'rgba(255, 236, 185, 0.22)', vertical: true, knot: true },
    { base: ['#d88d3f', '#bd6c22', '#8f480e'], dark: 'rgba(84, 34, 4, 0.26)', light: 'rgba(255, 224, 170, 0.18)', vertical: false, knot: false },
    { base: ['#f2c574', '#dda147', '#b57623'], dark: 'rgba(122, 68, 12, 0.22)', light: 'rgba(255, 246, 210, 0.24)', vertical: true, knot: false },
    { base: ['#c2732c', '#9f5116', '#743308'], dark: 'rgba(58, 20, 2, 0.28)', light: 'rgba(240, 185, 125, 0.16)', vertical: false, knot: true },
  ],
  mahogany: [
    { base: ['#b55d34', '#8e3c1a', '#64230b'], dark: 'rgba(46, 12, 2, 0.30)', light: 'rgba(242, 168, 125, 0.18)', vertical: true, knot: true },
    { base: ['#944320', '#702a0f', '#4c1805'], dark: 'rgba(34, 8, 2, 0.32)', light: 'rgba(225, 145, 102, 0.16)', vertical: false, knot: false },
    { base: ['#cc7544', '#a54f23', '#783210'], dark: 'rgba(62, 18, 4, 0.26)', light: 'rgba(250, 195, 150, 0.20)', vertical: true, knot: false },
    { base: ['#733018', '#521d0b', '#361004'], dark: 'rgba(24, 5, 1, 0.34)', light: 'rgba(195, 125, 92, 0.15)', vertical: false, knot: true },
  ],
  bamboo: [
    { base: ['#efd889', '#d8b655', '#ae8a2c'], dark: 'rgba(116, 86, 16, 0.22)', light: 'rgba(255, 250, 218, 0.28)', vertical: true, bamboo: true },
    { base: ['#dec066', '#c29d3c', '#98751d'], dark: 'rgba(98, 70, 10, 0.24)', light: 'rgba(255, 244, 200, 0.24)', vertical: false, bamboo: true },
    { base: ['#f5e39e', '#e1c46d', '#ba9737'], dark: 'rgba(128, 98, 24, 0.20)', light: 'rgba(255, 252, 228, 0.30)', vertical: true, bamboo: true },
    { base: ['#cbb056', '#ab8b30', '#836617'], dark: 'rgba(84, 60, 8, 0.25)', light: 'rgba(250, 236, 182, 0.20)', vertical: false, bamboo: true },
  ],
  jade: [
    { base: ['#6ad4c0', '#3ca999', '#1f776d'], dark: 'rgba(12, 68, 64, 0.22)', light: 'rgba(225, 255, 250, 0.32)', stone: true },
    { base: ['#4ab5a8', '#2a8a82', '#175e59'], dark: 'rgba(10, 52, 50, 0.24)', light: 'rgba(210, 252, 248, 0.28)', stone: true },
    { base: ['#8ce3d3', '#56bfb0', '#2e8b80'], dark: 'rgba(18, 82, 76, 0.20)', light: 'rgba(240, 255, 253, 0.35)', stone: true },
    { base: ['#38958d', '#216e69', '#124946'], dark: 'rgba(6, 40, 38, 0.26)', light: 'rgba(190, 244, 240, 0.24)', stone: true },
  ],
};

const textureCache = new Map();

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawWoodVariant(spec, seed) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createSeededRandom(seed);

  // Base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, spec.base[0]);
  grad.addColorStop(0.55, spec.base[1]);
  grad.addColorStop(1, spec.base[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (spec.stone) {
    // Soft translucent sea-glass / jade marble veins
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      const y0 = rng() * size;
      ctx.moveTo(-10, y0);
      ctx.bezierCurveTo(
        size * 0.3,
        y0 + (rng() - 0.5) * 44,
        size * 0.7,
        y0 + (rng() - 0.5) * 44,
        size + 10,
        y0 + (rng() - 0.5) * 28
      );
      ctx.strokeStyle = i % 2 === 0 ? spec.light : spec.dark;
      ctx.lineWidth = 2 + rng() * 5;
      ctx.stroke();
    }
    return canvas.toDataURL('image/png');
  }

  ctx.save();
  if (!spec.vertical) {
    ctx.translate(size / 2, size / 2);
    ctx.rotate(Math.PI / 2);
    ctx.translate(-size / 2, -size / 2);
  }

  // Organic curved wood-grain fibers
  const knotX = size * (0.28 + rng() * 0.44);
  const knotY = size * (0.25 + rng() * 0.5);

  for (let i = -2; i < 24; i++) {
    const xBase = (i / 22) * size + (rng() - 0.5) * 4;
    const distToKnot = xBase - knotX;
    const bend = spec.knot
      ? Math.sign(distToKnot || 1) * Math.max(0, 16 - Math.abs(distToKnot) * 0.32)
      : (rng() - 0.5) * 7;

    ctx.beginPath();
    ctx.moveTo(xBase, -6);
    ctx.bezierCurveTo(
      xBase + bend * 0.75,
      knotY - 26,
      xBase + bend * 0.9,
      knotY + 26,
      xBase + (rng() - 0.5) * 5,
      size + 6
    );
    ctx.strokeStyle = i % 3 === 0 ? spec.light : spec.dark;
    ctx.lineWidth = 0.8 + rng() * 1.9;
    ctx.stroke();
  }

  // Optional cathedral knot oval
  if (spec.knot) {
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.ellipse(knotX, knotY, r * 3.8, r * 9.5, 0.08, 0, Math.PI * 2);
      ctx.strokeStyle = spec.dark;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  // Bamboo node ridge
  if (spec.bamboo) {
    const nodeY = size * 0.52;
    ctx.fillStyle = spec.dark;
    ctx.fillRect(0, nodeY - 2, size, 3);
    ctx.fillStyle = spec.light;
    ctx.fillRect(0, nodeY + 1, size, 2);
  }

  // Subtle fine timber pores
  for (let p = 0; p < 34; p++) {
    const px = rng() * size;
    const py = rng() * size;
    const len = 6 + rng() * 14;
    ctx.fillStyle = spec.dark;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(px, py, 1, len);
  }

  ctx.restore();
  return canvas.toDataURL('image/png');
}

/**
 * Generates (and caches) 4 texture data URLs for the chosen material pack
 * and applies them to CSS variables `--tex-grain-1..4`.
 */
export function applyMaterialTextures(materialId = 'timber') {
  if (typeof document === 'undefined') return;
  const palette = MATERIAL_PALETTES[materialId] || MATERIAL_PALETTES.timber;

  let urls = textureCache.get(materialId);
  if (!urls) {
    urls = palette.map((spec, idx) =>
      drawWoodVariant(spec, (materialId.charCodeAt(0) * 97) + (idx + 1) * 1337)
    );
    textureCache.set(materialId, urls);
  }

  const root = document.documentElement.style;
  urls.forEach((url, idx) => {
    root.setProperty(`--tex-grain-${idx + 1}`, `url("${url}")`);
  });
}
