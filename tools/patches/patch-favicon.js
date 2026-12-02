#!/usr/bin/env node
// 일빵 런처:
// 외부 HTML <head> 와 __bundler/template <head> 양쪽에
// 일빵 브랜드 파비콘(favicon.ico, favicon-32.png, apple-touch-icon.png) 링크를 추가한다.
//
//   node tools/patches/patch-favicon.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-favicon.js --check   # 적용 여부만 보고 종료

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const MARK = 'assets/brand/favicon-32.png';
const OUTER_TARGET = '  <title>일빵 — 게임 런처</title>';
const OUTER_REPLACE =
  '  <title>일빵 — 게임 런처</title>\n' +
  '  <link rel="icon" href="favicon.ico" sizes="any">\n' +
  '  <link rel="icon" type="image/png" sizes="32x32" href="assets/brand/favicon-32.png">\n' +
  '  <link rel="apple-touch-icon" sizes="180x180" href="assets/brand/apple-touch-icon.png">';

const TPL_TARGET = '<title>일빵 — 게임 런처</title>';
const TPL_REPLACE =
  '<title>일빵 — 게임 런처</title>' +
  '<link rel="icon" href="favicon.ico" sizes="any">' +
  '<link rel="icon" type="image/png" sizes="32x32" href="assets/brand/favicon-32.png">' +
  '<link rel="apple-touch-icon" sizes="180x180" href="assets/brand/apple-touch-icon.png">';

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

function main() {
  const check = process.argv.includes('--check');

  for (const rel of ['favicon.ico', 'assets/brand/favicon-32.png', 'assets/brand/apple-touch-icon.png']) {
    if (!fs.existsSync(path.join(ROOT, rel))) {
      throw new Error(`필수 파비콘 파일이 없습니다: ${rel}`);
    }
  }

  let html = fs.readFileSync(SRC, 'utf8');
  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  if (!manifest || typeof manifest !== 'object') throw new Error('manifest JSON 파싱 이상');

  const tplBlock = extractBlock(html, 'template');
  let tpl = JSON.parse(tplBlock.json);
  if (typeof tpl !== 'string') throw new Error('template JSON 파싱 이상');

  const outerApplied = html.slice(0, html.indexOf('</head>')).includes(MARK);
  const tplApplied = tpl.includes(MARK);

  if (outerApplied && tplApplied) {
    console.log('이미 파비콘 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('파비콘 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  if (!tplApplied) {
    tpl = sub(tpl, 'template <title>', TPL_TARGET, TPL_REPLACE);
    html = html.slice(0, tplBlock.start) + jsonForScript(tpl) + html.slice(tplBlock.end);
  }
  if (!outerApplied) {
    html = sub(html, 'outer <title>', OUTER_TARGET, OUTER_REPLACE);
  }

  // 되읽기 검증: manifest 와 template 모두 JSON 정상 파싱 및 양쪽 링크 확인
  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  if (!checkMan || typeof checkMan !== 'object') throw new Error('되읽기 검증 실패: manifest JSON 파싱 이상');
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || checkTpl.split(MARK).length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: template 파비콘 삽입 이상');
  }
  if (html.slice(0, html.indexOf('</head>')).split(MARK).length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: outer <head> 파비콘 삽입 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 일빵 브랜드 파비콘 링크 추가');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256 (일빵-런처-확정안.html): ${hSrc}`);
  console.log(`SHA-256 (index.html):           ${hOut}`);
}

main();
