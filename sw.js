/* 되살림공유플랫폼 서비스 워커 (2026-12-16)
   ─ 목적: 홈 화면에 추가한 앱이 인터넷이 약하거나 끊겨도 열리도록 하는 최소한의 안전장치.
   ─ 원칙: 소식·지도 데이터는 몇 분마다 시트에서 새로 받아 오므로 **절대 예전 것을 먼저 보여 주지 않습니다.**
     · 지면(HTML)과 그림·글꼴 같은 정적 파일만 다루고, 언제나 네트워크를 먼저 시도합니다(network-first).
       성공하면 그 최신 응답을 그대로 돌려주고, 실패했을 때만 예전에 받아 둔 사본을 씁니다.
     · 시트 CSV·data.json 같은 데이터, 구글 시트·지도 타일·CDN·외부 영상처럼 우리 사이트 밖 요청,
       동영상 부분 요청(range)은 손대지 않고 그대로 통과시킵니다.
     · 설치는 조용히, 지면을 새로 열 때부터 적용합니다(작업 중인 화면을 가로채지 않음). */
'use strict';

var VERSION = 'v3';
var PREFIX = 'usan-pwa-';
var CACHE = PREFIX + VERSION;

/* 이 워커 파일의 위치에서 사이트 뿌리를 구합니다. (예: /usan-namu/) */
var ROOT = new URL('./', self.location).pathname;
var OFFLINE_URL = ROOT + 'offline.html';

var PRECACHE = [
  OFFLINE_URL,
  ROOT + 'icons/icon-192.png',
  ROOT + 'icons/icon-512.png',
  ROOT + 'icons/icon-maskable-512.png',
  ROOT + 'icons/apple-touch-icon.png',
  ROOT + 'home/assets/brand-usan-mark.png',   /* 연결 끊김 지면의 엠블럼(투명 배경) */
  ROOT + 'manifest.webmanifest'
];

/* 캐시해 두어도 되는 정적 파일. 그 밖(.json·.csv 등 데이터)은 손대지 않습니다. */
var STATIC_EXT = /\.(css|js|mjs|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf)$/i;
var MAX_BYTES = 3 * 1024 * 1024;               /* 3MB 넘는 파일은 캐시에 담지 않습니다 */

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    var cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(function (url) {
      return cache.add(new Request(url, { cache: 'reload' })).catch(function () { /* 하나 실패해도 설치는 계속 */ });
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (k) {
      if (k.indexOf(PREFIX) === 0 && k !== CACHE) return caches.delete(k);
    }));
  })());
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  /* 우리 사이트 밖(구글 시트·지도 타일·CDN·외부 링크)은 그대로 통과 */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(ROOT) !== 0) return;

  /* 동영상 등 부분 요청은 서비스 워커를 거치지 않게 합니다. */
  if (req.headers.get('range')) return;

  var isPage = req.mode === 'navigate';
  if (!isPage && !STATIC_EXT.test(url.pathname)) return;   /* 데이터 파일은 늘 네트워크에서 바로 */

  e.respondWith(handle(e, req, isPage));
});

async function handle(e, req, isPage) {
  var cache = await caches.open(CACHE);

  try {
    var res = await fetch(req);
    if (res && res.ok && (res.type === 'basic' || isPage)) {
      e.waitUntil(remember(cache, req, res.clone()));
    }
    return res;
  } catch (err) {
    var hit = await cache.match(req, { ignoreSearch: false });
    if (hit) return hit;
    if (isPage) {
      var off = await cache.match(OFFLINE_URL);
      if (off) return off;
    }
    return new Response('', { status: 504, statusText: 'offline' });
  }
}

function remember(cache, req, res) {
  var len = parseInt(res.headers.get('content-length') || '0', 10);
  if (len > MAX_BYTES) return Promise.resolve();
  return cache.put(req, res).catch(function () { /* 저장 공간이 모자라면 그냥 넘어갑니다 */ });
}
