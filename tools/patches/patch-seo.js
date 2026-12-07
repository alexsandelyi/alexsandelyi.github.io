#!/usr/bin/env node
// 일빵 런처:
// 외부 HTML <html lang="ko">·<head>(viewport/theme-color/description/canonical/OG/Twitter)와
// __bundler/template <head>(description/canonical)를 추가한다.
//
//   node tools/patches/patch-seo.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-seo.js --check   # 적용 여부만 보고 종료

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const MARK = 'rel="canonical"';

const OUTER_HTML_OLD = '<!DOCTYPE html>\n<html>\n<head>';
const OUTER_HTML_NEW = '<!DOCTYPE html>\n<html lang="ko">\n<head>';

const APPLE_ICON_TAG = '<link rel="apple-touch-icon" sizes="180x180" href="assets/brand/apple-touch-icon.png">';

const OUTER_SEO_TAGS =
  `${APPLE_ICON_TAG}\n` +
  '  <meta name="viewport" content="width=device-width, initial-scale=1">\n' +
  '  <meta name="theme-color" content="#F9F9F7">\n' +
  '  <meta name="description" content="일빵 — 웹 게임(Match 3·직소 퍼즐·동네 축구), 3D 둥근방, 댕댕이와 함께 앱, 일빵뮤직과 AI미디어를 한곳에서.">\n' +
  '  <link rel="canonical" href="https://ilbbang.com/">\n' +
  '  <meta property="og:type" content="website">\n' +
  '  <meta property="og:locale" content="ko_KR">\n' +
  '  <meta property="og:site_name" content="일빵 (IlBBANG)">\n' +
  '  <meta property="og:title" content="일빵 — IlBBANG">\n' +
  '  <meta property="og:description" content="웹 게임(Match 3·직소 퍼즐), 3D 둥근방, 댕댕이와 함께 앱, 일빵뮤직과 AI미디어를 한곳에서 즐겨 보세요.">\n' +
  '  <meta property="og:url" content="https://ilbbang.com/">\n' +
  '  <meta property="og:image" content="https://ilbbang.com/assets/brand/apple-touch-icon.png">\n' +
  '  <meta name="twitter:card" content="summary">\n' +
  '  <meta name="twitter:title" content="일빵 — IlBBANG">\n' +
  '  <meta name="twitter:description" content="웹 게임, 3D 둥근방, 댕댕이와 함께 앱, 일빵뮤직과 AI미디어 — 일빵.">\n' +
  '  <meta name="twitter:image" content="https://ilbbang.com/assets/brand/apple-touch-icon.png">';

const TPL_SEO_TAGS =
  `${APPLE_ICON_TAG}` +
  '<meta name="description" content="일빵 — 웹 게임(Match 3·직소 퍼즐·동네 축구), 3D 둥근방, 댕댕이와 함께 앱, 일빵뮤직과 AI미디어를 한곳에서.">' +
  '<link rel="canonical" href="https://ilbbang.com/">';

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

  let html = fs.readFileSync(SRC, 'utf8');
  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  if (!manifest || typeof manifest !== 'object') throw new Error('manifest JSON 파싱 이상');

  const tplBlock = extractBlock(html, 'template');
  let tpl = JSON.parse(tplBlock.json);
  if (typeof tpl !== 'string') throw new Error('template JSON 파싱 이상');

  const headEnd = html.indexOf('</head>');
  if (headEnd < 0) throw new Error('외부 </head> 를 찾지 못했습니다');
  const outerHeadInit = html.slice(0, headEnd);
  const outerApplied = outerHeadInit.includes('<html lang="ko">') && outerHeadInit.includes(MARK);
  const tplApplied = tpl.includes(MARK);

  if (outerApplied && tplApplied) {
    console.log('이미 SEO 메타데이터 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('SEO 메타데이터 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  if (!tplApplied) {
    tpl = sub(tpl, 'template apple-touch-icon', APPLE_ICON_TAG, TPL_SEO_TAGS);
    html = html.slice(0, tplBlock.start) + jsonForScript(tpl) + html.slice(tplBlock.end);
  }
  if (!outerApplied) {
    const curHeadEnd = html.indexOf('</head>');
    let outerHead = html.slice(0, curHeadEnd);
    if (!outerHead.includes('<html lang="ko">')) {
      outerHead = sub(outerHead, 'outer <html>', OUTER_HTML_OLD, OUTER_HTML_NEW);
    }
    if (!outerHead.includes(MARK)) {
      outerHead = sub(outerHead, 'outer apple-touch-icon', APPLE_ICON_TAG, OUTER_SEO_TAGS);
    }
    html = outerHead + html.slice(curHeadEnd);
  }

  const checkMan = JSON.parse(extractBlock(html, 'manifest').json);
  if (!checkMan || typeof checkMan !== 'object') throw new Error('되읽기 검증 실패: manifest JSON 파싱 이상');
  const checkTpl = JSON.parse(extractBlock(html, 'template').json);
  if (typeof checkTpl !== 'string' || checkTpl.split(MARK).length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: template SEO 삽입 이상');
  }
  const finalOuterHead = html.slice(0, html.indexOf('</head>'));
  if (!finalOuterHead.includes('<html lang="ko">') || finalOuterHead.split(MARK).length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: outer <head> SEO 삽입 이상');
  }

  fs.writeFileSync(SRC, html, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 런처 SEO 메타데이터 및 lang="ko" 추가');
  console.log(`크기: ${Buffer.byteLength(html, 'utf8')} bytes`);
  console.log(`SHA-256 (일빵-런처-확정안.html): ${hSrc}`);
  console.log(`SHA-256 (index.html):           ${hOut}`);
}

main();
