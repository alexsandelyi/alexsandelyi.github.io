#!/usr/bin/env node
// 일빵 런처:
// 1. 좌측 레일(모바일 하단 바) 맨 아래(유튜브 아래)에 책 아이콘(book-open, #intro)을 추가해 클릭 시 intro.html 을 표시한다.
// 2. 첫 접속('/') 및 로고 클릭 시 메인 영역에 반응형 파란 홈(home.html)을 표시한다.
// patch-intro.js / patch-brand-logo.js 이후에 실행한다.
//
//   node tools/patches/patch-home-book.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-home-book.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const CSS_MARK = '/* ilb-home-book */';

const OLD_STATE_GO =
  `  const resolveHash = () => {\n` +
  `    if (window.location.hash === '#mv') return 'mv_page';\n` +
  `    if (window.location.hash === '#game') return '게임';\n` +
  `    return 'intro';\n` +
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
  `    setActive('intro');\n` +
  `    clearHash();\n` +
  `  };\n` +
  `  const openMv = () => {`;

const NEW_STATE_GO =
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
  `  };\n` +
  `  const openMv = () => {`;

const OLD_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : active === 'intro' ? "ilb-root is-intro" : "ilb-root",`;

const NEW_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : active === 'intro' ? "ilb-root is-intro" : active === 'home' ? "ilb-root is-home" : "ilb-root",`;

const OLD_NAVLIST =
  `  }, [['gamepad-2', '게임'], ['youtube', 'mv_page']].map(([n, sec]) => /*#__PURE__*/React.createElement("button", {\n` +
  `    key: n,\n` +
  `    title: sec === 'mv_page' ? '뮤직비디오' : (sec || undefined),\n` +
  `    'aria-label': sec === 'mv_page' ? '뮤직비디오' : (sec || undefined),\n` +
  `    onClick: () => sec === 'mv_page' ? openMv() : (sec && go(sec)),`;

const OLD_NAVLIST_PREV =
  `  }, [['gamepad-2', '게임'], ['book-open', 'intro'], ['youtube', 'mv_page']].map(([n, sec]) => /*#__PURE__*/React.createElement("button", {\n` +
  `    key: n,\n` +
  `    title: sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    onClick: () => sec === 'mv_page' ? openMv() : sec === 'intro' ? openIntro() : (sec && go(sec)),`;

const NEW_NAVLIST =
  `  }, [['gamepad-2', '게임'], ['youtube', 'mv_page'], ['book-open', 'intro']].map(([n, sec]) => /*#__PURE__*/React.createElement("button", {\n` +
  `    key: n,\n` +
  `    title: sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'mv_page' ? '뮤직비디오' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    onClick: () => sec === 'mv_page' ? openMv() : sec === 'intro' ? openIntro() : (sec && go(sec)),`;

const OLD_MAIN_END_INTRO =
  `  }) : active === 'intro' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-intro-frame",\n` +
  `    src: "intro.html",\n` +
  `    title: "일빵 소개"\n` +
  `  }) : null));`;

const OLD_MAIN_END_STAGE =
  `  }) : active === 'intro' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-intro-frame",\n` +
  `    src: "intro.html",\n` +
  `    title: "일빵 소개"\n` +
  `  }) : active === 'home' ? /*#__PURE__*/React.createElement("div", {\n` +
  `    className: "ilb-home-stage",\n` +
  `    role: "region",\n` +
  `    "aria-label": "일빵 홈"\n` +
  `  }) : null));`;

const NEW_MAIN_END =
  `  }) : active === 'intro' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-intro-frame",\n` +
  `    src: "intro.html",\n` +
  `    title: "일빵 소개"\n` +
  `  }) : active === 'home' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-home-frame",\n` +
  `    src: "home.html",\n` +
  `    title: "일빵 홈"\n` +
  `  }) : null));`;

