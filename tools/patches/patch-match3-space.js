#!/usr/bin/env node
// Match 3 웹(GWT) 번들에 데스크탑 스페이스바 스프링 발사 브리지($wnd.setMatch3SpringKey)를 추가하고
// match3.nocache.js 의 캐시 버스팅 쿼리를 갱신한다.
//
//   node tools/patches/patch-match3-space.js           # 패치 적용 및 구문/구조 검증
//   node tools/patches/patch-match3-space.js --check   # 적용 여부만 확인

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const MATCH3_DIR = path.join(ROOT, 'games', 'match3', 'match3');
const NOCACHE_PATH = path.join(MATCH3_DIR, 'match3.nocache.js');
const CACHE_NAME = 'D684C78E9435389A6BD9F9C0B4B4B973.cache.js';
const CACHE_PATH = path.join(MATCH3_DIR, CACHE_NAME);

const MARK = 'setMatch3SpringKey';
const TARGET_FN = 'function $$f(c){var b=c;$wnd.setMatch3Paused=lhg(function(a){b.M1(!!a)})}';
const REPLACE_FN =
  'function $$f(c){' +
  'var b=c;' +
  'function g(){var q=b.n&&b.n.q;return (!b.a&&q instanceof ZPf&&!q.O&&(!q.d||!zRf(q.d))&&q.F&&q.F.j)?q.F:null;}' +
  'function r(f){var s=f&&f.j;if(!s)return;if(s._kH||s._kP||s._kR){s._kH=false;s._kP=false;s._kR=false;if(!s.f&&!s.g){s.e=false;xXf(s);}}}' +
  '$wnd.setMatch3Paused=lhg(function(a){var p=!!a;if(p){var q=b.n&&b.n.q;q instanceof ZPf&&q.F&&r(q.F);}b.M1(p);});' +
  '$wnd.setMatch3SpringKey=lhg(function(m){' +
    "if(m==='cancel'){var q=b.n&&b.n.q;q instanceof ZPf&&q.F&&r(q.F);return;}" +
    'var f=g(),s=f&&f.j;if(!s)return;' +
    'if((s._kP&&(!s.a||!s.a.sb||s.a.sb.i===0))||(s._kR&&(s.g||!s.e))){s._kH=false;s._kP=false;s._kR=false;}' +
    "if(m==='down'){" +
      'if(s.f||s._kH||s._kP||s._kR)return;' +
      'if(f.c||!f.e)return;' +
      'if(s.e&&!s.i)return;' +
      's._kH=true;s._kP=true;s._kR=false;s.e=true;s.g=false;s.i=false;mvb(s.a);' +
      'ivb(s.a,XDb(WDb(s.o/s.p,1,0.08,(Z7(),H7)),UDb({Rm:function(){' +
        's._kP=false;' +
        'if(s.f||!g()){s._kH=false;s._kR=false;return;}' +
        's.b=s.o;' +
        'if(!s._kH){s._kR=false;s.e=false;wXf(s);}' +
        'else{s._kR=true;}' +
      '}})));' +
    "}else if(m==='up'){" +
      'if(s.f){s._kH=false;s._kP=false;s._kR=false;return;}' +
      'if(!s._kH)return;' +
      's._kH=false;' +
      'if(s._kR&&!s.g&&s.e&&!f.c&&f.e){s._kR=false;s.e=false;wXf(s);}' +
      'else{s._kR=false;}' +
    '}' +
  '});' +
  '}';

const NOCACHE_RE = /Kb='\.cache\.js(?:\?v=(\d+))?'/;
const NOCACHE_MIN_V = 2;

function sub(src, label, from, to) {
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error(`[${label}] 매칭 ${n}건 (1건이어야 함)`);
  return src.split(from).join(to);
}

function verifyCacheBundle(raw) {
  let chunks = null;
  const loader = new Function('match3', raw);
  loader({ onScriptDownloaded(arr) { chunks = arr; } });
  if (!Array.isArray(chunks) || chunks.length === 0) {
    throw new Error('검증 실패: match3.onScriptDownloaded 청크를 추출하지 못했습니다.');
  }
  const joined = chunks.join('');
  // 구문 검증 (실행 없이 파싱만 확인)
  new Function(joined);
  if (joined.split(MARK).length - 1 !== 1) {
    throw new Error(`검증 실패: ${MARK} 삽입 건수가 1건이 아닙니다.`);
  }
}

function main() {
  const check = process.argv.includes('--check');

  if (!fs.existsSync(CACHE_PATH)) {
    throw new Error(`GWT 캐시 파일을 찾지 못했습니다: ${CACHE_PATH}`);
  }
  if (!fs.existsSync(NOCACHE_PATH)) {
    throw new Error(`GWT nocache 파일을 찾지 못했습니다: ${NOCACHE_PATH}`);
  }

  let cacheSrc = fs.readFileSync(CACHE_PATH, 'utf8');
  let nocacheSrc = fs.readFileSync(NOCACHE_PATH, 'utf8');

  const cacheApplied = cacheSrc.includes(REPLACE_FN);
  const nocacheMatch = nocacheSrc.match(NOCACHE_RE);
  const nocacheVer = nocacheMatch && nocacheMatch[1] ? Number(nocacheMatch[1]) : 0;
  const nocacheApplied = nocacheVer >= NOCACHE_MIN_V;

  if (cacheApplied && nocacheApplied) {
    verifyCacheBundle(cacheSrc);
    console.log('이미 Match 3 스페이스바 스프링 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('Match 3 스페이스바 스프링 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  if (!cacheApplied) {
    // 필요한 내부 심볼 존재 여부를 미리 확인
    for (const sym of ['function ZPf(', 'zRf(', 'xXf(', 'wXf(', 'mvb(', 'ivb(', 'XDb(', 'WDb(', 'UDb(']) {
      if (!cacheSrc.includes(sym)) {
        throw new Error(`필수 GWT 심볼을 찾지 못했습니다: ${sym}`);
      }
    }
    cacheSrc = sub(cacheSrc, CACHE_NAME, TARGET_FN, REPLACE_FN);
  }
  if (!nocacheApplied) {
    if (!nocacheMatch) throw new Error('match3.nocache.js 에서 Kb 캐시 확장자 정의를 찾지 못했습니다.');
    nocacheSrc = sub(nocacheSrc, 'match3.nocache.js', nocacheMatch[0], `Kb='.cache.js?v=${NOCACHE_MIN_V}'`);
  }

  verifyCacheBundle(cacheSrc);

  fs.writeFileSync(CACHE_PATH, cacheSrc, 'utf8');
  fs.writeFileSync(NOCACHE_PATH, nocacheSrc, 'utf8');

  // 되읽기 검증
  verifyCacheBundle(fs.readFileSync(CACHE_PATH, 'utf8'));
  const recheckMatch = fs.readFileSync(NOCACHE_PATH, 'utf8').match(NOCACHE_RE);
  if (!recheckMatch || Number(recheckMatch[1] || 0) < NOCACHE_MIN_V) {
    throw new Error('되읽기 검증 실패: match3.nocache.js 캐시 쿼리 미반영');
  }

  console.log('적용 완료: Match 3 스페이스바 스프링 브리지($wnd.setMatch3SpringKey) 및 캐시 쿼리 갱신');
}

main();
