/**
 * Polyomino piece definitions, score-paced dealing, and rotation helpers.
 */

const RAW_SHAPES = [
  // Monomino, Dominoes & Diagonals
  { id: 'dot', cells: [[0, 0]], weight: 3.2, tier: 'easy' },
  { id: 'h2', cells: [[0, 0], [0, 1]], weight: 4.8, tier: 'easy' },
  { id: 'v2', cells: [[0, 0], [1, 0]], weight: 4.8, tier: 'easy' },
  { id: 'diag2_a', cells: [[0, 0], [1, 1]], weight: 2.3, tier: 'spicy' },
  { id: 'diag2_b', cells: [[0, 1], [1, 0]], weight: 2.3, tier: 'spicy' },
  { id: 'diag3_a', cells: [[0, 0], [1, 1], [2, 2]], weight: 1.0, tier: 'hard' },
  { id: 'diag3_b', cells: [[0, 2], [1, 1], [2, 0]], weight: 1.0, tier: 'hard' },

  // Trominoes
  { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], weight: 5.0, tier: 'easy' },
  { id: 'v3', cells: [[0, 0], [1, 0], [2, 0]], weight: 5.0, tier: 'easy' },
  { id: 'l3_tl', cells: [[0, 0], [0, 1], [1, 0]], weight: 4.8, tier: 'easy' },
  { id: 'l3_tr', cells: [[0, 0], [0, 1], [1, 1]], weight: 4.8, tier: 'easy' },
  { id: 'l3_bl', cells: [[0, 0], [1, 0], [1, 1]], weight: 4.8, tier: 'easy' },
  { id: 'l3_br', cells: [[0, 1], [1, 0], [1, 1]], weight: 4.8, tier: 'easy' },

  // Tetrominoes & 2x2
  { id: 'h4', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 3.8, tier: 'medium' },
  { id: 'v4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 3.8, tier: 'medium' },
  { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 6.2, tier: 'easy' },

  // L & J tetrominoes
  { id: 'l4_a', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 3.0, tier: 'medium' },
  { id: 'l4_b', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], weight: 3.0, tier: 'medium' },
  { id: 'l4_c', cells: [[0, 0], [0, 1], [1, 0], [2, 0]], weight: 3.0, tier: 'medium' },
  { id: 'l4_d', cells: [[0, 0], [0, 1], [1, 1], [2, 1]], weight: 3.0, tier: 'medium' },
  { id: 'l4_e', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], weight: 3.0, tier: 'medium' },
  { id: 'l4_f', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], weight: 3.0, tier: 'medium' },
  { id: 'l4_g', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], weight: 3.0, tier: 'medium' },
  { id: 'l4_h', cells: [[0, 2], [1, 0], [1, 1], [1, 2]], weight: 3.0, tier: 'medium' },

  // T tetrominoes
  { id: 't_down', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 3.0, tier: 'medium' },
  { id: 't_up', cells: [[0, 1], [1, 0], [1, 1], [1, 2]], weight: 3.0, tier: 'medium' },
  { id: 't_right', cells: [[0, 0], [1, 0], [1, 1], [2, 0]], weight: 3.0, tier: 'medium' },
  { id: 't_left', cells: [[0, 1], [1, 0], [1, 1], [2, 1]], weight: 3.0, tier: 'medium' },

  // S & Z tetrominoes
  { id: 's_h', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 2.6, tier: 'spicy' },
  { id: 'z_h', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 2.6, tier: 'spicy' },
  { id: 's_v', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], weight: 2.6, tier: 'spicy' },
  { id: 'z_v', cells: [[0, 1], [1, 0], [1, 1], [2, 0]], weight: 2.6, tier: 'spicy' },

  // Rectangles, Pentominoes & 3x3
  { id: 'rect_2x3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 2.4, tier: 'hard' },
  { id: 'rect_3x2', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], weight: 2.4, tier: 'hard' },
  { id: 'h5', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], weight: 2.4, tier: 'hard' },
  { id: 'v5', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], weight: 2.4, tier: 'hard' },
  { id: 'sq3', cells: [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
    [2, 0], [2, 1], [2, 2],
  ], weight: 2.2, tier: 'hard' },

  // 3x3 Corner L shapes
  { id: 'bigL_tl', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], weight: 2.2, tier: 'hard' },
  { id: 'bigL_tr', cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], weight: 2.2, tier: 'hard' },
  { id: 'bigL_bl', cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], weight: 2.2, tier: 'hard' },
  { id: 'bigL_br', cells: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 2.2, tier: 'hard' },
];

export const PIECES = RAW_SHAPES.map((shape) => {
  const rows = Math.max(...shape.cells.map(([r]) => r)) + 1;
  const cols = Math.max(...shape.cells.map(([, c]) => c)) + 1;
  return {
    ...shape,
    rows,
    cols,
    size: shape.cells.length,
  };
});

export const PIECE_MAP = Object.fromEntries(PIECES.map((p) => [p.id, p]));

/**
 * Scales piece weights by current score so early rounds feel welcoming
 * and higher scores (500-1000+) introduce trickier shapes.
 */
function getEffectiveWeight(piece, score) {
  const progress = Math.min(1, Math.max(0, score / 1200));
  if (piece.tier === 'easy') return piece.weight * (1.15 - 0.35 * progress);
  if (piece.tier === 'spicy') return piece.weight * (0.85 + 0.55 * progress);
  if (piece.tier === 'hard') return piece.weight * (0.7 + 0.7 * progress);
  return piece.weight;
}

/**
 * Picks a weighted random piece paced to the current score.
 */
export function pickRandomPiece(rng = Math.random, score = 0) {
  const weights = PIECES.map((p) => getEffectiveWeight(p, score));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let target = rng() * total;
  for (let i = 0; i < PIECES.length; i++) {
    target -= weights[i];
    if (target <= 0) return PIECES[i];
  }
  return PIECES[PIECES.length - 1];
}

/**
 * Returns true if rotating a piece 90° clockwise produces the exact same cell footprint.
 */
export function isRotationSymmetric(piece) {
  const rotatedCells = piece.cells.map(([r, c]) => [c, piece.rows - 1 - r]);
  const origSet = new Set(piece.cells.map(([r, c]) => `${r},${c}`));
  return rotatedCells.every(([r, c]) => origSet.has(`${r},${c}`));
}

/**
 * Rotates a resolved piece 90° clockwise, preserving per-cell wood grains and coinIndex.
 */
export function rotatePiece90(piece) {
  const rotatedCells = piece.cells.map(([r, c]) => [c, piece.rows - 1 - r]);
  const grains = Array.isArray(piece.grains)
    ? piece.grains.slice()
    : piece.cells.map(() => piece.grain || 1);

  return {
    ...piece,
    cells: rotatedCells,
    rows: piece.cols,
    cols: piece.rows,
    grains,
    coinIndex: typeof piece.coinIndex === 'number' ? piece.coinIndex : -1,
  };
}
