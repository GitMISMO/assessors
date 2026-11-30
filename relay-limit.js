/* =============================================================================================================
   relay-limit.js: waiting out GitHub's hourly limit (CN-117, Nov 29, 2026; the app side of CN-014)

   Every MISMO app reads and saves through the save relay, and the relay uses one GitHub account with 5,000 calls an
   hour shared by all of them. On Nov 23, 2026 it ran out, and every save failed until the hour reset. This file is
   loaded by every page here before anything talks to the relay, and watches every call to the relay:

   - A rate-limit answer (HTTP 429, error RATE_LIMITED, or a message containing "rate limit exceeded") pauses every
     relay read for 5 minutes, or until the reset time the answer gives. While paused, a read is answered here with
     429 RATE_LIMITED without going to the relay at all, so a paused page spends none of the hour. The pause is shared
     with the other tabs and embedded pages on resources.mismo.org (localStorage), so they all wait together.
   - A save that hits the limit (or is made during a pause) is kept: it waits here and is sent again once the pause is
     over, as many times as it takes. The page's save never fails because of the limit, so nothing is taken back or
     lost. A quiet line at the foot of the screen says it will save shortly, and leaving the page while a save is
     waiting asks first.
   - Signing in (/auth/...) is not GitHub and is never paused.

   window.MISMO_RELAY_LIMIT: paused() (true while reads are paused), until() (when the pause ends, ms), waiting() (saves
   waiting), afterPause(fn) (a save whose own read was paused waits, counted in the quiet line, then runs fn), limited(e)
   (an error from a rate-limit answer), and test(ms) / clear() (start or end a pause by hand, for the checks).
   ============================================================================================================= */
