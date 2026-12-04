#!/usr/bin/env node
// 일빵 런처:
// 좌측 레일(모바일 하단 탭바)의 유튜브 아이콘 툴팁/aria-label 및 iframe title 의
// '뮤직비디오' 표기를 '1억+유투브mv' 로 변경한다.
// patch-music.js 이후에 실행한다.
//
//   node tools/patches/patch-mv-label.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-mv-label.js --check   # 적용 여부만 보고 종료

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const OLD_NAV_LABEL =
  `    title: sec === 'room' ? '둥근방' : sec === 'petsdog' ? '댕댕이와 함께' : sec === 'music' ? '일빵뮤직' : sec === 'mv_page' ? '뮤직비디오' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'room' ? '둥근방' : sec === 'petsdog' ? '댕댕이와 함께' : sec === 'music' ? '일빵뮤직' : sec === 'mv_page' ? '뮤직비디오' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),`;

const NEW_NAV_LABEL =
  `    title: sec === 'room' ? '둥근방' : sec === 'petsdog' ? '댕댕이와 함께' : sec === 'music' ? '일빵뮤직' : sec === 'mv_page' ? '1억+유투브mv' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),\n` +
  `    'aria-label': sec === 'room' ? '둥근방' : sec === 'petsdog' ? '댕댕이와 함께' : sec === 'music' ? '일빵뮤직' : sec === 'mv_page' ? '1억+유투브mv' : sec === 'aimedia' ? 'AI미디어' : sec === 'intro' ? '일빵 소개' : (sec || undefined),`;

const OLD_IFRAME_TITLE =
  `  }, "\\uD50C\\uB808\\uC774"))))))), active === 'mv_page' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-mv-frame",\n` +
  `    src: "utubeinfo/?t=" + mvStamp,\n` +
  `    title: "뮤직비디오",`;

const NEW_IFRAME_TITLE =
  `  }, "\\uD50C\\uB808\\uC774"))))))), active === 'mv_page' ? /*#__PURE__*/React.createElement("iframe", {\n` +
  `    className: "ilb-mv-frame",\n` +
  `    src: "utubeinfo/?t=" + mvStamp,\n` +
  `    title: "1억+유투브mv",`;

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

  const hasNavLabel = launcher.includes("sec === 'mv_page' ? '1억+유투브mv'");
  const hasIframeTitle = launcher.includes('title: "1억+유투브mv"');

  if (hasNavLabel && hasIframeTitle) {
    console.log('이미 1억+유투브mv 라벨 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('1억+유투브mv 라벨 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  let updatedLauncher = launcher;
  if (!hasNavLabel) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx mv nav label', OLD_NAV_LABEL, NEW_NAV_LABEL);
  }
  if (!hasIframeTitle) {
    updatedLauncher = sub(updatedLauncher, 'Launcher.jsx mv iframe title', OLD_IFRAME_TITLE, NEW_IFRAME_TITLE);
  }

  const updatedDs = prefix + updatedLauncher + suffix;
  bundle.entry.data = zlib.gzipSync(Buffer.from(updatedDs, 'utf8'), { level: 9 }).toString('base64');
  bundle.entry.compressed = true;
  html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);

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
  if (cLauncher.split('1억+유투브mv').length - 1 !== 3) {
    throw new Error('되읽기 검증 실패: 1억+유투브mv 매칭 수가 3이 아닙니다');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 뮤직비디오 -> 1억+유투브mv');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
