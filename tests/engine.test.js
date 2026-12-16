import test from 'node:test';
import assert from 'node:assert/strict';

import { PIECES, PIECE_MAP, isRotationSymmetric, pickRandomPiece, rotatePiece90 } from '../src/pieces.js';
import {
  COIN_BLOCK_REWARD,
  EXTRA_MAGNET_COST,
  EXTRA_ROTATE_COST,
  GRID_SIZE,
  MAGNETS_PER_GAME,
  ROTATES_PER_GAME,
  UNLOCK_SCORE,
  applyMagnet,
  buyPowerupCharge,
  canPlacePiece,
  concedeStuckGame,
  createEmptyBoard,
  createGameState,
  encodeBoardCell,
  findPotentialClears,
  getCellGrain,
  getMilestoneReward,
  hasAnyValidMove,
  isCoinCellValue,
  placePiece,
  rotateTraySlot,
} from '../src/engine.js';
import { getJourneyStatus } from '../src/themes.js';

test('piece catalog dimensions match cell coordinates and rotation preserves coinIndex', () => {
  assert.ok(PIECES.length > 25);
  for (const piece of PIECES) {
    assert.equal(piece.size, piece.cells.length);
    const maxR = Math.max(...piece.cells.map(([r]) => r));
    const maxC = Math.max(...piece.cells.map(([, c]) => c));
    assert.equal(piece.rows, maxR + 1);
    assert.equal(piece.cols, maxC + 1);
  }
  assert.ok(pickRandomPiece(() => 0.5, 0));
  assert.ok(pickRandomPiece(() => 0.5, 1200));

  const h3 = { ...PIECE_MAP.h3, grains: [1, 2, 3], coinIndex: 1 };
  assert.equal(isRotationSymmetric(h3), false);
  const rotated = rotatePiece90(h3);
  assert.equal(rotated.rows, 3);
  assert.equal(rotated.cols, 1);
  assert.deepEqual(rotated.grains, [1, 2, 3]);
  assert.equal(rotated.coinIndex, 1);
  assert.equal(isRotationSymmetric(PIECE_MAP.sq2), true);
});

test('tighter scoring awards 10+pieceSize for single line and 30+pieceSize for double combo', () => {
  const state = createGameState();
  for (let c = 1; c < 8; c++) state.board[0][c] = 1;
  state.tray = [{ id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }];

  const single = placePiece(state, 0, 0, 0);
  assert.equal(single.result.comboCount, 1);
  assert.equal(single.result.pointsEarned, 11);

  const state2 = createGameState();
  for (let c = 1; c < 8; c++) state2.board[0][c] = 1;
  for (let r = 1; r < 8; r++) state2.board[r][0] = 2;
  state2.tray = [{ id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }];

  const preview = findPotentialClears(state2.board, PIECE_MAP.dot, 0, 0);
  assert.equal(preview.clearedCells.size, 15);
  const combo = placePiece(state2, 0, 0, 0);
  assert.equal(combo.result.comboCount, 2);
  assert.equal(combo.result.pointsEarned, 31);
  assert.equal(combo.result.comboCoins, 1);
});

test('Coin Blocks award +5 coins and escalating 1000-pt milestones award 25/35/50 coins', () => {
  assert.equal(getMilestoneReward(1000), 25);
  assert.equal(getMilestoneReward(2000), 35);
  assert.equal(getMilestoneReward(3000), 50);

  const encoded = encodeBoardCell(3, true);
  assert.equal(isCoinCellValue(encoded), true);
  assert.equal(getCellGrain(encoded), 3);

  const state = createGameState();
  state.score = 1992;
  state.lastMilestoneRewarded = 1000;
  for (let c = 1; c < 8; c++) state.board[0][c] = c === 3 ? encoded : 1;
  state.tray = [
    { id: 'dot', cells: [[0, 0]], grains: [2], coinIndex: 0 },
    { id: 'dot', grain: 1 },
    { id: 'dot', grain: 1 },
  ];

  const outcome = placePiece(state, 0, 0, 0);
  assert.equal(outcome.state.score, 2003);
  assert.equal(outcome.result.coinBlocksCleared, 2);
  assert.equal(outcome.result.blockCoins, 2 * COIN_BLOCK_REWARD);
  assert.equal(outcome.result.milestoneCoins, 35);
  assert.equal(outcome.result.coinsEarned, 2 * COIN_BLOCK_REWARD + 35);
});

