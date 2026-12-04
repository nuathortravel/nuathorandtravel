/* NUA — utilitas inti: escaping, ikon, format. */
(function () {
  'use strict';
  var N = window.N = window.N || {};
  var L = window.NuaLogika;

  var PETA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  N.esc = function (v) { return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) { return PETA[c]; }); };
  var E = N.esc;

  /* Ikon garis buatan sendiri (24×24). */
  var IKON = {
    kompas: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    rumah: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
    koper: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V5h6v3M9 8v12M15 8v12"/>',
    mobil: '<path d="M4 16v-4l2-5h12l2 5v4z"/><path d="M4 12h16"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>',
    pesawat: '<path d="M10.5 13.5L3 11l1-2 8 .5 4.5-5c1-1 3-1.5 3.5-1s0 2.500-1 3.500l-5 4.500.5 8-2 1-2.500-7.500-3 3v2.500l-1.500 1-1-3.500-3-1 1-1.500H6z"/>',
    foto: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    obrolan: '<path d="M20 11.5a8 8 0 0 1-11.600 7.100L4 20l1.400-4.200A8 8 0 1 1 20 11.500z"/><path d="M8.500 10h7M8.500 13.500h4.500"/>',
    cari: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    tutup: '<path d="M6 6l12 12M18 6L6 18"/>',
    kanan: '<path d="M9 5l7 7-7 7"/>',
    kiri: '<path d="M15 5l-7 7 7 7"/>',
    bawah: '<path d="M5 9l7 7 7-7"/>',
    atas: '<path d="M5 15l7-7 7 7"/>',
    panah: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    tambah: '<path d="M12 5v14M5 12h14"/>',
    sampah: '<path d="M5 7h14M10 11v6M14 11v6M6.500 7l1 13h9l1-13M9 7V4h6v3"/>',
    pena: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    mata: '<path d="M2.500 12s3.500-6.500 9.500-6.500 9.500 6.500 9.500 6.500-3.500 6.500-9.500 6.500S2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
    mataTutup: '<path d="M4 4l16 16M9.500 5.800A9.800 9.800 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-3 3.700M6.200 7.300A17 17 0 0 0 2.500 12S6 18.500 12 18.500a9.600 9.600 0 0 0 4-.9"/>',
    salin: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h4"/>',
    berkas: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    unduh: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>',
    bagikan: '<circle cx="6" cy="12" r="2.500"/><circle cx="17" cy="6" r="2.500"/><circle cx="17" cy="18" r="2.500"/><path d="M8.300 10.900l6.500-3.700M8.300 13.100l6.500 3.700"/>',
    centang: '<path d="M4.500 12.500l5 5 10-11"/>',
    awas: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.500M12 17.500v.1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/>',
    keluar: '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>',
    atur: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    kotak: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
    daftar: '<path d="M6 3h12v18l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500zM9 8h6M9 12h6"/>',
    grafik: '<path d="M4 4v16h16M8 16v-5M12 16V8M16 16v-3"/>',
    titik: '<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>',
    kalender: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 11h16M8 3.500v5M16 3.500v5"/>',
    orang: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M16 5a3.500 3.500 0 0 1 0 6.500M18 15c2 .8 3 2.500 3 5"/>',
    lokasi: '<path d="M12 21s7-6 7-11.500a7 7 0 0 0-14 0C5 15 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
    gembok: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    ranjang: '<path d="M3 19V6M3 15h18v4M3 11h15a3 3 0 0 1 3 3v1"/><circle cx="7.500" cy="9" r="1.500"/>',
    putar: '<path d="M8 5l11 7-11 7z"/>',
    dompet: '<path d="M5 6h12v3M4 8v11h16V9H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1"/><circle cx="16" cy="14" r="1.200"/>',
    uang: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.800"/>',
    segar: '<path d="M19 8a8 8 0 1 0 1 6M20 4v5h-5"/>',
    telepon: '<path d="M6 4h3.500l1.500 4.500-2 1.500a11 11 0 0 0 5 5l1.500-2 4.500 1.500V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
    surel: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
    kamera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.200"/>',
    bintang: '<path d="M12 4l2.400 5 5.600.7-4 3.900 1 5.400-5-2.700-5 2.700 1-5.400-4-3.900 5.600-.7z"/>',
    pasang: '<rect x="6" y="3" width="12" height="18" rx="2.500"/><path d="M12 8v6M9.500 11.500L12 14l2.500-2.500M10.500 18h3"/>',
    jam: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'
  };
  N.ikon = function (nama, kelas) {
    return '<svg class="ik' + (kelas ? ' ' + kelas : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (IKON[nama] || IKON.info) + '</svg>';
  };

  N.rp = L.rupiah;
  N.angka = L.formatAngka;
  N.tgl = function (s) { s = String(s || '').slice(0, 10); return s ? L.formatTanggal(s) : '-'; };
  N.tglPendek = function (s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? (+m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+m[2] - 1] + ' ' + m[1] : '-';
  };
  N.bulanPendek = function (s) { return ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+String(s).slice(5, 7) - 1] || s; };
  N.rpRingkas = function (n) {
    var a = Math.abs(Number(n) || 0), t = n < 0 ? '-' : '';
    function f(x) { return (Math.round(x * 10) / 10).toString().replace('.', ','); }
    if (a >= 1e9) return t + 'Rp' + f(a / 1e9) + ' M';
    if (a >= 1e6) return t + 'Rp' + f(a / 1e6) + ' jt';
    if (a >= 1e3) return t + 'Rp' + f(a / 1e3) + ' rb';
    return t + 'Rp' + a;
  };
  N.hariIni = function () { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  N.tunda = function (fn, ms) { var t; var f = function () { var a = arguments, ini = this; clearTimeout(t); t = setTimeout(function () { fn.apply(ini, a); }, ms); }; f.batal = function () { clearTimeout(t); }; return f; };
  N.stabil = function (v) {
    if (Array.isArray(v)) return '[' + v.map(N.stabil).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + N.stabil(v[k]); }).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  };
  N.salin = function (o) { return JSON.parse(JSON.stringify(o)); };
  N.acak = function (awalan) {
    var h = '';
    try { var a = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(a); for (var i = 0; i < a.length; i++) h += (a[i] % 36).toString(36); } catch (e) { h = Math.random().toString(36).slice(2, 10); }
    return (awalan ? awalan + '_' : '') + Date.now().toString(36) + h;
  };

  /* penyimpanan yang tidak pernah melempar */
  function toko(nama) {
    var memori = {};
    return {
      ambil: function (k) { try { var v = window[nama].getItem(k); return v === null ? null : JSON.parse(v); } catch (e) { return k in memori ? memori[k] : null; } },
      simpan: function (k, v) { try { window[nama].setItem(k, JSON.stringify(v)); return true; } catch (e) { memori[k] = v; return false; } },
      hapus: function (k) { delete memori[k]; try { window[nama].removeItem(k); } catch (e) { /* abaikan */ } }
    };
  }
  N.lokal = toko('localStorage');
  N.sesi = toko('sessionStorage');

  N.b64KeBlob = function (b64, mime) {
    var bin = atob(b64), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type: mime });
  };
  N.unduhBlob = function (blob, nama) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nama; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  };

  /** Tautan WhatsApp dari pengaturan usaha + templat. */
  N.waLink = function (usaha, jenis, data) {
    if (!usaha) return '';
    var d = { usaha: usaha.nama_usaha }; Object.keys(data || {}).forEach(function (k) { d[k] = data[k]; });
    var tpl = usaha['wa_tpl_' + jenis] || usaha.wa_tpl_umum || 'Halo {usaha}.';
    return L.tautanWA(usaha.nomor_wa, L.isiTemplat(tpl, d));
  };
  N.tombolWA = function (url, teks, kelas) {
    if (!url) return '<button type="button" class="btn wa ' + (kelas || '') + '" data-act="wa-kosong">' + N.ikon('obrolan') + '<span>' + E(teks) + '</span></button>';
    return '<a class="btn wa ' + (kelas || '') + '" href="' + E(url) + '" target="_blank" rel="noopener">' + N.ikon('obrolan') + '<span>' + E(teks) + '</span></a>';
  };

  var WARNA_STATUS = {
    'Draf': 'abu', 'Penawaran Terkirim': 'kuning', 'Disetujui': 'hijau', 'Berjalan': 'biru', 'Selesai': 'navy', 'Dibatalkan': 'merah',
    'Belum Bayar': 'abu', 'DP Diterima': 'kuning', 'Lunas': 'hijau', 'Refund Sebagian': 'biru', 'Refund Penuh': 'navy',
    'draf': 'abu', 'diajukan': 'kuning', 'disetujui': 'hijau', 'digantikan': 'pudar', 'aktif': 'hijau', 'proses': 'biru'
  };
  N.lencana = function (s, teks) { return '<span class="lencana ' + (WARNA_STATUS[s] || 'abu') + '">' + E(teks || s) + '</span>'; };
  N.NAMA_DOK = { internal: 'Perhitungan Internal', penawaran: 'Rencana & Penawaran', nota: 'Nota Pembayaran', pengembalian: 'Bukti Pengembalian' };
})();
