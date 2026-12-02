#!/usr/bin/env node
// 일빵 런처: 왼쪽 위 '일빵' 텍스트 로고(.ilb-logo, .ilb-logo-m)를
// 브랜드 이미지(assets/brand/logo.webp)로 교체한다.
// patch-musicvideo.js / patch-intro.js 이후에 실행한다.
//
//   node tools/patches/patch-brand-logo.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-brand-logo.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const LOGO_ASSET = 'assets/brand/logo.webp';
const LOGO_WIDTH = 256;
const LOGO_HEIGHT = 241;
const CSS_MARK = '/* ilb-brand-logo */';

const OLD_DESKTOP_LOGO =
  `  }, /*#__PURE__*/React.createElement("button", {\n` +
  `    type: "button",\n` +
  `    className: "ilb-logo",\n` +
  `    onClick: goHome,\n` +
  `    title: "일빵 홈으로",\n` +
  `    "aria-label": "일빵 홈으로",\n` +
  `    style: {\n` +
  `      font: 'var(--fw-regular) var(--fs-500)/1 var(--font-display)',\n` +
  `      color: 'var(--accent)',\n` +
  `      background: 'none',\n` +
  `      border: 'none',\n` +
  `      padding: 0,\n` +
  `      cursor: 'pointer'\n` +
  `    }\n` +
  `  }, "\\uC77C\\uBE75"),`;

const NEW_DESKTOP_LOGO =
  `  }, /*#__PURE__*/React.createElement("button", {\n` +
  `    type: "button",\n` +
  `    className: "ilb-logo",\n` +
  `    onClick: goHome,\n` +
  `    title: "일빵 홈으로",\n` +
  `    "aria-label": "일빵 홈으로",\n` +
  `    style: {\n` +
  `      font: 'var(--fw-regular) var(--fs-500)/1 var(--font-display)',\n` +
  `      color: 'var(--accent)',\n` +
  `      background: 'none',\n` +
  `      border: 'none',\n` +
  `      padding: 0,\n` +
  `      cursor: 'pointer'\n` +
  `    }\n` +
  `  }, /*#__PURE__*/React.createElement("img", {\n` +
  `    className: "ilb-logo-img",\n` +
  `    src: "${LOGO_ASSET}",\n` +
  `    alt: "\\uC77C\\uBE75",\n` +
  `    width: ${LOGO_WIDTH},\n` +
  `    height: ${LOGO_HEIGHT},\n` +
  `    decoding: "async",\n` +
  `    draggable: false\n` +
  `  })),`;

const OLD_MOBILE_LOGO =
  `  }, /*#__PURE__*/React.createElement("button", {\n` +
  `    type: "button",\n` +
  `    className: "ilb-logo-m",\n` +
  `    onClick: goHome,\n` +
  `    title: "일빵 홈으로",\n` +
  `    "aria-label": "일빵 홈으로",\n` +
  `    style: {\n` +
  `      font: 'var(--fw-regular) var(--fs-500)/1 var(--font-display)',\n` +
  `      color: 'var(--accent)',\n` +
  `      marginRight: 'var(--sp-6)',\n` +
  `      flex: '0 0 auto',\n` +
  `      display: 'none',\n` +
  `      background: 'none',\n` +
  `      border: 'none',\n` +
  `      padding: 0,\n` +
  `      cursor: 'pointer'\n` +
  `    }\n` +
  `  }, "\\uC77C\\uBE75"),`;

const NEW_MOBILE_LOGO =
  `  }, /*#__PURE__*/React.createElement("button", {\n` +
  `    type: "button",\n` +
  `    className: "ilb-logo-m",\n` +
  `    onClick: goHome,\n` +
  `    title: "일빵 홈으로",\n` +
  `    "aria-label": "일빵 홈으로",\n` +
  `    style: {\n` +
  `      font: 'var(--fw-regular) var(--fs-500)/1 var(--font-display)',\n` +
  `      color: 'var(--accent)',\n` +
  `      marginRight: 'var(--sp-6)',\n` +
  `      flex: '0 0 auto',\n` +
  `      display: 'none',\n` +
  `      background: 'none',\n` +
  `      border: 'none',\n` +
  `      padding: 0,\n` +
  `      cursor: 'pointer'\n` +
  `    }\n` +
  `  }, /*#__PURE__*/React.createElement("img", {\n` +
  `    className: "ilb-logo-img",\n` +
  `    src: "${LOGO_ASSET}",\n` +
  `    alt: "\\uC77C\\uBE75",\n` +
  `    width: ${LOGO_WIDTH},\n` +
  `    height: ${LOGO_HEIGHT},\n` +
  `    decoding: "async",\n` +
  `    draggable: false\n` +
  `  })),`;

const BRAND_LOGO_STYLE = `<style>${CSS_MARK}
.ilb-logo,.ilb-logo-m{
  line-height:0;
}
.ilb-logo .ilb-logo-img{
  display:block;
  width:60px;
  height:auto;
  object-fit:contain;
  user-select:none;
  filter:drop-shadow(0 1px 3px rgba(36,30,25,.18));
}
.ilb-logo-m .ilb-logo-img{
  display:block;
  height:36px;
  width:auto;
  object-fit:contain;
  user-select:none;
  filter:drop-shadow(0 1px 3px rgba(36,30,25,.18));
}
.ilb-logo:hover,.ilb-logo-m:hover{
  opacity:.92;
  transform:scale(1.04);
}
.ilb-logo:active,.ilb-logo-m:active{
  transform:scale(.95);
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

  if (!fs.existsSync(path.join(ROOT, LOGO_ASSET))) {
    throw new Error(`필수 자산이 없습니다: ${LOGO_ASSET}`);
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

  const hasDesktopLogo = launcher.includes(NEW_DESKTOP_LOGO);
  const hasMobileLogo = launcher.includes(NEW_MOBILE_LOGO);
  const hasCss = tplInit.includes(BRAND_LOGO_STYLE);

  if (hasDesktopLogo && hasMobileLogo && hasCss) {
    console.log('이미 브랜드 로고 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('브랜드 로고 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  let updatedLauncher = launcher;
  if (!hasDesktopLogo) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx desktop ilb-logo', OLD_DESKTOP_LOGO, NEW_DESKTOP_LOGO);
  }
  if (!hasMobileLogo) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx mobile ilb-logo-m', OLD_MOBILE_LOGO, NEW_MOBILE_LOGO);
  }

  if (!hasDesktopLogo || !hasMobileLogo) {
    const updatedDs = prefix + updatedLauncher + suffix;
    bundle.entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
    bundle.entry.compressed = true;
    html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);
  }

  if (!hasCss) {
    const tplBlock = extractBlock(html, 'template');
    let tpl = JSON.parse(tplBlock.json);
    const prevCssRe = /<style>\/\* ilb-brand-logo \*\/[\s\S]*?<\/style>/;
    if (prevCssRe.test(tpl)) {
      tpl = tpl.replace(prevCssRe, BRAND_LOGO_STYLE);
    } else {
      tpl = sub(tpl, 'template ilb-brand-logo css', '</head>', BRAND_LOGO_STYLE + '</head>');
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
  if (checkDs.slice(cLStart, cLEnd).split(LOGO_ASSET).length - 1 !== 2) {
    throw new Error('되읽기 검증 실패: Launcher.jsx 내 브랜드 로고 자산 매칭 수가 2가 아닙니다');
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || !checkTpl.includes(BRAND_LOGO_STYLE)) {
    throw new Error('되읽기 검증 실패: template CSS 파싱 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log(`적용 완료: 왼쪽 위 '일빵' 텍스트 → ${LOGO_ASSET}`);
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
