import {
  GRID_SIZE,
  RETAIN_MIN_SCORE,
  UNLOCK_SCORE,
  applyMagnet,
  canPlacePiece,
  concedeStuckGame,
  createGameState,
  findPotentialClears,
  getMagnetTargetCells,
  hasAnyValidMove,
  placePiece,
  resolveTrayPiece,
  rotateTraySlot,
} from './engine.js';
import { feedback } from './audio.js';
import { isValidSavedGame, loadStorage, saveStorage } from './storage.js';

const boardGridEl = document.getElementById('board-grid');
const boardFrameEl = document.getElementById('board-frame');
const sparkleLayerEl = document.getElementById('sparkle-layer');
const floatingLayerEl = document.getElementById('floating-layer');
const trayEl = document.getElementById('tray');
const slotEls = Array.from(trayEl.querySelectorAll('.tray-slot'));
const dragLayerEl = document.getElementById('drag-layer');

const scoreValEl = document.getElementById('score-val');
const bestValEl = document.getElementById('best-val');
const monthLabelEl = document.getElementById('month-label');
const streakPillEl = document.getElementById('streak-pill');
const unlockPillEl = document.getElementById('unlock-pill');
const unlockPillTextEl = document.getElementById('unlock-pill-text');

const statusBannerEl = document.getElementById('status-banner');
const statusBannerTextEl = document.getElementById('status-banner-text');
const concedeBtn = document.getElementById('concede-btn');

const restartBtn = document.getElementById('restart-btn');
const settingsBtn = document.getElementById('settings-btn');
const soundBtn = document.getElementById('sound-btn');
const soundOnIcon = document.getElementById('sound-on-icon');
const soundOffIcon = document.getElementById('sound-off-icon');

const rotateBtn = document.getElementById('rotate-btn');
const rotateBadgeEl = document.getElementById('rotate-badge');
const magnetBtn = document.getElementById('magnet-btn');
const magnetBadgeEl = document.getElementById('magnet-badge');

const gameOverModal = document.getElementById('gameover-modal');
const gameOverSubEl = document.getElementById('gameover-sub');
const finalScoreEl = document.getElementById('final-score');
const finalBestEl = document.getElementById('final-best');
const powerupLossNoteEl = document.getElementById('powerup-loss-note');
const playAgainBtn = document.getElementById('play-again-btn');

const settingsModal = document.getElementById('settings-modal');
const hapticsToggle = document.getElementById('haptics-toggle');
const hapticsStatusEl = document.getElementById('haptics-status');
const testHapticsBtn = document.getElementById('test-haptics-btn');
const soundToggle = document.getElementById('sound-toggle');
const installBtn = document.getElementById('install-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');

let store = loadStorage();
let state = initState();
let cellEls = [];
let dragState = null;
let activePowerup = null; // null | 'rotate' | 'magnet'
let deferredInstallPrompt = null;
let isAnimatingClear = false;
let toastTimer = null;

function initState() {
  if (isValidSavedGame(store.currentGame) && !store.currentGame.gameOver) {
    return {
      ...store.currentGame,
      bestScore: Math.max(store.bestScore || 0, store.currentGame.bestScore || 0),
      powerupsUnlocked: Boolean(store.powerupsUnlocked || store.currentGame.powerupsUnlocked),
    };
  }
  return createGameState({
    bestScore: store.bestScore || 0,
    powerupsUnlocked: Boolean(store.powerupsUnlocked),
  });
}

function persistState() {
  store.bestScore = Math.max(store.bestScore || 0, state.bestScore);
  store.powerupsUnlocked = state.powerupsUnlocked;
  store.currentGame = state;
  saveStorage(store);
}

function applyPreferences() {
  feedback.setPreferences({
    soundEnabled: store.soundEnabled,
    hapticsEnabled: store.hapticsEnabled,
  });
  soundBtn.setAttribute('aria-pressed', String(store.soundEnabled));
  soundOnIcon.hidden = !store.soundEnabled;
  soundOffIcon.hidden = store.soundEnabled;
  soundToggle.checked = store.soundEnabled;
  hapticsToggle.checked = store.hapticsEnabled;
}

function setMonthLabel() {
  const months = ['JAN.', 'FEB.', 'MAR.', 'APR.', 'MAY', 'JUN.', 'JUL.', 'AUG.', 'SEP.', 'OCT.', 'NOV.', 'DEC.'];
  monthLabelEl.textContent = months[new Date().getMonth()];
}

