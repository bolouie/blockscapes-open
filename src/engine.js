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

// Coin economy & tightened Blockscapes-like scoring
export const SCORE_MILESTONE_STEP = 1000;
export const COIN_BLOCK_SPAWN_CHANCE = 0.14;
export const COIN_BLOCK_MAX_ON_BOARD = 1;
export const COIN_BLOCK_REWARD = 5;
export const EXTRA_ROTATE_COST = 45;
export const EXTRA_MAGNET_COST = 65;

/**
 * Escalating coin payout per 1,000-pt milestone crossed in a single run:
 * 1,000 -> +25, 2,000 -> +35, 3,000+ -> +50 each.
 */
export function getMilestoneReward(milestoneScore) {
  if (milestoneScore <= 1000) return 25;
  if (milestoneScore <= 2000) return 35;
  return 50;
}

/**
 * Creates an empty 8x8 board.
 * Cell values:
 *   0 = empty
 *   1..4 = wooden tile tone
 *   101..104 = wooden tile tone carrying a Coin emblem (+5 coins on clear)
 */
export function createEmptyBoard(size = GRID_SIZE) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function isCoinCellValue(val) {
  return val >= 100;
}

export function getCellGrain(val) {
  if (!val) return 0;
  return val >= 100 ? val - 100 : val;
}

export function encodeBoardCell(grain, hasCoin = false) {
  const g = Math.max(1, Math.min(4, grain || 1));
  return hasCoin ? 100 + g : g;
}

export function cloneBoard(board) {
  return board.map((row) => row.slice());
}

function countBoardCoinCells(board) {
  let count = 0;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (isCoinCellValue(board[r][c])) count++;
    }
  }
  return count;
}

/**
 * Deals 3 wooden pieces, scaled by current score.
 * Occasionally attaches a Coin emblem to one block (14% chance, max 1 on board).
 */
