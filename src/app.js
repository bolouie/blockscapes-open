import {
  EXTRA_MAGNET_COST,
  EXTRA_ROTATE_COST,
  GRID_SIZE,
  RETAIN_MIN_SCORE,
  UNLOCK_SCORE,
  applyMagnet,
  buyPowerupCharge,
  canPlacePiece,
  concedeStuckGame,
  createGameState,
  findPotentialClears,
  getCellGrain,
  getMagnetTargetCells,
  hasAnyValidMove,
  isCoinCellValue,
  placePiece,
  resolveTrayPiece,
  rotateTraySlot,
} from './engine.js';
import { feedback } from './audio.js';
import { isValidSavedGame, loadStorage, saveStorage } from './storage.js';
import { applyMaterialTextures } from './textures.js';
import {
  MATERIAL_MAP,
  MATERIALS,
  MASTERY_COIN_REWARD,
  MASTERY_XP_STEP,
  MAX_WALLPAPER_XP,
  WALLPAPER_MAP,
  WALLPAPERS,
  getJourneyStatus,
} from './themes.js';

// Screens & shared DOM
const homeViewEl = document.getElementById('home-view');
const gameViewEl = document.getElementById('game-view');
const themeMetaEl = document.getElementById('theme-color-meta');
const coinCountEls = Array.from(document.querySelectorAll('.coin-count'));

// Home DOM
const homeSettingsBtn = document.getElementById('home-settings-btn');
const homeSoundBtn = document.getElementById('home-sound-btn');
const homeCoinsBtn = document.getElementById('home-coins-btn');
const homeShopBtn = document.getElementById('home-shop-btn');
const homeMonthBestLabelEl = document.getElementById('home-month-best-label');
const homeBestValEl = document.getElementById('home-best-val');
const journeyBadgeEl = document.getElementById('journey-badge');
const journeyFillEl = document.getElementById('journey-fill');
const journeyTextEl = document.getElementById('journey-text');
const journeyPreviewBtn = document.getElementById('journey-preview-btn');
const journeyPreviewTagEl = document.getElementById('journey-preview-tag');
const playBtn = document.getElementById('play-btn');
const resumeHintEl = document.getElementById('resume-hint');
const openWallpapersBtn = document.getElementById('open-wallpapers-btn');
const openMaterialsBtn = document.getElementById('open-materials-btn');
const openRulesBtn = document.getElementById('open-rules-btn');

// Game DOM
const backHomeBtn = document.getElementById('back-home-btn');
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
const gameCoinsBtn = document.getElementById('game-coins-btn');

const statusBannerEl = document.getElementById('status-banner');
const statusBannerTextEl = document.getElementById('status-banner-text');
const concedeBtn = document.getElementById('concede-btn');

const restartBtn = document.getElementById('restart-btn');
const settingsBtn = document.getElementById('settings-btn');
const soundBtn = document.getElementById('sound-btn');

const rotateBtn = document.getElementById('rotate-btn');
const rotateBadgeEl = document.getElementById('rotate-badge');
const magnetBtn = document.getElementById('magnet-btn');
const magnetBadgeEl = document.getElementById('magnet-badge');

// Modals
const gameOverModal = document.getElementById('gameover-modal');
const gameOverSubEl = document.getElementById('gameover-sub');
const finalScoreEl = document.getElementById('final-score');
const finalBestEl = document.getElementById('final-best');
const powerupLossNoteEl = document.getElementById('powerup-loss-note');
const playAgainBtn = document.getElementById('play-again-btn');
const gameOverHomeBtn = document.getElementById('gameover-home-btn');

const shopModal = document.getElementById('shop-modal');
const shopTabEls = Array.from(document.querySelectorAll('.shop-tab'));
const shopListEl = document.getElementById('shop-list');
const shopBoostersEl = document.getElementById('shop-boosters');
const buyRotateBtn = document.getElementById('buy-rotate-btn');
const buyMagnetBtn = document.getElementById('buy-magnet-btn');
const closeShopBtn = document.getElementById('close-shop-btn');

