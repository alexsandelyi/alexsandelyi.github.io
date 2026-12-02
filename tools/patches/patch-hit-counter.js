#!/usr/bin/env node
// 일빵 런처:
// __bundler/template 의 </body></html> 직전에 무가입 공용 방문 카운터 비콘(hits.sh)을 추가한다.
// - 화면에 보이지 않는 1x1 Image 요청으로 레이아웃·디자인을 바꾸지 않는다.
// - 운영 호스트(ilbbang.com, alexsandelyi.github.io)에서만 동작해 로컬 테스트가 수치를 올리지 않는다.
// - sessionStorage 로 브라우저 탭 세션당 1회만 집계한다.
//
//   node tools/patches/patch-hit-counter.js           # 원본에 적용하고 index.html 로 복사
//   node tools/patches/patch-hit-counter.js --check   # 적용 여부만 보고 종료

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, '일빵-런처-확정안.html');
const OUT = path.join(ROOT, 'index.html');

const COUNTER_MARK = 'data-ilb-hit-counter';
const COUNTER_SCRIPT =
  `<script ${COUNTER_MARK}>\n` +
  `(function(){try{var h=location.hostname;if(h!=='ilbbang.com'&&h!=='alexsandelyi.github.io')return;if(sessionStorage.getItem('ilb_hit_v1'))return;sessionStorage.setItem('ilb_hit_v1','1');var i=new Image();i.referrerPolicy='no-referrer';i.src='https://hits.sh/ilbbang.com.svg?view=today-total';}catch(e){}})();\n` +
  `</script>`;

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

  const html = fs.readFileSync(SRC, 'utf8');
  const manBlock = extractBlock(html, 'manifest');
  const manifest = JSON.parse(manBlock.json);
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('manifest JSON 파싱 이상');
  }

  const tplBlock = extractBlock(html, 'template');
  const tpl = JSON.parse(tplBlock.json);
  if (typeof tpl !== 'string') {
    throw new Error('template JSON 파싱 이상');
  }

  const applied = tpl.includes(COUNTER_MARK);
  if (applied) {
    console.log('이미 방문 카운터 비콘(hits.sh) 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('방문 카운터 비콘(hits.sh) 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  const nextTpl = sub(tpl, 'template </body></html>', '</body></html>', `${COUNTER_SCRIPT}\n</body></html>`);
  const nextHtml = html.slice(0, tplBlock.start) + jsonForScript(nextTpl) + html.slice(tplBlock.end);

  // 되읽기 검증: manifest 와 template 모두 JSON 정상 파싱 및 치환 확인
  const checkMan = JSON.parse(extractBlock(nextHtml, 'manifest').json);
  if (!checkMan || typeof checkMan !== 'object') {
    throw new Error('되읽기 검증 실패: manifest JSON 파싱 이상');
  }
  const checkTpl = JSON.parse(extractBlock(nextHtml, 'template').json);
  if (typeof checkTpl !== 'string' || checkTpl.split(COUNTER_MARK).length - 1 !== 1) {
    throw new Error('되읽기 검증 실패: template 카운터 스크립트 삽입 이상');
  }

  fs.writeFileSync(SRC, nextHtml, 'utf8');
  fs.copyFileSync(SRC, OUT);

  const hSrc = sha256(fs.readFileSync(SRC));
  const hOut = sha256(fs.readFileSync(OUT));
  if (hSrc !== hOut) throw new Error('동기화 검증 실패: 원본과 index.html 해시 불일치');

  console.log('적용 완료: 무가입 공용 방문 카운터 비콘(hits.sh) 추가');
  console.log(`크기: ${Buffer.byteLength(nextHtml, 'utf8')} bytes`);
  console.log(`SHA-256 (일빵-런처-확정안.html): ${hSrc}`);
  console.log(`SHA-256 (index.html):           ${hOut}`);
}

main();
