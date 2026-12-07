#!/usr/bin/env node
// 일빵 런처 통합 최적화·접근성 패치:
//   1. 데스크톱·태블릿(>=768px)에서 홈(.is-home)·일빵 소개(.is-intro) 상단 빈 여백(.ilb-topbar) 숨김
//   2. Icon.jsx 의 외부 CDN(unpkg.com) 의존 제거 → 인라인 SVG mask data URL 8종 내장
//   3. React/ReactDOM 18.3.1 production UMD 빌드 교체(SRI 갱신) + 미사용 디자인 시스템 코드(Draft1~5 등) 제거
//   4. 외곽 HTML 의 여분 닫는 </script> 정리 + 레일 aria-current="page"·카드 aria-hidden·heading 역할 추가
//
//   node tools/patches/patch-launcher-optimize.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-launcher-optimize.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const REACT_UUID = '5a7a50a6-3d01-426d-ae06-d7bfd03d53d6';
const REACT_DOM_UUID = '304e2348-b0a6-4cac-9817-31f4596a0316';
const DS_UUID = 'cefd19e8-01bb-486b-ab86-605dd6993828';

const REACT_PROD_PATH = path.join(ROOT, 'tools', 'vendor', 'react-18.3.1', 'react.production.min.js');
const REACT_DOM_PROD_PATH = path.join(ROOT, 'tools', 'vendor', 'react-18.3.1', 'react-dom.production.min.js');

const HOME_STYLE_NEW = `<style>/* ilb-home-book */
.ilb-root.is-home .ilb-scroll{display:none !important}
.ilb-home-frame{
  width:100%;
  height:100%;
  min-height:0;
  border:0;
  display:block;
  background:#1342a6;
}
@media (min-width:768px){
  .ilb-root.is-home .ilb-main{grid-template-rows:1fr !important}
  .ilb-root.is-home .ilb-topbar{display:none !important}
}
@media (max-width:767px){
  .ilb-root.is-home .ilb-main{grid-template-rows:auto 1fr !important}
  .ilb-root.is-home .ilb-topbar{padding:12px 16px !important;min-height:48px}
  .ilb-root.is-home .ilb-tabs{display:none !important}
}
</style>`;

const INTRO_STYLE_NEW = `<style>/* ilb-intro-v3 */
.ilb-root.is-intro .ilb-scroll{display:none !important}
.ilb-intro-frame{
  width:100%;
  height:100%;
  min-height:0;
  border:0;
  display:block;
  background:#F9F9F7;
}
@media (min-width:768px){
  .ilb-root.is-intro .ilb-main{grid-template-rows:1fr !important}
  .ilb-root.is-intro .ilb-topbar{display:none !important}
}
@media (max-width:767px){
  .ilb-root.is-intro .ilb-main{grid-template-rows:auto 1fr !important}
  .ilb-root.is-intro .ilb-topbar{padding:12px 16px !important;min-height:48px}
  .ilb-root.is-intro .ilb-tabs{display:none !important}
}
</style>`;

const INLINE_ICON_SECTION = `// components/core/Icon.jsx
try { (() => {
const SVG_BODIES = {
  'gamepad-2': '<line x1="6" x2="10" y1="11" y2="11"/><line x1="8" x2="8" y1="9" y2="13"/><line x1="15" x2="15.01" y1="12" y2="12"/><line x1="18" x2="18.01" y1="10" y2="10"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/>',
  'circle-user-round': '<path d="M18 20a6 6 0 0 0-12 0"/><circle cx="12" cy="10" r="4"/><circle cx="12" cy="12" r="10"/>',
  'paw-print': '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
  'music': '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  'youtube': '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3v6z"/>',
  'sparkles': '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  'play': '<polygon points="6 3 20 12 6 21 6 3"/>'
};
const ICON_URLS = Object.fromEntries(
  Object.entries(SVG_BODIES).map(([k, body]) => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
    return [k, 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")'];
  })
);
function Icon({
  name,
  size = 20,
  color = 'currentColor',
  style,
  ...rest
}) {
  const maskUrl = ICON_URLS[name] || 'none';
  return React.createElement('span', {
    'aria-hidden': true,
    style: {
      display: 'inline-block',
      width: size,
      height: size,
      background: color,
      WebkitMaskImage: maskUrl,
      maskImage: maskUrl,
      WebkitMaskRepeat: 'no-repeat',
      maskRepeat: 'no-repeat',
      WebkitMaskSize: 'contain',
      maskSize: 'contain',
      flex: '0 0 auto',
      ...style
    },
    ...rest
  });
}
Object.assign(__ds_scope, { Icon });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Icon.jsx", error: String((e && e.message) || e) }); }
`;

