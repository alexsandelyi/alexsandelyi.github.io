/**
 * 일빵 Match 3 — Google Sheets 랭킹 API (Google Apps Script)
 *
 * 대상 스프레드시트:
 *   https://docs.google.com/spreadsheets/d/1X6oMTVkwF67yv7D0RmUx3PhuTMQeboATFLgPV6BK3H0/edit
 *
 * 설치 방법:
 *   1. 위 구글 시트에서 상단 메뉴 [확장 프로그램] → [Apps Script] 를 연다.
 *   2. 편집기(Code.gs)의 기존 내용을 모두 지우고 이 파일 전체를 붙여넣은 뒤 저장한다.
 *   3. 우측 상단 [배포] → [새 배포] → 유형: [웹 앱] 선택
 *      - 다음 사용자 권한으로 실행: 나
 *      - 액세스 권한이 있는 사용자: 모든 사용자
 *   4. [배포] 클릭 → 권한 승인 후 발급된 웹 앱 URL
 *      (https://script.google.com/macros/s/.../exec)을 복사해
 *      games/match3/leaderboard-config.js 의 MATCH3_LEADERBOARD_URL 에 넣는다.
 *
 * 규칙:
 *   - 같은 닉네임(대소문자 무시)은 최고 점수 1개만 유지한다.
 *   - 0점은 시트에 기록하지 않고 현재 순위표만 반환한다.
 *   - 브라우저는 CORS 사전요청(OPTIONS)을 피하기 위해 text/plain 으로 JSON 본문을 POST한다.
 */

var SPREADSHEET_ID = '1X6oMTVkwF67yv7D0RmUx3PhuTMQeboATFLgPV6BK3H0';
var SHEET_NAME = 'scores';
var HEADERS = ['nickname', 'score', 'stage', 'outcome', 'updated_at'];
var MAX_NICKNAME_LEN = 12;
var MAX_SCORE = 5000000;
var DEFAULT_LIMIT = 10;
var MAX_LIMIT = 50;

