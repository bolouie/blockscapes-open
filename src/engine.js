import {
  PIECE_MAP,
  isRotationSymmetric,
  pickRandomPiece,
  rotatePiece90,
} from './pieces.js';

export const GRID_SIZE = 8;
export const UNLOCK_SCORE = 500;
export const RETAIN_MIN_SCORE = 200;
export const ROTATES_PER_GAME = 3;
export const MAGNETS_PER_GAME = 2;

/**
 * Creates an empty 8x8 board. Each cell holds 0 (empty) or 1..4 wood tone variant.
 */
export function createEmptyBoard(size = GRID_SIZE) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function cloneBoard(board) {
  return board.map((row) => row.slice());
}

/**
 * Deals 3 wooden pieces, each block having a natural wood tone (1..4).
 */
export function dealTray(rng = Math.random) {
  return [0, 1, 2].map(() => {
    const piece = pickRandomPiece(rng);
    const grains = piece.cells.map(() => Math.floor(rng() * 4) + 1);
    return {
      id: piece.id,
      cells: piece.cells.map(([r, c]) => [r, c]),
      rows: piece.rows,
      cols: piece.cols,
      size: piece.size,
      grains,
    };
  });
}

/**
 * Normalizes a tray entry into a full piece object.
 */
export function resolveTrayPiece(entry) {
  if (!entry) return null;
  if (Array.isArray(entry.cells) && Array.isArray(entry.grains)) {
    return {
      ...entry,
      rows: entry.rows ?? Math.max(...entry.cells.map(([r]) => r)) + 1,
      cols: entry.cols ?? Math.max(...entry.cells.map(([, c]) => c)) + 1,
      size: entry.size ?? entry.cells.length,
    };
  }
  const def = PIECE_MAP[entry.id];
  if (!def) return null;
  const g = entry.grain || 1;
  return {
    ...def,
    grains: def.cells.map(() => g),
  };
}

export function createGameState(
  { bestScore = 0, powerupsUnlocked = false } = {},
  rng = Math.random
) {
  return {
    board: createEmptyBoard(GRID_SIZE),
    tray: dealTray(rng),
    score: 0,
    bestScore,
    streak: 0,
    totalClearedLines: 0,
    moves: 0,
    powerupsUnlocked,
    rotatesLeft: powerupsUnlocked ? ROTATES_PER_GAME : 0,
    magnetsLeft: powerupsUnlocked ? MAGNETS_PER_GAME : 0,
    stuckNeedsPowerup: false,
    gameOver: false,
  };
}

/**
 * Checks whether a piece can be placed with its top-left bounding box at (row, col).
 */
export function canPlacePiece(board, piece, row, col) {
  if (!piece) return false;
  const size = board.length;
  for (const [dr, dc] of piece.cells) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= size || c < 0 || c >= size) return false;
    if (board[r][c] !== 0) return false;
  }
  return true;
}

/**
 * Checks whether a piece fits anywhere on the board in its current orientation.
 */
export function hasAnyValidMove(board, piece) {
  if (!piece) return false;
  const size = board.length;
  const maxRow = size - piece.rows;
  const maxCol = size - piece.cols;
  for (let r = 0; r <= maxRow; r++) {
    for (let c = 0; c <= maxCol; c++) {
      if (canPlacePiece(board, piece, r, c)) return true;
    }
  }
  return false;
}

/**
 * Returns true if none of the remaining non-null tray pieces fit on the board as-is.
 */
export function hasNoMovesAsIs(board, tray) {
  const remaining = tray.filter(Boolean);
  if (remaining.length === 0) return false;
  return remaining.every((entry) => !hasAnyValidMove(board, resolveTrayPiece(entry)));
}

/**
 * Computes which rows and columns would clear if `piece` were placed at (row, col).
 * Individual 8x8 squares only — rows and columns clear, no 3x3 sub-boxes.
 */
export function findPotentialClears(board, piece, row, col) {
  const size = board.length;
  const placedSet = new Set();
  for (const [dr, dc] of piece.cells) {
    placedSet.add(`${row + dr},${col + dc}`);
  }

  const isFilled = (r, c) => board[r][c] !== 0 || placedSet.has(`${r},${c}`);

  const rows = [];
  for (let r = 0; r < size; r++) {
    let full = true;
    for (let c = 0; c < size; c++) {
      if (!isFilled(r, c)) {
        full = false;
        break;
      }
    }
    if (full) rows.push(r);
  }

  const cols = [];
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (!isFilled(r, c)) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }

  const clearedCells = new Set();
  for (const r of rows) {
    for (let c = 0; c < size; c++) clearedCells.add(`${r},${c}`);
  }
  for (const c of cols) {
    for (let r = 0; r < size; r++) clearedCells.add(`${r},${c}`);
  }

  return { rows, cols, clearedCells };
}

