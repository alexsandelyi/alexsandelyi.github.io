#!/usr/bin/env node
// 일빵 런처:
// 좌측 레일(모바일 하단 탭바)에 '댕댕이와 함께' 아이콘(paw-print, #petsdog)을 추가하고
// 클릭 시 apps/petsdog/ (Android APK 홍보 및 다운로드 페이지)을 표시한다.
// patch-ai-media.js 이후에 실행한다.
//
//   node tools/patches/patch-petsdog.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-petsdog.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const CSS_MARK = '/* ilb-petsdog */';

const OLD_HASH_RESOLVE =
  `  const resolveHash = () => {\n` +
  `    if (window.location.hash === '#mv') return 'mv_page';\n` +
  `    if (window.location.hash === '#game') return '게임';\n` +
  `    if (window.location.hash === '#room') return 'room';\n` +
  `    if (window.location.hash === '#aimedia') return 'aimedia';\n` +
  `    if (window.location.hash === '#intro') return 'intro';\n` +
  `    return 'home';\n` +
  `  };`;

const NEW_HASH_RESOLVE =
  `  const resolveHash = () => {\n` +
  `    if (window.location.hash === '#mv') return 'mv_page';\n` +
  `    if (window.location.hash === '#game') return '게임';\n` +
  `    if (window.location.hash === '#room') return 'room';\n` +
  `    if (window.location.hash === '#petsdog') return 'petsdog';\n` +
  `    if (window.location.hash === '#aimedia') return 'aimedia';\n` +
  `    if (window.location.hash === '#intro') return 'intro';\n` +
  `    return 'home';\n` +
  `  };`;

const OLD_OPEN_ROOM =
  `  const openRoom = () => {\n` +
  `    setActive('room');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#room') history.pushState(null, '', '#room');\n` +
  `    } catch {}\n` +
  `  };`;

const NEW_OPEN_ROOM =
  `  const openRoom = () => {\n` +
  `    setActive('room');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#room') history.pushState(null, '', '#room');\n` +
  `    } catch {}\n` +
  `  };\n` +
  `  const openPetsDog = () => {\n` +
  `    setActive('petsdog');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#petsdog') history.pushState(null, '', '#petsdog');\n` +
  `    } catch {}\n` +
  `  };`;

const OLD_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : active === 'room' ? "ilb-root is-room" : active === 'aimedia' ? "ilb-root is-aimedia" : active === 'intro' ? "ilb-root is-intro" : active === 'home' ? "ilb-root is-home" : "ilb-root",`;

const NEW_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : active === 'room' ? "ilb-root is-room" : active === 'petsdog' ? "ilb-root is-petsdog" : active === 'aimedia' ? "ilb-root is-aimedia" : active === 'intro' ? "ilb-root is-intro" : active === 'home' ? "ilb-root is-home" : "ilb-root",`;

const OLD_NAVLIST =
  `  }, [['gamepad-2', '게임'], ['circle-user-round', 'room'], ['youtube', 'mv_page'], ['sparkles', 'aimedia'], ['book-open', 'intro']].map(([n, sec]) => /*#__PURE__*/React.createElement("button", {\n` +
  `    key: n,\n` +
  `    title: sec === 'room' ? '둥근방' : sec === 'mv_page' ? '뮤직비디오' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'room' ? '둥근방' : sec === 'mv_page' ? '뮤직비디오' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    onClick: () => sec === 'room' ? openRoom() : sec === 'mv_page' ? openMv() : sec === 'aimedia' ? openAiMedia() : sec === 'intro' ? openIntro() : (sec && go(sec)),`;

const NEW_NAVLIST =
  `  }, [['gamepad-2', '게임'], ['circle-user-round', 'room'], ['paw-print', 'petsdog'], ['youtube', 'mv_page'], ['sparkles', 'aimedia'], ['book-open', 'intro']].map(([n, sec]) => /*#__PURE__*/React.createElement("button", {\n` +
  `    key: n,\n` +
  `    title: sec === 'room' ? '둥근방' : sec === 'petsdog' ? '댕댕이와 함께' : sec === 'mv_page' ? '뮤직비디오' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'room' ? '둥근방' : sec === 'petsdog' ? '댕댕이와 함께' : sec === 'mv_page' ? '뮤직비디오' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    onClick: () => sec === 'room' ? openRoom() : sec === 'petsdog' ? openPetsDog() : sec === 'mv_page' ? openMv() : sec === 'aimedia' ? openAiMedia() : sec === 'intro' ? openIntro() : (sec && go(sec)),`;

const OLD_MAIN_END =
  `  }) : active === 'aimedia' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-aimedia-frame",\n` +
  `    src: "aimedia.html",\n` +
  `    title: "AI미디어"\n` +
  `  }) : active === 'home' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-home-frame",\n` +
  `    src: "home.html",\n` +
  `    title: "일빵 홈"\n` +
  `  }) : null));`;

