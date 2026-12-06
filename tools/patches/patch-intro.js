#!/usr/bin/env node
// 일빵 런처: 기본 접속('/') 및 '일빵' 로고 클릭 시 메인 콘텐츠 영역에 intro.html(소개_04_인쇄.html)을
// 표시하고, 좌측 레일/하단 탭바의 게임 아이콘 클릭 시('#game') 기존 게임 런처 화면을 표시한다.
//
//   node tools/patches/patch-intro.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-intro.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');
const CSS_MARK = '/* ilb-intro-v3 */';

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
  return { start, end, json: html.slice(start, end) };
}

function jsonForScript(value) {
  return JSON.stringify(value).replace(/<\//g, '<\\u002F');
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

const OLD_STATE_GO =
  `  const [active, setActive] = React.useState(() => window.location.hash === '#mv' ? 'mv_page' : '게임');\n` +
  `  const [mvStamp, setMvStamp] = React.useState(() => Date.now());\n` +
  `  React.useEffect(() => {\n` +
  `    const syncHash = () => {\n` +
  `      if (window.location.hash === '#mv') {\n` +
  `        setMvStamp(Date.now());\n` +
  `        setActive('mv_page');\n` +
  `      } else {\n` +
  `        setActive('게임');\n` +
  `      }\n` +
  `    };\n` +
  `    window.addEventListener('hashchange', syncHash);\n` +
  `    window.addEventListener('popstate', syncHash);\n` +
  `    return () => {\n` +
  `      window.removeEventListener('hashchange', syncHash);\n` +
  `      window.removeEventListener('popstate', syncHash);\n` +
  `    };\n` +
  `  }, []);\n` +
  `  const clearMvHash = () => {\n` +
  `    try {\n` +
  `      if (window.location.hash === '#mv') {\n` +
  `        history.pushState(null, '', window.location.pathname + window.location.search);\n` +
  `      }\n` +
  `    } catch {}\n` +
  `  };\n` +
  `  const goHome = () => {\n` +
  `    setActive('게임');\n` +
  `    clearMvHash();\n` +
  `    if (scroller.current) {\n` +
  `      cancelAnimationFrame(raf.current);\n` +
  `      scroller.current.scrollTop = 0;\n` +
  `    }\n` +
  `  };\n` +
  `  const openMv = () => {\n` +
  `    setMvStamp(Date.now());\n` +
  `    setActive('mv_page');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#mv') history.pushState(null, '', '#mv');\n` +
  `    } catch {}\n` +
  `  };\n` +
  `  const go = n => {\n` +
  `    setActive(n);\n` +
  `    clearMvHash();`;

const NEW_STATE_GO =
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
  `  const openMv = () => {\n` +
  `    setMvStamp(Date.now());\n` +
  `    setActive('mv_page');\n` +
  `    try {\n` +
  `      if (window.location.hash !== '#mv') history.pushState(null, '', '#mv');\n` +
  `    } catch {}\n` +
  `  };\n` +
  `  const go = n => {\n` +
  `    setActive(n);\n` +
  `    try {\n` +
  `      if (n === '게임') {\n` +
  `        if (window.location.hash !== '#game') history.pushState(null, '', '#game');\n` +
  `      } else {\n` +
  `        clearHash();\n` +
  `      }\n` +
  `    } catch {}`;

const OLD_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : "ilb-root",`;

const NEW_ROOT =
  `    className: active === 'mv_page' ? "ilb-root is-mv" : active === 'intro' ? "ilb-root is-intro" : "ilb-root",`;

const OLD_MAIN_END =
  `  }, "\\uD50C\\uB808\\uC774"))))))), active === 'mv_page' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-mv-frame",\n` +
  `    src: "utubeinfo/?t=" + mvStamp,\n` +
  `    title: "뮤직비디오",\n` +
  `    allow: "autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write",\n` +
  `    allowFullScreen: true\n` +
  `  }) : null));`;

const NEW_MAIN_END =
  `  }, "\\uD50C\\uB808\\uC774"))))))), active === 'mv_page' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-mv-frame",\n` +
  `    src: "utubeinfo/?t=" + mvStamp,\n` +
  `    title: "뮤직비디오",\n` +
  `    allow: "autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write",\n` +
  `    allowFullScreen: true\n` +
  `  }) : active === 'intro' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-intro-frame",\n` +
  `    src: "intro.html",\n` +
  `    title: "일빵 소개"\n` +
  `  }) : null));`;

