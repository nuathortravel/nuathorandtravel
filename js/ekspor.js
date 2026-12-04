/**
 * Ekspor tanpa pustaka luar: XLSX (zip + XML) dan PDF (Helvetica, tabel berhalaman).
 * Dipakai untuk unduhan laporan di peramban, dan untuk PDF pada Mode Demo.
 */
(function (root, buat) {
  if (typeof module !== 'undefined' && module.exports) module.exports = buat();
  else root.NuaEkspor = buat();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- util byte ---------------- */
  function utf8(s) {
    var a = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00); }
      else if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
      if (c < 128) a.push(c);
      else if (c < 2048) a.push(192 | c >> 6, 128 | c & 63);
      else if (c < 65536) a.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
      else a.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63);
    }
    return a;
  }
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function le(a, v, n) { for (var i = 0; i < n; i++) a.push((v >>> (8 * i)) & 255); }
  function tambah(a, b) { for (var i = 0; i < b.length; i++) a.push(b[i]); }

  function zip(berkas) {
    var out = [], pusat = [];
    berkas.forEach(function (f) {
      var nama = utf8(f[0]), data = utf8(f[1]), crc = crc32(data), mulai = out.length;
      le(out, 0x04034b50, 4); le(out, 20, 2); le(out, 0x0800, 2); le(out, 0, 2); le(out, 0, 2); le(out, 0x5b21, 2); le(out, crc, 4); le(out, data.length, 4); le(out, data.length, 4); le(out, nama.length, 2); le(out, 0, 2);
      tambah(out, nama); tambah(out, data);
      le(pusat, 0x02014b50, 4); le(pusat, 20, 2); le(pusat, 20, 2); le(pusat, 0x0800, 2); le(pusat, 0, 2); le(pusat, 0, 2); le(pusat, 0x5b21, 2); le(pusat, crc, 4); le(pusat, data.length, 4); le(pusat, data.length, 4);
      le(pusat, nama.length, 2); le(pusat, 0, 2); le(pusat, 0, 2); le(pusat, 0, 2); le(pusat, 0, 2); le(pusat, 0, 4); le(pusat, mulai, 4); tambah(pusat, nama);
    });
    var awal = out.length; tambah(out, pusat);
    le(out, 0x06054b50, 4); le(out, 0, 2); le(out, 0, 2); le(out, berkas.length, 2); le(out, berkas.length, 2); le(out, pusat.length, 4); le(out, awal, 4); le(out, 0, 2);
    return new Uint8Array(out);
  }

  /* ---------------- XLSX ---------------- */
  function xml(s) { return String(s).replace(/[^\u0009\u000A\u000D -퟿\uD800-\uDFFF-�]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function kol(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; }
  function serialTanggal(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s)); return m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000 : null; }
  /** sheets = [{nama, kolom:[{judul,lebar,tipe:'s'|'n'|'tgl'}], baris:[[..]], total:[..]|null}] */
  function xlsx(sheets) {
    var berkas = [], namaDipakai = {};
    var daftar = sheets.map(function (s, i) {
      var n = String(s.nama || 'Sheet' + (i + 1)).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31) || 'Sheet' + (i + 1);
      while (namaDipakai[n.toLowerCase()]) n = n.slice(0, 28) + ' ' + (i + 1);
      namaDipakai[n.toLowerCase()] = 1; return { nama: n, s: s };
    });
    daftar.forEach(function (d, si) {
      var s = d.s, rows = [];
      function sel(r, c, v, tipe, tebal, kepala) {
        var ref = kol(c) + r;
        if (kepala) return '<c r="' + ref + '" s="1" t="inlineStr"><is><t xml:space="preserve">' + xml(v) + '</t></is></c>';
        if (v === null || v === undefined || v === '') return tebal ? '<c r="' + ref + '" s="4"/>' : '';
        if (tipe === 'tgl') { var t = serialTanggal(v); if (t !== null) return '<c r="' + ref + '" s="5"><v>' + t + '</v></c>'; }
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '" s="' + (tebal ? 3 : 2) + '"><v>' + v + '</v></c>';
        return '<c r="' + ref + '" s="' + (tebal ? 4 : 0) + '" t="inlineStr"><is><t xml:space="preserve">' + xml(v) + '</t></is></c>';
      }
      rows.push('<row r="1">' + s.kolom.map(function (k, c) { return sel(1, c, k.judul, 's', false, true); }).join('') + '</row>');
      s.baris.forEach(function (b, i) { var r = i + 2; rows.push('<row r="' + r + '">' + s.kolom.map(function (k, c) { return sel(r, c, b[c], k.tipe); }).join('') + '</row>'); });
      if (s.total) { var rt = s.baris.length + 2; rows.push('<row r="' + rt + '">' + s.kolom.map(function (k, c) { return sel(rt, c, s.total[c], k.tipe, true); }).join('') + '</row>'); }
      var cols = '<cols>' + s.kolom.map(function (k, c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + (k.lebar || 16) + '" customWidth="1"/>'; }).join('') + '</cols>';
      var filter = s.baris.length ? '<autoFilter ref="A1:' + kol(s.kolom.length - 1) + (s.baris.length + 1) + '"/>' : '';
      berkas.push(['xl/worksheets/sheet' + (si + 1) + '.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>' + cols + '<sheetData>' + rows.join('') + '</sheetData>' + filter + '</worksheet>']);
    });
    var ns = 'http://schemas.openxmlformats.org';
    berkas.push(['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="' + ns + '/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + daftar.map(function (d, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>']);
    berkas.push(['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + ns + '/package/2006/relationships"><Relationship Id="rId1" Type="' + ns + '/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
    berkas.push(['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="' + ns + '/spreadsheetml/2006/main" xmlns:r="' + ns + '/officeDocument/2006/relationships"><sheets>' + daftar.map(function (d, i) { return '<sheet name="' + xml(d.nama) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>']);
    berkas.push(['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + ns + '/package/2006/relationships">' + daftar.map(function (d, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + ns + '/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (daftar.length + 1) + '" Type="' + ns + '/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>']);
    berkas.push(['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="' + ns + '/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0;-#,##0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F2A3D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']);
    return zip(berkas);
  }

  /* ---------------- PDF ---------------- */
  var W_H = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var W_B = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  var ANSI = { '€': 128, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '…': 133, '™': 153 };
  var GANTI = { '↔': '<->', '→': '->', '←': '<-', '⌈': '[', '⌉': ']', '✓': 'v', 'Σ': 'Total', '≥': '>=', '≤': '<=', '−': '-', '\t': ' ', ' ': ' ' };
  function ansi(s) {
    var o = '';
    String(s).split('').forEach(function (ch) {
      if (GANTI[ch] !== undefined) { o += GANTI[ch]; return; }
      var c = ch.charCodeAt(0);
      if (ANSI[ch]) o += String.fromCharCode(ANSI[ch]);
      else if ((c >= 32 && c < 127) || (c >= 160 && c <= 255) || c === 10) o += ch;
      else if (c < 0xdc00 || c > 0xdfff) o += '?';
    });
    return o;
  }
  function lebarTeks(s, ukuran, tebal) {
    var t = tebal ? W_B : W_H, w = 0;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); w += c >= 32 && c < 127 ? t[c - 32] : c === 151 ? 1000 : 556; }
    return w * ukuran / 1000;
  }
  /** Pecah teks menjadi baris yang muat; kata yang terlalu panjang dipotong per huruf. */
  function bungkus(s, maks, ukuran, tebal) {
    var hasil = [];
    ansi(s).split('\n').forEach(function (par) {
      var baris = '';
      par.split(/ +/).forEach(function (kata) {
        var coba = baris ? baris + ' ' + kata : kata;
        if (lebarTeks(coba, ukuran, tebal) <= maks) { baris = coba; return; }
        if (baris) { hasil.push(baris); baris = ''; }
        while (lebarTeks(kata, ukuran, tebal) > maks && kata.length > 1) {
          var n = kata.length - 1; while (n > 1 && lebarTeks(kata.slice(0, n), ukuran, tebal) > maks) n--;
          hasil.push(kata.slice(0, n)); kata = kata.slice(n);
        }
        baris = kata;
      });
      hasil.push(baris);
    });
    return hasil;
  }
  function rgb(h) { var n = parseInt(String(h || '#0F2A3D').replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map(function (v) { return Math.round(v * 1000) / 1000; }).join(' '); }
  function esc(s) { return s.replace(/[\\()]/g, '\\$&'); }
  function latin(s) { var a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i) & 255); return a; }

  function Pdf(o) {
    o = o || {};
    this.W = o.lanskap ? 841.9 : 595.3; this.H = o.lanskap ? 595.3 : 841.9; this.m = o.margin || 40;
    this.kaki = o.kaki || ''; this.hal = []; this.gambar = []; this.halamanBaru();
  }
  Pdf.prototype.lebar = function () { return this.W - 2 * this.m; };
  Pdf.prototype.halamanBaru = function () { this.isi = []; this.hal.push(this.isi); this.y = this.m; };
  Pdf.prototype.perlu = function (t) { if (this.y + t > this.H - this.m - 14) { this.halamanBaru(); return true; } return false; };
  Pdf.prototype.tulisMentah = function (x, yAtas, teks, ukuran, tebal, warna) {
    this.isi.push('BT /' + (tebal ? 'F2' : 'F1') + ' ' + ukuran + ' Tf ' + rgb(warna) + ' rg ' + x.toFixed(2) + ' ' + (this.H - yAtas - ukuran * 0.82).toFixed(2) + ' Td (' + esc(teks) + ') Tj ET');
  };
  Pdf.prototype.kotak = function (x, y, w, h, isi, garis) {
    if (isi) this.isi.push(rgb(isi) + ' rg ' + x.toFixed(2) + ' ' + (this.H - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f');
    if (garis) this.isi.push(rgb(garis) + ' RG 0.5 w ' + x.toFixed(2) + ' ' + (this.H - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re S');
  };
  Pdf.prototype.teks = function (s, o) {
    o = o || {}; var u = o.ukuran || 10, tinggi = u * 1.38, self = this;
    this.y += o.atas || 0;
    bungkus(s, this.lebar(), u, o.tebal).forEach(function (b) {
      self.perlu(tinggi);
      var x = self.m, w = lebarTeks(b, u, o.tebal);
      if (o.rata === 'r') x = self.W - self.m - w; else if (o.rata === 'c') x = (self.W - w) / 2;
      self.tulisMentah(x, self.y, b, u, o.tebal, o.warna); self.y += tinggi;
    });
    this.y += o.bawah || 0;
  };
  Pdf.prototype.garis = function (warna) { this.perlu(8); this.isi.push(rgb(warna || '#C8A25D') + ' RG 1 w ' + this.m + ' ' + (this.H - this.y - 3).toFixed(2) + ' m ' + (this.W - this.m) + ' ' + (this.H - this.y - 3).toFixed(2) + ' l S'); this.y += 8; };
  /** t = {lebar:[%], rata:'lrc', baris:[[..]], kepala:bool (baris pertama), gaya:fn(i,c) → {isi,warna,tebal}, ukuran, bingkai} */
  Pdf.prototype.tabel = function (t) {
    var self = this, u = t.ukuran || 8.5, pad = 4, tl = u * 1.32;
    var total = t.lebar.reduce(function (a, b) { return a + b; }, 0), lebar = t.lebar.map(function (w) { return self.lebar() * w / total; });
    function ukur(i) {
      var sel = t.baris[i].map(function (v, c) { var g = t.gaya ? t.gaya(i, c) || {} : {}; return { g: g, b: bungkus(v === null || v === undefined ? '' : v, lebar[c] - 2 * pad, g.ukuran || u, g.tebal) }; });
      var n = sel.reduce(function (m, s) { return Math.max(m, s.b.length); }, 1);
      return { sel: sel, h: n * tl + 2 * pad };
    }
    function gambar(r) {
      var x = self.m;
      r.sel.forEach(function (s, c) {
        self.kotak(x, self.y, lebar[c], r.h, s.g.isi, t.bingkai === false ? null : '#DDD6C8');
        s.b.forEach(function (b, n) {
          var uk = s.g.ukuran || u, w = lebarTeks(b, uk, s.g.tebal), rata = (t.rata || '').charAt(c), px = x + pad;
          if (rata === 'r') px = x + lebar[c] - pad - w; else if (rata === 'c') px = x + (lebar[c] - w) / 2;
          self.tulisMentah(px, self.y + pad + n * tl, b, uk, s.g.tebal, s.g.warna);
        });
        x += lebar[c];
      });
      self.y += r.h;
    }
    var kepala = t.kepala ? ukur(0) : null;
    for (var i = 0; i < t.baris.length; i++) {
      var r = ukur(i), perluH = r.h + (i === 0 && kepala && t.baris.length > 1 ? ukur(1).h : 0);
      var pindah = this.perlu(perluH);
      if (pindah && kepala && i > 0) gambar(kepala);
      gambar(r);
    }
    this.y += 3;
  };
  /** Gambar skala abu 8-bit (dipakai untuk QR). */
  Pdf.prototype.gambarAbu = function (w, h, data, lebarPt, rata) {
    this.perlu(lebarPt * h / w + 4);
    var n = this.gambar.length + 1; this.gambar.push({ w: w, h: h, data: data });
    var tinggi = lebarPt * h / w, x = rata === 'r' ? this.W - this.m - lebarPt : this.m;
    this.isi.push('q ' + lebarPt.toFixed(2) + ' 0 0 ' + tinggi.toFixed(2) + ' ' + x.toFixed(2) + ' ' + (this.H - this.y - tinggi).toFixed(2) + ' cm /Im' + n + ' Do Q');
    this.y += tinggi + 4;
  };
  Pdf.prototype.bytes = function () {
    var self = this, obj = [], out = [], offset = [];
    function baru(isi) { obj.push(isi); return obj.length; }
    var katalog = baru(null), halaman = baru(null);
    var f1 = baru(latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
    var f2 = baru(latin('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
    var xo = this.gambar.map(function (g, i) {
      var kepala = latin('<< /Type /XObject /Subtype /Image /Width ' + g.w + ' /Height ' + g.h + ' /ColorSpace /DeviceGray /BitsPerComponent 8 /Length ' + g.data.length + ' >>\nstream\n');
      var b = kepala.slice(); tambah(b, g.data); tambah(b, latin('\nendstream'));
      return '/Im' + (i + 1) + ' ' + baru(b) + ' 0 R';
    });
    var anak = this.hal.map(function (isi, i) {
      var s = isi.slice(), nomor = 'Halaman ' + (i + 1) + ' dari ' + self.hal.length;
      s.push('BT /F1 7.5 Tf 0.42 0.39 0.35 rg ' + (self.W - self.m - lebarTeks(nomor, 7.5)).toFixed(2) + ' 22 Td (' + nomor + ') Tj ET');
      if (self.kaki) s.push('BT /F1 7.5 Tf 0.42 0.39 0.35 rg ' + self.m + ' 22 Td (' + esc(ansi(self.kaki).slice(0, 110)) + ') Tj ET');
      var teks = latin(s.join('\n'));
      var c = latin('<< /Length ' + teks.length + ' >>\nstream\n'); tambah(c, teks); tambah(c, latin('\nendstream'));
      var idIsi = baru(c);
      return baru(latin('<< /Type /Page /Parent ' + halaman + ' 0 R /MediaBox [0 0 ' + self.W + ' ' + self.H + '] /Contents ' + idIsi + ' 0 R /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> /XObject << ' + xo.join(' ') + ' >> >> >>'));
    });
    obj[katalog - 1] = latin('<< /Type /Catalog /Pages ' + halaman + ' 0 R >>');
    obj[halaman - 1] = latin('<< /Type /Pages /Kids [' + anak.map(function (a) { return a + ' 0 R'; }).join(' ') + '] /Count ' + anak.length + ' >>');
    tambah(out, latin('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
    obj.forEach(function (b, i) { offset.push(out.length); tambah(out, latin((i + 1) + ' 0 obj\n')); tambah(out, b); tambah(out, latin('\nendobj\n')); });
    var xref = out.length;
    var t = 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + offset.map(function (o) { return ('000000000' + o).slice(-10) + ' 00000 n \n'; }).join('');
    tambah(out, latin(t + 'trailer\n<< /Size ' + (obj.length + 1) + ' /Root ' + katalog + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF'));
    return new Uint8Array(out);
  };

  return { xlsx: xlsx, zip: zip, Pdf: Pdf, bungkus: bungkus, lebarTeks: lebarTeks };
});
