'use strict';
// 11-hud.js — HUD 동기화, localStorage 저장·마이그레이션, 팀 UI, 제목 화면과 부팅
// 클래식 <script> 라 전역 스코프를 공유한다. index.html 의 로드 순서를
// 지켜야 한다 — const 는 뒤 파일에서 앞 파일을 참조할 수만 있다.

// ── 무의존 Web Audio 효과음 ─────────────────────────────────────────
let audioCtx = null, sfxMuted = false, noiseBuf = null;
function ensureAudio() {
  if (sfxMuted) return null;
  const AC = typeof AudioContext !== 'undefined' ? AudioContext
    : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
  if (!AC) return null;
  if (!audioCtx) {
    try { audioCtx = new AC(); } catch { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  if (!noiseBuf && audioCtx) {
    noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return audioCtx;
}

function sfx(kind, amp = 0.7) {
  const ac = ensureAudio();
  if (!ac) return;
  const now = ac.currentTime, v = Math.max(0.1, Math.min(1, amp));
  if (kind === 'kick' || kind === 'bounce' || kind === 'save') {
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = 'sine';
    const f0 = kind === 'kick' ? 140 + v * 50 : kind === 'save' ? 120 : 95;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (kind === 'bounce' ? 0.05 : 0.09));
    g.gain.setValueAtTime((kind === 'bounce' ? 0.14 : 0.28) * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g); g.connect(ac.destination);
    osc.start(now); osc.stop(now + 0.11);
    if (noiseBuf && kind !== 'bounce') {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain();
      src.buffer = noiseBuf; f.type = 'bandpass';
      f.frequency.value = kind === 'save' ? 620 : 980;
      ng.gain.setValueAtTime(0.16 * v, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      src.connect(f); f.connect(ng); ng.connect(ac.destination);
      src.start(now); src.stop(now + 0.07);
    }
  } else if (kind === 'post') {
    for (const freq of [640, 1210]) {
      const osc = ac.createOscillator(), g = ac.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.22 * v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g); g.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.29);
    }
  } else if (kind === 'whistle') {
    const dur = v > 0.95 ? 0.42 : 0.22;
    const osc = ac.createOscillator(), lfo = ac.createOscillator();
    const lg = ac.createGain(), g = ac.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(2860, now);
    lfo.frequency.setValueAtTime(34, now); lg.gain.setValueAtTime(85, now);
    lfo.connect(lg); lg.connect(osc.frequency);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.02);
    g.gain.setValueAtTime(0.16, now + dur - 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(now); lfo.start(now); osc.stop(now + dur + 0.01); lfo.stop(now + dur + 0.01);
  } else if (kind === 'goal') {
    if (noiseBuf) {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 680; f.Q.value = 0.7;
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.26, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      src.connect(f); f.connect(g); g.connect(ac.destination);
      src.start(now); src.stop(now + 1.0);
    }
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ac.createOscillator(), g = ac.createGain();
      const t0 = now + idx * 0.07;
      osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.14, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
      osc.connect(g); g.connect(ac.destination);
      osc.start(t0); osc.stop(t0 + 0.38);
    });
  }
}

function syncMuteBtn() {
  const b = document.getElementById('btnMute');
  if (!b) return;
  b.textContent = sfxMuted ? '음소거' : '소리';
  b.setAttribute('aria-pressed', String(sfxMuted));
  b.setAttribute('aria-label', sfxMuted ? '소리 켜기' : '소리 끄기');
}

// ── HUD·기록 ───────────────────────────────────────────────────────
function syncHud() {
  document.getElementById('sHome').textContent = score[0];
  document.getElementById('sAway').textContent = score[1];
  syncClock();
}
function syncClock() {
  const t = Math.max(0, Math.ceil(clock));
  document.getElementById('clock').textContent =
    `${half}H ` + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') +
    (inAdded ? '+' : '');
}

const OLD_KEY = 'ilbbang.soccer11.v1';
const SAVE_KEY = 'ilbbang.soccer11.v2';
function emptyRecord() { return { w:0, d:0, l:0, bestGd:0 }; }
function normalizeMatchSec() {
  return 1200;
}
function defaultSave() {
  return {
    version:2,
    settings:{ level:1, matchSec:1200, teams:[0,0], formation:'4-4-2', tactics:null, muted:false },
    records:{ 0:emptyRecord(), 1:emptyRecord(), 2:emptyRecord() },
    progress:null
  };
}

function validRecord(r) {
  return r && Number.isFinite(r.w) && Number.isFinite(r.d) &&
    Number.isFinite(r.l) && Number.isFinite(r.bestGd) ? r : null;
}