function showStatusMessage(msg, showConcede = false, autoHideMs = 0) {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (!msg) {
    statusBannerEl.hidden = true;
    concedeBtn.hidden = true;
    return;
  }
  statusBannerTextEl.textContent = msg;
  concedeBtn.hidden = !showConcede;
  statusBannerEl.hidden = false;

  if (autoHideMs > 0) {
    toastTimer = setTimeout(() => {
      syncStatusBanner();
    }, autoHideMs);
  }
}

function syncStatusBanner() {
  if (activePowerup === 'rotate') {
    showStatusMessage('Rotate active: Tap a piece in the tray to spin 90°', false);
  } else if (activePowerup === 'magnet') {
    showStatusMessage('Magnet active: Tap on the board to pull a 3×3 area', false);
  } else if (state.stuckNeedsPowerup) {
    showStatusMessage('No moves fit! Use Rotate or Magnet, or end game.', true);
  } else {
    showStatusMessage('', false);
  }
}

function buildBoardDom() {
  boardGridEl.innerHTML = '';
  cellEls = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const rowArr = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      boardGridEl.appendChild(cell);
      rowArr.push(cell);
    }
    cellEls.push(rowArr);
  }
}

function renderHoverTwinkles(clearSet) {
  // Remove previous hover twinkles (keep burst particles untouched)
  sparkleLayerEl.querySelectorAll('.sparkle-twinkle').forEach((n) => n.remove());
  if (!clearSet || clearSet.size === 0) return;

  const coords = Array.from(clearSet).map((k) => k.split(',').map(Number));
  coords.forEach(([r, c], idx) => {
    if (idx % 2 === 1) return;
    const dot = document.createElement('div');
    dot.className = 'sparkle-twinkle';
    dot.style.left = `${((c + 0.25 + (idx % 3) * 0.25) / GRID_SIZE) * 100}%`;
    dot.style.top = `${((r + 0.25 + ((idx + 1) % 3) * 0.25) / GRID_SIZE) * 100}%`;
    dot.style.animationDelay = `${(idx % 5) * 80}ms`;
    sparkleLayerEl.appendChild(dot);
  });
}

function renderBoard(preview = null, magnetCoords = null) {
  const ghostSet = new Set();
  const clearSet = preview ? preview.clearedCells : new Set();
  const magnetSet = new Set((magnetCoords || []).map(([r, c]) => `${r},${c}`));

  if (preview && preview.piece) {
    for (const [dr, dc] of preview.piece.cells) {
      ghostSet.add(`${preview.row + dr},${preview.col + dc}`);
    }
  }

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const el = cellEls[r][c];
      const val = state.board[r][c];
      const key = `${r},${c}`;

      el.classList.toggle('filled', val > 0);
      el.classList.toggle('grain-1', val === 1);
      el.classList.toggle('grain-2', val === 2);
      el.classList.toggle('grain-3', val === 3);
      el.classList.toggle('grain-4', val === 4);
      el.classList.toggle('ghost', ghostSet.has(key));
      el.classList.toggle('will-clear', clearSet.has(key));
      el.classList.toggle('magnet-target', magnetSet.has(key));
    }
  }

  renderHoverTwinkles(clearSet);
}

function createPieceDom(piece, cellPx, gapPx = 2) {
  const grid = document.createElement('div');
  grid.className = 'piece-grid';
  grid.style.gridTemplateColumns = `repeat(${piece.cols}, ${cellPx}px)`;
  grid.style.gridTemplateRows = `repeat(${piece.rows}, ${cellPx}px)`;
  grid.style.gap = `${gapPx}px`;

  const cellGrainMap = new Map();
  piece.cells.forEach(([r, c], idx) => {
    cellGrainMap.set(`${r},${c}`, piece.grains[idx] || 1);
  });

  for (let r = 0; r < piece.rows; r++) {
    for (let c = 0; c < piece.cols; c++) {
      const cell = document.createElement('div');
      const grain = cellGrainMap.get(`${r},${c}`);
      if (grain) {
        cell.className = `mini-cell filled grain-${grain}`;
      } else {
        cell.className = 'mini-cell blank';
      }
      grid.appendChild(cell);
    }
  }
  return grid;
}

