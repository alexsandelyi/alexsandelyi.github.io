# 일빵 게임 런처 — 작업 지침

정적 사이트. GitHub Pages(`main` 브랜치 루트)로 배포된다.

- 기본 주소 https://alexsandelyi.github.io/ (저장소 `alexsandelyi/alexsandelyi.github.io`, 사용자 사이트)
- 커스텀 도메인 **ilbbang.com** — 루트 `CNAME` 파일로 지정. 아직 push 전이면 적용되지 않는다.

## 배포 전에 반드시 확인받는다

**`git push` 하기 전에 항상 사용자에게 물어본다.** 코드 수정과 로컬 커밋은 물어보지 않고 진행해도 된다.

저장소가 **Public** 이라 push 하면 사이트뿐 아니라 소스도 즉시 공개되고, 검색엔진 색인·CDN 캐시 때문에 되돌리기 어렵다. 한 번의 승인은 그 push 에만 적용되며 다음 작업으로 이어지지 않는다.

<!-- 이 파일은 참고용 컨텍스트이고 강제되지 않는다. 확실히 막으려면
     .claude/settings.json 의 permissions 로 git push 를 ask 처리해야 한다. -->

## 커스텀 도메인 ilbbang.com

루트 `CNAME` 파일(`ilbbang.com` 한 줄)이 도메인을 지정한다. **push 하기
전까지는 아무 효과가 없다.**

DNS 는 도메인 등록처에 걸어야 한다 (GitHub Pages 사용자 사이트 기준).

| 종류 | 이름 | 값 |
|---|---|---|
| A | `@` | `185.199.108.153` `185.199.109.153` `185.199.110.153` `185.199.111.153` |
| AAAA (선택) | `@` | `2606:50c0:8000::153` ~ `:8003::153` |
| CNAME | `www` | `alexsandelyi.github.io` |

**웹 UI 에서 도메인을 설정하지 않는다.** GitHub 이 `main` 에 CNAME 커밋을
직접 만들어 로컬과 갈라진다. 파일을 push 하면 Pages 가 알아서 읽는다.

전환할 때 빠뜨리기 쉬운 것:

1. **AdMob 콘솔의 개발자 사이트 주소를 `ilbbang.com` 으로 바꾼다.** 구글은
   그 주소에서 `/app-ads.txt` 를 크롤링한다. 안 바꾸면 인증이 풀린다.
2. 인증서가 발급된 뒤 Settings → Pages 에서 **Enforce HTTPS** 를 켠다.
3. 라이브에서 `/`, `/app-ads.txt`, `/games/soccer/` 응답 코드를 확인한다.

런타임 내비게이션·자산 경로는 상대경로(또는 `404.html`의 루트 기준 경로)로 동작하므로 도메인 변경 시에도 그대로 유지된다. SEO 메타데이터(`robots.txt`, `sitemap.xml`, `canonical`·OG 태그)만 `CNAME` 기준 `https://ilbbang.com`을 사용한다.

## 축구 게임은 완성 후 한 번에 공개한다

- `games/soccer/`의 개발 중간 상태는 원격 저장소나 공개 사이트에 올리지
  않는다.
- 기능 구현, 난이도 시뮬레이션, 반응형 레이아웃, 입력과 실제 플레이 검증을
  마칠 때까지 수정과 커밋은 로컬에만 보관한다.
- Public 저장소의 중간 작업 브랜치도 소스 공개에 해당하므로 원격으로
  push하지 않는다.
- 축구 게임과 런처 연결까지 최종 검증한 뒤 변경 내용과 검증 결과를
  사용자에게 보고하고, 해당 1회의 `git push`와 GitHub Pages 공개 승인을
  명시적으로 받은 경우에만 완성본을 한 번에 올린다.
- 사용자가 개발 도중 공개 방식을 명시적으로 변경하지 않는 한 이 원칙을
  유지한다.

## 파일 구조

