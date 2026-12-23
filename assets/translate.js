/*
 * ONE LINE, ONE WORLD — zero-cost inline translation
 * --------------------------------------------------
 * Uses MyMemory's free public translation API (no API key, no billing):
 *   GET https://api.mymemory.translated.net/get?q=...&langpair=source|target
 *
 * The API answers with CORS enabled (`access-control-allow-origin: *`) and
 * returns JSON shaped like:
 *   { responseData: { translatedText, match, detectedLanguage? },
 *     quotaFinished: false, responseStatus: 200, responseDetails: "" }
 *
 * Failure conditions we treat as "fall back":
 *   - network error or timeout (5 s)
 *   - quota / rate limit: HTTP 429, `responseStatus !== 200`, `quotaFinished === true`,
 *     or a `responseDetails` / `translatedText` starting with "MYMEMORY WARNING"
 *   - invalid response (bad JSON, empty or error text)
 *
 * Successful translations are cached in memory and in sessionStorage under
 * `olow.v1.tr.<noteId>:<targetLang>` so toggling Show original / Show
 * translation is instant and costs zero extra requests.
 *
 * Public API:
 *   OLOW.Translate.translate({ id, text, source, target }) -> Promise<{text, source, cached}>
 *   OLOW.Translate.cached(id, text, target)                -> {text, source} | null
 *   OLOW.Translate.clear()                                 -> clears the cache
 */
(function () {
  'use strict';

  var OLOW = window.OLOW = window.OLOW || {};

  var ENDPOINT = 'https://api.mymemory.translated.net/get';
  var TIMEOUT_MS = 5000;
  var STORE_PREFIX = 'olow.v1.tr.';
  var KNOWN_LANGS = ['en', 'ko', 'ja', 'es', 'fr', 'de'];

  var mem = {};
  var inflight = {};

  function makeError(code, detail) {
    var err = new Error(code);
    err.code = code;
    if (detail) err.detail = detail;
    return err;
  }

  function hashText(text) {
    var h = 2166136261;
    var s = String(text || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function cacheKey(id, target) {
    return String(id) + ':' + String(target);
  }

  function readSession(key) {
    try {
      var raw = window.sessionStorage.getItem(STORE_PREFIX + key);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || typeof obj.t !== 'string' || !obj.t) return null;
      return obj;
    } catch (e) {
      return null;
    }
  }

  function writeSession(key, entry) {
    try {
      window.sessionStorage.setItem(STORE_PREFIX + key, JSON.stringify(entry));
    } catch (e) {
      /* private mode or storage full — the in-memory cache still works */
    }
  }

  function cached(id, text, target) {
    var key = cacheKey(id, target);
    var sig = hashText(text);
    var entry = mem[key];
    if (!entry) {
      entry = readSession(key);
      if (entry) mem[key] = entry;
    }
    if (!entry || entry.h !== sig) return null;
    return { text: entry.t, source: entry.s || '' };
  }

  function normalizeStatus(value) {
    var n = typeof value === 'number' ? value : parseInt(String(value === undefined || value === null ? '' : value), 10);
    return isNaN(n) ? 0 : n;
  }

  function isErrorText(text) {
    var up = String(text || '').toUpperCase();
    if (!up) return true;
    if (up.indexOf('MYMEMORY WARNING') === 0) return true;
    if (up.indexOf('NO QUERY SPECIFIED') === 0) return true;
    if (up.indexOf('QUERY LENGTH LIMIT') === 0) return true;
    if (up.indexOf('PLEASE SELECT TWO DISTINCT LANGUAGES') === 0) return true;
    if (up.indexOf('IS AN INVALID') >= 0) return true;
    return false;
  }

  function fetchWithTimeout(url) {
    if (typeof window.AbortController === 'function') {
      var ctrl = new window.AbortController();
      var timer = window.setTimeout(function () {
        try { ctrl.abort(); } catch (e) { /* ignore */ }
      }, TIMEOUT_MS);
      return window.fetch(url, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        signal: ctrl.signal
      }).then(function (res) {
        window.clearTimeout(timer);
        return res;
      }, function (err) {
        window.clearTimeout(timer);
        if (err && err.name === 'AbortError') throw makeError('timeout');
        throw makeError('network');
      });
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = window.setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(makeError('timeout'));
      }, TIMEOUT_MS);
      window.fetch(url, { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' })
        .then(function (res) {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve(res);
        }, function () {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          reject(makeError('network'));
        });
    });
  }

  function translate(opts) {
    opts = opts || {};
    var id = String(opts.id || '');
    var text = String(opts.text || '').trim();
    var source = String(opts.source || '').toLowerCase();
    var target = String(opts.target || '').toLowerCase();

    if (!text) return Promise.reject(makeError('empty'));
    if (!target) return Promise.reject(makeError('invalid'));
    if (source && source === target) return Promise.reject(makeError('same'));

    var hit = cached(id, text, target);
    if (hit) {
      return Promise.resolve({ text: hit.text, source: hit.source, cached: true });
    }

    var key = cacheKey(id, target);
    if (inflight[key]) return inflight[key];

    var from = KNOWN_LANGS.indexOf(source) >= 0 ? source : 'Autodetect';
    var url = ENDPOINT +
      '?q=' + encodeURIComponent(text) +
      '&langpair=' + encodeURIComponent(from + '|' + target);

    var promise = fetchWithTimeout(url).then(function (res) {
      if (!res.ok) {
        if (res.status === 429) throw makeError('quota', 'HTTP 429');
        throw makeError('http', 'HTTP ' + res.status);
      }
      return res.json().catch(function () {
        throw makeError('invalid', 'bad json');
      });
    }).then(function (data) {
      if (!data || typeof data !== 'object') throw makeError('invalid', 'empty body');

      var status = normalizeStatus(data.responseStatus);
      if (data.quotaFinished === true) {
        throw makeError('quota', data.responseDetails || 'quotaFinished');
      }
      if (status !== 200) {
        throw makeError(status === 429 ? 'quota' : 'invalid', data.responseDetails || ('status ' + status));
      }

      var rd = data.responseData || {};
      var out = typeof rd.translatedText === 'string' ? rd.translatedText.trim() : '';
      if (isErrorText(out)) throw makeError('invalid', 'error text');
      if (data.responseDetails && /MYMEMORY WARNING/i.test(String(data.responseDetails))) {
        throw makeError('quota', data.responseDetails);
      }

      var detected = typeof rd.detectedLanguage === 'string' ? rd.detectedLanguage.toLowerCase() : '';
      var entry = {
        t: out,
        s: source || detected || '',
        h: hashText(text),
        ts: Date.now()
      };
      mem[key] = entry;
      writeSession(key, entry);
      return { text: out, source: entry.s, cached: false };
    }).then(function (result) {
      delete inflight[key];
      return result;
    }, function (err) {
      delete inflight[key];
      throw err;
    });

    inflight[key] = promise;
    return promise;
  }

  function clear() {
    mem = {};
    inflight = {};
    try {
      var keys = [];
      for (var i = 0; i < window.sessionStorage.length; i++) {
        var k = window.sessionStorage.key(i);
        if (k && k.indexOf(STORE_PREFIX) === 0) keys.push(k);
      }
      for (var j = 0; j < keys.length; j++) window.sessionStorage.removeItem(keys[j]);
    } catch (e) { /* ignore */ }
  }

  OLOW.Translate = {
    translate: translate,
    cached: cached,
    clear: clear,
    ENDPOINT: ENDPOINT,
    TIMEOUT_MS: TIMEOUT_MS,
    STORE_PREFIX: STORE_PREFIX
  };
})();