export function dealTray(rng = Math.random, score = 0, existingBoardCoins = 0) {
  const canSpawnCoin =
    existingBoardCoins < COIN_BLOCK_MAX_ON_BOARD && rng() < COIN_BLOCK_SPAWN_CHANCE;
  const coinSlot = canSpawnCoin ? Math.floor(rng() * 3) : -1;

  return [0, 1, 2].map((slotIdx) => {
    const piece = pickRandomPiece(rng, score);
    const grains = piece.cells.map(() => Math.floor(rng() * 4) + 1);
    const coinIndex = slotIdx === coinSlot ? Math.floor(rng() * piece.cells.length) : -1;
    return {
      id: piece.id,
      cells: piece.cells.map(([r, c]) => [r, c]),
      rows: piece.rows,
      cols: piece.cols,
      size: piece.size,
      grains,
      coinIndex,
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
      coinIndex: typeof entry.coinIndex === 'number' ? entry.coinIndex : -1,
    };
  }
  const def = PIECE_MAP[entry.id];
  if (!def) return null;
  const g = entry.grain || 1;
  return {
    ...def,
    grains: def.cells.map(() => g),
    coinIndex: -1,
  };
}

export function createGameState(
  { bestScore = 0, powerupsUnlocked = false } = {},
  rng = Math.random
) {
  return {
    board: createEmptyBoard(GRID_SIZE),
    tray: dealTray(rng, 0, 0),
    score: 0,
    bestScore,
    streak: 0,
    totalClearedLines: 0,
    moves: 0,
    lastMilestoneRewarded: 0,
    powerupsUnlocked,
    rotatesLeft: powerupsUnlocked ? ROTATES_PER_GAME : 0,
    magnetsLeft: powerupsUnlocked ? MAGNETS_PER_GAME : 0,
    stuckNeedsPowerup: false,
    gameOver: false,
  };
}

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

export function hasNoMovesAsIs(board, tray) {
  const remaining = tray.filter(Boolean);
  if (remaining.length === 0) return false;
  return remaining.every((entry) => !hasAnyValidMove(board, resolveTrayPiece(entry)));
}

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
 * Tighter Blockscapes scoring:
 * - +1 per placed cell
 * - 1 line = +10, 2 lines = +30, 3 lines = +55, 4+ lines = +85+
 * - Modest streak bonus: +3 * (streak - 1), capped at +12
 */
function calculateTurnPoints(pieceSize, comboCount, streak) {
  if (comboCount <= 0) return pieceSize;
  const lineTable = [0, 10, 30, 55, 85];
  const baseClear = comboCount < lineTable.length
    ? lineTable[comboCount]
    : 85 + (comboCount - 4) * 30;
  const streakBonus = Math.min(12, Math.max(0, streak - 1) * 3);
  return pieceSize + baseClear + streakBonus;
}

/**
 * Places tray[trayIndex] at (row, col), clears completed lines, collects Coin Blocks,
 * awards 1,000-pt milestone coins, checks 500-pt power-up unlock & game-over conditions.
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
    const hasCoin = idx === piece.coinIndex;
    nextBoard[r][c] = encodeBoardCell(piece.grains[idx] || 1, hasCoin);
    placedCells.push([r, c]);
  });

  const clears = findPotentialClears(state.board, piece, row, col);
  const comboCount = clears.rows.length + clears.cols.length;

  const clearedCellCoords = [];
  let coinBlocksCleared = 0;
  for (const key of clears.clearedCells) {
    const [r, c] = key.split(',').map(Number);
    if (isCoinCellValue(nextBoard[r][c])) {
      coinBlocksCleared++;
    }
    nextBoard[r][c] = 0;
    clearedCellCoords.push([r, c]);
  }

  const nextStreak = comboCount > 0 ? state.streak + 1 : 0;
  const pointsEarned = calculateTurnPoints(piece.size, comboCount, nextStreak);
  const nextScore = state.score + pointsEarned;
  const isNewBest = nextScore > state.bestScore;
  const nextBest = Math.max(state.bestScore, nextScore);

  // Coin earnings: Coin Blocks (+5 each) + multi-line combo (+1/+3) + escalating 1000-pt milestones
  const comboCoins = comboCount >= 3 ? 3 : comboCount === 2 ? 1 : 0;
  const blockCoins = coinBlocksCleared * COIN_BLOCK_REWARD;
  const prevMilestone = state.lastMilestoneRewarded || 0;
  const currentMilestone = Math.floor(nextScore / SCORE_MILESTONE_STEP) * SCORE_MILESTONE_STEP;
  let milestoneCoins = 0;
  let milestonesCrossed = 0;
  for (let m = prevMilestone + SCORE_MILESTONE_STEP; m <= currentMilestone; m += SCORE_MILESTONE_STEP) {
    milestoneCoins += getMilestoneReward(m);
    milestonesCrossed++;
  }
  const coinsEarned = blockCoins + comboCoins + milestoneCoins;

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
  const finalTray = dealtNewTray
    ? dealTray(rng, nextScore, countBoardCoinCells(nextBoard))
    : nextTray;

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
    lastMilestoneRewarded: Math.max(prevMilestone, currentMilestone),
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
      coinsEarned,
      blockCoins,
      comboCoins,
      milestoneCoins,
      milestonesCrossed,
      coinBlocksCleared,
      dealtNewTray,
      isNewBest,
      justUnlockedPowerups,
      lostPowerups: end.lostPowerups,
      gameOver: end.gameOver,
      stuckNeedsPowerup: end.stuckNeedsPowerup,
    },
  };
}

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
  let coinBlocksCleared = 0;
  for (const [r, c] of filledTargets) {
    if (isCoinCellValue(nextBoard[r][c])) coinBlocksCleared++;
    nextBoard[r][c] = 0;
  }

  const pointsEarned = filledTargets.length;
  const nextScore = state.score + pointsEarned;
  const nextBest = Math.max(state.bestScore, nextScore);
  const magnetsLeft = state.magnetsLeft - 1;

  const prevMilestone = state.lastMilestoneRewarded || 0;
  const currentMilestone = Math.floor(nextScore / SCORE_MILESTONE_STEP) * SCORE_MILESTONE_STEP;
  let milestoneCoins = 0;
  for (let m = prevMilestone + SCORE_MILESTONE_STEP; m <= currentMilestone; m += SCORE_MILESTONE_STEP) {
    milestoneCoins += getMilestoneReward(m);
  }
  const coinsEarned = coinBlocksCleared * COIN_BLOCK_REWARD + milestoneCoins;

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
      lastMilestoneRewarded: Math.max(prevMilestone, currentMilestone),
      magnetsLeft,
      powerupsUnlocked: end.nextUnlocked,
      stuckNeedsPowerup: end.stuckNeedsPowerup,
      gameOver: end.gameOver,
    },
    result: {
      clearedCellCoords: filledTargets,
      pointsEarned,
      coinsEarned,
      lostPowerups: end.lostPowerups,
      gameOver: end.gameOver,
    },
  };
}

/**
 * Purchases +1 Rotate or +1 Magnet charge using coins once power-ups are unlocked.
 */
export function buyPowerupCharge(state, coins, kind) {
  if (!state.powerupsUnlocked || state.gameOver) {
    return { ok: false, reason: 'locked' };
  }
  const cost = kind === 'rotate' ? EXTRA_ROTATE_COST : EXTRA_MAGNET_COST;
  if (coins < cost) {
    return { ok: false, reason: 'insufficient_coins', cost };
  }

  const nextState = {
    ...state,
    rotatesLeft: kind === 'rotate' ? state.rotatesLeft + 1 : state.rotatesLeft,
    magnetsLeft: kind === 'magnet' ? state.magnetsLeft + 1 : state.magnetsLeft,
  };

  return {
    ok: true,
    cost,
    coins: coins - cost,
    state: nextState,
  };
}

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
