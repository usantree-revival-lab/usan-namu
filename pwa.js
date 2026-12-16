/* 되살림공유플랫폼 — 홈 화면에 추가(웹앱) 공통 스크립트 (2026-12-16)
   1) 서비스 워커 등록: 어느 지면에서 열어도 같은 워커(sw.js)를 씁니다.
   2) 안내 띠(#pwaBanner)가 있는 지면에서는 설치 안내를 띄웁니다.
      · Android 크롬·삼성인터넷: [앱으로 설치] 단추가 실제 설치 창을 엽니다(beforeinstallprompt).
      · iPhone 사파리: 설치 창이 없으므로 '공유 → 홈 화면에 추가' 한 줄만 안내합니다.
      · 이미 앱으로 열려 있거나(standalone) 최근에 닫았으면 띄우지 않습니다.
   띠를 넣지 않은 지면에서는 조용히 서비스 워커만 등록합니다. */
(function () {
  'use strict';

  /* ── 0. 이 파일이 놓인 곳 = 사이트 뿌리 ───────────────── */
  var script = document.currentScript;
  if (!script) {
    var all = document.getElementsByTagName('script');
    for (var i = all.length - 1; i >= 0; i--) {
      if (/pwa\.js(\?|$)/.test(all[i].src || '')) { script = all[i]; break; }
    }
  }
  var root = null;
  try { root = new URL('.', script ? script.src : location.href); } catch (e) { root = null; }

  /* ── 1. 서비스 워커 ──────────────────────────────────── */
  if (root && 'serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register(root.href + 'sw.js', { scope: root.pathname })
        .catch(function () { /* 등록이 안 되어도 홈페이지는 그대로 씁니다 */ });
    });
  }

  /* ── 2. 안내 띠 ──────────────────────────────────────── */
  var banner = document.getElementById('pwaBanner');
  if (!banner || window.top !== window.self) return;

  var KEY = 'usanPwaHide';          /* 닫은 날 · 'off'(이미 설치함) */
  var HIDE_DAYS = 30;               /* 닫으면 30일 동안 다시 띄우지 않습니다 */
  var titleEl = document.getElementById('pwaTitle');
  var descEl = document.getElementById('pwaDesc');
  var goBtn = document.getElementById('pwaGo');
  var closeBtn = document.getElementById('pwaClose');

  var deferred = null;              /* beforeinstallprompt 로 받아 둔 설치 창 */
  var shown = false;
  var closed = false;
  var hideTimer = 0;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function stored() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }

  function recentlyHidden() {
    var v = stored();
    if (!v) return false;
    if (v === 'off') return true;
    var p = v.split('-');
    if (p.length !== 3) return false;
    var then = new Date(+p[0], +p[1] - 1, +p[2]);
    if (isNaN(then.getTime())) return false;
    var now = new Date();
    var days = (new Date(now.getFullYear(), now.getMonth(), now.getDate()) - then) / 86400000;
    return days >= 0 && days < HIDE_DAYS;
  }

  function isStandalone() {
    try {
      if (window.matchMedia && (matchMedia('(display-mode: standalone)').matches ||
          matchMedia('(display-mode: fullscreen)').matches ||
          matchMedia('(display-mode: minimal-ui)').matches)) return true;
    } catch (e) {}
    return navigator.standalone === true;
  }

  function isIOS() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;   /* iPadOS 13+ */
  }

  /* 다른 창(이번 주 새 소식 팝업, 만화 크게 보기)이 떠 있으면 겹치지 않게 기다립니다. */
  function busy() {
    var wk = document.getElementById('wkPopup');
    if (wk && !wk.hidden) return true;
    var lb = document.getElementById('lb');
    if (lb && window.getComputedStyle && getComputedStyle(lb).display !== 'none') return true;
    return false;
  }

  function paint(kind) {
    if (kind === 'ios') {
      if (titleEl) titleEl.textContent = '되살림, 홈 화면에 추가';
      if (descEl) descEl.textContent = '공유 버튼 → ‘홈 화면에 추가’를 누르세요.';
      if (goBtn) goBtn.hidden = true;
    } else if (kind === 'manual') {
      if (titleEl) titleEl.textContent = '되살림, 홈 화면에 추가';
      if (descEl) descEl.textContent = '브라우저 메뉴에서 ‘앱 설치’나 ‘홈 화면에 추가’를 고르세요.';
      if (goBtn) goBtn.hidden = true;
    } else {
      if (titleEl) titleEl.textContent = '되살림, 홈 화면에 추가';
      if (descEl) descEl.textContent = '앱 아이콘처럼 바로 열 수 있습니다.';
      if (goBtn) { goBtn.hidden = false; goBtn.textContent = '앱으로 설치'; }
    }
  }

  function reveal() {
    if (shown || closed) return;
    shown = true;
    if (hideTimer) { window.clearTimeout(hideTimer); hideTimer = 0; }
    banner.hidden = false;
    if (window.requestAnimationFrame) requestAnimationFrame(function () { banner.classList.add('on'); });
    else banner.classList.add('on');
  }

  function hide() {
    shown = false;
    banner.classList.remove('on');
    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(function () { banner.hidden = true; hideTimer = 0; }, 220);
  }

  function close(remember) {
    closed = true;
    if (remember) store(dayKey(new Date()));
    hide();
  }

  /* 설치 창이 없는 브라우저(Firefox·데스크톱 사파리 등)는 띄우지 않습니다. */
  function maybeShow() {
    if (closed || isStandalone()) return;
    if (recentlyHidden()) return;

    if (deferred) { paint('install'); }
    else if (isIOS()) { paint('ios'); }
    else { return; }

    var tries = 0;
    var t = window.setInterval(function () {
      if (closed || isStandalone() || recentlyHidden()) { window.clearInterval(t); return; }
      if (!busy()) { window.clearInterval(t); reveal(); return; }
      if (++tries > 150) window.clearInterval(t);     /* 3분쯤 기다려도 자리가 안 나면 다음 방문에 */
    }, 1200);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    maybeShow();
  });

  window.addEventListener('appinstalled', function () {
    deferred = null;
    closed = true;
    store('off');
    hide();
  });

  if (goBtn) {
    goBtn.addEventListener('click', function () {
      if (!deferred) { displayIOSHint(); return; }
      var p = deferred;
      deferred = null;
      try { p.prompt(); } catch (e) {}
      var done = function (choice) {
        var ok = choice && (choice.outcome === 'accepted');
        if (ok) { store('off'); closed = true; hide(); }
        else close(true);
      };
      if (p.userChoice && p.userChoice.then) p.userChoice.then(done, function () { close(true); });
      else window.setTimeout(function () { hide(); }, 1000);
    });
  }

  function displayIOSHint() {
    paint('ios');
    reveal();
  }

  if (closeBtn) closeBtn.addEventListener('click', function () { close(true); });

  /* 바닥글의 ‘📲 홈 화면에 추가’ 같은 단추 — 닫은 뒤에도 다시 열 수 있게 합니다. */
  var openers = document.querySelectorAll('[data-pwa-open]');
  Array.prototype.forEach.call(openers, function (el) {
    if (isStandalone()) { el.hidden = true; return; }
    el.addEventListener('click', function (e) {
      e.preventDefault();
      closed = false;
      paint(deferred ? 'install' : (isIOS() ? 'ios' : 'manual'));
      reveal();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (shown && !banner.hidden && (e.key === 'Escape' || e.key === 'Esc')) close(true);
  });

  /* 첫 화면이 자리를 잡은 뒤에 조용히 살펴봅니다.
     Android·데스크톱 크롬은 beforeinstallprompt 이벤트가 올 때 위에서 띄웁니다. */
  if (isStandalone() || recentlyHidden()) return;
  if (isIOS()) window.setTimeout(maybeShow, 2600);
})();