const settingsModal = document.getElementById('settings-modal');
const legacyRecordBoxEl = document.getElementById('legacy-record-box');
const legacyBestValEl = document.getElementById('legacy-best-val');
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
let activePowerup = null;
let activeShopTab = 'wallpapers';
let currentView = 'home'; // 'home' | 'game'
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

function applyThemeSelection() {
  const wp = WALLPAPER_MAP[store.activeWallpaper] || WALLPAPERS[0];
  const mat = MATERIAL_MAP[store.activeMaterial] || MATERIALS[0];
  document.body.setAttribute('data-wallpaper', wp.id);
  document.body.setAttribute('data-material', mat.id);
  themeMetaEl.setAttribute('content', wp.themeColor);
  applyMaterialTextures(mat.id);
}

function applyPreferences() {
  feedback.setPreferences({
    soundEnabled: store.soundEnabled,
    hapticsEnabled: store.hapticsEnabled,
  });
  document.querySelectorAll('.sound-toggle-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(store.soundEnabled));
    const onIcon = btn.querySelector('.icon-sound-on');
    const offIcon = btn.querySelector('.icon-sound-off');
    if (onIcon) onIcon.hidden = !store.soundEnabled;
    if (offIcon) offIcon.hidden = store.soundEnabled;
  });
  soundToggle.checked = store.soundEnabled;
  hapticsToggle.checked = store.hapticsEnabled;
}

function setMonthLabels() {
  const shortMonths = ['JAN.', 'FEB.', 'MAR.', 'APR.', 'MAY', 'JUN.', 'JUL.', 'AUG.', 'SEP.', 'OCT.', 'NOV.', 'DEC.'];
  const fullMonths = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const m = new Date().getMonth();
  monthLabelEl.textContent = shortMonths[m];
  homeMonthBestLabelEl.textContent = `${fullMonths[m]} BEST`;
}

function renderCoins() {
  const txt = store.coins.toLocaleString();
  coinCountEls.forEach((el) => { el.textContent = txt; });
}

function renderHome() {
  homeBestValEl.textContent = Math.max(store.bestScore || 0, state.bestScore).toLocaleString();
  renderCoins();

  const journey = getJourneyStatus(store.unlockedWallpapers, store.totalXp || 0);
  const pct = Math.min(100, Math.round((journey.tierProgress / journey.tierSpan) * 100));
  journeyBadgeEl.textContent = String(journey.level);
  journeyFillEl.style.width = `${pct}%`;
  journeyTextEl.textContent = `${journey.tierProgress.toLocaleString()} / ${journey.tierSpan.toLocaleString()}`;

  if (!journey.isMastery && journey.wallpaper) {
    journeyPreviewBtn.style.background = journey.wallpaper.previewGradient;
    journeyPreviewTagEl.textContent = 'NEXT';
  } else {
    journeyPreviewBtn.style.background = 'linear-gradient(180deg, #ffd447, #d97706)';
    journeyPreviewTagEl.textContent = `+${MASTERY_COIN_REWARD}🪙`;
  }
  journeyPreviewBtn.hidden = false;

  if (store.legacyBestScore > 0) {
    legacyBestValEl.textContent = `🏆 ${store.legacyBestScore.toLocaleString()}`;
    legacyRecordBoxEl.hidden = false;
  } else {
    legacyRecordBoxEl.hidden = true;
  }

  if (state.score > 0 && !state.gameOver) {
    resumeHintEl.textContent = `Resume saved run • ${state.score.toLocaleString()} pts`;
    resumeHintEl.hidden = false;
  } else {
    resumeHintEl.hidden = true;
  }
}

function switchView(view) {
  currentView = view;
  if (view === 'home') {
    activePowerup = null;
    homeViewEl.hidden = false;
    gameViewEl.hidden = true;
    renderHome();
  } else {
    homeViewEl.hidden = true;
    gameViewEl.hidden = false;
    renderScores(false);
    renderPowerups();
    renderBoard();
    renderTray();
    syncStatusBanner();
    if (state.gameOver) showGameOverModal(false);
  }
}