const DS_HEADER = `/* @ds-bundle: slimmed-runtime */
(() => {
const __ds_ns = (window.DesignSystem_bed870 = window.DesignSystem_bed870 || {});
const __ds_scope = {};
(__ds_ns.__errors = __ds_ns.__errors || []);
`;

const DS_FOOTER = `// ui_kits/homepage/LauncherTones.jsx
__ds_ns.Button = __ds_scope.Button;
__ds_ns.Icon = __ds_scope.Icon;
__ds_ns.GAMES = __ds_scope.GAMES;
__ds_ns.Launcher = __ds_scope.Launcher;
__ds_ns.PALETTES = __ds_scope.PALETTES;
})();
`;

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

function sriSha384(buf) {
  return 'sha384-' + crypto.createHash('sha384').update(buf).digest('base64');
}

function readEntryText(entry) {
  const raw = Buffer.from(entry.data, 'base64');
  return (entry.compressed ? zlib.gunzipSync(raw) : raw).toString('utf8');
}

function sliceSection(src, startMarker, endMarker) {
  const s = src.indexOf(startMarker);
  if (s < 0) throw new Error(`섹션 시작을 찾지 못했습니다: ${startMarker}`);
  const e = src.indexOf(endMarker, s + startMarker.length);
  if (e < 0) throw new Error(`섹션 끝을 찾지 못했습니다: ${endMarker}`);
  return src.slice(s, e);
}

