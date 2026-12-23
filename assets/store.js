/*
 * ONE LINE, ONE WORLD — dual-mode storage adapter
 * ------------------------------------------------
 * Mode A (default, zero setup): curated starter notes + localStorage.
 * Mode B (live global wall, 0원 Supabase Free Tier): set SUPABASE_URL and
 *   SUPABASE_ANON_KEY in assets/config.js and run supabase/schema.sql.
 *
 * Public API (all async methods return a Promise):
 *   OLOW.Store.init()            -> Promise<notes[]>
 *   OLOW.Store.listNotes()       -> Promise<notes[]>
 *   OLOW.Store.getNote(id)
 *   OLOW.Store.addNote(fields)   -> Promise<note>
 *   OLOW.Store.heart(id)         -> Promise<{hearts, hearted, already}>
 *   OLOW.Store.report(id, reason)-> Promise<{hidden, already}>
 *   OLOW.Store.validateText(text)-> {ok, code, text}
 *   OLOW.Store.cooldownRemaining()-> seconds
 *   OLOW.Store.isHearted(id) / isLive() / liveFailed() / resetAll()
 */
(function () {
  'use strict';

  var OLOW = window.OLOW = window.OLOW || {};
  var CFG = window.OLOW_CONFIG || {};

  var K = {
    mine: 'olow.v1.mine',
    hearts: 'olow.v1.hearts',
    reports: 'olow.v1.reports',
    lastPost: 'olow.v1.lastPostAt',
    visitor: 'olow.v1.visitor'
  };
  var COOLDOWN_MS = 30000;
  var AUTO_HIDE_REPORTS = 3;
  var MAX_LEN = 180;
  var NOTE_LANGS = ['en', 'ko', 'ja', 'es', 'fr', 'de'];
  var COLORS = ['ivory', 'sage', 'peach', 'sky', 'butter', 'lavender'];
  var REASONS = ['spam', 'harassment', 'hate', 'personal_info', 'other'];

  var state = {
    live: false,
    liveFailed: false,
    liveNotes: [],
    mine: [],
    hearts: {},
    reports: {},
    visitor: '',
    notes: []
  };

  /* ---------------- localStorage helpers ---------------- */
  function readJSON(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage may be unavailable (private mode) */ }
  }
  function readRaw(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeRaw(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  function getVisitor() {
    var v = readRaw(K.visitor);
    if (v && v.length >= 6 && v.length <= 64) return v;
    var fresh;
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      fresh = 'v-' + window.crypto.randomUUID();
    } else {
      fresh = 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
    }
    writeRaw(K.visitor, fresh);
    return fresh;
  }

  function hasSupabase() {
    var url = (CFG.SUPABASE_URL || '').trim();
    var key = (CFG.SUPABASE_ANON_KEY || '').trim();
    return /^https:\/\/[a-z0-9.-]+/i.test(url) && key.length > 20 && key.indexOf('YOUR_') !== 0;
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = {
      apikey: CFG.SUPABASE_ANON_KEY.trim(),
      Authorization: 'Bearer ' + CFG.SUPABASE_ANON_KEY.trim(),
      'Content-Type': 'application/json'
    };
    if (opts.prefer) headers.Prefer = opts.prefer;
    var init = {
      method: opts.method || 'GET',
      headers: headers,
      cache: 'no-store'
    };
    if (opts.body) init.body = JSON.stringify(opts.body);
    return window.fetch(CFG.SUPABASE_URL.trim().replace(/\/+$/, '') + '/rest/v1/' + path, init);
  }

  function normalizeLive(row) {
    return {
      id: row.id,
      theme: parseInt(row.theme, 10) || 1,
      text: String(row.text || ''),
      lang: row.lang || 'en',
      country: row.country || 'XX',
      nickname: row.nickname || '',
      color: COLORS.indexOf(row.color) >= 0 ? row.color : 'ivory',
      hearts: parseInt(row.hearts, 10) || 0,
      created_at: row.created_at || new Date().toISOString(),
      seed: !!row.seed,
      live: true
    };
  }

  function clone(o) {
    var out = {};
    for (var k in o) {
      if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k];
    }
    return out;
  }

  function reportCount(id) {
    var r = state.reports[id];
    if (!r) return 0;
    return Array.isArray(r) ? r.length : 1;
  }

  function buildNotes() {
    var out = [];
    var i, n;

    // 1) curated starter notes (always present so the wall is never empty)
    var seeds = OLOW.SEED_NOTES || [];
    for (i = 0; i < seeds.length; i++) {
      n = clone(seeds[i]);
      if (reportCount(n.id) >= AUTO_HIDE_REPORTS) continue;
      n.hearts = (parseInt(n.hearts, 10) || 0) + (state.hearts[n.id] ? 1 : 0);
      n.starter = true;
      out.push(n);
    }

    // 2) notes written on this device (local mode, or kept from before live mode)
    for (i = 0; i < state.mine.length; i++) {
      n = clone(state.mine[i]);
      if (reportCount(n.id) >= AUTO_HIDE_REPORTS) continue;
      n.hearts = (parseInt(n.hearts, 10) || 0) + (state.hearts[n.id] ? 1 : 0);
      n.mine = true;
      out.push(n);
    }

    // 3) live notes from Supabase
    if (state.live && state.liveNotes.length) {
      for (i = 0; i < state.liveNotes.length; i++) {
        n = clone(state.liveNotes[i]);
        if (reportCount(n.id) >= AUTO_HIDE_REPORTS) continue;
        // live heart counts already include this visitor's reaction (from the view)
        n.hearts = parseInt(n.hearts, 10) || 0;
        out.push(n);
      }
    }

    out.sort(function (a, b) {
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });
    state.notes = out;
    return out;
  }

  function loadFromSupabase() {
    if (!state.live) {
      state.notes = buildNotes();
      return Promise.resolve(state.notes);
    }
    var q = 'notes_public?select=id,theme,text,lang,country,nickname,color,seed,hearts,created_at&order=created_at.desc&limit=1000';
    return api(q, { method: 'GET' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (rows) {
        state.liveFailed = false;
        state.liveNotes = (rows || []).map(normalizeLive);
        state.notes = buildNotes();
        return state.notes;
      })
      .catch(function () {
        state.liveFailed = true;
        state.liveNotes = [];
        state.notes = buildNotes();
        return state.notes;
      });
  }

  function init() {
    state.mine = readJSON(K.mine, []);
    if (!Array.isArray(state.mine)) state.mine = [];
    state.hearts = readJSON(K.hearts, {}) || {};
    state.reports = readJSON(K.reports, {}) || {};
    state.visitor = getVisitor();
    state.live = hasSupabase();
    state.liveFailed = false;
    return loadFromSupabase();
  }

  function listNotes() {
    if (state.notes && state.notes.length) return Promise.resolve(state.notes);
    return loadFromSupabase();
  }

  function getNote(id) {
    if (!state.notes) buildNotes();
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].id === id) return state.notes[i];
    }
    return null;
  }

  /* ---------------- validation & moderation ---------------- */
  var URL_RE = /(https?:\/\/|www\.)/i;
  var DOMAIN_RE = /\b[a-z0-9][a-z0-9-]{0,62}\.(?:com|net|org|io|co|me|kr|jp|es|fr|de|ly|app|shop|store|xyz|info|biz|link|site|online|top|ru|cn|to|gg|tv|cc)\b/i;
  var EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  var PHONE_RE = /\+?\d[\d\s().-]{8,}\d/g;

  var BAD_WORDS = [
    // English
    'fuck', 'fucks', 'fucked', 'fucker', 'shit', 'shitty', 'bitch', 'bitches', 'asshole', 'cunt', 'whore', 'slut', 'retard', 'nigger', 'nigga', 'faggot', 'kys',
    // 한국어
    '씨발', '시발', '개새끼', '좆', '병신', '미친년', '미친놈', '꺼져라', '엿먹', '죽어라',
    // 日本語
    '死ね', '消えろ', 'クソ', 'レイプ',
    // Español
    'puta', 'puto', 'mierda', 'cabrón', 'cabron', 'chingar', 'joder', 'maricón', 'maricon', 'zorra', 'pendejo',
    // Français
    'putain', 'connard', 'salope', 'enculé', 'encule', 'merde',
    // Deutsch
    'scheiße', 'scheisse', 'fick', 'hurensohn', 'wichser'
  ];
  var BAD_LATIN_RE = (function () {
    var latin = ['fuck', 'fucks', 'fucked', 'fucker', 'shit', 'shitty', 'bitch', 'bitches', 'asshole', 'cunt', 'whore', 'slut', 'retard', 'nigger', 'nigga', 'faggot', 'kys',
      'puta', 'puto', 'mierda', 'cabrón', 'cabron', 'chingar', 'joder', 'maricón', 'maricon', 'zorra', 'pendejo',
      'putain', 'connard', 'salope', 'enculé', 'encule', 'merde', 'scheiße', 'scheisse', 'fick', 'hurensohn', 'wichser'];
    return new RegExp('(?:^|[^a-zà-ÿ])(' + latin.join('|') + ')(?:$|[^a-zà-ÿ])', 'i');
  })();
  var BAD_CJK = ['씨발', '시발', '개새끼', '좆', '병신', '미친년', '미친놈', '꺼져라', '엿먹', '죽어라', '死ね', '消えろ', 'クソ', 'レイプ'];

  function containsProfanity(text) {
    if (BAD_LATIN_RE.test(text)) return true;
    for (var i = 0; i < BAD_CJK.length; i++) {
      if (text.indexOf(BAD_CJK[i]) >= 0) return true;
    }
    return false;
  }

  function hasPhone(text) {
    var m = text.match(PHONE_RE);
    if (!m) return false;
    for (var i = 0; i < m.length; i++) {
      var digits = m[i].replace(/\D/g, '');
      if (digits.length >= 9 && digits.length <= 15) return true;
    }
    return false;
  }

  function isSpam(text) {
    // 8+ same character in a row
    if (/(.)\1{7,}/.test(text)) return true;
    // same 2-char chunk repeated 6+ times (e.g. "hahahahahaha" is fine? limit)
    if (/(.{2,6})\1{5,}/i.test(text)) return true;
    // same word repeated 5+ times
    var words = text.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; });
    if (words.length >= 5) {
      var counts = {};
      for (var i = 0; i < words.length; i++) {
        counts[words[i]] = (counts[words[i]] || 0) + 1;
        if (counts[words[i]] >= 5) return true;
      }
    }
    // nearly nothing but one glyph
    var uniq = {};
    for (var j = 0; j < text.length; j++) uniq[text.charAt(j)] = true;
    if (text.length > 10 && Object.keys(uniq).length <= 2) return true;
    return false;
  }

  function validateText(raw) {
    var text = String(raw || '').replace(/\s+/g, ' ').trim();
    if (text.length < 2) return { ok: false, code: 'short', text: text };
    if (text.length > MAX_LEN) return { ok: false, code: 'long', text: text };
    if (URL_RE.test(text) || DOMAIN_RE.test(text) || EMAIL_RE.test(text) || hasPhone(text)) {
      return { ok: false, code: 'url', text: text };
    }
    if (containsProfanity(text)) return { ok: false, code: 'profanity', text: text };
    if (isSpam(text)) return { ok: false, code: 'spam', text: text };
    return { ok: true, code: '', text: text };
  }

  function validateNickname(raw) {
    var nick = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 24);
    if (!nick) return '';
    if (URL_RE.test(nick) || EMAIL_RE.test(nick) || DOMAIN_RE.test(nick) || hasPhone(nick)) return '';
    return nick;
  }

  function crisisCheck(text) {
    var t = String(text || '').toLowerCase();
    var cues = ['kill myself', 'killing myself', 'end my life', 'suicide', 'suicid', 'want to die', '자살', '죽고 싶', '죽고싶', '사라지고 싶', '사라지고싶', '死にたい', '消えたい', 'suicidarme', 'quiero morir', 'quitarme la vida'];
    for (var i = 0; i < cues.length; i++) {
      if (t.indexOf(cues[i]) >= 0) return true;
    }
    return false;
  }

  function cooldownRemaining() {
    var last = parseInt(readRaw(K.lastPost), 10) || 0;
    var left = COOLDOWN_MS - (Date.now() - last);
    if (left <= 0) return 0;
    return Math.ceil(left / 1000);
  }

  /* ---------------- mutations ---------------- */
  function makeError(code, extra) {
    var err = new Error(code);
    err.code = code;
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) err[k] = extra[k];
      }
    }
    return err;
  }

  function addNote(fields) {
    fields = fields || {};
    var check = validateText(fields.text);
    if (!check.ok) return Promise.reject(makeError(check.code));
    var left = cooldownRemaining();
    if (left > 0) return Promise.reject(makeError('cooldown', { seconds: left }));

    var theme = parseInt(fields.theme, 10);
    if (!(theme >= 1 && theme <= 7)) theme = 1;
    var lang = NOTE_LANGS.indexOf(fields.lang) >= 0 ? fields.lang : 'en';
    var color = COLORS.indexOf(fields.color) >= 0 ? fields.color : 'ivory';
    var country = String(fields.country || 'XX').toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) country = 'XX';
    var nickname = validateNickname(fields.nickname);
    var text = check.text;

    if (!state.live) {
      var note = {
        id: 'n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
        theme: theme,
        text: text,
        lang: lang,
        country: country,
        nickname: nickname,
        color: color,
        hearts: 0,
        created_at: new Date().toISOString(),
        seed: false
      };
      state.mine.unshift(note);
      writeJSON(K.mine, state.mine);
      writeRaw(K.lastPost, String(Date.now()));
      buildNotes();
      return Promise.resolve(clone(note));
    }

    // live mode — insert into Supabase (return=minimal: anon cannot SELECT the base table)
    return api('notes', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        theme: theme,
        text: text,
        lang: lang,
        country: country,
        nickname: nickname,
        color: color,
        visitor_id: state.visitor
      }
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (body) {
          if (body && body.toLowerCase().indexOf('cooldown') >= 0) {
            throw makeError('cooldown', { seconds: 30, db: true });
          }
          throw makeError('network', { status: res.status, detail: body });
        });
      }
      writeRaw(K.lastPost, String(Date.now()));
      // read the new row back from the public view (never exposes visitor_id)
      var q = 'notes_public?select=id,theme,text,lang,country,nickname,color,seed,hearts,created_at' +
        '&text=eq.' + encodeURIComponent(text) + '&order=created_at.desc&limit=1';
      return api(q, { method: 'GET' })
        .then(function (r2) { return r2.ok ? r2.json() : []; })
        .catch(function () { return []; });
    }).then(function (rows) {
      if (Array.isArray(rows) && rows.length) {
        var added = normalizeLive(rows[0]);
        added.seed = false;
        state.liveNotes.unshift(added);
        buildNotes();
        return clone(added);
      }
      // fallback: reload the whole wall and return the newest note
      return loadFromSupabase().then(function () {
        return state.liveNotes.length ? clone(state.liveNotes[0]) : { id: 'pending', theme: theme, text: text, lang: lang, country: country, nickname: nickname, color: color, hearts: 0, created_at: new Date().toISOString(), seed: false, live: true };
      });
    });
  }

  function heart(id) {
    if (state.hearts[id]) {
      var existing = getNote(id);
      return Promise.resolve({ hearts: existing ? existing.hearts : 0, hearted: true, already: true });
    }
    var note = getNote(id);
    if (!note) return Promise.reject(makeError('notfound'));

    // starter notes & device-local notes: one-way heart kept on this device
    if (note.seed || note.mine || !state.live || !note.live) {
      state.hearts[id] = true;
      writeJSON(K.hearts, state.hearts);
      buildNotes();
      var updated = getNote(id);
      return Promise.resolve({ hearts: updated ? updated.hearts : 1, hearted: true, already: false });
    }

    // live visitor note: insert reaction row (unique per note + visitor)
    return api('reactions', {
      method: 'POST',
      prefer: 'return=minimal',
      body: { note_id: id, visitor_id: state.visitor }
    }).then(function (res) {
      if (!res.ok && res.status !== 409) {
        throw makeError('network', { status: res.status });
      }
      state.hearts[id] = true;
      writeJSON(K.hearts, state.hearts);
      // read back the fresh count from the public view
      return api('notes_public?select=hearts&id=eq.' + encodeURIComponent(id), { method: 'GET' })
        .then(function (r2) { return r2.ok ? r2.json() : []; })
        .then(function (rows) {
          var fresh = Array.isArray(rows) && rows.length ? parseInt(rows[0].hearts, 10) || 0 : null;
          if (fresh !== null) {
            for (var i = 0; i < state.liveNotes.length; i++) {
              if (state.liveNotes[i].id === id) state.liveNotes[i].hearts = fresh;
            }
          }
          buildNotes();
          var after = getNote(id);
          return { hearts: after ? after.hearts : (fresh || 0), hearted: true, already: false };
        });
    });
  }

  function report(id, reason) {
    if (REASONS.indexOf(reason) < 0) reason = 'other';
    var note = getNote(id);
    if (!note) return Promise.reject(makeError('notfound'));

    // starter notes & device-local notes (or live fallback): count on this device.
    // Each report tap counts here so the 3-report auto-hide can be seen locally
    // without a server (in live mode the database enforces one report per visitor).
    if (note.seed || note.mine || !state.live || !note.live) {
      var arr = state.reports[id];
      if (!Array.isArray(arr)) arr = arr ? [arr] : [];
      arr.push(reason);
      state.reports[id] = arr;
      writeJSON(K.reports, state.reports);
      var hidden = arr.length >= AUTO_HIDE_REPORTS;
      buildNotes();
      return Promise.resolve({ hidden: hidden, already: false, count: arr.length });
    }

    // live visitor note: one report per visitor per note
    var existing = state.reports[id];
    if (existing && (Array.isArray(existing) ? existing.length : 1) > 0) {
      return Promise.resolve({ hidden: reportCount(id) >= AUTO_HIDE_REPORTS, already: true });
    }

    // insert report row; DB trigger auto-hides at 3 reports
    return api('reports', {
      method: 'POST',
      prefer: 'return=minimal',
      body: { note_id: id, reason: reason, visitor_id: state.visitor }
    }).then(function (res) {
      if (res.status === 409) {
        state.reports[id] = [reason];
        writeJSON(K.reports, state.reports);
        return { hidden: false, already: true };
      }
      if (!res.ok) throw makeError('network', { status: res.status });
      state.reports[id] = [reason];
      writeJSON(K.reports, state.reports);
      return api('notes_public?select=id&id=eq.' + encodeURIComponent(id), { method: 'GET' })
        .then(function (r2) { return r2.ok ? r2.json() : null; })
        .then(function (rows) {
          var nowHidden = Array.isArray(rows) && rows.length === 0;
          if (nowHidden) {
            state.liveNotes = state.liveNotes.filter(function (n) { return n.id !== id; });
          }
          buildNotes();
          return { hidden: nowHidden, already: false };
        });
    });
  }

  /* ---------------- misc helpers ---------------- */
  function isHearted(id) { return !!state.hearts[id]; }
  function isLive() { return state.live; }
  function liveFailed() { return state.liveFailed; }
  function myReportCount(id) { return reportCount(id); }

  function flagEmoji(code) {
    if (!code || !/^[A-Z]{2}$/i.test(code) || code.toUpperCase() === 'XX') return '🌍';
    var cc = code.toUpperCase();
    var a = 0x1F1E6;
    return String.fromCodePoint(a + cc.charCodeAt(0) - 65) + String.fromCodePoint(a + cc.charCodeAt(1) - 65);
  }

  function translateUrl(text, targetLang) {
    var tl = targetLang || 'en';
    return 'https://translate.google.com/?sl=auto&tl=' + encodeURIComponent(tl) +
      '&text=' + encodeURIComponent(text) + '&op=translate';
  }

  function resetAll() {
    try {
      window.localStorage.removeItem(K.mine);
      window.localStorage.removeItem(K.hearts);
      window.localStorage.removeItem(K.reports);
      window.localStorage.removeItem(K.lastPost);
    } catch (e) { /* ignore */ }
    state.mine = [];
    state.hearts = {};
    state.reports = {};
    buildNotes();
  }

  OLOW.Store = {
    init: init,
    listNotes: listNotes,
    getNote: getNote,
    addNote: addNote,
    heart: heart,
    report: report,
    validateText: validateText,
    validateNickname: validateNickname,
    crisisCheck: crisisCheck,
    cooldownRemaining: cooldownRemaining,
    isHearted: isHearted,
    isLive: isLive,
    liveFailed: liveFailed,
    myReportCount: myReportCount,
    flagEmoji: flagEmoji,
    translateUrl: translateUrl,
    resetAll: resetAll,
    MAX_LEN: MAX_LEN,
    REASONS: REASONS,
    COLORS: COLORS,
    NOTE_LANGS: NOTE_LANGS
  };
})();
