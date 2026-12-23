/*
 * ONE LINE, ONE WORLD — shareable PNG plate renderer (pure HTML5 Canvas)
 * ----------------------------------------------------------------------
 * Story 9:16 (1080×1920) and Square 1:1 (1080×1080) archival paper plates.
 * Warm ivory grain, double hairline frame, folio number & date, serif quote,
 * author line, and a discreet colophon:
 *   ONE LINE, ONE WORLD  ·  yjsong9302.github.io/one-line-one-world
 */
(function () {
  'use strict';

  var OLOW = window.OLOW = window.OLOW || {};

  var SERIF = '"Cormorant Garamond", "OLOW Serif KR", "Noto Serif KR", "Noto Serif CJK KR", "AppleMyungjo", "Batang", "Hiragino Mincho ProN", "Yu Mincho", Georgia, "Times New Roman", serif';
  var SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", "Helvetica Neue", Arial, sans-serif';

  var TONES = {
    ivory:    { paper: '#F5F0E6', accent: '#C9B48C' },
    sage:     { paper: '#F2F1E6', accent: '#9FAE8E' },
    peach:    { paper: '#F6EEE4', accent: '#D2A68E' },
    sky:      { paper: '#F0F2F1', accent: '#9DB4C2' },
    butter:   { paper: '#F5F0DC', accent: '#C8B066' },
    lavender: { paper: '#F2EFF3', accent: '#A99FBC' }
  };

  var INK = '#1C1814';
  var INK_SOFT = '#3A342C';
  var MUTED = '#6E655A';
  var OXBLOOD = '#9E3A2F';
  var DISPLAY_URL = 'yjsong9302.github.io/one-line-one-world';
  var CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uff00-\uffef]/;

  var LAYOUT = {
    story: {
      W: 1080, H: 1920, out: 54, inn: 70,
      hx: 124, hr: 956, headerY: 180, headerRule: 206,
      quotePad: 148, quoteTop: 310, quoteBottom: 1372,
      ruleY: 1456, nickY: 1518, metaY: 1562,
      brandY: 1748, urlY: 1790,
      startHuge: 104, start: 88, min: 40,
      themeSize: 20, headerSize: 20, nickSize: 38, metaSize: 19, brandSize: 21, urlSize: 19, heartSize: 22
    },
    square: {
      W: 1080, H: 1080, out: 44, inn: 58,
      hx: 102, hr: 978, headerY: 126, headerRule: 150,
      quotePad: 130, quoteTop: 206, quoteBottom: 748,
      ruleY: 800, nickY: 842, metaY: 880,
      brandY: 958, urlY: 992,
      startHuge: 86, start: 74, min: 32,
      themeSize: 18, headerSize: 18, nickSize: 30, metaSize: 17, brandSize: 19, urlSize: 17, heartSize: 20
    }
  };

  /* ---------------- small utilities ---------------- */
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

  function tokenize(text) {
    var tokens = [];
    var parts = String(text).split(/(\s+)/);
    for (var i = 0; i < parts.length; i++) {
      if (parts[i]) tokens.push(parts[i]);
    }
    return tokens;
  }

  function wrapText(ctx, text, maxWidth) {
    var tokens = tokenize(String(text));
    var lines = [];
    var line = '';
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      var isSpace = /^\s+$/.test(tok);
      if (isSpace && line === '') continue;
      var candidate = line + tok;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line !== '') {
        lines.push(line.replace(/\s+$/, ''));
        line = '';
        if (isSpace) continue;
      }
      // a single token wider than the line (Japanese/Chinese, a long word): break by character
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

  function folioNumber(note) {
    var m = /^s(\d+)$/i.exec(String(note.id || ''));
    if (m) return pad(parseInt(m[1], 10), 3);
    return String((hashString(String(note.id || 'x')) % 900) + 100);
  }

  function formatDate(iso) {
    var d = new Date(iso || Date.now());
    if (isNaN(d.getTime())) d = new Date();
    return d.getUTCFullYear() + '.' + pad(d.getUTCMonth() + 1, 2) + '.' + pad(d.getUTCDate(), 2);
  }

  /* ---------------- paper & ink ---------------- */
  function makeGrainPattern(ctx, seed) {
    var size = 220;
    var n = makeCanvas(size, size);
    var nc = n.getContext('2d');
    var img = nc.createImageData(size, size);
    var rnd = mulberry32(seed);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 70 + Math.floor(rnd() * 140);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.floor(rnd() * 22);
    }
    nc.putImageData(img, 0, 0);
    return ctx.createPattern(n, 'repeat');
  }

  function drawPaper(ctx, W, H, tone, seed) {
    var rnd = mulberry32(seed ^ 0x51ed270b);

    // warm archival paper
    ctx.fillStyle = tone.paper;
    ctx.fillRect(0, 0, W, H);

    // daylight falling from the upper left
    var light = ctx.createRadialGradient(W * 0.2, H * 0.1, 20, W * 0.2, H * 0.1, W * 1.05);
    light.addColorStop(0, 'rgba(255, 253, 247, 0.68)');
    light.addColorStop(0.5, 'rgba(255, 252, 244, 0.16)');
    light.addColorStop(1, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);

    // soft shade in the lower right corner
    var shade = ctx.createRadialGradient(W * 0.92, H * 0.96, 30, W * 0.92, H * 0.96, W * 0.85);
    shade.addColorStop(0, 'rgba(120, 96, 58, 0.10)');
    shade.addColorStop(1, 'rgba(120, 96, 58, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    // laid fibres
    ctx.save();
    for (var f = 0; f < 260; f++) {
      var fx = rnd() * W;
      var fy = rnd() * H;
      var len = 24 + rnd() * 170;
      var ang = (rnd() - 0.5) * 0.7;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(92, 72, 42, 0.038)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();

    // cotton grain
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = makeGrainPattern(ctx, seed);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawFrames(ctx, L) {
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 24, 20, 0.40)';
    ctx.lineWidth = 2;
    ctx.strokeRect(L.out + 0.5, L.out + 0.5, L.W - L.out * 2 - 1, L.H - L.out * 2 - 1);
    ctx.strokeStyle = 'rgba(28, 24, 20, 0.13)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(L.inn + 0.5, L.inn + 0.5, L.W - L.inn * 2 - 1, L.H - L.inn * 2 - 1);
    ctx.restore();
  }

  function fitQuote(ctx, text, contentW, areaH, startSize, minSize, lhRatio) {
    var size, lh, lines;
    for (size = startSize; size >= minSize; size -= 2) {
      ctx.font = '500 ' + size + 'px ' + SERIF;
      lines = wrapText(ctx, text, contentW);
      lh = Math.round(size * lhRatio);
      if (lines.length * lh <= areaH) return { size: size, lh: lh, lines: lines };
    }
    ctx.font = '500 ' + minSize + 'px ' + SERIF;
    lines = wrapText(ctx, text, contentW);
    lh = Math.round(minSize * lhRatio);
    return { size: minSize, lh: lh, lines: lines };
  }

  /* ---------------- the plate ---------------- */
  function renderCard(note, opts) {
    opts = opts || {};
    var format = opts.format === 'square' ? 'square' : 'story';
    var L = LAYOUT[format];
    var W = L.W, H = L.H;
    var t = typeof opts.t === 'function' ? opts.t : function (k) { return k; };
    var tone = TONES[note.color] || TONES.ivory;
    var seed = hashString(String(note.id || 'olow') + '|' + format);
    var text = String(note.text || '');
    var len = text.length;
    var cjk = CJK_RE.test(text);

    var canvas = makeCanvas(W, H);
    var ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    drawPaper(ctx, W, H, tone, seed);
    drawFrames(ctx, L);

    ctx.textBaseline = 'alphabetic';

    /* ---- header: tone dot · theme ————— folio · date ---- */
    ctx.beginPath();
    ctx.arc(L.hx + 5, L.headerY - 7, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = tone.accent;
    ctx.fill();

    var themeLabel = String(t('t' + note.theme + '.short') || '');
    if (note.seed) themeLabel += '  ·  ' + String(t('card.starter') || 'starter');
    themeLabel = themeLabel.toUpperCase();
    ctx.font = '600 ' + L.themeSize + 'px ' + SANS;
    ctx.fillStyle = MUTED;
    drawSpaced(ctx, themeLabel, L.hx + 24, L.headerY, 4, 'left');

    var folioStr = 'No. ' + folioNumber(note) + '  ·  ' + formatDate(note.created_at);
    ctx.font = '500 ' + L.headerSize + 'px ' + SANS;
    ctx.fillStyle = MUTED;
    drawSpaced(ctx, folioStr, L.hr, L.headerY, 2.2, 'right');

    ctx.strokeStyle = 'rgba(28, 24, 20, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(L.hx, L.headerRule);
    ctx.lineTo(L.hr, L.headerRule);
    ctx.stroke();

    /* ---- the sentence ---- */
    var contentW = W - L.quotePad * 2;
    var areaH = L.quoteBottom - L.quoteTop;
    var centered = len <= 95;
    var lhRatio = centered ? (cjk ? 1.5 : 1.24) : (cjk ? 1.72 : 1.4);
    var startSize = len <= 46 ? L.startHuge : (cjk ? Math.round(L.start * 0.86) : L.start);
    var chosen = fitQuote(ctx, text, contentW, areaH, startSize, cjk ? Math.round(L.min * 0.9) : L.min, lhRatio);

    ctx.font = '500 ' + chosen.size + 'px ' + SERIF;
    ctx.fillStyle = INK;
    var blockH = chosen.lines.length * chosen.lh;
    var y = L.quoteTop + Math.max(0, (areaH - blockH) / 2) + (chosen.lh - chosen.size) / 2 + chosen.size * 0.82;
    ctx.textAlign = centered ? 'center' : 'left';
    var tx = centered ? W / 2 : W / 2 - contentW / 2;
    for (var i = 0; i < chosen.lines.length; i++) {
      ctx.fillText(chosen.lines[i], tx, y);
      y += chosen.lh;
    }

    /* ---- rule, signature, provenance ---- */
    var ruleW = 56;
    var ruleX = centered ? W / 2 - ruleW / 2 : W / 2 - contentW / 2;
    ctx.strokeStyle = 'rgba(28, 24, 20, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ruleX, L.ruleY);
    ctx.lineTo(ruleX + ruleW, L.ruleY);
    ctx.stroke();

    var nick = note.nickname ? note.nickname : String(t('card.anonymous') || 'Anonymous');
    ctx.fillStyle = INK_SOFT;
    ctx.font = 'italic 500 ' + L.nickSize + 'px ' + SERIF;
    ctx.textAlign = centered ? 'center' : 'left';
    ctx.fillText('— ' + nick, tx, L.nickY);

    var cc = String(note.country || 'XX').toUpperCase();
    var countryStr = cc;
    if (typeof opts.countryName === 'function') {
      try { countryStr = String(opts.countryName(note.country || 'XX')); } catch (e) { countryStr = cc; }
    } else if (cc === 'XX' && t('card.somewhere')) {
      countryStr = String(t('card.somewhere'));
    }
    var metaStr = (countryStr + '  ·  ' + String(note.lang || 'en')).toUpperCase();
    ctx.font = '600 ' + L.metaSize + 'px ' + SANS;
    ctx.fillStyle = MUTED;
    if (centered) {
      drawSpaced(ctx, metaStr, W / 2, L.metaY, 3.6, 'center');
    } else {
      drawSpaced(ctx, metaStr, W / 2 - contentW / 2, L.metaY, 3.6, 'left');
    }

    // a single quiet heart on the right margin
    var countStr = String(note.hearts || 0);
    ctx.font = '500 ' + L.heartSize + 'px ' + SANS;
    var countW = ctx.measureText(countStr).width;
    var hx = L.hr - countW - 20;
    ctx.fillStyle = 'rgba(158, 58, 47, 0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(countStr, L.hr - countW, L.metaY);
    heartPath(ctx, hx, L.metaY - 6, L.heartSize * 0.86);
    ctx.fillStyle = OXBLOOD;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;

    /* ---- colophon ---- */
    ctx.fillStyle = INK_SOFT;
    ctx.font = '600 ' + L.brandSize + 'px ' + SANS;
    drawSpaced(ctx, 'ONE LINE, ONE WORLD', W / 2, L.brandY, 8, 'center');

    ctx.fillStyle = MUTED;
    ctx.globalAlpha = 0.85;
    ctx.font = '400 ' + L.urlSize + 'px ' + SANS;
    drawSpaced(ctx, DISPLAY_URL, W / 2, L.urlY, 2.4, 'center');
    ctx.globalAlpha = 1;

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
        } catch (e) {
          resolve(null);
        }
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
      } catch (e) {
        resolve(false);
      }
    });
  }

  function ensureFonts(note) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var sample = String((note && note.text) || '');
    var jobs = [];
    try {
      jobs.push(document.fonts.load('500 80px "Cormorant Garamond"', sample));
      jobs.push(document.fonts.load('italic 500 40px "Cormorant Garamond"', sample));
      jobs.push(document.fonts.load('600 20px "Instrument Serif"'));
      if (CJK_RE.test(sample)) jobs.push(document.fonts.load('400 60px "OLOW Serif KR"', sample));
    } catch (e) { /* fall back to system faces */ }
    return Promise.all(jobs).then(function () {
      return document.fonts.ready;
    }).catch(function () { return null; });
  }

  function saveCard(note, format, opts) {
    opts = opts || {};
    opts.format = format;
    return ensureFonts(note).then(function () {
      var canvas = renderCard(note, opts);
      return canvasToBlob(canvas);
    }).then(function (blob) {
      if (!blob) return { method: 'failed' };
      var safeId = String(note.id).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20) || 'note';
      var filename = 'one-line-one-world-' + safeId + '-' + format + '.png';
      var file = null;
      try {
        file = new window.File([blob], filename, { type: 'image/png' });
      } catch (e) { /* older browsers */ }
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
    DISPLAY_URL: DISPLAY_URL
  };
})();
