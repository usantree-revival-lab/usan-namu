/* 되살림공유플랫폼 공통 스크립트
   2026-12-15 메인 간소화·하위 페이지 분리와 함께: 머리말 메뉴, 만화 크게 보기,
   옛 주소(#comics 등)를 새 페이지로 넘기는 일을 한 파일에서 맡습니다. */
(function () {
  'use strict';

  /* ── 1. 머리말 메뉴 (모바일 서랍 · 묶음 메뉴) ───────────── */
  var gnav = document.getElementById('gnav');
  var burger = document.querySelector('.burger');
  if (burger && gnav) {
    burger.addEventListener('click', function () {
      var open = gnav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    gnav.addEventListener('click', function (e) {
      if (!e.target.closest('a')) return;
      gnav.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.g-t'), function (btn) {
      btn.addEventListener('click', function () {
        var g = btn.parentNode;
        var open = g.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        Array.prototype.forEach.call(document.querySelectorAll('.g'), function (other) {
          if (other !== g) {
            other.classList.remove('open');
            var b = other.querySelector('.g-t');
            if (b) b.setAttribute('aria-expanded', 'false');
          }
        });
      });
    });
    document.addEventListener('click', function (e) {
      if (e.target.closest('.g')) return;
      Array.prototype.forEach.call(document.querySelectorAll('.g'), function (g) {
        g.classList.remove('open');
        var b = g.querySelector('.g-t');
        if (b) b.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (gnav.classList.contains('open')) {
        gnav.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ── 2. 만화 크게 보기 ─────────────────────────────────── */
  var lb = document.getElementById('lb');
  var img = document.getElementById('lbImg');
  var scr = document.getElementById('lbScroll');
  var cnt = document.getElementById('lbCount');
  if (lb && img && scr) {
    var list = [], at = 0, lastFocus = null;

    function paint() {
      var it = list[at] || {};
      img.src = it.src;
      img.alt = it.alt || it.title || '';
      if (cnt) cnt.textContent = list.length > 1 ? (at + 1) + ' / ' + list.length : '';
      scr.scrollTop = 0;
      var prev = document.getElementById('lbPrev');
      var next = document.getElementById('lbNext');
      if (prev) prev.hidden = list.length < 2;
      if (next) next.hidden = list.length < 2;
    }
    function open(items, i) {
      list = items; at = i || 0;
      lastFocus = document.activeElement;
      paint();
      lb.classList.add('on');
      document.body.style.overflow = 'hidden';
    }
    function close() {
      lb.classList.remove('on');
      document.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) {
        try { lastFocus.focus({ preventScroll: true }); } catch (e) { lastFocus.focus(); }
      }
      lastFocus = null;
    }
    function go(step) {
      if (list.length < 2) return;
      at = (at + step + list.length) % list.length;
      paint();
    }
    window.__lbOpen = open;

    var xBtn = document.getElementById('lbX');
    var pBtn = document.getElementById('lbPrev');
    var nBtn = document.getElementById('lbNext');
    if (xBtn) xBtn.addEventListener('click', close);
    if (pBtn) pBtn.addEventListener('click', function () { go(-1); });
    if (nBtn) nBtn.addEventListener('click', function () { go(1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target === scr) close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('on')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    });
    var x0 = null;
    scr.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) x0 = e.touches[0].clientX;
    }, { passive: true });
    scr.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    }, { passive: true });

    /* data-lb="묶음이름" 을 단 그림끼리 한 묶음으로 넘겨 봅니다. */
    var nodes = Array.prototype.slice.call(document.querySelectorAll('img[data-lb]'));
    var groups = {}, order = [];
    nodes.forEach(function (n) {
      var g = n.getAttribute('data-lb') || 'default';
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push(n);
      n.style.cursor = 'zoom-in';
    });
    order.forEach(function (g) {
      var node = groups[g];
      var items = node.map(function (n) {
        return {
          src: n.getAttribute('src'),
          alt: n.getAttribute('alt') || '',
          name: n.getAttribute('data-lb-name') || '우산나무-만화'
        };
      });
      node.forEach(function (n, i) {
        n.addEventListener('click', function () { open(items, i); });
        n.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(items, i); }
        });
      });
    });
  }

  /* ── 3. 우산 공유 거점 — 이름을 누르면 그 거점의 사진·주소가 열립니다 ── */
  var spots = document.querySelector('[data-spots]');
  if (spots) {
    var tabs = Array.prototype.slice.call(spots.querySelectorAll('.spot-tab'));
    var panels = Array.prototype.slice.call(spots.querySelectorAll('.spot-panel'));
    if (tabs.length && panels.length) {
      var selectSpot = function (tab, focus) {
        tabs.forEach(function (t) {
          var on = (t === tab);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
          t.tabIndex = on ? 0 : -1;
        });
        panels.forEach(function (p) {
          p.hidden = (p.id !== tab.getAttribute('aria-controls'));
        });
        if (focus) tab.focus();
      };
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { selectSpot(t, false); });
        t.addEventListener('keydown', function (e) {
          var n = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = tabs[(i + 1) % tabs.length];
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = tabs[(i - 1 + tabs.length) % tabs.length];
          else if (e.key === 'Home') n = tabs[0];
          else if (e.key === 'End') n = tabs[tabs.length - 1];
          if (n) { e.preventDefault(); selectSpot(n, true); }
        });
      });
      var now = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0];
      selectSpot(now, false);
    }
  }

  /* ── 4. 옛 주소 넘기기 ────────────────────────────────────
     메인에서 옮겨 간 자리(#comics·#scenes·#about …)를 가리키던
     블로그·미니앱·QR 링크가 그대로 열리도록 새 페이지로 넘깁니다. */
  if (document.body.getAttribute('data-moved') === '1') {
    var MOVE = {
      '#comics': 'umbrella/',
      '#comics-work': 'umbrella/',
      '#partners': 'umbrella/',
      '#p-umbrella': 'umbrella/',
      '#guide': 'umbrella/',
      '#activity': 'umbrella/',
      '#activity-video': 'umbrella/',
      '#scenes': 'umbrella/',
      '#about': 'about/',
      '#faq': 'about/',
      '#contact': 'about/',
      '#ask': 'about/'
    };
    var h = location.hash;
    if (h && MOVE[h]) location.replace(MOVE[h] + h);
  }
})();