const INTRO_STYLE = `<style>${CSS_MARK}
.ilb-root.is-intro .ilb-scroll{display:none !important}
.ilb-root.is-intro .ilb-tabs{visibility:hidden !important;pointer-events:none !important}
.ilb-intro-frame{
  width:100%;
  height:100%;
  min-height:0;
  border:0;
  display:block;
  background:#F9F9F7;
}
@media (max-width:767px){
  .ilb-root.is-intro .ilb-topbar{padding:12px 16px !important;min-height:48px}
}
</style>`;

function main() {
  const check = process.argv.includes('--check');
  let html = fs.readFileSync(SRC, 'utf8');

  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  const dsId = Object.keys(manifest).find(k => manifest[k].mime === 'application/javascript');
  if (!dsId) throw new Error('application/javascript 번들을 찾지 못했습니다');

  const entry = manifest[dsId];
  const buf = Buffer.from(entry.data, 'base64');
  const dsFull = entry.compressed ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');

  const lStart = dsFull.indexOf('// ui_kits/homepage/Launcher.jsx');
  const lEnd = dsFull.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (lStart < 0 || lEnd < lStart) throw new Error('Launcher.jsx 구간을 찾지 못했습니다');
  const launcher = dsFull.slice(lStart, lEnd);

  const tplBlockInitial = extractBlock(html, 'template');
  const tplInitial = JSON.parse(tplBlockInitial.json);

  const alreadyJs =
    launcher.includes('ilb-intro-frame') &&
    launcher.includes("return 'intro'") &&
    launcher.includes("if (window.location.hash === '#game') return '게임'");
  const alreadyTplCss = tplInitial.includes(CSS_MARK);

  if (alreadyJs && alreadyTplCss) {
    console.log('이미 소개 홈(intro.html) + 게임 아이콘 전환(#game) 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('소개 홈(intro.html) 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  if (!alreadyJs) {
    let updatedLauncher = launcher;
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx state/go (intro)', OLD_STATE_GO, NEW_STATE_GO);
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx root className (intro)', OLD_ROOT, NEW_ROOT);
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx intro iframe', OLD_MAIN_END, NEW_MAIN_END);

    const updatedDs = dsFull.slice(0, lStart) + updatedLauncher + dsFull.slice(lEnd);
    entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
    entry.compressed = true;

    const encodedManifest = jsonForScript(manifest);
    html = html.slice(0, manBlock.start) + encodedManifest + html.slice(manBlock.end);
  }

  if (!alreadyTplCss) {
    const tplBlock = extractBlock(html, 'template');
    let tpl = JSON.parse(tplBlock.json);
    const prevCssRe = /<style>\/\* ilb-intro(?:-v\d+)? \*\/[\s\S]*?<\/style>/;
    if (prevCssRe.test(tpl)) {
      tpl = tpl.replace(prevCssRe, INTRO_STYLE);
    } else {
      tpl = sub(tpl, 'template ilb-intro css', '</head>', INTRO_STYLE + '</head>');
    }
    const encodedTpl = jsonForScript(tpl);
    html = html.slice(0, tplBlock.start) + encodedTpl + html.slice(tplBlock.end);
  }

  // 되읽기 검증: manifest & template JSON 파싱, JS 구문 검사 및 Draft1~5.jsx 미변경 확인
  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  const checkDs = zlib.gunzipSync(Buffer.from(checkMan[dsId].data, 'base64')).toString('utf8');
  new Function(checkDs);
  const checkLStart = checkDs.indexOf('// ui_kits/homepage/Launcher.jsx');
  const checkLEnd = checkDs.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (checkDs.slice(0, checkLStart) !== dsFull.slice(0, lStart) || checkDs.slice(checkLEnd) !== dsFull.slice(lEnd)) {
    throw new Error('되읽기 검증 실패: Launcher.jsx 외 구간이 변경되었습니다');
  }
  if (checkDs.split('ilb-intro-frame').length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: ilb-intro-frame 매칭 수가 1이 아닙니다');
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || !checkTpl.includes(CSS_MARK)) {
    throw new Error('되읽기 검증 실패: template CSS 파싱 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 기본 홈 intro.html + 게임 아이콘 클릭 시 게임 런처(#game)');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
