#!/usr/bin/env node
// 일빵 런처: 게임 목록(GAMES) 3번째 항목으로 직소 퍼즐(games/jigsaw/)을 추가하고
// 런처 카드 배경(games/jigsaw/menu/hero_jigsaw.webp)을 연결한다.
// patch-game-stack.js / patch-intro.js 이후에 실행한다.
//
//   node tools/patches/patch-jigsaw.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-jigsaw.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const GAME_URL = 'games/jigsaw/';
const GAME_TITLE = '직소 퍼즐';
const HERO_ASSET = 'games/jigsaw/menu/hero_jigsaw.webp';
const MEDIA_CLASS_NAME = 'ilb-hero-media-jigsaw';
const CSS_MARK = '/* ilb-jigsaw-hero */';

const OLD_GAMES_END =
  "  title: '동네 축구',\n" +
  "  genre: '스포츠 · 대전',\n" +
  "  plays: '0',\n" +
  "  author: '@ilbbang',\n" +
  "  url: 'games/soccer/'\n" +
  "}];";

const NEW_GAMES_END =
  "  title: '동네 축구',\n" +
  "  genre: '스포츠 · 대전',\n" +
  "  plays: '0',\n" +
  "  author: '@ilbbang',\n" +
  "  url: 'games/soccer/'\n" +
  "}, {\n" +
  `  title: '${GAME_TITLE}',\n` +
  "  genre: '퍼즐 · 힐링',\n" +
  "  plays: '0',\n" +
  "  author: '@ilbbang',\n" +
  `  url: '${GAME_URL}'\n` +
  "}];";

const OLD_MEDIA_CLASS =
  `className: "ilb-hero-media " + (g.url === 'games/match3/' ? 'ilb-hero-media-match3' : ''),`;

const NEW_MEDIA_CLASS =
  `className: "ilb-hero-media " + (g.url === 'games/match3/' ? 'ilb-hero-media-match3' : g.url === '${GAME_URL}' ? '${MEDIA_CLASS_NAME}' : ''),`;

const JIGSAW_HERO_STYLE = `<style>${CSS_MARK}
.ilb-hero-media.${MEDIA_CLASS_NAME}{
  background-image:url("${HERO_ASSET}") !important;
  background-size:cover !important;
  background-position:center center !important;
  background-repeat:no-repeat !important;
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
    if (source.includes('const GAMES =') && source.includes('// ui_kits/homepage/Launcher.jsx')) {
      return { id, entry, source };
    }
  }
  throw new Error('GAMES 및 Launcher.jsx 번들을 찾지 못했습니다');
}

function main() {
  const check = process.argv.includes('--check');

  if (!fs.existsSync(path.join(ROOT, HERO_ASSET))) {
    throw new Error(`필수 자산이 없습니다: ${HERO_ASSET}`);
  }
  if (!fs.existsSync(path.join(ROOT, GAME_URL, 'index.html'))) {
    throw new Error(`필수 게임 진입점이 없습니다: ${GAME_URL}index.html`);
  }

  let html = fs.readFileSync(SRC, 'utf8');
  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  const bundle = findBundle(manifest);

  const lStart = bundle.source.indexOf('// ui_kits/homepage/Launcher.jsx');
  const lEnd = bundle.source.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (lStart < 0 || lEnd < lStart) throw new Error('Launcher.jsx 구간을 찾지 못했습니다');
  const launcher = bundle.source.slice(lStart, lEnd);

  const tplBlockInit = extractBlock(html, 'template');
  const tplInit = JSON.parse(tplBlockInit.json);

  const hasGameEntry = bundle.source.includes(`url: '${GAME_URL}'`);
  const hasMediaClass = launcher.includes(NEW_MEDIA_CLASS);
  const hasCss = tplInit.includes(CSS_MARK) && tplInit.includes(HERO_ASSET);

  if (hasGameEntry && hasMediaClass && hasCss) {
    console.log('이미 직소 퍼즐 런처 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('직소 퍼즐 런처 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  // 1. data.js GAMES 배열 + Launcher.jsx 구간만 치환 (Draft1~5.jsx 미변경)
  let prefix = bundle.source.slice(0, lStart);
  let updatedLauncher = launcher;
  const suffix = bundle.source.slice(lEnd);

  if (!hasGameEntry) {
    prefix = sub(prefix, 'data.js GAMES jigsaw entry', OLD_GAMES_END, NEW_GAMES_END);
  }
  if (!hasMediaClass) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx jigsaw hero media class', OLD_MEDIA_CLASS, NEW_MEDIA_CLASS);
  }

  if (!hasGameEntry || !hasMediaClass) {
    const updatedDs = prefix + updatedLauncher + suffix;
    bundle.entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
    bundle.entry.compressed = true;
    html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);
  }

  // 2. template 블록에 직소 퍼즐 히어로 배경 CSS 추가
  if (!hasCss) {
    const tplBlock = extractBlock(html, 'template');
    let tpl = JSON.parse(tplBlock.json);
    tpl = sub(tpl, 'template ilb-jigsaw-hero css', '</head>', JIGSAW_HERO_STYLE + '</head>');
    html = html.slice(0, tplBlock.start) + jsonForScript(tpl) + html.slice(tplBlock.end);
  }

  // 3. 되읽기 검증: JSON 파싱, JS 구문, 매칭 수, Draft1~5.jsx 무변경 검증
  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  const checkDs = zlib.gunzipSync(Buffer.from(checkMan[bundle.id].data, 'base64')).toString('utf8');
  new Function(checkDs);
  const cLStart = checkDs.indexOf('// ui_kits/homepage/Launcher.jsx');
  const cLEnd = checkDs.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (checkDs.slice(cLEnd) !== suffix) {
    throw new Error('되읽기 검증 실패: Launcher.jsx 이후 구간(Draft1~5 등)이 변경되었습니다');
  }
  if (checkDs.split(`url: '${GAME_URL}'`).length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: games/jigsaw/ 카탈로그 매칭 수가 1이 아닙니다');
  }
  if (checkDs.slice(cLStart, cLEnd).split(MEDIA_CLASS_NAME).length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: ilb-hero-media-jigsaw 매칭 수가 1이 아닙니다');
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || !checkTpl.includes(CSS_MARK) || !checkTpl.includes(HERO_ASSET)) {
    throw new Error('되읽기 검증 실패: template CSS 파싱 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log(`적용 완료: ${GAME_TITLE} (${GAME_URL}) + ${HERO_ASSET}`);
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
