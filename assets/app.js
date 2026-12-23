/*
 * ONE LINE, ONE WORLD — main app controller (v3)
 * Pure vanilla JS. No build step, no external dependencies at runtime.
 *
 * Sky hero (date · 365-question daily prompt · real stats) → real-people
 * post-it canvas → composer with live preview → archive drawer → keepsake
 * PNG cards (card.js).
 */
(function () {
  'use strict';

  var OLOW = window.OLOW || {};
  var Store = OLOW.Store;
  var Card = OLOW.Card;
  var Translate = OLOW.Translate;
  var I18N = OLOW.I18N;
  var CFG = window.OLOW_CONFIG || {};

  var UI_LANGS = OLOW.UI_LANGS || ['en', 'ko', 'ja', 'es'];
  var NOTE_LANGS = OLOW.NOTE_LANGS || ['en', 'ko', 'ja', 'es', 'fr', 'de'];
  var LANG_NAMES = OLOW.LANG_NAMES || {};
  var PAPER_COLORS = ['cream', 'butter', 'sky', 'peach', 'sage', 'rose'];
  var FONT_STYLES = ['serif', 'sans', 'hand', 'mono'];
  var REASONS = ['spam', 'harassment', 'hate', 'personal_info', 'other'];
  var REASON_KEY = { spam: 'Spam', harassment: 'Harassment', hate: 'Hate', personal_info: 'Personal', other: 'Other' };

  var COUNTRIES = [
    ['KR', 'South Korea'], ['US', 'United States'], ['GB', 'United Kingdom'], ['JP', 'Japan'],
    ['ES', 'Spain'], ['MX', 'Mexico'], ['AR', 'Argentina'], ['CL', 'Chile'], ['CO', 'Colombia'], ['PE', 'Peru'],
    ['FR', 'France'], ['CA', 'Canada'], ['DE', 'Germany'], ['AT', 'Austria'], ['CH', 'Switzerland'],
    ['IT', 'Italy'], ['PT', 'Portugal'], ['NL', 'Netherlands'], ['BE', 'Belgium'], ['SE', 'Sweden'],
    ['NO', 'Norway'], ['DK', 'Denmark'], ['FI', 'Finland'], ['PL', 'Poland'], ['IE', 'Ireland'],
    ['AU', 'Australia'], ['NZ', 'New Zealand'], ['PH', 'Philippines'], ['VN', 'Vietnam'], ['TH', 'Thailand'],
    ['ID', 'Indonesia'], ['MY', 'Malaysia'], ['SG', 'Singapore'], ['IN', 'India'], ['CN', 'China'],
    ['TW', 'Taiwan'], ['BR', 'Brazil'], ['TR', 'Turkey'], ['NG', 'Nigeria'], ['KE', 'Kenya'],
    ['ZA', 'South Africa'], ['EG', 'Egypt'], ['AE', 'United Arab Emirates'], ['IL', 'Israel'], ['SA', 'Saudi Arabia'],
    ['XX', 'Somewhere on Earth']
  ];
  var COUNTRY_FALLBACK = {};
  for (var ci = 0; ci < COUNTRIES.length; ci++) COUNTRY_FALLBACK[COUNTRIES[ci][0]] = COUNTRIES[ci][1];

  var ICONS = {
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.7-7.7 1.1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    translate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15.5-4.6-4.6L7 20.5"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4m0 0h12l-2.5 4.5L17 13H5"/></svg>'
  };

  var state = {
    lang: 'en',
    todayKey: '',
    dateKey: '',
    filter: 'all',
    notes: [],
    stats: { visitorsToday: null, visitorsTotal: null, notesOnDate: 0, live: false },
    write: { kind: 'question', paper: 'cream', font: 'serif', busy: false, langTouched: false },
    newNoteId: null,
    cardNoteId: null,
    reportReason: 'spam',
    reportNoteId: null,
    lastFocus: null,
    cooldownTimer: null,
    displayNames: null,
    toastTimer: null,
    archiveBuilt: false,
    trMode: {},      // noteId|targetLang -> 'translated' | 'original'
    trLoading: {}    // noteId|targetLang -> true while the free API answers
  };

  function $(id) { return document.getElementById(id); }

  function t(key, vars) {
    var dict = I18N[state.lang] || I18N.en;
    var str = dict[key];
    if (str === undefined) str = I18N.en[key];
    if (str === undefined) str = key;
    if (vars) {
      for (var k in vars) {
        if (Object.prototype.hasOwnProperty.call(vars, k)) {
          str = str.split('{' + k + '}').join(String(vars[k]));
        }
      }
    }
    return str;
  }

  function pad(n, width) {
    var s = String(n);
    while (s.length < width) s = '0' + s;
    return s;
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ---------------- date helpers (all UTC) ---------------- */
  function todayKey() { return OLOW.dateKeyFromUTC(new Date()); }

  function addDays(key, delta) {
    var p = key.split('-');
    var tms = Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)) + delta * 86400000;
    return OLOW.dateKeyFromUTC(new Date(tms));
  }

  function yearOf(key) { return parseInt(key.slice(0, 4), 10); }
  function minKey() { return yearOf(state.todayKey) + '-01-01'; }
  function isToday() { return state.dateKey === state.todayKey; }

  function dateLabel(key) { return key.replace(/-/g, ' · '); }
  function dateDots(key) { return key.replace(/-/g, '.'); }
  function dateShort(key) {
    var p = key.split('-');
    return parseInt(p[1], 10) + '.' + pad(parseInt(p[2], 10), 2);
  }

  function monthLabel(key) {
    try {
      var p = key.split('-');
      var d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, 1));
      return new Intl.DateTimeFormat(state.lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
    } catch (e) { return key.slice(0, 7); }
  }

  function weekdayLabel(key) {
    try {
      var p = key.split('-');
      var d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)));
      return new Intl.DateTimeFormat(state.lang, { weekday: 'short', timeZone: 'UTC' }).format(d);
    } catch (e) { return ''; }
  }

  function formatNumber(n) {
    if (n === null || n === undefined) return '—';
    try { return new Intl.NumberFormat(state.lang).format(n); } catch (e) { return String(n); }
  }

  /* ---------------- language ---------------- */
  function pickInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromUrl = params.get('lang');
      if (fromUrl && UI_LANGS.indexOf(fromUrl) >= 0) return fromUrl;
      var saved = window.localStorage.getItem('olow.v1.lang');
      if (saved && UI_LANGS.indexOf(saved) >= 0) return saved;
      var nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
      if (UI_LANGS.indexOf(nav) >= 0) return nav;
    } catch (e) { /* ignore */ }
    return 'en';
  }

  function initDisplayNames() {
    try {
      if (window.Intl && typeof window.Intl.DisplayNames === 'function') {
        state.displayNames = new window.Intl.DisplayNames([state.lang], { type: 'region' });
      } else {
        state.displayNames = null;
      }
    } catch (e) { state.displayNames = null; }
  }

  function countryName(code) {
    code = String(code || 'XX').toUpperCase();
    if (code === 'XX') return t('note.somewhere');
    try {
      if (state.displayNames) {
        var nm = state.displayNames.of(code);
        if (nm) return nm;
      }
    } catch (e) { /* fall through */ }
    return COUNTRY_FALLBACK[code] || code;
  }

  function applyStaticI18n() {
    document.documentElement.lang = state.lang;
    document.title = t('meta.title');
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta.desc'));

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (key) nodes[i].textContent = t(key);
    }
    var ph = document.querySelectorAll('[data-i18n-placeholder]');
    for (var p = 0; p < ph.length; p++) {
      ph[p].setAttribute('placeholder', t(ph[p].getAttribute('data-i18n-placeholder')));
    }
    var ar = document.querySelectorAll('[data-i18n-aria]');
    for (var a = 0; a < ar.length; a++) {
      ar[a].setAttribute('aria-label', t(ar[a].getAttribute('data-i18n-aria')));
    }
    var ttl = document.querySelectorAll('[data-i18n-title]');
    for (var q = 0; q < ttl.length; q++) {
      ttl[q].setAttribute('title', t(ttl[q].getAttribute('data-i18n-title')));
    }

    var btns = document.querySelectorAll('.lang-btn');
    for (var b = 0; b < btns.length; b++) {
      var active = btns[b].getAttribute('data-lang') === state.lang;
      btns[b].classList.toggle('active', active);
      btns[b].setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    var keep = document.querySelectorAll('a[data-keep-lang]');
    for (var k = 0; k < keep.length; k++) {
      var href = keep[k].getAttribute('data-base-href') || keep[k].getAttribute('href').split('?')[0];
      keep[k].setAttribute('data-base-href', href);
      keep[k].setAttribute('href', href + '?lang=' + encodeURIComponent(state.lang));
    }

    var submitBtn = $('writeSubmit');
    if (submitBtn && !state.write.busy) submitBtn.textContent = t('write.pin');

    var info = $('statsInfo');
    if (info) {
      info.setAttribute('data-tip', t('stats.infoTip'));
      info.setAttribute('title', t('stats.infoTip'));
      info.setAttribute('aria-label', t('stats.infoAria'));
    }
    var noteTip = $('statNotes');
    if (noteTip) noteTip.setAttribute('title', t('stats.notesTip'));

    if ($('writeNickname')) $('writeNickname').setAttribute('placeholder', t('write.nicknamePh'));
  }

  function setLang(lang) {
    if (UI_LANGS.indexOf(lang) < 0) return;
    state.lang = lang;
    try { window.localStorage.setItem('olow.v1.lang', lang); } catch (e) { /* ignore */ }
    initDisplayNames();
    updateUrl();
    applyStaticI18n();
    refreshDynamicOptions();
    renderAll();
    if (!$('writeModal').hidden) refreshComposerLabels();
    if (!$('archiveModal').hidden) buildArchive();
    if (!$('cardModal').hidden && state.cardNoteId) showCardFor(state.cardNoteId);
  }

  function refreshDynamicOptions() {
    // country select (composer)
    var csel = $('writeCountry');
    if (csel) {
      var current = csel.value || readStore('olow.v1.country', 'XX');
      csel.textContent = '';
      for (var i = 0; i < COUNTRIES.length; i++) {
        var o = document.createElement('option');
        o.value = COUNTRIES[i][0];
        o.textContent = countryName(COUNTRIES[i][0]);
        csel.appendChild(o);
      }
      if (csel.querySelector('option[value="' + current + '"]')) csel.value = current;
    }
    var lsel = $('writeLang');
    if (lsel) {
      var cur = lsel.value || state.lang;
      lsel.textContent = '';
      for (var j = 0; j < NOTE_LANGS.length; j++) {
        var opt = document.createElement('option');
        opt.value = NOTE_LANGS[j];
        opt.textContent = LANG_NAMES[NOTE_LANGS[j]] || NOTE_LANGS[j];
        lsel.appendChild(opt);
      }
      lsel.value = NOTE_LANGS.indexOf(cur) >= 0 ? cur : 'en';
    }
  }

  function readStore(key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeStore(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  /* ---------------- URL state ---------------- */
  function updateUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      params.set('lang', state.lang);
      if (state.dateKey && state.dateKey !== state.todayKey) params.set('d', state.dateKey);
      else params.delete('d');
      var url = window.location.pathname + '?' + params.toString() + window.location.hash;
      window.history.replaceState(null, '', url);
    } catch (e) { /* ignore */ }
  }

  /* ---------------- hero ---------------- */
  function currentQuestion() {
    return OLOW.getQuestionForDate(state.dateKey);
  }

  function renderHero() {
    var q = currentQuestion();
    var qText = OLOW.questionText(q, state.lang);
    var dateBtn = $('dateLabel');
    if (dateBtn) dateBtn.textContent = dateLabel(state.dateKey);
    var prev = $('prevDay');
    var next = $('nextDay');
    if (prev) prev.disabled = state.dateKey <= minKey();
    if (next) next.disabled = state.dateKey >= state.todayKey;
    if (next) next.title = next.disabled ? t('hero.futureHint') : '';
    var eyebrow = $('heroEyebrow');
    if (eyebrow) {
      eyebrow.setAttribute('data-i18n', isToday() ? 'hero.today' : 'hero.past');
      eyebrow.textContent = t(isToday() ? 'hero.today' : 'hero.past');
    }
    var qEl = $('questionText');
    if (qEl) {
      qEl.textContent = qText;
      qEl.classList.toggle('is-long', qText.length > 92);
      qEl.setAttribute('lang', state.lang === 'ko' ? 'ko' : 'en');
    }
    renderStats();
  }

  function countForDate(key) {
    var n = 0;
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].date_key === key) n++;
    }
    return n;
  }

  function renderStats() {
    var s = state.stats || {};
    var a = $('statToday'), b = $('statTotal');
    if (a) a.textContent = formatNumber(s.visitorsToday);
    if (b) b.textContent = formatNumber(s.visitorsTotal);
    var c = $('statNotes');
    if (c) c.textContent = formatNumber(countForDate(state.dateKey));
    var label = $('statNotesLabel');
    if (label) {
      label.textContent = isToday() ? t('stats.notesToday') : t('stats.notesDay', { date: dateShort(state.dateKey) });
    }
  }

  function refreshStats() {
    renderStats();
    if (!Store) return;
    Store.getStats(state.todayKey).then(function (s) {
      state.stats = s || state.stats;
      renderStats();
    }).catch(function () { /* keep last */ });
  }

  function renderModeLine() {
    var el = $('modeLine');
    if (el) {
      if (Store.isLive()) el.textContent = Store.liveFailed() ? t('footer.liveError') : t('footer.liveMode');
      else el.textContent = t('footer.localMode');
    }
    var vn = $('visitorNote');
    if (vn) vn.hidden = !!(Store.isLive() && !Store.liveFailed());
  }

  /* ---------------- notes canvas ---------------- */
  function rotationFor(note) {
    var h = 2166136261;
    var s = String(note.id || 'x');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    var r = ((h >>> 0) % 2400) / 1000 - 1.2; // -1.2deg .. +1.2deg
    return r.toFixed(2) + 'deg';
  }

  function notesForDate(key) {
    var out = [];
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].date_key === key) out.push(state.notes[i]);
    }
    return out;
  }

  function visibleNotes() {
    var list = notesForDate(state.dateKey);
    if (state.filter === 'all') return list;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (state.filter === 'free' && list[i].note_kind === 'free') out.push(list[i]);
      if (state.filter === 'question' && list[i].note_kind !== 'free') out.push(list[i]);
    }
    return out;
  }

  function renderFilters() {
    var links = document.querySelectorAll('.filter-link');
    for (var i = 0; i < links.length; i++) {
      var f = links[i].getAttribute('data-filter');
      var on = f === state.filter;
      links[i].classList.toggle('active', on);
      links[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      if (f === 'question') links[i].textContent = t(isToday() ? 'canvas.filterQuestion' : 'canvas.filterQuestionPast');
    }
  }

  function buildPostit(note) {
    var art = document.createElement('article');
    art.className = 'postit';
    art.setAttribute('data-id', note.id);
    art.setAttribute('data-color', note.paper_color || 'cream');
    art.setAttribute('data-font', note.font_style || 'serif');
    art.setAttribute('lang', note.lang || 'en');
    art.style.setProperty('--rot', rotationFor(note));
    if (state.newNoteId && state.newNoteId === note.id && !prefersReducedMotion()) art.classList.add('is-new');

    var tape = document.createElement('span');
    tape.className = 'postit-tape';
    tape.setAttribute('aria-hidden', 'true');
    art.appendChild(tape);

    var p = document.createElement('p');
    p.className = 'postit-text';
    p.textContent = note.text;
    art.appendChild(p);

    var trCap = document.createElement('div');
    trCap.className = 'postit-tr';
    trCap.setAttribute('aria-live', 'polite');
    trCap.hidden = true;
    art.appendChild(trCap);

    var sign = document.createElement('div');
    sign.className = 'postit-sign';
    var nm = document.createElement('span');
    nm.className = 'postit-name';
    nm.textContent = '— ' + (note.nickname || t('note.anonymous'));
    var co = document.createElement('span');
    co.className = 'postit-country';
    var fl = document.createElement('span');
    fl.className = 'postit-flag';
    fl.textContent = Store.flagEmoji(note.country);
    fl.setAttribute('aria-hidden', 'true');
    co.appendChild(fl);
    co.appendChild(document.createTextNode(' ' + countryName(note.country)));
    sign.appendChild(nm);
    sign.appendChild(co);
    art.appendChild(sign);

    var foot = document.createElement('div');
    foot.className = 'postit-foot';
    var tag = document.createElement('span');
    tag.className = 'postit-tag' + (note.note_kind === 'free' ? '' : ' postit-tag--q');
    tag.textContent = note.note_kind === 'free' ? t('note.free') : t('note.answer');
    var dt = document.createElement('span');
    dt.className = 'postit-date';
    dt.textContent = dateDots(note.date_key);
    foot.appendChild(tag);
    foot.appendChild(dt);
    art.appendChild(foot);

    var actions = document.createElement('div');
    actions.className = 'postit-actions';

    // heart
    var heartBtn = document.createElement('button');
    heartBtn.type = 'button';
    heartBtn.className = 'act-btn act-btn--heart' + (Store.isHearted(note.id) ? ' is-hearted' : '');
    heartBtn.setAttribute('aria-pressed', Store.isHearted(note.id) ? 'true' : 'false');
    heartBtn.setAttribute('aria-label', t('note.heartAria'));
    heartBtn.setAttribute('title', t('note.heart'));
    heartBtn.innerHTML = ICONS.heart;
    var hc = document.createElement('span');
    hc.className = 'heart-count';
    hc.textContent = String(note.hearts || 0);
    heartBtn.appendChild(hc);
    heartBtn.addEventListener('click', function () { doHeart(note.id, heartBtn); });
    actions.appendChild(heartBtn);

    // translate — inline one-tap translation (MyMemory), Google Translate as graceful fallback
    var tr = document.createElement('button');
    tr.type = 'button';
    tr.className = 'act-btn act-btn--translate';
    tr.setAttribute('aria-label', t('note.translateAria'));
    tr.setAttribute('title', t('note.translate'));
    tr.setAttribute('aria-pressed', 'false');
    tr.innerHTML = ICONS.translate;
    tr.addEventListener('click', function () { onTranslateClick(note); });
    actions.appendChild(tr);

    // save png
    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'act-btn act-btn--save';
    saveBtn.setAttribute('aria-label', t('note.saveAria'));
    saveBtn.setAttribute('title', t('note.save'));
    saveBtn.innerHTML = ICONS.save;
    saveBtn.addEventListener('click', function () { openCard(note.id); });
    actions.appendChild(saveBtn);

    // share
    var shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'act-btn act-btn--share';
    shareBtn.setAttribute('aria-label', t('note.shareAria'));
    shareBtn.setAttribute('title', t('note.share'));
    shareBtn.innerHTML = ICONS.share;
    shareBtn.addEventListener('click', function () { shareNote(note); });
    actions.appendChild(shareBtn);

    // report
    var reportBtn = document.createElement('button');
    reportBtn.type = 'button';
    reportBtn.className = 'act-btn act-btn--report';
    reportBtn.setAttribute('aria-label', t('note.reportAria'));
    reportBtn.setAttribute('title', t('note.report'));
    reportBtn.innerHTML = ICONS.report;
    reportBtn.addEventListener('click', function () { openReport(note.id); });
    actions.appendChild(reportBtn);

    art.appendChild(actions);
    applyTranslationToCard(art, note, state.lang);
    return art;
  }

  /* ---------------- inline translation ---------------- */
  function trKey(noteId, target) { return String(noteId) + '|' + String(target); }

  function uiTargetLang() {
    return UI_LANGS.indexOf(state.lang) >= 0 ? state.lang : 'en';
  }

  function findNoteById(noteId) {
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].id === noteId) return state.notes[i];
    }
    return null;
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, '\\$&');
  }

  function onTranslateClick(note) {
    var target = uiTargetLang();
    var source = String(note.lang || '').toLowerCase();
    var key = trKey(note.id, target);

    // Already in the reader's language — skip without spending any quota.
    if (source && source === target) {
      toast(t('tr.sameLang'));
      return;
    }

    var hit = Translate.cached(note.id, note.text, target);
    if (hit) {
      state.trMode[key] = state.trMode[key] === 'translated' ? 'original' : 'translated';
      applyTranslationToNote(note.id);
      return;
    }

    if (state.trLoading[key]) return;
    state.trLoading[key] = true;
    applyTranslationToNote(note.id);

    Translate.translate({ id: note.id, text: note.text, source: source, target: target }).then(function () {
      delete state.trLoading[key];
      state.trMode[key] = 'translated';
      applyTranslationToNote(note.id);
    }).catch(function (err) {
      delete state.trLoading[key];
      applyTranslationToNote(note.id);
      if (err && err.code === 'same') { toast(t('tr.sameLang')); return; }
      // Free API failed or quota is gone — quietly open the existing Google Translate link.
      toast(t('tr.fallbackToast'));
      openGoogleTranslate(note.text, target);
    });
  }

  function toggleInlineTranslation(note, target) {
    var key = trKey(note.id, target);
    if (!Translate.cached(note.id, note.text, target)) {
      onTranslateClick(note);
      return;
    }
    state.trMode[key] = state.trMode[key] === 'translated' ? 'original' : 'translated';
    applyTranslationToNote(note.id);
  }

  function openGoogleTranslate(text, target) {
    var url = Store.translateUrl(text, target);
    var win = null;
    try { win = window.open(url, '_blank'); } catch (e) { win = null; }
    if (win) {
      try { win.opener = null; } catch (e) { /* ignore */ }
    } else {
      toast(t('tr.fallbackBlocked'));
    }
  }

  function applyTranslationToNote(noteId) {
    var note = findNoteById(noteId);
    if (!note) return;
    var target = uiTargetLang();
    var cards = document.querySelectorAll('.postit[data-id="' + cssEscape(noteId) + '"]');
    for (var i = 0; i < cards.length; i++) {
      applyTranslationToCard(cards[i], note, target);
    }
  }

  function clearCaption(cap) {
    while (cap.firstChild) cap.removeChild(cap.firstChild);
  }

  function buildCaption(cap, stateName, note, target) {
    clearCaption(cap);
    cap.className = 'postit-tr is-' + stateName;
    cap.hidden = false;

    if (stateName === 'loading') {
      var shimmer = document.createElement('span');
      shimmer.className = 'postit-tr-shimmer';
      shimmer.textContent = t('tr.loading');
      cap.appendChild(shimmer);
      return;
    }

    function addDot() {
      var dot = document.createElement('span');
      dot.className = 'postit-tr-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = ' · ';
      cap.appendChild(dot);
    }
    function addVia() {
      var via = document.createElement('span');
      via.className = 'postit-tr-via';
      via.textContent = t('tr.via');
      via.setAttribute('title', t('tr.viaTitle'));
      cap.appendChild(via);
    }

    if (stateName === 'shown') {
      var label = document.createElement('span');
      label.className = 'postit-tr-label';
      label.textContent = t('tr.translated');
      cap.appendChild(label);
      addDot();
      var hide = document.createElement('button');
      hide.type = 'button';
      hide.className = 'postit-tr-toggle';
      hide.textContent = t('tr.showOriginal');
      hide.addEventListener('click', function () { toggleInlineTranslation(note, target); });
      cap.appendChild(hide);
      addDot();
      addVia();
    } else {
      var show = document.createElement('button');
      show.type = 'button';
      show.className = 'postit-tr-toggle';
      show.textContent = t('tr.showTranslation');
      show.addEventListener('click', function () { toggleInlineTranslation(note, target); });
      cap.appendChild(show);
      addDot();
      addVia();
    }
  }

  function applyTranslationToCard(art, note, target) {
    var key = trKey(note.id, target);
    var p = art.querySelector('.postit-text');
    var cap = art.querySelector('.postit-tr');
    var btn = art.querySelector('.act-btn--translate');
    if (!p || !cap) return;

    var loading = !!state.trLoading[key];
    var hit = Translate.cached(note.id, note.text, target);
    var showing = !!hit && state.trMode[key] === 'translated' && !loading;

    if (loading) {
      p.textContent = note.text;
      p.removeAttribute('lang');
      art.setAttribute('lang', note.lang || 'en');
      art.classList.remove('is-translated');
      if (btn) {
        btn.classList.remove('is-active');
        btn.classList.add('is-busy');
        btn.setAttribute('aria-busy', 'true');
        btn.setAttribute('aria-pressed', 'false');
      }
      buildCaption(cap, 'loading', note, target);
      return;
    }

    if (btn) {
      btn.classList.remove('is-busy');
      btn.removeAttribute('aria-busy');
    }

    if (!hit) {
      p.textContent = note.text;
      p.removeAttribute('lang');
      art.setAttribute('lang', note.lang || 'en');
      art.classList.remove('is-translated');
      cap.hidden = true;
      clearCaption(cap);
      cap.className = 'postit-tr';
      if (btn) {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('title', t('note.translate'));
        btn.setAttribute('aria-label', t('note.translateAria'));
      }
      return;
    }

    if (showing) {
      p.textContent = hit.text;
      p.setAttribute('lang', target);
      art.setAttribute('lang', target);
      art.classList.add('is-translated');
      if (btn) {
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
        btn.setAttribute('title', t('tr.showOriginal'));
        btn.setAttribute('aria-label', t('tr.showOriginal'));
      }
      buildCaption(cap, 'shown', note, target);
    } else {
      p.textContent = note.text;
      p.removeAttribute('lang');
      art.setAttribute('lang', note.lang || 'en');
      art.classList.remove('is-translated');
      if (btn) {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('title', t('tr.showTranslation'));
        btn.setAttribute('aria-label', t('tr.showTranslation'));
      }
      buildCaption(cap, 'cached', note, target);
    }
  }

  function renderNotes() {
    var notesEl = $('notes');
    var emptyEl = $('emptyState');
    if (!notesEl) return;
    renderFilters();
    notesEl.textContent = '';

    var dayNotes = notesForDate(state.dateKey);
    var list = visibleNotes();

    var countEl = $('dayCount');
    if (countEl) {
      if (dayNotes.length === 0) countEl.textContent = '';
      else countEl.textContent = dayNotes.length === 1 ? t('canvas.dayCountOne') : t('canvas.dayCount', { n: dayNotes.length });
    }

    for (var i = 0; i < list.length; i++) notesEl.appendChild(buildPostit(list[i]));

    if (list.length === 0) {
      emptyEl.hidden = false;
      var titleEl = $('emptyTitle');
      var subEl = emptyEl.querySelector('.empty-sub');
      var ctaEl = $('emptyCta');
      var allEl = $('showAllBtn');
      if (dayNotes.length === 0) {
        titleEl.textContent = isToday() ? t('canvas.emptyTitle') : t('canvas.emptyPastTitle');
        subEl.hidden = false;
        ctaEl.hidden = false;
        ctaEl.textContent = isToday() ? t('canvas.emptyCta') : t('canvas.emptyCtaPast');
        allEl.hidden = true;
      } else {
        titleEl.textContent = t('canvas.emptyFiltered');
        subEl.hidden = true;
        ctaEl.hidden = true;
        allEl.hidden = false;
      }
    } else {
      emptyEl.hidden = true;
    }
    state.newNoteId = null;
  }

  function doHeart(id, btn) {
    Store.heart(id).then(function (res) {
      var note = Store.getNote(id);
      if (note) note.hearts = res.hearts;
      for (var i = 0; i < state.notes.length; i++) {
        if (state.notes[i].id === id) state.notes[i].hearts = res.hearts;
      }
      btn.classList.add('is-hearted');
      btn.setAttribute('aria-pressed', 'true');
      var c = btn.querySelector('.heart-count');
      if (c) c.textContent = String(res.hearts);
    }).catch(function () {
      toast(t('toast.heartFail'));
    });
  }

  /* ---------------- share / copy ---------------- */
  function noteUrl(note) {
    var base = window.location.origin + window.location.pathname;
    var params = new URLSearchParams();
    params.set('lang', state.lang);
    params.set('d', note.date_key);
    return base + '?' + params.toString() + '#n=' + encodeURIComponent(note.id);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function shareNote(note) {
    var url = noteUrl(note);
    var shareText = note.text.length > 110 ? note.text.slice(0, 107) + '…' : note.text;
    if (navigator.share) {
      navigator.share({ title: 'ONE LINE, ONE WORLD', text: shareText, url: url }).then(function () {
        /* shared */
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyText(url).then(function (ok) { toast(ok ? t('toast.linkCopied') : t('toast.shareFail')); });
      });
      return;
    }
    copyText(url).then(function (ok) { toast(ok ? t('toast.linkCopied') : t('toast.shareFail')); });
  }

  /* ---------------- modal helpers ---------------- */
  function openVeil(el, focusEl) {
    if (!el) return;
    state.lastFocus = document.activeElement;
    el.hidden = false;
    document.body.classList.add('is-locked');
    if (focusEl) window.setTimeout(function () { try { focusEl.focus(); } catch (e) { /* ignore */ } }, 70);
  }
  function closeVeil(el) {
    if (!el) return;
    el.hidden = true;
    if ($('writeModal').hidden && $('archiveModal').hidden && $('cardModal').hidden && $('reportModal').hidden) {
      document.body.classList.remove('is-locked');
    }
    if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
      try { state.lastFocus.focus(); } catch (e) { /* ignore */ }
    }
  }

  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(function () { el.classList.remove('show'); }, 2800);
  }

  /* ---------------- composer ---------------- */
  function buildComposerOptions() {
    // colour swatches
    var colorsEl = $('writeColors');
    if (colorsEl && !colorsEl.children.length) {
      for (var i = 0; i < PAPER_COLORS.length; i++) {
        (function (color) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'swatch';
          b.setAttribute('data-color', color);
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-checked', 'false');
          b.setAttribute('aria-label', t('write.color' + color.charAt(0).toUpperCase() + color.slice(1)));
          b.setAttribute('title', t('write.color' + color.charAt(0).toUpperCase() + color.slice(1)));
          b.addEventListener('click', function () { setPaper(color); });
          colorsEl.appendChild(b);
        })(PAPER_COLORS[i]);
      }
      var val = document.createElement('span');
      val.className = 'pick-value';
      val.id = 'colorValue';
      colorsEl.parentNode.appendChild(val);
    }
    // font picks
    var fontsEl = $('writeFonts');
    if (fontsEl && !fontsEl.children.length) {
      for (var j = 0; j < FONT_STYLES.length; j++) {
        (function (font) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'font-pick';
          b.setAttribute('data-font', font);
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-checked', 'false');
          b.setAttribute('aria-label', t('write.font' + font.charAt(0).toUpperCase() + font.slice(1)));
          var sample = document.createElement('span');
          sample.className = 'fp-sample';
          sample.setAttribute('aria-hidden', 'true');
          sample.textContent = font === 'hand' ? 'Aa' : (font === 'mono' ? 'Aa' : 'Aa');
          var nm = document.createElement('span');
          nm.className = 'fp-name';
          nm.textContent = t('write.font' + font.charAt(0).toUpperCase() + font.slice(1));
          b.appendChild(sample);
          b.appendChild(nm);
          b.addEventListener('click', function () { setFont(font); });
          fontsEl.appendChild(b);
        })(FONT_STYLES[j]);
      }
    }
  }

  function refreshComposerLabels() {
    var fontsEl = $('writeFonts');
    if (fontsEl) {
      var picks = fontsEl.querySelectorAll('.font-pick');
      for (var i = 0; i < picks.length; i++) {
        var f = picks[i].getAttribute('data-font');
        var key = 'write.font' + f.charAt(0).toUpperCase() + f.slice(1);
        picks[i].setAttribute('aria-label', t(key));
        var nm = picks[i].querySelector('.fp-name');
        if (nm) nm.textContent = t(key);
      }
    }
    var colorsEl = $('writeColors');
    if (colorsEl) {
      var sw = colorsEl.querySelectorAll('.swatch');
      for (var j = 0; j < sw.length; j++) {
        var c = sw[j].getAttribute('data-color');
        var ck = 'write.color' + c.charAt(0).toUpperCase() + c.slice(1);
        sw[j].setAttribute('aria-label', t(ck));
        sw[j].setAttribute('title', t(ck));
      }
    }
    updateColorLabel();
    var tabQ = $('tabQuestion');
    if (tabQ) tabQ.textContent = t(isToday() ? 'write.tabQuestion' : 'write.tabQuestionPast');
    updateComposerPrompt();
    updatePreview();
  }

  function setPaper(color) {
    if (PAPER_COLORS.indexOf(color) < 0) return;
    state.write.paper = color;
    var sw = document.querySelectorAll('#writeColors .swatch');
    for (var i = 0; i < sw.length; i++) {
      sw[i].setAttribute('aria-checked', sw[i].getAttribute('data-color') === color ? 'true' : 'false');
    }
    var pv = $('previewNote');
    if (pv) pv.setAttribute('data-color', color);
    updateColorLabel();
  }

  function updateColorLabel() {
    var el = $('colorValue');
    if (!el) return;
    var c = state.write.paper;
    el.textContent = t('write.color' + c.charAt(0).toUpperCase() + c.slice(1));
  }

  function setFont(font) {
    if (FONT_STYLES.indexOf(font) < 0) return;
    state.write.font = font;
    var picks = document.querySelectorAll('#writeFonts .font-pick');
    for (var i = 0; i < picks.length; i++) {
      picks[i].setAttribute('aria-checked', picks[i].getAttribute('data-font') === font ? 'true' : 'false');
    }
    var pv = $('previewNote');
    if (pv) pv.setAttribute('data-font', font);
    var ta = $('writeText');
    if (ta) ta.setAttribute('data-font', font);
  }

  function updateComposerPrompt() {
    var promptEl = $('composerPrompt');
    var ta = $('writeText');
    if (!promptEl || !ta) return;
    if (state.write.kind === 'free') {
      promptEl.textContent = t('write.freePrompt');
      ta.setAttribute('placeholder', t('write.phFree'));
    } else {
      promptEl.textContent = OLOW.questionText(currentQuestion(), state.lang);
      ta.setAttribute('placeholder', t('write.phQuestion'));
    }
    var tabQ = $('tabQuestion'), tabF = $('tabFree');
    if (tabQ) {
      tabQ.classList.toggle('active', state.write.kind === 'question');
      tabQ.setAttribute('aria-selected', state.write.kind === 'question' ? 'true' : 'false');
    }
    if (tabF) {
      tabF.classList.toggle('active', state.write.kind === 'free');
      tabF.setAttribute('aria-selected', state.write.kind === 'free' ? 'true' : 'false');
    }
  }

  function setKind(kind) {
    state.write.kind = kind === 'free' ? 'free' : 'question';
    updateComposerPrompt();
    updatePreview();
    var ta = $('writeText');
    if (ta) ta.focus();
  }

  function detectLang(text) {
    if (/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/.test(text)) return 'ko';
    if (/[\u3040-\u30ff\u31f0-\u31ff]/.test(text)) return 'ja';
    if (/[\u4e00-\u9fff]/.test(text)) return 'ja';
    if (state.lang === 'es') return 'es';
    return 'en';
  }

  function updateCount() {
    var ta = $('writeText');
    var c = $('writeCount');
    if (!ta || !c) return;
    var len = ta.value.length;
    c.textContent = len + ' / ' + Store.MAX_LEN;
  }

  function updatePreview() {
    var ta = $('writeText');
    var textEl = $('previewText');
    if (!ta || !textEl) return;
    var text = ta.value.replace(/\s+/g, ' ').trim();
    if (text) {
      textEl.textContent = text;
      textEl.classList.remove('is-empty');
    } else {
      textEl.textContent = t('write.previewEmpty');
      textEl.classList.add('is-empty');
    }
    var nick = Store.validateNickname($('writeNickname') ? $('writeNickname').value : '');
    var nameEl = $('previewName');
    if (nameEl) nameEl.textContent = '— ' + (nick || t('note.anonymous'));
    var csel = $('writeCountry');
    var cc = csel ? csel.value : 'XX';
    var cnameEl = $('previewCountry');
    if (cnameEl) cnameEl.textContent = countryName(cc);
    var tagEl = $('previewTag');
    if (tagEl) {
      tagEl.textContent = state.write.kind === 'free' ? t('note.free') : t('note.answer');
      tagEl.className = 'postit-tag' + (state.write.kind === 'free' ? '' : ' postit-tag--q');
    }
    var dEl = $('previewDate');
    if (dEl) dEl.textContent = dateDots(state.dateKey);
    var pv = $('previewNote');
    if (pv) {
      pv.setAttribute('data-lang', detectLang(ta.value));
    }
  }

  function showWriteError(code, vars) {
    var el = $('writeError');
    if (!el) return;
    if (!code) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = t('err.' + code, vars);
    el.hidden = false;
  }

  function refreshCooldown() {
    var left = Store.cooldownRemaining();
    var line = $('writeCooldown');
    var btn = $('writeSubmit');
    if (!line) return;
    if (left > 0) {
      line.textContent = t('write.cooldown', { s: left });
      line.hidden = false;
    } else {
      line.hidden = true;
    }
    if (btn && !state.write.busy) btn.disabled = left > 0;
  }

  function openWrite(kind) {
    state.write.kind = kind === 'free' ? 'free' : 'question';
    state.write.langTouched = false;
    buildComposerOptions();
    refreshDynamicOptions();
    refreshComposerLabels();

    var ta = $('writeText');
    ta.value = '';
    ta.setAttribute('data-font', state.write.font);
    var nick = $('writeNickname');
    if (nick) nick.value = readStore('olow.v1.nickname', '');
    var lsel = $('writeLang');
    if (lsel) lsel.value = state.lang;
    var autoTag = $('langAutoTag');
    if (autoTag) { autoTag.hidden = true; autoTag.title = ''; }

    setPaper(state.write.paper);
    setFont(state.write.font);
    updateComposerPrompt();
    updateCount();
    updatePreview();
    showWriteError(null);
    $('writeCrisis').hidden = true;

    openVeil($('writeModal'), ta);
    refreshCooldown();
    if (state.cooldownTimer) window.clearInterval(state.cooldownTimer);
    state.cooldownTimer = window.setInterval(refreshCooldown, 1000);
  }

  function closeWrite() {
    closeVeil($('writeModal'));
    if (state.cooldownTimer) { window.clearInterval(state.cooldownTimer); state.cooldownTimer = null; }
  }

  function submitWrite(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (state.write.busy) return;
    var ta = $('writeText');
    var raw = ta.value;
    var check = Store.validateText(raw);
    showWriteError(null);
    if (!check.ok) {
      showWriteError(check.code);
      ta.focus();
      return;
    }
    var left = Store.cooldownRemaining();
    if (left > 0) {
      showWriteError('cooldown', { s: left });
      return;
    }
    var lang = $('writeLang').value;
    var country = $('writeCountry').value;
    var nickname = $('writeNickname').value;
    var btn = $('writeSubmit');
    state.write.busy = true;
    btn.disabled = true;
    var labelEl = btn.querySelector('.btn-label') || btn;
    var original = labelEl.textContent;
    labelEl.textContent = t('write.pinning');

    Store.addNote({
      text: check.text,
      note_kind: state.write.kind,
      font_style: state.write.font,
      paper_color: state.write.paper,
      lang: lang,
      country: country,
      nickname: nickname,
      date_key: state.dateKey
    }).then(function (note) {
      state.write.busy = false;
      btn.disabled = false;
      labelEl.textContent = original;
      if (nickname) writeStore('olow.v1.nickname', nickname);
      if (country) writeStore('olow.v1.country', country);
      state.newNoteId = note.id;
      state.filter = 'all';
      closeWrite();
      return Store.listNotes().then(function (notes) {
        state.notes = notes;
        renderAll();
        toast(t('write.pinnedToast'));
        window.setTimeout(function () {
          var el = document.querySelector('.postit[data-id="' + (window.CSS && CSS.escape ? CSS.escape(note.id) : note.id) + '"]');
          if (el && el.scrollIntoView) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        }, 180);
      });
    }).catch(function (err) {
      state.write.busy = false;
      btn.disabled = false;
      labelEl.textContent = original;
      var code = err && err.code ? err.code : 'network';
      if (code === 'cooldown') showWriteError('cooldown', { s: err.seconds || 30 });
      else if (code === 'short' || code === 'long' || code === 'url' || code === 'profanity' || code === 'spam') showWriteError(code);
      else showWriteError('network');
    });
  }

  /* ---------------- card keepsake modal ---------------- */
  function cardOptsFor(note) {
    var q = OLOW.getQuestionForDate(note.date_key);
    var question = '';
    if (note.note_kind !== 'free' && q) question = OLOW.questionText(q, state.lang === 'ko' ? 'ko' : 'en');
    return {
      format: 'square',
      question: question,
      t: t,
      countryName: countryName
    };
  }

  function showCardFor(noteId) {
    var note = null;
    for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === noteId) note = state.notes[i];
    if (!note) return;
    state.cardNoteId = noteId;
    var canvas = $('cardCanvas');
    Card.warm(note).then(function () {
      var opts = cardOptsFor(note);
      opts.format = 'square';
      var rendered = Card.render(note, opts);
      canvas.width = rendered.width;
      canvas.height = rendered.height;
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(rendered, 0, 0);
    });
  }

  function openCard(noteId) {
    if (!$('cardModal').hidden && state.cardNoteId === noteId) return;
    openVeil($('cardModal'), $('saveStory'));
    showCardFor(noteId);
  }

  function saveCard(format) {
    if (!state.cardNoteId) return;
    var note = null;
    for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === state.cardNoteId) note = state.notes[i];
    if (!note) return;
    var opts = cardOptsFor(note);
    opts.format = format;
    var btn = format === 'story' ? $('saveStory') : $('saveSquare');
    var original = btn.textContent;
    btn.disabled = true;
    btn.textContent = t('card.saving');
    Card.save(note, format, opts).then(function (res) {
      btn.disabled = false;
      btn.textContent = original;
      if (res.method === 'failed') toast(t('err.network'));
      else if (res.method !== 'abort') toast(t('card.saved'));
    }).catch(function () {
      btn.disabled = false;
      btn.textContent = original;
      toast(t('err.network'));
    });
  }

  /* ---------------- report ---------------- */
  function buildReportReasons() {
    var wrap = $('reportReasons');
    if (!wrap) return;
    wrap.textContent = '';
    for (var i = 0; i < REASONS.length; i++) {
      (function (reason) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'reason-opt';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', state.reportReason === reason ? 'true' : 'false');
        b.textContent = t('report.r' + (REASON_KEY[reason] || 'Other'));
        b.addEventListener('click', function () {
          state.reportReason = reason;
          var all = wrap.querySelectorAll('.reason-opt');
          for (var j = 0; j < all.length; j++) all[j].setAttribute('aria-checked', all[j] === b ? 'true' : 'false');
        });
        wrap.appendChild(b);
      })(REASONS[i]);
    }
  }

  function openReport(noteId) {
    state.reportNoteId = noteId;
    state.reportReason = 'spam';
    buildReportReasons();
    openVeil($('reportModal'), $('reportSubmit'));
  }

  function submitReport() {
    if (!state.reportNoteId) return;
    var id = state.reportNoteId;
    Store.report(id, state.reportReason).then(function (res) {
      closeVeil($('reportModal'));
      state.reportNoteId = null;
      if (res.already) { toast(t('toast.reportedAlready')); return; }
      toast(res.hidden ? t('toast.hidden') : t('toast.reported'));
      if (res.hidden) {
        return Store.listNotes().then(function (notes) { state.notes = notes; renderAll(); });
      }
    }).catch(function () { toast(t('toast.reportFail')); });
  }

  /* ---------------- archive drawer ---------------- */
  function buildArchive() {
    var listEl = $('archiveList');
    if (!listEl) return;
    listEl.textContent = '';
    var counts = {};
    for (var i = 0; i < state.notes.length; i++) {
      var k = state.notes[i].date_key;
      counts[k] = (counts[k] || 0) + 1;
    }
    var since = $('archiveSince');
    if (since) since.textContent = t('archive.since', { year: yearOf(state.todayKey) });

    var key = state.todayKey;
    var lastMonth = '';
    var frag = document.createDocumentFragment();
    while (key >= minKey()) {
      var mLabel = monthLabel(key);
      if (mLabel !== lastMonth) {
        lastMonth = mLabel;
        var mh = document.createElement('div');
        mh.className = 'archive-month';
        var ms = document.createElement('span');
        ms.textContent = mLabel;
        mh.appendChild(ms);
        frag.appendChild(mh);
      }
      var q = OLOW.getQuestionForDate(key);
      var n = counts[key] || 0;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'archive-item' + (key === state.dateKey ? ' is-selected' : '');
      btn.setAttribute('data-date', key);

      var dateCol = document.createElement('span');
      dateCol.className = 'ai-date';
      var isT = key === state.todayKey;
      dateCol.innerHTML = '';
      var wd = document.createElement('span');
      wd.textContent = weekdayLabel(key) + (isT ? ' ' : '');
      dateCol.appendChild(wd);
      if (isT) {
        var tb = document.createElement('span');
        tb.className = 'ai-today';
        tb.textContent = t('archive.today');
        dateCol.appendChild(tb);
      }
      var strong = document.createElement('b');
      strong.textContent = dateShort(key);
      dateCol.appendChild(strong);
      btn.appendChild(dateCol);

      var qEl = document.createElement('span');
      qEl.className = 'ai-q';
      qEl.textContent = OLOW.questionText(q, state.lang);
      btn.appendChild(qEl);

      var cEl = document.createElement('span');
      cEl.className = 'ai-count ' + (n === 0 ? 'is-zero' : 'is-some');
      cEl.textContent = n === 0 ? t('archive.noNotes') : (n === 1 ? t('archive.notesCountOne') : t('archive.notesCount', { n: n }));
      btn.appendChild(cEl);

      (function (dateKey) {
        btn.addEventListener('click', function () {
          closeArchive();
          selectDate(dateKey, { scrollTop: true });
        });
      })(key);
      frag.appendChild(btn);
      key = addDays(key, -1);
    }
    listEl.appendChild(frag);
    state.archiveBuilt = true;
  }

  function openArchive() {
    buildArchive();
    openVeil($('archiveModal'), $('archiveClose'));
    var sel = document.querySelector('.archive-item.is-selected');
    if (sel && sel.scrollIntoView) window.setTimeout(function () { sel.scrollIntoView({ block: 'center' }); }, 120);
  }
  function closeArchive() { closeVeil($('archiveModal')); }

  /* ---------------- date selection ---------------- */
  function clampDate(key) {
    if (!OLOW.Store.isValidDateKey(key)) return state.todayKey;
    if (key > state.todayKey) return state.todayKey;
    if (key < minKey()) return minKey();
    return key;
  }

  function selectDate(key, opts) {
    var next = clampDate(key);
    state.dateKey = next;
    state.filter = 'all';
    state.newNoteId = null;
    updateUrl();
    renderHero();
    renderNotes();
    refreshStats();
    if (opts && opts.scrollTop) {
      try { window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    }
  }

  function stepDate(delta) {
    selectDate(addDays(state.dateKey, delta));
  }

  /* ---------------- hash links ---------------- */
  function handleHash() {
    var h = window.location.hash || '';
    var m = /^#n=(.+)$/.exec(h);
    if (!m) return;
    var id = decodeURIComponent(m[1]);
    var note = null;
    for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === id) note = state.notes[i];
    if (!note) return;
    if (note.date_key !== state.dateKey) {
      state.dateKey = clampDate(note.date_key);
      state.filter = 'all';
      updateUrl();
      renderHero();
      renderNotes();
      refreshStats();
    }
    window.setTimeout(function () {
      var el = document.querySelector('.postit[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      if (el && !prefersReducedMotion()) {
        el.classList.add('is-new');
        window.setTimeout(function () { el.classList.remove('is-new'); }, 900);
      }
    }, 240);
  }

  /* ---------------- render all ---------------- */
  function renderAll() {
    renderHero();
    renderNotes();
    renderModeLine();
    refreshStats();
  }

  /* ---------------- ad slot (hidden placeholder, off by default) ---------------- */
  function initAdSlot() {
    var slot = $('adSlot');
    if (!slot) return;
    if (!CFG.ADSENSE_CLIENT || !CFG.ADSENSE_SLOT) { slot.hidden = true; return; }
    // AdSense is only ever enabled when both ids are set in config.js.
    try {
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CFG.ADSENSE_CLIENT);
      s.crossOrigin = 'anonymous';
      document.head.appendChild(s);
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', CFG.ADSENSE_CLIENT);
      ins.setAttribute('data-ad-slot', CFG.ADSENSE_SLOT);
      ins.setAttribute('data-ad-format', 'auto');
      var body = slot.querySelector('.ad-body');
      if (body) body.appendChild(ins);
      slot.hidden = false;
      slot.removeAttribute('aria-hidden');
    } catch (e) { slot.hidden = true; }
  }

  /* ---------------- events ---------------- */
  function bindEvents() {
    // language
    var langBtns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < langBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () { setLang(btn.getAttribute('data-lang')); });
      })(langBtns[i]);
    }

    // date navigation
    $('prevDay').addEventListener('click', function () { stepDate(-1); });
    $('nextDay').addEventListener('click', function () { stepDate(1); });
    $('dateLabel').addEventListener('click', openArchive);
    $('archiveBtn').addEventListener('click', openArchive);

    // hero actions
    $('leaveNoteBtn').addEventListener('click', function () { openWrite('question'); });
    $('writeFreeBtn').addEventListener('click', function () { openWrite('free'); });
    $('emptyCta').addEventListener('click', function () { openWrite('question'); });
    $('showAllBtn').addEventListener('click', function () { state.filter = 'all'; renderNotes(); });

    // filters
    var filters = document.querySelectorAll('.filter-link');
    for (var f = 0; f < filters.length; f++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          state.filter = btn.getAttribute('data-filter');
          renderNotes();
        });
      })(filters[f]);
    }

    // composer
    $('tabQuestion').addEventListener('click', function () { setKind('question'); });
    $('tabFree').addEventListener('click', function () { setKind('free'); });
    $('writeClose').addEventListener('click', closeWrite);
    $('writeCancel').addEventListener('click', closeWrite);
    $('writeModal').addEventListener('click', function (e) { if (e.target === $('writeModal')) closeWrite(); });
    $('writeForm').addEventListener('submit', submitWrite);

    $('writeText').addEventListener('input', function () {
      var ta = this;
      updateCount();
      updatePreview();
      var crisis = Store.crisisCheck(ta.value);
      $('writeCrisis').hidden = !crisis;
      if ($('writeError') && !$('writeError').hidden) showWriteError(null);
      if (!state.write.langTouched) {
        var det = detectLang(ta.value);
        var lsel = $('writeLang');
        if (lsel && NOTE_LANGS.indexOf(det) >= 0) lsel.value = det;
        var tag = $('langAutoTag');
        if (tag) {
          tag.hidden = !ta.value.trim();
          tag.textContent = '· ' + t('write.autoLang');
        }
      }
    });
    $('writeLang').addEventListener('change', function () {
      state.write.langTouched = true;
      var tag = $('langAutoTag');
      if (tag) tag.hidden = true;
    });
    $('writeNickname').addEventListener('input', updatePreview);
    $('writeCountry').addEventListener('change', updatePreview);

    // card modal
    $('cardClose').addEventListener('click', function () { closeVeil($('cardModal')); state.cardNoteId = null; });
    $('cardModal').addEventListener('click', function (e) { if (e.target === $('cardModal')) { closeVeil($('cardModal')); state.cardNoteId = null; } });
    $('saveStory').addEventListener('click', function () { saveCard('story'); });
    $('saveSquare').addEventListener('click', function () { saveCard('square'); });

    // report modal
    $('reportClose').addEventListener('click', function () { closeVeil($('reportModal')); state.reportNoteId = null; });
    $('reportCancel').addEventListener('click', function () { closeVeil($('reportModal')); state.reportNoteId = null; });
    $('reportModal').addEventListener('click', function (e) { if (e.target === $('reportModal')) { closeVeil($('reportModal')); state.reportNoteId = null; } });
    $('reportSubmit').addEventListener('click', submitReport);

    // archive
    $('archiveClose').addEventListener('click', closeArchive);
    $('archiveModal').addEventListener('click', function (e) { if (e.target === $('archiveModal')) closeArchive(); });
    $('archiveToday').addEventListener('click', function () { closeArchive(); selectDate(state.todayKey, { scrollTop: true }); });

    // keyboard
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('reportModal').hidden) { closeVeil($('reportModal')); state.reportNoteId = null; return; }
      if (!$('cardModal').hidden) { closeVeil($('cardModal')); state.cardNoteId = null; return; }
      if (!$('writeModal').hidden) { closeWrite(); return; }
      if (!$('archiveModal').hidden) closeArchive();
    });

    window.addEventListener('hashchange', handleHash);
  }

  /* ---------------- boot ---------------- */
  function boot() {
    state.todayKey = todayKey();
    state.lang = pickInitialLang();
    state.dateKey = state.todayKey;

    try {
      var params = new URLSearchParams(window.location.search);
      var d = params.get('d');
      if (d && Store.isValidDateKey(d) && d <= state.todayKey) state.dateKey = clampDate(d);
    } catch (e) { /* ignore */ }

    initDisplayNames();
    buildComposerOptions();
    refreshDynamicOptions();
    applyStaticI18n();
    renderHero();
    renderModeLine();
    bindEvents();
    initAdSlot();

    var loading = $('canvasLoading');
    if (loading) loading.hidden = false;

    Store.init().then(function (notes) {
      state.notes = notes;
      if (loading) loading.hidden = true;
      renderAll();
      handleHash();
    }).catch(function () {
      state.notes = [];
      if (loading) loading.hidden = true;
      renderAll();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
