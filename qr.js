/*! Minimal zero-dependency QR Code encoder (byte mode, ECC M, versions 1-40). Algorithm per ISO/IEC 18004. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QR = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ECC level M tables, index = version.
  var ECC_PER_BLOCK = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
  var NUM_BLOCKS = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
  var ECL_FORMAT_BITS = 0; // M

  function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

  function rawDataModules(ver) {
    var r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var na = Math.floor(ver / 7) + 2;
      r -= (25 * na - 10) * na - 55;
      if (ver >= 7) r -= 36;
    }
    return r;
  }

  function dataCodewords(ver) {
    return Math.floor(rawDataModules(ver) / 8) - ECC_PER_BLOCK[ver] * NUM_BLOCKS[ver];
  }

  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
  }

  function rsDivisor(degree) {
    var res = new Array(degree).fill(0);
    res[degree - 1] = 1;
    var root = 1;
    for (var i = 0; i < degree; i++) {
      for (var j = 0; j < res.length; j++) {
        res[j] = gfMul(res[j], root);
        if (j + 1 < res.length) res[j] ^= res[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return res;
  }

  function rsRemainder(data, divisor) {
    var res = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      var factor = b ^ res.shift();
      res.push(0);
      divisor.forEach(function (c, i) { res[i] ^= gfMul(c, factor); });
    });
    return res;
  }

  function utf8(text) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(text));
    return unescape(encodeURIComponent(text)).split('').map(function (c) { return c.charCodeAt(0); });
  }

  function encode(text) {
    var bytes = utf8(String(text));
    var ver, cap;
    for (ver = 1; ver <= 40; ver++) {
      cap = dataCodewords(ver) * 8;
      if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= cap) break;
    }
    if (ver > 40) throw new Error('Data too long for a QR code');

    var bits = [];
    var push = function (val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(4, 4);
    push(bytes.length, ver < 10 ? 8 : 16);
    bytes.forEach(function (b) { push(b, 8); });
    push(0, Math.min(4, cap - bits.length));
    push(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) push(pad, 8);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) {
      var v = 0;
      for (var k = 0; k < 8; k++) v = (v << 1) | bits[i + k];
      data.push(v);
    }

    // Split into blocks, add ECC, interleave.
    var nb = NUM_BLOCKS[ver], eccLen = ECC_PER_BLOCK[ver];
    var rawCw = Math.floor(rawDataModules(ver) / 8);
    var numShort = nb - rawCw % nb;
    var shortLen = Math.floor(rawCw / nb);
    var div = rsDivisor(eccLen);
    var blocks = [];
    for (var b = 0, off = 0; b < nb; b++) {
      var dat = data.slice(off, off + shortLen - eccLen + (b < numShort ? 0 : 1));
      off += dat.length;
      var ecc = rsRemainder(dat, div);
      if (b < numShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var codewords = [];
    for (var x = 0; x < blocks[0].length; x++) {
      for (var y = 0; y < blocks.length; y++) {
        if (x !== shortLen - eccLen || y >= numShort) codewords.push(blocks[y][x]);
      }
    }

    var size = ver * 4 + 17;
    var mods = [], fn = [];
    for (var r = 0; r < size; r++) { mods.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setFn(cx, cy, dark) { mods[cy][cx] = dark; fn[cy][cx] = true; }

    for (var t = 0; t < size; t++) { setFn(6, t, t % 2 === 0); setFn(t, 6, t % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (p) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = p[0] + dx, yy = p[1] + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) setFn(xx, yy, d !== 2 && d !== 4);
      }
    });
    var align = [];
    if (ver > 1) {
      var na = Math.floor(ver / 7) + 2;
      var step = Math.floor((ver * 8 + na * 3 + 5) / (na * 4 - 4)) * 2;
      align = [6];
      for (var pos = size - 7; align.length < na; pos -= step) align.splice(1, 0, pos);
    }
    for (var ai = 0; ai < align.length; ai++) for (var aj = 0; aj < align.length; aj++) {
      if ((ai === 0 && aj === 0) || (ai === 0 && aj === align.length - 1) || (ai === align.length - 1 && aj === 0)) continue;
      for (var ady = -2; ady <= 2; ady++) for (var adx = -2; adx <= 2; adx++) {
        setFn(align[ai] + adx, align[aj] + ady, Math.max(Math.abs(adx), Math.abs(ady)) !== 1);
      }
    }
    function drawFormat(mask) {
      var d = (ECL_FORMAT_BITS << 3) | mask, rem = d;
      for (var q = 0; q < 10; q++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var fb = ((d << 10) | rem) ^ 0x5412;
      for (var a = 0; a <= 5; a++) setFn(8, a, getBit(fb, a));
      setFn(8, 7, getBit(fb, 6));
      setFn(8, 8, getBit(fb, 7));
      setFn(7, 8, getBit(fb, 8));
      for (a = 9; a < 15; a++) setFn(14 - a, 8, getBit(fb, a));
      for (a = 0; a < 8; a++) setFn(size - 1 - a, 8, getBit(fb, a));
      for (a = 8; a < 15; a++) setFn(8, size - 15 + a, getBit(fb, a));
      setFn(8, size - 8, true);
    }
    drawFormat(0);
    if (ver >= 7) {
      var rem = ver;
      for (var q = 0; q < 12; q++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      var vb = (ver << 12) | rem;
      for (var vi = 0; vi < 18; vi++) {
        var bit = getBit(vb, vi), va = size - 11 + vi % 3, vbb = Math.floor(vi / 3);
        setFn(va, vbb, bit); setFn(vbb, va, bit);
      }
    }

    // Place data bits in the zigzag order.
    var bi = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (var j = 0; j < 2; j++) {
        var cx = right - j, up = ((right + 1) & 2) === 0, cy = up ? size - 1 - vert : vert;
        if (!fn[cy][cx] && bi < codewords.length * 8) {
          mods[cy][cx] = getBit(codewords[bi >>> 3], 7 - (bi & 7));
          bi++;
        }
      }
    }

    function maskHit(m, mx, my) {
      switch (m) {
        case 0: return (mx + my) % 2 === 0;
        case 1: return my % 2 === 0;
        case 2: return mx % 3 === 0;
        case 3: return (mx + my) % 3 === 0;
        case 4: return (Math.floor(mx / 3) + Math.floor(my / 2)) % 2 === 0;
        case 5: return mx * my % 2 + mx * my % 3 === 0;
        case 6: return (mx * my % 2 + mx * my % 3) % 2 === 0;
        default: return ((mx + my) % 2 + mx * my % 3) % 2 === 0;
      }
    }
    function applyMask(m) {
      for (var my = 0; my < size; my++) for (var mx = 0; mx < size; mx++) {
        if (!fn[my][mx] && maskHit(m, mx, my)) mods[my][mx] = !mods[my][mx];
      }
    }
    function penalty() {
      var p = 0, dark = 0, line, run, prev, ii, jj;
      for (var pass = 0; pass < 2; pass++) {
        for (ii = 0; ii < size; ii++) {
          line = [];
          for (jj = 0; jj < size; jj++) line.push(pass ? mods[jj][ii] : mods[ii][jj]);
          run = 1; prev = line[0];
          for (jj = 1; jj <= size; jj++) {
            if (jj < size && line[jj] === prev) { run++; continue; }
            if (run >= 5) p += run - 2;
            if (jj < size) { prev = line[jj]; run = 1; }
          }
          var s = line.map(function (c) { return c ? '1' : '0'; }).join('');
          var padded = '0000' + s + '0000';
          var re = /(?=(00001011101|10111010000))/g, mm;
          while ((mm = re.exec(padded)) !== null) { p += 40; re.lastIndex++; }
        }
      }
      for (ii = 0; ii < size - 1; ii++) for (jj = 0; jj < size - 1; jj++) {
        var c = mods[ii][jj];
        if (c === mods[ii][jj + 1] && c === mods[ii + 1][jj] && c === mods[ii + 1][jj + 1]) p += 3;
      }
      for (ii = 0; ii < size; ii++) for (jj = 0; jj < size; jj++) if (mods[ii][jj]) dark++;
      var total = size * size;
      p += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
      return p;
    }

    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m); drawFormat(m);
      var pen = penalty();
      if (pen < bestP) { bestP = pen; best = m; }
      applyMask(m);
    }
    applyMask(best); drawFormat(best);
    return { version: ver, size: size, mask: best, modules: mods };
  }

  // Build an SVG path string ("M x y h1v1h-1z ..."), 4-module quiet zone.
  function toSvgPath(qr, border) {
    var b = border === undefined ? 4 : border, d = '';
    for (var y = 0; y < qr.size; y++) for (var x = 0; x < qr.size; x++) {
      if (qr.modules[y][x]) d += 'M' + (x + b) + ' ' + (y + b) + 'h1v1h-1z';
    }
    return { path: d, viewBox: qr.size + b * 2 };
  }

  return { encode: encode, toSvgPath: toSvgPath };
});
