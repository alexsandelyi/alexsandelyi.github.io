// 50 dog breed catalog and seeded PRNG matching IlBBangGames Jigsaw.
(function (global) {
  'use strict';

  const BREEDS = [
    { id: 'golden_retriever', name: '골든 리트리버' },
    { id: 'greyhound', name: '그레이하운드' },
    { id: 'neapolitan_mastiff', name: '나폴리탄 마스티프' },
    { id: 'norwich_terrier', name: '노리치 테리어' },
    { id: 'newfoundland', name: '뉴펀들랜드' },
    { id: 'dachshund', name: '닥스훈트' },
    { id: 'dalmatian', name: '달마시안' },
    { id: 'doberman_pinscher', name: '도베르만 핀셔' },
    { id: 'dogo_argentino', name: '도고 아르헨티노' },
    { id: 'labrador_retriever', name: '라브라도 리트리버' },
    { id: 'lhasa_apso', name: '라사압소' },
    { id: 'rottweiler', name: '로트와일러' },
    { id: 'maltese', name: '말티즈' },
    { id: 'manchester_terrier', name: '맨체스터 테리어' },
    { id: 'miniature_pinscher', name: '미니어처 핀셔' },
    { id: 'basset_hound', name: '바셋 하운드' },
    { id: 'bernese_mountain_dog', name: '버니즈 마운틴 독' },
    { id: 'bedlington_terrier', name: '베들링턴 테리어' },
    { id: 'belgian_sheepdog', name: '벨기에 쉽독' },
    { id: 'border_collie', name: '보더 콜리' },
    { id: 'boston_terrier', name: '보스턴 테리어' },
    { id: 'boxer', name: '복서' },
    { id: 'bulldog', name: '불독' },
    { id: 'bull_terrier', name: '불 테리어' },
    { id: 'beagle', name: '비글' },
    { id: 'bichon_frise', name: '비숑 프리제' },
    { id: 'samoyed', name: '사모예드' },
    { id: 'shar_pei', name: '샤르페이' },
    { id: 'saint_bernard', name: '세인트 버나드' },
    { id: 'shetland_sheepdog', name: '셔틀랜드 쉽독' },
    { id: 'schnauzer', name: '슈나우저' },
    { id: 'shiba_inu', name: '시바견' },
    { id: 'siberian_husky', name: '시베리안 허스키' },
    { id: 'shih_tzu', name: '시츄' },
    { id: 'silky_terrier', name: '실키 테리어' },
    { id: 'akita', name: '아키타견' },
    { id: 'afghan_hound', name: '아프간 하운드' },
    { id: 'alaskan_malamute', name: '알래스칸 말라뮤트' },
    { id: 'yorkshire_terrier', name: '요크셔 테리어' },
    { id: 'welsh_corgi', name: '웰시 코기' },
    { id: 'italian_greyhound', name: '이탈리안 그레이하운드' },
    { id: 'japanese_spitz', name: '재패니즈 스피츠' },
    { id: 'jindo', name: '진돗개' },
    { id: 'chow_chow', name: '차우차우' },
    { id: 'chihuahua', name: '치와와' },
    { id: 'cocker_spaniel', name: '코커 스패니얼' },
    { id: 'collie', name: '콜리' },
    { id: 'pug', name: '퍼그' },
    { id: 'pekingese', name: '페키니즈' },
    { id: 'pomeranian', name: '포메라니안' }
  ];

  const GRID_MODES = {
    GRID_32: { id: 'GRID_32', label: '32조각', rows: 8, cols: 4 },
    GRID_64: { id: 'GRID_64', label: '64조각', rows: 8, cols: 8 }
  };

  const DISPLAY_COLS = 6;

  // Deterministic 32-bit PRNG (Mulberry32) so save/load reproduces identical knob/slot patterns.
  function createRng(seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomSeed() {
    return ((Math.random() * 0xffffffff) >>> 0) || 1;
  }

  function breedImageUrl(breedId) {
    return 'assets/dogs/' + breedId + '.webp';
  }

  function findBreed(breedId) {
    return BREEDS.find(function (b) { return b.id === breedId; }) || BREEDS[0];
  }

  global.JigsawCatalog = {
    BREEDS: BREEDS,
    GRID_MODES: GRID_MODES,
    DISPLAY_COLS: DISPLAY_COLS,
    createRng: createRng,
    randomSeed: randomSeed,
    breedImageUrl: breedImageUrl,
    findBreed: findBreed
  };
})(window);
