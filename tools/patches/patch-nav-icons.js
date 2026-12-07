#!/usr/bin/env node
// 일빵 런처:
// 좌측 레일 및 모바일 하단 탭바 아이콘 7종(gamepad-2, circle-user-round, paw-print,
// music, youtube, sparkles, book-open)을 오방색 칠보 에나멜 핀 WebP 이미지
// (assets/icons/*.webp)로 교체한다. ('play' 등 SVG mask 아이콘은 유지)
//
//   node tools/patches/patch-nav-icons.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-nav-icons.js --check   # 적용 여부만 보고 종료

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');
const DS_UUID = 'cefd19e8-01bb-486b-ab86-605dd6993828';

const ICON_ASSETS = [
  'assets/icons/game.webp',
  'assets/icons/room.webp',
  'assets/icons/petsdog.webp',
  'assets/icons/music.webp',
  'assets/icons/mv.webp',
  'assets/icons/aimedia.webp',
  'assets/icons/intro.webp',
];

const CSS_MARK = '/* ilb-nav-icons */';

const NAV_ICON_CSS = `<style>${CSS_MARK}
.ilb-navlist>button .ilb-nav-icon-img{
  display:block;
  width:34px;
  height:34px;
  object-fit:contain;
  pointer-events:none;
  user-select:none;
  opacity:.86;
  filter:drop-shadow(0 1px 2px rgba(36,30,25,.18));
  transition:transform .16s ease,filter .16s ease,opacity .16s ease;
}
.ilb-navlist>button:hover .ilb-nav-icon-img{
  opacity:1;
  transform:scale(1.1);
  filter:drop-shadow(0 2px 5px rgba(36,30,25,.28));
}
.ilb-navlist>button:active .ilb-nav-icon-img{
  transform:scale(.95);
}
.ilb-navlist>button[aria-current="page"] .ilb-nav-icon-img,
.ilb-navlist>button[style*="var(--accent)"] .ilb-nav-icon-img{
  opacity:1;
  transform:scale(1.12);
  filter:drop-shadow(0 2px 6px rgba(142,95,6,.36));
}
@media (max-width:767px){
  .ilb-navlist>button .ilb-nav-icon-img{
    width:30px;
    height:30px;
  }
}
@media (prefers-reduced-motion:reduce){
  .ilb-navlist>button .ilb-nav-icon-img{
    transition:none !important;
    transform:none !important;
  }
}
</style>`;

const OLD_ICON_FN = `function Icon({
  name,
  size = 20,
  color = 'currentColor',
  style,
  ...rest
}) {
  const maskUrl = ICON_URLS[name] || 'none';`;

const NEW_ICON_FN = `const NAV_ICON_IMAGES = {
  'gamepad-2': 'assets/icons/game.webp',
  'circle-user-round': 'assets/icons/room.webp',
  'paw-print': 'assets/icons/petsdog.webp',
  'music': 'assets/icons/music.webp',
  'youtube': 'assets/icons/mv.webp',
  'sparkles': 'assets/icons/aimedia.webp',
  'book-open': 'assets/icons/intro.webp'
};
function Icon({
  name,
  size = 20,
  color = 'currentColor',
  style,
  ...rest
}) {
  const imgSrc = NAV_ICON_IMAGES[name];
  if (imgSrc) {
    return React.createElement('img', {
      className: 'ilb-nav-icon-img',
      src: imgSrc,
      alt: '',
      'aria-hidden': true,
      width: 128,
      height: 128,
      decoding: 'async',
      draggable: false,
      style: { ...style },
      ...rest
    });
  }
  const maskUrl = ICON_URLS[name] || 'none';`;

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

function readEntryText(entry) {
  const raw = Buffer.from(entry.data, 'base64');
  return (entry.compressed ? zlib.gunzipSync(raw) : raw).toString('utf8');
}

function main() {
  const check = process.argv.includes('--check');

  for (const rel of ICON_ASSETS) {
    if (!fs.existsSync(path.join(ROOT, rel))) {
      throw new Error(`필수 아이콘 자산이 없습니다: ${rel}`);
    }
  }

  let html = fs.readFileSync(SRC, 'utf8');
  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  const dsEntry = manifest[DS_UUID];
  if (!dsEntry) throw new Error('Design system manifest 항목을 찾지 못했습니다');
  const dsSrc = readEntryText(dsEntry);

  const tplBlockInit = extractBlock(html, 'template');
  const tplInit = JSON.parse(tplBlockInit.json);

  const hasJs = ICON_ASSETS.every((rel) => dsSrc.includes(rel)) && dsSrc.includes('NAV_ICON_IMAGES');
  const hasCss = tplInit.includes(NAV_ICON_CSS);

  if (hasJs && hasCss) {
    console.log('이미 레일 이미지 아이콘 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('레일 이미지 아이콘 패치가 아직 적용되지 않았습니다:', { hasJs, hasCss });
    process.exitCode = 1;
    return;
  }

  if (!hasJs) {
    const iconStart = dsSrc.indexOf('// components/core/Icon.jsx');
    const iconEnd = dsSrc.indexOf('// ui_kits/homepage/data.js');
    if (iconStart < 0 || iconEnd <= iconStart) {
      throw new Error('Icon.jsx 구간을 찾지 못했습니다');
    }
    const prefix = dsSrc.slice(0, iconStart);
    const iconSec = dsSrc.slice(iconStart, iconEnd);
    const suffix = dsSrc.slice(iconEnd);

    const nextIconSec = iconSec.includes('NAV_ICON_IMAGES')
      ? iconSec
      : sub(iconSec, 'Icon.jsx NAV_ICON_IMAGES', OLD_ICON_FN, NEW_ICON_FN);

    const nextDs = prefix + nextIconSec + suffix;
    dsEntry.data = zlib.gzipSync(Buffer.from(nextDs, 'utf8'), { level: 9 }).toString('base64');
    dsEntry.compressed = true;
    html = html.slice(0, manBlock.start) + jsonForScript(manifest) + html.slice(manBlock.end);
  }

  if (!hasCss) {
    const tplBlock = extractBlock(html, 'template');
    let tpl = JSON.parse(tplBlock.json);
    const prevCssRe = /<style>\/\* ilb-nav-icons \*\/[\s\S]*?<\/style>/;
    if (prevCssRe.test(tpl)) {
      tpl = tpl.replace(prevCssRe, NAV_ICON_CSS);
    } else {
      tpl = sub(tpl, 'template ilb-nav-icons css', '</head>', NAV_ICON_CSS + '</head>');
    }
    html = html.slice(0, tplBlock.start) + jsonForScript(tpl) + html.slice(tplBlock.end);
  }

  // 되읽기 검증
  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  const checkDs = readEntryText(checkMan[DS_UUID]);
  new Function(checkDs);
  for (const rel of ICON_ASSETS) {
    if (!checkDs.includes(rel)) {
      throw new Error(`되읽기 검증 실패: ${rel} 누락`);
    }
  }
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || !checkTpl.includes(NAV_ICON_CSS)) {
    throw new Error('되읽기 검증 실패: template CSS 삽입 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 좌측 레일·하단 탭바 에나멜 핀 이미지 아이콘 7종');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256: ${hOut}`);
}

main();
