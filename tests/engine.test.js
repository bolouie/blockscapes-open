import test from 'node:test';
import assert from 'node:assert/strict';

import { PIECES, PIECE_MAP, isRotationSymmetric, pickRandomPiece, rotatePiece90 } from '../src/pieces.js';
import {
  GRID_SIZE,
  MAGNETS_PER_GAME,
  ROTATES_PER_GAME,
  UNLOCK_SCORE,
  applyMagnet,
  canPlacePiece,
  concedeStuckGame,
  createEmptyBoard,
  createGameState,
  findPotentialClears,
  hasAnyValidMove,
  placePiece,
  rotateTraySlot,
} from '../src/engine.js';

test('piece catalog dimensions match cell coordinates and rotation works', () => {
  assert.ok(PIECES.length > 25);
  for (const piece of PIECES) {
    assert.equal(piece.size, piece.cells.length);
    const maxR = Math.max(...piece.cells.map(([r]) => r));
    const maxC = Math.max(...piece.cells.map(([, c]) => c));
    assert.equal(piece.rows, maxR + 1);
    assert.equal(piece.cols, maxC + 1);
  }
  assert.ok(pickRandomPiece(() => 0.5));

  const h3 = { ...PIECE_MAP.h3, grains: [1, 2, 3] };
  assert.equal(isRotationSymmetric(h3), false);
  const rotated = rotatePiece90(h3);
  assert.equal(rotated.rows, 3);
  assert.equal(rotated.cols, 1);
  assert.deepEqual(rotated.grains, [1, 2, 3]);
  assert.equal(isRotationSymmetric(PIECE_MAP.sq2), true);
});

test('board is 8x8 individual squares and clears rows & columns only', () => {
  const state = createGameState({ bestScore: 250, powerupsUnlocked: false }, () => 0.1);
  assert.equal(state.board.length, GRID_SIZE);
  assert.equal(state.board[0].length, 8);
  assert.equal(state.powerupsUnlocked, false);
  assert.equal(state.rotatesLeft, 0);
  assert.equal(state.magnetsLeft, 0);

  // Fill top-left 3x3 except (0,0) -> should NOT clear a 3x3 box
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r !== 0 || c !== 0) state.board[r][c] = 1;
    }
  }
  state.tray = [{ id: 'dot', grain: 1 }, { id: 'h2', grain: 1 }, { id: 'v2', grain: 1 }];
  const res = placePiece(state, 0, 0, 0);
  assert.equal(res.result.comboCount, 0);
  assert.equal(res.state.board[2][2], 1);
});

test('completing row and column together computes exact cleared cells and points', () => {
  const state = createGameState();
  for (let c = 1; c < 8; c++) state.board[0][c] = 1;
  for (let r = 1; r < 8; r++) state.board[r][0] = 2;
  state.tray = [{ id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }];

  const preview = findPotentialClears(state.board, PIECE_MAP.dot, 0, 0);
  assert.deepEqual(preview.rows, [0]);
  assert.deepEqual(preview.cols, [0]);
  assert.equal(preview.clearedCells.size, 15);

  const outcome = placePiece(state, 0, 0, 0);
  assert.equal(outcome.result.comboCount, 2);
  assert.equal(outcome.state.board[0][7], 0);
  assert.equal(outcome.state.board[7][0], 0);
  assert.ok(outcome.result.pointsEarned > 20);
});

test('power-ups unlock at 500 points and grant Rotate & Magnet charges', () => {
  const state = createGameState({ powerupsUnlocked: false });
  state.score = UNLOCK_SCORE - 4;
  state.tray = [{ id: 'sq2', grain: 1 }, { id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }];

  const outcome = placePiece(state, 0, 0, 0);
  assert.equal(outcome.state.score, UNLOCK_SCORE);
  assert.equal(outcome.state.powerupsUnlocked, true);
  assert.equal(outcome.result.justUnlockedPowerups, true);
  assert.equal(outcome.state.rotatesLeft, ROTATES_PER_GAME);
  assert.equal(outcome.state.magnetsLeft, MAGNETS_PER_GAME);
});

test('rotateTraySlot rotates non-symmetric pieces and rejects symmetric ones', () => {
  const state = createGameState({ powerupsUnlocked: true });
  state.tray = [
    { id: 'h3', grains: [1, 2, 3] },
    { id: 'sq2', grains: [1, 1, 1, 1] },
    { id: 'dot', grains: [1] },
  ];

  const sym = rotateTraySlot(state, 1);
  assert.equal(sym.ok, false);
  assert.equal(sym.reason, 'symmetric');

  const okRes = rotateTraySlot(state, 0);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.state.rotatesLeft, ROTATES_PER_GAME - 1);
  assert.equal(okRes.state.tray[0].rows, 3);
  assert.equal(okRes.state.tray[0].cols, 1);
});

test('applyMagnet clears a 3x3 area and rejects empty areas', () => {
  const state = createGameState({ powerupsUnlocked: true });
  state.board[3][3] = 2;
  state.board[4][4] = 3;

  const empty = applyMagnet(state, 0, 0);
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, 'empty_area');

  const okRes = applyMagnet(state, 3, 3);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.state.board[3][3], 0);
  assert.equal(okRes.state.board[4][4], 0);
  assert.equal(okRes.state.magnetsLeft, MAGNETS_PER_GAME - 1);
  assert.equal(okRes.result.pointsEarned, 2);
});

test('losing under 200 points revokes power-up access, while 200+ keeps it', () => {
  // Checkerboard leaves only 1x1 gaps; h2 cannot fit
  const board = createEmptyBoard(8);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 0) board[r][c] = 1;
    }
  }
  assert.equal(hasAnyValidMove(board, PIECE_MAP.h2), false);

  // Case 1: Unlocked with 0 charges left and score < 200 -> loses access on game over
  const lowState = createGameState({ powerupsUnlocked: true });
  lowState.board = board.map((r) => r.slice());
  lowState.board[0][1] = 0;
  lowState.score = 150;
  lowState.rotatesLeft = 0;
  lowState.magnetsLeft = 0;
  lowState.tray = [{ id: 'dot', grain: 1 }, { id: 'h2', grain: 1 }, { id: 'sq2', grain: 1 }];

  const lostOutcome = placePiece(lowState, 0, 0, 1);
  assert.equal(lostOutcome.result.gameOver, true);
  assert.equal(lostOutcome.result.lostPowerups, true);
  assert.equal(lostOutcome.state.powerupsUnlocked, false);

  // Case 2: Unlocked and stuck with charges remaining -> prompts user, conceding at >= 200 keeps access
  const highState = createGameState({ powerupsUnlocked: true });
  highState.board = board.map((r) => r.slice());
  highState.board[0][1] = 0;
  highState.score = 240;
  highState.tray = [{ id: 'dot', grain: 1 }, { id: 'h2', grain: 1 }, { id: 'sq2', grain: 1 }];

  const stuckOutcome = placePiece(highState, 0, 0, 1);
  assert.equal(stuckOutcome.result.stuckNeedsPowerup, true);
  assert.equal(stuckOutcome.result.gameOver, false);

  const conceded = concedeStuckGame(stuckOutcome.state);
  assert.equal(conceded.state.gameOver, true);
  assert.equal(conceded.lostPowerups, false);
  assert.equal(conceded.state.powerupsUnlocked, true);
});

test('canPlacePiece enforces 8x8 bounds', () => {
  const board = createEmptyBoard(8);
  assert.equal(canPlacePiece(board, PIECE_MAP.sq2, 6, 6), true);
  assert.equal(canPlacePiece(board, PIECE_MAP.sq2, 7, 7), false);
});