const NEW_MAIN_END =
  `  }) : active === 'aimedia' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-aimedia-frame",\n` +
  `    src: "aimedia.html",\n` +
  `    title: "AI미디어"\n` +
  `  }) : active === 'petsdog' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-petsdog-frame",\n` +
  `    src: "apps/petsdog/",\n` +
  `    title: "댕댕이와 함께"\n` +
  `  }) : active === 'home' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-home-frame",\n` +
  `    src: "home.html",\n` +
  `    title: "일빵 홈"\n` +
  `  }) : null));`;

const PETSDOG_STYLE = `<style>${CSS_MARK}
.ilb-root.is-petsdog .ilb-scroll{display:none !important}
.ilb-petsdog-frame{
  width:100%;
  height:100%;
  min-height:0;
  border:0;
  display:block;
  background:#F9F9F7;
}
@media (min-width:768px){
  .ilb-root.is-petsdog .ilb-main{grid-template-rows:1fr !important}
  .ilb-root.is-petsdog .ilb-topbar{display:none !important}
}
@media (max-width:767px){
  .ilb-root.is-petsdog .ilb-main{grid-template-rows:auto 1fr !important}
  .ilb-root.is-petsdog .ilb-topbar{padding:12px 16px !important;min-height:48px}
  .ilb-root.is-petsdog .ilb-tabs{display:none !important}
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

  if (!fs.existsSync(path.join(ROOT, 'apps', 'petsdog', 'index.html'))) {
    throw new Error('필수 파일이 없습니다: apps/petsdog/index.html');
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

  const hasHash = launcher.includes("if (window.location.hash === '#petsdog') return 'petsdog'");
  const hasOpen = launcher.includes('const openPetsDog =');
  const hasNav = launcher.includes("['gamepad-2', '게임'], ['circle-user-round', 'room'], ['paw-print', 'petsdog'], ['youtube', 'mv_page'], ['sparkles', 'aimedia'], ['book-open', 'intro']");
  const hasRoot = launcher.includes('ilb-root is-petsdog');
  const hasFrame = launcher.includes('ilb-petsdog-frame') && launcher.includes('src: "apps/petsdog/"');
  const hasCss = tplInit.includes(PETSDOG_STYLE);

  if (hasHash && hasOpen && hasNav && hasRoot && hasFrame && hasCss) {
    console.log('이미 댕댕이와 함께(apps/petsdog/, #petsdog) 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('댕댕이와 함께(apps/petsdog/, #petsdog) 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  let updatedLauncher = launcher;
  if (!hasHash) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx petsdog hash state', OLD_HASH_RESOLVE, NEW_HASH_RESOLVE);
  }
  if (!hasOpen) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx openPetsDog handler', OLD_OPEN_ROOM, NEW_OPEN_ROOM);
  }
  if (!hasRoot) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx is-petsdog root class', OLD_ROOT, NEW_ROOT);
  }
  if (!hasNav) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx petsdog nav icon', OLD_NAVLIST, NEW_NAVLIST);
  }
  if (!hasFrame) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx ilb-petsdog-frame', OLD_MAIN_END, NEW_MAIN_END);
  }

  if (!hasHash || !hasOpen || !hasNav || !hasRoot || !hasFrame) {
    const updatedDs = prefix + updatedLauncher + suffix;
    bundle.entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
    bundle.entry.compressed = true;
    html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);
  }

  if (!hasCss) {
    const tplBlock = extractBlock(html, 'template');
    let tpl = JSON.parse(tplBlock.json);
    const prevCssRe = /<style>\/\* ilb-petsdog \*\/[\s\S]*?<\/style>/;
    if (prevCssRe.test(tpl)) {
      tpl = tpl.replace(prevCssRe, PETSDOG_STYLE);
    } else {
      tpl = sub(tpl, 'template ilb-petsdog css', '</head>', PETSDOG_STYLE + '</head>');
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
  if (cLauncher.split('ilb-petsdog-frame').length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: ilb-petsdog-frame 매칭 수가 1이 아닙니다');
  }
  if (cLauncher.split("['gamepad-2', '게임'], ['circle-user-round', 'room'], ['paw-print', 'petsdog'], ['youtube', 'mv_page'], ['sparkles', 'aimedia'], ['book-open', 'intro']").length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: 게임 → 둥근방 → 댕댕이와 함께 → 유튜브 → AI미디어 → 책 아이콘 순서 매칭 수가 1이 아닙니다');
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || !checkTpl.includes(PETSDOG_STYLE)) {
    throw new Error('되읽기 검증 실패: template CSS 파싱 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 게임 → 둥근방 → 댕댕이와 함께(apps/petsdog/, #petsdog) → 유튜브 → AI미디어 → 책 아이콘');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