function renderTray() {
  slotEls.forEach((slotEl, index) => {
    slotEl.innerHTML = '';
    const piece = resolveTrayPiece(state.tray[index]);
    slotEl.classList.toggle('empty', !piece);
    slotEl.classList.remove('unplayable');
    slotEl.classList.toggle('rotate-ready', activePowerup === 'rotate' && Boolean(piece));

    if (!piece) return;

    const slotRect = slotEl.getBoundingClientRect();
    const maxDim = Math.max(piece.rows, piece.cols, 3);
    const avail = Math.min(slotRect.width || 96, slotRect.height || 92) * 0.78;
    const cellPx = Math.max(12, Math.min(22, Math.floor((avail - (maxDim - 1) * 2) / maxDim)));
    slotEl.appendChild(createPieceDom(piece, cellPx, 2));

    if (!hasAnyValidMove(state.board, piece)) {
      slotEl.classList.add('unplayable');
    }
  });
}

function renderScores(bump = false) {
  scoreValEl.textContent = state.score.toLocaleString();
  bestValEl.textContent = state.bestScore.toLocaleString();
  if (bump) {
    scoreValEl.classList.remove('bump');
    void scoreValEl.offsetWidth;
    scoreValEl.classList.add('bump');
  }

  if (state.streak >= 2) {
    streakPillEl.textContent = `STREAK ×${state.streak}`;
    streakPillEl.classList.add('visible');
  } else {
    streakPillEl.classList.remove('visible');
  }
}

function renderPowerups() {
  const unlocked = state.powerupsUnlocked;

  if (unlocked) {
    unlockPillEl.classList.add('unlocked');
    unlockPillTextEl.textContent =
      state.score < RETAIN_MIN_SCORE
        ? `⚡ ACTIVE (keep ≥${RETAIN_MIN_SCORE})`
        : '⚡ POWER-UPS READY';
  } else {
    unlockPillEl.classList.remove('unlocked');
    unlockPillTextEl.textContent = `🔒 ${Math.min(state.score, UNLOCK_SCORE)} / ${UNLOCK_SCORE}`;
  }

  rotateBtn.classList.toggle('locked', !unlocked || state.rotatesLeft <= 0);
  rotateBtn.classList.toggle('active-mode', activePowerup === 'rotate');
  rotateBadgeEl.textContent = unlocked ? String(state.rotatesLeft) : '🔒';

  magnetBtn.classList.toggle('locked', !unlocked || state.magnetsLeft <= 0);
  magnetBtn.classList.toggle('active-mode', activePowerup === 'magnet');
  magnetBadgeEl.textContent = unlocked ? String(state.magnetsLeft) : '🔒';
}