function evaluateEndState(board, tray, powerupsUnlocked, rotatesLeft, magnetsLeft, score) {
  const noMoves = hasNoMovesAsIs(board, tray);
  if (!noMoves) {
    return { stuckNeedsPowerup: false, gameOver: false, lostPowerups: false, nextUnlocked: powerupsUnlocked };
  }

  const hasCharges = powerupsUnlocked && (rotatesLeft > 0 || magnetsLeft > 0);
  if (hasCharges) {
    // Give the player a chance to use Rotate or Magnet before conceding
    return { stuckNeedsPowerup: true, gameOver: false, lostPowerups: false, nextUnlocked: powerupsUnlocked };
  }

  const lostPowerups = powerupsUnlocked && score < RETAIN_MIN_SCORE;
  return {
    stuckNeedsPowerup: false,
    gameOver: true,
    lostPowerups,
    nextUnlocked: lostPowerups ? false : powerupsUnlocked,
  };
}

/**
 * Places tray[trayIndex] at (row, col), clears completed lines, updates score/streak,
 * checks 500-pt power-up unlock & game-over conditions.
 */
export function placePiece(state, trayIndex, row, col, rng = Math.random) {
  if (state.gameOver) return null;
  const piece = resolveTrayPiece(state.tray[trayIndex]);
  if (!piece || !canPlacePiece(state.board, piece, row, col)) return null;

  const nextBoard = cloneBoard(state.board);
  const placedCells = [];
  piece.cells.forEach(([dr, dc], idx) => {
    const r = row + dr;
    const c = col + dc;
    nextBoard[r][c] = piece.grains[idx] || 1;
    placedCells.push([r, c]);
  });

  const clears = findPotentialClears(state.board, piece, row, col);
  const comboCount = clears.rows.length + clears.cols.length;

  const clearedCellCoords = [];
  for (const key of clears.clearedCells) {
    const [r, c] = key.split(',').map(Number);
    nextBoard[r][c] = 0;
    clearedCellCoords.push([r, c]);
  }

  const nextStreak = comboCount > 0 ? state.streak + 1 : 0;

  let clearPoints = 0;
  if (comboCount > 0) {
    const basePerLine = state.board.length * 2;
    const comboMultiplier = comboCount === 1 ? 1 : comboCount * 1.5;
    const streakBonus = (nextStreak - 1) * 6;
    clearPoints = Math.round(comboCount * basePerLine * comboMultiplier + streakBonus);
  }
  const pointsEarned = piece.size + clearPoints;
  const nextScore = state.score + pointsEarned;
  const isNewBest = nextScore > state.bestScore;
  const nextBest = Math.max(state.bestScore, nextScore);

  let powerupsUnlocked = state.powerupsUnlocked;
  let rotatesLeft = state.rotatesLeft;
  let magnetsLeft = state.magnetsLeft;
  let justUnlockedPowerups = false;

  if (!powerupsUnlocked && nextScore >= UNLOCK_SCORE) {
    powerupsUnlocked = true;
    rotatesLeft = ROTATES_PER_GAME;
    magnetsLeft = MAGNETS_PER_GAME;
    justUnlockedPowerups = true;
  }

  const nextTray = state.tray.slice();
  nextTray[trayIndex] = null;
  const dealtNewTray = nextTray.every((item) => item === null);
  const finalTray = dealtNewTray ? dealTray(rng) : nextTray;

  const end = evaluateEndState(
    nextBoard,
    finalTray,
    powerupsUnlocked,
    rotatesLeft,
    magnetsLeft,
    nextScore
  );

  const nextState = {
    ...state,
    board: nextBoard,
    tray: finalTray,
    score: nextScore,
    bestScore: nextBest,
    streak: nextStreak,
    totalClearedLines: state.totalClearedLines + comboCount,
    moves: state.moves + 1,
    powerupsUnlocked: end.nextUnlocked,
    rotatesLeft,
    magnetsLeft,
    stuckNeedsPowerup: end.stuckNeedsPowerup,
    gameOver: end.gameOver,
  };

  return {
    state: nextState,
    result: {
      placedCells,
      clearedCellCoords,
      clearedRows: clears.rows,
      clearedCols: clears.cols,
      comboCount,
      streak: nextStreak,
      pointsEarned,
      dealtNewTray,
      isNewBest,
      justUnlockedPowerups,
      lostPowerups: end.lostPowerups,
      gameOver: end.gameOver,
      stuckNeedsPowerup: end.stuckNeedsPowerup,
    },
  };
}

