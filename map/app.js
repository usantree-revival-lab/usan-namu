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
    '편집숍·플랫폼':       { color: '#0E7C66' },   /* 딥 틸 — 여러 브랜드 제품을 모아 파는 편집숍·온라인 플랫폼 */
    '생태관광':            { color: '#9B8F20' },   /* 카키골드 — 생태·도보·공정여행 기획·운영(기타 계열) */
    '친환경 브랜드':       { color: '#5E8C31' },   /* 올리브 — 위 분류의 짧은 이름(같은 색) */
    /* ♻️ 무인회수기 탭(별도 rvms.json) — 초록 / 올리브 / 골든머스타드 3가지 */
    '페트병·캔 무인회수기': { color: '#2F9E44' }, /* 밝은 포레스트 그린 — 정상 운영 중인 페트병·캔 무인회수기 */
    '공병 무인회수기':      { color: '#5B8A2F' }, /* 올리브그린 — 빈용기(공병) 무인회수기 (자원순환보증금 앱) */
    '공병 반환수집소':      { color: '#C58B00' }  /* 골든 머스타드 — 수량 무제한·현금 즉시 지급 */
  };
  var LAYERS = {
    jb:       { title: '되살림순환지도',   center: [35.74, 127.02], zoom: 9, minZoom: 8,
                cats: ['업사이클링·새활용', '다회용기 대여', '수리·수선', '공유', '제로웨이스트', '생태관광', '지속협·기관·단체', '친환경 제품·브랜드'] },
    national: { title: '전국 업사이클링', center: [36.35, 127.8],  zoom: 7, minZoom: 7,
                cats: ['공공 새활용센터', '협회·유관기관', '업사이클링·새활용', '친환경 제품·브랜드', '편집숍·플랫폼'] },
    /* 세 번째 탭 — 전북·전국을 한 번에 보는 '친환경 브랜드' 모음 */
    eco:      { title: '친환경 브랜드', center: [36.1, 127.45], zoom: 7, minZoom: 7,
                cats: ['친환경 제품·브랜드'] },
    /* 네 번째 탭 — 무인회수기·공병 반환수집소 (지도 278곳 data.json과 섞지 않는 별도 rvms.json) */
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
    ['다회용기', '다회용컵', '다회용', '용기', '컵', '공유용기'],
    ['편집숍', '편집샵', '셀렉트숍'],
    ['공유우산', '우산공유'],
    ['자전거대여', '자전거대여소', '공영자전거']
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
  var places = [];            // 현재 화면에 쓰는 전체 데이터 (278곳 data.json + 시트)
  var rvmsPlaces = [];        // ♻️ 무인회수기 탭 전용 데이터 (별도 rvms.json — 기존 지도 278곳과 완전히 분리)
  var rvmsLoaded = false;
  var rvmsLoading = null;
  var markers = [];           // { place, marker } (좌표 있는 장소만)
  var cluster = null;         // 숫자 묶음 클러스터 — 넓게 볼 때만 숫자 원, 확대하면 저절로 개별 핀
  var openMarker = null;      // 지금 상세 카드가 열려 강조 중인 마커
  var spiderLegs = null;      // 겹친 핀을 펼칠 때 실제 위치와 이어 주는 선
  var fewMode = false;        // 지금 화면이 '소수 결과(≤ FEW_LIMIT)'인지 (화면 맞춤에 사용)
  var spreadRecords = [];     // 펼친 핀 기록(해제용)
  var FEW_LIMIT = 8;          // 이 수 이하로 걸리면 결과 범위에 딱 맞춰 확대
  var spreadOffsets = {};     // 펼친 핀의 화면 오프셋
  var PIN_SIZE = 22;          // 핀 지름(px) — 2026-12-21 26 → 22로 줄여 지도가 덜 가리게
  var SPREAD_D = 24;          // 겹침 판정 최소 간격(px) — 핀 지름 + 2
  var DISABLE_CLUSTER_ZOOM = 18; // 이 배율 이상에서만 묶지 않고 개별 핀 — 그 전까지는 밀집 구역(전주 시내 등)도 숫자 묶음으로 정돈
  var collapsedGroups = {};   // 목록에서 접어 둔 분류 그룹
  var pendingScrollId = null; // 모바일에서 목록 시트를 열 때 스크롤할 장소 id
  var legendBuilt = false;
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
  /* 묶음 반경(px) — 2026-12-30 사용자 피드백('확대했을 때 핀이 너무 빽빽하다')으로
     넉넉하게 68~76px 유지. 18배율 이상에서만 개별 핀으로 풀려, 전주 시내처럼 밀집된
     구역도 17배율까지는 가까운 곳끼리 숫자 묶음으로 깔끔하게 묶여 보입니다. */
  function clusterRadius(zoom) {
    if (zoom <= 12) return 76;
    if (zoom <= 15) return 72;
    return 68;
  }

  function initMap() {
    map = L.map('map', {
      center: LAYERS[state.layer].center,
      zoom: LAYERS[state.layer].zoom,
      zoomControl: true,
      zoomSnap: 0.25,            // 전북 기본 화면처럼 '핀 전체를 여유 있게 담되 최대한 크게' 맞출 때 반 칸·반의반 칸 배율 허용
      zoomDelta: 1,              // ＋/− 버튼·휠은 한 단계씩(1배율) 움직입니다
      worldCopyJump: true,
      closePopupOnClick: false   // 지도 클릭으로 닫는 것은 아래에서 직접, 탭 직후 오작동 없이 처리
    });
    /* 기본 배경 — OpenStreetMap(기존 표준). 2026-12-30 개편에서 잠시 Esri World Topo로 바꿨다가
       사용자 피드백('기존 것이 오히려 나아')으로 OpenStreetMap으로 원복했습니다.
       Esri World Topo(파스텔 지형도)·Esri 거리 지도는 우상단 Layers 메뉴에 그대로 둡니다. */
    var pastel = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: 'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a> — World Topo Map'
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
    L.control.layers({ 'OpenStreetMap': osm, 'Esri 지도': esri, '파스텔 지도(Esri Topo)': pastel }, null, { position: 'topright', collapsed: true }).addTo(map);
    map.attributionControl.setPrefix(false);
    window.__map = map;

    /* 숫자 묶음 클러스터 — 확대하면 저절로 풀립니다(18배율 이상은 모두 개별 핀).
       묶음을 누르면 그 범위로 확대만 합니다 — 목록 열기·펼침 클릭은 없앴습니다. */
    cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: false,     // 최대 묶음 배율(17)에서도 누르면 확대만 — 겹침은 18배율 이상에서 spreadFlatPins가 펼침
      zoomToBoundsOnClick: true,    // 묶음 클릭 = 그 범위로 확대
      disableClusteringAtZoom: DISABLE_CLUSTER_ZOOM,
      maxClusterRadius: clusterRadius,
      /* 숫자 묶음 — 브랜드 진녹색 계열 3단계: 소(#2D7A50·26px) / 중(#1B5E3A·34px) / 대(#13442A·44px) */
      iconCreateFunction: function (c) {
        var n = c.getChildCount();
        var mini = n <= 4;                 // 그래도 생긴 작은 묶음은 작게 표시
        var big = n >= 50;                 // 규모가 큰 묶음은 크고 진하게
        var size = mini ? 26 : (big ? 44 : 34);
        var cls = 'marker-cluster' + (mini ? ' mc-mini' : (big ? ' mc-lg' : ''));
        return L.divIcon({
          html: '<div title="' + n + '곳 묶음 · 눌러서 이 범위로 확대">' + n + '</div>',
          className: cls,
          iconSize: L.point(size, size)
        });
      }
    });
    map.addLayer(cluster);
    spiderLegs = L.layerGroup().addTo(map);
    /* 확대·이동·묶음 풀림이 끝나면 겹친 핀을 다시 펼치고, 선택한 핀의 이름표·강조를 맞춥니다 */
    var afterMapMove = function () { spreadFlatPins(); syncLabels(); applyOpenHighlight(); };
    map.on('zoomend moveend', afterMapMove);
    cluster.on('animationend', afterMapMove);

    L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
  }

  function applyOpenHighlight() {
    Array.prototype.forEach.call(document.querySelectorAll('.pin-wrap.is-open'), function (n) { n.classList.remove('is-open'); });
    if (openMarker) {
      var icon = openMarker.getElement && openMarker.getElement();
      if (icon) icon.classList.add('is-open');
    }
  }

  function setOpenMarker(marker) {
    if (openMarker && openMarker !== marker && openMarker.setZIndexOffset) openMarker.setZIndexOffset(0);
    openMarker = marker || null;
    if (openMarker && openMarker.setZIndexOffset) openMarker.setZIndexOffset(2000);   // 선택 핀을 맨 위로
    applyOpenHighlight();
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
    var found = markers.filter(function (m) { return m.place.id === p.id; })[0];
    setOpenMarker(found ? found.marker : null);
    spreadFlatPins();   // 선택한 핀은 제자리(진짜 위치)에 두고 이웃 핀을 다시 펼침
    syncLabels();       // 선택한 핀의 이름표만 보여 줌
    applyOpenHighlight();
  }

  function closeDetail() {
    state.openId = null;
    var card = $('detailCard');
    if (card) { card.hidden = true; card.innerHTML = ''; }
    Array.prototype.forEach.call(document.querySelectorAll('.item.is-open'), function (el) { el.classList.remove('is-open'); });
    setOpenMarker(null);
    spreadFlatPins();
    syncLabels();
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
    basket: '<path d="M3.2 9.2h17.6l-1.9 9.2a2 2 0 0 1-2 1.6H7.1a2 2 0 0 1-2-1.6L3.2 9.2z"/><path d="M8 9.2l2.3-5.4M16 9.2l-2.3-5.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9.4 12.6v4.4M12 12.6v4.4M14.6 12.6v4.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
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
    '편집숍·플랫폼': 'basket',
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
    /* 편집숍·플랫폼 — 여러 브랜드 제품을 모아 파는 가게·온라인 플랫폼 */
    if (cat === '편집숍·플랫폼') return 'basket';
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
    var half = PIN_SIZE / 2;
    return L.divIcon({
      className: 'pin-wrap pin-' + kind,
      html: '<span class="pin-b" style="background:' + catColor(p.cat) + '">' + iconSvg(kind) + '</span>',
      iconSize: [PIN_SIZE, PIN_SIZE],
      iconAnchor: [half, half],
      popupAnchor: [0, -half - 1]
    });
  }

  /* 16종 핀 모양 범례 — 기본 접힘, '아이콘 보기'를 누르면 펼쳐집니다 */
  var LEGEND = [
    { kind: 'recycle',  label: '업사이클링·새활용' },
    { kind: 'leaf',     label: '제로웨이스트·다회용기' },
    { kind: 'wrench',   label: '수리·수선' },
    { kind: 'shirt',    label: '옷·의류 수선' },
    { kind: 'shoe',     label: '신발·구두' },
    { kind: 'bag',      label: '가죽·가방' },
    { kind: 'box',      label: '공유(물품·장난감·공간)' },
    { kind: 'building', label: '기관·센터·협회' },
    { kind: 'shop',     label: '친환경 브랜드·가게' },
    { kind: 'basket',   label: '편집숍·플랫폼(모아 파는 곳)' },
    { kind: 'awning',   label: '마켓·장터·오픈스튜디오' },
    { kind: 'bike',     label: '자전거·공영자전거' },
    { kind: 'umbrella', label: '우산·우산 수리' },
    { kind: 'pet',      label: '페트병·캔 무인회수기' },
    { kind: 'bottle',   label: '공병 회수기·반환수집소' },
    { kind: 'star',     label: '기타' }
  ];
  function renderLegend() {
    var box = $('legendGrid');
    if (!box || legendBuilt) return;
    var html = '<span class="legend-item legend-cluster"><span class="legend-cl">12</span>가까운 곳 묶음<small>누르면 그 범위로 확대</small></span>';
    LEGEND.forEach(function (it, i) {
      html += '<span class="legend-item"><span class="legend-ic" style="background:' + ['#1B5E3A', '#2F9E44', '#BF7A10', '#BF7A10', '#BF7A10', '#BF7A10', '#D49B00', '#205047', '#5E8C31', '#0E7C66', '#9B8F20', '#D49B00', '#D49B00', '#2F9E44', '#5B8A2F', '#6b7280'][i] + '">' + iconSvg(it.kind) + '</span>' + esc(it.label) + '</span>';
    });
    box.innerHTML = html;
    legendBuilt = true;
  }
  function toggleLegend(force) {
    var box = $('legendBox'), btn = $('btnLegend');
    if (!box || !btn) return;
    renderLegend();
    var open = force === undefined ? box.hidden : !!force;
    box.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.classList.toggle('is-on', open);
    btn.textContent = open ? '🎨 아이콘 접기' : '🎨 아이콘 보기';
  }

  function popupHtml(p) {
    var tel = telHref(p.tel);
    var rows = [];
    if (p.addr) rows.push('<dt>주소</dt><dd>' + esc(p.addr) + '</dd>');
    if (p.tel) {
      var telHtml = p.tel.indexOf('카카오') !== -1
        ? '<a href="' + KAKAO_CHAT + '" target="_blank" rel="noopener">' + esc(p.tel) + '</a>'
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

  function searchTokens() {
    return String(state.q || '').trim().split(/\s+/).map(norm).filter(Boolean);
  }
  function inSearch() { return searchTokens().length > 0; }
  /* 통합 검색 대상: 되살림순환지도 203 + 전국 업사이클링 75 + 무인회수기 57 = 전체 335곳 */
  function searchPool() { return places.concat(rvmsPlaces); }
  function matchPlace(p, tokens) {
    var hay = norm([p.name, p.region, p.cat, p.desc, p.addr, p.note, p.hours, p.tip, p.status, p.source_name].join(' '));
    return tokens.every(function (t) { return searchHit(hay, t); });
  }
  function layerTag(layer) {
    return layer === 'jb' ? '지도' : (layer === 'national' ? '전국' : (layer === 'rvms' ? '회수기' : ''));
  }

  function filtered() {
    var tokens = searchTokens();
    if (tokens.length) {
      /* 어느 탭에 있든 전체 335곳에서 찾습니다 — 탭에 갇히지 않는 통합 검색 */
      return searchPool().filter(function (p) { return matchPlace(p, tokens); });
    }
    return layerPlaces().filter(function (p) {
      if (state.favOnly && !isFav(p.id)) return false;
      if (state.region !== 'all' && p.region !== state.region) return false;
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      return true;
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

  /* 모든 핀은 숫자 묶음 클러스터에 넣습니다 — 넓게 보면 숫자 묶음, 18배율 이상으로 가까이 가면
     클러스터가 저절로 풀리며 개별 핀으로 보입니다(겹친 핀은 spreadFlatPins가 펼침). */
  function renderMarkers(list) {
    if (!cluster) return;
    var keepId = state.openId;
    resetSpread();
    cluster.clearLayers();
    openMarker = null;
    markers = [];
    var pinned = list.filter(function (p) { return p.lat !== null && p.lng !== null; });
    fewMode = pinned.length > 0 && pinned.length <= FEW_LIMIT;
    list.forEach(function (p) {
      if (p.lat === null || p.lng === null) return;
      var marker = L.marker([p.lat, p.lng], { icon: pinIcon(p), title: p.name, riseOnHover: true });
      marker._placeId = p.id;
      // 이름표는 기본으로 숨겨 두고(pin-label-off), 선택한 핀만 syncLabels()에서 보여 줍니다.
      // interactive:false — 이름표가 핀 클릭을 가로막지 않습니다.
      marker.bindTooltip(labelText(p.name), {
        permanent: true,
        direction: 'bottom',
        offset: [0, 1],
        className: 'pin-label pin-label-off',
        interactive: false
      });
      marker.on('click', function () { selectPlace(p.id, { minZoom: 15 }); });
      cluster.addLayer(marker);
      markers.push({ place: p, marker: marker });
    });
    if (keepId) {
      var again = markers.filter(function (m) { return m.place.id === keepId; })[0];
      if (again) {
        setOpenMarker(again.marker);
        markListItem(keepId);
      }
    }
    spreadFlatPins();
    syncLabels();
  }

  /* 선택한 핀의 이름표만 보여 줍니다(기본은 핀 아이콘만 깔끔하게) */
  function syncLabels() {
    markers.forEach(function (m) {
      var tt = m.marker.getTooltip && m.marker.getTooltip();
      var el = tt && tt._container;
      if (!el) return;
      var on = m.place.id === state.openId;
      el.classList.toggle('pin-label-off', !on);
      el.classList.toggle('pin-label-on', on);
    });
  }

  /* 핀 아이콘 상자 자체를 dx,dy 만큼 옮깁니다 — 보이는 핀과 클릭되는 영역이 정확히 일치하게 */
  function setPinOffset(marker, dx, dy) {
    var icon = marker.getElement && marker.getElement();
    if (!icon) return;
    var ic = marker.options && marker.options.icon && marker.options.icon.options;
    var anchor = (ic && ic.iconAnchor) || [PIN_SIZE / 2, PIN_SIZE / 2];
    icon.style.marginLeft = (dx - anchor[0]) + 'px';
    icon.style.marginTop = (dy - anchor[1]) + 'px';
  }

  function resetSpread() {
    spreadRecords.forEach(function (r) {
      setPinOffset(r.marker, 0, 0);
      if (r.tooltip && r.tooltip.style) { r.tooltip.style.marginLeft = ''; r.tooltip.style.marginTop = ''; }
    });
    spreadRecords = [];
    spreadOffsets = {};
    if (spiderLegs) spiderLegs.clearLayers();
  }

  function applySpread(marker, dx, dy, place) {
    var icon = marker.getElement && marker.getElement();
    if (!icon) return;
    setPinOffset(marker, dx, dy);
    var tt = marker.getTooltip && marker.getTooltip();
    var tc = tt && tt._container;
    if (tc) { tc.style.marginLeft = dx + 'px'; tc.style.marginTop = dy + 'px'; }
    if (spiderLegs && (dx || dy)) {
      var from = map.latLngToContainerPoint([place.lat, place.lng]);
      var to = L.point(from.x + dx, from.y + dy);
      spiderLegs.addLayer(L.polyline([map.containerPointToLatLng(from), map.containerPointToLatLng(to)], {
        color: '#1B5E3A', weight: 1.4, opacity: .45, interactive: false
      }));
    }
    spreadRecords.push({ marker: marker, tooltip: tc || null });
    spreadOffsets[marker._leaflet_id] = [dx, dy];
  }

  /* ── 겹친 핀 펼치기(spiderfy) ──────────────────────────
     확대해서 개별 핀으로 보일 때(18배율 이상), 실제 위치가 너무 가까워 겹치는 핀 무리(연결 요소)를
     찾아 한곳에 모아 펼칩니다. 확대만 하면 저절로 펼쳐지고, 따로 누를 필요가 없습니다.
     - 2~3곳: 작은 원형 부채꼴
     - 4곳 이상: 꿀벌집(격자) 배열로 촘촘하게
     무리끼리 겹치는 핀은 서로 밀어내 정리하고, 선택한 핀은 제자리(진짜 위치)에 고정합니다. */
  function spreadFlatPins() {
    resetSpread();
    if (!map) return;
    /* 지금 화면에 실제로 보이는 개별 핀만 대상 — 묶음 안에 들어가 안 보이는 핀은 건너뜁니다 */
    var flat = markers.filter(function (m) { return !!(m.marker.getElement && m.marker.getElement()); });
    if (flat.length < 2) return;
    var D = SPREAD_D;   // 핀 지름 + 2px — 중심 간 최소 간격
    var pts = flat.map(function (m) {
      var pt = map.latLngToLayerPoint([m.place.lat, m.place.lng]);
      return { m: m, ax: pt.x, ay: pt.y, x: pt.x, y: pt.y };
    });
    var n = pts.length;
    var par = [];
    for (var i = 0; i < n; i++) par[i] = i;
    function find(a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }
    for (var i2 = 0; i2 < n; i2++) {
      for (var j2 = i2 + 1; j2 < n; j2++) {
        var ux = pts[i2].ax - pts[j2].ax, uy = pts[i2].ay - pts[j2].ay;
        if (ux * ux + uy * uy < D * D) {
          var ra = find(i2), rb = find(j2);
          if (ra !== rb) par[rb] = ra;
        }
      }
    }
    var groups = {};
    for (var i3 = 0; i3 < n; i3++) {
      var root = find(i3);
      if (!groups[root]) groups[root] = [];
      groups[root].push(i3);
    }
    Object.keys(groups).forEach(function (key) {
      var g = groups[key];
      var nn = g.length;
      if (nn < 2) return;
      var gx = 0, gy = 0;
      g.forEach(function (k) { gx += pts[k].ax; gy += pts[k].ay; });
      gx /= nn; gy /= nn;
      var openK = -1;
      g.forEach(function (k) { if (pts[k].m.place.id === state.openId) openK = k; });
      if (openK !== -1) { gx = pts[openK].ax; gy = pts[openK].ay; }   // 선택 핀을 중심으로
      if (nn <= 3) {
        var R = nn === 2 ? 14 : 16;
        g.forEach(function (k, idx) {
          var ang = -Math.PI / 2 + (2 * Math.PI * idx) / nn;
          pts[k].x = gx + R * Math.cos(ang);
          pts[k].y = gy + R * Math.sin(ang);
        });
        return;
      }
      /* 4곳 이상: 중심 기준 각도 순으로 꿀벌집 격자에 놓습니다 */
      var cols = Math.ceil(Math.sqrt(nn * 1.15));
      var rows = Math.ceil(nn / cols);
      var cw = D, ch = 21;   // 가로 간격 = 핀 간격, 어긋난 줄 세로 간격(sqrt(12²+21²)=24.2)
      var order = g.slice().sort(function (a, b) {
        return Math.atan2(pts[a].ay - gy, pts[a].ax - gx) - Math.atan2(pts[b].ay - gy, pts[b].ax - gx);
      });
      var gw = (cols - 1) * cw, gh = (rows - 1) * ch;
      order.forEach(function (k, idx) {
        var rr = Math.floor(idx / cols), cc = idx % cols;
        pts[k].x = gx - gw / 2 + cc * cw + ((rr % 2) ? cw / 2 : 0);
        pts[k].y = gy - gh / 2 + rr * ch;
      });
    });
    /* 선택한 핀은 진짜 위치에 고정 */
    pts.forEach(function (q) { if (q.m.place.id === state.openId) { q.x = q.ax; q.y = q.ay; } });
    /* 무리끼리 겹친 핀은 서로 밀어내 겹침을 없앱니다 */
    for (var it = 0; it < 80; it++) {
      var moved = false;
      for (var a = 0; a < n; a++) {
        for (var b = a + 1; b < n; b++) {
          var dx = pts[b].x - pts[a].x, dy = pts[b].y - pts[a].y;
          var d2 = dx * dx + dy * dy;
          if (d2 >= D * D) continue;
          var dist = Math.sqrt(d2);
          if (dist < 0.01) { dx = 1; dy = 0; dist = 1; }
          var ux2 = dx / dist, uy2 = dy / dist;
          var overlap = D - dist;
          var aFix = pts[a].m.place.id === state.openId;
          var bFix = pts[b].m.place.id === state.openId;
          var ma = aFix ? 0 : (bFix ? 1 : 0.5);
          var mb = bFix ? 0 : (aFix ? 1 : 0.5);
          pts[a].x -= ux2 * overlap * ma; pts[a].y -= uy2 * overlap * ma;
          pts[b].x += ux2 * overlap * mb; pts[b].y += uy2 * overlap * mb;
          moved = true;
        }
      }
      if (!moved) break;
    }
    pts.forEach(function (q) {
      var dx = Math.round(q.x - q.ax), dy = Math.round(q.y - q.ay);
      applySpread(q.m.marker, dx, dy, q.m.place);
    });
  }

  function itemHtml(p, searching) {
    return '<li class="item" data-id="' + esc(p.id) + '" tabindex="0" role="button">' +
      '<span class="item-dot badge-dot" style="background:' + catColor(p.cat) + '">' + iconSvg(iconKind(p)) + '</span>' +
      '<div class="item-body">' +
        '<span class="item-name">' + esc(p.name) + '</span>' +
        '<p class="item-sub">' + esc([p.region, p.desc || p.tip].filter(Boolean).join(' · ')) + '</p>' +
        '<span class="item-tag">' + esc(p.cat) + '</span>' +
        (searching ? '<span class="item-tag layer-tag">' + esc(layerTag(p.layer)) + '</span>' : '') +
        (needsCheck(p) ? '<span class="item-tag warn">방문 전 확인</span>' : '') +
        (p.lat === null ? '<span class="item-tag warn">위치 미확인</span>' : '') +
      '</div>' +
      '<button type="button" class="item-fav' + (isFav(p.id) ? ' is-on' : '') + '" data-fav="' + esc(p.id) + '" aria-pressed="' + (isFav(p.id) ? 'true' : 'false') + '" title="' + (isFav(p.id) ? '즐겨찾기에서 빼기' : '즐겨찾기에 저장') + '">' + (isFav(p.id) ? '★' : '☆') + '</button>' +
      '</li>';
  }

  /* 목록은 분류별로 묶어 접기/펼치기합니다 — 머리글을 누르면 그 분류만 접힙니다 */
  function renderList(list) {
    var ul = $('list');
    var searching = inSearch();
    $('emptyMsg').hidden = list.length > 0;
    if (!list.length) {
      ul.innerHTML = '';
      $('emptyMsg').innerHTML = searching
        ? '검색 결과가 없습니다.<br>다른 검색어로 찾아보세요.'
        : (state.favOnly
          ? '아직 즐겨찾기한 곳이 없습니다.<br>팝업이나 목록의 ☆를 눌러 저장해 보세요.'
          : '조건에 맞는 곳이 없습니다.<br>다른 검색어나 카테고리를 눌러 보세요.');
      return;
    }
    var buckets = {}, cats = [];
    list.forEach(function (p) {
      var c = p.cat || '기타';
      if (!buckets[c]) { buckets[c] = []; cats.push(c); }
      buckets[c].push(p);
    });
    var order = (LAYERS[state.layer] && LAYERS[state.layer].cats) || [];
    cats.sort(function (a, b) {
      var ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia < 0) ia = 99;
      if (ib < 0) ib = 99;
      return (ia - ib) || (buckets[b].length - buckets[a].length);
    });
    var html = '';
    cats.forEach(function (c) {
      var folded = !!collapsedGroups[c];
      var items = '';
      buckets[c].forEach(function (p) { items += itemHtml(p, searching); });
      html += '<li class="group' + (folded ? ' is-collapsed' : '') + '" data-group="' + esc(c) + '">' +
        '<button type="button" class="group-head" aria-expanded="' + (folded ? 'false' : 'true') + '">' +
          '<span class="item-dot badge-dot" style="background:' + catColor(c) + '">' + iconSvg(catIcon(c)) + '</span>' +
          '<span class="group-name">' + esc(c) + '</span>' +
          '<span class="group-n">' + buckets[c].length + '</span>' +
          '<span class="group-chev" aria-hidden="true">▾</span>' +
        '</button>' +
        '<ul class="group-items">' + items + '</ul>' +
      '</li>';
    });
    ul.innerHTML = html;
  }

  function toggleGroup(groupEl) {
    if (!groupEl) return;
    var c = groupEl.getAttribute('data-group');
    var folded = !groupEl.classList.contains('is-collapsed');
    groupEl.classList.toggle('is-collapsed', folded);
    var head = groupEl.querySelector('.group-head');
    if (head) head.setAttribute('aria-expanded', folded ? 'false' : 'true');
    if (folded) collapsedGroups[c] = 1; else delete collapsedGroups[c];
  }

  function render() {
    var list = filtered();
    var searching = inSearch();
    renderRegions();
    renderChips();
    renderList(list);
    renderMarkers(list);
    renderCounts();
    /* 통합 검색 중에는 탭별 카테고리 칩·지역 선택 대신 검색 결과 안내에 집중합니다 */
    var chips = $('chips');
    if (chips) chips.hidden = searching;
    var sel = $('regionSelect');
    if (sel) sel.hidden = searching;
  }

  /* 마커는 그대로 두고 숫자·제목만 갱신합니다 */
  function renderCounts() {
    var list = filtered();
    var total = layerPlaces().length;
    var rc = $('resultCount');
    if (inSearch()) {
      var q = String(state.q).trim();
      var br = { jb: 0, national: 0, rvms: 0 };
      list.forEach(function (p) { if (br[p.layer] !== undefined) br[p.layer]++; });
      rc.textContent = '“' + q + '” 검색 결과 전체 ' + list.length + '곳 (지도 ' + br.jb + ' · 전국 ' + br.national + ' · 회수기 ' + br.rvms + ')';
      rc.classList.add('is-search');
      $('panelTitle').textContent = '검색 결과 “' + q + '”';
    } else {
      rc.classList.remove('is-search');
      rc.textContent = list.length === total
        ? '숫자 묶음은 눌러서 확대 · 핀을 누르면 상세 정보'
        : list.length + '곳 표시 중 (전체 ' + total + '곳)';
      $('panelTitle').textContent = LAYERS[state.layer].title;
    }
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
        else if (inSearch()) { render(); fitLayer(); }   // 검색 중에 회수기 데이터가 늦게 와도 결과에 포함
        return true;
      })
      .catch(function (e) {
        rvmsLoading = null;
        if (window.console && console.info) console.info('[지도] 무인회수기 데이터를 불러오지 못했습니다:', e.message);
        return false;
      });
    return rvmsLoading;
  }

  function markListItem(id, opts) {
    opts = opts || {};
    var el = document.querySelector('.item[data-id="' + id.replace(/"/g, '\\"') + '"]');
    Array.prototype.forEach.call(document.querySelectorAll('.item.is-open'), function (n) { n.classList.remove('is-open'); });
    if (!el) return;
    el.classList.add('is-open');
    /* 접혀 있는 분류 그룹이면 펼쳐서 보이게 합니다 */
    var grp = el.closest ? el.closest('.group') : null;
    if (grp && grp.classList.contains('is-collapsed')) {
      var c = grp.getAttribute('data-group');
      delete collapsedGroups[c];
      grp.classList.remove('is-collapsed');
      var head = grp.querySelector('.group-head');
      if (head) head.setAttribute('aria-expanded', 'true');
    }
    if (listOnScreen() && el.scrollIntoView) {
      el.scrollIntoView({ block: 'center', behavior: opts.instant ? 'auto' : 'smooth' });
      pendingScrollId = null;
    } else {
      pendingScrollId = id;   // 모바일: 목록 시트를 열 때 그 항목으로 스크롤합니다
    }
  }

  /* 장소 위치로 이동합니다. 상세 카드가 아래(모바일)·오른쪽 아래(PC)를 가리므로
     핀이 카드 위 보이는 영역 가운데에 오도록 지도 중심을 계산합니다. */
  function focusPlace(p, minZoom) {
    if (!map || p.lat === null || p.lng === null) return;
    var size = map.getSize();
    var mobile = window.matchMedia('(max-width:900px)').matches;
    var z = Math.min(17, Math.max(map.getZoom(), minZoom || 15));
    var fx = 0.5, fy = 0.42;
    if (mobile) {
      // 상세 카드가 아래를 가리므로, 카드 위에 보이는 지도 영역의 한가운데에 핀이 오도록 합니다
      var card = $('detailCard');
      var mapRect = map.getContainer().getBoundingClientRect();
      var visBottom = mapRect.bottom;
      if (card && !card.hidden) {
        var cr = card.getBoundingClientRect();
        if (cr.top < visBottom) visBottom = Math.max(mapRect.top + 56, cr.top);
      }
      fy = Math.max(0.08, ((visBottom - mapRect.top) / 2) / size.y);
    } else {
      fx = 0.38; fy = 0.42;
    }
    var pinPt = map.project(L.latLng(p.lat, p.lng), z);
    var centerPt = pinPt.add(L.point((0.5 - fx) * size.x, (0.5 - fy) * size.y));
    map.flyTo(map.unproject(centerPt, z), z, { duration: 0.55 });
  }

  function selectPlace(id, opts) {
    opts = opts || {};
    var found = markers.filter(function (m) { return m.place.id === id; })[0];
    var p = found ? found.place : searchPool().filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    if (window.matchMedia('(max-width:900px)').matches) closePanel();
    openDetail(p);
    if (opts.fly !== false && p.lat !== null && p.lng !== null) {
      focusPlace(p, opts.minZoom || 15);
    }
  }

  /* 소수 결과(≤ FEW_LIMIT)는 핀과 이름표가 한눈에 들어오도록 넉넉한 여백으로 맞춥니다 */
  function fitFew() {
    var pts = markers.map(function (m) { return [m.place.lat, m.place.lng]; });
    if (!pts.length) return;
    map.fitBounds(L.latLngBounds(pts), {
      paddingTopLeft: [56, 76],
      paddingBottomRight: [56, 104],
      maxZoom: 15,
      animate: true
    });
  }

  function fitLayer() {
    if (inSearch()) { fitSearch(); return; }
    var cfg = LAYERS[state.layer];
    var pts = markers.map(function (m) { return [m.place.lat, m.place.lng]; });
    if (!pts.length) { map.setView(cfg.center, cfg.zoom); return; }
    if (fewMode) { fitFew(); return; }   // 적은 결과는 기존 최소줌 제한 없이 핀에 맞춤
    var bounds = L.latLngBounds(pts);
    /* 여유(padding 24px)는 핀 반지름보다 넉넉해 가장자리 핀이 잘리지 않습니다. zoomSnap 0.25라
       화면 높이에 맞춰 9.75 같은 반 칸 배율로 '전북 14개 시·군을 가득·여유 있게' 담습니다. */
    var fitZoom = Math.min(map.getBoundsZoom(bounds, false, L.point(48, 48)), 12);
    if (fitZoom < cfg.minZoom) {
      // 점이 성기게 흩어져 너무 넓게(해외까지) 보이면 권역 기본 화면으로
      map.setView(cfg.center, cfg.zoom);
    } else {
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 12 });
    }
  }

  /* 통합 검색 결과가 한눈에 들어오도록 결과 범위에 맞춥니다 */
  function fitSearch() {
    var pts = markers.map(function (m) { return [m.place.lat, m.place.lng]; });
    if (!pts.length) return;
    if (fewMode) { fitFew(); return; }
    map.fitBounds(L.latLngBounds(pts), {
      paddingTopLeft: [36, 78],
      paddingBottomRight: [36, 72],
      maxZoom: 12,
      animate: true
    });
  }

  function setLayer(layer, opts) {
    opts = opts || {};
    if (!LAYERS[layer]) return;
    closeDetail();
    state.layer = layer;
    state.cat = 'all';
    state.region = 'all';
    state.favOnly = false;
    state.q = '';
    if ($('search')) $('search').value = '';
    if ($('clearSearch')) $('clearSearch').hidden = true;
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
      fitLayer();   // 결과 범위에 맞춤 — 많으면 숫자 묶음으로, 적으면 가까이 확대해 개별 핀으로
    });

    /* 아이콘(핀 모양) 범례 — 기본 접힘, 필요할 때만 펼칩니다 */
    if ($('btnLegend')) $('btnLegend').addEventListener('click', function () { toggleLegend(); });

    var search = $('search');
    var timer = null;
    function applySearch(openList) {
      clearTimeout(timer);
      var had = !!state.q;
      state.q = search.value.trim();
      $('clearSearch').hidden = !state.q;
      if (had && !state.q) closeDetail();          // 검색어를 지우면 검색 결과 상세 카드도 닫고 원래 탭으로
      if (state.q && !rvmsLoaded) loadRvms();     // 회수기 57곳도 검색 대상에 포함
      render();
      if (openList && window.matchMedia('(max-width:900px)').matches) openPanel();
      fitLayer();   // 통합 검색 결과(또는 검색어를 지우면 원래 탭) 범위에 맞춤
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
      search.value = ''; state.q = ''; $('clearSearch').hidden = true; closeDetail(); render(); fitLayer(); search.focus();
    });
    $('regionSelect').addEventListener('change', function () {
      state.region = this.value;
      render();
      fitLayer();
    });

    $('list').addEventListener('click', function (e) {
      if (e.target.closest('.item-fav')) return;      // 별 버튼은 장소 열기와 별개
      var head = e.target.closest('.group-head');
      if (head) { toggleGroup(head.closest('.group')); return; }   // 분류 그룹 접기·펼치기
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
    function openPanel() {
      $('panel').classList.add('is-open');
      $('btnList').textContent = '목록 닫기';
      /* 지도에서 핀을 고른 뒤 목록을 열면 그 항목으로 스크롤해 보여 줍니다 */
      if (pendingScrollId) {
        var pid = pendingScrollId;
        pendingScrollId = null;
        setTimeout(function () { markListItem(pid); }, 30);
      }
    }
    function closePanel() { $('panel').classList.remove('is-open'); $('btnList').textContent = '목록 보기'; }
    window.closePanel = closePanel;
    $('btnList').addEventListener('click', function () {
      $('panel').classList.contains('is-open') ? closePanel() : openPanel();
    });
    $('btnPanelClose').addEventListener('click', closePanel);
    $('panelGrab').addEventListener('click', closePanel);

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

    fetch('data.json?v=35', { cache: 'no-store' })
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