| 경로 | 성격 |
|---|---|
| `index.html` | **생성 산출물**. 직접 편집하지 않는다 (아래 참조) |
| `일빵-런처-확정안.html` | 작업 원본. git 추적 제외 |
| `home.html` | 첫 접속(`/`) 및 로고 클릭 시 표시되는 반응형 파란 홈 Canvas + 7갈래 빅뱅 메뉴 허브(`assets/home/bigbang-spark.webp`) 페이지 |
| `intro.html` | 좌측 레일 책 아이콘(`#intro`) 클릭 시 표시되는 일빵 소개 페이지 |
| `aimedia.html` | 좌측 레일 AI미디어 아이콘(`#aimedia`) 클릭 시 표시되는 공식 SNS 계정 카드 허브 페이지 |
| `apps/petsdog/` | 좌측 레일 댕댕이와 함께 아이콘(`#petsdog`) 클릭 시 표시되는 Android 앱 홍보·APK 다운로드 페이지 (133.54 MB APK는 GitHub Releases 연동) |
| `music/` | 좌측 레일 일빵뮤직 아이콘(`#music`) 클릭 시 표시되는 FL Studio 자작곡 플레이어 틀 (`tracks.js` 연동) |
| `room/` | 좌측 레일 둥근방 아이콘(`#room`) 클릭 시 표시되는 3D 파란 돌벽 둥근방(2D 아바타 걷기) 페이지 (`three.module.min.js` 포함) |
| `assets/brand/logo.webp` | 런처 좌측 상단 일빵 브랜드 로고 (투명 배경 무손실 WebP) — 함께 배포해야 한다 |
| `assets/icons/` | 런처 좌측 레일·하단 탭바 에나멜 핀 WebP 아이콘 7개 (`game.webp`, `room.webp`, `petsdog.webp`, `music.webp`, `mv.webp`, `aimedia.webp`, `intro.webp`) — 함께 배포해야 한다 |
| `assets/home/bigbang-spark.webp` | `home.html` 7갈래 코스믹 빅뱅 네온 플라즈마 배경 오버레이 WebP |
| `assets/clickable-v2/` (2개: `game.webp`, `play.webp`) | `index.html` 이 상대경로로 참조 — 함께 배포해야 한다 |
| `assets/gameplay/soccer.webp`, `assets/texture/hanji.webp` | `index.html` 이 참조하는 축구 카드·한지 배경 WebP |
| `games/match3/menu/hero_match3.webp`, `games/jigsaw/menu/hero_jigsaw.webp` | 런처 매치 3·직소 퍼즐 카드용 (배경+로고 합성). soccer.webp 도 로고 합성본 — 원본은 git 이력 |
| `app-ads.txt` | AdMob 인증. **도메인 루트에 있어야 하므로 지우면 안 된다.** 도메인을 바꾸면 AdMob 콘솔의 개발자 사이트 주소도 함께 바꿔야 인증이 유지된다 |
| `CNAME` | 커스텀 도메인 `ilbbang.com`. **지우면 도메인이 조용히 풀린다** |
| `robots.txt`, `sitemap.xml`, `404.html` | 검색엔진 크롤링 안내(`ilbbang.com/sitemap.xml`), 공개 진입 URL 8종 사이트맵, GitHub Pages 404 안내 페이지 |
| `games/match3/` | 과일 친구 매치 3 게임 |
| `games/soccer/` | 동네 축구 11v11. 의존성 없는 Canvas 2D |
| `games/jigsaw/` | 50가지 견종 직소 퍼즐. 의존성 없는 HTML5 Canvas 2D |
| `games/soccer/js/` | 게임 코드 12개. 클래식 `<script src>` 로 순서대로 로드. 파일당 500줄 이하 |
| `games/soccer/assets/players.png` | 선수 스프라이트 시트 271칸(기존 포즈 15칸 + 이동 8방향×2프레임 + 액션 10종×8방향×3프레임). `tools/sprite-gen.py` 산출물 — 손으로 고치지 않는다 |
| `tools/sprite-src/` | 원본 일러스트와 방향·액션 프레임 소스. 저장소 밖 원본에 의존하지 않는다 |
| `games/soccer/CLAUDE.md` | 축구 작업 지침. **밸런스 기준선 수치와 스프라이트 실패 기록이 여기에만 있다** — 지우면 복원 불가 |
| `tools/` | 개발 도구. `soccer-sim.js` = 밸런스 측정, `sprite-gen.py` = 스프라이트 생성. 사이트 동작과 무관 |
| `tools/patches/` | 번들 재적용 패치(`patch-slim.js`, `patch-musicvideo.js`, `patch-game-stack.js`, `patch-intro.js`, `patch-jigsaw.js`, `patch-brand-logo.js`, `patch-home-book.js`, `patch-round-room.js`, `patch-ai-media.js`, `patch-petsdog.js`, `patch-music.js`, `patch-launcher-optimize.js`, `patch-nav-icons.js`, `patch-seo.js` 등). 대체·완료된 초기 패치 9종은 `tools/patches/legacy/`에 보관. **번들이 재생성되면 여기서 복구한다** |
| `tools/vendor/react-18.3.1/` | `patch-launcher-optimize.js`가 번들에 주입하는 React/ReactDOM 18.3.1 production UMD 빌드 (MIT 라이선스) |
| `tmp/` | 번들 추출물·스크린샷 등 버려도 되는 작업물. gitignore |
| `.nojekyll` | Jekyll 우회. 이게 없을 때 Pages 빌드가 실패한 이력이 있다 |