function loadSaveData() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch {}
  const hadV2 = !!data && data.version === 2;
  if (!hadV2) data = defaultSave();
  data.settings = Object.assign(defaultSave().settings, data.settings || {});
  data.settings.matchSec = normalizeMatchSec(data.settings.matchSec);
  data.records = data.records || {};
  for (let i = 0; i < 3; i++) {
    let rec = hadV2 ? validRecord(data.records[i]) : null;
    if (!rec) {
      try {
        rec = validRecord(JSON.parse(localStorage.getItem(OLD_KEY + '.rec' + i)));
      } catch {}
    }
    data.records[i] = rec || emptyRecord();
  }
  try {
    if (!hadV2) {
      const rawOldLevel = localStorage.getItem(OLD_KEY + '.lvl');
      if (rawOldLevel !== null && rawOldLevel !== '') {
        const oldLevel = +rawOldLevel;
        if (Number.isInteger(oldLevel) && oldLevel >= 0 && oldLevel <= 2)
          data.settings.level = oldLevel;
      }
      const rawOldSec = localStorage.getItem(OLD_KEY + '.matchSec');
      if (rawOldSec !== null && [180,360,600].includes(+rawOldSec))
        data.settings.matchSec = normalizeMatchSec(+rawOldSec);
    }
  } catch {}
  return data;
}

function saveGame() {
  if (!saveData) return;
  saveData.settings = {
    level, matchSec:MATCH_SEC, teams:selectedTeams.slice(),
    formation:selectedFormation[0],
    tactics:tacticOverride[0] ? Object.assign({}, tacticOverride[0]) : null,
    muted:sfxMuted
  };
  saveData.progress = competition ? JSON.parse(JSON.stringify(competition)) : null;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData)); } catch {}
}

function loadRec(n = level) {
  return saveData && saveData.records[n] ? saveData.records[n] : emptyRecord();
}
function saveBest(gd) {
  const r = loadRec();
  if (gd > 0) r.w++; else if (gd === 0) r.d++; else r.l++;
  if (gd > r.bestGd) r.bestGd = gd;
  saveGame();
}
function showBest() {
  const r = loadRec();
  document.getElementById('best').textContent = (r.w + r.d + r.l)
    ? `${LEVELS[level].name} 전적 ${r.w}승 ${r.d}무 ${r.l}패 · 최다 득점차 +${r.bestGd}` : '';
}
function selectLevel(n) {
  level = n;
  for (const b of document.querySelectorAll('.lvl')) {
    const sel = +b.dataset.lvl === n;
    b.classList.toggle('sel', sel);
    b.setAttribute('aria-pressed', String(sel));
  }
  saveGame();
  showBest();
}

// ── 시작 ───────────────────────────────────────────────────────────
const HOWTO = isTouch
  ? '스틱으로 이동·조준, 3버튼은 공 소유 여부에 따라 바뀝니다.<br>공격: <span class="keys">땅볼</span>(낮은 패스) · <span class="keys">로빙</span>(띄우는 패스) · <span class="keys">슛</span> &nbsp;|&nbsp; 수비: <span class="keys">몸싸움</span> · <span class="keys">발차기</span> · <span class="keys">태클</span>'
  : '<span class="keys">방향키(↑↓←→)</span> 이동·조준 (3버튼 조작)<br>공 소유 시: <span class="keys">A</span> 낮은 패스(깔아 차기) · <span class="keys">S</span> 띄우는 패스 · <span class="keys">D</span> 슛 (길게 눌러 세기, 꺾어 커브)<br>공 없을 때: <span class="keys">A</span> 몸싸움 · <span class="keys">S</span> 발로 차기 · <span class="keys">D</span> 태클';

function isMatchActive() {
  return state === 'play' || state === 'setpiece' || state === 'goal' || state === 'halftime';
}

function syncPauseUi() {
  const b = document.getElementById('btnPause');
  if (!b) return;
  b.hidden = !isMatchActive();
  b.textContent = paused ? '계속' : '일시정지';
  b.setAttribute('aria-pressed', String(paused));
  b.setAttribute('aria-label', paused ? '경기 계속하기' : '경기 일시정지');
}

