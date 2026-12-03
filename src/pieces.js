/**
 * Polyomino piece definitions & rotation helpers for Blockscapes Open.
 * Each piece cell has a [row, col] offset normalized to (0, 0).
 */

const RAW_SHAPES = [
  // Monomino & Dominoes
  { id: 'dot', cells: [[0, 0]], weight: 3.5 },
  { id: 'h2', cells: [[0, 0], [0, 1]], weight: 5 },
  { id: 'v2', cells: [[0, 0], [1, 0]], weight: 5 },
  { id: 'diag2_a', cells: [[0, 0], [1, 1]], weight: 2.2 },
  { id: 'diag2_b', cells: [[0, 1], [1, 0]], weight: 2.2 },

  // Trominoes
  { id: 'h3', cells: [[0, 0], [0, 1], [0, 2]], weight: 5.5 },
  { id: 'v3', cells: [[0, 0], [1, 0], [2, 0]], weight: 5.5 },
  { id: 'l3_tl', cells: [[0, 0], [0, 1], [1, 0]], weight: 5 },
  { id: 'l3_tr', cells: [[0, 0], [0, 1], [1, 1]], weight: 5 },
  { id: 'l3_bl', cells: [[0, 0], [1, 0], [1, 1]], weight: 5 },
  { id: 'l3_br', cells: [[0, 1], [1, 0], [1, 1]], weight: 5 },

  // Tetrominoes & 2x2
  { id: 'h4', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 4 },
  { id: 'v4', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 4 },
  { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 7 },

  // L & J tetrominoes
  { id: 'l4_a', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 3 },
  { id: 'l4_b', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], weight: 3 },
  { id: 'l4_c', cells: [[0, 0], [0, 1], [1, 0], [2, 0]], weight: 3 },
  { id: 'l4_d', cells: [[0, 0], [0, 1], [1, 1], [2, 1]], weight: 3 },
  { id: 'l4_e', cells: [[0, 0], [0, 1], [0, 2], [1, 0]], weight: 3 },
  { id: 'l4_f', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], weight: 3 },
  { id: 'l4_g', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], weight: 3 },
  { id: 'l4_h', cells: [[0, 2], [1, 0], [1, 1], [1, 2]], weight: 3 },

  // T tetrominoes
  { id: 't_down', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 3 },
  { id: 't_up', cells: [[0, 1], [1, 0], [1, 1], [1, 2]], weight: 3 },
  { id: 't_right', cells: [[0, 0], [1, 0], [1, 1], [2, 0]], weight: 3 },
  { id: 't_left', cells: [[0, 1], [1, 0], [1, 1], [2, 1]], weight: 3 },

  // S & Z tetrominoes
  { id: 's_h', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 2.5 },
  { id: 'z_h', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 2.5 },
  { id: 's_v', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], weight: 2.5 },
  { id: 'z_v', cells: [[0, 1], [1, 0], [1, 1], [2, 0]], weight: 2.5 },

  // Rectangles & Pentominoes & 3x3
  { id: 'rect_2x3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 2.2 },
  { id: 'rect_3x2', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], weight: 2.2 },
  { id: 'h5', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], weight: 2.2 },
  { id: 'v5', cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], weight: 2.2 },
  { id: 'sq3', cells: [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
    [2, 0], [2, 1], [2, 2],
  ], weight: 2.0 },

  // 3x3 Corner L shapes
  { id: 'bigL_tl', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], weight: 2 },
  { id: 'bigL_tr', cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], weight: 2 },
  { id: 'bigL_bl', cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], weight: 2 },
  { id: 'bigL_br', cells: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 2 },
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

const TOTAL_WEIGHT = PIECES.reduce((sum, p) => sum + p.weight, 0);

/**
 * Picks a weighted random piece from the catalog.
 */
export function pickRandomPiece(rng = Math.random) {
  let target = rng() * TOTAL_WEIGHT;
  for (const piece of PIECES) {
    target -= piece.weight;
    if (target <= 0) return piece;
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
 * Rotates a resolved piece 90° clockwise, preserving per-cell wood grains.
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
  };
}
