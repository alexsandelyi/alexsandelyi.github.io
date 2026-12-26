'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const names = ['돼지', '코뿔소', '악어', '하마', '코끼리', '모두 함께'];
  const progressKey = 'game_progress:unlocked_match3i';
  const soundKey = 'sound_effects_prefs:enabledb';
  const nicknameKey = 'match3_nickname';
  const MAX_NICKNAME_LEN = 12;

  let currentStage = 1, currentScore = 0, lastResult = null;
  let playerNickname = '';
  let frame, timer, paused = false, ready = false, failed = false, runNonce = 0, spaceHeld = false;
  let savedScore = 0, savedStage = 0, savedOutcome = '';
  let latestBoard = null, loadingBoard = false;

  const isDesktopMode = () =>
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches
      : true;
  const isSpaceKey = e => e.code === 'Space' || e.key === ' ';
  const getLeaderboardUrl = () => String(window.MATCH3_LEADERBOARD_URL || '').trim();

  function sanitizeNickname(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[=+\-@]+/, '')
      .trim()
      .slice(0, MAX_NICKNAME_LEN)
      .trim();
  }
  function formatScore(n) {
    return Number(n || 0).toLocaleString('ko-KR');
  }
  function read(key, fallback) {
    try { return localStorage.getItem(key) ?? fallback; }
    catch { $('storage-note').hidden = false; return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, String(value)); }
    catch { $('storage-note').hidden = false; }
  }
  function ensureAllUnlocked() {
    try {
      localStorage.removeItem('game_progress-unlocked_match3i');
      localStorage.removeItem('sound_effects_prefs-enabledb');
    } catch {}
    if ((Number(read(progressKey, 1)) || 1) < 6) write(progressKey, 6);
  }
  function setStageLabel(stage) {
    currentStage = Math.max(1, Math.min(names.length, Number(stage) || 1));
    $('stage-label').textContent = `${currentStage} · ${names[currentStage - 1]}`;
  }
  function showNicknameError(msg) {
    const el = $('nickname-error');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }
  function showScoreToast(text, isError = false) {
    const el = $('score-toast');
    if (!el) return;
    if (!text) {
      el.hidden = true;
      el.textContent = '';
      el.classList.remove('is-error');
      return;
    }
    el.textContent = text;
    el.classList.toggle('is-error', !!isError);
    el.hidden = false;
  }
  function renderLeaderboard(data, statusMessage) {
    const statusEl = $('leaderboard-status');
    const listEl = $('leaderboard-list');
    const myRankEl = $('my-rank');
    if (!statusEl || !listEl || !myRankEl) return;

    if (statusMessage) {
      statusEl.textContent = statusMessage;
      statusEl.hidden = false;
      listEl.hidden = true;
      myRankEl.hidden = true;
      return;
    }
    const top = Array.isArray(data?.top) ? data.top : [];
    if (top.length === 0) {
      statusEl.textContent = '아직 등록된 기록이 없어요. 첫 1위에 도전해 보세요!';
      statusEl.hidden = false;
      listEl.hidden = true;
      myRankEl.hidden = true;
      return;
    }

    statusEl.hidden = true;
    listEl.replaceChildren();
    const myKey = sanitizeNickname($('nickname')?.value || playerNickname).toLowerCase();
    const medals = ['🥇', '🥈', '🥉'];
    let meInTop = false;

    top.forEach(entry => {
      const li = document.createElement('li');
      li.className = 'leaderboard-row';
      const isMe = !!myKey && String(entry.nickname || '').toLowerCase() === myKey;
      if (isMe) {
        li.classList.add('is-me');
        meInTop = true;
      }

      const rankSpan = document.createElement('span');
      rankSpan.className = 'rank-badge';
      rankSpan.textContent = entry.rank <= 3 ? medals[entry.rank - 1] : `${entry.rank}위`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'rank-name';
      nameSpan.textContent = entry.nickname;

      const stageSpan = document.createElement('span');
      stageSpan.className = 'rank-stage' + (entry.outcome === 'allclear' ? ' is-clear' : '');
      stageSpan.textContent = entry.outcome === 'allclear' ? '올클' : `${entry.stage}단계`;

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'rank-score';
      scoreSpan.textContent = `${formatScore(entry.score)}점`;

      li.append(rankSpan, nameSpan, stageSpan, scoreSpan);
      listEl.append(li);
    });
    listEl.hidden = false;

    if (data?.myEntry && !meInTop) {
      myRankEl.textContent = `내 최고 기록: ${data.myEntry.rank}위 · ${data.myEntry.nickname} · ${formatScore(data.myEntry.score)}점`;
      myRankEl.hidden = false;
    } else {
      myRankEl.hidden = true;
    }
  }
  async function loadLeaderboard() {
    const url = getLeaderboardUrl();
    const refreshBtn = $('refresh-rank');
    if (!url) {
      renderLeaderboard(null, '순위 서버 연결 대기 중이에요. 구글 Apps Script 웹 앱 배포 후 바로 표시돼요.');
      return;
    }
    if (loadingBoard) return;
    loadingBoard = true;
    if (refreshBtn) refreshBtn.disabled = true;
    if (!latestBoard) renderLeaderboard(null, '순위표를 불러오고 있어요...');
    try {
      const nick = sanitizeNickname($('nickname')?.value || playerNickname);
      const sep = url.includes('?') ? '&' : '?';
      const query = `${url}${sep}limit=10${nick ? `&nickname=${encodeURIComponent(nick)}` : ''}`;
      const res = await fetch(query, { method: 'GET', cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.error || '순위 조회 실패');
      latestBoard = data;
      renderLeaderboard(data);
    } catch {
      if (latestBoard) renderLeaderboard(latestBoard);
      else renderLeaderboard(null, '순위표를 불러오지 못했어요. 잠시 후 새로고침해 주세요.');
    } finally {
      loadingBoard = false;
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }
  function shouldSaveScore(score, stage, outcome) {
    if (score <= 0) return false;
    if (score > savedScore) return true;
    if (stage > savedStage) return true;
    if (outcome === 'allclear' && savedOutcome !== 'allclear') return true;
    return false;
  }
  async function submitScore({ score: rawScore, stage: rawStage, outcome: rawOutcome, silent = false, keepalive = false }) {
    const score = Math.max(0, Math.floor(Number(rawScore) || 0));
    const stage = Math.max(1, Math.min(names.length, Number(rawStage) || currentStage));
    const outcome = rawOutcome === 'allclear' ? 'allclear' : rawOutcome === 'clear' ? 'clear' : 'gameover';
    const nickname = sanitizeNickname(playerNickname);

    if (!nickname) return false;
    if (score <= 0) {
      if (!silent) showScoreToast('0점은 순위표에 등록되지 않아요.');
      return false;
    }

    const url = getLeaderboardUrl();
    if (!url) {
      if (!silent) showScoreToast(`${nickname}님 점수 확정: ${formatScore(score)}점 (순위 서버 미연결)`);
      return false;
    }

    if (!shouldSaveScore(score, stage, outcome)) return false;

    const prevSaved = { score: savedScore, stage: savedStage, outcome: savedOutcome };
    savedScore = score;
    savedStage = stage;
    savedOutcome = outcome;

    const myRun = runNonce;
    if (!silent) showScoreToast(`${nickname}님 점수 기록 중... (${formatScore(score)}점)`);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          nickname,
          score,
          stage,
          outcome: outcome === 'allclear' ? 'allclear' : 'gameover',
          limit: 10,
        }),
        keepalive: !!keepalive,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data?.ok) throw new Error(data?.error || '점수 저장 실패');
      latestBoard = data;
      if (!$('menu').hidden) renderLeaderboard(data);
      if (!silent && myRun === runNonce && !$('game').hidden) {
        const rankText = data.myRank ? `${data.myRank}위` : '';
        if (data.updated) {
          const label = data.isNew ? '순위 등록 완료!' : '최고 기록 갱신!';
          showScoreToast(`🏆 ${label} ${rankText} · ${formatScore(data.bestScore)}점`);
        } else {
          const prefix = outcome === 'clear' ? '현재 누적' : '이번 기록';
          showScoreToast(`${prefix} ${formatScore(score)}점 · 내 최고 ${formatScore(data.bestScore)}점${rankText ? ` (${rankText})` : ''}`);
        }
      }
      return { ok: true, data };
    } catch (err) {
      if (myRun === runNonce) {
        savedScore = prevSaved.score;
        savedStage = prevSaved.stage;
        savedOutcome = prevSaved.outcome;
      }
      const msg = err && err.message ? err.message : '네트워크 오류';
      if (!silent && myRun === runNonce && !$('game').hidden) {
        showScoreToast(`점수 저장 실패 (${msg})`, true);
      }
      return { ok: false, error: msg };
    }
  }
  function renderMenu() {
    ensureAllUnlocked();
    const sound = read(soundKey, 'true') !== 'false';
    $('sound').textContent = sound ? '소리 켜짐' : '소리 꺼짐';
    $('sound').setAttribute('aria-pressed', String(sound));
    if (latestBoard) renderLeaderboard(latestBoard);
  }
  function resize() {
    if (!frame) return;
    const area = $('game-area');
    const h = area.clientHeight - (parseFloat(getComputedStyle(area).paddingBottom) || 0);
    // Preserve the Android portrait scene and its physics scale on every viewport.
    const width = Math.min(area.clientWidth, h * 9 / 16);
    frame.style.width = `${Math.floor(width)}px`;
    frame.style.height = `${Math.floor(width * 16 / 9)}px`;
  }
  function cover(title, detail, action) {
    $('cover').hidden = false; $('cover-title').textContent = title; $('cover-detail').textContent = detail;
    $('continue').hidden = !action; $('continue').textContent = action || '게임 시작';
    $('retry').hidden = !failed;
  }
  function start() {
    const nickInput = $('nickname');
    const cleaned = sanitizeNickname(nickInput ? nickInput.value : playerNickname);
    if (!cleaned) {
      showNicknameError('닉네임을 먼저 입력해 주세요.');
      nickInput?.focus();
      return;
    }
    showNicknameError('');
    playerNickname = cleaned;
    if (nickInput) nickInput.value = cleaned;
    write(nicknameKey, cleaned);

    ensureAllUnlocked();
    clearTimeout(timer);
    frame?.remove();
    ready = false; paused = true; failed = false; spaceHeld = false;
    currentScore = 0; lastResult = null;
    savedScore = 0; savedStage = 0; savedOutcome = '';
    showScoreToast('');
    $('menu').hidden = true; $('game').hidden = false;
    setStageLabel(1);
    $('pause').disabled = true;
    $('pause').textContent = '일시정지';
    $('pause').setAttribute('aria-pressed', 'false');
    cover('친구를 만나러 가는 중', '게임을 불러오고 있어요.');
    frame = document.createElement('iframe'); frame.title = 'Match 3 게임 화면'; frame.allow = 'autoplay; fullscreen';
    // Every embed gets a fresh URL so a retry cannot reuse a half-disposed GWT document.
    frame.src = `play.html?stage=1&run=${++runNonce}`;
    $('game-area').append(frame); resize();
    timer = setTimeout(() => {
      if (!ready && !failed) {
        $('cover-detail').textContent = '연결이 느려 준비가 오래 걸리고 있어요. 잠시 기다리거나 다시 불러와 주세요.';
        $('retry').hidden = false;
      }
    }, 120000);
  }
  function menu() {
    const exitScore = currentScore;
    const exitStage = currentStage;
    const exitOutcome = lastResult?.outcome || 'gameover';
    const needsSave = !$('game').hidden && shouldSaveScore(exitScore, exitStage, exitOutcome);

    clearTimeout(timer);
    ready = false; paused = false; failed = false; spaceHeld = false;
    currentStage = 1; currentScore = 0; lastResult = null;
    showScoreToast('');
    frame?.remove(); frame = null;
    $('game').hidden = true; $('menu').hidden = false;
    renderMenu();
    if (needsSave) {
      renderLeaderboard(null, `${playerNickname}님 점수(${formatScore(exitScore)}점)를 구글 시트에 저장하고 있어요...`);
      submitScore({ score: exitScore, stage: exitStage, outcome: exitOutcome, silent: true }).then(res => {
        if (!res || !res.ok) {
          renderLeaderboard(null, `점수 저장에 실패했어요 (${res?.error || '연결 확인 필요'}).`);
        }
      });
    } else {
      loadLeaderboard();
    }
    $('play').focus();
  }
  function setPaused(value) {
    if (!frame || !ready || failed) return;
    paused = !!value;
    try { frame.contentWindow?.setMatch3Paused?.(paused); } catch {}
    frame.style.pointerEvents = paused ? 'none' : '';
    if (paused) {
      spaceHeld = false;
      cover('잠시 쉬는 중', '계속하기를 누르면 이어서 플레이해요.', '계속하기');
      if (!document.hidden) $('continue').focus();
    } else {
      $('cover').hidden = true;
      if (document.activeElement && document.activeElement !== frame) {
        try { document.activeElement.blur?.(); } catch {}
      }
      try { frame.contentWindow?.focus?.(); } catch {}
    }
    $('pause').textContent = paused ? '계속하기' : '일시정지';
    $('pause').setAttribute('aria-pressed', String(paused));
  }
  window.addEventListener('message', event => {
    if (!frame || event.origin !== location.origin || event.data?.source !== 'ilbbang-match3') return;
    const frameWin = frame.contentWindow;
    if (!frameWin) return;
    // GWT executes in its own hidden module iframe; accept only our current game's two windows.
    let moduleWindow = null;
    try { moduleWindow = frameWin.document?.getElementById('match3')?.contentWindow || null; } catch {}
    if (event.source !== frameWin && event.source !== moduleWindow) return;
    const {type, detail} = event.data;
    if (type === 'loading' && !ready && !failed) {
      const percent = Number(detail);
      if (Number.isFinite(percent) && percent > 0) {
        $('cover-detail').textContent = `게임 준비 중 ${Math.min(100, Math.max(0, Math.round(percent)))}%`;
      }
    }
    else if (type === 'error') { failed = true; clearTimeout(timer); cover('잠시 문제가 생겼어요', detail || '다시 불러오기를 눌러 주세요.'); }
    else if (type === 'stage') {
      const nextStage = Math.max(1, Math.min(names.length, Number(detail) || 1));
      if (nextStage !== currentStage) showScoreToast('');
      setStageLabel(nextStage);
    }
    else if (type === 'score') {
      const value = Number(detail);
      if (Number.isFinite(value) && value >= 0) currentScore = Math.floor(value);
    }
    else if (type === 'result') {
      try {
        const parsed = typeof detail === 'string' ? JSON.parse(detail) : detail;
        if (parsed && typeof parsed === 'object') {
          if (parsed.stage != null) setStageLabel(parsed.stage);
          if (Number.isFinite(Number(parsed.score))) currentScore = Math.max(0, Math.floor(Number(parsed.score)));
          lastResult = {
            outcome: parsed.outcome || '',
            stage: currentStage,
            score: currentScore,
            finalized: !!parsed.finalized,
            nickname: playerNickname,
          };
          window.dispatchEvent(new CustomEvent('match3:result', { detail: lastResult }));
          submitScore({
            score: lastResult.score,
            stage: lastResult.stage,
            outcome: lastResult.outcome,
          });
        }
      } catch {}
    }
    else if (type === 'restart') start();
    else if (type === 'menu') menu();
    else if (type === 'escape' && !$('game').hidden && ready && !failed) setPaused(!paused);
    else if (type === 'playing' && !failed) {
      clearTimeout(timer);
      if (!ready) {
        ready = true; $('pause').disabled = false;
        cover('친구가 기다리고 있어요!', '과일 3개를 연결해 먹이를 주세요.', '게임 시작');
        $('continue').focus();
      }
    }
  });
  $('play').addEventListener('click', start);
  $('retry').addEventListener('click', start);
  $('back').addEventListener('click', menu);
  $('cover-menu').addEventListener('click', menu);
  $('continue').addEventListener('click', () => setPaused(false));
  $('pause').addEventListener('click', () => setPaused(!paused));
  $('sound').addEventListener('click', () => { write(soundKey, read(soundKey, 'true') === 'false'); renderMenu(); });
  $('refresh-rank')?.addEventListener('click', loadLeaderboard);
  $('nickname')?.addEventListener('input', () => {
    showNicknameError('');
    if (latestBoard) renderLeaderboard(latestBoard);
  });
  $('nickname')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      start();
    }
  });
  function saveBackgroundProgress() {
    if (!$('game').hidden && shouldSaveScore(currentScore, currentStage, lastResult?.outcome || 'gameover')) {
      submitScore({
        score: currentScore,
        stage: currentStage,
        outcome: lastResult?.outcome || 'gameover',
        silent: true,
        keepalive: true,
      });
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    setPaused(true);
    saveBackgroundProgress();
  });
  window.addEventListener('pagehide', saveBackgroundProgress);
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.repeat && !$('game').hidden && ready && !failed) {
      setPaused(!paused);
      return;
    }
    if ($('game').hidden || !ready || paused || failed) return;
    if (!isDesktopMode() || !isSpaceKey(e) || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target && e.target.closest?.('button, a, input, textarea, select, [role="button"]')) return;
    e.preventDefault();
    if (!e.repeat) {
      spaceHeld = true;
      try { frame?.contentWindow?.setMatch3SpringKey?.('down'); } catch {}
    }
  });
  window.addEventListener('keyup', e => {
    if (!isSpaceKey(e) || !spaceHeld) return;
    spaceHeld = false;
    e.preventDefault();
    try { frame?.contentWindow?.setMatch3SpringKey?.('up'); } catch {}
  });
  window.addEventListener('blur', () => {
    if (!spaceHeld) return;
    spaceHeld = false;
    try { frame?.contentWindow?.setMatch3SpringKey?.('cancel'); } catch {}
  });
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);

  const savedNick = sanitizeNickname(read(nicknameKey, ''));
  if (savedNick) {
    playerNickname = savedNick;
    if ($('nickname')) $('nickname').value = savedNick;
  }
  renderMenu();
  loadLeaderboard();
})();
