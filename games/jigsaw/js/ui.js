// Breed selector drawer (3-column layout + bottom-left diagonal swipe),
// top-bar dropdown menu, and toast helper for Jigsaw Puzzle.
(function (global) {
  'use strict';

  function createUI(hooks) {
    const els = {
      stage: document.getElementById('play-stage'),
      btnMore: document.getElementById('btn-more'),
      moreMenu: document.getElementById('more-menu'),
      saveSection: document.getElementById('save-section'),
      slot1Meta: document.getElementById('slot1-load-meta'),
      slot2Meta: document.getElementById('slot2-load-meta'),
      soundLabel: document.getElementById('menu-sound-label'),
      soundPill: document.getElementById('menu-sound-pill'),
      drawerBackdrop: document.getElementById('breed-drawer-backdrop'),
      drawer: document.getElementById('breed-drawer'),
      breedList: document.getElementById('breed-list'),
      previewImg: document.getElementById('drawer-preview-img'),
      previewName: document.getElementById('drawer-preview-name'),
      btnDrawerGo: document.getElementById('btn-drawer-go'),
      btnCloseDrawer: document.getElementById('btn-close-drawer'),
      swipeHint: document.getElementById('swipe-hint'),
      toast: document.getElementById('toast')
    };

    let toastTimer = 0;
    let drawerOpen = false;
    let currentBreedId = global.JigsawCatalog.BREEDS[0].id;
    const itemMap = Object.create(null);

    function showToast(message) {
      if (!els.toast) return;
      els.toast.textContent = message;
      els.toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        els.toast.hidden = true;
      }, 2200);
    }

    // Build 50 dog breed list once
    global.JigsawCatalog.BREEDS.forEach(function (breed, index) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'breed-item';
      btn.setAttribute('role', 'option');
      btn.dataset.breedId = breed.id;
      const numSpan = document.createElement('span');
      numSpan.className = 'breed-num';
      numSpan.textContent = (index + 1) + '.';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = breed.name;
      btn.appendChild(numSpan);
      btn.appendChild(nameSpan);
      btn.addEventListener('click', function () {
        global.JigsawAudio.playButton();
        selectBreed(breed.id, true);
      });
      els.breedList.appendChild(btn);
      itemMap[breed.id] = btn;
    });

    function selectBreed(breedId, notify) {
      const breed = global.JigsawCatalog.findBreed(breedId);
      currentBreedId = breed.id;
      Object.keys(itemMap).forEach(function (id) {
        const active = id === breed.id;
        itemMap[id].classList.toggle('is-selected', active);
        itemMap[id].setAttribute('aria-selected', active ? 'true' : 'false');
      });
      els.previewImg.src = global.JigsawCatalog.breedImageUrl(breed.id);
      els.previewImg.alt = breed.name;
      els.previewName.textContent = breed.name;
      if (notify && hooks.onSelectBreed) {
        hooks.onSelectBreed(breed.id);
      }
    }

    function openDrawer(breedId) {
      if (breedId) selectBreed(breedId, false);
      drawerOpen = true;
      els.drawerBackdrop.hidden = false;
      const activeBtn = itemMap[currentBreedId];
      if (activeBtn && activeBtn.scrollIntoView) {
        activeBtn.scrollIntoView({ block: 'nearest' });
      }
      const focusTarget = activeBtn || els.btnCloseDrawer;
      if (focusTarget && focusTarget.focus) {
        try { focusTarget.focus({ preventScroll: true }); } catch (_) { focusTarget.focus(); }
      }
    }

    function closeDrawer() {
      drawerOpen = false;
      els.drawerBackdrop.hidden = true;
    }

    els.btnCloseDrawer.addEventListener('click', function () {
      global.JigsawAudio.playButton();
      closeDrawer();
    });

    els.drawerBackdrop.addEventListener('click', function (e) {
      if (e.target === els.drawerBackdrop) {
        closeDrawer();
      }
    });

    els.btnDrawerGo.addEventListener('click', function () {
      global.JigsawAudio.playButton();
      closeDrawer();
      if (hooks.onGoNow) hooks.onGoNow(currentBreedId);
    });

    // Bottom-left diagonal swipe (open) and swipe-left/down-left (close)
    (function setupDiagonalSwipe() {
      let startX = 0;
      let startY = 0;
      let trackingOpen = false;
      let trackingClose = false;

      els.swipeHint.addEventListener('click', function () {
        if (!hooks.isSelectPhase || !hooks.isSelectPhase()) return;
        global.JigsawAudio.playButton();
        openDrawer();
      });

      els.stage.addEventListener('pointerdown', function (e) {
        if (!hooks.isSelectPhase || !hooks.isSelectPhase()) return;
        const rect = els.stage.getBoundingClientRect();
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;
        startX = lx;
        startY = ly;
        trackingOpen = !drawerOpen && lx <= 72 && ly >= rect.height - 72;
        trackingClose = drawerOpen;
      });

      els.stage.addEventListener('pointermove', function (e) {
        if (!trackingOpen && !trackingClose) return;
        const rect = els.stage.getBoundingClientRect();
        const dx = (e.clientX - rect.left) - startX;
        const dy = (e.clientY - rect.top) - startY;
        if (trackingOpen && (-dy >= 42 && dx >= 16 || -dy >= 52)) {
          trackingOpen = false;
          openDrawer();
        } else if (trackingClose && dx <= -48 && dy >= 24) {
          trackingClose = false;
          closeDrawer();
        }
      });

      els.stage.addEventListener('pointerup', function () {
        trackingOpen = false;
        trackingClose = false;
      });
      els.stage.addEventListener('pointercancel', function () {
        trackingOpen = false;
        trackingClose = false;
      });
    })();

    // Dropdown menu
    function closeMoreMenu() {
      els.moreMenu.hidden = true;
      els.btnMore.setAttribute('aria-expanded', 'false');
    }

    function refreshMoreMenu(isPlaying) {
      els.saveSection.hidden = !isPlaying;
      const s1 = global.JigsawSaveStore.describeSlot(1);
      const s2 = global.JigsawSaveStore.describeSlot(2);
      els.slot1Meta.textContent = s1 || '비어 있음';
      els.slot2Meta.textContent = s2 || '비어 있음';
      const on = global.JigsawAudio.isEnabled();
      els.soundLabel.textContent = on ? '게임 소리: ON' : '게임 소리: OFF';
      els.soundPill.textContent = on ? 'ON' : 'OFF';
      els.soundPill.classList.toggle('is-on', on);
    }

    els.btnMore.addEventListener('click', function (e) {
      e.stopPropagation();
      global.JigsawAudio.unlock();
      global.JigsawAudio.playButton();
      const willOpen = els.moreMenu.hidden;
      if (willOpen) {
        refreshMoreMenu(hooks.isPlaying ? hooks.isPlaying() : false);
        els.moreMenu.hidden = false;
        els.btnMore.setAttribute('aria-expanded', 'true');
      } else {
        closeMoreMenu();
      }
    });

    document.addEventListener('click', function (e) {
      if (!els.moreMenu.hidden && !els.moreMenu.contains(e.target) && e.target !== els.btnMore) {
        closeMoreMenu();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (drawerOpen) {
        closeDrawer();
      } else if (!els.moreMenu.hidden) {
        closeMoreMenu();
        els.btnMore.focus();
      }
    });

    els.moreMenu.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'toggle-sound') {
        const next = !global.JigsawAudio.isEnabled();
        global.JigsawAudio.setEnabled(next);
        if (next) global.JigsawAudio.playButton();
        refreshMoreMenu(hooks.isPlaying ? hooks.isPlaying() : false);
        if (hooks.onSoundChanged) hooks.onSoundChanged(next);
        return;
      }
      global.JigsawAudio.playButton();
      closeMoreMenu();
      if (hooks.onMenuAction) hooks.onMenuAction(action);
    });

    selectBreed(currentBreedId, false);

    return {
      showToast: showToast,
      selectBreed: selectBreed,
      openDrawer: openDrawer,
      closeDrawer: closeDrawer,
      isDrawerOpen: function () { return drawerOpen; },
      closeMoreMenu: closeMoreMenu,
      refreshMoreMenu: refreshMoreMenu
    };
  }

  global.JigsawUI = {
    createUI: createUI
  };
})(window);