function checkJourneyUnlocks() {
  const newlyUnlocked = [];
  for (const wp of WALLPAPERS) {
    if (
      wp.xpMilestone > 0 &&
      store.totalXp >= wp.xpMilestone &&
      !store.unlockedWallpapers.includes(wp.id)
    ) {
      store.unlockedWallpapers.push(wp.id);
      newlyUnlocked.push(wp.name);
    }
  }

  let masteryCoins = 0;
  if (store.totalXp > MAX_WALLPAPER_XP) {
    const masteryLevel = Math.floor((store.totalXp - MAX_WALLPAPER_XP) / MASTERY_XP_STEP);
    const prevMastery = store.lastMasteryLevelAwarded || 0;
    if (masteryLevel > prevMastery) {
      const gained = (masteryLevel - prevMastery) * MASTERY_COIN_REWARD;
      store.coins += gained;
      store.lastMasteryLevelAwarded = masteryLevel;
      masteryCoins = gained;
    }
  }

  return { newlyUnlocked, masteryCoins };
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
      const grain = getCellGrain(val);
      const hasCoin = isCoinCellValue(val);
      const key = `${r},${c}`;

      el.classList.toggle('filled', grain > 0);
      el.classList.toggle('grain-1', grain === 1);
      el.classList.toggle('grain-2', grain === 2);
      el.classList.toggle('grain-3', grain === 3);
      el.classList.toggle('grain-4', grain === 4);
      el.classList.toggle('coin-block', hasCoin);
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

  const cellInfoMap = new Map();
  piece.cells.forEach(([r, c], idx) => {
    cellInfoMap.set(`${r},${c}`, {
      grain: piece.grains[idx] || 1,
      hasCoin: idx === piece.coinIndex,
    });
  });

  for (let r = 0; r < piece.rows; r++) {
    for (let c = 0; c < piece.cols; c++) {
      const cell = document.createElement('div');
      const info = cellInfoMap.get(`${r},${c}`);
      if (info) {
        cell.className = `mini-cell filled grain-${info.grain}${info.hasCoin ? ' coin-block' : ''}`;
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
  renderCoins();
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
        ? `⚡ ≥${RETAIN_MIN_SCORE}`
        : '⚡ READY';
  } else {
    unlockPillEl.classList.remove('unlocked');
    unlockPillTextEl.textContent = `🔒 ${Math.min(state.score, UNLOCK_SCORE)}/${UNLOCK_SCORE}`;
  }

  const canBuyRotate = unlocked && state.rotatesLeft === 0 && store.coins >= EXTRA_ROTATE_COST;
  rotateBtn.classList.toggle('locked', !unlocked || (state.rotatesLeft <= 0 && !canBuyRotate));
  rotateBtn.classList.toggle('buyable', canBuyRotate);
  rotateBtn.classList.toggle('active-mode', activePowerup === 'rotate');
  rotateBadgeEl.textContent = !unlocked ? '🔒' : state.rotatesLeft > 0 ? String(state.rotatesLeft) : `+${EXTRA_ROTATE_COST}🪙`;

  const canBuyMagnet = unlocked && state.magnetsLeft === 0 && store.coins >= EXTRA_MAGNET_COST;
  magnetBtn.classList.toggle('locked', !unlocked || (state.magnetsLeft <= 0 && !canBuyMagnet));
  magnetBtn.classList.toggle('buyable', canBuyMagnet);
  magnetBtn.classList.toggle('active-mode', activePowerup === 'magnet');
  magnetBadgeEl.textContent = !unlocked ? '🔒' : state.magnetsLeft > 0 ? String(state.magnetsLeft) : `+${EXTRA_MAGNET_COST}🪙`;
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

function showFloatingPopup(text, boardRow, boardCol, extraClass = '') {
  const xPct = ((boardCol + 0.5) / GRID_SIZE) * 100;
  const yPct = ((boardRow + 0.5) / GRID_SIZE) * 100;
  const el = document.createElement('div');
  el.className = `float-text ${extraClass}`.trim();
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

// --- Shop / Themes Modal ---

function openShop(tab = 'wallpapers') {
  activeShopTab = tab;
  renderShop();
  shopModal.hidden = false;
}

function renderShop() {
  renderCoins();
  shopTabEls.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeShopTab);
  });
  shopListEl.innerHTML = '';

  if (activeShopTab === 'wallpapers') {
    for (const wp of WALLPAPERS) {
      const unlocked = store.unlockedWallpapers.includes(wp.id);
      const equipped = store.activeWallpaper === wp.id;

      const row = document.createElement('div');
      row.className = `shop-item${equipped ? ' equipped' : ''}`;

      const sub = unlocked
        ? equipped
          ? 'Currently equipped'
          : 'Unlocked'
        : wp.xpMilestone > 0
          ? `${wp.price} 🪙 or ${(wp.xpMilestone - wp.xpStart).toLocaleString()} tier XP`
          : `${wp.price} 🪙`;

      row.innerHTML = `
        <div class="shop-item-left">
          <div class="wallpaper-thumb" style="background: ${wp.previewGradient};"></div>
          <div class="shop-item-meta">
            <strong>${wp.name}</strong>
            <small>${sub}</small>
          </div>
        </div>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      if (equipped) {
        btn.className = 'shop-action-btn equipped';
        btn.textContent = 'Equipped';
      } else if (unlocked) {
        btn.className = 'shop-action-btn';
        btn.textContent = 'Equip';
        btn.addEventListener('click', () => {
          store.activeWallpaper = wp.id;
          saveStorage(store);
          applyThemeSelection();
          feedback.playPickup();
          renderShop();
        });
      } else {
        btn.className = 'shop-action-btn buy';
        btn.textContent = `${wp.price} 🪙`;
        btn.disabled = store.coins < wp.price;
        btn.addEventListener('click', () => {
          if (store.coins < wp.price) return;
          store.coins -= wp.price;
          store.unlockedWallpapers.push(wp.id);
          store.activeWallpaper = wp.id;
          saveStorage(store);
          applyThemeSelection();
          feedback.playCoin();
          renderShop();
          renderHome();
          renderScores(false);
        });
      }

      row.appendChild(btn);
      shopListEl.appendChild(row);
    }
  } else {
    for (const mat of MATERIALS) {
      const unlocked = store.unlockedMaterials.includes(mat.id);
      const equipped = store.activeMaterial === mat.id;

      const row = document.createElement('div');
      row.className = `shop-item${equipped ? ' equipped' : ''}`;
      const swatches = mat.swatches.map((c) => `<span style="background:${c}"></span>`).join('');

      row.innerHTML = `
        <div class="shop-item-left">
          <div class="swatch-grid">${swatches}</div>
          <div class="shop-item-meta">
            <strong>${mat.name}</strong>
            <small>${mat.description}</small>
          </div>
        </div>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      if (equipped) {
        btn.className = 'shop-action-btn equipped';
        btn.textContent = 'Equipped';
      } else if (unlocked) {
        btn.className = 'shop-action-btn';
        btn.textContent = 'Equip';
        btn.addEventListener('click', () => {
          store.activeMaterial = mat.id;
          saveStorage(store);
          applyThemeSelection();
          feedback.playPickup();
          renderShop();
        });
      } else {
        btn.className = 'shop-action-btn buy';
        btn.textContent = `${mat.price} 🪙`;
        btn.disabled = store.coins < mat.price;
        btn.addEventListener('click', () => {
          if (store.coins < mat.price) return;
          store.coins -= mat.price;
          store.unlockedMaterials.push(mat.id);
          store.activeMaterial = mat.id;
          saveStorage(store);
          applyThemeSelection();
          feedback.playCoin();
          renderShop();
          renderHome();
          renderScores(false);
        });
      }

      row.appendChild(btn);
      shopListEl.appendChild(row);
    }
  }

  // Extra Rotate/Magnet purchases shown when inside an unlocked active game
  const showBoosters = currentView === 'game' && state.powerupsUnlocked && !state.gameOver;
  shopBoostersEl.hidden = !showBoosters;
  if (showBoosters) {
    buyRotateBtn.textContent = `+1 Rotate (${EXTRA_ROTATE_COST} 🪙)`;
    buyRotateBtn.disabled = store.coins < EXTRA_ROTATE_COST;
    buyMagnetBtn.textContent = `+1 Magnet (${EXTRA_MAGNET_COST} 🪙)`;
    buyMagnetBtn.disabled = store.coins < EXTRA_MAGNET_COST;
  }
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

function handlePostMoveRewards(result, centerRow, centerCol) {
  if (result.coinsEarned > 0) {
    store.coins += result.coinsEarned;
    feedback.playCoin();
    const coinRow = Math.max(0.5, centerRow - 0.8);
    showFloatingPopup(`+${result.coinsEarned} 🪙`, coinRow, centerCol, 'coin-float');
  }

  store.totalXp = (store.totalXp || 0) + result.pointsEarned;
  const { newlyUnlocked, masteryCoins } = checkJourneyUnlocks();
  persistState();

  if (newlyUnlocked.length > 0) {
    feedback.playUnlock();
    showStatusMessage(`Journey Reward! Unlocked "${newlyUnlocked[0]}" wallpaper!`, false, 3600);
  } else if (masteryCoins > 0) {
    feedback.playCoin();
    showStatusMessage(`Mastery Level Up! +${masteryCoins} 🪙 chest!`, false, 3400);
  } else if (result.justUnlockedPowerups) {
    feedback.playUnlock();
    showStatusMessage('500+ pts! Rotate & Magnet Unlocked!', false, 3200);
  } else if (result.milestonesCrossed > 0) {
    showStatusMessage(`${state.lastMilestoneRewarded.toLocaleString()} pts milestone! +${result.milestoneCoins} 🪙`, false, 3000);
  } else {
    syncStatusBanner();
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
  const centerRow = snapRow + (piece.rows - 1) / 2;
  const centerCol = snapCol + (piece.cols - 1) / 2;

  if (result.comboCount > 0) {
    feedback.playClear(result.comboCount, result.streak);
    isAnimatingClear = true;

    renderBoard(null);
    for (const [r, c] of result.clearedCellCoords) {
      cellEls[r][c].classList.add('filled', 'will-clear', 'clearing');
    }
    spawnSparkleBurst(result.clearedCellCoords);

    const popupLabel =
      result.comboCount >= 2 ? `+${result.pointsEarned} COMBO!` : `+${result.pointsEarned}`;
    showFloatingPopup(popupLabel, centerRow, centerCol);

    handlePostMoveRewards(result, centerRow, centerCol);

    setTimeout(() => {
      for (const [r, c] of result.clearedCellCoords) {
        cellEls[r][c].classList.remove('clearing', 'will-clear');
      }
      isAnimatingClear = false;
      renderBoard(null);
      renderTray();
      if (result.gameOver) showGameOverModal(result.lostPowerups);
    }, 240);
  } else {
    feedback.playPlace();
    showFloatingPopup(`+${result.pointsEarned}`, centerRow, centerCol);
    handlePostMoveRewards(result, centerRow, centerCol);
    renderBoard(null);
    renderTray();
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
  feedback.playMagnet();

  if (res.result.coinsEarned > 0) {
    store.coins += res.result.coinsEarned;
    feedback.playCoin();
    showFloatingPopup(`+${res.result.coinsEarned} 🪙`, Math.max(0.5, row - 0.8), col, 'coin-float');
  }
  store.totalXp = (store.totalXp || 0) + res.result.pointsEarned;
  checkJourneyUnlocks();
  persistState();

  spawnSparkleBurst(res.result.clearedCellCoords);
  showFloatingPopup(`+${res.result.pointsEarned}`, row, col);

  renderBoard(null);
  renderTray();
  renderScores(true);
  renderPowerups();
  syncStatusBanner();

  if (res.result.gameOver) showGameOverModal(res.result.lostPowerups);
}

function tryBuyCharge(kind) {
  const res = buyPowerupCharge(state, store.coins, kind);
  if (!res.ok) {
    feedback.playInvalid();
    return false;
  }
  state = res.state;
  store.coins = res.coins;
  persistState();
  feedback.playCoin();
  renderScores(false);
  renderPowerups();
  return true;
}

rotateBtn.addEventListener('click', () => {
  if (!state.powerupsUnlocked) {
    feedback.playInvalid();
    showStatusMessage(`Earn ${UNLOCK_SCORE} points in a game to unlock Rotate & Magnet!`, false, 2600);
    return;
  }
  if (state.rotatesLeft <= 0) {
    if (store.coins >= EXTRA_ROTATE_COST) {
      if (tryBuyCharge('rotate')) {
        activePowerup = 'rotate';
        renderPowerups();
        renderTray();
        syncStatusBanner();
      }
    } else {
      feedback.playInvalid();
      showStatusMessage(`Need ${EXTRA_ROTATE_COST} 🪙 for +1 Rotate (earn coins at 1,000 pts or 🪙 blocks).`, false, 2600);
    }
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
    if (store.coins >= EXTRA_MAGNET_COST) {
      if (tryBuyCharge('magnet')) {
        activePowerup = 'magnet';
        renderPowerups();
        renderTray();
        syncStatusBanner();
      }
    } else {
      feedback.playInvalid();
      showStatusMessage(`Need ${EXTRA_MAGNET_COST} 🪙 for +1 Magnet (earn coins at 1,000 pts or 🪙 blocks).`, false, 2600);
    }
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
  renderBoard(null, getMagnetTargetCells(state.board, Number(cell.dataset.r), Number(cell.dataset.c)));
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

// Navigation & UI Event Bindings
playBtn.addEventListener('click', () => {
  feedback.playPlayLaunch();
  switchView('game');
});

backHomeBtn.addEventListener('click', () => {
  feedback.playPickup();
  persistState();
  switchView('home');
});

homeShopBtn.addEventListener('click', () => openShop('wallpapers'));
homeCoinsBtn.addEventListener('click', () => openShop('wallpapers'));
gameCoinsBtn.addEventListener('click', () => openShop('wallpapers'));
journeyPreviewBtn.addEventListener('click', () => openShop('wallpapers'));
openWallpapersBtn.addEventListener('click', () => openShop('wallpapers'));
openMaterialsBtn.addEventListener('click', () => openShop('materials'));
openRulesBtn.addEventListener('click', () => { settingsModal.hidden = false; });

shopTabEls.forEach((tab) => {
  tab.addEventListener('click', () => {
    activeShopTab = tab.dataset.tab;
    renderShop();
  });
});

buyRotateBtn.addEventListener('click', () => {
  if (tryBuyCharge('rotate')) renderShop();
});
buyMagnetBtn.addEventListener('click', () => {
  if (tryBuyCharge('magnet')) renderShop();
});
closeShopBtn.addEventListener('click', () => { shopModal.hidden = true; });
shopModal.addEventListener('click', (e) => {
  if (e.target === shopModal) shopModal.hidden = true;
});

unlockPillEl.addEventListener('click', () => { settingsModal.hidden = false; });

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

function toggleSound() {
  store.soundEnabled = !store.soundEnabled;
  saveStorage(store);
  applyPreferences();
  if (store.soundEnabled) feedback.playPickup();
}

soundBtn.addEventListener('click', toggleSound);
homeSoundBtn.addEventListener('click', toggleSound);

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
gameOverHomeBtn.addEventListener('click', () => {
  gameOverModal.hidden = true;
  startNewGame();
  switchView('home');
});

settingsBtn.addEventListener('click', () => { settingsModal.hidden = false; });
homeSettingsBtn.addEventListener('click', () => { settingsModal.hidden = false; });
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
  if (currentView === 'game') renderTray();
});

// Initial render
setMonthLabels();
applyThemeSelection();
applyPreferences();
buildBoardDom();
switchView('home');
