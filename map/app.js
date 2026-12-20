/* 되살림순환지도 — 되살림공유연구소
   데이터: Google Sheets 지도 DB (내장 data.json + 실시간 시트 연동) */
(function () {
  'use strict';

  /* ── 설정 ───────────────────────────────────────────── */
  var SHEET_ID = '1DNQN3r1WgSHAlXG_jMWtM2So3SmTXPeaW5__95K-HoU';
  /* headers=0 — gviz 기본 헤더 추론이 전국 탭에서 열을 뭉개므로 끕니다(첫 행은 parseCSV에서 헤더로 사용) */
  var SHEET_URLS = {
    jb: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID +
        '/gviz/tq?tqx=out:csv&headers=0&sheet=' + encodeURIComponent('전북_순환지도'),
    national: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID +
        '/gviz/tq?tqx=out:csv&headers=0&sheet=' + encodeURIComponent('전국_업사이클링')
  };
  var REPORT_EMAIL = 'justicejeonju@gmail.com';
  /* 문의는 개인 전화번호 대신 카카오 채널 채팅으로 받습니다 */
  var KAKAO_CHAT = 'https://pf.kakao.com/_lpxlWn/chat';
  var ORG_NAME = '우산나무(되살림공유연구소)';
  /* 장소 제보: 구글 폼 (응답은 justicejeonju@gmail.com 계정에 쌓입니다) */
  var REQUEST_FORM = {
    action: 'https://docs.google.com/forms/d/e/1FAIpQLScrBcHK2pags7VjHNTMk2avumZw6CgNyIHW7CCk1tJnbJlkGw/formResponse',
    entries: {
      'entry.231781408':  'type',
      'entry.2039306981': 'region',
      'entry.588762687':  'cat',
      'entry.2086992851': 'name',
      'entry.1736977345': 'addr',
      'entry.607499978':  'contact',
      'entry.1583301065': 'memo'
    }
  };

  var CATS = {
    /* 2026-12-21 — 초록·노랑 계열로 통일(흰 실루엣 아이콘이 또렷하게 보이도록 진한 색 위주) */
    '업사이클링·새활용':   { color: '#1B5E3A' },   /* 진녹색 — 새활용 기업·비영리·협동조합 */
    '다회용기 대여':       { color: '#1E9E6A' },   /* 에메랄드 — 다회용기 대여·세척 (제로웨이스트와 다른 초록) */
    '수리·수선':           { color: '#BF7A10' },   /* 앰버·오커옐로 — 수리·수선·AS */
    '공유':                { color: '#D49B00' },   /* 골든옐로 — 공유·대여(우산나무 노란 포인트) */
    '제로웨이스트':        { color: '#2F9E44' },   /* 리프그린 — 제로웨이스트·리필 */
    '지속협·기관·단체':    { color: '#205047' },   /* 딥 틸그린 — 기관·센터·지속협 */
    '공공 새활용센터':     { color: '#264D3B' },   /* 다크포레스트 — 공공 새활용센터 */
    '협회·유관기관':       { color: '#2D6A4F' },   /* 보틀그린 — 협회·유관기관 */
    '친환경 제품·브랜드':  { color: '#5E8C31' },   /* 올리브·세이지 — 친환경 제품을 만드는 브랜드·기업 */
    '생태관광':            { color: '#9B8F20' },   /* 카키골드 — 생태·도보·공정여행 기획·운영(기타 계열) */
    '친환경 브랜드':       { color: '#5E8C31' },   /* 올리브 — 위 분류의 짧은 이름(같은 색) */
    /* ♻️ 무인회수기 탭(별도 rvms.json) — 초록 / 올리브 / 골든머스타드 3가지 */
    '페트병·캔 무인회수기': { color: '#2F9E44' }, /* 밝은 포레스트 그린 — 정상 운영 중인 페트병·캔 무인회수기 */
    '공병 무인회수기':      { color: '#5B8A2F' }, /* 올리브그린 — 빈용기(공병) 무인회수기 (자원순환보증금 앱) */
    '공병 반환수집소':      { color: '#C58B00' }  /* 골든 머스타드 — 수량 무제한·현금 즉시 지급 */
  };
  var LAYERS = {
    jb:       { title: '되살림순환지도',   center: [35.82, 127.14], zoom: 9, minZoom: 8,
                cats: ['업사이클링·새활용', '다회용기 대여', '수리·수선', '공유', '제로웨이스트', '생태관광', '지속협·기관·단체', '친환경 제품·브랜드'] },
    national: { title: '전국 업사이클링', center: [36.35, 127.8],  zoom: 7, minZoom: 7,
                cats: ['공공 새활용센터', '협회·유관기관', '업사이클링·새활용', '친환경 제품·브랜드'] },
    /* 세 번째 탭 — 전북·전국을 한 번에 보는 '친환경 브랜드' 모음 */
    eco:      { title: '친환경 브랜드', center: [36.1, 127.45], zoom: 7, minZoom: 7,
                cats: ['친환경 제품·브랜드'] },
    /* 네 번째 탭 — 무인회수기·공병 반환수집소 (기존 240곳 data.json과 섞지 않는 별도 rvms.json) */
    rvms:     { title: '무인회수기',       center: [35.8, 127.1],  zoom: 8, minZoom: 7,
                cats: ['페트병·캔 무인회수기', '공병 무인회수기', '공병 반환수집소'] }
  };

  /* 친환경 브랜드로 묶는 분류 이름(시트에 두 이름이 섞여 있어도 한 탭에 모읍니다) */
  var ECO_CATS = ['친환경 제품·브랜드', '친환경 브랜드'];
  function isEco(p) { return ECO_CATS.indexOf(p.cat) !== -1; }

  /* 같은 뜻으로 묶어 검색합니다(예: '수리'로도 '수선' 항목이 걸림) */
  var SYNONYMS = [
    ['수리', '수선'],
    ['새활용', '업사이클', '업사이클링', '리사이클', '리사이클링'],
    ['다회용기', '다회용컵', '다회용', '용기', '컵']
  ];
  function searchHit(hay, t) {
    var group = null;
    for (var i = 0; i < SYNONYMS.length; i++) {
      if (SYNONYMS[i].indexOf(t) !== -1) { group = SYNONYMS[i]; break; }
    }
    if (!group) return hay.indexOf(t) !== -1;
    for (var j = 0; j < group.length; j++) {
      if (hay.indexOf(group[j]) !== -1) return true;
    }
    return false;
  }

  /* ── 상태 ───────────────────────────────────────────── */
  var state = {
    layer: 'jb', cat: 'all', region: 'all', q: '', favOnly: false,
    openId: null,          // 지금 상세 카드가 열려 있는 장소 id
    suppressClose: false,
    popupAt: 0,
    userClosedAt: 0
  };
  var places = [];            // 현재 화면에 쓰는 전체 데이터 (기존 240곳 data.json + 시트)
  var rvmsPlaces = [];        // ♻️ 무인회수기 탭 전용 데이터 (별도 rvms.json — 기존 240곳과 완전히 분리)
  var rvmsLoaded = false;
  var rvmsLoading = null;
  var markers = [];           // { place, marker } (좌표 있는 장소만)
  var cluster = null;
  var directPins = null;      // 클러스터에 묶지 않고 바로 보여 주는 핀 레이어(소수 결과 · 클러스터 펼침)
  var spiderLegs = null;      // 겹친 핀을 부채꼴로 펼칠 때 실제 위치와 이어 주는 선
  var flatIds = {};           // 클러스터를 눌러 펼친 장소 id (필터·검색·탭을 바꾸면 비움)
  var fewMode = false;        // 지금 화면이 '소수 결과(≤ FEW_LIMIT) 각개 핀' 모드인지
  var spreadRecords = [];     // 부채꼴로 펼친 핀 기록(해제용)
  var FEW_LIMIT = 8;          // 이 수 이하로 걸리면 클러스터 숫자 대신 실제 핀+이름을 바로 표시
  var SPREAD_MIN_ZOOM = 13;   // 클러스터를 펼친 핀의 이름표·겹침 정리는 이 배율 이상에서
  var MIN_UNFOLD_ZOOM = 13;   // 클러스터를 눌러 펼칠 때 최소한 이 배율까지는 확대
  var spreadOffsets = {};     // 부채각로 펼친 핀의 화면 오프셋(라벨 겹침 판정용)
  var map = null;
  var ignoreHash = false;

  var $ = function (id) { return document.getElementById(id); };

  /* ── 즐겨찾기 (브라우저 localStorage에 저장 — 로그인·서버 불필요) ── */
  var FAV_KEY = 'usan-namu-favorites-v1';
  var favs = loadFavs();

  function loadFavs() {
    try {
      var raw = window.localStorage.getItem(FAV_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      var obj = {};
      if (Array.isArray(arr)) {
        arr.forEach(function (id) { if (typeof id === 'string' && id) obj[id] = 1; });
      }
      return obj;
    } catch (e) { return {}; }
  }
  function saveFavs() {
    try { window.localStorage.setItem(FAV_KEY, JSON.stringify(Object.keys(favs))); } catch (e) {}
  }
  function isFav(id) { return !!favs[id]; }
  function favCount() { return Object.keys(favs).length; }
  function favLabel(on) { return on ? '⭐ 즐겨찾기 저장됨' : '☆ 즐겨찾기 저장'; }

  function syncFavButtons(id) {
    var on = isFav(id);
    Array.prototype.forEach.call(document.querySelectorAll('[data-fav="' + id + '"]'), function (el) {
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
      el.textContent = el.classList.contains('fav-btn') ? favLabel(on) : (on ? '★' : '☆');
      el.title = on ? '즐겨찾기에서 빼기' : '즐겨찾기에 저장';
    });
  }

  function updateFavChip() {
    var chip = document.querySelector('[data-favfilter]');
    if (chip) {
      var n = chip.querySelector('.n');
      if (n) n.textContent = favCount();
      chip.setAttribute('aria-pressed', state.favOnly ? 'true' : 'false');
      chip.classList.toggle('is-active', state.favOnly);
    }
    var btn = $('btnFavCopy');
    if (btn) btn.hidden = !(state.favOnly && favCount() > 0);
  }

  function toggleFav(id) {
    if (!id) return;
    if (favs[id]) delete favs[id]; else favs[id] = 1;
    saveFavs();
    syncFavButtons(id);
    updateFavChip();
    if (state.favOnly) {
      closeDetail();         // 필터에서 빠져나가는 항목이므로 열려 있던 카드는 닫습니다
      render();
    }
  }

  function copyFavText() {
    var mine = places.filter(function (p) { return isFav(p.id); });
    mine.sort(function (a, b) {
      return (a.layer === b.layer) ? (a.no - b.no) : (a.layer === 'jb' ? -1 : 1);
    });
    if (!mine.length) return '';
    var lines = ['⭐ 내 즐겨찾기 — 되살림순환지도 (' + mine.length + '곳)', ''];
    mine.forEach(function (p, i) {
      lines.push((i + 1) + '. ' + p.name + (p.region ? ' [' + p.region + ']' : ''));
      if (p.addr) lines.push('   주소: ' + p.addr);
      if (p.tel && p.tel !== '확인 필요') lines.push('   전화: ' + p.tel);
      if (p.hours) lines.push('   운영: ' + p.hours);
    });
    lines.push('', '지도: https://usantree-revival-lab.github.io/usan-namu/map/', ORG_NAME);
    return lines.join('\n');
  }

  /* ── 유틸 ───────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function needsCheck(p) {
    var txt = [p.verified, p.note, p.tel, p.hours].join(' ');
    return /확인\s*필요|확인\s*안\s*됨|방문\s*전.*확인|운영\s*여부|거점\s*운영\s*확정은\s*미확인|운영시간\s*미확인/.test(txt);
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
  function catColor(c) { return (CATS[c] && CATS[c].color) || '#6b7280'; }
  function searchName(p) { return String(p.name).replace(/\s*\([^)]*\)\s*$/, '').trim() || p.name; }

  /* 이름표 글자: 너무 길면 줄입니다(꼬리 괄호는 CSS로도 잘리지 않게 미리 제거) */
  function labelText(name) {
    var s = String(name || '').replace(/\s*\([^)]*\)\s*$/, '').trim() || String(name || '');
    return s.length > 18 ? s.slice(0, 17).trim() + '…' : s;
  }

  function telHref(raw) {
    var first = String(raw || '').split('/')[0].trim();
    if (!/\d/.test(first)) return '';
    var digits = first.replace(/[^0-9+]/g, '');
    if (digits.replace(/\D/g, '').length < 7) return '';
    return 'tel:' + digits;
  }

  function homeHref(p) { return p.home || ''; }
  function homeLabel(p) {
    if (!p.home) return '';
    try {
      var u = new URL(p.home);
      var host = u.hostname.replace(/^www\./, '');
      return host + (u.pathname && u.pathname !== '/' ? u.pathname : '');
    } catch (e) { return p.home; }
  }

  function kakaoUrl(p) {
    if (p.lat === null || p.lng === null) {
      return 'https://map.kakao.com/link/search/' + encodeURIComponent(searchName(p));
    }
    return 'https://map.kakao.com/link/map/' + encodeURIComponent(searchName(p)) + ',' + p.lat + ',' + p.lng;
  }
  function naverUrl(p) {
    return 'https://map.naver.com/p/search/' + encodeURIComponent(searchName(p) + (p.region ? ' ' + p.region : ''));
  }

  /* ── CSV ────────────────────────────────────────────── */
  function parseCSV(text) {
    var rows = [], row = [], field = '', i = 0, inQ = false, c;
    text = String(text).replace(/^\uFEFF/, '');
    while (i < text.length) {
      c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"') { inQ = true; i++; continue; }
      if (c === ',') { row.push(field); field = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += c; i++;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  /* 시트 열 위치— 헤더 글자가 비어 오는 열이 있어(위도·경도·번호) 위치로도 읽습니다 */
  var COLS = {
    '번호': 0, '카테고리': 1, '권역/시군': 2, '이름': 3, '도로명주소': 4,
    '위도': 5, '경도': 6, '전화번호': 7, '운영시간': 8, '주요내용/품목': 9,
    '홈페이지/SNS': 10, '영업확인': 11, '비고': 12
  };

  function sheetRowsToPlaces(rows, layer) {
    if (!rows || rows.length < 2) return [];
    var head = rows[0].map(function (h) { return String(h).trim(); });
    var idx = {};
    head.forEach(function (h, i) { if (h) idx[h] = i; });
    /* headers=0으로 받으면 숫자 열의 머리글(번호·위도·경도)이 비어 옴 → 열 위치 방식으로 대체 */
    if (idx['이름'] == null || idx['위도'] == null || idx['경도'] == null || idx['번호'] == null) {
      idx = COLS;
    }

    var out = [];
    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      if (!row || !row.length) continue;
      var get = function (name) { var j = idx[name]; return (j == null || row[j] == null) ? '' : String(row[j]).trim(); };
      var lat = parseFloat(get('위도')), lng = parseFloat(get('경도'));
      var hasCoord = isFinite(lat) && isFinite(lng);
      if (!hasCoord && !get('이름')) continue;
      var rawHome = get('홈페이지/SNS');
      out.push({
        id: layer + '-' + (get('번호') || r),
        layer: layer,
        no: parseInt(get('번호'), 10) || r,
        cat: get('카테고리'),
        region: get('권역/시군'),
        name: get('이름'),
        addr: get('도로명주소'),
        lat: hasCoord ? lat : null,
        lng: hasCoord ? lng : null,
        tel: get('전화번호'),
        hours: get('운영시간'),
        desc: get('주요내용/품목'),
        home: homeFromRaw(rawHome),
        home_raw: rawHome,
        verified: get('영업확인'),
        note: get('비고')
      });
    }
    return out;
  }

  function homeFromRaw(raw) {
    raw = String(raw || '').trim();
    if (!raw) return '';
    var m = raw.match(/https?:\/\/\S+/);
    if (m) return m[0].replace(/[.,)]+$/, '');
    var ig = raw.toLowerCase().match(/instagram\s*@?([a-z0-9_.]+)/);
    if (ig) return 'https://www.instagram.com/' + ig[1].replace(/\.+$/, '');
    var first = raw.split(/\s*\/\s*/)[0].trim().split(/\s+/)[0];
    if (/^[A-Za-z0-9][A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(first)) return 'https://' + first;
    return '';
  }

  /* ── 지도 ───────────────────────────────────────────── */
  function initMap() {
    map = L.map('map', {
      center: LAYERS[state.layer].center,
      zoom: LAYERS[state.layer].zoom,
      zoomControl: true,
      worldCopyJump: true,
      closePopupOnClick: false   // 지도 클릭으로 닫는 것은 아래에서 직접, 탭 직후 오작동 없이 처리
    });
    var osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 기여자'
    });
    var esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: 'Tiles &copy; Esri'
    });
    osm.addTo(map);
    L.control.layers({ 'OpenStreetMap': osm, 'Esri 지도': esri }, null, { position: 'topright', collapsed: true }).addTo(map);
    map.attributionControl.setPrefix(false);
    window.__map = map;

    cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: false,   // 기본 '한 단계만 확대' 대신 unfoldCluster에서 한 번에 펼칩니다
      disableClusteringAtZoom: 15,
      maxClusterRadius: 46,
      spiderfyDistanceMultiplier: 1.25,
      iconCreateFunction: function (c) {
        return L.divIcon({
          html: '<div>' + c.getChildCount() + '</div>',
          className: 'marker-cluster',
          iconSize: L.point(38, 38)
        });
      }
    });
    map.addLayer(cluster);
    /* 클러스터에 묶이지 않고 바로 보여 주는 핀 레이어(소수 결과 · 클러스터 펼침) */
    spiderLegs = L.layerGroup().addTo(map);
    directPins = L.layerGroup().addTo(map);
    /* 클러스터 숫자를 누르면 그 안의 핀을 한 번에 펼칩니다(전북 큰 뭉치 포함) */
    cluster.on('clusterclick clusterkeypress', function (e) {
      if (e.type === 'clusterkeypress' && (!e.originalEvent || e.originalEvent.keyCode !== 13)) return;
      unfoldCluster(e.layer);
    });
    map.on('zoomend', function () { spreadFlatPins(); syncUnfoldLabels(); });

    L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
  }

  function openDetail(p) {
    var card = $('detailCard');
    if (!card || !p) return;
    state.openId = p.id;
    card.innerHTML =
      '<button type="button" class="detail-close" id="btnDetailClose" aria-label="상세 닫기">✕</button>' +
      popupHtml(p) +
      (p.lat === null ? '<p class="pop-note"><b>안내</b> 주소가 공개되지 않아 지도에 표시하지 못했습니다.</p>' : '');
    card.hidden = false;
    var closeBtn = $('btnDetailClose');
    if (closeBtn) closeBtn.addEventListener('click', closeDetail);
    markListItem(p.id);
    Array.prototype.forEach.call(document.querySelectorAll('.pin-wrap.is-open'), function (n) { n.classList.remove('is-open'); });
    var found = markers.filter(function (m) { return m.place.id === p.id; })[0];
    if (found && found.marker) {
      var icon = found.marker.getElement && found.marker.getElement();
      if (icon) icon.classList.add('is-open');
    }
  }

  function closeDetail() {
    state.openId = null;
    var card = $('detailCard');
    if (card) { card.hidden = true; card.innerHTML = ''; }
    Array.prototype.forEach.call(document.querySelectorAll('.item.is-open'), function (el) { el.classList.remove('is-open'); });
    Array.prototype.forEach.call(document.querySelectorAll('.pin-wrap.is-open'), function (el) { el.classList.remove('is-open'); });
  }

  /* 팝업이 열린 채로 목록을 볼 수 있는 화면인지 */
  function listOnScreen() {
    if (!window.matchMedia('(max-width:900px)').matches) return true;
    var panel = $('panel');
    return !!panel && panel.classList.contains('is-open');
  }

  /* ── 핀 실루엣 아이콘 ─────────────────────────────────
     카테고리 색 원형 배지 안에 들어가는 흰색 단색 SVG(24×24 뷰박스).
     분류만으로 애매한 곳(옷수선·우산·기관·병)은 이름·설명으로 한 번 더 나눕니다. */
  var PIN_ICONS = {
    umbrella: '<path d="M2.1 11.3C2.7 5.9 6.9 2 12 2s9.3 3.9 9.9 9.3A3.3 3.3 0 0 0 15.3 11.3A3.3 3.3 0 0 0 8.7 11.3A3.3 3.3 0 0 0 2.1 11.3Z"/><path d="M12 .9c.66 0 1.2.54 1.2 1.2v1.3h-2.4V2.1C10.8 1.44 11.34.9 12 .9z"/><path d="M12 12.2v6.4a2.5 2.5 0 0 1-5 0" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
    shirt: '<path d="M9.3 2.7 3.9 5.4c-.7.35-1 1.2-.66 1.9l1.6 3.05c.31.6 1.02.85 1.62.54l1.52-.76v8.97c0 .88.72 1.6 1.6 1.6h4.84c.88 0 1.6-.72 1.6-1.6v-8.97l1.52.76c.6.3 1.3.06 1.62-.54l1.6-3.05c.34-.7.04-1.55-.66-1.9L15 2.7c-.55 1.5-1.62 2.5-2.85 2.5S9.85 4.2 9.3 2.7z"/>',
    wrench: '<g transform="rotate(45 12 12)"><path d="M10.06 1.9A4.9 4.9 0 1 0 13.94 1.9L13.5 5.4A1.55 1.55 0 0 1 10.5 5.4Z"/><rect x="10.3" y="9.2" width="3.4" height="12" rx="1.7"/></g>',
    shoe: '<path d="M4.4 17V13c0-1 .3-2 1-2.8l1-1.1c.6-.7 1.5-1.1 2.4-1.1h.6c.7 0 1.4.2 2 .7l3.2 2.7c.6.5 1.3.9 2 1.1l2.2.7c1 .3 1.7 1.2 1.7 2.3V17z"/><rect x="2.6" y="18.2" width="19" height="2.9" rx="1.45"/>',
    bag: '<path d="M5.1 9h13.8c.95 0 1.75.66 1.93 1.6l1.24 7.9A2.1 2.1 0 0 1 20 21H4a2.1 2.1 0 0 1-2.07-2.5l1.24-7.9C3.35 9.66 4.15 9 5.1 9z"/><path d="M8.1 9.2V7.4a3.9 3.9 0 0 1 7.8 0v1.8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
    shop: '<path d="M6.2 8.4h11.6c.9 0 1.6.66 1.7 1.5l.9 8.3c.13 1.2-.83 2.3-2.04 2.3H5.64c-1.21 0-2.17-1.1-2.04-2.3l.9-8.3c.1-.84.8-1.5 1.7-1.5z"/><path d="M8.8 8.9V7.6a3.2 3.2 0 0 1 6.4 0v1.3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    pet: '<path fill-rule="evenodd" d="M10.2 1.6H13.8A.9.9 0 0 1 14.7 2.5V4.1A.9.9 0 0 1 13.8 5H13.4V6C13.4 6.5 13.6 6.9 13.9 7.2C15.4 8.6 16.6 10 16.6 12V19.2A2.4 2.4 0 0 1 14.2 21.6H9.8A2.4 2.4 0 0 1 7.4 19.2V12C7.4 10 8.6 8.6 10.1 7.2C10.4 6.9 10.6 6.5 10.6 6V5H10.2A.9.9 0 0 1 9.3 4.1V2.5A.9.9 0 0 1 10.2 1.6ZM9.3 12.5h5.4v1.05H9.3ZM9.3 15h5.4v1.05H9.3Z"/>',
    bottle: '<path d="M9.7 1.5H14.3C15 1.5 15.5 2.1 15.4 2.8L15 4.6C14.9 4.95 14.6 5.2 14.25 5.2H13.4V9.3C16.3 10.3 18.2 12.7 18.2 15.5C18.2 19.1 15.4 21.9 12 21.9C8.6 21.9 5.8 19.1 5.8 15.5C5.8 12.7 7.7 10.3 10.6 9.3V5.2H9.75C9.4 5.2 9.1 4.95 9 4.6L8.6 2.8C8.5 2.1 9 1.5 9.7 1.5Z"/>',
    building: '<path d="M12 1.8 21.8 7.3V9H2.2V7.3zM4.3 10.6H7.1V18H4.3zM10.6 10.6H13.4V18H10.6zM16.9 10.6H19.7V18H16.9zM2.6 19.2h18.8c.4 0 .7.3.7.7v1c0 .4-.3.7-.7.7H2.6c-.4 0-.7-.3-.7-.7v-1c0-.4.3-.7.7-.7z"/>',
    leaf: '<path d="M20.7 3.1C12.5 2.6 5.8 5.6 4 11.5c-1.2 3.9.2 7.6 2.6 8.9 2.6 1.4 6.2-.1 8.7-2.6 2.9-2.9 4.8-7.9 5.4-14.7z"/><path d="M3.2 21.4c.4-3.2 2.3-5.6 5.6-6.7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
    recycle: '<path d="M5.2 12a6.8 6.8 0 0 1 11.3-5.1" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M15.5 10.4H22.1L18.8 15.2Z"/><path d="M18.8 12a6.8 6.8 0 0 1-11.3 5.1" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M8.5 13.6H1.9L5.2 8.8Z"/>',
    box: '<path fill-rule="evenodd" d="M3.4 7.4 12 4.2l8.6 3.2v11.4c0 .9-.7 1.6-1.6 1.6H5c-.9 0-1.6-.7-1.6-1.6zm8-.6c.33 0 .6.27.6.6v7.3c0 .33-.27.6-.6.6s-.6-.27-.6-.6V7.4c0-.33.27-.6.6-.6z"/>',
    awning: '<path fill-rule="evenodd" d="M5.6 4.2h12.8c.4 0 .8.25.95.63l2.3 5.6c.2.5-.16 1.05-.7 1.05H2.95c-.54 0-.9-.55-.7-1.05l2.3-5.6c.15-.38.55-.63.95-.63zM4.4 12.2h15.2v8.1c0 .6-.5 1.1-1.1 1.1H5.5c-.6 0-1.1-.5-1.1-1.1zM9.4 14.2h5.2v3.6H9.4z"/>',
    bike: '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.6" cy="16.2" r="3.5"/><circle cx="18.4" cy="16.2" r="3.5"/><path d="M5.6 16.2 9.4 9.4h5.6l3.4 6.8M9.4 9.4l3.2 6.8H5.6M14.4 9.4l-1.5-2.8h3"/></g>',
    star: '<path d="M12 2.4l2.95 5.98 6.6.96-4.78 4.66 1.13 6.58L12 17.47 6.1 20.58l1.13-6.58L2.45 9.34l6.6-.96z"/>'
  };
  /* 분류별 기본 아이콘 */
  var CAT_ICON = {
    '업사이클링·새활용': 'recycle',
    '다회용기 대여': 'leaf',
    '수리·수선': 'wrench',
    '공유': 'box',
    '제로웨이스트': 'leaf',
    '지속협·기관·단체': 'building',
    '공공 새활용센터': 'building',
    '협회·유관기관': 'building',
    '친환경 제품·브랜드': 'shop',
    '친환경 브랜드': 'shop',
    '생태관광': 'leaf',
    '페트병·캔 무인회수기': 'pet',
    '공병 무인회수기': 'bottle',
    '공병 반환수집소': 'bottle'
  };
  function catIcon(c) { return CAT_ICON[c] || 'star'; }
  function iconSvg(kind) {
    var body = PIN_ICONS[kind] || PIN_ICONS.star;
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  function iconKind(p) {
    var cat = p.cat || '';
    var name = String(p.name || '');
    var desc = String(p.desc || p.tip || '');
    var text = name + ' ' + desc;
    var repair = cat === '수리·수선';

    /* 무인회수기 탭 — 페트병 / 유리병 */
    if (cat === '페트병·캔 무인회수기') return 'pet';
    if (cat === '공병 무인회수기' || cat === '공병 반환수집소') return 'bottle';
    /* 우산 — 공유우산 거점, 우산 수리·판매·공방 */
    if (/우산/.test(name)) return 'umbrella';
    /* 기관·센터·협회 */
    if (cat === '지속협·기관·단체' || cat === '협회·유관기관' || cat === '공공 새활용센터') return 'building';
    if (cat === '다회용기 대여') return 'leaf';
    /* 공유 — 공구·장난감·물품 대여, 공유공간, 공영자전거 */
    if (cat === '공유') {
      if (/공영자전거|자전거/.test(name)) return 'bike';
      if (/장난감|물품|나눔곳간/.test(name)) return 'box';
      if (/공구|해피하우스|연장도서관/.test(text)) return 'wrench';
      if (/다회용기|공유그릇/.test(text)) return 'leaf';
      if (/공유공간|문화공간|예술곳간/.test(name)) return 'awning';
      return 'box';
    }
    /* 업사이클링 분류 중 이름이 기관·센터 (예: 전주ESG센터) */
    if (cat === '업사이클링·새활용' && /(센터|협의회|협회|연구소|연구원|공단|연합|재단|복지관)/.test(name)) return 'building';
    /* 의류·기부재판매·세탁 */
    if (/아름다운가게|굿윌스토어|세탁/.test(name)) return 'shirt';
    /* 신발·구두 / 가죽·가방 / 옷 */
    if (/구두|신발|운동화|밑창/.test(name)) return 'shoe';
    if (/가죽복원|가죽밍크|어바웃리페어/.test(name)) return 'bag';
    if (/옷|의류/.test(name)) return 'shirt';
    /* 수리·수선은 설명으로 한 번 더 구분 */
    if (repair) {
      if (/의류|옷|리폼|침구|커튼|직물/.test(desc)) return 'shirt';
      if (/구두|신발|운동화|밑창/.test(desc)) return 'shoe';
      return 'wrench';
    }
    /* 업사이클링·제로웨이스트 쪽 옷·의류 교환·수선 거점 */
    if (/헌옷|폐의류|청바지|폐섬유/.test(name)) return 'shirt';
    if (/의류 교환|의류교환|수선모임|수선 워크숍|옷 맞춤|재활용 패션/.test(text)) return 'shirt';
    /* 제로웨이스트·생태관광·다회용기·리필 */
    if (cat === '제로웨이스트' || cat === '생태관광') return 'leaf';
    if (/다회용기|리필/.test(text)) return 'leaf';
    /* 플리마켓·장터·오픈스튜디오 */
    if (/플리마켓|마켓|장터|시장|오픈스튜디오/.test(name)) return 'awning';
    return catIcon(cat);
  }

  function pinIcon(p) {
    var kind = iconKind(p);
    return L.divIcon({
      className: 'pin-wrap pin-' + kind,
      html: '<span class="pin-b" style="background:' + catColor(p.cat) + '">' + iconSvg(kind) + '</span>',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      popupAnchor: [0, -14]
    });
  }

  function popupHtml(p) {
    var tel = telHref(p.tel);
    var rows = [];
    if (p.addr) rows.push('<dt>주소</dt><dd>' + esc(p.addr) + '</dd>');
    if (p.tel) {
      var telHtml = p.tel.indexOf('카카오') !== -1
        ? '<a href="' + KAKAO_CHAT_URL + '" target="_blank" rel="noopener">' + esc(p.tel) + '</a>'
        : (tel ? '<a href="' + tel + '">' + esc(p.tel) + '</a>' : esc(p.tel));
      rows.push('<dt>전화</dt><dd>' + telHtml + '</dd>');
    }
    if (p.hours) rows.push('<dt>운영</dt><dd>' + esc(p.hours) + '</dd>');
    if (p.desc) rows.push('<dt>품목</dt><dd>' + esc(p.desc) + '</dd>');
    /* ♻️ 무인회수기 전용 줄 — 가동 상태 · 이용 팁 · 출처 링크 */
    if (p.status) rows.push('<dt>가동</dt><dd><span class="rvms-on">● ' + esc(p.status) + '</span>' + (p.checked ? ' · ' + esc(p.checked) + ' 확인' : '') + '</dd>');
    if (p.tip) rows.push('<dt>이용 팁</dt><dd>' + esc(p.tip) + '</dd>');
    if (p.source) rows.push('<dt>출처</dt><dd><a href="' + esc(p.source) + '" target="_blank" rel="noopener">' + esc(p.source_name || '원문 보기') + ' ↗</a></dd>');
    if (p.home) rows.push('<dt>홈피</dt><dd><a href="' + esc(p.home) + '" target="_blank" rel="noopener">' + esc(homeLabel(p)) + '</a></dd>');

    var note = [];
    if (p.verified) note.push('확인: ' + esc(p.verified));
    if (p.note) note.push(esc(p.note));
    var warnBox = needsCheck(p)
      ? '<div class="pop-warn">📞 운영 여부나 위치가 바뀌었을 수 있어요. 방문 전 전화로 먼저 확인해 보세요.</div>'
      : '';

    return '<div class="pop">' +
      '<div class="pop-top"><span class="badge" style="background:' + catColor(p.cat) + '">' + esc(p.cat) + '</span>' +
      (p.region ? '<span class="badge" style="background:#eef2ec;color:#2b5c4b">' + esc(p.region) + '</span>' : '') + '</div>' +
      '<h3>' + esc(p.name) + '</h3>' +
      warnBox +
      (rows.length ? '<dl>' + rows.join('') + '</dl>' : '') +
      '<button type="button" class="fav-btn' + (isFav(p.id) ? ' is-on' : '') + '" data-fav="' + esc(p.id) + '" aria-pressed="' + (isFav(p.id) ? 'true' : 'false') + '" title="' + (isFav(p.id) ? '즐겨찾기에서 빼기' : '즐겨찾기에 저장') + '">' + favLabel(isFav(p.id)) + '</button>' +
      '<div class="pop-actions">' +
        '<a class="kakao" href="' + kakaoUrl(p) + '" target="_blank" rel="noopener">카카오맵</a>' +
        '<a class="naver" href="' + naverUrl(p) + '" target="_blank" rel="noopener">네이버지도</a>' +
      '</div>' +
      (note.length ? '<p class="pop-note"><b>출처·메모</b> ' + note.join(' · ') + '</p>' : '') +
      '</div>';
  }

  /* ── 필터 & 렌더 ─────────────────────────────────────── */
  function layerPlaces() {
    if (state.layer === 'rvms') return rvmsPlaces;
    if (state.layer === 'eco') return places.filter(isEco);
    return places.filter(function (p) { return p.layer === state.layer; });
  }

  function filtered() {
    var tokens = String(state.q || '').trim().split(/\s+/).map(norm).filter(Boolean);
    return layerPlaces().filter(function (p) {
      if (state.favOnly && !isFav(p.id)) return false;
      if (state.region !== 'all' && p.region !== state.region) return false;
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (!tokens.length) return true;
      var hay = norm([p.name, p.region, p.cat, p.desc, p.addr, p.note, p.hours, p.tip, p.status, p.source_name].join(' '));
      return tokens.every(function (t) { return searchHit(hay, t); });
    });
  }

  function renderRegions() {
    var sel = $('regionSelect');
    if (!sel) return;
    var pool = layerPlaces();
    var counts = {};
    pool.forEach(function (p) {
      if (p.region) counts[p.region] = (counts[p.region] || 0) + 1;
    });
    var regions = Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b, 'ko');
    });
    var html = '<option value="all">전체 지역</option>';
    regions.forEach(function (r) {
      var label = r.replace(/^전북\s+/, '');
      html += '<option value="' + esc(r) + '">' + esc(label) + ' (' + counts[r] + ')</option>';
    });
    sel.innerHTML = html;
    sel.value = counts[state.region] ? state.region : 'all';
    if (sel.value === 'all') state.region = 'all';
  }

  function renderChips() {
    var box = $('chips');
    var pool = layerPlaces();
    var counts = {};
    pool.forEach(function (p) { counts[p.cat] = (counts[p.cat] || 0) + 1; });
    var cats = LAYERS[state.layer].cats.filter(function (c) { return counts[c]; });
    Object.keys(counts).forEach(function (c) { if (cats.indexOf(c) === -1) cats.push(c); });

    var html = '<button type="button" class="chip chip-fav' + (state.favOnly ? ' is-active' : '') + '" data-favfilter="1" aria-pressed="' + (state.favOnly ? 'true' : 'false') + '">' +
               '<span class="dot" style="background:#f6c445"></span>⭐ 즐겨찾기 <span class="n">' + favCount() + '</span></button>';
    html += '<button type="button" class="chip' + (state.cat === 'all' ? ' is-active' : '') + '" data-cat="all">' +
            '<span class="dot" style="background:linear-gradient(135deg,#1B5E3A,#D49B00)"></span>전체</button>';
    cats.forEach(function (c) {
      html += '<button type="button" class="chip' + (state.cat === c ? ' is-active' : '') + '" data-cat="' + esc(c) + '">' +
              '<span class="dot badge-dot" style="background:' + catColor(c) + '">' + iconSvg(catIcon(c)) + '</span>' + esc(c) +
              ' <span class="n">' + counts[c] + '</span></button>';
    });
    box.innerHTML = html;
  }

  /* 가까이 붙은 소수 핀은 이름표를 위/아래로 번갈아 달아 겹침을 줄입니다 */
  function fewLabelDir(placed, p) {
    for (var i = 0; i < placed.length; i++) {
      if (Math.abs(placed[i].lat - p.lat) < 0.012 && Math.abs(placed[i].lng - p.lng) < 0.012 && placed[i].dir === 'bottom') return 'top';
    }
    return 'bottom';
  }

  function renderMarkers(list) {
    if (!cluster) return;
    var keepId = state.openId;
    resetSpread();
    cluster.clearLayers();
    if (directPins) directPins.clearLayers();
    markers = [];
    var pinned = list.filter(function (p) { return p.lat !== null && p.lng !== null; });
    fewMode = pinned.length > 0 && pinned.length <= FEW_LIMIT;
    var placedFew = [];
    list.forEach(function (p) {
      if (p.lat === null || p.lng === null) return;
      var marker = L.marker([p.lat, p.lng], { icon: pinIcon(p), title: p.name, riseOnHover: true });
      marker._placeId = p.id;
      var unfolded = !fewMode && !!flatIds[p.id];
      var direct = fewMode || unfolded;
      marker._directPin = direct;
      marker._unfolded = unfolded;
      // 핀 아래에 장소명 이름표를 붙입니다(클러스터 안에 묶인 동안은 보이지 않음).
      // interactive:false — 이름표가 핀 클릭을 가로막지 않습니다.
      if (fewMode) {
        var dir = fewLabelDir(placedFew, p);
        placedFew.push({ lat: p.lat, lng: p.lng, dir: dir });
        marker.bindTooltip(labelText(p.name), {
          permanent: true,
          direction: dir,
          offset: dir === 'top' ? [0, -1] : [0, 1],
          className: 'pin-label pin-label-few',
          interactive: false
        });
      } else {
        marker.bindTooltip(labelText(p.name), {
          permanent: true,
          direction: 'bottom',
          offset: [0, 1],
          className: 'pin-label' + (unfolded ? ' pin-label-unfold' : ''),
          interactive: false
        });
      }
      marker.on('click', function () { openDetail(p); });
      if (direct) directPins.addLayer(marker);
      else cluster.addLayer(marker);
      markers.push({ place: p, marker: marker });
    });
    if (keepId) {
      var again = markers.filter(function (m) { return m.place.id === keepId; })[0];
      if (again) {
        var icon = again.marker.getElement && again.marker.getElement();
        if (icon) icon.classList.add('is-open');
        markListItem(keepId);
      }
    }
    spreadFlatPins();
    syncUnfoldLabels();
  }

  /* ── 클러스터 한 번에 펼치기 ───────────────────────────
     클러스터 숫자를 누르면 그 안의 핀을 클러스터에서 빼내 실제 핀·이름표로 바로 보여 주고,
     그 핀들이 화면에 들어오도록 지도를 옮깁니다. '전체'·큰 묶음도 클릭하면 모두 펼쳐집니다. */
  /* 마커가 가장 몰린 곳(중심) — 넓게 퍼진 큰 클러스터를 펼칠 때 화면의 초점 */
  function denseCenter(pts, zoom) {
    if (pts.length < 3) return L.latLngBounds(pts).getCenter();
    var proj = pts.map(function (ll) { return map.project(L.latLng(ll[0], ll[1]), zoom); });
    var best = 0, bestN = -1;
    for (var i = 0; i < proj.length; i++) {
      var n = 0;
      for (var j = 0; j < proj.length; j++) {
        if (Math.abs(proj[i].x - proj[j].x) < 160 && Math.abs(proj[i].y - proj[j].y) < 160) n++;
      }
      if (n > bestN) { bestN = n; best = i; }
    }
    return L.latLng(pts[best][0], pts[best][1]);
  }

  function unfoldCluster(c) {
    if (!c || !c.getAllChildMarkers) return;
    var kids = c.getAllChildMarkers();
    if (!kids.length) return;
    var pts = [];
    kids.forEach(function (m) {
      if (m._placeId) flatIds[m._placeId] = 1;
      var ll = m.getLatLng();
      pts.push([ll.lat, ll.lng]);
    });
    renderMarkers(filtered());
    var bounds = L.latLngBounds(pts);
    var pad = 46;
    var fitZ = Math.min(15, map.getBoundsZoom(bounds, false, L.point(pad, pad)));
    var curZ = map.getZoom();
    var target = Math.min(15, Math.max(fitZ, MIN_UNFOLD_ZOOM));
    if (target <= curZ) target = Math.min(15, curZ + 1);   // 화면을 덮는 큰 묶음도 반드시 한 단계는 더 가까이
    if (target > fitZ) {
      // 범위가 넓어 한 화면에 다 담기지 않는 묶음(예: 전북 전체 132)은 가장 밀집한 곳을 중심으로 확대
      map.setView(denseCenter(pts, target), target, { animate: true });
    } else {
      map.fitBounds(bounds, { padding: [pad, pad], maxZoom: 15, animate: true });
    }
  }

  /* 펼친 핀의 이름표: 충분히 확대했을 때만, 그리고 이미 놓은 이름표와 겹치지 않는 것만 보여 줍니다 */
  function syncUnfoldLabels() {
    if (!map) return;
    var showAll = map.getZoom() >= SPREAD_MIN_ZOOM;
    var boxes = [];
    markers.forEach(function (m) {
      if (!m.marker._unfolded) return;
      var tt = m.marker.getTooltip && m.marker.getTooltip();
      var el = tt && tt._container;
      if (!el) return;
      if (!showAll) { el.classList.add('pin-label-off'); return; }
      var text = labelText(m.place.name);
      var w = Math.min(260, text.length * 11.5 + 20), h = 22;
      var pt = map.latLngToLayerPoint([m.place.lat, m.place.lng]);
      var off = spreadOffsets[m.marker._leaflet_id] || [0, 0];
      var x = pt.x + off[0], y = pt.y + off[1];
      var box = { l: x - w / 2, r: x + w / 2, t: y + 14, b: y + 14 + h };
      var hit = false;
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        if (!(box.r < b.l || box.l > b.r || box.b < b.t || box.t > b.b)) { hit = true; break; }
      }
      if (hit) el.classList.add('pin-label-off');
      else { el.classList.remove('pin-label-off'); boxes.push(box); }
    });
  }

  /* 가까이 겹친 핀(클러스터 없이 놓인 핀)을 부채꼴로 펼칩니다 — 작은 spiderfy */
  function resetSpread() {
    spreadRecords.forEach(function (r) {
      var icon = r.marker.getElement && r.marker.getElement();
      var pin = icon && icon.querySelector('.pin-b');
      if (pin) { pin.style.removeProperty('--sx'); pin.style.removeProperty('--sy'); }
      if (r.tooltip && r.tooltip.style) { r.tooltip.style.marginLeft = ''; r.tooltip.style.marginTop = ''; }
    });
    spreadRecords = [];
    spreadOffsets = {};
    if (spiderLegs) spiderLegs.clearLayers();
  }

  function applySpread(marker, dx, dy, place) {
    var icon = marker.getElement && marker.getElement();
    if (!icon) return;
    var pin = icon.querySelector('.pin-b');
    if (pin) { pin.style.setProperty('--sx', dx + 'px'); pin.style.setProperty('--sy', dy + 'px'); }
    var tt = marker.getTooltip && marker.getTooltip();
    var tc = tt && tt._container;
    if (tc) { tc.style.marginLeft = dx + 'px'; tc.style.marginTop = dy + 'px'; }
    if (spiderLegs) {
      var from = map.latLngToContainerPoint([place.lat, place.lng]);
      var to = L.point(from.x + dx, from.y + dy);
      spiderLegs.addLayer(L.polyline([map.containerPointToLatLng(from), map.containerPointToLatLng(to)], {
        color: '#1B5E3A', weight: 1.6, opacity: .55, interactive: false
      }));
    }
    spreadRecords.push({ marker: marker, tooltip: tc || null });
    spreadOffsets[marker._leaflet_id] = [dx, dy];
  }

  function spreadFlatPins() {
    resetSpread();
    if (!map) return;
    var zoom = map.getZoom();
    if (!fewMode && zoom < SPREAD_MIN_ZOOM) return;   // 멀리서 펼친 핀은 그대로 두고, 확대하면 정리
    var flat = markers.filter(function (m) { return m.marker._directPin; });
    if (flat.length < 2) return;
    var pts = flat.map(function (m) {
      return { m: m, pt: map.latLngToLayerPoint([m.place.lat, m.place.lng]) };
    });
    var used = {};
    for (var i = 0; i < pts.length; i++) {
      if (used[i]) continue;
      var group = [i];
      used[i] = true;
      for (var j = i + 1; j < pts.length; j++) {
        if (used[j]) continue;
        if (pts[i].pt.distanceTo(pts[j].pt) < 26) { used[j] = true; group.push(j); }
      }
      if (group.length < 2 || group.length > 12) continue;   // 너무 많은 무리는 확대해서 보도록 그대로 둠
      var cx = 0, cy = 0;
      group.forEach(function (k) { cx += pts[k].pt.x; cy += pts[k].pt.y; });
      cx /= group.length; cy /= group.length;
      var R = Math.min(72, Math.max(24, 9 * group.length));
      group.forEach(function (k, idx) {
        var ang = -Math.PI / 2 + (2 * Math.PI * idx) / group.length;
        var dx = Math.round(cx + R * Math.cos(ang) - pts[k].pt.x);
        var dy = Math.round(cy + R * Math.sin(ang) - pts[k].pt.y);
        applySpread(pts[k].m.marker, dx, dy, pts[k].m.place);
      });
    }
  }

  function renderList(list) {
    var ul = $('list');
    var html = '';
    list.forEach(function (p) {
      html += '<li class="item" data-id="' + esc(p.id) + '" tabindex="0" role="button">' +
        '<span class="item-dot badge-dot" style="background:' + catColor(p.cat) + '">' + iconSvg(iconKind(p)) + '</span>' +
        '<div class="item-body">' +
          '<span class="item-name">' + esc(p.name) + '</span>' +
          '<p class="item-sub">' + esc([p.region, p.desc || p.tip].filter(Boolean).join(' · ')) + '</p>' +
          '<span class="item-tag">' + esc(p.cat) + '</span>' +
          (needsCheck(p) ? '<span class="item-tag warn">방문 전 확인</span>' : '') +
          (p.lat === null ? '<span class="item-tag warn">위치 미확인</span>' : '') +
        '</div>' +
        '<button type="button" class="item-fav' + (isFav(p.id) ? ' is-on' : '') + '" data-fav="' + esc(p.id) + '" aria-pressed="' + (isFav(p.id) ? 'true' : 'false') + '" title="' + (isFav(p.id) ? '즐겨찾기에서 빼기' : '즐겨찾기에 저장') + '">' + (isFav(p.id) ? '★' : '☆') + '</button>' +
        '</li>';
    });
    ul.innerHTML = html;
    $('emptyMsg').hidden = list.length > 0;
    if (!list.length) {
      $('emptyMsg').innerHTML = state.favOnly
        ? '아직 즐겨찾기한 곳이 없습니다.<br>팝업이나 목록의 ☆를 눌러 저장해 보세요.'
        : '조건에 맞는 곳이 없습니다.<br>다른 검색어나 카테고리를 눌러 보세요.';
    }
  }

  function render() {
    flatIds = {};          // 필터·검색·탭이 바뀌면 클러스터 펼침 상태를 초기화
    var list = filtered();
    renderRegions();
    renderChips();
    renderList(list);
    renderMarkers(list);
    renderCounts();
  }

  /* 마커는 그대로 두고 숫자·제목만 갱신합니다 */
  function renderCounts() {
    var list = filtered();
    var total = layerPlaces().length;
    $('resultCount').textContent = list.length === total
      ? '핀을 누르면 상세 정보·길찾기가 열려요'
      : list.length + '곳 표시 중 (전체 ' + total + '곳)';
    $('panelTitle').textContent = LAYERS[state.layer].title;
    $('cnt-jb').textContent = places.filter(function (p) { return p.layer === 'jb'; }).length || '–';
    $('cnt-national').textContent = places.filter(function (p) { return p.layer === 'national'; }).length || '–';
    var ecoN = $('cnt-eco');
    if (ecoN) ecoN.textContent = places.filter(isEco).length || '–';
    var rvmsN = $('cnt-rvms');
    if (rvmsN) rvmsN.textContent = rvmsPlaces.length || '–';
    updateFavChip();
  }

  /* ── ♻️ 무인회수기 탭 (별도 rvms.json — 탭을 눌렀을 때만 화면에 표시) ── */
  function syncRvmsUI() {
    var on = state.layer === 'rvms';
    var notice = $('rvmsNotice');
    if (notice) notice.hidden = !on;
    var clothes = $('clothesBox');
    if (clothes) {
      clothes.hidden = !on;
      if (on && clothes.dataset.inited !== '1') {
        clothes.dataset.inited = '1';
        clothes.open = !window.matchMedia('(max-width:900px)').matches;   // PC는 펼쳐서, 모바일은 접어서 시작
      }
    }
  }

  function loadRvms() {
    if (rvmsLoaded) return Promise.resolve(true);
    if (rvmsLoading) return rvmsLoading;
    rvmsLoading = fetch('rvms.json?v=1', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (json) {
        rvmsPlaces = (json.places || []).map(function (p) {
          p.layer = 'rvms';
          return p;
        });
        rvmsLoaded = true;
        var cnt = $('cnt-rvms');
        if (cnt) cnt.textContent = rvmsPlaces.length || '–';
        if (state.layer === 'rvms') { render(); fitLayer(); }
        return true;
      })
      .catch(function (e) {
        rvmsLoading = null;
        if (window.console && console.info) console.info('[지도] 무인회수기 데이터를 불러오지 못했습니다:', e.message);
        return false;
      });
    return rvmsLoading;
  }

  function highlightInList(id) {
    var el = document.querySelector('.item[data-id="' + id.replace(/"/g, '\\"') + '"]');
    if (!el) return;
    // 숨겨진 모바일 하단 시트를 억지로 스크롤하면 화면이 튀므로, 보일 때만 맞춰 줍니다.
    if (listOnScreen() && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    el.classList.add('is-open');
  }

  /* 확대·클러스터 애니메이션 중에 팝업이 닫혀 버리는 경우를 대비해 잠시 뒤 한 번 더 확인합니다 */
  function ensurePopupOpen(marker, id) {
    [260, 900].forEach(function (delay) {
      setTimeout(function () {
        if (!map || !map.hasLayer(marker)) return;                       // 클러스터 안이거나 필터로 빠짐
        if (state.userClosedAt && Date.now() - state.userClosedAt < 2500) return;
        if (state.openId && state.openId !== id) return;                 // 사용자가 다른 곳을 열었음
        var cur = map._popup && map._popup._source;
        if (cur === marker) return;
        marker.openPopup();
        state.openId = id;
      }, delay);
    });
  }

  function markListItem(id) {
    var el = document.querySelector('.item[data-id="' + id.replace(/"/g, '\\"') + '"]');
    Array.prototype.forEach.call(document.querySelectorAll('.item.is-open'), function (n) { n.classList.remove('is-open'); });
    if (el) el.classList.add('is-open');
    if (el && listOnScreen() && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function selectPlace(id, opts) {
    opts = opts || {};
    var found = markers.filter(function (m) { return m.place.id === id; })[0];

    if (!found) {
      var p0 = places.filter(function (x) { return x.id === id; })[0];
      if (p0) openDetail(p0);
      if (window.matchMedia('(max-width:900px)').matches) closePanel();
      return;
    }

    var p = found.place;
    if (window.matchMedia('(max-width:900px)').matches) closePanel();
    openDetail(p);

    if (opts.fly !== false) {
      if (found.marker._directPin) {
        // 클러스터에 묶이지 않은 핀(소수 결과·펼친 핀)은 바로 그 자리로 이동
        map.flyTo([p.lat, p.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
      } else if (cluster && cluster.zoomToShowLayer) {
        setTimeout(function () {
          cluster.zoomToShowLayer(found.marker, function () {
            var icon = found.marker.getElement && found.marker.getElement();
            if (icon) icon.classList.add('is-open');
          });
        }, 30);
      } else {
        map.flyTo([p.lat, p.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
      }
    }
  }

  /* 소수 결과(≤ FEW_LIMIT)는 핀과 이름표가 한눈에 들어오도록 넉넉한 여백으로 맞춥니다 */
  function fitFew() {
    var pts = markers.filter(function (m) { return m.marker._directPin; })
      .map(function (m) { return [m.place.lat, m.place.lng]; });
    if (!pts.length) return;
    map.fitBounds(L.latLngBounds(pts), {
      paddingTopLeft: [56, 76],
      paddingBottomRight: [56, 104],
      maxZoom: 15,
      animate: true
    });
  }

  function fitLayer() {
    var cfg = LAYERS[state.layer];
    var pts = markers.map(function (m) { return [m.place.lat, m.place.lng]; });
    if (!pts.length) { map.setView(cfg.center, cfg.zoom); return; }
    if (fewMode) { fitFew(); return; }   // 적은 결과는 기존 최소줌 제한 없이 핀에 맞춤
    var bounds = L.latLngBounds(pts);
    var fitZoom = Math.min(map.getBoundsZoom(bounds, false, L.point(72, 72)), 12);
    if (fitZoom < cfg.minZoom) {
      // 점이 성기게 흩어져 너무 넓게(해외까지) 보이면 권역 기본 화면으로
      map.setView(cfg.center, cfg.zoom);
    } else {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }

  function setLayer(layer, opts) {
    opts = opts || {};
    if (!LAYERS[layer]) return;
    closeDetail();
    state.layer = layer;
    state.cat = 'all';
    state.region = 'all';
    state.favOnly = false;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      var on = t.getAttribute('data-layer') === layer;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    syncRvmsUI();
    if (layer === 'rvms' && !rvmsLoaded) loadRvms();
    render();
    if (opts.fit !== false) fitLayer();
  }

  /* ── 실시간 시트 연동 ─────────────────────────────────── */
  function fetchCsv(url, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 15000);
    return fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (t) { clearTimeout(timer); return t; })
      .catch(function (e) { clearTimeout(timer); throw e; });
  }

  function refreshFromSheet() {    return Promise.all([
      fetchCsv(SHEET_URLS.jb),
      fetchCsv(SHEET_URLS.national)
    ]).then(function (txt) {
      var jb = sheetRowsToPlaces(parseCSV(txt[0]), 'jb');
      var nat = sheetRowsToPlaces(parseCSV(txt[1]), 'national');
      if (!jb.length && !nat.length) throw new Error('empty sheet');
      if (jb.length + nat.length < 50) throw new Error('too few rows');
      return jb.concat(nat);
    }).then(function (list) {
      var before = JSON.stringify(places);
      places = list;
      $('dataStatus').textContent = '구글 시트 실시간 연동 (' +
        places.length + '곳, ' + new Date().toLocaleDateString('ko-KR') + ' 기준)';
      $('dataStatus').classList.add('live');
      // 내장 데이터와 같은 내용이면 다시 그리지 않습니다.
      // 또한 사용자가 지금 팝업을 보고 있을 때는 마커를 지웠다 다시 그리지 않고 숫자만 갱신합니다.
      if (before !== JSON.stringify(list) && !state.openId) render();
      else renderCounts();
      return true;
    }).catch(function (e) {
      if (window.console && console.info) console.info('[지도] 시트 연동을 쓰지 않고 내장 데이터를 씁니다:', e.message);
      return false;
    });
  }

  /* ── 모달 & 제보 ─────────────────────────────────────── */
  var lastPayload = null;

  function openModal() {
    $('modal').hidden = false;
    $('modal').classList.add('is-open');
    document.documentElement.style.overflow = 'hidden';
    var first = $('reqForm').querySelector('input[name="name"]');
    if (first && !$('reqDone').hidden) return;
    setTimeout(function () { var f = $('reqForm').querySelector('input[type=radio]'); if (f) f.focus(); }, 40);
  }
  function closeModal() {
    $('modal').hidden = true;
    $('modal').classList.remove('is-open');
    document.documentElement.style.overflow = '';
  }

  function readForm() {
    var f = $('reqForm');
    var type = (f.querySelector('input[name="type"]:checked') || {}).value || '새 장소 추가';
    return {
      type: type,
      region: f.region.value.trim(),
      cat: f.cat.value.trim(),
      name: f.name.value.trim(),
      addr: f.addr.value.trim(),
      contact: f.contact.value.trim(),
      memo: f.memo.value.trim()
    };
  }

  function payloadText(d) {
    var lines = [
      '요청 구분: ' + d.type,
      '지역: ' + (d.region || '-'),
      '카테고리: ' + (d.cat || '-'),
      '장소명: ' + (d.name || '-'),
      '주소: ' + (d.addr || '-'),
      '연락처·운영시간: ' + (d.contact || '-'),
      '사유·메모: ' + (d.memo || '-'),
      '',
      '— 되살림순환지도 (' + location.href.split('#')[0] + ')',
      ORG_NAME + ' · 문의: 카카오 채팅 ' + KAKAO_CHAT
    ];
    return lines.join('\n');
  }

  function submitToForm(d) {
    if (!REQUEST_FORM.action) return false;
    var form = document.createElement('form');
    form.action = REQUEST_FORM.action;
    form.method = 'POST';
    form.target = 'gform-sink';
    form.acceptCharset = 'UTF-8';
    form.style.display = 'none';
    Object.keys(REQUEST_FORM.entries).forEach(function (entry) {
      var field = REQUEST_FORM.entries[entry];
      var value = d[field] || '';
      if (!value) return;                     // 빈 값은 보내지 않습니다(선택 항목)
      var input = document.createElement('input');
      input.type = 'hidden';
      input.name = entry;
      input.value = value;
      form.appendChild(input);
    });
    var tag = document.createElement('input');
    tag.type = 'hidden'; tag.name = 'map_page'; tag.value = location.href.split('#')[0];
    form.appendChild(tag);
    document.body.appendChild(form);
    form.submit();
    setTimeout(function () { form.remove(); }, 1500);
    return true;
  }

  function mailtoHref(d) {
    var subject = '[되살림순환지도] ' + d.type + ' — ' + (d.name || '이름 없음');
    return 'mailto:' + REPORT_EMAIL + '?subject=' + encodeURIComponent(subject) +
           '&body=' + encodeURIComponent(payloadText(d));
  }

  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = '복사됨 ✓';
      setTimeout(function () { btn.textContent = old; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  /* ── 이벤트 ─────────────────────────────────────────── */
  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.addEventListener('click', function () { setLayer(t.getAttribute('data-layer')); });
    });

    $('chips').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      if (chip.hasAttribute('data-favfilter')) {
        state.favOnly = !state.favOnly;
        render();
        if (state.favOnly) fitLayer();   // 저장한 곳이 보이도록 화면을 맞춥니다
        return;
      }
      state.cat = chip.getAttribute('data-cat');
      render();
      if (fewMode) fitFew();                         // 적은 결과(≤8곳)는 핀·이름표가 한눈에 들어오게 맞춤
      else if (state.cat === 'all') fitLayer();      // '전체'로 돌아가면 권역 전체 화면으로
    });

    var search = $('search');
    var timer = null;
    function applySearch(openList) {
      clearTimeout(timer);
      state.q = search.value.trim();
      $('clearSearch').hidden = !state.q;
      render();
      if (openList) {
        fitLayer();
        if (window.matchMedia('(max-width:900px)').matches) openPanel();
      }
    }
    search.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { applySearch(false); }, 90);
    });
    search.addEventListener('compositionend', function () {
      applySearch(false);
    });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        search.blur();
        applySearch(true);
      }
    });
    $('btnSearch').addEventListener('click', function () {
      search.blur();
      applySearch(true);
    });
    $('clearSearch').addEventListener('click', function () {
      search.value = ''; state.q = ''; $('clearSearch').hidden = true; render(); fitLayer(); search.focus();
    });
    $('regionSelect').addEventListener('change', function () {
      state.region = this.value;
      render();
      fitLayer();
    });

    $('list').addEventListener('click', function (e) {
      if (e.target.closest('.item-fav')) return;      // 별 버튼은 장소 열기와 별개
      var li = e.target.closest('.item');
      if (li) selectPlace(li.getAttribute('data-id'));
    });
    $('list').addEventListener('keydown', function (e) {
      var li = e.target.closest('.item');
      if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectPlace(li.getAttribute('data-id')); }
    });

    /* 즐겨찾기 버튼(팝업·목록 공통) */
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-fav]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      toggleFav(b.getAttribute('data-fav'));
    });

    $('btnFavCopy').addEventListener('click', function () {
      var text = copyFavText();
      if (text) copyText(text, $('btnFavCopy'));
    });

    /* 모바일 목록 시트 */
    function openPanel() { $('panel').classList.add('is-open'); $('btnList').textContent = '목록 닫기'; }
    function closePanel() { $('panel').classList.remove('is-open'); $('btnList').textContent = '목록 보기'; }
    window.closePanel = closePanel;
    $('btnList').addEventListener('click', function () {
      $('panel').classList.contains('is-open') ? closePanel() : openPanel();
    });
    $('btnPanelClose').addEventListener('click', closePanel);
    $('panelGrab').addEventListener('click', closePanel);

    /* 새 장소 4곳 추가 안내 팝업 */
    var pop = $('updatePop');
    var popKey = 'usan_map_notice_20261212_market';
    if (pop) {
      try {
        if (!localStorage.getItem(popKey)) pop.hidden = false;
      } catch (e) { pop.hidden = false; }
      $('btnCloseUpdate').addEventListener('click', function () {
        pop.hidden = true;
        try { localStorage.setItem(popKey, '1'); } catch (e) {}
      });
      $('btnShowAdded').addEventListener('click', function () {
        pop.hidden = true;
        try { localStorage.setItem(popKey, '1'); } catch (e) {}
        state.q = '';
        if ($('search')) $('search').value = '';
        if ($('clearSearch')) $('clearSearch').hidden = true;
        setLayer('national');
        if ($('btnResetFilter')) $('btnResetFilter').hidden = false;
      });
    }
    if ($('btnResetFilter')) {
      $('btnResetFilter').addEventListener('click', function () {
        $('btnResetFilter').hidden = true;
        state.cat = '전체';
        state.region = '전체';
        state.q = '';
        if ($('search')) $('search').value = '';
        if ($('clearSearch')) $('clearSearch').hidden = true;
        if ($('regionSelect')) $('regionSelect').value = '전체';
        render();
        fitLayer();
      });
    }

    /* 모달 */
    $('btnRequest').addEventListener('click', openModal);
    $('btnRequest2').addEventListener('click', openModal);
    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (el) {
      el.addEventListener('click', closeModal);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('modal').hidden) closeModal();
        else if ($('detailCard') && !$('detailCard').hidden) closeDetail();
      }
    });

    var form = $('reqForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = readForm();
      var err = $('formErr');
      if (!d.name) {
        err.textContent = '장소명을 적어 주세요.';
        err.hidden = false;
        form.name.focus();
        return;
      }
      err.hidden = true;
      lastPayload = d;
      var sent = submitToForm(d);
      if (!sent) {
        // 폼이 아직 연결되지 않은 경우: 메일 작성으로 안내
        window.location.href = mailtoHref(d);
      }
      $('reqForm').hidden = true;
      $('reqDone').hidden = false;
      var mc = document.querySelector('#modal .modal-card');
      if (mc) mc.scrollTop = 0;
    });

    $('btnMail').addEventListener('click', function () {
      var d = readForm();
      if (!d.name) { $('formErr').textContent = '장소명을 적어 주세요.'; $('formErr').hidden = false; return; }
      window.location.href = mailtoHref(d);
    });
    $('btnMailDone').addEventListener('click', function () {
      if (lastPayload) window.location.href = mailtoHref(lastPayload);
    });
    $('btnCopy').addEventListener('click', function () {
      var d = readForm();
      if (!d.name) { $('formErr').textContent = '장소명을 적어 주세요.'; $('formErr').hidden = false; return; }
      copyText(payloadText(d), $('btnCopy'));
    });
  }

  /* ── 시작 ───────────────────────────────────────────── */
  function boot() {
    initMap();
    bind();
    window.addEventListener('resize', function () { if (map) map.invalidateSize(); });

    fetch('data.json?v=33', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (json) {
        places = (json.places || []).map(function (p) {
          p.home = p.home || homeFromRaw(p.home_raw);
          return p;
        });
        $('dataStatus').textContent = '내장 데이터 ' + places.length + '곳 (' + (json.generated || '') + ')';
        render();
        map.invalidateSize();   // 화면 크기를 먼저 확정한 뒤 권역에 맞춥니다
        fitLayer();
        loadRvms();             // 무인회수기 데이터는 미리 받아 두되, 탭을 누르기 전에는 핀·경고 띠를 그리지 않습니다
        if (location.hash === '#rvms') setLayer('rvms');
      })
      .catch(function () {
        $('dataStatus').textContent = '데이터를 불러오지 못했습니다';
      })
      .then(refreshFromSheet);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
