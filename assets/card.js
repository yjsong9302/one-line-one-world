/*
 * ONE LINE, ONE WORLD — film keepsake card renderer (pure HTML5 Canvas)
 * ---------------------------------------------------------------------
 * Story 9:16 (1080×1920) and Square 1:1 (1080×1080) keepsakes.
 * Honors the note's chosen paper tone, chosen handwriting style, its date,
 * an optional daily-question subtitle, the site's sunlit sky photograph and
 * a clean footer: yjsong9302.github.io/one-line-one-world
 */
(function () {
  'use strict';

  var OLOW = window.OLOW = window.OLOW || {};

  var SERIF = '"Cormorant Garamond", "OLOW Serif KR", "Noto Serif CJK KR", Georgia, "Times New Roman", serif';
  var SANS = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Malgun Gothic", Arial, sans-serif';
  var HAND = '"Caveat", "Nanum Pen KR", "Nanum Pen Script", "Noto Serif CJK KR", cursive';
  var MONO = '"IBM Plex Mono", "Noto Sans Mono CJK KR", "Courier New", Courier, monospace';

  // 6 curated film-tone papers
  var PAPERS = {
    cream:  { paper: '#FBF7EE', deep: '#F1E9D8', accent: '#C9B48C', sky: '#BFD0DC' },
    butter: { paper: '#F8F0D6', deep: '#EDE0B8', accent: '#C8A94E', sky: '#C6D4DC' },
    sky:    { paper: '#EAF1F6', deep: '#D7E4EE', accent: '#8FAEC2', sky: '#B7CBD9' },
    peach:  { paper: '#F7E8DE', deep: '#EED5C4', accent: '#D29B7E', sky: '#C8D2D8' },
    sage:   { paper: '#EBF0E6', deep: '#DAE3D2', accent: '#9AAE87', sky: '#BFCFD4' },
    rose:   { paper: '#F5E8EA', deep: '#EBD5D9', accent: '#C99AA3', sky: '#C6D0DA' }
  };
  var LEGACY = { ivory: 'cream', lavender: 'rose' };

  var INK = '#2B2622';
  var INK_SOFT = '#4A4137';
  var MUTED = '#7A6F62';
  var OXBLOOD = '#A2473C';
  var DISPLAY_URL = 'yjsong9302.github.io/one-line-one-world';
  var CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uff00-\uffef]/;

  var LAYOUT = {
    story: {
      W: 1080, H: 1920,
      skyH: 800, fadeFrom: 505,
      brandY: 108, dateY: 168,
      qTop: 222, qBottom: 470, qPad: 150, qSize: 35, qMin: 24,
      notePad: 126, noteTop: 840, noteBottom: 1440,
      ruleY: 1494, nickY: 1560, metaY: 1606,
      brandFootY: 1764, urlY: 1808,
      heartY: 1606,
      startHuge: 96, start: 78, min: 36
    },
    square: {
      W: 1080, H: 1080,
      skyH: 410, fadeFrom: 250,
      brandY: 76, dateY: 118,
      qTop: 156, qBottom: 300, qPad: 120, qSize: 26, qMin: 18,
      notePad: 118, noteTop: 458, noteBottom: 800,
      ruleY: 836, nickY: 886, metaY: 922,
      brandFootY: 1002, urlY: 1036,
      heartY: 922,
      startHuge: 74, start: 62, min: 28
    }
  };

  /* ---------------- utilities ---------------- */
  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function pad(n, width) {
    var s = String(n);
    while (s.length < width) s = '0' + s;
    return s;
  }
  function hashString(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function drawSpaced(ctx, text, x, y, spacing, align) {
    var chars = String(text).split('');
    var total = 0;
    var i;
    for (i = 0; i < chars.length; i++) total += ctx.measureText(chars[i]).width + spacing;
    total -= spacing;
    var startX = x;
    if (align === 'center') startX = x - total / 2;
    else if (align === 'right') startX = x - total;
    ctx.textAlign = 'left';
    var cx = startX;
    for (i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cx, y);
      cx += ctx.measureText(chars[i]).width + spacing;
    }
    return total;
  }
  function wrapText(ctx, text, maxWidth) {
    var parts = String(text).split(/(\s+)/);
    var lines = [];
    var line = '';
    for (var t = 0; t < parts.length; t++) {
      var tok = parts[t];
      if (!tok) continue;
      var isSpace = /^\s+$/.test(tok);
      if (isSpace && line === '') continue;
      var candidate = line + tok;
      if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; continue; }
      if (line !== '') {
        lines.push(line.replace(/\s+$/, ''));
        line = '';
        if (isSpace) continue;
      }
      if (ctx.measureText(tok).width > maxWidth) {
        var NO_LINE_START = '、。，．,.!?！？）」』】…：;；';
        var part = '';
        for (var c = 0; c < tok.length; c++) {
          var ch = tok.charAt(c);
          var next = part + ch;
          if (ctx.measureText(next).width > maxWidth && part !== '' && NO_LINE_START.indexOf(ch) < 0) {
            lines.push(part);
            part = '';
          }
          part += ch;
        }
        line = part;
      } else {
        line = tok;
      }
    }
    if (line.replace(/\s+$/, '').length) lines.push(line.replace(/\s+$/, ''));
    return lines;
  }
  function heartPath(ctx, cx, cy, size) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + size * 0.62);
    ctx.bezierCurveTo(cx - size * 0.95, cy + size * 0.05, cx - size * 0.72, cy - size * 0.58, cx, cy - size * 0.16);
    ctx.bezierCurveTo(cx + size * 0.72, cy - size * 0.58, cx + size * 0.95, cy + size * 0.05, cx, cy + size * 0.62);
    ctx.closePath();
  }
  function dateLabel(note) {
    if (note.date_key && /^\d{4}-\d{2}-\d{2}$/.test(note.date_key)) return note.date_key.replace(/-/g, ' · ');
    var d = new Date(note.created_at || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return d.getUTCFullYear() + ' · ' + pad(d.getUTCMonth() + 1, 2) + ' · ' + pad(d.getUTCDate(), 2);
  }
  function dateDots(note) {
    if (note.date_key && /^\d{4}-\d{2}-\d{2}$/.test(note.date_key)) return note.date_key.replace(/-/g, '.');
    var d = new Date(note.created_at || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return d.getUTCFullYear() + '.' + pad(d.getUTCMonth() + 1, 2) + '.' + pad(d.getUTCDate(), 2);
  }
  function paperOf(note) {
    var key = note.paper_color || LEGACY[note.color] || note.color || 'cream';
    return PAPERS[key] || PAPERS.cream;
  }
  function fontOf(note, cjk) {
    var style = note.font_style || 'serif';
    if (style === 'hand') return HAND;
    if (style === 'mono') return MONO;
    if (style === 'sans') return SANS;
    return SERIF;
  }

  /* ---------------- the sunlit sky photograph ---------------- */
  var skyImg = null;
  var skyLoading = null;
  var skyTried = false;
  function ensureSky() {
    if (skyImg && skyImg.naturalWidth) return Promise.resolve(skyImg);
    if (skyLoading) return skyLoading;
    if (skyTried) return Promise.resolve(null);
    skyTried = true;
    skyLoading = new Promise(function (resolve) {
      try {
        var img = new window.Image();
        img.onload = function () { skyImg = img; resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = './assets/sky-backdrop.jpg';
      } catch (e) { resolve(null); }
    });
    return skyLoading;
  }

  /* ---------------- paper, sky & grain ---------------- */
  function makeGrainPattern(ctx, seed) {
    var size = 220;
    var n = makeCanvas(size, size);
    var nc = n.getContext('2d');
    var img = nc.createImageData(size, size);
    var rnd = mulberry32(seed);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 40 + Math.floor(rnd() * 180);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.floor(rnd() * 30);
    }
    nc.putImageData(img, 0, 0);
    return ctx.createPattern(n, 'repeat');
  }

  function drawPaper(ctx, W, H, tone) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, tone.paper);
    g.addColorStop(1, tone.deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // daylight falling softly from the upper left
    var light = ctx.createRadialGradient(W * 0.18, H * 0.08, 10, W * 0.18, H * 0.08, W * 1.05);
    light.addColorStop(0, 'rgba(255, 253, 246, 0.72)');
    light.addColorStop(0.55, 'rgba(255, 252, 244, 0.12)');
    light.addColorStop(1, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
  }

  function drawSkyWindow(ctx, L, tone) {
    var W = L.W;
    // soft painted fallback sky (visible until/unless the photo is available)
    var fallback = ctx.createLinearGradient(0, 0, 0, L.skyH);
    fallback.addColorStop(0, '#C9D6DF');
    fallback.addColorStop(0.55, '#E6E2D8');
    fallback.addColorStop(1, tone.paper);
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, W, L.skyH);

    if (skyImg && skyImg.naturalWidth) {
      var iw = skyImg.naturalWidth, ih = skyImg.naturalHeight;
      // cover: fill width, take a gentle central crop of the photograph
      var scale = Math.max(W / iw, L.skyH / ih);
      var sw = W / scale, sh = L.skyH / scale;
      var sx = (iw - sw) / 2;
      var sy = Math.max(0, Math.min(ih - sh, ih * 0.42 - sh * 0.5));
      ctx.save();
      ctx.drawImage(skyImg, sx, sy, sw, sh, 0, 0, W, L.skyH);
      // warm film wash
      ctx.fillStyle = 'rgba(255, 236, 206, 0.10)';
      ctx.fillRect(0, 0, W, L.skyH);
      ctx.restore();
    }

    // melt the photograph into the warm paper
    var fade = ctx.createLinearGradient(0, L.fadeFrom, 0, L.skyH);
    fade.addColorStop(0, 'rgba(255,255,255,0)');
    fade.addColorStop(0.55, hexToRgba(tone.paper, 0.72));
    fade.addColorStop(1, hexToRgba(tone.paper, 1));
    ctx.fillStyle = fade;
    ctx.fillRect(0, L.fadeFrom, W, L.skyH - L.fadeFrom);

    // delicate sunlit horizon accent: a hairline with a small sun dot
    var hy = L.skyH - 108;
    var hg = ctx.createLinearGradient(W * 0.12, 0, W * 0.88, 0);
    hg.addColorStop(0, hexToRgba(tone.accent, 0));
    hg.addColorStop(0.5, hexToRgba(tone.accent, 0.75));
    hg.addColorStop(1, hexToRgba(tone.accent, 0));
    ctx.strokeStyle = hg;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(W * 0.12, hy);
    ctx.lineTo(W * 0.44, hy);
    ctx.moveTo(W * 0.56, hy);
    ctx.lineTo(W * 0.88, hy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, hy, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(tone.accent, 0.9);
    ctx.fill();
  }

  function hexToRgba(hex, a) {
    var h = String(hex || '#FFFFFF').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /* ---------------- typography fitting ---------------- */
  function styleSpec(note, cjk) {
    var style = note.font_style || 'serif';
    if (style === 'hand') {
      return cjk
        ? { weight: '400', startHuge: 0.86, start: 0.84, min: 0.8, lh: 1.42, lhShort: 1.32 }
        : { weight: '500', startHuge: 1.06, start: 1.0, min: 0.92, lh: 1.12, lhShort: 1.06 };
    }
    if (style === 'mono') {
      return { weight: cjk ? '400' : '400', startHuge: 0.7, start: 0.62, min: 0.62, lh: cjk ? 1.74 : 1.56, lhShort: cjk ? 1.6 : 1.44 };
    }
    if (style === 'sans') {
      return { weight: '500', startHuge: 0.86, start: 0.8, min: 0.82, lh: cjk ? 1.68 : 1.46, lhShort: cjk ? 1.55 : 1.36 };
    }
    return { weight: '500', startHuge: 1.16, start: 1.0, min: 0.92, lh: cjk ? 1.62 : 1.3, lhShort: cjk ? 1.5 : 1.22 };
  }

  function fitNote(ctx, text, maxW, areaH, L, note, cjk) {
    var fam = fontOf(note, cjk);
    var spec = styleSpec(note, cjk);
    var startSize = Math.round((text.length <= 46 ? L.startHuge : L.start) * spec.startHuge);
    var minSize = Math.max(20, Math.round(L.min * spec.min));
    var lhRatio = text.length <= 95 ? spec.lhShort : spec.lh;
    var size, lh, lines;
    for (size = startSize; size >= minSize; size -= 2) {
      ctx.font = spec.weight + ' ' + size + 'px ' + fam;
      lines = wrapText(ctx, text, maxW);
      lh = Math.round(size * lhRatio);
      if (lines.length * lh <= areaH) return { size: size, lh: lh, lines: lines, fam: fam, weight: spec.weight };
    }
    ctx.font = spec.weight + ' ' + minSize + 'px ' + fam;
    lines = wrapText(ctx, text, maxW);
    lh = Math.round(minSize * lhRatio);
    return { size: minSize, lh: lh, lines: lines, fam: fam, weight: spec.weight };
  }

  /* ---------------- the plate ---------------- */
  function renderCard(note, opts) {
    opts = opts || {};
    var format = opts.format === 'square' ? 'square' : 'story';
    var L = LAYOUT[format];
    var W = L.W, H = L.H;
    var t = typeof opts.t === 'function' ? opts.t : function (k) { return k; };
    var tone = paperOf(note);
    var seed = hashString(String(note.id || 'olow') + '|' + format);
    var text = String(note.text || '');
    var cjk = CJK_RE.test(text);
    var fontStyle = note.font_style || 'serif';
    var question = opts.question ? String(opts.question) : '';

    var canvas = makeCanvas(W, H);
    var ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    drawPaper(ctx, W, H, tone);
    drawSkyWindow(ctx, L, tone);

    /* ---- over the sky: brand · date · the day's question ---- */
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = hexToRgba(INK_SOFT, 0.78);
    ctx.font = '600 ' + (format === 'story' ? 21 : 17) + 'px ' + SANS;
    drawSpaced(ctx, 'ONE LINE, ONE WORLD', W / 2, L.brandY, format === 'story' ? 8 : 6, 'center');

    ctx.fillStyle = hexToRgba(INK_SOFT, 0.9);
    ctx.font = '500 ' + (format === 'story' ? 24 : 19) + 'px ' + SANS;
    drawSpaced(ctx, dateLabel(note), W / 2, L.dateY, 5, 'center');

    if (question) {
      var qArea = L.qBottom - L.qTop;
      var qSize;
      var qLines;
      for (qSize = L.qSize; qSize >= L.qMin; qSize -= 1) {
        ctx.font = 'italic 500 ' + qSize + 'px ' + SERIF;
        qLines = wrapText(ctx, question, W - L.qPad * 2);
        if (qLines.length <= 3 && qLines.length * Math.round(qSize * 1.34) <= qArea) break;
      }
      if (qLines.length > 3) qLines = qLines.slice(0, 3);
      var qlh = Math.round(qSize * 1.34);
      ctx.font = 'italic 500 ' + qSize + 'px ' + SERIF;
      ctx.fillStyle = hexToRgba(INK_SOFT, 0.86);
      ctx.textAlign = 'center';
      var qy = L.qTop + Math.max(0, (qArea - qLines.length * qlh) / 2) + qSize * 0.86;
      for (var qi = 0; qi < qLines.length; qi++) {
        ctx.fillText(qLines[qi], W / 2, qy);
        qy += qlh;
      }
    }

    /* ---- the note: chosen hand, chosen paper ---- */
    var contentW = W - L.notePad * 2;
    var areaH = L.noteBottom - L.noteTop;
    var chosen = fitNote(ctx, text, contentW, areaH, L, note, cjk);
    ctx.font = chosen.weight + ' ' + chosen.size + 'px ' + chosen.fam;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    var blockH = chosen.lines.length * chosen.lh;
    var y = L.noteTop + Math.max(0, (areaH - blockH) / 2) + (chosen.lh - chosen.size) / 2 + chosen.size * 0.8;
    for (var i = 0; i < chosen.lines.length; i++) {
      ctx.fillText(chosen.lines[i], W / 2, y);
      y += chosen.lh;
    }

    /* ---- hairline, signature, provenance ---- */
    ctx.strokeStyle = hexToRgba(INK, 0.38);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 30, L.ruleY);
    ctx.lineTo(W / 2 + 30, L.ruleY);
    ctx.stroke();

    var nick = note.nickname ? note.nickname : String(t('note.anonymous') || 'Anonymous');
    ctx.fillStyle = INK_SOFT;
    ctx.font = 'italic 500 ' + (format === 'story' ? 40 : 30) + 'px ' + SERIF;
    ctx.textAlign = 'center';
    ctx.fillText('— ' + nick, W / 2, L.nickY);

    var cc = String(note.country || 'XX').toUpperCase();
    var countryStr = cc === 'XX' ? String(t('note.somewhere') || 'Somewhere on Earth') : cc;
    if (typeof opts.countryName === 'function') {
      try { countryStr = String(opts.countryName(note.country || 'XX')); } catch (e) { countryStr = cc; }
    }
    var kindLabel = note.note_kind === 'free' ? String(t('note.free') || 'Free note') : String(t('note.answer') || 'Answer');
    var metaStr = (kindLabel + '  ·  ' + countryStr + '  ·  ' + String(note.lang || 'en')).toUpperCase();
    ctx.font = '600 ' + (format === 'story' ? 19 : 15) + 'px ' + SANS;
    ctx.fillStyle = MUTED;
    drawSpaced(ctx, metaStr, W / 2, L.metaY, 3.2, 'center');

    // a single quiet heart in the right margin
    var countStr = String(note.hearts || 0);
    ctx.font = '500 ' + (format === 'story' ? 22 : 17) + 'px ' + SANS;
    var countW = ctx.measureText(countStr).width;
    var hx = W - L.notePad - 8 - countW - 20;
    ctx.fillStyle = OXBLOOD;
    ctx.globalAlpha = 0.82;
    ctx.textAlign = 'left';
    ctx.fillText(countStr, W - L.notePad - 8 - countW, L.heartY);
    heartPath(ctx, hx, L.heartY - 6, (format === 'story' ? 22 : 17) * 0.82);
    ctx.fill();
    ctx.globalAlpha = 1;

    /* ---- quiet colophon ---- */
    ctx.fillStyle = hexToRgba(INK_SOFT, 0.9);
    ctx.font = '600 ' + (format === 'story' ? 19 : 16) + 'px ' + SANS;
    drawSpaced(ctx, 'ONE LINE, ONE WORLD', W / 2, L.brandFootY, 7, 'center');

    ctx.fillStyle = hexToRgba(MUTED, 0.9);
    ctx.font = '400 ' + (format === 'story' ? 18 : 15) + 'px ' + SANS;
    drawSpaced(ctx, DISPLAY_URL, W / 2, L.urlY, 2.2, 'center');

    /* ---- subtle film grain over the whole keepsake ---- */
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = makeGrainPattern(ctx, seed);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // tiny paper edge shade
    var edge = ctx.createLinearGradient(0, 0, 0, H);
    edge.addColorStop(0, 'rgba(255,255,255,0.0)');
    edge.addColorStop(1, 'rgba(90,70,40,0.05)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);

    return canvas;
  }

  /* ---------------- export ---------------- */
  function canvasToBlob(canvas) {
    return new Promise(function (resolve) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) { resolve(blob); }, 'image/png');
      } else {
        try {
          var dataUrl = canvas.toDataURL('image/png');
          var bin = window.atob(dataUrl.split(',')[1]);
          var arr = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(new Blob([arr], { type: 'image/png' }));
        } catch (e) { resolve(null); }
      }
    });
  }

  function downloadBlob(blob, filename) {
    return new Promise(function (resolve) {
      try {
        var url = window.URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        window.setTimeout(function () {
          if (a.parentNode) a.parentNode.removeChild(a);
          window.URL.revokeObjectURL(url);
          resolve(true);
        }, 600);
      } catch (e) { resolve(false); }
    });
  }

  function ensureFonts(note) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var sample = String((note && note.text) || 'Aa 한글');
    var cjkSample = CJK_RE.test(sample) ? sample : '한글';
    var jobs = [];
    function load(spec, text) {
      try { jobs.push(document.fonts.load(spec, text || sample)); } catch (e) { /* ignore */ }
    }
    load('500 60px "Cormorant Garamond"');
    load('italic 500 40px "Cormorant Garamond"');
    load('500 60px "OLOW Serif KR"', cjkSample);
    load('500 40px "Inter"');
    load('500 60px "Caveat"');
    load('400 60px "Nanum Pen KR"', cjkSample);
    load('400 40px "IBM Plex Mono"');
    return Promise.all(jobs).then(function () {
      return document.fonts.ready;
    }).catch(function () { return null; });
  }

  function warm(note) {
    return Promise.all([ensureFonts(note), ensureSky()]).then(function () { return true; });
  }

  function saveCard(note, format, opts) {
    opts = opts || {};
    opts.format = format;
    return warm(note).then(function () {
      var canvas = renderCard(note, opts);
      return canvasToBlob(canvas);
    }).then(function (blob) {
      if (!blob) return { method: 'failed' };
      var safeId = String(note.id).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20) || 'note';
      var filename = 'one-line-one-world-' + safeId + '-' + format + '.png';
      var file = null;
      try { file = new window.File([blob], filename, { type: 'image/png' }); } catch (e) { /* older browsers */ }
      var nav = window.navigator || {};
      try {
        if (file && nav.canShare && nav.share && nav.canShare({ files: [file] })) {
          return nav.share({ files: [file], title: 'ONE LINE, ONE WORLD' })
            .then(function () { return { method: 'share' }; })
            .catch(function (err) {
              if (err && err.name === 'AbortError') return { method: 'abort' };
              return downloadBlob(blob, filename).then(function () { return { method: 'download' }; });
            });
        }
      } catch (e2) { /* fall through to download */ }
      return downloadBlob(blob, filename).then(function (ok) {
        return { method: ok ? 'download' : 'failed' };
      });
    });
  }

  OLOW.Card = {
    render: renderCard,
    toBlob: canvasToBlob,
    save: saveCard,
    warm: warm,
    ensureSky: ensureSky,
    PAPERS: PAPERS,
    DISPLAY_URL: DISPLAY_URL
  };
})();
