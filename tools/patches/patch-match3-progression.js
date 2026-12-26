#!/usr/bin/env node
// Match 3 웹(GWT) 번들에 스테이지 1→6 순차 진행, 누적 스코어 유지,
// 스테이지 6 최종 클리어 버튼(다시하기/나가기) 및 stage/score/result 브리지를 적용한다.
//
//   node tools/patches/patch-match3-progression.js           # 패치 적용 및 구문/구조 검증
//   node tools/patches/patch-match3-progression.js --check   # 적용 여부만 확인

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const MATCH3_DIR = path.join(ROOT, 'games', 'match3', 'match3');
const NOCACHE_PATH = path.join(MATCH3_DIR, 'match3.nocache.js');
const CACHE_NAME = 'D684C78E9435389A6BD9F9C0B4B4B973.cache.js';
const CACHE_PATH = path.join(MATCH3_DIR, CACHE_NAME);

const MARK = 'this.v._runScore';

const REPLACEMENTS = [
  {
    label: 'ZPf cumulative score init',
    from: 'JPf(this);this.W=new VVf',
    to:
      'JPf(this);' +
      'this.N=this.v._runScore||0;' +
      'if(this.N>0&&this.B){this.B.e=this.N;this.B.v=this.N;this.B.p=this.N;this.B.D=0;!!this.B.r&&p$f(this.B.r,this.N)}' +
      'this.W=new VVf',
  },
  {
    label: 'IPf sync cumulative score',
    from: 'function IPf(a,b){a.N+=b;gTf(a.q,b);!!a.B&&vZf(a.B,a.N)}',
    to: "function IPf(a,b){a.N+=b;a.v._runScore=a.N;gTf(a.q,b);!!a.B&&vZf(a.B,a.N);e_f('score',''+a.N)}",
  },
  {
    label: 'OPf gameover finalized score & menu-only button',
    from: 'function OPf(a){var b,c,d;b=VYf(a.c)*100;c=a.g.Lb*100;d=(a.g.Lb-wWf(a.g)/2)*100;yZf(a.B,a.N,b,c,d,new DQf(a),new FQf)}',
    to:
      'function OPf(a){var b,c,d,o;' +
      "e_f('result',JSON.stringify({outcome:'gameover',stage:a.R,score:a.N,finalized:true}));" +
      'b=VYf(a.c)*100;c=a.g.Lb*100;d=(a.g.Lb-wWf(a.g)/2)*100;' +
      'o=new _Zf(a.B.u,a.B.t,a.B.C,a.B.q,new DZf(a.B.c));' +
      '$Zf(o,o.e.Q,a.N,b,c,d,ajf(Uif(YEf,1),ukg,520,0,[new h$f(o.e.t,o.e.s,new FQf)]))}',
  },
  {
    label: 'QPf stage clear (next-only) / stage 6 allclear (menu-only) & result event',
    from: 'function QPf(a){var b,c,d;b=VYf(a.c)*100;c=a.g.Lb*100;d=(a.g.Lb-wWf(a.g)/2)*100;xZf(a.B,a.N,b,c,d,new LQf(a),new NQf(a))}',
    to:
      'function QPf(a){var b,c,d,h=eRf(a.R),o;' +
      "e_f('result',JSON.stringify({outcome:h?'clear':'allclear',stage:a.R,score:a.N,finalized:!h}));" +
      'b=VYf(a.c)*100;c=a.g.Lb*100;d=(a.g.Lb-wWf(a.g)/2)*100;' +
      'o=new _Zf(a.B.u,a.B.t,a.B.C,a.B.q,new HZf(a.B.c));' +
      '$Zf(o,o.e.ab,a.N,b,c,d,ajf(Uif(YEf,1),ukg,520,0,[h?new h$f(o.e.w,o.e.v,new NQf(a)):new h$f(o.e.t,o.e.s,new FQf)]))}',
  },
  {
    label: 'RPf carry score to next stage',
    from: 'function RPf(a){eRf(a.R)?a.v.Rb(new RQf(a.v,a.R+1)):tNf(a.v)}',
    to:
      "function RPf(a){if(eRf(a.R)){a.v._runScore=a.N;e_f('stage',''+(a.R+1));a.v.Rb(new RQf(a.v,a.R+1))}else{a.v._runScore=0;tNf(a.v)}}",
  },
  {
    label: 'dQf emit stage and score on show',
    from: '_.Gc=function dQf(){uNf(this.v,true);Bf(gc,this.D)};',
    to: "_.Gc=function dQf(){e_f('stage',''+this.R);e_f('score',''+this.N);uNf(this.v,true);Bf(gc,this.D)};",
  },
  {
    label: 'tNf reset run score on restart',
    from: "function tNf(a){a.p?e_f(KJg,''):a.Rb(new RQf(a,a.n))}",
    to: "function tNf(a){a._runScore=0;a.p?e_f(KJg,''):a.Rb(new RQf(a,a.n))}",
  },
  {
    label: 'yRf award +10 score per leftover fruit eaten after satiety full',
    from: 'function yRf(a,b){if(a.i>0){a.i-=b;if(a.i>=0)return;b=-a.i;a.i=0}a.k+=b;a.k>1&&(a.k=1);if(a.k>=1&&!a.c&&!a.e){a.c=true;!!a.g&&C$f(a.g,1);!!a.n&&MPf(a.n.a);ZYf(a.a)}}',
    to:
      'function yRf(a,b){' +
      'if(a.c&&!a.e){if(a.n&&a.n.a){IPf(a.n.a,10);if(a.n.a.B&&a.n.a.B.o+a.n.a.B.a==0)a.n.a.B.v=a.n.a.N}return}' +
      'if(a.i>0){a.i-=b;if(a.i>=0)return;b=-a.i;a.i=0}a.k+=b;a.k>1&&(a.k=1);if(a.k>=1&&!a.c&&!a.e){a.c=true;!!a.g&&C$f(a.g,1);!!a.n&&MPf(a.n.a);ZYf(a.a)}}',
  },
];