`index.html` 은 자립형이 **아니다**. React·디자인 시스템 JS 는 파일 안에 박혀 있지만 위 이미지 자산은 외부 참조다.

## index.html 을 고칠 때

`index.html` 은 `일빵-런처-확정안.html` 을 바이트 그대로 복사한 것이다. 원본을 고친 뒤 반드시 복사한다.

```bash
cp 일빵-런처-확정안.html index.html
```

**원본은 외부 도구가 재생성한다.** 2026-07-30 작업 중에만 두 번 통째로 바뀌었다(한 번은 웹폰트 278개가 시스템 폰트로 교체됨). 그래서:

- 손으로 쓴 코드를 번들 안에 넣으면 다음 재생성 때 사라진다. 새 기능은 `games/` 처럼 번들 밖에 독립 파일로 둔다.
- 번들을 고쳐야 하면 `tools/patches/patch-*.js` 스크립트로 만들어 재적용 가능하게 한다. **재생성 후에는 순서대로 다시 돌린다** — `patch-hanji.js`(테마) → `patch-musicvideo.js`(뮤직비디오) → `patch-game-stack.js`(게임 2단) → `patch-slim.js`(미사용 섹션·Babel 제거) → 이후 메뉴 패치들 → `patch-launcher-optimize.js`(React production·인라인 아이콘·홈/소개 상단바 숨김·접근성) → `patch-nav-icons.js`(레일 이미지 아이콘 7종) → `patch-seo.js`(`lang="ko"`·SEO 메타). 주요 패치는 `--check` 로 적용 여부를 알려준다.

  `tools/patches/legacy/` 아래 `patch-fonts` `patch-gamelink` `patch-responsive` `patch-splash` 등은 초기 적용 후 현재 원본에 이미 들어 있거나 이후 패치로 대체되어 보관용으로 옮겨둔 것이다. **`patch-fonts` 만은 예외로 조건 없이 다시 쓴다** — 내용은 같지만 mtime 이 바뀐다.

  경로는 스크립트 위치 기준(`__dirname/../..`)이라 어느 디렉터리에서 불러도 저장소 루트의 원본을 잡는다.
- 작업 시작 전 파일 크기·mtime 을 확인한다. 내가 쓰지 않았는데 바뀌어 있으면 사용자에게 먼저 알린다.

### 번들 구조와 함정

`index.html` 은 자체 압축 해제 번들이다. `<script type="__bundler/manifest">` 에 자산이 base64(일부 gzip), `<script type="__bundler/template">` 에 실제 페이지가 JSON 으로 들어 있다 (Babel 번들은 `patch-slim.js` 로 제거되어 일반 `<script>` 로 마운트한다).

다시 포장할 때 두 가지를 반드시 지킨다.

1. **`</` 를 이스케이프한다.** `JSON.stringify` 결과를 그대로 인라인 `<script>` 에 넣으면 템플릿 안의 `</script>` 에서 파서가 조기 종료해 번들이 깨진다. `.replace(/<\//g, '<\\u002F')` 로 처리한다.
2. **`Launcher.jsx` 구간만 치환한다.** 같은 번들에 `Draft1~5.jsx` 가 있고 Launcher 와 코드가 거의 같아서, 파일 전체로 문자열 치환하면 중복 매칭된다. 치환은 항상 매칭 건수를 확인하고 1건이 아니면 실패시킨다.

## 레이아웃

창 크기를 따르는 반응형. 브레이크포인트는 `1023px`(히어로 세로 스택), `767px`(좌측 레일 → 하단 탭바).

히어로는 `.ilb-hero` 가 3열 그리드다 — 미디어 / 1px 세로 룰 / 패널. **세로 룰(`::after`)에는 `grid-row:1` 을 반드시 준다.** 열만 지정하면 자동 배치가 1행으로 돌아가지 못해 2행으로 밀리고, 높이 0 짜리 둘째 행 + 행 간격 32px 이 카드 아래 빈 띠로 남는다(2026-08-12 에 이 증상으로 이미지와 카드 아래끝이 34px 어긋났다).

