/*
 * ONE LINE, ONE WORLD — shareable PNG card renderer (pure HTML5 Canvas)
 * ----------------------------------------------------------------------
 * Story 9:16 (1080×1920) and Square 1:1 (1080×1080) paper cards.
 * No external fonts, no images, no watermark — only a tiny poetic footer:
 *   ONE LINE, ONE WORLD  ·  yjsong9302.github.io/one-line-one-world
 */
(function () {
  'use strict';

  var OLOW = window.OLOW = window.OLOW || {};

  var SERIF = 'Georgia, "Times New Roman", "AppleMyungjo", "Nanum Myeongjo", Batang, "Hiragino Mincho ProN", "Yu Mincho", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Serif CJK KR", serif';
  var SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", Arial, sans-serif';

  var PALETTE = {
    ivory:    { paper: '#FBF1D9', edge: '#E9D5AF', deep: '#CDB586' },
    sage:     { paper: '#DFE8D6', edge: '#C6D4B9', deep: '#A6B894' },
    peach:    { paper: '#F7DDCC', edge: '#E9C2AB', deep: '#D3A17F' },
    sky:      { paper: '#DAE7F0', edge: '#BFD4E3', deep: '#9BB8CC' },
    butter:   { paper: '#F8EEC6', edge: '#E8D9A2', deep: '#CFBA74' },
    lavender: { paper: '#E7E0F1', edge: '#D0C4E1', deep: '#B3A3C9' }
  };
  var INK = '#1F1C18';
  var MUTED = '#6B6359';
  var HEART = '#B4573E';
  var DISPLAY_URL = 'yjsong9302.github.io/one-line-one-world';

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function makeGrain(ctx) {
    var size = 180;
    var n = makeCanvas(size, size);
    var nc = n.getContext('2d');
    var img = nc.createImageData(size, size);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = Math.floor(Math.random() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.floor(Math.random() * 22);
    }
    nc.putImageData(img, 0, 0);
    return ctx.createPattern(n, 'repeat');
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

  var CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uff00-\uffef]/;

  function tokenize(text) {
    // Words stay together (Korean/English/…); scripts without spaces
    // (Japanese/Chinese) become long tokens, broken by character in wrapText().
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
      // single token wider than the line (e.g. Japanese/Chinese, a long URL-free word): break by characters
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

  function drawBackground(ctx, W, H) {
    var g = ctx.createLinearGradient(0, 0, W * 0.35, H);
    g.addColorStop(0, '#F4EEE3');
    g.addColorStop(0.55, '#EFE7DA');
    g.addColorStop(1, '#E5DAC7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // soft window light, upper left
    var light = ctx.createRadialGradient(W * 0.22, H * 0.12, 20, W * 0.22, H * 0.12, W * 0.85);
    light.addColorStop(0, 'rgba(255,252,244,0.72)');
    light.addColorStop(0.55, 'rgba(255,250,240,0.18)');
    light.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);

    // warm corner shade, lower right
    var shade = ctx.createRadialGradient(W * 0.88, H * 0.92, 40, W * 0.88, H * 0.92, W * 0.9);
    shade.addColorStop(0, 'rgba(110,85,50,0.16)');
    shade.addColorStop(1, 'rgba(110,85,50,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    // paper grain
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = makeGrain(ctx);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function renderCard(note, opts) {
    opts = opts || {};
    var format = opts.format === 'square' ? 'square' : 'story';
    var square = format === 'square';
    var W = 1080;
    var H = square ? 1080 : 1920;
    var t = typeof opts.t === 'function' ? opts.t : function (k) { return k; };
    var pal = PALETTE[note.color] || PALETTE.ivory;

    var canvas = makeCanvas(W, H);
    var ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    drawBackground(ctx, W, H);

    // geometry
    var cx = W / 2;
    var cy = square ? 500 : 880;
    var hw = square ? 440 : 448;
    var hh = square ? 384 : 566;
    var tilt = (square ? -1.2 : -1.35) * Math.PI / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // note shadow + paper
    ctx.save();
    ctx.shadowColor = 'rgba(70,50,25,0.30)';
    ctx.shadowBlur = 52;
    ctx.shadowOffsetY = 24;
    ctx.fillStyle = pal.paper;
    roundRect(ctx, -hw, -hh, hw * 2, hh * 2, 5);
    ctx.fill();
    ctx.restore();

    // paper fill with soft light
    var pg = ctx.createLinearGradient(-hw, -hh, hw, hh);
    pg.addColorStop(0, 'rgba(255,255,255,0.34)');
    pg.addColorStop(0.42, 'rgba(255,255,255,0)');
    pg.addColorStop(1, 'rgba(120,92,50,0.09)');
    ctx.fillStyle = pal.paper;
    roundRect(ctx, -hw, -hh, hw * 2, hh * 2, 5);
    ctx.fill();
    ctx.fillStyle = pg;
    roundRect(ctx, -hw, -hh, hw * 2, hh * 2, 5);
    ctx.fill();

    // faint paper grain inside the note
    ctx.save();
    roundRect(ctx, -hw, -hh, hw * 2, hh * 2, 5);
    ctx.clip();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = makeGrain(ctx);
    ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
    ctx.restore();

    // hairline edge
    ctx.strokeStyle = 'rgba(120,95,60,0.14)';
    ctx.lineWidth = 2;
    roundRect(ctx, -hw + 1, -hh + 1, hw * 2 - 2, hh * 2 - 2, 5);
    ctx.stroke();

    // tiny dog-ear in the lower-right corner
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(hw - 1, hh - 54);
    ctx.lineTo(hw - 54, hh - 1);
    ctx.lineTo(hw - 1, hh - 1);
    ctx.closePath();
    ctx.fillStyle = pal.edge;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,95,60,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // washi tape across the top edge
    ctx.save();
    ctx.translate(-8, -hh - 2);
    ctx.rotate(-2.4 * Math.PI / 180);
    ctx.shadowColor = 'rgba(50,35,15,0.20)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = 'rgba(250,243,223,0.88)';
    ctx.beginPath();
    ctx.moveTo(-98, -25);
    ctx.lineTo(94, -30);
    ctx.lineTo(100, 23);
    ctx.lineTo(-92, 28);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(150,122,80,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // ---- content ----
    var padX = square ? 62 : 70;
    var left = -hw + padX;
    var right = hw - padX;
    var contentW = right - left;

    // theme label + starter mark
    ctx.fillStyle = MUTED;
    ctx.font = '600 ' + (square ? 19 : 21) + 'px ' + SANS;
    ctx.textBaseline = 'alphabetic';
    var themeLabel = String(t('t' + note.theme + '.short') || '').toUpperCase();
    if (note.seed) themeLabel += '  ·  ' + String(t('card.starter') || 'starter').toUpperCase();
    drawSpaced(ctx, themeLabel, left, -hh + (square ? 86 : 100), 3.2, 'left');

    // thin rule under meta
    ctx.strokeStyle = 'rgba(80,65,45,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, -hh + (square ? 108 : 124));
    ctx.lineTo(right, -hh + (square ? 108 : 124));
    ctx.stroke();

    // main sentence — auto-fit
    var textTop = -hh + (square ? 150 : 176);
    var textBottom = hh - (square ? 138 : 176);
    var areaH = textBottom - textTop;
    var startSize = square ? 66 : 80;
    var minSize = square ? 30 : 34;
    var chosen = null;
    var size, lh, lines;
    for (size = startSize; size >= minSize; size -= 2) {
      ctx.font = '400 ' + size + 'px ' + SERIF;
      lines = wrapText(ctx, note.text, contentW);
      lh = Math.round(size * 1.46);
      if (lines.length * lh <= areaH) {
        chosen = { size: size, lh: lh, lines: lines };
        break;
      }
    }
    if (!chosen) {
      size = minSize;
      ctx.font = '400 ' + size + 'px ' + SERIF;
      lines = wrapText(ctx, note.text, contentW);
      lh = Math.round(size * 1.4);
      chosen = { size: size, lh: lh, lines: lines };
    }

    ctx.font = '400 ' + chosen.size + 'px ' + SERIF;
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    // vertically center the text block in its area
    var blockH = chosen.lines.length * chosen.lh;
    var y = textTop + Math.max(0, (areaH - blockH) / 2) + chosen.size * 0.86;
    for (var i = 0; i < chosen.lines.length; i++) {
      ctx.fillText(chosen.lines[i], left, y);
      y += chosen.lh;
    }

    // footer row inside the note: author · country code, heart count
    var footY = hh - (square ? 58 : 74);
    ctx.strokeStyle = 'rgba(80,65,45,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, footY - (square ? 44 : 50));
    ctx.lineTo(right, footY - (square ? 44 : 50));
    ctx.stroke();

    var cc = String(note.country || 'XX').toUpperCase();
    var nick = note.nickname ? note.nickname : String(t('card.anonymous') || 'Anonymous');
    var authorLine = nick + '  ·  ' + cc;
    ctx.font = '600 ' + (square ? 21 : 23) + 'px ' + SANS;
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText(authorLine, left, footY + 4);

    // heart + count on the right
    var countStr = String(note.hearts || 0);
    ctx.font = '600 ' + (square ? 22 : 24) + 'px ' + SANS;
    var countW = ctx.measureText(countStr).width;
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText(countStr, right - countW, footY + 4);
    ctx.fillStyle = HEART;
    heartPath(ctx, right - countW - 22, footY - 4, square ? 22 : 24);
    ctx.fill();

    ctx.restore(); // end rotated note

    // ---- tiny poetic footer outside the note ----
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (square) {
      ctx.font = '600 18px ' + SANS;
      drawSpaced(ctx, 'ONE LINE, ONE WORLD', W / 2, H - 70, 4.5, 'center');
      ctx.font = '400 17px ' + SANS;
      ctx.fillStyle = 'rgba(107,99,89,0.78)';
      ctx.fillText(DISPLAY_URL, W / 2, H - 42);
    } else {
      // three quiet dots, then the mark
      ctx.fillStyle = 'rgba(107,99,89,0.45)';
      for (var d = -1; d <= 1; d++) {
        ctx.beginPath();
        ctx.arc(W / 2 + d * 18, H - 236, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = MUTED;
      ctx.font = '600 22px ' + SANS;
      drawSpaced(ctx, 'ONE LINE, ONE WORLD', W / 2, H - 176, 6, 'center');
      ctx.font = '400 20px ' + SANS;
      ctx.fillStyle = 'rgba(107,99,89,0.78)';
      ctx.fillText(DISPLAY_URL, W / 2, H - 138);
    }

    return canvas;
  }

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

  function saveCard(note, format, opts) {
    opts = opts || {};
    opts.format = format;
    var canvas = renderCard(note, opts);
    return canvasToBlob(canvas).then(function (blob) {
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