function pauseMatch() {
  if (!isMatchActive() || paused) return;
  paused = true;
  clearInputState();
  const ov = document.getElementById('overlay');
  ov.querySelector('h1').textContent = solo ? '연습 일시정지' : '일시정지';
  document.getElementById('howto').innerHTML = solo
    ? '연습 중입니다. 계속하기를 누르거나 P 키로 복귀하세요.'
    : '경기가 일시정지되었습니다. 계속하기를 누르거나 P/Esc 키로 복귀하세요.';
  const resumeBtn = document.getElementById('btnResume');
  if (resumeBtn) resumeBtn.hidden = false;
  const lvlRow = document.getElementById('levelRow');
  if (lvlRow) { lvlRow.style.display = ''; lvlRow.hidden = true; }
  const btn1p = document.getElementById('btn1p');
  btn1p.hidden = solo;
  btn1p.textContent = '다시 시작';
  const home = document.getElementById('btnHome');
  home.hidden = false;
  home.textContent = solo ? '연습 끝내기' : '처음으로';
  const btnPrac = document.getElementById('btnPractice');
  if (btnPrac) btnPrac.hidden = true;
  document.getElementById('modeInfo').textContent = solo ? '' : matchSummaryText();
  document.getElementById('best').textContent = '';
  ov.classList.remove('hidden');
  syncPauseUi();
  if (!document.hidden && resumeBtn) resumeBtn.focus();
}

function resumeMatch() {
  if (!paused) return;
  paused = false;
  document.getElementById('overlay').classList.add('hidden');
  const resumeBtn = document.getElementById('btnResume');
  if (resumeBtn) resumeBtn.hidden = true;
  const lvlRow = document.getElementById('levelRow');
  if (lvlRow) { lvlRow.style.display = ''; lvlRow.hidden = false; }
  const btn1p = document.getElementById('btn1p');
  if (btn1p) btn1p.hidden = false;
  const btnPrac = document.getElementById('btnPractice');
  if (btnPrac) btnPrac.hidden = false;
  syncPauseUi();
  if (typeof resetFrameClock === 'function') resetFrameClock();
  try { canvas.focus({ preventScroll:true }); } catch {}
}

function togglePause() {
  if (paused) resumeMatch();
  else pauseMatch();
}

function showTitle() {
  state = 'title';
  paused = false;
  solo = false; soloPlayer = null;      // 연습 모드는 제목 화면으로 나오면 꺼진다
  clearInputState();
  const ov = document.getElementById('overlay');
  ov.querySelector('h1').textContent = '동네 축구 v1';
  document.getElementById('howto').innerHTML = HOWTO;
  const resumeBtn = document.getElementById('btnResume');
  if (resumeBtn) resumeBtn.hidden = true;
  const lvlRow = document.getElementById('levelRow');
  if (lvlRow) { lvlRow.style.display = ''; lvlRow.hidden = false; }
  const btn1p = document.getElementById('btn1p');
  btn1p.hidden = false; btn1p.textContent = 'AI와 대전';
  document.getElementById('btnHome').hidden = true;
  const btnPrac = document.getElementById('btnPractice');
  if (btnPrac) btnPrac.hidden = false;
  setConfigVisible(true);
  document.getElementById('modeInfo').textContent = '';
  ov.classList.remove('hidden');
  showBest();
  syncPauseUi();
}

for (const b of document.querySelectorAll('.lvl'))
  b.addEventListener('click', () => selectLevel(+b.dataset.lvl));
const resumeEl = document.getElementById('btnResume');
if (resumeEl) resumeEl.addEventListener('click', resumeMatch);
const pauseEl = document.getElementById('btnPause');
if (pauseEl) pauseEl.addEventListener('click', togglePause);
document.getElementById('btn1p').addEventListener('click', () => startMatch('1p', true));
document.getElementById('btnHome').addEventListener('click', showTitle);
// 화살표로 감싸 호출 시점에 찾는다 — startPractice 는 12-practice.js 에 있어
// 이 파일이 로드될 때는 아직 없다 (클래식 스크립트는 파일 단위 호이스팅).
document.getElementById('btnPractice').addEventListener('click', () => startPractice());
const muteEl = document.getElementById('btnMute');
if (muteEl) muteEl.addEventListener('click', () => {
  sfxMuted = !sfxMuted; syncMuteBtn(); saveGame();
});
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP' && isMatchActive()) {
    e.preventDefault(); togglePause();
  } else if (e.code === 'Escape' && !solo && isMatchActive()) {
    e.preventDefault(); togglePause();
  }
});

document.getElementById('howto').innerHTML = HOWTO;
saveData = loadSaveData();
const settings = saveData.settings;
sfxMuted = !!settings.muted;
syncMuteBtn();
competition = null;
shootout = null;
selectedTeams[0] = 0;
selectedTeams[1] = 0;
selectedFormation[0] = TEAM_DEFS[0].formation;
selectedFormation[1] = TEAM_DEFS[0].formation;
tacticOverride[0] = null;
const savedLvl = Number.isInteger(+settings.level) ? +settings.level : 1;
selectLevel(Math.min(2, Math.max(0, savedLvl)));
MATCH_SEC = 1200; clock = MATCH_SEC / 2; half = 1; syncClock();
syncPauseUi();

resize();
requestAnimationFrame(resize);        // 초기 flex/header 레이아웃이 확정된 뒤 한 번 보정
buildTeams();
resetPositions(0);