넓은 화면에서는 읽는 영역만 **1760px** 로 묶고 배경·레일·탭바는 창을 채운다. 안 묶으면 히어로가 16/9 로 계속 늘어난다(1920 에서 748px). 상한은 2026-08-05 에 1440 → 1760 으로 올렸다 — 1440 에서는 1920 화면의 좌우 여백이 194px 씩 남아 허전했다. 아주 없애지는 않는다: 미디어 높이가 440px 로 묶여 있어 초광폭에서 2.7:1 로 납작해진다.

본문·제목은 Google Fonts(`Noto Sans KR`, `Gowun Dodum`)와 시스템 한글 폰트(Apple SD Gothic Neo / 맑은 고딕) 폴백을 쓴다.

## 게임 (`games/soccer/`)

경기장은 실제 규격 105m × 68m 를 1m = 20단위로 옮긴 2100×1360. 물리·AI 는 항상 이 논리 좌표로 계산하고, 화면 크기·회전은 그리기와 입력 변환에서만 반영한다. 창 크기가 경기 결과를 바꾸지 않게 하려는 것이다.

세로 화면에서는 경기장을 90° 돌린다. 이때 **그리기만 돌리면 안 되고 입력 벡터도 같은 각도로 돌려야** 한다. 회전 변환의 `translate` 는 회전 *전* 좌표계에 적용되므로 필드 순서 `(x, y)` 그대로 써야 한다(뒤집어 써서 경기장이 화면 폭의 63% 만 채우는 버그가 있었다).

### 수치 측정은 사용자가 직접 한다 (2026-08-05)

**시뮬레이션 배치와 실측을 먼저 돌리지 않는다.** `soccer-sim.js -n ...`, `soccer-lab.js`, 브라우저에서 속도·정점·거리 표를 뽑는 일은 사용자 몫이다. 요청받았을 때만 돌리고, "측정해서 확인하겠다"고 제안하지 않는다.

계속하는 두 가지는 측정이 아니라 안전장치다.

- `node tools/soccer-sim.js --restamp` — `js/` 를 고치면 **필수**. 안 하면 브라우저가 옛 JS 를 쓰고, 배포 뒤에는 옛 JS 와 새 JS 가 섞인다.
- `node tools/soccer-sim.js --self-test` — 숫자를 뽑는 게 아니라 깨진 걸 잡는 통과/실패 검사.

측정하지 않았으면 **모른다고 적는다.** 값을 짐작해 "이 정도일 것"이라고 단정하지 않는다. 확인이 필요해 보이면 실행하지 말고 명령어와 볼 지점을 알려주고 넘긴다.

측정 도구는 그대로 둔다 — `soccer-sim.js -n 200` 이 `readHuman` 만 봇으로 갈아끼우고 실제 `step(1/60)` 을 돌린다. **30경기로는 판정할 수 없다** (95% 신뢰구간 ±18%p). 실측 기준선과 측정 조건은 `games/soccer/CLAUDE.md` 의 「밸런스 기준선」에 있다 — 설계 문서를 지우면서 그게 유일한 출처가 됐다.

**승률·득점 목표에 맞춘 상수 튜닝(재밸런싱)은 하지 않는다** — 별도의 사용자 지시다. 목표값(쉬움 80% / 보통 53% / 어려움 23%, 경기당 2~3골)은 참고값이지 강제값이 아니다.

## 검증

브라우저에서 실제로 확인한다. 코드만 읽고 "될 것"이라고 판단하지 않는다.

여기서 보는 것은 **도는지 / 보이는지**다. 속도·정점·거리 같은 수치를 뽑아 표로 만드는 것은 위의 「수치 측정은 사용자가 직접 한다」에 걸린다.

- 로컬: `python -m http.server 8899` 후 브라우저로 접속. 끝나면 프로세스를 정리한다.
- Playwright 창은 백그라운드라 `requestAnimationFrame` 이 초당 1회로 스로틀된다. 게임 검증은 rAF 에 의존하지 말고 `step(1/60)` 을 직접 반복 호출한다.
- 배포 후에는 라이브 URL 로 `/`, `/app-ads.txt`, `/games/soccer/` 응답 코드를 확인한다.