const HOME_BOOK_STYLE = `<style>${CSS_MARK}
.ilb-root.is-home .ilb-scroll{display:none !important}
.ilb-root.is-home .ilb-tabs{visibility:hidden !important;pointer-events:none !important}
.ilb-home-frame{
  width:100%;
  height:100%;
  min-height:0;
  border:0;
  display:block;
  background:#1342a6;
}
@media (max-width:767px){
  .ilb-root.is-home .ilb-topbar{padding:12px 16px !important;min-height:48px}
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

  if (!fs.existsSync(path.join(ROOT, 'intro.html'))) {
    throw new Error('필수 파일이 없습니다: intro.html');
  }
  if (!fs.existsSync(path.join(ROOT, 'home.html'))) {
    throw new Error('필수 파일이 없습니다: home.html');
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

  const hasState = launcher.includes("if (window.location.hash === '#intro') return 'intro'") && launcher.includes("return 'home'");
  const hasNav = launcher.includes("['book-open', 'intro']") && launcher.includes('openIntro');
  const hasRoot = launcher.includes('ilb-root is-home');
  const hasHomeFrame = launcher.includes('ilb-home-frame') && launcher.includes('src: "home.html"');
  const hasCss = tplInit.includes('/* ilb-home-book */') && tplInit.includes('ilb-home-frame');

  if (hasState && hasNav && hasRoot && hasHomeFrame && hasCss) {
    console.log('이미 반응형 파란 홈(home.html) + 책 아이콘(intro.html) 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('반응형 파란 홈(home.html) + 책 아이콘(intro.html) 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  let updatedLauncher = launcher;
  if (!hasState) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx home/intro state', OLD_STATE_GO, NEW_STATE_GO);
  }
  if (!hasRoot) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx is-home root class', OLD_ROOT, NEW_ROOT);
  }
  if (!hasNav) {
    if (updatedLauncher.includes(OLD_NAVLIST_PREV)) {
      updatedLauncher = sub(updatedLauncher, 'Launcher.jsx reorder nav icons', OLD_NAVLIST_PREV, NEW_NAVLIST);
    } else {
      updatedLauncher = sub(updatedLauncher, 'Launcher.jsx book-open nav icon', OLD_NAVLIST, NEW_NAVLIST);
    }
  }
  if (!hasHomeFrame) {
    if (updatedLauncher.includes(OLD_MAIN_END_STAGE)) {
      updatedLauncher = sub(updatedLauncher, 'Launcher.jsx ilb-home-stage -> ilb-home-frame', OLD_MAIN_END_STAGE, NEW_MAIN_END);
    } else {
      updatedLauncher = sub(updatedLauncher, 'Launcher.jsx ilb-home-frame', OLD_MAIN_END_INTRO, NEW_MAIN_END);
    }
  }

  if (!hasState || !hasNav || !hasRoot || !hasHomeFrame) {
    const updatedDs = prefix + updatedLauncher + suffix;
    bundle.entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
    bundle.entry.compressed = true;
    html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);
  }

  if (!hasCss) {
    const tplBlock = extractBlock(html, 'template');
    let tpl = JSON.parse(tplBlock.json);
    const prevCssRe = /<style>\/\* ilb-home-book \*\/[\s\S]*?<\/style>/;
    if (prevCssRe.test(tpl)) {
      tpl = tpl.replace(prevCssRe, HOME_BOOK_STYLE);
    } else {
      tpl = sub(tpl, 'template ilb-home-book css', '</head>', HOME_BOOK_STYLE + '</head>');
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
  if (cLauncher.split('ilb-home-frame').length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: ilb-home-frame 매칭 수가 1이 아닙니다');
  }
  if (cLauncher.split("['youtube', 'mv_page'], ['book-open', 'intro']").length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: 게임 → 유튜브 → 책 아이콘 순서 매칭 수가 1이 아닙니다');
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || !checkTpl.includes(HOME_BOOK_STYLE)) {
    throw new Error('되읽기 검증 실패: template CSS 파싱 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 게임 → 유튜브 → 책 아이콘(intro.html, #intro) + 첫 화면/로고 클릭 시 반응형 파란 홈(home.html)');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
