#!/usr/bin/env node
// 일빵 런처:
// 좌측 레일(모바일 하단 탭바)의 게임 아이콘 바로 아래에 둥근방 아이콘(circle-user-round, #room)을 추가하고
// 클릭 시 room/ 3D 파란 돌방 페이지를 표시한다.
// patch-home-book.js 이후에 실행한다.
//
//   node tools/patches/patch-round-room.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-round-room.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const CSS_MARK = '/* ilb-round-room */';

const OLD_STATE_GO =
  `  const resolveHash = () => {\n` +
  `    if (window.location.hash === '#mv') return 'mv_page';\n` +
  `    if (window.location.hash === '#game') return '게임';\n` +
  `    if (window.location.hash === '#intro') return 'intro';\n` +
  `    return 'home';\n` +
  `  };\n` +
  `  const [active, setActive] = React.useState(resolveHash);\n` +
  `  const [mvStamp, setMvStamp] = React.useState(() => Date.now());\n` +
  `  React.useEffect(() => {\n` +
  `    const syncHash = () => {\n` +
  `      const next = resolveHash();\n` +
  `      if (next === 'mv_page') setMvStamp(Date.now());\n` +
  `      setActive(next);\n` +
  `    };\n` +
  `    window.addEventListener('hashchange', syncHash);\n` +
  `    window.addEventListener('popstate', syncHash);\n` +
  `    return () => {\n` +
  `      window.removeEventListener('hashchange', syncHash);\n` +
  `      window.removeEventListener('popstate', syncHash);\n` +
  `    };\n` +
  `  }, []);\n` +
  `  const clearHash = () => {\n` +
  `    try {\n` +
  `      if (window.location.hash) {\n` +
  `        history.pushState(null, '', window.location.pathname + window.location.search);\n` +
  `      }\n` +
  `    } catch {}\n` +
  `  };\n` +
  `  const goHome = () => {\n` +
  `    setActive('home');\n` +
  `    clearHash();\n` +
  `  };\n` +
  `  const openIntro = () => {\n` +
  `    setActive('intro');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#intro') history.pushState(null, '', '#intro');\n` +
  `    } catch {}\n` +
  `  };`;

const NEW_STATE_GO =
  `  const resolveHash = () => {\n` +
  `    if (window.location.hash === '#mv') return 'mv_page';\n` +
  `    if (window.location.hash === '#game') return '게임';\n` +
  `    if (window.location.hash === '#room') return 'room';\n` +
  `    if (window.location.hash === '#intro') return 'intro';\n` +
  `    return 'home';\n` +
  `  };\n` +
  `  const [active, setActive] = React.useState(resolveHash);\n` +
  `  const [mvStamp, setMvStamp] = React.useState(() => Date.now());\n` +
  `  React.useEffect(() => {\n` +
  `    const syncHash = () => {\n` +
  `      const next = resolveHash();\n` +
  `      if (next === 'mv_page') setMvStamp(Date.now());\n` +
  `      setActive(next);\n` +
  `    };\n` +
  `    window.addEventListener('hashchange', syncHash);\n` +
  `    window.addEventListener('popstate', syncHash);\n` +
  `    return () => {\n` +
  `      window.removeEventListener('hashchange', syncHash);\n` +
  `      window.removeEventListener('popstate', syncHash);\n` +
  `    };\n` +
  `  }, []);\n` +
  `  const clearHash = () => {\n` +
  `    try {\n` +
  `      if (window.location.hash) {\n` +
  `        history.pushState(null, '', window.location.pathname + window.location.search);\n` +
  `      }\n` +
  `    } catch {}\n` +
  `  };\n` +
  `  const goHome = () => {\n` +
  `    setActive('home');\n` +
  `    clearHash();\n` +
  `  };\n` +
  `  const openRoom = () => {\n` +
  `    setActive('room');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#room') history.pushState(null, '', '#room');\n` +
  `    } catch {}\n` +
  `  };\n` +
  `  const openIntro = () => {\n` +
  `    setActive('intro');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#intro') history.pushState(null, '', '#intro');\n` +
  `    } catch {}\n` +
  `  };`;