const NOCACHE_TO = "Kb='.cache.js?v=6'";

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
  new Function(joined);
  for (const r of REPLACEMENTS) {
    if (!joined.includes(r.to)) {
      throw new Error(`검증 실패: [${r.label}] 적용 문자열을 찾지 못했습니다.`);
    }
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

  const cacheApplied = REPLACEMENTS.every(r => cacheSrc.includes(r.to));
  const nocacheApplied = nocacheSrc.includes(NOCACHE_TO);

  if (cacheApplied && nocacheApplied) {
    verifyCacheBundle(cacheSrc);
    console.log('이미 Match 3 스테이지 순차 진행·누적 스코어 패치가 적용돼 있습니다.');
    return;
  }
  if (check) {
    console.log('Match 3 스테이지 순차 진행·누적 스코어 패치가 아직 적용되지 않았습니다.');
    process.exitCode = 1;
    return;
  }

  if (!cacheApplied) {
    if (cacheSrc.includes(MARK)) {
      throw new Error('부분 적용된 상태입니다. 원본 캐시 파일에서 다시 적용해 주세요.');
    }
    for (const r of REPLACEMENTS) {
      cacheSrc = sub(cacheSrc, r.label, r.from, r.to);
    }
  }

  if (!nocacheApplied) {
    const m = nocacheSrc.match(/Kb='\.cache\.js(?:\?v=\d+)?'/);
    if (!m) throw new Error('match3.nocache.js 에서 Kb 캐시 확장자 정의를 찾지 못했습니다.');
    nocacheSrc = sub(nocacheSrc, 'match3.nocache.js', m[0], NOCACHE_TO);
  }

  verifyCacheBundle(cacheSrc);

  fs.writeFileSync(CACHE_PATH, cacheSrc, 'utf8');
  fs.writeFileSync(NOCACHE_PATH, nocacheSrc, 'utf8');

  verifyCacheBundle(fs.readFileSync(CACHE_PATH, 'utf8'));
  if (!fs.readFileSync(NOCACHE_PATH, 'utf8').includes(NOCACHE_TO)) {
    throw new Error('되읽기 검증 실패: match3.nocache.js 캐시 쿼리 미반영');
  }

  console.log('적용 완료: Match 3 스테이지 1→6 순차 진행, 누적 스코어 유지, 최종 클리어 버튼 및 결과 브리지');
}

main();
