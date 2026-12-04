/**
 * SIMULATOR layanan Google Apps Script — hanya untuk Mode Demo (peramban) dan pengujian otomatis (Node).
 * Aplikasi produksi TIDAK memakai berkas ini.
 * Meniru perilaku yang relevan: format sel teks/angka, batas CacheService, lock, Drive, dan Google Docs sederhana.
 */
(function (root, buat) {
  if (typeof module !== 'undefined' && module.exports) module.exports = buat;
  else root.NuaSim = buat;
})(typeof self !== 'undefined' ? self : this, function (opsi) {
  'use strict';
  opsi = opsi || {};
  var NuaEkspor = opsi.ekspor || (typeof self !== 'undefined' && self.NuaEkspor);

  function kosong() { return { props: {}, sheets: {}, files: {}, folders: {}, triggers: [], seq: 0 }; }
  var S = opsi.awal || kosong();
  var cache = {}, kunciDipegang = false, statistik = { baca: 0, tulis: 0 }, gagal = {};
  function idBaru() { S.seq++; return 'sim' + ('00000000' + S.seq.toString(36)).slice(-8); }
  function salin(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function ujiGagal(nama) { if (gagal[nama] > 0) { gagal[nama]--; throw new Error('Galat buatan pada ' + nama); } }

  /* ---------- byte, base64, SHA-256 ---------- */
  function utf8(s) { var a = []; s = unescape(encodeURIComponent(String(s))); for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i)); return a; }
  function dariUtf8(a) { var s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i] & 255); return decodeURIComponent(escape(s)); }
  function tanda(a) { return a.map(function (x) { x &= 255; return x > 127 ? x - 256 : x; }); }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(a) { var o = ''; for (var i = 0; i < a.length; i += 3) { var n = ((a[i] & 255) << 16) | ((a[i + 1] & 255) << 8) | (a[i + 2] & 255); o += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < a.length ? B64[n >> 6 & 63] : '=') + (i + 2 < a.length ? B64[n & 63] : '='); } return o; }
  function dariB64(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, ''); if (/[^A-Za-z0-9+/=]/.test(s)) throw new Error('base64 tidak sah'); s = s.replace(/=+$/, ''); var a = [], n = 0, bit = 0; for (var i = 0; i < s.length; i++) { n = (n << 6) | B64.indexOf(s[i]); bit += 6; if (bit >= 8) { bit -= 8; a.push((n >> bit) & 255); } } return a; }
  var K = []; (function () { var n = 2, c = 0; while (c < 64) { var p = true; for (var d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { K.push(Math.floor((Math.pow(n, 1 / 3) % 1) * 4294967296) >>> 0); c++; } n++; } })();
  function sha256(data) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var m = data.map(function (x) { return x & 255; }), bit = m.length * 8; m.push(128); while (m.length % 64 !== 56) m.push(0);
    var hi = Math.floor(bit / 4294967296), lo = bit >>> 0;
    [hi, lo].forEach(function (v) { m.push(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255); });
    var w = new Array(64);
    function r(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var o = 0; o < m.length; o += 64) {
      for (var i = 0; i < 64; i++) { if (i < 16) w[i] = ((m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3]) | 0; else { var s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; } }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (var j = 0; j < 64; j++) { var t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[j] + w[j]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
      H = [(H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0, (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0];
    }
    var out = []; H.forEach(function (v) { out.push(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255); }); return out;
  }
  function hmac(pesan, kunci) {
    var k = kunci.map(function (x) { return x & 255; }); if (k.length > 64) k = sha256(k); while (k.length < 64) k.push(0);
    return sha256(k.map(function (x) { return x ^ 0x5c; }).concat(sha256(k.map(function (x) { return x ^ 0x36; }).concat(pesan.map(function (x) { return x & 255; })))));
  }

  function Blob(bytes, jenis, nama) { this._b = bytes.map(function (x) { return x & 255; }); this._t = jenis || 'application/octet-stream'; this._n = nama || 'blob'; }
  Blob.prototype.getBytes = function () { return tanda(this._b.slice()); };
  Blob.prototype.getDataAsString = function () { return dariUtf8(this._b); };
  Blob.prototype.getContentType = function () { return this._t; };
  Blob.prototype.getName = function () { return this._n; };
  Blob.prototype.setName = function (n) { this._n = n; return this; };

  var ZONA_MENIT = 480;   // Asia/Makassar
  var Utilities = {
    DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' },
    getUuid: function () { var h = ''; for (var i = 0; i < 32; i++) h += Math.floor(Math.random() * 16).toString(16); return h.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5'); },
    formatDate: function (d, tz, f) {
      var x = new Date(d.getTime() + ZONA_MENIT * 60000);
      function p(n) { return (n < 10 ? '0' : '') + n; }
      return f.replace(/yyyy|MM|dd|HH|mm|ss/g, function (t) { return t === 'yyyy' ? x.getUTCFullYear() : p(t === 'MM' ? x.getUTCMonth() + 1 : t === 'dd' ? x.getUTCDate() : t === 'HH' ? x.getUTCHours() : t === 'mm' ? x.getUTCMinutes() : x.getUTCSeconds()); });
    },
    newBlob: function (data, jenis, nama) { return new Blob(typeof data === 'string' ? utf8(data) : Array.prototype.slice.call(data).map(function (x) { if (x < -128 || x > 127) throw new Error('newBlob: byte harus bertanda (-128..127), diterima ' + x); return x; }), jenis, nama); },
    base64Encode: function (d) { return b64(typeof d === 'string' ? utf8(d) : d); },
    base64EncodeWebSafe: function (d) { return b64(typeof d === 'string' ? utf8(d) : d).replace(/\+/g, '-').replace(/\//g, '_'); },
    base64Decode: function (s) { return tanda(dariB64(s)); },
    base64DecodeWebSafe: function (s) { return tanda(dariB64(s)); },
    computeDigest: function (alg, d) { return tanda(sha256(typeof d === 'string' ? utf8(d) : d)); },
    computeHmacSha256Signature: function (v, k) { return tanda(hmac(typeof v === 'string' ? utf8(v) : v, typeof k === 'string' ? utf8(k) : k)); }
  };

  /* ---------- Properties, Cache, Lock ---------- */
  var propApi = {
    getProperties: function () { return salin(S.props); },
    getProperty: function (k) { return k in S.props ? S.props[k] : null; },
    setProperty: function (k, v) { if (String(v).length > 9000) throw new Error('Properti terlalu besar'); S.props[k] = String(v); return propApi; },
    setProperties: function (o) { Object.keys(o).forEach(function (k) { propApi.setProperty(k, o[k]); }); return propApi; },
    deleteProperty: function (k) { delete S.props[k]; return propApi; }
  };
  var PropertiesService = { getScriptProperties: function () { return propApi; } };
  var cacheApi = {
    get: function (k) { var x = cache[k]; if (!x || x.s < Date.now()) return null; return x.v; },
    put: function (k, v, ttl) { if (k.length > 250) throw new Error('Kunci cache terlalu panjang'); if (utf8(v).length > 100 * 1024) throw new Error('Argument too large: value'); cache[k] = { v: String(v), s: Date.now() + (ttl || 600) * 1000 }; },
    putAll: function (o, ttl) { Object.keys(o).forEach(function (k) { cacheApi.put(k, o[k], ttl); }); },
    getAll: function (ks) { var o = {}; ks.forEach(function (k) { var v = cacheApi.get(k); if (v !== null) o[k] = v; }); return o; },
    remove: function (k) { delete cache[k]; }
  };
  var CacheService = { getScriptCache: function () { return cacheApi; } };
  var LockService = { getScriptLock: function () { var punya = false; return { tryLock: function () { if (kunciDipegang) return false; kunciDipegang = punya = true; return true; }, releaseLock: function () { if (punya) { kunciDipegang = false; punya = false; } } }; } };

  /* ---------- Spreadsheet ---------- */
  function dataSS(id) { var s = S.sheets[id]; if (!s) throw new Error('Spreadsheet tidak ditemukan'); return s; }
  function Sheet(t) { this.t = t; }
  Sheet.prototype.getName = function () { return this.t.nama; };
  Sheet.prototype.getLastRow = function () { var d = this.t.data; for (var r = d.length - 1; r >= 0; r--) if (d[r] && d[r].some(function (v) { return v !== '' && v !== null && v !== undefined; })) return r + 1; return 0; };
  Sheet.prototype.getLastColumn = function () { var m = 0; this.t.data.forEach(function (r) { if (r) for (var c = r.length - 1; c >= m; c--) if (r[c] !== '' && r[c] !== null && r[c] !== undefined) { m = c + 1; break; } }); return m; };
  Sheet.prototype.getMaxRows = function () { return this.t.maxBaris; };
  Sheet.prototype.getMaxColumns = function () { return this.t.maxKolom; };
  Sheet.prototype.insertRowsAfter = function (a, n) { this.t.maxBaris += n; };
  Sheet.prototype.insertColumnsAfter = function (a, n) { this.t.maxKolom += n; };
  Sheet.prototype.setFrozenRows = function () { };
  Sheet.prototype.getDataRange = function () { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); };
  Sheet.prototype.getRange = function (r, c, nr, nc) {
    var t = this.t; nr = nr === undefined ? 1 : nr; nc = nc === undefined ? 1 : nc;
    if (r < 1 || c < 1 || nr < 1 || nc < 1) throw new Error('Rentang tidak sah ' + [r, c, nr, nc]);
    if (r + nr - 1 > t.maxBaris || c + nc - 1 > t.maxKolom) throw new Error('Rentang di luar ukuran sheet ' + t.nama);
    var rg = {
      getValues: function () { statistik.baca++; var o = []; for (var i = 0; i < nr; i++) { var b = t.data[r - 1 + i] || [], x = []; for (var j = 0; j < nc; j++) { var v = b[c - 1 + j]; x.push(v === undefined || v === null ? '' : (v && v.__d !== undefined ? new Date(v.__d) : v)); } o.push(x); } return o; },
      setValues: function (v) {
        ujiGagal('setValues:' + t.nama); statistik.tulis++;
        if (v.length !== nr || v.some(function (x) { return x.length !== nc; })) throw new Error('Ukuran data tidak cocok dengan rentang di ' + t.nama);
        for (var i = 0; i < nr; i++) { var b = t.data[r - 1 + i] || (t.data[r - 1 + i] = []); for (var j = 0; j < nc; j++) b[c - 1 + j] = sel(v[i][j], t.format[c - 1 + j], r + i); }
        for (var k = 0; k < t.data.length; k++) if (!t.data[k]) t.data[k] = [];
        return rg;
      },
      setNumberFormat: function (f) { if (r >= 2) for (var j = 0; j < nc; j++) t.format[c - 1 + j] = f; return rg; },
      setFontWeight: function () { return rg; }, setBackground: function () { return rg; }, setFontColor: function () { return rg; }
    };
    return rg;
  };
  function sel(v, format, baris) {
    if (typeof v === 'string') {
      if (v.length > 50000) throw new Error('Isi sel melebihi 50000 karakter');
      if (v.charAt(0) === "'") return v.slice(1);
      if (v.charAt(0) === '=') throw new Error('RUMUS tidak sengaja tertulis ke sel: ' + v.slice(0, 40));
      if (format !== '@' && baris > 1) {
        if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
        if (/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(v)) return { __d: Date.parse(v.replace(' ', 'T') + (v.length === 10 ? 'T00:00' : '') + '+08:00') };
      }
    }
    return v;
  }
  function Spreadsheet(id) { this.id = id; }
  Spreadsheet.prototype.getId = function () { return this.id; };
  Spreadsheet.prototype.getUrl = function () { return 'https://docs.google.com/spreadsheets/d/' + this.id; };
  Spreadsheet.prototype.setSpreadsheetTimeZone = function () { };
  Spreadsheet.prototype.getSheets = function () { return dataSS(this.id).tab.map(function (t) { return new Sheet(t); }); };
  Spreadsheet.prototype.getSheetByName = function (n) { var t = dataSS(this.id).tab.filter(function (x) { return x.nama === n; })[0]; return t ? new Sheet(t) : null; };
  Spreadsheet.prototype.insertSheet = function (n) { if (this.getSheetByName(n)) throw new Error('Sheet sudah ada'); var t = { nama: n, data: [], format: {}, maxBaris: 1000, maxKolom: 26 }; dataSS(this.id).tab.push(t); return new Sheet(t); };
  Spreadsheet.prototype.deleteSheet = function (s) { var d = dataSS(this.id); d.tab = d.tab.filter(function (t) { return t !== s.t; }); };
  var SpreadsheetApp = {
    create: function (n) { var id = idBaru(); S.sheets[id] = { nama: n, tab: [{ nama: 'Sheet1', data: [], format: {}, maxBaris: 1000, maxKolom: 26 }] }; S.files[id] = { id: id, nama: n, jenis: 'application/vnd.google-apps.spreadsheet', induk: '', sampah: false }; return new Spreadsheet(id); },
    openById: function (id) { dataSS(id); return new Spreadsheet(id); },
    flush: function () { }
  };

  /* ---------- Drive ---------- */
  function File(id) { this.id = id; }
  function d_(id) { var f = S.files[id]; if (!f) throw new Error('Berkas tidak ditemukan: ' + id); return f; }
  function buatFile(o) { var id = idBaru(); o.id = id; o.sampah = false; S.files[id] = o; return new File(id); }
  File.prototype.getId = function () { return this.id; };
  File.prototype.getName = function () { return d_(this.id).nama; };
  File.prototype.getUrl = function () { return 'https://drive.google.com/file/d/' + this.id; };
  File.prototype.setName = function (n) { d_(this.id).nama = n; return this; };
  File.prototype.isTrashed = function () { return d_(this.id).sampah; };
  File.prototype.setTrashed = function (v) { d_(this.id).sampah = v; return this; };
  File.prototype.moveTo = function (f) { d_(this.id).induk = f.id; return this; };
  File.prototype.setSharing = function (a, p) { d_(this.id).berbagi = a + ':' + p; return this; };
  File.prototype.makeCopy = function (n, folder) { ujiGagal('makeCopy'); var f = salin(d_(this.id)); f.nama = n; f.induk = folder ? folder.id : f.induk; delete f.berbagi; var baru = buatFile(f); if (S.sheets[this.id]) { S.sheets[baru.id] = salin(S.sheets[this.id]); S.sheets[baru.id].nama = n; } return baru; };
  File.prototype.getBlob = function () { var f = d_(this.id); if (f.pdf) return new Blob(Array.prototype.slice.call(renderPdf(f.pdf)), 'application/pdf', f.nama); if (f.doc) return new Blob([], 'application/vnd.google-apps.document', f.nama); return new Blob(dariB64(f.b64 || ''), f.jenis, f.nama); };
  File.prototype.getAs = function (mime) { ujiGagal('getAs'); var f = d_(this.id); if (!f.doc || mime !== 'application/pdf') throw new Error('Konversi tidak didukung'); var b = new Blob([], mime, f.nama + '.pdf'); b._pdf = salin(f.doc); return b; };
  function Folder(id) { this.id = id; }
  function dF(id) { var f = S.folders[id]; if (!f) throw new Error('Folder tidak ditemukan: ' + id); return f; }
  function buatFolder(n, induk) { var id = idBaru(); S.folders[id] = { id: id, nama: n, induk: induk, sampah: false }; return new Folder(id); }
  Folder.prototype.getId = function () { return this.id; };
  Folder.prototype.getName = function () { return dF(this.id).nama; };
  Folder.prototype.isTrashed = function () { return dF(this.id).sampah; };
  Folder.prototype.createFolder = function (n) { return buatFolder(n, this.id); };
  Folder.prototype.createFile = function (blob) { ujiGagal('createFile'); if (blob._pdf) return buatFile({ nama: blob._n, jenis: 'application/pdf', induk: this.id, pdf: blob._pdf }); return buatFile({ nama: blob._n, jenis: blob._t, induk: this.id, b64: b64(blob._b) }); };
  Folder.prototype.getFoldersByName = function (n) { var id = this.id, l = Object.keys(S.folders).filter(function (k) { var f = S.folders[k]; return f.induk === id && f.nama === n && !f.sampah; }), i = 0; return { hasNext: function () { return i < l.length; }, next: function () { return new Folder(l[i++]); } }; };
  var DriveApp = {
    Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' },
    createFolder: function (n) { return buatFolder(n, ''); },
    getFolderById: function (id) { dF(id); return new Folder(id); },
    getFileById: function (id) { d_(id); return new File(id); }
  };

  /* ---------- Google Docs (model sederhana) ---------- */
  var ET = { BODY_SECTION: 'BODY_SECTION', HEADER_SECTION: 'HEADER_SECTION', FOOTER_SECTION: 'FOOTER_SECTION', PARAGRAPH: 'PARAGRAPH', TABLE: 'TABLE', TABLE_CELL: 'TABLE_CELL', HORIZONTAL_RULE: 'HORIZONTAL_RULE', TEXT: 'TEXT' };
  var HA = { LEFT: 'l', CENTER: 'c', RIGHT: 'r' };
  function paragraf(t) { return { j: ET.PARAGRAPH, teks: String(t), gaya: {}, gambar: [] }; }
  function atribut(daftar) {
    var api = {};
    [['setFontSize', 'ukuran'], ['setBold', 'tebal'], ['setItalic', 'miring'], ['setForegroundColor', 'warna'], ['setFontFamily', 'huruf']].forEach(function (x) { api[x[0]] = function (v) { daftar().forEach(function (p) { p.gaya[x[1]] = v; }); return api; }; });
    return api;
  }
  function TeksEl(p, induk) {
    var a = atribut(function () { return [p]; });
    a.asText = function () { return a; };
    a.getText = function () { return p.teks; };
    a.getType = function () { return ET.TEXT; };
    a.getParent = function () { return ParEl(p, induk); };
    a.deleteText = function (s, e) { if (s < 0 || e >= p.teks.length || e < s) throw new Error('deleteText di luar rentang'); p.teks = p.teks.slice(0, s) + p.teks.slice(e + 1); return a; };
    a.insertText = function (o, s) { if (!s) throw new Error('insertText: teks kosong'); if (o < 0 || o > p.teks.length) throw new Error('insertText di luar rentang'); p.teks = p.teks.slice(0, o) + s + p.teks.slice(o); return a; };
    return a;
  }
  function ParEl(p, induk) {
    var o = {
      _n: p,
      getType: function () { return ET.PARAGRAPH; }, asParagraph: function () { return o; }, getParent: function () { return Wadah(induk.n, induk.jenis); },
      getText: function () { return p.teks; }, setText: function (t) { p.teks = String(t); },   // asli: void
      editAsText: function () { return TeksEl(p, induk); },
      getNumChildren: function () { return (p.teks ? 1 : 0) + p.gambar.length; },
      setSpacingBefore: function (v) { p.gaya.atas = v; return o; }, setSpacingAfter: function (v) { p.gaya.bawah = v; return o; },
      setAlignment: function (v) { p.gaya.rata = v; return o; }, setHeading: function () { return o; },
      appendInlineImage: function (blob) {
        var png = bacaPng(blob._b), g = { b64: b64(blob._b), jenis: blob._t, w: png ? png.w : 200, h: png ? png.h : 80 };
        p.gambar.push(g);
        var img = { getWidth: function () { return g.w; }, getHeight: function () { return g.h; }, setWidth: function (v) { g.lebar = v; g.w = v; return img; }, setHeight: function (v) { g.h = v; return img; } };
        return img;
      },
      removeFromParent: function () { var a = induk.n.anak, i = a.indexOf(p); if (i < 0) throw new Error('Elemen sudah dilepas'); if (i === a.length - 1) throw new Error("Can't remove the last paragraph in a document section."); a.splice(i, 1); return o; }
    };
    return o;
  }
  function SelEl(s) {
    var w = Wadah(s, ET.TABLE_CELL);
    var o = {
      setBackgroundColor: function (v) { s.latar = v; return o; }, setPaddingTop: function () { return o; }, setPaddingBottom: function () { return o; }, setPaddingLeft: function () { return o; }, setPaddingRight: function () { return o; },
      editAsText: function () { return atribut(function () { return s.anak; }); },
      getNumChildren: function () { return s.anak.length; }, getChild: function (i) { return w.getChild(i); }, getText: function () { return s.anak.map(function (p) { return p.teks; }).join('\n'); }
    };
    return o;
  }
  function TabelEl(t) {
    var o = {
      _n: t, getType: function () { return ET.TABLE; },
      setBorderColor: function (v) { t.warnaGaris = v; return o; }, setBorderWidth: function (v) { t.garis = v; return o; }, setColumnWidth: function (c, w) { t.lebar[c] = w; return o; },
      getRow: function (i) { if (!t.baris[i]) throw new Error('Baris tabel tidak ada'); return { getCell: function (c) { if (!t.baris[i][c]) throw new Error('Sel tabel tidak ada'); return SelEl(t.baris[i][c]); } }; }
    };
    return o;
  }
  function Wadah(n, jenis) {
    var o = {
      _n: n, getType: function () { return jenis; },
      getNumChildren: function () { return n.anak.length; },
      getChild: function (i) { var c = n.anak[i]; return c.j === ET.TABLE ? TabelEl(c) : ParEl(c, { n: n, jenis: jenis }); },
      getChildIndex: function (el) { var i = n.anak.indexOf(el._n); if (i < 0) throw new Error('Elemen bukan anak wadah ini'); return i; },
      getParagraphs: function () { return n.anak.filter(function (c) { return c.j === ET.PARAGRAPH; }).map(function (p) { return ParEl(p, { n: n, jenis: jenis }); }); },
      insertParagraph: function (i, t) { if (i < 0 || i > n.anak.length) throw new Error('Indeks sisip di luar rentang'); var p = paragraf(t); n.anak.splice(i, 0, p); return ParEl(p, { n: n, jenis: jenis }); },
      appendParagraph: function (t) { return o.insertParagraph(n.anak.length, t); },
      appendHorizontalRule: function () { n.anak.push({ j: ET.HORIZONTAL_RULE }); },
      insertTable: function (i, sel) {
        if (i < 0 || i > n.anak.length) throw new Error('Indeks sisip di luar rentang');
        if (!sel.length || sel.some(function (r) { return !r.length || r.some(function (c) { return typeof c !== 'string'; }); })) throw new Error('Isi tabel harus teks');
        var t = { j: ET.TABLE, lebar: {}, baris: sel.map(function (r) { return r.map(function (c) { return { anak: [paragraf(c)] }; }); }) };
        n.anak.splice(i, 0, t);
        if (i === n.anak.length - 1) n.anak.push(paragraf(''));   // Docs selalu menutup bagian dengan paragraf
        return TabelEl(t);
      },
      findText: function (pola) {
        var re = new RegExp(pola), hasil = null;
        (function cari(w, jw) {
          for (var i = 0; i < w.anak.length && !hasil; i++) {
            var c = w.anak[i];
            if (c.j === ET.PARAGRAPH) { var m = re.exec(c.teks); if (m) hasil = (function (c, m) { return { getElement: function () { return TeksEl(c, { n: w, jenis: jw }); }, getStartOffset: function () { return m.index; }, getEndOffsetInclusive: function () { return m.index + m[0].length - 1; } }; })(c, m); }
            else if (c.j === ET.TABLE) c.baris.forEach(function (r) { r.forEach(function (s) { if (!hasil) cari(s, ET.TABLE_CELL); }); });
          }
        })(n, jenis);
        return hasil;
      },
      getText: function () { return n.anak.map(function (c) { return c.j === ET.PARAGRAPH ? c.teks : c.j === ET.TABLE ? c.baris.map(function (r) { return r.map(function (s) { return s.anak.map(function (p) { return p.teks; }).join('\n'); }).join(' | '); }).join('\n') : '---'; }).join('\n'); }
    };
    if (jenis === ET.BODY_SECTION) ['setPageWidth', 'setPageHeight', 'setMarginTop', 'setMarginBottom', 'setMarginLeft', 'setMarginRight'].forEach(function (k) { o[k] = function () { return o; }; });
    return o;
  }
  function Dokumen(id) {
    function dd() { return d_(id).doc; }
    return {
      getId: function () { return id; },
      getBody: function () { return Wadah(dd().badan, ET.BODY_SECTION); },
      getHeader: function () { return dd().kepala ? Wadah(dd().kepala, ET.HEADER_SECTION) : null; },
      getFooter: function () { return dd().kaki ? Wadah(dd().kaki, ET.FOOTER_SECTION) : null; },
      addFooter: function () { dd().kaki = { anak: [] }; return Wadah(dd().kaki, ET.FOOTER_SECTION); },
      saveAndClose: function () { }
    };
  }
  var DocumentApp = {
    ElementType: ET, HorizontalAlignment: HA, ParagraphHeading: {},
    create: function (n) { var f = buatFile({ nama: n, jenis: 'application/vnd.google-apps.document', induk: '', doc: { badan: { anak: [paragraf('')] }, kepala: null, kaki: null } }); return Dokumen(f.id); },
    openById: function (id) { if (!d_(id).doc) throw new Error('Bukan dokumen'); return Dokumen(id); }
  };

  /* ---------- PNG "stored" (buatan Qr.gs) & render PDF demo ---------- */
  function bacaPng(b) {
    if (!(b[0] === 137 && b[1] === 80)) return null;
    function u32(o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
    var o = 8, w = 0, h = 0, jenis = -1, z = [];
    while (o + 8 <= b.length) { var n = u32(o), t = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]); if (t === 'IHDR') { w = u32(o + 8); h = u32(o + 12); jenis = b[o + 17]; } else if (t === 'IDAT') for (var i = 0; i < n; i++) z.push(b[o + 8 + i]); o += 12 + n; }
    var hasil = { w: w, h: h, data: null };
    if (jenis !== 0 || z[0] !== 0x78) return hasil;
    var p = 2, mentah = [];
    while (p < z.length - 4) { var h0 = z[p]; if ((h0 & 6) !== 0) return hasil; var L = z[p + 1] | (z[p + 2] << 8); p += 5; for (var j = 0; j < L; j++) mentah.push(z[p + j]); p += L; if (h0 & 1) break; }
    if (mentah.length !== h * (w + 1)) return hasil;
    var data = []; for (var y = 0; y < h; y++) for (var x = 1; x <= w; x++) data.push(mentah[y * (w + 1) + x]);
    hasil.data = data; return hasil;
  }
  function renderPdf(doc) {
    if (!NuaEkspor) throw new Error('Modul ekspor belum dimuat');
    var kaki = doc.kaki ? doc.kaki.anak.map(function (p) { return p.teks || ''; }).join(' ').trim() : '';
    var pdf = new NuaEkspor.Pdf({ margin: 42, kaki: kaki });
    function warna(v) { return v || '#0F2A3D'; }
    doc.badan.anak.forEach(function (c, idx) {
      var lanjut = doc.badan.anak[idx + 1];
      if (c.j === ET.PARAGRAPH && c.teks && lanjut && lanjut.j === ET.TABLE) pdf.perlu(64);   // judul tidak yatim di dasar halaman
      if (c.j === ET.HORIZONTAL_RULE) { pdf.garis(); return; }
      if (c.j === ET.PARAGRAPH) {
        if (c.teks || !c.gambar.length) {
          if (c.teks) pdf.teks(c.teks, { ukuran: c.gaya.ukuran || 10, tebal: c.gaya.tebal, warna: warna(c.gaya.warna), rata: c.gaya.rata, atas: c.gaya.atas, bawah: c.gaya.bawah });
          else pdf.y += Math.min(10, (c.gaya.atas || 0) / 2 + (c.gaya.bawah || 0) / 2);
        }
        c.gambar.forEach(function (g) { var png = bacaPng(dariB64(g.b64)); if (png && png.data) pdf.gambarAbu(png.w, png.h, png.data, g.lebar || 100, c.gaya.rata); });
        return;
      }
      var kolom = c.baris[0].length, lebar = []; for (var i = 0; i < kolom; i++) lebar.push(c.lebar[i] || 511 / kolom);
      var rata = ''; for (var k = 0; k < kolom; k++) rata += (c.baris[c.baris.length - 1][k] || c.baris[0][k]).anak[0].gaya.rata || 'l';
      pdf.tabel({
        lebar: lebar, rata: rata, kepala: c.baris[0][0].latar === '#0F2A3D', bingkai: c.garis !== 0,
        baris: c.baris.map(function (r) { return r.map(function (s) { return s.anak.map(function (p) { return p.teks; }).join('\n'); }); }),
        gaya: function (i, j) { var s = c.baris[i][j], g = s.anak[0].gaya; return { isi: s.latar && s.latar !== '#FFFFFF' ? s.latar : null, warna: warna(g.warna), tebal: g.tebal, ukuran: g.ukuran }; }
      });
    });
    return pdf.bytes();
  }

  var ScriptApp = {
    getProjectTriggers: function () { return S.triggers.map(function (t) { return { getHandlerFunction: function () { return t; }, _n: t }; }); },
    deleteTrigger: function (t) { var i = S.triggers.indexOf(t._n); if (i >= 0) S.triggers.splice(i, 1); },
    newTrigger: function (n) { var o = { timeBased: function () { return o; }, everyMinutes: function () { return o; }, create: function () { S.triggers.push(n); } }; return o; }
  };

  var log = [];
  return {
    layanan: {
      Utilities: Utilities, PropertiesService: PropertiesService, CacheService: CacheService, LockService: LockService,
      SpreadsheetApp: SpreadsheetApp, DriveApp: DriveApp, DocumentApp: DocumentApp, ScriptApp: ScriptApp,
      Session: { getScriptTimeZone: function () { return 'Asia/Makassar'; } },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: function (s) { var o = { setMimeType: function () { return o; }, getContent: function () { return s; } }; return o; } },
      MimeType: { PDF: 'application/pdf' },
      Logger: { log: function (s) { log.push(String(s)); if (opsi.cetakLog) console.log(s); } }
    },
    state: function () { return S; },
    muatState: function (s) { S = s || kosong(); cache = {}; },
    statistik: statistik,
    log: log,
    bersihkanCache: function () { cache = {}; },
    buatGagal: function (nama, n) { gagal[nama] = n === undefined ? 1 : n; },
    teksDokumen: function (id) { var d = d_(id).doc || d_(id).pdf; return [d.kepala, d.badan, d.kaki].filter(Boolean).map(function (s) { return Wadah(s, ET.BODY_SECTION).getText(); }).join('\n'); },
    cekKunci: function () { return kunciDipegang; }
  };
});