(function () {
  'use strict';
  if (window.MISMO_RELAY_LIMIT || typeof window.fetch !== 'function') return;
  var KEY = 'mismo:relay-paused-until';
  var PAUSE = 5 * 60 * 1000, MAX = 65 * 60 * 1000;
  var RELAY_HOST = /^https:\/\/[a-z0-9]+\.lambda-url\.[a-z0-9-]+\.on\.aws\//i;
  var realFetch = window.fetch.bind(window);
  var until = 0, waiting = 0;

  function stored() { try { return Number(localStorage.getItem(KEY)) || 0; } catch (e) { return 0; } }
  function pausedUntil() { var s = stored(); if (s > until) until = s; return until > Date.now() ? until : 0; }
  function pauseTill(t) {
    t = Math.min(Math.max(t, Date.now() + 1000), Date.now() + MAX);
    if (t <= until) return;
    until = t;
    try { localStorage.setItem(KEY, String(t)); } catch (e) {}
    draw();
  }

  /* the reset time the answer gives, if any: resetAt / reset (ISO, seconds or ms), retryAfter (seconds), Retry-After */
  function resetFrom(json, res) {
    var now = Date.now(), v = json && (json.resetAt || json.reset || json.resetTime), t = NaN;
    if (v != null) {
      if (typeof v === 'number' || /^\d+$/.test(String(v))) { t = Number(v); if (t < 1e12) t *= 1000; }
      else t = Date.parse(v);
    }
    var after = json && json.retryAfter != null ? Number(json.retryAfter) : NaN;
    if (isNaN(after) && res && res.headers) after = Number(res.headers.get('Retry-After'));
    if (isNaN(t) && !isNaN(after) && after > 0) t = now + after * 1000;
    return !isNaN(t) && t > now ? t : now + PAUSE;
  }
  function isLimit(status, json) {
    if (status === 429) return true;
    if (!json) return false;
    if (json.error === 'RATE_LIMITED' || json.code === 'RATE_LIMITED') return true;
    return /rate limit exceeded/i.test(String(json.message || '') + ' ' + String(json.error || '') + ' ' + String(json.detail || ''));
  }
  function relayCall(url) {
    var u = String(url || '');
    if (!RELAY_HOST.test(u)) return false;
    var path = u.replace(RELAY_HOST, '/').split('?')[0];
    return !/^\/([^/]+\/)?(auth|version)(\/|$)/.test(path);
  }
  function pausedAnswer() {
    var body = JSON.stringify({ error: 'RATE_LIMITED', message: 'Paused: GitHub’s hourly limit was reached, so reads wait a few minutes.', resetAt: new Date(until).toISOString(), local: true });
    return new Response(body, { status: 429, headers: { 'Content-Type': 'application/json' } });
  }
  function sleepTill() { return new Promise(function (ok) { setTimeout(ok, Math.max(1000, (pausedUntil() || Date.now()) - Date.now() + 500)); }); }

  /* the quiet line, only while a save is waiting */
  function clock(t) { try { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function draw() {
    try {
      var box = document.getElementById('relay-limit-note');
      if (!waiting) { if (box) box.remove(); return; }
      if (!document.body) return;
      if (!box) {
        box = document.createElement('div'); box.id = 'relay-limit-note'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
        box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:7001;max-width:min(420px,calc(100vw - 32px));box-sizing:border-box;padding:8px 12px;border-radius:6px;' +
          'border-left:3px solid #74bfeb;background:#f6fafd;color:#0d314c;font:13px/1.4 "Libre Franklin",system-ui,sans-serif;box-shadow:0 4px 16px rgba(13,49,76,.14)';
        document.body.appendChild(box);
      }
      var at = pausedUntil();
      /* about the person's own save, calmly, naming nothing in the background (CN-120) */
      box.textContent = (waiting === 1 ? 'Your change' : 'Your ' + waiting + ' changes') + ' will save in a few minutes' +
        (at ? ' (about ' + clock(at) + ')' : '') + '. ' + (waiting === 1 ? 'It is' : 'They are') + ' kept here, so nothing is lost.';
    } catch (e) {}
  }
  window.addEventListener('beforeunload', function (e) { if (waiting) { e.preventDefault(); e.returnValue = ''; return ''; } });
  window.addEventListener('storage', function (e) { if (e.key === KEY) { pausedUntil(); draw(); } });

  function peek(res) {
    if (res.ok) return Promise.resolve(null);
    return res.clone().json().then(function (j) { return j || {}; }, function () { return {}; });
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (!relayCall(url)) return realFetch(input, init);
    var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var read = method === 'GET' || method === 'HEAD';
    if (read) {
      if (pausedUntil()) return Promise.resolve(pausedAnswer());
      return realFetch(input, init).then(function (res) {
        return peek(res).then(function (j) { if (isLimit(res.status, j)) pauseTill(resetFrom(j, res)); return res; });
      });
    }
    /* a save: kept until it goes through; it never fails because of the limit */
    var counted = false;
    function hold() { if (!counted) { counted = true; waiting++; } draw(); return sleepTill().then(attempt); }
    function done(x) { if (counted) { counted = false; waiting--; draw(); } return x; }
    function attempt() {
      if (pausedUntil()) return hold();
      return realFetch(input, init).then(function (res) {
        return peek(res).then(function (j) {
          if (isLimit(res.status, j)) { pauseTill(resetFrom(j, res)); return hold(); }
          return done(res);
        });
      }, function (e) { done(); throw e; });
    }
    return attempt();
  };

  /* for a save whose own read was paused: kept (and counted in the quiet line) until the pause is over, then fn() runs */
  function afterPause(fn) {
    waiting++; draw();
    return sleepTill().then(function () { waiting--; draw(); return fn(); }, function (e) { waiting--; draw(); throw e; });
  }
  function limited(e) {
    if (!e) return false;
    if (e.status === 429 || e.code === 'RATE_LIMITED' || e.message === 'RATE_LIMITED' || e.limited === true || /rate limit exceeded/i.test(String(e.message || ''))) return true;
    /* the relay passed GitHub's refusal on with another status: the answer started the pause, so it was the limit */
    return !!pausedUntil() && e.status !== 401 && e.status !== 404 && e.status !== 409 && !e.viewOnly;
  }

  window.MISMO_RELAY_LIMIT = {
    afterPause: afterPause,
    limited: limited,
    paused: function () { return !!pausedUntil(); },
    until: function () { return pausedUntil(); },
    waiting: function () { return waiting; },
    test: function (ms) { pauseTill(Date.now() + (ms || PAUSE)); },
    clear: function () { until = 0; try { localStorage.removeItem(KEY); } catch (e) {} draw(); }
  };
})();