const OLD_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : active === 'intro' ? "ilb-root is-intro" : active === 'home' ? "ilb-root is-home" : "ilb-root",`;

const NEW_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : active === 'room' ? "ilb-root is-room" : active === 'intro' ? "ilb-root is-intro" : active === 'home' ? "ilb-root is-home" : "ilb-root",`;

const OLD_NAVLIST =
  `  }, [['gamepad-2', '게임'], ['youtube', 'mv_page'], ['book-open', 'intro']].map(([n, sec]) => /*#__PURE__*/React.createElement("button", {\n` +
  `    key: n,\n` +
  `    title: sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    onClick: () => sec === 'mv_page' ? openMv() : sec === 'intro' ? openIntro() : (sec && go(sec)),`;

const NEW_NAVLIST =
  `  }, [['gamepad-2', '게임'], ['circle-user-round', 'room'], ['youtube', 'mv_page'], ['book-open', 'intro']].map(([n, sec]) => /*#__PURE__*/React.createElement("button", {\n` +
  `    key: n,\n` +
  `    title: sec === 'room' ? '둥근방' : sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'room' ? '둥근방' : sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    onClick: () => sec === 'room' ? openRoom() : sec === 'mv_page' ? openMv() : sec === 'intro' ? openIntro() : (sec && go(sec)),`;

const OLD_MAIN_END =
  `  }) : active === 'home' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-home-frame",\n` +
  `    src: "home.html",\n` +
  `    title: "일빵 홈"\n` +
  `  }) : null));`;

const NEW_MAIN_END =
  `  }) : active === 'room' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-room-frame",\n` +
  `    src: "room/",\n` +
  `    title: "둥근방"\n` +
  `  }) : active === 'home' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-home-frame",\n` +
  `    src: "home.html",\n` +
  `    title: "일빵 홈"\n` +
  `  }) : null));`;

const ROUND_ROOM_STYLE = `<style>${CSS_MARK}
.ilb-root.is-room .ilb-scroll{display:none !important}
.ilb-room-frame{
  width:100%;
  height:100%;
  min-height:0;
  border:0;
  display:block;
  background:#0c1d3d;
}
@media (min-width:768px){
  .ilb-root.is-room .ilb-main{grid-template-rows:1fr !important}
  .ilb-root.is-room .ilb-topbar{display:none !important}
}
@media (max-width:767px){
  .ilb-root.is-room .ilb-main{grid-template-rows:auto 1fr !important}
  .ilb-root.is-room .ilb-topbar{padding:12px 16px !important;min-height:48px}
  .ilb-root.is-room .ilb-tabs{display:none !important}
}
</style>`;

function sub(src, label, from, to) {
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error(`[${label}] 매칭 ${n}건 (1건이어야 함)`);
  return src.split(from).join(to);
}

function extractBlock(html, type) {
  const open = html.indexOf(`<script type="__bundler/${type}">`);
  if (open < 0) throw new Error(`${type} 블록을 찾지 못했습니다`);
  const start = html.indexOf('>', open) + 1;
  const end = html.indexOf('</script>', start);
  if (end < 0) throw new Error(`${type} 블록의 끝을 찾지 못했습니다`);
  return { start, end, json: html.slice(start, end) };
}