test('stepped Journey status calculates tier-local XP and Mastery levels', () => {
  const lv1 = getJourneyStatus(['coast'], 1200);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.wallpaper.id, 'sunset');
  assert.equal(lv1.tierProgress, 1200);
  assert.equal(lv1.tierSpan, 2500);

  const lv2 = getJourneyStatus(['coast', 'sunset'], 4000);
  assert.equal(lv2.level, 2);
  assert.equal(lv2.wallpaper.id, 'mountains');
  assert.equal(lv2.tierProgress, 1500); // 4000 - 2500
  assert.equal(lv2.tierSpan, 5000);

  const mastery = getJourneyStatus(['coast', 'sunset', 'mountains', 'sakura', 'aurora'], 40500);
  assert.equal(mastery.isMastery, true);
  assert.equal(mastery.level, 5);
  assert.equal(mastery.tierProgress, 3000); // 40500 - 37500
  assert.equal(mastery.tierSpan, 10000);
});

test('power-ups unlock at 500 points and coins can buy extra charges (45/65)', () => {
  assert.equal(EXTRA_ROTATE_COST, 45);
  assert.equal(EXTRA_MAGNET_COST, 65);

  const state = createGameState({ powerupsUnlocked: false });
  state.score = UNLOCK_SCORE - 4;
  state.tray = [{ id: 'sq2', grain: 1 }, { id: 'dot', grain: 1 }, { id: 'dot', grain: 1 }];

  const outcome = placePiece(state, 0, 0, 0);
  assert.equal(outcome.state.powerupsUnlocked, true);
  assert.equal(outcome.result.justUnlockedPowerups, true);
  assert.equal(outcome.state.rotatesLeft, ROTATES_PER_GAME);
  assert.equal(outcome.state.magnetsLeft, MAGNETS_PER_GAME);

  assert.equal(buyPowerupCharge(outcome.state, 20, 'rotate').ok, false);

  const boughtRot = buyPowerupCharge(outcome.state, 150, 'rotate');
  assert.equal(boughtRot.ok, true);
  assert.equal(boughtRot.coins, 150 - EXTRA_ROTATE_COST);
  assert.equal(boughtRot.state.rotatesLeft, ROTATES_PER_GAME + 1);

  const boughtMag = buyPowerupCharge(boughtRot.state, boughtRot.coins, 'magnet');
  assert.equal(boughtMag.ok, true);
  assert.equal(boughtMag.coins, 150 - EXTRA_ROTATE_COST - EXTRA_MAGNET_COST);
  assert.equal(boughtMag.state.magnetsLeft, MAGNETS_PER_GAME + 1);
});

test('rotateTraySlot rotates non-symmetric pieces and rejects symmetric ones', () => {
  const state = createGameState({ powerupsUnlocked: true });
  state.tray = [
    { id: 'h3', grains: [1, 2, 3], coinIndex: -1 },
    { id: 'sq2', grains: [1, 1, 1, 1], coinIndex: -1 },
    { id: 'dot', grains: [1], coinIndex: -1 },
  ];

  assert.equal(rotateTraySlot(state, 1).ok, false);
  const okRes = rotateTraySlot(state, 0);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.state.rotatesLeft, ROTATES_PER_GAME - 1);
  assert.equal(okRes.state.tray[0].rows, 3);
  assert.equal(okRes.state.tray[0].cols, 1);
});

test('applyMagnet clears a 3x3 area including Coin Blocks', () => {
  const state = createGameState({ powerupsUnlocked: true });
  state.board[3][3] = encodeBoardCell(2, true);
  state.board[4][4] = 3;

  assert.equal(applyMagnet(state, 0, 0).ok, false);
  const okRes = applyMagnet(state, 3, 3);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.state.board[3][3], 0);
  assert.equal(okRes.state.board[4][4], 0);
  assert.equal(okRes.result.pointsEarned, 2);
  assert.equal(okRes.result.coinsEarned, COIN_BLOCK_REWARD);
});

test('losing under 200 points revokes power-up access, while 200+ keeps it', () => {
  const board = createEmptyBoard(GRID_SIZE);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 0) board[r][c] = 1;
    }
  }
  assert.equal(hasAnyValidMove(board, PIECE_MAP.h2), false);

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

  const highState = createGameState({ powerupsUnlocked: true });
  highState.board = board.map((r) => r.slice());
  highState.board[0][1] = 0;
  highState.score = 240;
  highState.tray = [{ id: 'dot', grain: 1 }, { id: 'h2', grain: 1 }, { id: 'sq2', grain: 1 }];

  const stuckOutcome = placePiece(highState, 0, 0, 1);
  assert.equal(stuckOutcome.result.stuckNeedsPowerup, true);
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