function main() {
  const check = process.argv.includes('--check');

  if (!fs.existsSync(REACT_PROD_PATH) || !fs.existsSync(REACT_DOM_PROD_PATH)) {
    throw new Error('React 18.3.1 production UMD 파일이 tools/vendor/react-18.3.1/ 에 없습니다');
  }
  const reactProdBuf = fs.readFileSync(REACT_PROD_PATH);
  const reactDomProdBuf = fs.readFileSync(REACT_DOM_PROD_PATH);
  const reactSri = sriSha384(reactProdBuf);
  const reactDomSri = sriSha384(reactDomProdBuf);

  let html = fs.readFileSync(SRC, 'utf8');
  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  const dsEntry = manifest[DS_UUID];
  if (!dsEntry) throw new Error('디자인 시스템 번들을 찾지 못했습니다');

  const dsSrc = readEntryText(dsEntry);
  const tplBlockInit = extractBlock(html, 'template');
  const tplInit = JSON.parse(tplBlockInit.json);

  const lStart = dsSrc.indexOf('// ui_kits/homepage/Launcher.jsx');
  const lEnd = dsSrc.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (lStart < 0 || lEnd < lStart) throw new Error('Launcher.jsx 구간을 찾지 못했습니다');
  const launcherSrc = dsSrc.slice(lStart, lEnd);

  const hasTopbarCss =
    tplInit.includes('.ilb-root.is-home .ilb-topbar{display:none !important}') &&
    tplInit.includes('.ilb-root.is-intro .ilb-topbar{display:none !important}');
  const hasInlineIcons =
    !dsSrc.includes('unpkg.com') &&
    dsSrc.includes('data:image/svg+xml;utf8,') &&
    ['gamepad-2', 'circle-user-round', 'paw-print', 'music', 'youtube', 'sparkles', 'book-open', 'play']
      .every((k) => dsSrc.includes(`'${k}':`));
  const hasProdReact =
    sha256(Buffer.from(readEntryText(manifest[REACT_UUID]), 'utf8')) === sha256(reactProdBuf) &&
    sha256(Buffer.from(readEntryText(manifest[REACT_DOM_UUID]), 'utf8')) === sha256(reactDomProdBuf) &&
    tplInit.includes(`integrity="${reactSri}"`) &&
    tplInit.includes(`integrity="${reactDomSri}"`);
  const hasSlimDs =
    !dsSrc.includes('// ui_kits/homepage/Draft1.jsx') &&
    !dsSrc.includes('// components/core/Badge.jsx') &&
    dsSrc.includes('// components/core/Button.jsx') &&
    dsSrc.includes('// ui_kits/homepage/LauncherTones.jsx');
  const hasCleanOuter = !html.includes('</script></script>');
  const hasA11y =
    launcherSrc.includes("'aria-current': sec && active === sec ? 'page' : undefined") &&
    launcherSrc.includes("'aria-hidden': true") &&
    !launcherSrc.includes('GAMEPLAY IMAGE') &&
    launcherSrc.includes("role: 'heading'");

  if (hasTopbarCss && hasInlineIcons && hasProdReact && hasSlimDs && hasCleanOuter && hasA11y) {
    console.log('이미 런처 통합 최적화·접근성 패치가 모두 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('런처 통합 최적화·접근성 패치가 아직 완전히 적용되지 않았습니다:', {
      hasTopbarCss,
      hasInlineIcons,
      hasProdReact,
      hasSlimDs,
      hasCleanOuter,
      hasA11y,
    });
    process.exitCode = 1;
    return;
  }

  // 1. Launcher.jsx 접근성 개선
  let nextLauncher = launcherSrc;
  if (!hasA11y) {
    nextLauncher = sub(
      nextLauncher,
      'Launcher.jsx nav aria-current',
      "    onClick: () => sec === 'room' ? openRoom() : sec === 'petsdog' ? openPetsDog() : sec === 'music' ? openMusic() : sec === 'mv_page' ? openMv() : sec === 'aimedia' ? openAiMedia() : sec === 'intro' ? openIntro() : (sec && go(sec)),\n    style: {",
      "    onClick: () => sec === 'room' ? openRoom() : sec === 'petsdog' ? openPetsDog() : sec === 'music' ? openMusic() : sec === 'mv_page' ? openMv() : sec === 'aimedia' ? openAiMedia() : sec === 'intro' ? openIntro() : (sec && go(sec)),\n    'aria-current': sec && active === sec ? 'page' : undefined,\n    style: {"
    );
    nextLauncher = sub(
      nextLauncher,
      'Launcher.jsx hero media aria-hidden',
      "    className: \"ilb-hero-media \" + (g.url === 'games/match3/' ? 'ilb-hero-media-match3' : g.url === 'games/jigsaw/' ? 'ilb-hero-media-jigsaw' : ''),\n    style: {",
      "    className: \"ilb-hero-media \" + (g.url === 'games/match3/' ? 'ilb-hero-media-match3' : g.url === 'games/jigsaw/' ? 'ilb-hero-media-jigsaw' : ''),\n    'aria-hidden': true,\n    style: {"
    );
    nextLauncher = sub(
      nextLauncher,
      'Launcher.jsx remove GAMEPLAY IMAGE placeholder text',
      '  }, "GAMEPLAY IMAGE"), /*#__PURE__*/React.createElement("div", {',
      '  }, null), /*#__PURE__*/React.createElement("div", {'
    );
    nextLauncher = sub(
      nextLauncher,
      'Launcher.jsx game title heading role',
      "  }, /*#__PURE__*/React.createElement(\"div\", {\n    style: {\n      font: 'var(--fw-regular) var(--fs-800)/1 var(--font-display)',\n      color: 'var(--text-strong)'\n    }\n  }, g.title),",
      "  }, /*#__PURE__*/React.createElement(\"div\", {\n    role: 'heading',\n    'aria-level': 2,\n    style: {\n      font: 'var(--fw-regular) var(--fs-800)/1 var(--font-display)',\n      color: 'var(--text-strong)'\n    }\n  }, g.title),"
    );
  }

  // 2. Design system 번들 슬림화 + Icon.jsx 인라인화
  const buttonSec = sliceSection(dsSrc, '// components/core/Button.jsx', '// components/core/Icon.jsx');
  const dataSec = sliceSection(dsSrc, '// ui_kits/homepage/data.js', dsSrc.includes('// ui_kits/homepage/Draft1.jsx') ? '// ui_kits/homepage/Draft1.jsx' : '// ui_kits/homepage/Launcher.jsx');
  const palettesSec = sliceSection(dsSrc, '// ui_kits/homepage/palettes.js', '// ui_kits/homepage/LauncherTones.jsx');

  const nextDs = [
    DS_HEADER,
    buttonSec.trimEnd(),
    '',
    INLINE_ICON_SECTION.trimEnd(),
    '',
    dataSec.trimEnd(),
    '',
    nextLauncher.trimEnd(),
    '',
    palettesSec.trimEnd(),
    '',
    DS_FOOTER,
  ].join('\n');

  // 3. manifest 갱신 (React prod + slimmed DS)
  manifest[REACT_UUID].data = zlib.gzipSync(reactProdBuf, { level: 9 }).toString('base64');
  manifest[REACT_UUID].compressed = true;
  manifest[REACT_DOM_UUID].data = zlib.gzipSync(reactDomProdBuf, { level: 9 }).toString('base64');
  manifest[REACT_DOM_UUID].compressed = true;
  dsEntry.data = zlib.gzipSync(Buffer.from(nextDs, 'utf8'), { level: 9 }).toString('base64');
  dsEntry.compressed = true;

  html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);

  // 4. template 갱신 (홈·소개 데스크톱 topbar 숨김 + SRI 해시 갱신)
  const tplBlock = extractBlock(html, 'template');
  let tpl = JSON.parse(tplBlock.json);

  tpl = tpl.replace(/<style>\/\* ilb-home-book \*\/[\s\S]*?<\/style>/, HOME_STYLE_NEW);
  tpl = tpl.replace(/<style>\/\* ilb-intro-v3 \*\/[\s\S]*?<\/style>/, INTRO_STYLE_NEW);
  tpl = tpl.replace(
    new RegExp(`<script src="${REACT_UUID}"[^>]*><\\/script>`),
    `<script src="${REACT_UUID}" integrity="${reactSri}" crossorigin="anonymous"></script>`
  );
  tpl = tpl.replace(
    new RegExp(`<script src="${REACT_DOM_UUID}"[^>]*><\\/script>`),
    `<script src="${REACT_DOM_UUID}" integrity="${reactDomSri}" crossorigin="anonymous"></script>`
  );

  html = html.slice(0, tplBlock.start) + jsonForScript(tpl) + html.slice(tplBlock.end);

  // 5. 외곽 HTML 여분 </script> 정리
  html = html.replace(/<\/script><\/script>\r?\n\r?\n(\s*<script type="__bundler\/ext_resources">)/, '</script>\n\n$1');
  html = html.replace(/<\/script>(<\/script>)+\r?\n<\/body>/, '</script>\n</body>');

  // 6. 되읽기 검증
  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  for (const id of [REACT_UUID, REACT_DOM_UUID, DS_UUID]) {
    const js = readEntryText(checkMan[id]);
    new Function(js);
  }
  const checkDs = readEntryText(checkMan[DS_UUID]);
  if (checkDs.includes('unpkg.com') || checkDs.includes('GAMEPLAY IMAGE') || checkDs.includes('Draft1.jsx')) {
    throw new Error('되읽기 검증 실패: 제거 대상 문자열이 남아 있습니다');
  }
  if (html.includes('</script></script>')) {
    throw new Error('되읽기 검증 실패: 여분 </script> 태그가 남아 있습니다');
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (
    !checkTpl.includes('.ilb-root.is-home .ilb-topbar{display:none !important}') ||
    !checkTpl.includes('.ilb-root.is-intro .ilb-topbar{display:none !important}') ||
    !checkTpl.includes(reactSri) ||
    !checkTpl.includes(reactDomSri)
  ) {
    throw new Error('되읽기 검증 실패: template CSS 또는 SRI 해시 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 런처 통합 최적화·접근성 패치');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
