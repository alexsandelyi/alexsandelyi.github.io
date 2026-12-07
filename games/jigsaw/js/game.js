// Main Jigsaw Puzzle game controller: phases, tray pagination, auto-split,
// save/load slots, and completion flow.
(function (global) {
  'use strict';

  const Catalog = global.JigsawCatalog;
  const Audio = global.JigsawAudio;
  const Builder = global.JigsawPieceBuilder;
  const Store = global.JigsawSaveStore;
  const AUTO_SPLIT_SEC = 10;
  // 나중에 광고 연동 시 true 로 바꾸고 버튼 클릭에서 광고 완료 콜백 -> placeCurrentPagePieces() 연결
  const AD_AUTO_PLACE_ENABLED = false;

  const els = {
    menu: document.getElementById('menu'),
    game: document.getElementById('game'),
    stage: document.getElementById('play-stage'),
    btnStart: document.getElementById('btn-start'),
    btnMenuSound: document.getElementById('btn-menu-sound'),
    menuSaveHint: document.getElementById('menu-save-hint'),
    btnBack: document.getElementById('btn-back'),
    progressBadge: document.getElementById('progress-badge'),
    boardFrame: document.getElementById('board-frame'),
    boardCanvas: document.getElementById('board-canvas'),
    overlayCanvas: document.getElementById('overlay-canvas'),
    breedTag: document.getElementById('breed-tag'),
    countdownOverlay: document.getElementById('countdown-overlay'),
    countdownNum: document.getElementById('countdown-num'),
    loadingOverlay: document.getElementById('loading-overlay'),
    btnAdPlace: document.getElementById('btn-ad-place'),
    ctrlSelect: document.getElementById('ctrl-select'),
    ctrlPrepare: document.getElementById('ctrl-prepare'),
    ctrlPlay: document.getElementById('ctrl-play'),
    btnGridToggle: document.getElementById('btn-grid-toggle'),
    btnModeToggle: document.getElementById('btn-mode-toggle'),
    modeToggleLabel: document.getElementById('mode-toggle-label'),
    btnOpenBreeds: document.getElementById('btn-open-breeds'),
    btnUseBreed: document.getElementById('btn-use-breed'),
    btnRetake: document.getElementById('btn-retake'),
    btnSplit: document.getElementById('btn-split'),
    prepareMsg: document.getElementById('prepare-msg'),
    btnNextPage: document.getElementById('btn-next-page'),
    btnMagnifier: document.getElementById('btn-magnifier'),
    pageIndicator: document.getElementById('page-indicator'),
    trayRow: document.getElementById('tray-row'),
    swipeHint: document.getElementById('swipe-hint'),
    completeOverlay: document.getElementById('complete-overlay'),
    completePhoto: document.getElementById('complete-photo'),
    completeGridCanvas: document.getElementById('complete-grid-canvas'),
    celebrationCanvas: document.getElementById('celebration-canvas'),
    completeTitle: document.getElementById('complete-title'),
    completeActions: document.getElementById('complete-actions'),
    btnCompleteAgain: document.getElementById('btn-complete-again'),
    btnCompleteMenu: document.getElementById('btn-complete-menu')
  };

  const imageCache = Object.create(null);
  let sessionToken = 0;
  let splitTimer = 0;
  let celebrationRaf = 0;
  let isSplitting = false;

  const state = {
    phase: 'menu',
    breedId: Catalog.BREEDS[0].id,
    gridMode: 'GRID_32',
    previewGridVisible: true,
    seed: Catalog.randomSeed(),
    edges: null,
    currentImage: null,
    sourceCanvas: null,
    layout: null,
    rows: 8,
    cols: 4,
    pieces: [],
    placedIds: new Set(),
    pageIdx: 0,
    previewedPieceId: null,
    drag: null,
    returnAnim: null,
    snapFlash: null,
    magnifier: { locked: false, active: false, draggingBtn: false, x: 0, y: 0, downX: 0, downY: 0, pointerId: null },
    countdownTimer: 0,
    countdownSec: 0,
    celebration: null,
    titleFadeTimer: 0
  };

  const renderer = global.JigsawRenderer.createRenderer(els, state, {
    onReturnDone: renderTray
  });

  const input = global.JigsawInput.setupInput(els, state, renderer, {
    renderTray: renderTray,
    checkCompletion: checkCompletion
  });

  const ui = global.JigsawUI.createUI({
    isSelectPhase: function () { return state.phase === 'select'; },
    isPlaying: function () { return state.phase === 'play'; },
    onSelectBreed: function (breedId) {
      state.breedId = breedId;
      loadAndShowBreed(breedId);
    },
    onGoNow: function (breedId) {
      state.breedId = breedId;
      loadAndShowBreed(breedId).then(function (ok) {
        if (ok) enterPreparePhase();
      });
    },
    onSoundChanged: syncSoundButtons,
    onMenuAction: function (action) {
      if (action === 'save-1') saveToSlot(1);
      else if (action === 'save-2') saveToSlot(2);
      else if (action === 'load-1') loadFromSlot(1);
      else if (action === 'load-2') loadFromSlot(2);
      else if (action === 'choose-breed') enterSelectPhase(true);
      else if (action === 'go-menu') enterMenuPhase();
    }
  });

  function modeSpec() {
    return Catalog.GRID_MODES[state.gridMode] || Catalog.GRID_MODES.GRID_32;
  }

  function loadImage(breedId) {
    if (imageCache[breedId]) return Promise.resolve(imageCache[breedId]);
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        imageCache[breedId] = img;
        resolve(img);
      };
      img.onerror = function () { reject(new Error('이미지 로드 실패: ' + breedId)); };
      img.src = Catalog.breedImageUrl(breedId);
    });
  }

  function ensurePreviewEdges() {
    const spec = modeSpec();
    state.rows = spec.rows;
    state.cols = spec.cols;
    state.edges = Builder.generateEdges(spec.rows, spec.cols, state.seed);
  }

  function syncSoundButtons() {
    const on = Audio.isEnabled();
    els.btnMenuSound.textContent = on ? '소리 켜짐' : '소리 꺼짐';
    els.btnMenuSound.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function syncMenuSaveHint() {
    const hasAny = Store.hasSlot(1) || Store.hasSlot(2);
    els.menuSaveHint.textContent = '저장된 퍼즐 있음 — 게임 화면 우측 상단 ⋮ 메뉴에서 이어서 할 수 있어요.';
    els.menuSaveHint.hidden = !hasAny;
  }

  function syncModeButtons() {
    const is32 = state.gridMode === 'GRID_32';
    els.modeToggleLabel.textContent = is32 ? '32조각 (4×8)' : '64조각 (8×8)';
  }

  function cancelPendingAsync() {
    sessionToken += 1;
    if (splitTimer) {
      clearTimeout(splitTimer);
      splitTimer = 0;
    }
    isSplitting = false;
    if (celebrationRaf) {
      cancelAnimationFrame(celebrationRaf);
      celebrationRaf = 0;
    }
    input.cancelInteractions();
  }

  function stopCountdown() {
    if (state.countdownTimer) {
      clearInterval(state.countdownTimer);
      state.countdownTimer = 0;
    }
    state.countdownSec = 0;
    els.countdownOverlay.hidden = true;
  }

  function stopCelebration() {
    if (celebrationRaf) {
      cancelAnimationFrame(celebrationRaf);
      celebrationRaf = 0;
    }
    if (state.celebration) {
      state.celebration.stop();
      state.celebration = null;
    }
    if (state.titleFadeTimer) {
      clearTimeout(state.titleFadeTimer);
      state.titleFadeTimer = 0;
    }
    els.completeOverlay.hidden = true;
    els.completeTitle.classList.remove('is-shown', 'is-fading');
    els.completeActions.classList.remove('is-shown');
  }

  function updatePhaseVisibility() {
    const p = state.phase;
    els.menu.hidden = p !== 'menu';
    els.game.hidden = p === 'menu';
    els.ctrlSelect.hidden = p !== 'select';
    els.ctrlPrepare.hidden = p !== 'prepare';
    els.ctrlPlay.hidden = p !== 'play';
    els.swipeHint.hidden = p !== 'select';
    els.breedTag.hidden = p !== 'select';
    els.btnAdPlace.hidden = p !== 'play';
    els.progressBadge.hidden = p !== 'play';
    if (p !== 'play') {
      state.magnifier.locked = false;
      state.magnifier.active = false;
      state.magnifier.draggingBtn = false;
      state.magnifier.pointerId = null;
      els.btnMagnifier.classList.remove('is-active');
      els.btnMagnifier.setAttribute('aria-pressed', 'false');
    }
    if (p === 'play') {
      els.progressBadge.textContent = state.placedIds.size + '/' + state.pieces.length;
    }
  }

  function enterMenuPhase() {
    cancelPendingAsync();
    stopCountdown();
    stopCelebration();
    ui.closeDrawer();
    ui.closeMoreMenu();
    state.phase = 'menu';
    state.previewedPieceId = null;
    state.drag = null;
    state.returnAnim = null;
    state.snapFlash = null;
    els.loadingOverlay.hidden = true;
    syncModeButtons();
    syncSoundButtons();
    syncMenuSaveHint();
    updatePhaseVisibility();
  }

  function enterSelectPhase(openBreedDrawer) {
    cancelPendingAsync();
    stopCountdown();
    stopCelebration();
    ui.closeMoreMenu();
    state.phase = 'select';
    state.pieces = [];
    state.placedIds = new Set();
    state.previewedPieceId = null;
    state.drag = null;
    state.returnAnim = null;
    state.seed = Catalog.randomSeed();
    ensurePreviewEdges();
    syncModeButtons();
    updatePhaseVisibility();
    loadAndShowBreed(state.breedId).then(function (ok) {
      if (ok && openBreedDrawer && state.phase === 'select') ui.openDrawer(state.breedId);
    });
  }

  function loadAndShowBreed(breedId) {
    const breed = Catalog.findBreed(breedId);
    const myToken = sessionToken;
    els.breedTag.textContent = breed.name;
    els.loadingOverlay.hidden = false;
    return loadImage(breed.id).then(function (img) {
      if (myToken !== sessionToken || state.breedId !== breed.id) return false;
      state.currentImage = img;
      els.loadingOverlay.hidden = true;
      renderer.resizeAndRender();
      return true;
    }).catch(function () {
      if (myToken !== sessionToken || state.breedId !== breed.id) return false;
      els.loadingOverlay.hidden = true;
      ui.showToast('이미지를 불러오지 못했습니다.');
      return false;
    });
  }

  function enterPreparePhase() {
    if (!state.currentImage) return;
    cancelPendingAsync();
    stopCountdown();
    ui.closeDrawer();
    state.phase = 'prepare';
    ensurePreviewEdges();
    updatePhaseVisibility();
    renderer.resizeAndRender();

    state.countdownSec = AUTO_SPLIT_SEC;
    els.prepareMsg.textContent = state.countdownSec + '초 후 자동으로 조각으로 나눕니다';
    Audio.playTick(state.countdownSec);

    state.countdownTimer = setInterval(function () {
      if (document.hidden) return;
      state.countdownSec -= 1;
      if (state.countdownSec <= 0) {
        stopCountdown();
        commitSplitPuzzle();
        return;
      }
      els.prepareMsg.textContent = state.countdownSec + '초 후 자동으로 조각으로 나눕니다';
      Audio.playTick(state.countdownSec);
      if (state.countdownSec <= 5) {
        els.countdownOverlay.hidden = false;
        els.countdownNum.textContent = String(state.countdownSec);
        els.countdownNum.style.animation = 'none';
        void els.countdownNum.offsetWidth;
        els.countdownNum.style.animation = '';
      }
    }, 1000);
  }

  function commitSplitPuzzle(loadedState) {
    stopCountdown();
    if (isSplitting || !state.currentImage) return;
    isSplitting = true;
    const myToken = ++sessionToken;
    els.loadingOverlay.hidden = false;

    splitTimer = setTimeout(function () {
      splitTimer = 0;
      isSplitting = false;
      if (myToken !== sessionToken) {
        els.loadingOverlay.hidden = true;
        return;
      }
      const spec = modeSpec();
      const rows = loadedState ? loadedState.rows : spec.rows;
      const cols = loadedState ? loadedState.cols : spec.cols;
      const seed = loadedState ? loadedState.seed : state.seed;
      const built = Builder.buildPieces(
        state.currentImage,
        rows,
        cols,
        seed,
        loadedState ? null : state.edges
      );

      state.sourceCanvas = built.sourceCanvas;
      state.layout = built.layout;
      state.edges = built.edges;
      state.rows = built.rows;
      state.cols = built.cols;
      state.seed = seed;

      if (loadedState && loadedState.pieceOrder.length === built.pieces.length) {
        const byId = Object.create(null);
        built.pieces.forEach(function (p) { byId[p.id] = p; });
        const ordered = [];
        loadedState.pieceOrder.forEach(function (id) {
          if (byId[id]) ordered.push(byId[id]);
        });
        state.pieces = ordered.length === built.pieces.length ? ordered : built.pieces;
        state.placedIds = new Set(loadedState.placedIds);
      } else {
        state.pieces = Builder.shuffleArray(built.pieces);
        state.placedIds = new Set();
        Audio.playSplit();
      }

      state.pageIdx = 0;
      state.previewedPieceId = null;
      state.drag = null;
      state.returnAnim = null;
      state.phase = 'play';
      els.loadingOverlay.hidden = true;
      updatePhaseVisibility();
      renderer.resizeAndRender();
      renderTray();
    }, 24);
  }

  function getCurrentPageInfo() {
    const unplaced = state.pieces.filter(function (p) { return !state.placedIds.has(p.id); });
    const cols = Catalog.DISPLAY_COLS;
    const totalPages = unplaced.length === 0 ? 0 : Math.ceil(unplaced.length / cols);
    const safePage = totalPages > 0 ? Math.min(state.pageIdx, totalPages - 1) : 0;
    state.pageIdx = safePage;
    let startIdx = safePage * cols;
    if (totalPages > 0 && safePage === totalPages - 1) {
      startIdx = Math.max(0, unplaced.length - cols);
    }
    return { unplaced: unplaced, totalPages: totalPages, safePage: safePage, visible: unplaced.slice(startIdx, startIdx + cols) };
  }

  function renderTray() {
    const info = getCurrentPageInfo();
    els.pageIndicator.textContent = info.totalPages > 0 ? (info.safePage + 1) + '/' + info.totalPages : '0/0';
    els.btnNextPage.disabled = info.totalPages <= 1;
    els.progressBadge.textContent = state.placedIds.size + '/' + state.pieces.length;

    els.trayRow.innerHTML = '';
    const hiddenId =
      (state.drag && state.drag.startedDrag) ? state.drag.piece.id :
      (state.returnAnim ? state.returnAnim.piece.id : null);

    for (let i = 0; i < Catalog.DISPLAY_COLS; i++) {
      const piece = info.visible[i];
      const slot = document.createElement('div');
      slot.className = 'tray-slot' + (piece ? '' : ' is-empty');
      if (piece) {
        slot.dataset.pieceId = String(piece.id);
        if (piece.id === state.previewedPieceId) slot.classList.add('is-previewed');
        if (piece.id !== hiddenId) {
          const thumb = document.createElement('canvas');
          thumb.width = piece.width;
          thumb.height = piece.height;
          thumb.getContext('2d').drawImage(piece.canvas, 0, 0);
          slot.appendChild(thumb);
        }
        slot.addEventListener('pointerdown', function (e) {
          input.startPieceDragFromSlot(e, slot);
        });
      }
      els.trayRow.appendChild(slot);
    }
  }

  function checkCompletion() {
    if (state.pieces.length > 0 && state.placedIds.size >= state.pieces.length) {
      enterCompletePhase();
    }
  }

  function enterCompletePhase() {
    cancelPendingAsync();
    stopCountdown();
    stopCelebration();
    const myToken = sessionToken;
    state.phase = 'complete';
    state.previewedPieceId = null;
    state.drag = null;
    state.returnAnim = null;
    updatePhaseVisibility();
    Audio.playComplete();

    els.completePhoto.src = Catalog.breedImageUrl(state.breedId);
    els.completeOverlay.hidden = false;
    els.completeTitle.classList.remove('is-shown', 'is-fading');
    els.completeActions.classList.remove('is-shown');

    celebrationRaf = requestAnimationFrame(function () {
      celebrationRaf = 0;
      if (myToken !== sessionToken || state.phase !== 'complete') return;
      state.celebration = new global.JigsawEffects.CelebrationController(
        els.celebrationCanvas,
        els.completeGridCanvas,
        {
          rows: state.rows,
          cols: state.cols,
          edges: state.edges,
          onShowTitle: function () {
            els.completeTitle.classList.add('is-shown');
            state.titleFadeTimer = setTimeout(function () {
              els.completeTitle.classList.add('is-fading');
            }, 1500);
          },
          onShowButtons: function () {
            els.completeActions.classList.add('is-shown');
          }
        }
      );
      state.celebration.start();
    });
  }

  function saveToSlot(slot) {
    if (state.phase !== 'play' || state.pieces.length === 0) return;
    const ok = Store.saveSlot(slot, {
      breedId: state.breedId,
      gridMode: state.gridMode,
      rows: state.rows,
      cols: state.cols,
      seed: state.seed,
      placedIds: state.placedIds,
      pieceOrder: state.pieces.map(function (p) { return p.id; })
    });
    ui.showToast(ok ? '저장 ' + slot + '에 저장 완료!' : '저장에 실패했습니다.');
  }

  function loadFromSlot(slot) {
    const res = Store.loadSlot(slot);
    if (res.status === 'missing') { ui.showToast('저장 ' + slot + '에 데이터가 없습니다.'); return; }
    if (res.status === 'corrupted') { ui.showToast('저장 ' + slot + ' 데이터가 손상되어 삭제했습니다.'); return; }
    const d = res.data;
    stopCountdown();
    stopCelebration();
    ui.closeDrawer();
    cancelPendingAsync();
    const myToken = sessionToken;
    state.breedId = Catalog.findBreed(d.breedId).id;
    state.gridMode = Catalog.GRID_MODES[d.gridMode] ? d.gridMode : 'GRID_32';
    state.seed = d.seed;
    ui.selectBreed(state.breedId, false);
    syncModeButtons();
    els.loadingOverlay.hidden = false;
    loadImage(state.breedId).then(function (img) {
      if (myToken !== sessionToken) return;
      state.currentImage = img;
      commitSplitPuzzle(d);
      ui.showToast('저장 ' + slot + '에서 불러왔습니다.');
    }).catch(function () {
      if (myToken !== sessionToken) return;
      els.loadingOverlay.hidden = true;
      ui.showToast('저장된 이미지를 불러오지 못했습니다.');
    });
  }

  // Control buttons
  els.btnMenuSound.addEventListener('click', function () {
    Audio.unlock();
    const next = !Audio.isEnabled();
    Audio.setEnabled(next);
    if (next) Audio.playButton();
    syncSoundButtons();
  });
  els.btnStart.addEventListener('click', function () {
    Audio.unlock(); Audio.playButton(); enterSelectPhase(false);
  });
  els.btnBack.addEventListener('click', function () {
    Audio.playButton();
    if (state.phase === 'prepare') enterSelectPhase(false);
    else enterMenuPhase();
  });
  els.btnGridToggle.addEventListener('click', function () {
    Audio.playButton();
    state.previewGridVisible = !state.previewGridVisible;
    els.btnGridToggle.classList.toggle('is-active', state.previewGridVisible);
    els.btnGridToggle.setAttribute('aria-pressed', state.previewGridVisible ? 'true' : 'false');
    renderer.resizeAndRender();
  });
  els.btnModeToggle.addEventListener('click', function () {
    Audio.playButton();
    state.gridMode = state.gridMode === 'GRID_32' ? 'GRID_64' : 'GRID_32';
    state.seed = Catalog.randomSeed();
    ensurePreviewEdges();
    syncModeButtons();
    renderer.resizeAndRender();
  });
  els.btnOpenBreeds.addEventListener('click', function () {
    Audio.playButton(); ui.openDrawer(state.breedId);
  });
  els.btnUseBreed.addEventListener('click', function () {
    Audio.unlock(); Audio.playButton(); enterPreparePhase();
  });
  els.btnRetake.addEventListener('click', function () {
    Audio.playButton(); enterSelectPhase(false);
  });
  els.btnSplit.addEventListener('click', function () {
    Audio.playButton(); commitSplitPuzzle();
  });
  els.btnNextPage.addEventListener('click', function () {
    const info = getCurrentPageInfo();
    if (info.totalPages <= 1) return;
    Audio.playButton();
    state.pageIdx = (info.safePage + 1) % info.totalPages;
    state.previewedPieceId = null;
    renderTray();
    renderer.scheduleOverlay();
  });
  function placeCurrentPagePieces() {
    if (state.phase !== 'play') return;
    const info = getCurrentPageInfo();
    if (info.visible.length === 0) return;
    Audio.playSnap();
    info.visible.forEach(function (p) { state.placedIds.add(p.id); });
    state.previewedPieceId = null;
    renderer.resizeAndRender();
    renderTray();
    checkCompletion();
  }

  els.btnAdPlace.disabled = !AD_AUTO_PLACE_ENABLED;
  els.btnAdPlace.setAttribute('aria-disabled', AD_AUTO_PLACE_ENABLED ? 'false' : 'true');
  els.btnAdPlace.addEventListener('click', function () {
    if (!AD_AUTO_PLACE_ENABLED) return;
    placeCurrentPagePieces();
  });
  els.btnCompleteAgain.addEventListener('click', function () {
    Audio.playButton(); enterSelectPhase(true);
  });
  els.btnCompleteMenu.addEventListener('click', function () {
    Audio.playButton(); enterMenuPhase();
  });

  global.addEventListener('resize', renderer.resizeAndRender);

  enterMenuPhase();
})(window);