function spawnSparkleBurst(coords) {
  const colors = ['#fff9c4', '#ffe066', '#9ef0ff', '#ffffff', '#ffb703'];
  coords.forEach(([r, c]) => {
    for (let i = 0; i < 3; i++) {
      const sq = document.createElement('div');
      sq.className = 'sparkle-sq';
      const size = 6 + Math.floor(Math.random() * 8);
      sq.style.width = `${size}px`;
      sq.style.height = `${size}px`;
      sq.style.background = colors[Math.floor(Math.random() * colors.length)];
      sq.style.boxShadow = `0 0 8px ${sq.style.background}`;
      sq.style.left = `${((c + 0.2 + Math.random() * 0.6) / GRID_SIZE) * 100}%`;
      sq.style.top = `${((r + 0.2 + Math.random() * 0.6) / GRID_SIZE) * 100}%`;
      sq.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 90)}px`);
      sq.style.setProperty('--dy', `${Math.round((Math.random() - 0.65) * 95)}px`);
      sq.style.setProperty('--dur', `${0.45 + Math.random() * 0.35}s`);
      sparkleLayerEl.appendChild(sq);
      sq.addEventListener('animationend', () => sq.remove(), { once: true });
    }
  });
}

function showFloatingPopup(text, boardRow, boardCol) {
  const xPct = ((boardCol + 0.5) / GRID_SIZE) * 100;
  const yPct = ((boardRow + 0.5) / GRID_SIZE) * 100;
  const el = document.createElement('div');
  el.className = 'float-text';
  el.textContent = text;
  el.style.left = `${Math.max(18, Math.min(82, xPct))}%`;
  el.style.top = `${Math.max(15, Math.min(85, yPct))}%`;
  floatingLayerEl.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

function showGameOverModal(lostPowerups = false) {
  activePowerup = null;
  syncStatusBanner();
  renderPowerups();

  finalScoreEl.textContent = state.score.toLocaleString();
  finalBestEl.textContent = state.bestScore.toLocaleString();
  gameOverSubEl.textContent =
    state.score > 0 && state.score >= state.bestScore
      ? 'New personal best!'
      : 'No remaining pieces fit on the board.';
  powerupLossNoteEl.hidden = !lostPowerups;
  gameOverModal.hidden = false;
  feedback.playGameOver();
}

function startNewGame() {
  activePowerup = null;
  state = createGameState({
    bestScore: Math.max(store.bestScore || 0, state.bestScore),
    powerupsUnlocked: Boolean(store.powerupsUnlocked),
  });
  gameOverModal.hidden = true;
  persistState();
  syncStatusBanner();
  renderScores(false);
  renderPowerups();
  renderBoard();
  renderTray();
}

// --- Drag & Drop ---

function getBoardMetrics() {
  const rect = boardGridEl.getBoundingClientRect();
  const step = rect.width / GRID_SIZE;
  return { rect, step };
}

function startDrag(e, slotIndex) {
  if (isAnimatingClear || state.gameOver || dragState) return;

  if (activePowerup === 'rotate') {
    e.preventDefault();
    handleRotateSlotTap(slotIndex);
    return;
  }

  if (activePowerup === 'magnet') {
    activePowerup = null;
    renderPowerups();
    syncStatusBanner();
  }

  const piece = resolveTrayPiece(state.tray[slotIndex]);
  if (!piece) return;

  e.preventDefault();
  feedback.playPickup();

  const { step } = getBoardMetrics();
  const gap = 3;
  const cellPx = Math.max(16, step - gap);
  const pieceWidth = piece.cols * cellPx + (piece.cols - 1) * gap;
  const pieceHeight = piece.rows * cellPx + (piece.rows - 1) * gap;
  const touchLift = e.pointerType === 'touch' ? Math.max(68, step * 1.85) : 0;

  dragLayerEl.innerHTML = '';
  dragLayerEl.appendChild(createPieceDom(piece, cellPx, gap));
  dragLayerEl.hidden = false;
  slotEls[slotIndex].classList.add('dragging');

  dragState = {
    pointerId: e.pointerId,
    slotIndex,
    piece,
    pieceWidth,
    pieceHeight,
    touchLift,
    snapRow: null,
    snapCol: null,
    isValidSnap: false,
    wasLiningUpClear: false,
  };

  updateDragPosition(e.clientX, e.clientY);
}

function updateDragPosition(clientX, clientY) {
  if (!dragState) return;
  const { piece, pieceWidth, pieceHeight, touchLift } = dragState;

  const left = clientX - pieceWidth / 2;
  const top = clientY - pieceHeight / 2 - touchLift;
  dragLayerEl.style.transform = `translate3d(${left}px, ${top}px, 0)`;

  const { rect, step } = getBoardMetrics();
  const col = Math.round((left - rect.left) / step);
  const row = Math.round((top - rect.top) / step);

  if (canPlacePiece(state.board, piece, row, col)) {
    if (dragState.snapRow !== row || dragState.snapCol !== col) {
      dragState.snapRow = row;
      dragState.snapCol = col;
      dragState.isValidSnap = true;
      const clears = findPotentialClears(state.board, piece, row, col);
      const liningUp = clears.clearedCells.size > 0;
      if (liningUp && !dragState.wasLiningUpClear) {
        feedback.playLineupTick();
      }
      dragState.wasLiningUpClear = liningUp;
      renderBoard({ piece, row, col, clearedCells: clears.clearedCells });
    }
  } else if (dragState.isValidSnap) {
    dragState.snapRow = null;
    dragState.snapCol = null;
    dragState.isValidSnap = false;
    dragState.wasLiningUpClear = false;
    renderBoard(null);
  }
}

function finishDrag(e) {
  if (!dragState || e.pointerId !== dragState.pointerId) return;

  const { slotIndex, snapRow, snapCol, isValidSnap, piece } = dragState;
  slotEls[slotIndex].classList.remove('dragging');
  dragLayerEl.hidden = true;
  dragLayerEl.innerHTML = '';
  dragState = null;

  if (!isValidSnap) {
    feedback.playInvalid();
    renderBoard(null);
    return;
  }

  const outcome = placePiece(state, slotIndex, snapRow, snapCol);
  if (!outcome) {
    renderBoard(null);
    return;
  }

  state = outcome.state;
  const { result } = outcome;
  persistState();

  const centerRow = snapRow + (piece.rows - 1) / 2;
  const centerCol = snapCol + (piece.cols - 1) / 2;

  if (result.comboCount > 0) {
    // Simultaneous sparkle color burst, earned points popup, and haptic feedback!
    feedback.playClear(result.comboCount, result.streak);
    isAnimatingClear = true;

    renderBoard(null);
    for (const [r, c] of result.clearedCellCoords) {
      cellEls[r][c].classList.add('filled', 'will-clear', 'clearing');
    }
    spawnSparkleBurst(result.clearedCellCoords);

    const popupLabel =
      result.comboCount >= 2
        ? `+${result.pointsEarned} COMBO!`
        : `+${result.pointsEarned}`;
    showFloatingPopup(popupLabel, centerRow, centerCol);

    setTimeout(() => {
      for (const [r, c] of result.clearedCellCoords) {
        cellEls[r][c].classList.remove('clearing', 'will-clear');
      }
      isAnimatingClear = false;
      renderBoard(null);
      renderTray();
      if (result.justUnlockedPowerups) {
        feedback.playUnlock();
        showStatusMessage('500+ pts! Rotate & Magnet Unlocked!', false, 3200);
      } else {
        syncStatusBanner();
      }
      if (result.gameOver) showGameOverModal(result.lostPowerups);
    }, 240);
  } else {
    feedback.playPlace();
    showFloatingPopup(`+${result.pointsEarned}`, centerRow, centerCol);
    renderBoard(null);
    renderTray();
    if (result.justUnlockedPowerups) {
      feedback.playUnlock();
      showStatusMessage('500+ pts! Rotate & Magnet Unlocked!', false, 3200);
    } else {
      syncStatusBanner();
    }
    if (result.gameOver) showGameOverModal(result.lostPowerups);
  }

  renderScores(true);
  renderPowerups();
}

// --- Power-Ups ---

function handleRotateSlotTap(slotIndex) {
  const res = rotateTraySlot(state, slotIndex);
  if (!res.ok) {
    feedback.playInvalid();
    if (res.reason === 'symmetric') {
      showStatusMessage('That shape looks the same rotated — try another!', false, 2000);
    }
    return;
  }

  state = res.state;
  activePowerup = null;
  persistState();
  feedback.playRotate();

  renderTray();
  slotEls[slotIndex].classList.remove('spin-pop');
  void slotEls[slotIndex].offsetWidth;
  slotEls[slotIndex].classList.add('spin-pop');

  renderPowerups();
  syncStatusBanner();
  if (state.gameOver) showGameOverModal(res.lostPowerups);
}

function handleBoardCellTapForMagnet(row, col) {
  if (activePowerup !== 'magnet') return;
  const res = applyMagnet(state, row, col);
  if (!res.ok) {
    feedback.playInvalid();
    if (res.reason === 'empty_area') {
      showStatusMessage('Tap near wooden blocks to pull & clear a 3×3 area!', false, 2200);
    }
    return;
  }

  state = res.state;
  activePowerup = null;
  persistState();
  feedback.playMagnet();

  spawnSparkleBurst(res.result.clearedCellCoords);
  showFloatingPopup(`+${res.result.pointsEarned}`, row, col);

  renderBoard(null);
  renderTray();
  renderScores(true);
  renderPowerups();
  syncStatusBanner();

  if (res.result.gameOver) showGameOverModal(res.result.lostPowerups);
}

rotateBtn.addEventListener('click', () => {
  if (!state.powerupsUnlocked) {
    feedback.playInvalid();
    showStatusMessage(`Earn ${UNLOCK_SCORE} points in a game to unlock Rotate & Magnet!`, false, 2600);
    return;
  }
  if (state.rotatesLeft <= 0) {
    feedback.playInvalid();
    showStatusMessage('No Rotate charges left this game.', false, 2200);
    return;
  }
  activePowerup = activePowerup === 'rotate' ? null : 'rotate';
  feedback.playPickup();
  renderPowerups();
  renderTray();
  renderBoard(null);
  syncStatusBanner();
});

magnetBtn.addEventListener('click', () => {
  if (!state.powerupsUnlocked) {
    feedback.playInvalid();
    showStatusMessage(`Earn ${UNLOCK_SCORE} points in a game to unlock Rotate & Magnet!`, false, 2600);
    return;
  }
  if (state.magnetsLeft <= 0) {
    feedback.playInvalid();
    showStatusMessage('No Magnet charges left this game.', false, 2200);
    return;
  }
  activePowerup = activePowerup === 'magnet' ? null : 'magnet';
  feedback.playPickup();
  renderPowerups();
  renderTray();
  renderBoard(null);
  syncStatusBanner();
});

boardGridEl.addEventListener('pointermove', (e) => {
  if (activePowerup !== 'magnet' || dragState) return;
  const cell = e.target.closest('.cell');
  if (!cell) return;
  const r = Number(cell.dataset.r);
  const c = Number(cell.dataset.c);
  renderBoard(null, getMagnetTargetCells(state.board, r, c));
});

boardGridEl.addEventListener('pointerleave', () => {
  if (activePowerup === 'magnet') renderBoard(null);
});

boardGridEl.addEventListener('click', (e) => {
  if (activePowerup !== 'magnet') return;
  const cell = e.target.closest('.cell');
  if (!cell) return;
  handleBoardCellTapForMagnet(Number(cell.dataset.r), Number(cell.dataset.c));
});

concedeBtn.addEventListener('click', () => {
  const { state: nextState, lostPowerups } = concedeStuckGame(state);
  state = nextState;
  persistState();
  showGameOverModal(lostPowerups);
});

unlockPillEl.addEventListener('click', () => {
  settingsModal.hidden = false;
});

// Event bindings
slotEls.forEach((slotEl, idx) => {
  slotEl.addEventListener('pointerdown', (e) => startDrag(e, idx));
});

window.addEventListener('pointermove', (e) => {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  e.preventDefault();
  updateDragPosition(e.clientX, e.clientY);
}, { passive: false });

window.addEventListener('pointerup', finishDrag);
window.addEventListener('pointercancel', finishDrag);

boardFrameEl.addEventListener('contextmenu', (e) => e.preventDefault());
trayEl.addEventListener('contextmenu', (e) => e.preventDefault());

soundBtn.addEventListener('click', () => {
  store.soundEnabled = !store.soundEnabled;
  saveStorage(store);
  applyPreferences();
  if (store.soundEnabled) feedback.playPickup();
});

soundToggle.addEventListener('change', () => {
  store.soundEnabled = soundToggle.checked;
  saveStorage(store);
  applyPreferences();
});

hapticsToggle.addEventListener('change', () => {
  store.hapticsEnabled = hapticsToggle.checked;
  saveStorage(store);
  applyPreferences();
  if (store.hapticsEnabled) feedback.vibrate(40);
});

testHapticsBtn.addEventListener('click', () => {
  const ok = feedback.vibrate([45, 35, 75]);
  if (!('vibrate' in navigator)) {
    hapticsStatusEl.textContent = 'Browser does not support Vibration API (try Chrome)';
  } else if (!store.hapticsEnabled) {
    hapticsStatusEl.textContent = 'Enable Vibration Haptics above first';
  } else if (ok) {
    hapticsStatusEl.textContent = 'Pulse sent! Check S23 Touch Vibration if unfelt';
  } else {
    hapticsStatusEl.textContent = 'Blocked by browser/Power Saving mode';
  }
});

restartBtn.addEventListener('click', () => {
  if (state.score === 0 || state.gameOver || confirm('Start a fresh game?')) {
    startNewGame();
  }
});

playAgainBtn.addEventListener('click', startNewGame);
settingsBtn.addEventListener('click', () => { settingsModal.hidden = false; });
closeSettingsBtn.addEventListener('click', () => { settingsModal.hidden = true; });
settingsModal.addEventListener('click', (e) => {
  if (e.target === settingsModal) settingsModal.hidden = true;
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installBtn.hidden = false;
});

installBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

window.addEventListener('resize', () => {
  renderTray();
});

// Initial render
setMonthLabel();
applyPreferences();
buildBoardDom();
renderScores(false);
renderPowerups();
renderBoard();
renderTray();
syncStatusBanner();
if (state.gameOver) showGameOverModal(false);