/**
 * Uses 1 Rotate charge to rotate a tray piece 90° clockwise.
 */
export function rotateTraySlot(state, slotIndex) {
  if (state.gameOver || !state.powerupsUnlocked || state.rotatesLeft <= 0) {
    return { ok: false, reason: 'unavailable' };
  }
  const piece = resolveTrayPiece(state.tray[slotIndex]);
  if (!piece) return { ok: false, reason: 'empty' };
  if (isRotationSymmetric(piece)) {
    return { ok: false, reason: 'symmetric' };
  }

  const rotated = rotatePiece90(piece);
  const nextTray = state.tray.slice();
  nextTray[slotIndex] = rotated;

  const rotatesLeft = state.rotatesLeft - 1;
  const end = evaluateEndState(
    state.board,
    nextTray,
    state.powerupsUnlocked,
    rotatesLeft,
    state.magnetsLeft,
    state.score
  );

  return {
    ok: true,
    state: {
      ...state,
      tray: nextTray,
      rotatesLeft,
      powerupsUnlocked: end.nextUnlocked,
      stuckNeedsPowerup: end.stuckNeedsPowerup,
      gameOver: end.gameOver,
    },
    lostPowerups: end.lostPowerups,
  };
}

/**
 * Returns the 3x3 cell coordinates affected by a Magnet tap at (centerRow, centerCol).
 */
export function getMagnetTargetCells(board, centerRow, centerCol) {
  const size = board.length;
  const targets = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = centerRow + dr;
      const c = centerCol + dc;
      if (r >= 0 && r < size && c >= 0 && c < size) {
        targets.push([r, c]);
      }
    }
  }
  return targets;
}

/**
 * Uses 1 Magnet charge to pull and clear all filled blocks in a 3x3 area around (centerRow, centerCol).
 */
export function applyMagnet(state, centerRow, centerCol) {
  if (state.gameOver || !state.powerupsUnlocked || state.magnetsLeft <= 0) {
    return { ok: false, reason: 'unavailable' };
  }

  const area = getMagnetTargetCells(state.board, centerRow, centerCol);
  const filledTargets = area.filter(([r, c]) => state.board[r][c] !== 0);
  if (filledTargets.length === 0) {
    return { ok: false, reason: 'empty_area' };
  }

  const nextBoard = cloneBoard(state.board);
  for (const [r, c] of filledTargets) {
    nextBoard[r][c] = 0;
  }

  const pointsEarned = filledTargets.length;
  const nextScore = state.score + pointsEarned;
  const nextBest = Math.max(state.bestScore, nextScore);
  const magnetsLeft = state.magnetsLeft - 1;

  const end = evaluateEndState(
    nextBoard,
    state.tray,
    state.powerupsUnlocked,
    state.rotatesLeft,
    magnetsLeft,
    nextScore
  );

  return {
    ok: true,
    state: {
      ...state,
      board: nextBoard,
      score: nextScore,
      bestScore: nextBest,
      magnetsLeft,
      powerupsUnlocked: end.nextUnlocked,
      stuckNeedsPowerup: end.stuckNeedsPowerup,
      gameOver: end.gameOver,
    },
    result: {
      clearedCellCoords: filledTargets,
      pointsEarned,
      lostPowerups: end.lostPowerups,
      gameOver: end.gameOver,
    },
  };
}

/**
 * Explicitly ends a stuck game when the player declines to use remaining power-ups.
 */
export function concedeStuckGame(state) {
  const lostPowerups = state.powerupsUnlocked && state.score < RETAIN_MIN_SCORE;
  return {
    state: {
      ...state,
      stuckNeedsPowerup: false,
      gameOver: true,
      powerupsUnlocked: lostPowerups ? false : state.powerupsUnlocked,
    },
    lostPowerups,
  };
}