function jsonForScript(value) {
  return JSON.stringify(value).replace(/<\//g, '<\\u002F');
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function findBundle(manifest) {
  for (const [id, entry] of Object.entries(manifest)) {
    if (entry.mime !== 'application/javascript') continue;
    const raw = Buffer.from(entry.data, 'base64');
    const source = (entry.compressed ? zlib.gunzipSync(raw) : raw).toString('utf8');
    if (source.includes('// ui_kits/homepage/Launcher.jsx')) {
      return { id, entry, source };
    }
  }
  throw new Error('Launcher.jsx 번들을 찾지 못했습니다');
}

function main() {
  const check = process.argv.includes('--check');

  if (!fs.existsSync(path.join(ROOT, 'room', 'index.html'))) {
    throw new Error('필수 파일이 없습니다: room/index.html');
  }

  let html = fs.readFileSync(SRC, 'utf8');
  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  const bundle = findBundle(manifest);

  const lStart = bundle.source.indexOf('// ui_kits/homepage/Launcher.jsx');
  const lEnd = bundle.source.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (lStart < 0 || lEnd < lStart) throw new Error('Launcher.jsx 구간을 찾지 못했습니다');
  const prefix = bundle.source.slice(0, lStart);
  const launcher = bundle.source.slice(lStart, lEnd);
  const suffix = bundle.source.slice(lEnd);

  const tplBlockInit = extractBlock(html, 'template');
  const tplInit = JSON.parse(tplBlockInit.json);

  const hasState = launcher.includes("if (window.location.hash === '#room') return 'room'") && launcher.includes('const openRoom =');
  const hasNav = launcher.includes("['gamepad-2', '게임'], ['circle-user-round', 'room'], ['youtube', 'mv_page'], ['book-open', 'intro']");
  const hasRoot = launcher.includes('ilb-root is-room');
  const hasRoomFrame = launcher.includes('ilb-room-frame') && launcher.includes('src: "room/"');
  const hasCss = tplInit.includes(ROUND_ROOM_STYLE);

  if (hasState && hasNav && hasRoot && hasRoomFrame && hasCss) {
    console.log('이미 둥근방 아이콘(room/, #room) 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('둥근방 아이콘(room/, #room) 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  let updatedLauncher = launcher;
  if (!hasState) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx room hash state', OLD_STATE_GO, NEW_STATE_GO);
  }
  if (!hasRoot) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx is-room root class', OLD_ROOT, NEW_ROOT);
  }
  if (!hasNav) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx round room nav icon', OLD_NAVLIST, NEW_NAVLIST);
  }
  if (!hasRoomFrame) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx ilb-room-frame', OLD_MAIN_END, NEW_MAIN_END);
  }

  if (!hasState || !hasNav || !hasRoot || !hasRoomFrame) {
    const updatedDs = prefix + updatedLauncher + suffix;
    bundle.entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
    bundle.entry.compressed = true;
    html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);
  }

  if (!hasCss) {
    const tplBlock = extractBlock(html, 'template');
    let tpl = JSON.parse(tplBlock.json);
    const prevCssRe = /<style>\/\* ilb-round-room \*\/[\s\S]*?<\/style>/;
    if (prevCssRe.test(tpl)) {
      tpl = tpl.replace(prevCssRe, ROUND_ROOM_STYLE);
    } else {
      tpl = sub(tpl, 'template ilb-round-room css', '</head>', ROUND_ROOM_STYLE + '</head>');
    }
    html = html.slice(0, tplBlock.start) + jsonForScript(tpl) + html.slice(tplBlock.end);
  }

  // 되읽기 검증: JSON 파싱, JS 구문, Launcher.jsx 외 미변경, 매칭 수 검증
  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  const checkDs = zlib.gunzipSync(Buffer.from(checkMan[bundle.id].data, 'base64')).toString('utf8');
  new Function(checkDs);
  const cLStart = checkDs.indexOf('// ui_kits/homepage/Launcher.jsx');
  const cLEnd = checkDs.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (checkDs.slice(0, cLStart) !== prefix || checkDs.slice(cLEnd) !== suffix) {
    throw new Error('되읽기 검증 실패: Launcher.jsx 외 구간(Draft1~5 등)이 변경되었습니다');
  }
  const cLauncher = checkDs.slice(cLStart, cLEnd);
  if (cLauncher.split('ilb-room-frame').length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: ilb-room-frame 매칭 수가 1이 아닙니다');
  }
  if (cLauncher.split("['gamepad-2', '게임'], ['circle-user-round', 'room'], ['youtube', 'mv_page'], ['book-open', 'intro']").length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: 게임 → 둥근방 → 유튜브 → 책 아이콘 순서 매칭 수가 1이 아닙니다');
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || !checkTpl.includes(ROUND_ROOM_STYLE)) {
    throw new Error('되읽기 검증 실패: template CSS 파싱 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 게임 → 둥근방(room/, #room) → 유튜브 → 책 아이콘');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