function getScoresSheet_() {
  var ss = null;
  try {
    ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (err) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  if (!ss) throw new Error('스프레드시트를 열 수 없습니다.');

  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function sanitizeNickname_(raw) {
  var s = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  // 스프레드시트 수식 인젝션 방지
  s = s.replace(/^[=+\-@]+/, '').trim();
  if (s.length > MAX_NICKNAME_LEN) {
    s = s.slice(0, MAX_NICKNAME_LEN).trim();
  }
  return s;
}

function normalizeKey_(nickname) {
  return nickname.toLowerCase();
}

function formatKst_(date) {
  return Utilities.formatDate(date, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}

function readAllEntries_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  var entries = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var nickname = sanitizeNickname_(row[0]);
    var score = Number(row[1]);
    var stage = Math.max(1, Math.min(6, Math.floor(Number(row[2]) || 1)));
    var outcome = String(row[3] || 'gameover');
    var updatedAt = row[4] instanceof Date ? formatKst_(row[4]) : String(row[4] || '');
    if (!nickname || !isFinite(score) || score < 0) continue;
    entries.push({
      rowIndex: i + 2,
      nickname: nickname,
      key: normalizeKey_(nickname),
      score: Math.floor(score),
      stage: stage,
      outcome: outcome === 'allclear' ? 'allclear' : 'gameover',
      updatedAt: updatedAt,
    });
  }
  return entries;
}

function sortEntries_(entries) {
  return entries.slice().sort(function (a, b) {
    if (b.score !== a.score) return b.score - a.score;
    if (b.stage !== a.stage) return b.stage - a.stage;
    if (a.updatedAt < b.updatedAt) return -1;
    if (a.updatedAt > b.updatedAt) return 1;
    return 0;
  });
}

function toPublicList_(sorted, limit) {
  var out = [];
  var n = Math.min(sorted.length, limit);
  for (var i = 0; i < n; i++) {
    var e = sorted[i];
    out.push({
      rank: i + 1,
      nickname: e.nickname,
      score: e.score,
      stage: e.stage,
      outcome: e.outcome,
      updatedAt: e.updatedAt,
    });
  }
  return out;
}

function findMyEntry_(sorted, nicknameKey) {
  if (!nicknameKey) return null;
  for (var i = 0; i < sorted.length; i++) {
    if (sorted[i].key === nicknameKey) {
      var e = sorted[i];
      return {
        rank: i + 1,
        nickname: e.nickname,
        score: e.score,
        stage: e.stage,
        outcome: e.outcome,
        updatedAt: e.updatedAt,
      };
    }
  }
  return null;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var limit = Math.max(1, Math.min(MAX_LIMIT, Math.floor(Number(params.limit) || DEFAULT_LIMIT)));
    var nick = sanitizeNickname_(params.nickname || '');
    var sheet = getScoresSheet_();
    var sorted = sortEntries_(readAllEntries_(sheet));
    return jsonResponse_({
      ok: true,
      top: toPublicList_(sorted, limit),
      totalPlayers: sorted.length,
      myEntry: nick ? findMyEntry_(sorted, normalizeKey_(nick)) : null,
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(rawBody);

    var nickname = sanitizeNickname_(payload.nickname);
    if (!nickname) {
      return jsonResponse_({ ok: false, error: '닉네임을 입력해 주세요.' });
    }

    var score = Math.floor(Number(payload.score));
    if (!isFinite(score) || score < 0 || score > MAX_SCORE) {
      return jsonResponse_({ ok: false, error: '올바르지 않은 점수입니다.' });
    }

    var stage = Math.max(1, Math.min(6, Math.floor(Number(payload.stage) || 1)));
    var outcome = payload.outcome === 'allclear' ? 'allclear' : 'gameover';
    var limit = Math.max(1, Math.min(MAX_LIMIT, Math.floor(Number(payload.limit) || DEFAULT_LIMIT)));
    var key = normalizeKey_(nickname);
    var nowStr = formatKst_(new Date());

    var sheet = getScoresSheet_();
    var entries = readAllEntries_(sheet);

    var existing = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].key === key) {
        existing = entries[i];
        break;
      }
    }

    var updated = false;
    var isNew = false;
    var skippedZero = false;
    var previousBest = existing ? existing.score : null;

    if (score <= 0) {
      skippedZero = true;
    } else if (!existing) {
      isNew = true;
      updated = true;
      var newRow = sheet.getLastRow() + 1;
      sheet.getRange(newRow, 1).setNumberFormat('@');
      sheet.getRange(newRow, 1, 1, HEADERS.length).setValues([[nickname, score, stage, outcome, nowStr]]);
      entries.push({
        rowIndex: newRow,
        nickname: nickname,
        key: key,
        score: score,
        stage: stage,
        outcome: outcome,
        updatedAt: nowStr,
      });
    } else if (score > existing.score || (score === existing.score && stage > existing.stage)) {
      updated = true;
      sheet.getRange(existing.rowIndex, 1).setNumberFormat('@');
      sheet.getRange(existing.rowIndex, 1, 1, HEADERS.length).setValues([[nickname, score, stage, outcome, nowStr]]);
      existing.nickname = nickname;
      existing.score = score;
      existing.stage = stage;
      existing.outcome = outcome;
      existing.updatedAt = nowStr;
    }

    var sorted = sortEntries_(entries);
    if (updated && sheet.getLastRow() > 2) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length)
        .sort([{ column: 2, ascending: false }, { column: 3, ascending: false }, { column: 5, ascending: true }]);
    }

    var myEntry = findMyEntry_(sorted, key);
    return jsonResponse_({
      ok: true,
      updated: updated,
      isNew: isNew,
      skippedZero: skippedZero,
      nickname: nickname,
      score: score,
      bestScore: myEntry ? myEntry.score : score,
      previousBest: previousBest,
      myRank: myEntry ? myEntry.rank : null,
      totalPlayers: sorted.length,
      myEntry: myEntry,
      top: toPublicList_(sorted, limit),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}
