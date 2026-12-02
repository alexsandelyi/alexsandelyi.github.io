#!/usr/bin/env node
// 일빵 런처:
// 1. GAMES 목록의 첫 번째 게임 제목을 '과일 친구 매치 3' → '동물 친구 밥 주기' 로 변경한다.
// 2. 게임 카드의 부가 메타 줄(장르 · @ilbbang · 0 플레이)을 제거한다.
//
//   node tools/patches/patch-game-cards.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-game-cards.js --check   # 적용 여부만 보고 종료

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const OLD_TITLE = "  title: '과일 친구 매치 3',";
const NEW_TITLE = "  title: '동물 친구 밥 주기',";

const OLD_META_LINE =
  `, /*#__PURE__*/React.createElement("div", {\n` +
  `    style: {\n` +
  `      font: 'var(--text-body-md)',\n` +
  `      color: 'var(--text-muted)'\n` +
  `    }\n` +
  `  }, g.genre, " \\xB7 ", g.author, " \\xB7 ", g.plays, " \\uD50C\\uB808\\uC774")`;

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

  const hasTitle = prefix.includes(NEW_TITLE) && !prefix.includes(OLD_TITLE);
  const hasNoMeta = !launcher.includes('g.genre, " \\xB7 ", g.author');

  if (hasTitle && hasNoMeta) {
    console.log('이미 게임 카드 제목/메타 정리 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('게임 카드 제목/메타 정리 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  const nextPrefix = hasTitle
    ? prefix
    : sub(prefix, 'data.js GAMES match3 title', OLD_TITLE, NEW_TITLE);
  const nextLauncher = hasNoMeta
    ? launcher
    : sub(launcher, 'Launcher.jsx remove game card meta line', OLD_META_LINE, '');

  const updatedDs = nextPrefix + nextLauncher + suffix;
  bundle.entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
  bundle.entry.compressed = true;
  html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);

  // 되읽기 검증: JSON 파싱, JS 구문, suffix(Draft1~5 등) 미변경, 치환 결과 확인
  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string') throw new Error('되읽기 검증 실패: template JSON 파싱 이상');

  const checkDs = zlib.gunzipSync(Buffer.from(checkMan[bundle.id].data, 'base64')).toString('utf8');
  new Function(checkDs);
  const cLStart = checkDs.indexOf('// ui_kits/homepage/Launcher.jsx');
  const cLEnd = checkDs.indexOf('// ui_kits/homepage/LauncherTones.jsx');
  if (checkDs.slice(cLEnd) !== suffix) {
    throw new Error('되읽기 검증 실패: Launcher.jsx 이후 구간(Draft1~5 등)이 변경되었습니다');
  }
  const cPrefix = checkDs.slice(0, cLStart);
  const cLauncher = checkDs.slice(cLStart, cLEnd);
  if (cPrefix.split(NEW_TITLE).length - 1 !== 1 || cPrefix.includes(OLD_TITLE)) {
    throw new Error('되읽기 검증 실패: GAMES 제목 치환 이상');
  }
  if (cLauncher.includes('g.genre, " \\xB7 ", g.author')) {
    throw new Error('되읽기 검증 실패: 카드 메타 줄이 남아 있습니다');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 동물 친구 밥 주기 이름 변경 + 카드 메타 줄 삭제');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256 (일빵-런처-확정안.html): ${hSrc}`);
  console.log(`SHA-256 (index.html):           ${hOut}`);
}

main();
