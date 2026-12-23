/*
 * ONE LINE, ONE WORLD — dual-mode storage adapter (v3)
 * -----------------------------------------------------
 * REAL PEOPLE ONLY: the canvas shows notes written by real visitors.
 * The bundled starter notes (assets/seed.js) are kept in the repository
 * untouched but are never placed on the canvas.
 *
 * Mode A (default, zero setup): notes stay in this browser (localStorage).
 * Mode B (live global canvas, 0원 Supabase Free Tier): set SUPABASE_URL and
 *   SUPABASE_ANON_KEY in assets/config.js and run supabase/schema.sql.
 *
 * A note looks like:
 *   {
 *     id, text, date_key: 'YYYY-MM-DD' (UTC),
 *     note_kind: 'question' | 'free',
 *     font_style: 'serif' | 'sans' | 'hand' | 'mono',
 *     paper_color: 'cream' | 'butter' | 'sky' | 'peach' | 'sage' | 'rose',
 *     lang, country, nickname, theme, color (legacy mirror), hearts,
 *     created_at, seed: false, live?: true, mine?: true
 *   }
 *
 * Public API (all async methods return a Promise unless noted):
 *   OLOW.Store.init()               -> Promise<notes[]>
 *   OLOW.Store.listNotes()          -> Promise<notes[]>
 *   OLOW.Store.listByDate(key)      -> Promise<notes[]>
 *   OLOW.Store.getNote(id)
 *   OLOW.Store.addNote(fields)      -> Promise<note>
 *   OLOW.Store.heart(id)            -> Promise<{hearts, hearted, already}>
 *   OLOW.Store.report(id, reason)   -> Promise<{hidden, already}>
 *   OLOW.Store.getStats(dateKey)    -> Promise<{visitorsToday, visitorsTotal, notesOnDate}>
 *   OLOW.Store.validateText(text)   -> {ok, code, text}
 *   OLOW.Store.cooldownRemaining()  -> seconds (sync)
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
    visitor: 'olow.v1.visitor',
    lastVisitDay: 'olow.v1.lastVisitDay'
  };
  var COOLDOWN_MS = 30000;
  var AUTO_HIDE_REPORTS = 3;
  var MAX_LEN = 180;
  var NOTE_LANGS = ['en', 'ko', 'ja', 'es', 'fr', 'de'];
  var PAPER_COLORS = ['cream', 'butter', 'sky', 'peach', 'sage', 'rose'];
  var FONT_STYLES = ['serif', 'sans', 'hand', 'mono'];
  var KINDS = ['question', 'free'];
  var REASONS = ['spam', 'harassment', 'hate', 'personal_info', 'other'];

  // v1/v2 ink tones -> v3 film-paper tones (old notes are never lost)
  var LEGACY_COLOR = {
    ivory: 'cream', butter: 'butter', sky: 'sky', peach: 'peach',
    sage: 'sage', lavender: 'rose', cream: 'cream', rose: 'rose'
  };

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

  /* ---------------- small helpers ---------------- */
  function pad(n, width) {
    var s = String(n);
    while (s.length < width) s = '0' + s;
    return s;
  }

  function utcKeyOf(value) {
    var d = value ? new Date(value) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1, 2) + '-' + pad(d.getUTCDate(), 2);
  }

  function isValidDateKey(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key || ''))) return false;
    var p = String(key).split('-');
    var d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)));
    return d.getUTCFullYear() === parseInt(p[0], 10) &&
      d.getUTCMonth() === parseInt(p[1], 10) - 1 &&
      d.getUTCDate() === parseInt(p[2], 10);
  }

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
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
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

  function clone(o) {
    var out = {};
    for (var k in o) {
      if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k];
    }
    return out;
  }

  function hasSupabase() {
    var url = (CFG.SUPABASE_URL || '').trim();
    var key = (CFG.SUPABASE_ANON_KEY || '').trim();
    return /^https:\/\/[a-z0-9.-]+/i.test(url) && key.length > 20 && key.indexOf('YOUR_') !== 0;
  }

  function api(path, opts) {
    opts = opts || {};
    var key = CFG.SUPABASE_ANON_KEY.trim();
    var headers = {
      apikey: key,
      'Content-Type': 'application/json'
    };
    // Legacy anon keys are JWTs (eyJ...) and are also sent as a Bearer token.
    // Newer publishable keys (sb_publishable_...) are not JWTs: they go in
    // `apikey` only, with no Authorization header.
    if (key.indexOf('eyJ') === 0) headers.Authorization = 'Bearer ' + key;
    if (opts.prefer) headers.Prefer = opts.prefer;
    if (opts.headers) {
      for (var h in opts.headers) {
        if (Object.prototype.hasOwnProperty.call(opts.headers, h)) headers[h] = opts.headers[h];
      }
    }
    var init = {
      method: opts.method || 'GET',
      headers: headers,
      cache: 'no-store'
    };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    return window.fetch(CFG.SUPABASE_URL.trim().replace(/\/+$/, '') + '/rest/v1/' + path, init);
  }

  /* ---------------- normalisation & migration ---------------- */
  function normalizeNote(raw, isLive) {
    var created = raw.created_at || new Date().toISOString();
    var n = clone(raw);
    n.id = String(n.id || ('n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)));
    n.text = String(n.text || '');
    n.lang = NOTE_LANGS.indexOf(n.lang) >= 0 ? n.lang : 'en';
    n.country = /^[A-Za-z]{2}$/.test(String(n.country || '')) ? String(n.country).toUpperCase() : 'XX';
    n.nickname = String(n.nickname || '').slice(0, 24);
    n.created_at = created;
    n.date_key = isValidDateKey(n.date_key) ? n.date_key : utcKeyOf(created);
    n.note_kind = n.note_kind === 'free' ? 'free' : 'question';
    n.font_style = FONT_STYLES.indexOf(n.font_style) >= 0 ? n.font_style : 'serif';
    n.paper_color = PAPER_COLORS.indexOf(n.paper_color) >= 0
      ? n.paper_color
      : (LEGACY_COLOR[n.color] || 'cream');
    n.color = n.paper_color; // legacy mirror, kept for old helpers
    n.theme = parseInt(n.theme, 10) || 1;
    n.hearts = parseInt(n.hearts, 10) || 0;
    n.seed = false;
    if (isLive) n.live = true;
    return n;
  }

  function normalizeLive(row) {
    if (row && (row.seed === true)) return null; // real visitors only
    var n = normalizeNote(row, true);
    n.hearts = parseInt(row.hearts, 10) || 0;
    return n;
  }

  function migrateMine() {
    var list = readJSON(K.mine, []);
    if (!Array.isArray(list)) list = [];
    var changed = false;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      if (!raw || typeof raw !== 'object') { changed = true; continue; }
      if (raw.seed === true) { changed = true; continue; } // never show starter notes
      var before = raw.date_key + '|' + raw.note_kind + '|' + raw.font_style + '|' + raw.paper_color;
      var n = normalizeNote(raw, false);
      var after = n.date_key + '|' + n.note_kind + '|' + n.font_style + '|' + n.paper_color;
      if (before !== after) changed = true;
      out.push(n);
    }
    if (changed) writeJSON(K.mine, out);
    return out;
  }

  function reportCount(id) {
    var r = state.reports[id];
    if (!r) return 0;
    return Array.isArray(r) ? r.length : 1;
  }

  function buildNotes() {
    var out = [];
    var seen = {};
    var i, n;

    // 1) notes written on this device
    for (i = 0; i < state.mine.length; i++) {
      n = clone(state.mine[i]);
      if (reportCount(n.id) >= AUTO_HIDE_REPORTS) continue;
      n.hearts = (parseInt(n.hearts, 10) || 0) + (state.hearts[n.id] ? 1 : 0);
      n.mine = true;
      seen[n.id] = true;
      out.push(n);
    }

    // 2) live notes from Supabase (real visitors only)
    if (state.live && state.liveNotes.length) {
      for (i = 0; i < state.liveNotes.length; i++) {
        n = clone(state.liveNotes[i]);
        if (seen[n.id]) continue;
        if (reportCount(n.id) >= AUTO_HIDE_REPORTS) continue;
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
    var q = 'notes_public?select=id,theme,text,lang,country,nickname,color,seed,hearts,created_at,date_key,note_kind,font_style,paper_color' +
      '&order=created_at.desc&limit=2000';
    return api(q, { method: 'GET' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (rows) {
        state.liveFailed = false;
        var list = [];
        for (var i = 0; i < (rows || []).length; i++) {
          var n = normalizeLive(rows[i]);
          if (n) list.push(n);
        }
        state.liveNotes = list;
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
    state.mine = migrateMine();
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

  function listByDate(dateKey) {
    return listNotes().then(function (notes) {
      var out = [];
      for (var i = 0; i < notes.length; i++) {
        if (notes[i].date_key === dateKey) out.push(notes[i]);
      }
      return out;
    });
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
    if (/(.)\1{7,}/.test(text)) return true;
    if (/(.{2,6})\1{5,}/i.test(text)) return true;
    var words = text.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; });
    if (words.length >= 5) {
      var counts = {};
      for (var i = 0; i < words.length; i++) {
        counts[words[i]] = (counts[words[i]] || 0) + 1;
        if (counts[words[i]] >= 5) return true;
      }
    }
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

    var lang = NOTE_LANGS.indexOf(fields.lang) >= 0 ? fields.lang : 'en';
    var paper = PAPER_COLORS.indexOf(fields.paper_color) >= 0 ? fields.paper_color : 'cream';
    var font = FONT_STYLES.indexOf(fields.font_style) >= 0 ? fields.font_style : 'serif';
    var kind = fields.note_kind === 'free' ? 'free' : 'question';
    var dateKey = isValidDateKey(fields.date_key) ? fields.date_key : utcKeyOf(new Date());
    var country = String(fields.country || 'XX').toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) country = 'XX';
    var nickname = validateNickname(fields.nickname);
    var text = check.text;
    if (!state.live) {
      var note = {
        id: 'n-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
        theme: 1,
        text: text,
        lang: lang,
        country: country,
        nickname: nickname,
        color: paper,
        paper_color: paper,
        font_style: font,
        note_kind: kind,
        date_key: dateKey,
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
    var body = {
      text: text,
      lang: lang,
      country: country,
      nickname: nickname,
      color: 'ivory',
      visitor_id: state.visitor,
      date_key: dateKey,
      note_kind: kind,
      font_style: font,
      paper_color: paper
    };
    return api('notes', {
      method: 'POST',
      prefer: 'return=minimal',
      body: body
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (respBody) {
          if (respBody && respBody.toLowerCase().indexOf('cooldown') >= 0) {
            throw makeError('cooldown', { seconds: 30, db: true });
          }
          throw makeError('network', { status: res.status, detail: respBody });
        });
      }
      writeRaw(K.lastPost, String(Date.now()));
      var q = 'notes_public?select=id,theme,text,lang,country,nickname,color,seed,hearts,created_at,date_key,note_kind,font_style,paper_color' +
        '&text=eq.' + encodeURIComponent(text) + '&order=created_at.desc&limit=1';
      return api(q, { method: 'GET' })
        .then(function (r2) { return r2.ok ? r2.json() : []; })
        .catch(function () { return []; });
    }).then(function (rows) {
      if (Array.isArray(rows) && rows.length) {
        var added = normalizeLive(rows[0]);
        if (added) {
          added.seed = false;
          state.liveNotes.unshift(added);
          buildNotes();
          return clone(added);
        }
      }
      return loadFromSupabase().then(function () {
        return state.liveNotes.length ? clone(state.liveNotes[0]) : {
          id: 'pending', theme: 1, text: text, lang: lang, country: country, nickname: nickname,
          color: paper, paper_color: paper, font_style: font, note_kind: kind, date_key: dateKey,
          hearts: 0, created_at: new Date().toISOString(), seed: false, live: true
        };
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

    // device-local notes: one-way heart kept on this device
    if (note.mine || !state.live || !note.live) {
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

    // device-local notes: count on this device so 3 reports can hide it locally
    if (note.mine || !state.live || !note.live) {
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

  /* ---------------- real visitor stats (live mode only) ---------------- */
  function sha256Hex(str) {
    try {
      if (window.crypto && window.crypto.subtle && typeof window.TextEncoder === 'function') {
        var bytes = new window.TextEncoder().encode(str);
        return window.crypto.subtle.digest('SHA-256', bytes).then(function (buf) {
          var arr = new Uint8Array(buf);
          var hex = '';
          for (var i = 0; i < arr.length; i++) hex += (arr[i] < 16 ? '0' : '') + arr[i].toString(16);
          return hex;
        }).catch(function () { return fnvHex(str); });
      }
    } catch (e) { /* fall through */ }
    return Promise.resolve(fnvHex(str));
  }

  function fnvHex(str) {
    // non-cryptographic fallback used only when SubtleCrypto is unavailable
    var h1 = 2166136261, h2 = 2166136261 ^ 0x9e3779b9;
    for (var i = 0; i < str.length; i++) {
      h1 ^= str.charCodeAt(i); h1 = Math.imul(h1, 16777619);
      h2 ^= str.charCodeAt(str.length - 1 - i); h2 = Math.imul(h2, 16777619);
    }
    return ('00000000' + (h1 >>> 0).toString(16)).slice(-8) + ('00000000' + (h2 >>> 0).toString(16)).slice(-8);
  }

  function recordVisit(dayKey) {
    if (!state.live) return Promise.resolve(false);
    if (readRaw(K.lastVisitDay) === dayKey) return Promise.resolve(false);
    var day = utcKeyOf(new Date());
    if (dayKey !== day) return Promise.resolve(false); // only count today's visit
    return sha256Hex(state.visitor + '|' + dayKey + '|olow-v1').then(function (token) {
      return api('rpc/record_visit', {
        method: 'POST',
        body: { p_day: dayKey },
        headers: { 'x-olow-token': token }
      }).then(function (res) {
        if (res.ok) writeRaw(K.lastVisitDay, dayKey);
        return res.ok;
      }).catch(function () { return false; });
    });
  }

  function fetchLiveStats(dayKey) {
    if (!state.live) return Promise.resolve(null);
    return api('rpc/get_site_stats', { method: 'POST', body: { p_day: dayKey } })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (rows) {
        var row = Array.isArray(rows) ? rows[0] : rows;
        if (!row) return null;
        return {
          today: parseInt(row.today_visitors, 10) || 0,
          total: parseInt(row.total_visitors, 10) || 0,
          notes: parseInt(row.today_notes, 10) || 0
        };
      })
      .catch(function () { return null; });
  }

  function getStats(dayKey) {
    var key = isValidDateKey(dayKey) ? dayKey : utcKeyOf(new Date());
    var localCount = 0;
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].date_key === key) localCount++;
    }
    var base = { visitorsToday: null, visitorsTotal: null, notesOnDate: localCount, live: false };
    if (!state.live || state.liveFailed) return Promise.resolve(base);
    return recordVisit(key).then(function () {
      return fetchLiveStats(key);
    }).then(function (live) {
      if (!live) return base;
      return {
        visitorsToday: live.today,
        visitorsTotal: live.total,
        notesOnDate: localCount,
        live: true
      };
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
    listByDate: listByDate,
    getNote: getNote,
    addNote: addNote,
    heart: heart,
    report: report,
    getStats: getStats,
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
    utcKeyOf: utcKeyOf,
    isValidDateKey: isValidDateKey,
    MAX_LEN: MAX_LEN,
    REASONS: REASONS,
    PAPER_COLORS: PAPER_COLORS,
    FONT_STYLES: FONT_STYLES,
    KINDS: KINDS,
    NOTE_LANGS: NOTE_LANGS
  };
})();
