/*
 * ONE LINE, ONE WORLD — main app controller
 * Pure vanilla JS (ES2017-safe, no build step, no external dependencies).
 *
 * One continuous sheet of ivory paper. Every sentence is written directly
 * onto the sheet with ink; on wide screens the entries are placed by a small
 * 12-column skyline packer so the page breathes like an art-book spread.
 */
(function () {
  'use strict';

  var OLOW = window.OLOW || {};
  var Store = OLOW.Store;
  var Card = OLOW.Card;
  var I18N = OLOW.I18N;
  var CFG = window.OLOW_CONFIG || {};

  var UI_LANGS = OLOW.UI_LANGS || ['en', 'ko', 'ja', 'es'];
  var NOTE_LANGS = OLOW.NOTE_LANGS || ['en', 'ko', 'ja', 'es', 'fr', 'de'];
  var LANG_NAMES = OLOW.LANG_NAMES || {};
  var THEME_IDS = [1, 2, 3, 4, 5, 6, 7];
  var REASONS = ['spam', 'harassment', 'hate', 'personal_info', 'other'];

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

  // editorial shapes: [span of 12 cols, preferred offsets (largest hole first), role]
  var SHAPES = [
    { span: 6, prefs: [3, 2, 4], role: 'lead' },
    { span: 3, prefs: [0, 9], role: 'aside' },
    { span: 3, prefs: [9, 0], role: 'aside' },
    { span: 4, prefs: [1, 8, 0, 4], role: 'mid' },
    { span: 6, prefs: [5, 0, 3, 1], role: 'wide' },
    { span: 4, prefs: [7, 0, 5, 2], role: 'mid' },
    { span: 3, prefs: [0, 9], role: 'aside' },
    { span: 6, prefs: [3, 4, 2, 6], role: 'center' },
    { span: 4, prefs: [2, 8, 0, 4], role: 'mid' },
    { span: 3, prefs: [9, 0], role: 'aside' },
    { span: 5, prefs: [7, 0, 1, 4], role: 'wide' },
    { span: 4, prefs: [0, 4, 8, 1], role: 'mid' }
  ];

  var TONE_NAMES = {
    en: { ivory: 'Ivory', sage: 'Sage', peach: 'Blush', sky: 'Sky', butter: 'Ochre', lavender: 'Lilac' },
    ko: { ivory: '아이보리', sage: '세이지', peach: '블러시', sky: '하늘', butter: '황토', lavender: '라일락' },
    ja: { ivory: 'アイボリー', sage: 'セージ', peach: 'ブラッシュ', sky: '空色', butter: '黄土', lavender: 'ライラック' },
    es: { ivory: 'Marfil', sage: 'Salvia', peach: 'Rubor', sky: 'Cielo', butter: 'Ocre', lavender: 'Lila' }
  };

  var state = {
    lang: 'en',
    notes: [],
    filters: { theme: 0, lang: '', country: '', sort: 'latest' },
    randomSalt: 1,
    writeTheme: 1,
    writeColor: 'ivory',
    detailId: null,
    reportId: null,
    busy: false,
    lastFocus: null,
    cooldownInterval: null,
    heartBusy: {}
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

  /* ---------------- language ---------------- */
  function pickInitialLang() {
    var params = new URLSearchParams(window.location.search);
    var fromUrl = params.get('lang');
    if (fromUrl && UI_LANGS.indexOf(fromUrl) >= 0) return fromUrl;
    var saved = null;
    try { saved = window.localStorage.getItem('olow.v1.lang'); } catch (e) { saved = null; }
    if (saved && UI_LANGS.indexOf(saved) >= 0) return saved;
    return 'en';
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

    var tab = $('writeTab');
    if (tab) tab.setAttribute('aria-label', t('write.open'));

    // language switcher active state
    var btns = document.querySelectorAll('.lang-btn');
    for (var b = 0; b < btns.length; b++) {
      var isActive = btns[b].getAttribute('data-lang') === state.lang;
      btns[b].classList.toggle('active', isActive);
      btns[b].setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }
  }

  function setLang(lang, opts) {
    if (UI_LANGS.indexOf(lang) < 0) return;
    state.lang = lang;
    try { window.localStorage.setItem('olow.v1.lang', lang); } catch (e) { /* ignore */ }
    if (!opts || !opts.noUrl) {
      try {
        var url = window.location.pathname + '?lang=' + encodeURIComponent(lang) + window.location.hash;
        window.history.replaceState(null, '', url);
      } catch (e2) { /* ignore */ }
    }
    initDisplayNames();
    applyStaticI18n();
    renderFolio();
    renderDailyQuestion();
    renderThemeStrip();
    populateLangFilter();
    populateCountryFilter();
    renderWriteFormOptions();
    renderModeLine();
    renderWall();
    if (state.detailId && !$('detailModal').hidden) openDetail(state.detailId);
  }

  /* ---------------- folio date & daily question ---------------- */
  function utcDateLabel() {
    var d = new Date();
    return d.getUTCFullYear() + ' · ' + pad(d.getUTCMonth() + 1, 2) + ' · ' + pad(d.getUTCDate(), 2);
  }

  function renderFolio() {
    var label = utcDateLabel();
    var f = $('folioNo');
    if (f) f.textContent = 'No. ' + label;
    var wf = $('writeFolio');
    if (wf) wf.textContent = 'No. ' + label;
  }

  function dailyTheme() {
    var day = Math.floor(Date.now() / 86400000); // UTC day number
    return (day % 7) + 1;
  }

  function renderDailyQuestion() {
    var th = dailyTheme();
    var q = $('dailyQuestion');
    if (q) q.textContent = t('t' + th + '.q');
    var cta = $('dailyCta');
    if (cta) cta.setAttribute('aria-label', t('daily.aria'));
  }

  /* ---------------- countries ---------------- */
  var displayNames = null;
  function initDisplayNames() {
    try {
      if (window.Intl && typeof window.Intl.DisplayNames === 'function') {
        displayNames = new window.Intl.DisplayNames([state.lang], { type: 'region' });
      }
    } catch (e) { displayNames = null; }
  }

  function countryName(code) {
    code = String(code || 'XX').toUpperCase();
    if (code === 'XX') return t('card.somewhere');
    try {
      if (displayNames) {
        var nm = displayNames.of(code);
        if (nm) return nm;
      }
    } catch (e) { /* fall through */ }
    return COUNTRY_FALLBACK[code] || code;
  }

  function populateCountryFilter() {
    var sel = $('countryFilter');
    if (!sel) return;
    var current = state.filters.country;
    var codes = {};
    for (var i = 0; i < state.notes.length; i++) codes[state.notes[i].country || 'XX'] = true;
    var list = Object.keys(codes);
    list.sort(function (a, b) {
      if (a === 'XX') return 1;
      if (b === 'XX') return -1;
      return countryName(a).localeCompare(countryName(b), state.lang);
    });
    sel.textContent = '';
    var optAll = document.createElement('option');
    optAll.value = '';
    optAll.textContent = t('filters.countryAll');
    sel.appendChild(optAll);
    for (var c = 0; c < list.length; c++) {
      var opt = document.createElement('option');
      opt.value = list[c];
      opt.textContent = countryName(list[c]);
      sel.appendChild(opt);
    }
    if (current && codes[current]) sel.value = current;
    else { sel.value = ''; state.filters.country = ''; }
  }

  function populateLangFilter() {
    var sel = $('langFilter');
    if (!sel) return;
    sel.textContent = '';
    var optAll = document.createElement('option');
    optAll.value = '';
    optAll.textContent = t('filters.languageAll');
    sel.appendChild(optAll);
    for (var i = 0; i < NOTE_LANGS.length; i++) {
      var code = NOTE_LANGS[i];
      var opt = document.createElement('option');
      opt.value = code;
      opt.textContent = LANG_NAMES[code] || code;
      sel.appendChild(opt);
    }
    sel.value = state.filters.lang || '';
  }

  /* ---------------- filters & sorting ---------------- */
  function hashString(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getVisibleNotes() {
    var f = state.filters;
    var out = [];
    for (var i = 0; i < state.notes.length; i++) {
      var n = state.notes[i];
      if (f.theme && n.theme !== f.theme) continue;
      if (f.lang && n.lang !== f.lang) continue;
      if (f.country && (n.country || 'XX') !== f.country) continue;
      out.push(n);
    }
    if (f.sort === 'felt') {
      out.sort(function (a, b) {
        return (b.hearts - a.hearts) || (Date.parse(b.created_at) - Date.parse(a.created_at));
      });
    } else if (f.sort === 'random') {
      var salt = state.randomSalt;
      out.sort(function (a, b) {
        return hashString(a.id + ':' + salt) - hashString(b.id + ':' + salt);
      });
    } else {
      out.sort(function (a, b) {
        return Date.parse(b.created_at) - Date.parse(a.created_at);
      });
    }
    return out;
  }

  function renderThemeStrip() {
    var strip = $('themeStrip');
    if (!strip) return;
    strip.textContent = '';
    var items = [{ id: 0, label: t('filters.all') }];
    for (var i = 0; i < THEME_IDS.length; i++) {
      items.push({ id: THEME_IDS[i], label: t('t' + THEME_IDS[i] + '.short') });
    }
    for (var j = 0; j < items.length; j++) {
      (function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'theme-link' + (state.filters.theme === item.id ? ' active' : '');
        btn.setAttribute('data-theme', String(item.id));
        btn.setAttribute('aria-pressed', state.filters.theme === item.id ? 'true' : 'false');
        btn.textContent = item.label;
        btn.addEventListener('click', function () {
          state.filters.theme = item.id;
          renderThemeStrip();
          renderWall();
        });
        strip.appendChild(btn);
      })(items[j]);
    }
  }

  function formatRelative(iso) {
    var diff = Date.now() - Date.parse(iso);
    if (!isFinite(diff) || diff < 60000) return t('time.justNow');
    var min = Math.floor(diff / 60000);
    if (min < 60) return t('time.min', { n: min });
    var hr = Math.floor(min / 60);
    if (hr < 24) return t('time.hour', { n: hr });
    var d = Math.floor(hr / 24);
    if (d < 30) return t('time.day', { n: d });
    var mo = Math.floor(d / 30);
    return t('time.month', { n: mo });
  }

  /* ---------------- editorial shape of one entry ---------------- */
  function spanForShape(shape, len) {
    var s = shape.span;
    if (len > 150) s = Math.max(s, 5);
    else if (len > 104) s = Math.max(s, 4);
    if (s > 8) s = 8;
    return s;
  }

  function sizeFor(len, span) {
    if (len <= 46) return span <= 4 ? 'l' : 'xl';
    if (len <= 96) return 'l';
    if (len <= 140) return 'm';
    return 's';
  }

  /* ---------------- entry rendering ---------------- */
  function buildEntry(note, index) {
    var shapeIndex = index % SHAPES.length;
    var shape = SHAPES[shapeIndex];
    var rawLen = String(note.text || '').length;
    var span = spanForShape(shape, rawLen);
    var size = sizeFor(rawLen, span);

    var art = document.createElement('article');
    art.className = 'entry role-' + shape.role + ' sz-' + size + (prefersReducedMotion() ? '' : ' reveal');
    art.setAttribute('data-id', note.id);
    art.setAttribute('data-span', String(span));
    art.setAttribute('data-shape', String(shapeIndex));
    art.setAttribute('lang', note.lang || 'en');
    art.style.setProperty('--rd', String(index % 6));

    var head = document.createElement('div');
    head.className = 'entry-head';
    head.setAttribute('aria-hidden', 'true');
    var num = document.createElement('span');
    num.className = 'entry-num';
    num.textContent = pad(index + 1, 3);
    var dash = document.createElement('span');
    dash.className = 'entry-dash';
    head.appendChild(num);
    head.appendChild(dash);
    art.appendChild(head);

    var body = document.createElement('div');
    body.className = 'entry-body';
    body.setAttribute('role', 'button');
    body.setAttribute('tabindex', '0');
    body.setAttribute('aria-label', t('card.openAria'));
    var txt = document.createElement('p');
    txt.className = 'entry-text';
    txt.textContent = note.text;
    body.appendChild(txt);
    body.addEventListener('click', function () { openDetail(note.id); });
    body.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDetail(note.id);
      }
    });
    art.appendChild(body);

    var meta = document.createElement('div');
    meta.className = 'entry-meta';

    var attrib = document.createElement('span');
    attrib.className = 'entry-attrib';
    if (note.nickname) {
      var nick = document.createElement('span');
      nick.className = 'attrib-nick';
      nick.textContent = note.nickname;
      attrib.appendChild(nick);
      attrib.appendChild(document.createTextNode(' · '));
    }
    attrib.appendChild(document.createTextNode(countryName(note.country).toLowerCase() + ' · ' + String(note.lang || 'en').toLowerCase()));
    if (note.seed) {
      var seed = document.createElement('span');
      seed.className = 'seed-word';
      seed.textContent = '· ' + t('card.starter');
      attrib.appendChild(seed);
    }
    meta.appendChild(attrib);

    var acts = document.createElement('span');
    acts.className = 'entry-actions';

    var heartBtn = document.createElement('button');
    heartBtn.type = 'button';
    heartBtn.className = 'entry-act heart-btn' + (Store.isHearted(note.id) ? ' hearted' : '');
    heartBtn.setAttribute('aria-label', t('card.feltAria'));
    heartBtn.setAttribute('aria-pressed', Store.isHearted(note.id) ? 'true' : 'false');
    var hIcon = document.createElement('span');
    hIcon.className = 'heart-icon';
    hIcon.setAttribute('aria-hidden', 'true');
    hIcon.textContent = Store.isHearted(note.id) ? '♥' : '♡';
    var hCount = document.createElement('span');
    hCount.className = 'heart-count';
    hCount.textContent = String(note.hearts || 0);
    heartBtn.appendChild(hIcon);
    heartBtn.appendChild(hCount);
    heartBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      doHeart(note.id);
    });
    acts.appendChild(heartBtn);

    var readBtn = document.createElement('button');
    readBtn.type = 'button';
    readBtn.className = 'entry-act entry-read';
    readBtn.textContent = t('card.read');
    readBtn.setAttribute('aria-label', t('card.openAria'));
    readBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      openDetail(note.id);
    });
    acts.appendChild(readBtn);

    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'entry-act entry-save';
    saveBtn.textContent = t('card.save');
    saveBtn.setAttribute('aria-label', t('card.saveAria'));
    saveBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      saveCardFromWall(note, saveBtn);
    });
    acts.appendChild(saveBtn);

    meta.appendChild(acts);
    art.appendChild(meta);

    return art;
  }

  /* ---------------- the 12-column skyline (art-book canvas) ---------------- */
  function isCanvasMode() {
    return window.innerWidth >= 1024;
  }

  function layoutWall() {
    var wall = $('wall');
    if (!wall) return;
    var entries = wall.querySelectorAll('.entry');
    if (!entries.length) {
      wall.classList.remove('is-canvas');
      wall.style.height = '';
      return;
    }

    if (!isCanvasMode()) {
      wall.classList.remove('is-canvas');
      wall.style.height = '';
      for (var r = 0; r < entries.length; r++) {
        entries[r].style.width = '';
        entries[r].style.left = '';
        entries[r].style.top = '';
      }
      return;
    }

    wall.classList.add('is-canvas');
    var W = wall.clientWidth;
    if (!W) return;
    var cols = 12;
    var gap = W < 1120 ? 20 : 28;
    var colW = (W - gap * (cols - 1)) / cols;

    var i, k, c;
    // pass 1 — widths
    for (i = 0; i < entries.length; i++) {
      var s0 = parseInt(entries[i].getAttribute('data-span'), 10) || 4;
      if (s0 > cols) s0 = cols;
      if (s0 < 2) s0 = 2;
      var w = s0 * colW + (s0 - 1) * gap;
      entries[i].style.width = w.toFixed(2) + 'px';
      entries[i].style.left = '0px';
      entries[i].style.top = '0px';
    }
    // pass 2 — measure
    var heights = [];
    for (i = 0; i < entries.length; i++) heights.push(entries[i].offsetHeight);

    // pass 3 — pack
    var sky = [];
    for (c = 0; c < cols; c++) sky.push(0);
    var placements = [];
    var maxBottom = 0;

    for (i = 0; i < entries.length; i++) {
      var e = entries[i];
      var s = parseInt(e.getAttribute('data-span'), 10) || 4;
      if (s > cols) s = cols;
      if (s < 2) s = 2;
      var shape = SHAPES[parseInt(e.getAttribute('data-shape'), 10) || 0] || SHAPES[0];

      var prefs = [];
      for (k = 0; k < shape.prefs.length; k++) {
        var off = shape.prefs[k];
        if (off >= 0 && off <= cols - s && prefs.indexOf(off) < 0) prefs.push(off);
      }
      if (!prefs.length) prefs = [0];

      var topAt = function (o) {
        var m = 0;
        for (var cc = o; cc < o + s; cc++) if (sky[cc] > m) m = sky[cc];
        return m;
      };

      var minTop = Infinity;
      for (k = 0; k < prefs.length; k++) {
        var tt = topAt(prefs[k]);
        if (tt < minTop) minTop = tt;
      }
      var chosen = prefs[0];
      for (k = 0; k < prefs.length; k++) {
        if (topAt(prefs[k]) <= minTop + 34) { chosen = prefs[k]; break; }
      }

      var y = topAt(chosen);
      // organic vertical breathing room, seeded by the note's id
      if (y > 0) {
        var h = hashString('jy:' + e.getAttribute('data-id'));
        if (shape.role === 'lead') y += 16 + (h % 28);
        else if (shape.role === 'aside') y += 6 + (h % 34);
        else y += 4 + (h % 26);
      }
      var gapAfter = shape.role === 'lead' ? 100 : (shape.role === 'aside' ? 54 : 70);
      var bottom = y + heights[i];
      for (c = chosen; c < chosen + s; c++) sky[c] = bottom + gapAfter;
      placements.push({ left: chosen * (colW + gap), top: y });
      if (bottom > maxBottom) maxBottom = bottom;
    }

    // pass 4 — place
    for (i = 0; i < entries.length; i++) {
      entries[i].style.left = placements[i].left.toFixed(2) + 'px';
      entries[i].style.top = placements[i].top.toFixed(2) + 'px';
    }
    wall.style.height = Math.ceil(maxBottom + 84) + 'px';
  }

  /* ---------------- scroll reveal ---------------- */
  var revealObserver = null;

  function revealAll() {
    var wall = $('wall');
    if (!wall) return;
    var els = wall.querySelectorAll('.entry.reveal');
    for (var i = 0; i < els.length; i++) els[i].classList.add('is-in');
  }

  function setupReveal(wall) {
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      revealAll();
      return;
    }
    if (revealObserver) revealObserver.disconnect();
    revealObserver = new IntersectionObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].isIntersecting) {
          list[i].target.classList.add('is-in');
          revealObserver.unobserve(list[i].target);
        }
      }
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.01 });
    var els = wall.querySelectorAll('.entry.reveal');
    for (var j = 0; j < els.length; j++) revealObserver.observe(els[j]);
  }

  /* ---------------- wall ---------------- */
  function renderWall() {
    var wall = $('wall');
    var empty = $('emptyState');
    var loading = $('wallLoading');
    if (!wall) return;
    if (loading) loading.hidden = true;

    var visible = getVisibleNotes();
    wall.textContent = '';
    if (!visible.length) {
      wall.hidden = true;
      wall.style.height = '';
      if (empty) empty.hidden = false;
    } else {
      wall.hidden = false;
      if (empty) empty.hidden = true;
      var frag = document.createDocumentFragment();
      for (var i = 0; i < visible.length; i++) {
        frag.appendChild(buildEntry(visible[i], i));
      }
      wall.appendChild(frag);
      layoutWall();
      setupReveal(wall);
    }

    var countEl = $('wallCount');
    if (countEl) countEl.textContent = visible.length === 1 ? t('wall.countOne') : t('wall.count', { n: visible.length });
  }

  function renderModeLine() {
    var el = $('modeLine');
    if (!el) return;
    el.classList.remove('is-live', 'is-local', 'is-warn');
    if (!Store.isLive()) {
      el.textContent = t('wall.localMode');
      el.classList.add('is-local');
    } else if (Store.liveFailed()) {
      el.textContent = t('wall.liveError');
      el.classList.add('is-warn');
    } else {
      el.textContent = t('wall.liveMode');
      el.classList.add('is-live');
    }
  }

  function updateHeartUI(noteId) {
    var note = Store.getNote(noteId);
    if (!note) return;
    var sel = '.entry[data-id="' + (window.CSS && CSS.escape ? CSS.escape(noteId) : noteId) + '"]';
    var card = document.querySelector(sel);
    if (card) {
      var btn = card.querySelector('.heart-btn');
      if (btn) {
        btn.classList.add('hearted');
        btn.setAttribute('aria-pressed', 'true');
        var icon = btn.querySelector('.heart-icon');
        if (icon) icon.textContent = '♥';
        var cnt = btn.querySelector('.heart-count');
        if (cnt) cnt.textContent = String(note.hearts || 0);
      }
    }
    if (state.detailId === noteId && !$('detailModal').hidden) updateDetailStats(note);
  }

  function doHeart(noteId) {
    if (state.heartBusy[noteId]) return;
    state.heartBusy[noteId] = true;
    Store.heart(noteId).then(function () {
      state.heartBusy[noteId] = false;
      updateHeartUI(noteId);
    }).catch(function () {
      state.heartBusy[noteId] = false;
      toast(t('toast.heartFail'));
    });
  }

  /* ---------------- share / copy ---------------- */
  function noteUrl(noteId) {
    var base = window.location.origin + window.location.pathname;
    var langPart = state.lang !== 'en' ? '?lang=' + encodeURIComponent(state.lang) : '';
    return base + langPart + '#note-' + encodeURIComponent(noteId);
  }

  function copyText(text) {
    if (window.navigator && navigator.clipboard && navigator.clipboard.writeText) {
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
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function shareNote(note) {
    var url = noteUrl(note.id);
    var text = note.text + ' — ONE LINE, ONE WORLD';
    try {
      if (navigator.share) {
        navigator.share({ title: 'ONE LINE, ONE WORLD', text: text, url: url }).then(function () {
          return null;
        }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          copyText(url).then(function (ok) { toast(ok ? t('toast.linkCopied') : t('toast.shareFail')); });
        });
        return;
      }
    } catch (e) { /* fall through to copy */ }
    copyText(url).then(function (ok) {
      toast(ok ? t('toast.linkCopied') : t('toast.shareFail'));
    });
  }

  /* ---------------- modals ---------------- */
  function openModal(el, focusEl) {
    if (!el) return;
    state.lastFocus = document.activeElement;
    el.hidden = false;
    el.classList.add('show');
    document.body.classList.add('modal-open');
    if (focusEl) {
      window.setTimeout(function () { try { focusEl.focus(); } catch (e) { /* ignore */ } }, 60);
    }
  }

  function closeModal(el) {
    if (!el) return;
    el.hidden = true;
    el.classList.remove('show');
    var anyOpen = document.querySelector('.sheet-veil:not([hidden]), .write-view:not([hidden])');
    if (!anyOpen) document.body.classList.remove('modal-open');
    if (state.lastFocus && (el === $('writeModal') || el === $('detailModal'))) {
      try { state.lastFocus.focus(); } catch (e) { /* ignore */ }
    }
  }

  /* ---------------- detail view ---------------- */
  function fillMeta(container, note) {
    container.textContent = '';
    if (note.nickname) {
      var nick = document.createElement('span');
      nick.className = 'meta-nick';
      nick.textContent = note.nickname;
      container.appendChild(nick);
      var s1 = document.createElement('span');
      s1.className = 'meta-sep';
      s1.textContent = '·';
      container.appendChild(s1);
    }
    var country = document.createElement('span');
    country.className = 'meta-country';
    country.textContent = countryName(note.country);
    container.appendChild(country);
    var s2 = document.createElement('span');
    s2.className = 'meta-sep';
    s2.textContent = '·';
    container.appendChild(s2);
    var langEl = document.createElement('span');
    langEl.className = 'meta-lang';
    langEl.textContent = String(note.lang || 'en');
    container.appendChild(langEl);
    if (note.seed) {
      var s3 = document.createElement('span');
      s3.className = 'meta-sep';
      s3.textContent = '·';
      container.appendChild(s3);
      var seed = document.createElement('span');
      seed.className = 'meta-seed';
      seed.textContent = t('card.starter');
      container.appendChild(seed);
    }
  }

  function openDetail(noteId) {
    var note = Store.getNote(noteId);
    if (!note) return;
    state.detailId = noteId;

    var paper = $('detailPaper');
    paper.setAttribute('data-color', note.color || 'ivory');
    paper.setAttribute('lang', note.lang || 'en');

    fillMeta($('detailMeta'), note);

    var dt = $('detailText');
    dt.textContent = note.text;
    dt.classList.toggle('is-long', String(note.text || '').length > 115);

    $('detailTheme').textContent = t('t' + note.theme + '.short');
    $('detailTime').textContent = formatRelative(note.created_at);

    var seedNote = $('detailSeed');
    seedNote.hidden = !note.seed;

    updateDetailStats(note);

    var tr = $('detailTranslate');
    var target = state.lang !== note.lang ? state.lang : 'en';
    tr.setAttribute('href', Store.translateUrl(note.text, target));
    tr.setAttribute('aria-label', t('detail.translateAria'));

    var heartBtn = $('detailHeart');
    var hearted = Store.isHearted(noteId);
    heartBtn.classList.toggle('hearted', hearted);
    heartBtn.setAttribute('aria-pressed', hearted ? 'true' : 'false');

    openModal($('detailModal'), $('detailClose'));
    if (!window.location.hash || window.location.hash !== '#note-' + encodeURIComponent(noteId)) {
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#note-' + encodeURIComponent(noteId)); } catch (e) { /* ignore */ }
    }
  }

  function updateDetailStats(note) {
    var fresh = Store.getNote(note.id) || note;
    $('detailHearts').textContent = String(fresh.hearts || 0);
    var stats = $('detailStats');
    stats.textContent = t('detail.feltLine', { n: fresh.hearts || 0 });
    var heartBtn = $('detailHeart');
    if (heartBtn) {
      var icon = heartBtn.querySelector('.heart-icon');
      var hearted = Store.isHearted(note.id);
      if (icon) icon.textContent = hearted ? '♥' : '♡';
      heartBtn.classList.toggle('hearted', hearted);
      heartBtn.setAttribute('aria-pressed', hearted ? 'true' : 'false');
    }
  }

  function closeDetail() {
    closeModal($('detailModal'));
    state.detailId = null;
    if (window.location.hash && window.location.hash.indexOf('#note-') === 0) {
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
  }

  /* ---------------- report view ---------------- */
  function openReport(noteId) {
    state.reportId = noteId;
    var list = $('reportReasons');
    list.textContent = '';
    for (var i = 0; i < REASONS.length; i++) {
      (function (reason, idx) {
        var label = document.createElement('label');
        label.className = 'reason-option';
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'reportReason';
        input.value = reason;
        if (idx === 0) input.checked = true;
        var span = document.createElement('span');
        span.textContent = t('report.reason.' + reason);
        label.appendChild(input);
        label.appendChild(span);
        list.appendChild(label);
      })(REASONS[i], i);
    }
    var err = $('reportError');
    err.hidden = true;
    closeModal($('detailModal'));
    openModal($('reportModal'), document.querySelector('input[name="reportReason"]'));
  }

  function submitReport() {
    if (!state.reportId) return;
    var checked = document.querySelector('input[name="reportReason"]:checked');
    var reason = checked ? checked.value : 'other';
    var btn = $('reportSubmit');
    if (btn.disabled) return;
    btn.disabled = true;
    Store.report(state.reportId, reason).then(function (res) {
      return Store.listNotes().then(function (notes) {
        state.notes = notes;
        return res;
      });
    }).then(function (res) {
      btn.disabled = false;
      closeModal($('reportModal'));
      state.reportId = null;
      if (res.already) {
        toast(t('report.already'));
      } else if (res.hidden) {
        toast(t('report.hiddenNow'));
      } else {
        toast(t('report.done'));
      }
      populateCountryFilter();
      renderWall();
      if (res.hidden && state.detailId) {
        closeDetail();
      }
    }).catch(function () {
      btn.disabled = false;
      var err = $('reportError');
      err.textContent = t('report.err');
      err.hidden = false;
    });
  }

  /* ---------------- writing sheet ---------------- */
  function toneNames() {
    return TONE_NAMES[state.lang] || TONE_NAMES.en;
  }

  function renderWriteFormOptions() {
    var box = $('writeThemes');
    if (box) {
      box.textContent = '';
      for (var i = 0; i < THEME_IDS.length; i++) {
        var id = THEME_IDS[i];
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'write-theme' + (state.writeTheme === id ? ' active' : '');
        b.setAttribute('data-write-theme', String(id));
        b.setAttribute('aria-pressed', state.writeTheme === id ? 'true' : 'false');
        b.textContent = t('t' + id + '.short');
        (function (themeId) {
          b.addEventListener('click', function () {
            state.writeTheme = themeId;
            renderWriteFormOptions();
          });
        })(id);
        box.appendChild(b);
      }
    }
    var tq = $('writeThemeQuestion');
    if (tq) tq.textContent = t('t' + state.writeTheme + '.q');

    var view = $('writeModal');
    if (view) view.setAttribute('data-tone', state.writeColor);

    var colors = $('writeColors');
    if (colors) {
      colors.textContent = '';
      var pal = OLOW.PAPER_COLORS || ['ivory', 'sage', 'peach', 'sky', 'butter', 'lavender'];
      var names = toneNames();
      for (var c = 0; c < pal.length; c++) {
        (function (color) {
          var sw = document.createElement('button');
          sw.type = 'button';
          sw.className = 'swatch swatch-' + color + (state.writeColor === color ? ' active' : '');
          sw.setAttribute('data-color', color);
          sw.setAttribute('aria-label', names[color] || color);
          sw.setAttribute('title', names[color] || color);
          sw.setAttribute('aria-pressed', state.writeColor === color ? 'true' : 'false');
          sw.addEventListener('click', function () {
            state.writeColor = color;
            renderWriteFormOptions();
          });
          colors.appendChild(sw);
        })(pal[c]);
      }
    }

    var cs = $('writeCountry');
    if (cs) {
      var prev = cs.value;
      cs.textContent = '';
      for (var k = 0; k < COUNTRIES.length; k++) {
        var code = COUNTRIES[k][0];
        var opt = document.createElement('option');
        opt.value = code;
        opt.textContent = countryName(code);
        cs.appendChild(opt);
      }
      var savedCountry = null;
      try { savedCountry = window.localStorage.getItem('olow.v1.country'); } catch (e) { savedCountry = null; }
      if (prev && COUNTRY_FALLBACK[prev]) cs.value = prev;
      else if (savedCountry && COUNTRY_FALLBACK[savedCountry]) cs.value = savedCountry;
      else cs.value = 'XX';
    }

    var ls = $('writeLang');
    if (ls) {
      var prevLang = ls.value;
      ls.textContent = '';
      for (var l = 0; l < NOTE_LANGS.length; l++) {
        var lo = document.createElement('option');
        lo.value = NOTE_LANGS[l];
        lo.textContent = LANG_NAMES[NOTE_LANGS[l]] || NOTE_LANGS[l];
        ls.appendChild(lo);
      }
      if (prevLang && NOTE_LANGS.indexOf(prevLang) >= 0) ls.value = prevLang;
      else if (NOTE_LANGS.indexOf(state.lang) >= 0) ls.value = state.lang;
      else ls.value = 'en';
    }
  }

  function showWriteError(key, vars) {
    var el = $('writeError');
    if (!el) return;
    if (!key) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = t(key, vars);
    el.hidden = false;
  }

  function autoGrowWrite() {
    var ta = $('writeText');
    if (!ta) return;
    ta.style.height = 'auto';
    var h = ta.scrollHeight;
    if (h > 0) ta.style.height = Math.min(h, 420) + 'px';
  }

  function updateWriteCounter() {
    var ta = $('writeText');
    var count = $('writeCount');
    var errEl = $('writeError');
    var crisis = $('writeCrisis');
    var submit = $('writeSubmit');
    var raw = ta.value;
    var len = raw.length;
    if (count) {
      count.textContent = len + ' / ' + Store.MAX_LEN;
      count.classList.toggle('near', len > 150 && len <= Store.MAX_LEN);
      count.classList.toggle('over', len > Store.MAX_LEN);
    }
    if (crisis) crisis.hidden = !Store.crisisCheck(raw);
    autoGrowWrite();
    if (raw.trim().length === 0) {
      if (errEl) errEl.hidden = true;
      if (submit) submit.disabled = false;
      return;
    }
    var v = Store.validateText(raw);
    if (!v.ok && v.code !== 'profanity' && v.code !== 'spam') {
      showWriteError('write.err' + v.code.charAt(0).toUpperCase() + v.code.slice(1));
    } else if (!v.ok) {
      showWriteError(v.code === 'profanity' ? 'write.errProfanity' : 'write.errSpam');
    } else {
      if (errEl) errEl.hidden = true;
    }
  }

  function refreshCooldownLine() {
    var el = $('writeCooldown');
    if (!el) return;
    var left = Store.cooldownRemaining();
    if (left > 0) {
      el.textContent = t('write.cooldown', { s: left });
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  function openWrite(theme) {
    state.writeTheme = theme && theme >= 1 && theme <= 7 ? theme : dailyTheme();
    var ta = $('writeText');
    ta.value = '';
    ta.style.height = '';
    var nick = $('writeNickname');
    nick.value = '';
    showWriteError(null);
    renderWriteFormOptions();
    updateWriteCounter();
    refreshCooldownLine();
    var view = $('writeModal');
    if (view) view.scrollTop = 0;
    if (state.cooldownInterval) window.clearInterval(state.cooldownInterval);
    state.cooldownInterval = window.setInterval(function () {
      if ($('writeModal').hidden) { window.clearInterval(state.cooldownInterval); state.cooldownInterval = null; return; }
      refreshCooldownLine();
    }, 1000);
    openModal(view, ta);
  }

  function closeWrite() {
    closeModal($('writeModal'));
    if (state.cooldownInterval) { window.clearInterval(state.cooldownInterval); state.cooldownInterval = null; }
  }

  function resetFilterControls() {
    state.filters = { theme: 0, lang: '', country: '', sort: 'latest' };
    var lf = $('langFilter'); if (lf) lf.value = '';
    var cf = $('countryFilter'); if (cf) cf.value = '';
    var ss = $('sortSelect'); if (ss) ss.value = 'latest';
  }

  function submitWrite(e) {
    if (e) e.preventDefault();
    if (state.busy) return;
    var ta = $('writeText');
    var v = Store.validateText(ta.value);
    if (!v.ok) {
      if (v.code === 'profanity') showWriteError('write.errProfanity');
      else if (v.code === 'spam') showWriteError('write.errSpam');
      else showWriteError('write.err' + v.code.charAt(0).toUpperCase() + v.code.slice(1));
      ta.focus();
      return;
    }
    var cd = Store.cooldownRemaining();
    if (cd > 0) {
      showWriteError('write.cooldown', { s: cd });
      refreshCooldownLine();
      return;
    }
    var color = state.writeColor;
    var country = $('writeCountry').value || 'XX';
    var lang = $('writeLang').value || 'en';
    var nickname = $('writeNickname').value || '';
    try { window.localStorage.setItem('olow.v1.country', country); } catch (e2) { /* ignore */ }

    state.busy = true;
    var submit = $('writeSubmit');
    submit.disabled = true;

    Store.addNote({
      theme: state.writeTheme,
      text: v.text,
      lang: lang,
      country: country,
      nickname: nickname,
      color: color
    }).then(function (note) {
      return Store.listNotes().then(function (notes) {
        state.notes = notes;
        return note;
      });
    }).then(function (note) {
      state.busy = false;
      submit.disabled = false;
      closeWrite();
      toast(t('write.pinned'));
      // clear filters so the new note is visible on top of the sheet
      resetFilterControls();
      populateCountryFilter();
      renderThemeStrip();
      renderWall();
      var sel = '.entry[data-id="' + (window.CSS && CSS.escape ? CSS.escape(note.id) : note.id) + '"]';
      var card = document.querySelector(sel);
      if (card) {
        card.classList.add('just-pinned');
        card.classList.add('is-in');
        window.setTimeout(function () {
          try { card.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) { card.scrollIntoView(); }
        }, 120);
      }
    }).catch(function (err) {
      state.busy = false;
      submit.disabled = false;
      if (err && err.code === 'cooldown') {
        if (err.db) showWriteError('write.errCooldownDb');
        else { showWriteError('write.cooldown', { s: err.seconds || 30 }); refreshCooldownLine(); }
      } else if (err && (err.code === 'short' || err.code === 'long' || err.code === 'url' || err.code === 'profanity' || err.code === 'spam')) {
        var key = (err.code === 'profanity') ? 'write.errProfanity' : (err.code === 'spam' ? 'write.errSpam' : 'write.err' + err.code.charAt(0).toUpperCase() + err.code.slice(1));
        showWriteError(key);
      } else {
        showWriteError('write.errNetwork');
      }
    });
  }

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.classList.remove('show');
    }, 2600);
  }

  /* ---------------- ad slot (hidden unless configured) ---------------- */
  function initAdSlot() {
    var slot = $('paperAdSlot');
    if (!slot) return;
    var client = (CFG.ADSENSE_CLIENT || '').trim();
    var slotId = (CFG.ADSENSE_SLOT || '').trim();
    if (!client || !slotId) {
      slot.hidden = true;
      return;
    }
    slot.hidden = false;
    slot.setAttribute('aria-hidden', 'false');
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.setAttribute('data-ad-client', client);
    ins.setAttribute('data-ad-slot', slotId);
    ins.setAttribute('data-ad-format', 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    slot.appendChild(ins);
    if (!document.querySelector('script[data-olow-adsense]')) {
      var s = document.createElement('script');
      s.async = true;
      s.setAttribute('data-olow-adsense', '1');
      s.setAttribute('crossorigin', 'anonymous');
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
      document.head.appendChild(s);
    }
    window.setTimeout(function () {
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* ignore */ }
    }, 400);
  }

  /* ---------------- hash deep links ---------------- */
  function handleHash() {
    var m = /^#note-(.+)$/.exec(window.location.hash || '');
    if (!m) return;
    var id = decodeURIComponent(m[1]);
    if (Store.getNote(id)) openDetail(id);
  }

  /* ---------------- card saving ---------------- */
  function saveCardForDetail(format) {
    if (!state.detailId) return;
    var note = Store.getNote(state.detailId);
    if (!note) return;
    var btn = format === 'story' ? $('saveStory') : $('saveSquare');
    if (btn.disabled) return;
    btn.disabled = true;
    Card.save(note, format, { lang: state.lang, t: t, countryName: countryName }).then(function (res) {
      btn.disabled = false;
      if (res.method === 'download') toast(t('detail.saved'));
      else if (res.method === 'failed') toast(t('toast.cardFail'));
    }).catch(function () {
      btn.disabled = false;
      toast(t('toast.cardFail'));
    });
  }

  function saveCardFromWall(note, btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    Card.save(note, 'square', { lang: state.lang, t: t, countryName: countryName }).then(function (res) {
      btn.disabled = false;
      if (res.method === 'download') toast(t('detail.saved'));
      else if (res.method === 'failed') toast(t('toast.cardFail'));
    }).catch(function () {
      btn.disabled = false;
      toast(t('toast.cardFail'));
    });
  }

  /* ---------------- wiring ---------------- */
  var resizeTimer = null;

  function bindEvents() {
    // language switcher
    var langBtns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < langBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () { setLang(btn.getAttribute('data-lang')); });
      })(langBtns[i]);
    }

    // write triggers
    $('openWrite').addEventListener('click', function () { openWrite(); });
    var tab = $('writeTab');
    if (tab) tab.addEventListener('click', function () { openWrite(); });
    $('dailyCta').addEventListener('click', function () { openWrite(dailyTheme()); });
    $('writeClose').addEventListener('click', closeWrite);
    $('writeCancel').addEventListener('click', closeWrite);
    $('writeModal').addEventListener('click', function (e) { if (e.target === $('writeModal')) closeWrite(); });
    $('writeForm').addEventListener('submit', submitWrite);
    $('writeText').addEventListener('input', function () {
      var ta = $('writeText');
      if (ta.value.length > Store.MAX_LEN) ta.value = ta.value.slice(0, Store.MAX_LEN);
      updateWriteCounter();
    });

    // filters
    $('langFilter').addEventListener('change', function () {
      state.filters.lang = this.value;
      renderWall();
    });
    $('countryFilter').addEventListener('change', function () {
      state.filters.country = this.value;
      renderWall();
    });
    $('sortSelect').addEventListener('change', function () {
      state.filters.sort = this.value;
      if (state.filters.sort === 'random') state.randomSalt = Math.floor(Math.random() * 100000) + 1;
      renderWall();
    });
    $('clearFilters').addEventListener('click', function () {
      resetFilterControls();
      renderThemeStrip();
      renderWall();
    });

    // detail view
    $('detailClose').addEventListener('click', closeDetail);
    $('detailModal').addEventListener('click', function (e) { if (e.target === $('detailModal')) closeDetail(); });
    $('detailHeart').addEventListener('click', function () {
      if (state.detailId) doHeart(state.detailId);
    });
    $('copyLink').addEventListener('click', function () {
      if (!state.detailId) return;
      copyText(noteUrl(state.detailId)).then(function (ok) {
        toast(ok ? t('toast.linkCopied') : t('toast.shareFail'));
      });
    });
    $('saveStory').addEventListener('click', function () { saveCardForDetail('story'); });
    $('saveSquare').addEventListener('click', function () { saveCardForDetail('square'); });
    $('detailReport').addEventListener('click', function () {
      if (state.detailId) openReport(state.detailId);
    });

    // report view
    $('reportClose').addEventListener('click', function () { closeModal($('reportModal')); state.reportId = null; });
    $('reportCancel').addEventListener('click', function () { closeModal($('reportModal')); state.reportId = null; });
    $('reportModal').addEventListener('click', function (e) {
      if (e.target === $('reportModal')) { closeModal($('reportModal')); state.reportId = null; }
    });
    $('reportSubmit').addEventListener('click', submitReport);

    // escape closes topmost
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('reportModal').hidden) { closeModal($('reportModal')); state.reportId = null; return; }
      if (!$('detailModal').hidden) { closeDetail(); return; }
      if (!$('writeModal').hidden) closeWrite();
    });

    window.addEventListener('hashchange', function () {
      var m = /^#note-(.+)$/.exec(window.location.hash || '');
      if (m) {
        var id = decodeURIComponent(m[1]);
        if (Store.getNote(id) && $('detailModal').hidden) openDetail(id);
      }
    });

    window.addEventListener('resize', function () {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () { layoutWall(); }, 140);
    });

    if (document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener('loadingdone', function () { layoutWall(); });
    }
  }

  /* ---------------- boot ---------------- */
  function boot() {
    state.lang = pickInitialLang();
    initDisplayNames();
    applyStaticI18n();
    renderFolio();
    renderDailyQuestion();
    renderThemeStrip();
    populateLangFilter();
    renderWriteFormOptions();
    initAdSlot();
    bindEvents();

    Store.init().then(function (notes) {
      state.notes = notes;
      populateCountryFilter();
      renderModeLine();
      renderWall();
      handleHash();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { layoutWall(); });
      }
    }).catch(function () {
      state.notes = [];
      renderModeLine();
      renderWall();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
