/* NUA — halaman publik (tanpa login). Hanya memakai publik.data & publik.verifikasi. */
(function () {
  'use strict';
  var N = window.N, E = N.esc, ui = N.ui, I = N.ikon;
  var MENU = [['', 'Beranda', 'rumah'], ['paket', 'Paket Tour', 'koper'], ['galeri', 'Galeri', 'foto'], ['rental', 'Rental Mobil', 'mobil'], ['bandara', 'Antar-Jemput', 'pesawat']];
  var data = null;

  function waTampil(n) { var m = /^62(\d{3})(\d{3,4})(\d+)$/.exec(String(n || '')); return m ? '+62 ' + m[1] + '-' + m[2] + '-' + m[3] : ''; }
  function wa(jenis, d) { return N.waLink(data && data.usaha, jenis, d); }
  function logo(u) {
    return u && u.logo ? '<span class="logo-gbr"><img src="' + E(u.logo) + '" alt="" width="40" height="40" referrerpolicy="no-referrer"></span>' : '<span class="logo-tanda">' + I('kompas') + '</span>';
  }

  /* ---------- kerangka ---------- */
  function kerangkaPublik(rute) {
    var app = document.getElementById('app');
    if (!app.querySelector('.publik')) {
      app.innerHTML = '<div class="publik"><a class="lewati" href="#utama" data-act="lewati">Lewati ke konten</a><header class="kepala" id="kepala"></header><main id="utama" tabindex="-1"></main><footer class="kaki" id="kaki"></footer><div id="wa-apung"></div></div>';
    }
    kepala(rute);
    return document.getElementById('utama');
  }
  function kepala(rute) {
    var u = data && data.usaha, nama = u ? u.nama_usaha : 'NUA Tour & Travel';
    var h = document.getElementById('kepala'); if (!h) return;
    var ketik = document.activeElement && document.activeElement.id === 'cari-atas';
    var html = '<div class="wadah kepala-isi">' +
      '<a class="merek" href="#/">' + logo(u) + '<span class="merek-nama">' + E(nama) + '</span></a>' +
      '<nav class="menu-atas" aria-label="Menu utama">' + MENU.map(function (m) { return '<a href="#/' + m[0] + '"' + (rute === m[0] ? ' class="aktif" aria-current="page"' : '') + '>' + E(m[1]) + '</a>'; }).join('') + '</nav>' +
      '<form class="cari-atas" role="search" data-cari>' + I('cari') + '<input id="cari-atas" type="search" placeholder="Cari destinasi…" aria-label="Cari destinasi atau layanan" maxlength="60"></form>' +
      '<a class="btn-ikon cari-hp" href="#/cari" aria-label="Cari">' + I('cari') + '</a>' +
      (u ? N.tombolWA(wa('umum'), 'Konsultasi via WhatsApp', 'wa-atas') : '') +
      '<button type="button" class="btn-ikon tombol-menu" data-act="menu-publik" aria-label="Buka menu">' + I('menu') + '</button></div>';
    if (h.dataset.isi !== html && !ketik) { h.innerHTML = html; h.dataset.isi = html; }
    else if (ketik) Array.prototype.forEach.call(h.querySelectorAll('.menu-atas a'), function (a) { var on = a.getAttribute('href') === '#/' + rute; a.classList.toggle('aktif', on); });
  }
  function kakiPublik() {
    var u = data.usaha, k = document.getElementById('kaki'); if (!k) return;
    var ig = String(u.instagram || '').replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
    var html = '<div class="wadah kaki-isi"><div><div class="merek terang">' + logo(u) + '<span class="merek-nama">' + E(u.nama_usaha) + '</span></div><p>' + E(u.tagline) + '</p></div>' +
      '<div><h2>Hubungi Kami</h2><ul>' +
      (u.alamat ? '<li>' + I('lokasi') + '<span>' + E(u.alamat) + '</span></li>' : '') +
      (u.nomor_wa ? '<li>' + I('telepon') + '<a href="' + E(wa('umum')) + '" target="_blank" rel="noopener">' + E(waTampil(u.nomor_wa) || u.nomor_wa) + '</a></li>' : '') +
      (u.email ? '<li>' + I('surel') + '<a href="mailto:' + E(u.email) + '">' + E(u.email) + '</a></li>' : '') +
      (/^[A-Za-z0-9._]{1,30}$/.test(ig) ? '<li>' + I('kamera') + '<a href="https://www.instagram.com/' + E(ig) + '/" target="_blank" rel="noopener">@' + E(ig) + '</a></li>' : '') +
      '</ul></div><div><h2>Jelajahi</h2><ul>' + MENU.slice(1).map(function (m) { return '<li><a href="#/' + m[0] + '">' + E(m[1]) + '</a></li>'; }).join('') +
      '<li><a href="#/admin">' + I('gembok') + 'Area admin</a></li></ul></div></div>' +
      '<div class="wadah kaki-bawah">© ' + new Date().getFullYear() + ' ' + E(u.nama_usaha) + (N.api.DEMO ? ' · Mode Demo: data contoh' : '') + '</div>';
    if (k.dataset.isi !== html) { k.innerHTML = html; k.dataset.isi = html; }
    var f = document.getElementById('wa-apung');
    var tombol = '<a class="wa-apung" ' + (wa('umum') ? 'href="' + E(wa('umum')) + '" target="_blank" rel="noopener"' : 'href="#" data-act="wa-kosong"') + ' aria-label="Chat WhatsApp">' + I('obrolan') + '</a>';
    if (f.dataset.isi !== tombol) { f.innerHTML = tombol; f.dataset.isi = tombol; }
    cekApung();
  }

  /* Tombol WhatsApp mengambang menepi bila sedang menimpa tombol atau isian lain. */
  var PENTING = '.btn, .btn-ikon, .pil, input, select, textarea, .tautan, .tautan-panah, .kaki a', jadwalApung = false;
  function periksaApung() {
    jadwalApung = false;
    var b = document.querySelector('#wa-apung .wa-apung'); if (!b || !document.elementsFromPoint) return;
    var w = b.offsetWidth, h = b.offsetHeight; if (!w) return;
    var gaya = window.getComputedStyle(b), x = window.innerWidth - parseFloat(gaya.right) - w, y = window.innerHeight - parseFloat(gaya.bottom) - h;
    x = Math.min(x, document.documentElement.clientWidth - parseFloat(gaya.right) - w);
    var timpa = [[.5, .5], [.12, .12], [.88, .12], [.12, .88], [.88, .88], [.5, .05], [.05, .5]].some(function (t) {
      return document.elementsFromPoint(x + w * t[0], y + h * t[1]).some(function (el) { return !b.contains(el) && el.closest(PENTING); });
    });
    b.classList.toggle('menghindar', timpa);
  }
  function cekApung() { if (!jadwalApung) { jadwalApung = true; window.requestAnimationFrame(periksaApung); } }
  window.addEventListener('scroll', cekApung, { passive: true });
  window.addEventListener('resize', cekApung, { passive: true });
  document.addEventListener('transitionend', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-muncul')) cekApung(); });
  document.addEventListener('animationend', cekApung);

  N.aksi['lewati'] = function (el, ev) { ev.preventDefault(); var m = document.getElementById('utama'); if (m) { m.focus(); m.scrollIntoView(); } };
  N.aksi['menu-publik'] = function () {
    var u = data && data.usaha, rute = N.ruteKini().seg[0] || '';
    ui.lapisan({
      judul: u ? u.nama_usaha : 'Menu', jenis: 'laci',
      html: '<nav class="menu-laci" aria-label="Menu">' + MENU.map(function (m) { return '<a href="#/' + m[0] + '"' + (rute === m[0] ? ' class="aktif" aria-current="page"' : '') + ' data-act="tutup-menu">' + I(m[2]) + '<span>' + E(m[1]) + '</span></a>'; }).join('') +
        '<a href="#/cari" data-act="tutup-menu">' + I('cari') + '<span>Cari</span></a>' +
        (N.bisaPasang() ? '<button type="button" data-act="pasang">' + I('pasang') + '<span>Pasang aplikasi</span></button>' : '') +
        '<a href="#/admin" data-act="tutup-menu">' + I('gembok') + '<span>Area admin</span></a></nav>' +
        (u ? N.tombolWA(wa('umum'), 'Konsultasi via WhatsApp', 'penuh') : '')
    });
  };
  N.aksi['tutup-menu'] = function (el) { var h = el.getAttribute('href'); if (h === location.hash || (h === '#/' && !location.hash)) ui.tutupSemua(); };
  document.addEventListener('submit', function (ev) {
    var f = ev.target.closest && ev.target.closest('[data-cari]'); if (!f) return;
    ev.preventDefault();
    var q = f.querySelector('input').value.trim(); f.querySelector('input').blur();
    N.pergi('#/cari' + (q ? '?q=' + encodeURIComponent(q) : ''));
  });

  /* ---------- potongan ---------- */
  function judulSeksi(judul, teks, tautan, label) {
    return '<div class="seksi-kepala"><div><h2 data-judul>' + E(judul) + '</h2>' + (teks ? '<p data-muncul>' + E(teks) + '</p>' : '') + '</div>' + (tautan ? '<a class="tautan-panah" href="' + tautan + '"><span>' + E(label) + '</span>' + I('panah') + '</a>' : '') + '</div>';
  }
  function kartuPaket(p, ringkas) {
    return '<article class="kartu kartu-media" data-muncul>' +
      '<a class="media" href="#/paket?id=' + encodeURIComponent(p.id) + '" data-act="detail-paket" data-id="' + E(p.id) + '" tabindex="-1" aria-hidden="true">' + ui.gambar(p.gambar, '', { fokus: p.fokus }) + '</a>' +
      '<div class="kartu-isi">' + (p.jenis ? '<span class="chip">' + E(p.jenis) + '</span>' : '') + '<h3>' + E(p.nama) + '</h3>' +
      (p.contoh_rute ? '<p class="rute">' + I('lokasi') + '<span class="klem b2">' + E(p.contoh_rute) + '</span></p>' : '') +
      (ringkas ? '' : ui.klem(p.deskripsi, 3)) +
      '<div class="baris-tombol"><button type="button" class="btn garis" data-act="detail-paket" data-id="' + E(p.id) + '" aria-label="Lihat detail ' + E(p.nama) + '">Lihat detail</button>' +
      (ringkas ? '' : N.tombolWA(wa('paket', { paket: p.nama }), 'Tanya')) + '</div></div></article>';
  }
  function bukaPaket(id, dariRute) {
    var p = data && data.paket.filter(function (x) { return x.id === id; })[0];
    if (!p) { ui.toast('Paket tidak ditemukan.', 'info'); return; }
    var rute = String(p.contoh_rute || '').split(/\s*(?:→|->|–|—|>|\|)\s*|\s+-\s+/).filter(Boolean);
    ui.lapisan({
      judul: p.nama, kelas: 'lebar',
      html: ui.gambar(p.gambar, p.nama, { rasio: 'r169', fokus: p.fokus, segera: true }) + (p.jenis ? '<span class="chip">' + E(p.jenis) + '</span>' : '') +
        (p.deskripsi ? '<p class="alinea">' + E(p.deskripsi) + '</p>' : '') +
        (rute.length ? '<h3>Contoh rute</h3><ol class="alur-rute">' + rute.map(function (r) { return '<li>' + E(r) + '</li>'; }).join('') + '</ol>' : '') +
        (p.detail ? '<h3>Rincian</h3><p class="alinea">' + E(p.detail) + '</p>' : '') +
        '<p class="bantu">Rute dan harga disesuaikan dengan jumlah rombongan dan tanggal Anda.</p>',
      kaki: N.tombolWA(wa('paket', { paket: p.nama }), 'Konsultasi paket ini', 'penuh'),
      onTutup: function () { if (dariRute && /^#\/paket\?id=/.test(location.hash)) N.gantiURL('#/paket'); }
    });
  }
  N.aksi['detail-paket'] = function (el, ev) { ev.preventDefault(); bukaPaket(el.getAttribute('data-id')); };

  /* ---------- beranda ---------- */
  function beranda() {
    var u = data.usaha, urut = String(u.layanan_beranda || '').split(',').filter(function (x) { return ['paket', 'rental', 'bandara', 'galeri'].indexOf(x) >= 0; });
    var UBIN = { paket: ['#/paket', 'koper', 'Paket Tour', 'Rute sesuai rombongan'], rental: ['#/rental', 'mobil', 'Rental Mobil', 'Sopir atau lepas kunci'], bandara: ['#/bandara', 'pesawat', 'Antar-Jemput', 'Bandara & hotel'], galeri: ['#/galeri', 'foto', 'Galeri', 'Momen perjalanan'] };
    var unggul = data.paket[0];
    var h = '<section class="wadah hero-wrap' + (unggul ? '' : ' tunggal') + '">' +
      '<div class="hero" data-paralaks>' + ui.gambar(u.banner, '', { rasio: 'isi', fokus: u.banner_fokus, segera: true, w: 1600, h: 900 }) +
      '<div class="hero-isi">' + (u.hero_label ? '<span class="chip emas">' + I('bintang') + E(u.hero_label) + '</span>' : '') + '<h1 data-judul>' + E(u.hero_judul) + '</h1><p data-muncul>' + E(u.hero_teks) + '</p>' +
      '<div data-muncul><a class="btn emas besar" ' + (wa('umum') ? 'href="' + E(wa('umum')) + '" target="_blank" rel="noopener"' : 'href="#" data-act="wa-kosong"') + '>' + I('obrolan') + '<span>Konsultasi via WhatsApp</span></a></div></div></div>' +
      (unggul ? '<aside class="hero-sisi"><div class="kartu gelap" data-muncul><span class="label-emas">Konsultasi rombongan</span><p class="besar-serif">Susun rute bersama kami</p><p>' + I('lokasi') + '<span>' + E(u.alamat) + '</span></p></div>' +
        '<a class="kartu unggulan" data-muncul href="#/paket?id=' + encodeURIComponent(unggul.id) + '" data-act="detail-paket" data-id="' + E(unggul.id) + '">' + ui.gambar(unggul.gambar, '', { rasio: 'r11', fokus: unggul.fokus }) +
        '<span class="unggulan-isi"><span class="label-emas">Paket unggulan</span><strong class="klem b2">' + E(unggul.nama) + '</strong><span class="klem b2 redup">' + E(unggul.contoh_rute || unggul.jenis) + '</span></span></a></aside>' : '') + '</section>';
    if (urut.length) h += '<nav class="wadah ubin" aria-label="Layanan">' + urut.map(function (k) { var x = UBIN[k]; return '<a class="kartu ubin-item ' + k + '" href="' + x[0] + '" data-muncul><span class="ubin-ikon">' + I(x[1]) + '</span><span class="ubin-teks"><strong>' + x[2] + '</strong><span>' + x[3] + '</span></span></a>'; }).join('') + '</nav>';
    urut.forEach(function (k) {
      if (k === 'paket' && data.paket.length) h += '<section class="wadah seksi">' + judulSeksi('Paket & Rute Pilihan', 'Contoh perjalanan yang bisa disesuaikan dengan rombongan Anda.', '#/paket', 'Semua paket') + '<div class="kisi">' + data.paket.slice(0, 3).map(function (p) { return kartuPaket(p, true); }).join('') + '</div></section>';
      if (k === 'rental' && data.armada.length) h += '<section class="wadah seksi">' + judulSeksi('Rental Mobil', 'Dengan sopir atau lepas kunci.', '#/rental', 'Lihat tarif') + '<div class="kisi">' + data.armada.slice(0, 3).map(function (a) {
        var min = tarifArmada(a.id).reduce(function (m, t) { return m === null || t.tarif_per_hari < m ? t.tarif_per_hari : m; }, null);
        return '<a class="kartu kartu-media" href="#/rental" data-muncul><span class="media">' + ui.gambar(a.gambar, '', { fokus: a.fokus }) + '</span><span class="kartu-isi"><strong class="judul-kartu">' + E(a.nama) + '</strong><span class="rute">' + I('orang') + '<span>' + E(a.kapasitas) + ' kursi</span></span>' + (min !== null ? '<span class="harga">mulai ' + N.rp(min) + '<small>/hari</small></span>' : '<span class="redup">Tanyakan tarif</span>') + '</span></a>';
      }).join('') + '</div></section>';
      if (k === 'bandara' && data.bandara.length) h += '<section class="wadah seksi">' + judulSeksi('Antar-Jemput Bandara', 'Dijemput tepat waktu, diantar sampai tujuan.', '#/bandara', 'Semua layanan') + '<div class="kisi dua">' + data.bandara.slice(0, 4).map(function (b) {
        return '<a class="kartu baris-layanan" href="#/bandara" data-muncul><span class="ubin-ikon">' + I('pesawat') + '</span><span class="ubin-teks"><strong>' + E(b.nama_layanan) + '</strong><span>' + (b.tarif ? N.rp(b.tarif) : 'Tanyakan tarif') + '</span></span>' + I('kanan') + '</a>';
      }).join('') + '</div></section>';
      if (k === 'galeri' && data.galeri.length) h += '<section class="wadah seksi">' + judulSeksi('Galeri Perjalanan', '', '#/galeri', 'Buka galeri') + '<div class="kisi-galeri">' + data.galeri.slice(0, 4).map(function (g) { return ubinGaleri(g); }).join('') + '</div></section>';
    });
    var rute = data.paket.filter(function (p) { return p.contoh_rute; }).slice(0, 4);
    var latar = (data.galeri.filter(function (g) { return g.tipe === 'foto'; })[2] || data.galeri[0] || {}).gambar || u.banner;
    h += '<section class="wadah seksi profil"><div class="kartu profil-teks" data-muncul><span class="label-emas">Profil</span><h2>' + E(u.profil_judul) + '</h2><p class="alinea">' + E(u.profil_teks) + '</p>' + N.tombolWA(wa('umum'), 'Mulai konsultasi') + '</div></section>';
    h += '<section class="wadah seksi duo' + (rute.length ? '' : ' tunggal') + '">' + (u.kutipan ? '<figure class="kutipan" data-muncul>' + ui.gambar(latar, '', { rasio: 'isi' }) + '<figcaption><blockquote>“' + E(u.kutipan) + '”</blockquote><span>— ' + E(u.nama_usaha) + '</span></figcaption></figure>' : '') +
      (rute.length ? '<div class="kartu daftar-rute" data-muncul><span class="label-emas">Rute Nusantara</span><h2>Contoh Rute</h2><ul>' + rute.map(function (p) { return '<li><a href="#/paket?id=' + encodeURIComponent(p.id) + '" data-act="detail-paket" data-id="' + E(p.id) + '"><span><strong>' + E(p.nama) + '</strong><span class="klem b2">' + E(p.contoh_rute) + '</span></span>' + I('kanan') + '</a></li>'; }).join('') + '</ul></div>' : '') + '</section>';
    return h;
  }

  /* ---------- paket ---------- */
  var saringPaket = '';
  function paket() {
    var jenis = []; data.paket.forEach(function (p) { if (p.jenis && jenis.indexOf(p.jenis) < 0) jenis.push(p.jenis); });
    if (saringPaket && jenis.indexOf(saringPaket) < 0) saringPaket = '';
    var daftar = data.paket.filter(function (p) { return !saringPaket || p.jenis === saringPaket; });
    return kepalaHalaman('Paket Tour', 'Contoh paket dan rute. Harga disusun sesuai rombongan Anda — konsultasikan lewat WhatsApp.') +
      '<div class="wadah">' + (jenis.length > 1 ? chips('saring-paket', [['', 'Semua']].concat(jenis.map(function (j) { return [j, j]; })), saringPaket, 'Jenis paket') : '') +
      (daftar.length ? '<div class="kisi">' + daftar.map(function (p) { return kartuPaket(p, false); }).join('') + '</div>' : ui.kosong('koper', 'Belum ada paket', 'Paket akan segera ditampilkan. Anda tetap bisa berkonsultasi lewat WhatsApp.', N.tombolWA(wa('umum'), 'Konsultasi'))) + '</div>';
  }
  function kepalaHalaman(judul, teks) { return '<div class="wadah kepala-halaman"><h1 data-judul>' + E(judul) + '</h1><p data-muncul>' + E(teks) + '</p></div>'; }
  function chips(act, opsi, kini, label) {
    return '<div class="chips" role="group" aria-label="' + E(label) + '">' + opsi.map(function (o) { return '<button type="button" class="pil' + (o[0] === kini ? ' aktif' : '') + '" aria-pressed="' + (o[0] === kini) + '" data-act="' + act + '" data-v="' + E(o[0]) + '">' + E(o[1]) + '</button>'; }).join('') + '</div>';
  }
  N.aksi['saring-paket'] = function (el) { saringPaket = el.getAttribute('data-v'); gambarUlang(); };

  /* ---------- galeri ---------- */
  var saringGaleri = '';
  function ubinGaleri(g) {
    return '<button type="button" class="ubin-galeri" data-muncul data-act="buka-galeri" data-id="' + E(g.id) + '" aria-label="' + E((g.tipe === 'video' ? 'Putar video: ' : 'Perbesar foto: ') + (g.keterangan || 'dokumentasi')) + '">' +
      ui.gambar(g.gambar, g.keterangan, { rasio: g.tipe === 'video' ? 'r169' : 'r43' }) + (g.tipe === 'video' ? '<span class="tombol-putar">' + I('putar') + '</span>' : '') + (g.keterangan ? '<span class="ket klem b2">' + E(g.keterangan) + '</span>' : '') + '</button>';
  }
  function galeriTersaring() { return data.galeri.filter(function (g) { return !saringGaleri || g.tipe === saringGaleri; }); }
  function galeri() {
    var daftar = galeriTersaring();
    return kepalaHalaman('Galeri', 'Dokumentasi foto dan video perjalanan.') + '<div class="wadah">' + chips('saring-galeri', [['', 'Semua'], ['foto', 'Foto'], ['video', 'Video']], saringGaleri, 'Jenis dokumentasi') +
      (daftar.length ? '<div class="kisi-galeri penuh">' + daftar.map(ubinGaleri).join('') + '</div>' : ui.kosong('foto', 'Belum ada dokumentasi', saringGaleri ? 'Coba pilih "Semua".' : 'Foto dan video akan segera ditampilkan.')) + '</div>';
  }
  N.aksi['saring-galeri'] = function (el) { saringGaleri = el.getAttribute('data-v'); gambarUlang(); };
  N.aksi['buka-galeri'] = function (el) {
    var daftar = (N.ruteKini().seg[0] === 'galeri' ? galeriTersaring() : data.galeri).slice(), id = el.getAttribute('data-id');
    var i = daftar.map(function (g) { return g.id; }).indexOf(id); if (i < 0) return;
    var l = ui.lapisan({ judul: 'Galeri', jenis: 'lampu', html: '<div class="lampu-media"></div><div class="lampu-bawah"><button type="button" class="btn-ikon" data-geser="-1" aria-label="Sebelumnya">' + I('kiri') + '</button><p class="lampu-ket" aria-live="polite"></p><button type="button" class="btn-ikon" data-geser="1" aria-label="Berikutnya">' + I('kanan') + '</button></div>', onTutup: function () { document.removeEventListener('keydown', tombol); } });
    var media = l.isi.querySelector('.lampu-media'), ket = l.isi.querySelector('.lampu-ket'), judul = l.el.querySelector('h2');
    function tampil() {
      var g = daftar[i];
      judul.textContent = (i + 1) + ' / ' + daftar.length;
      if (g.tipe === 'video') media.innerHTML = g.video === 'berkas' ? '<video class="video" controls playsinline preload="metadata"' + (g.gambar ? ' poster="' + E(g.gambar) + '"' : '') + ' src="' + E(g.embed) + '"></video>' :
        '<div class="video"><iframe src="' + E(g.embed) + '" title="' + E(g.keterangan || 'Video') + '" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
      else media.innerHTML = ui.gambar(g.gambar, g.keterangan, { rasio: 'utuh', segera: true });
      ket.textContent = g.keterangan || '';
      Array.prototype.forEach.call(l.isi.querySelectorAll('[data-geser]'), function (b) { b.disabled = daftar.length < 2; });
    }
    function geser(n) { i = (i + n + daftar.length) % daftar.length; tampil(); }
    function tombol(ev) { if (ev.key === 'ArrowLeft') geser(-1); else if (ev.key === 'ArrowRight') geser(1); }
    l.isi.addEventListener('click', function (ev) { var b = ev.target.closest('[data-geser]'); if (b) geser(+b.getAttribute('data-geser')); });
    document.addEventListener('keydown', tombol);
    var x0 = null, y0 = null;
    media.addEventListener('touchstart', function (ev) { if (ev.touches.length === 1) { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; } else x0 = null; }, { passive: true });
    media.addEventListener('touchend', function (ev) { if (x0 === null) return; var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) geser(dx < 0 ? 1 : -1); }, { passive: true });
    tampil();
  };

  /* ---------- rental ---------- */
  var saringRental = { kota: '', opsi: '' };
  function tarifArmada(id) { return data.tarif.filter(function (t) { return t.id_armada === id; }); }
  function rental() {
    var kotaPeta = {}; data.kota.forEach(function (k) { kotaPeta[k.id] = k.kota; });
    if (saringRental.kota && !kotaPeta[saringRental.kota]) saringRental.kota = '';
    var h = kepalaHalaman('Rental Mobil', 'Tarif per hari menurut kota dan pilihan sopir.') + '<div class="wadah">' +
      '<div class="saring-rental">' + (data.kota.length ? '<div><p class="label-saring">Kota</p>' + chips('saring-kota', [['', 'Semua']].concat(data.kota.map(function (k) { return [k.id, k.kota]; })), saringRental.kota, 'Kota') + '</div>' : '') +
      '<div><p class="label-saring">Opsi</p>' + chips('saring-opsi', [['', 'Semua'], ['dengan sopir', 'Dengan sopir'], ['lepas kunci', 'Lepas kunci']], saringRental.opsi, 'Opsi sopir') + '</div></div>';
    if (!data.armada.length) return h + ui.kosong('mobil', 'Armada belum ditampilkan', 'Tanyakan ketersediaan mobil lewat WhatsApp.', N.tombolWA(wa('umum'), 'Tanya')) + '</div>';
    h += '<div class="kisi">' + data.armada.map(function (a) {
      var t = tarifArmada(a.id).filter(function (x) { return (!saringRental.kota || x.id_kota === saringRental.kota) && (!saringRental.opsi || x.opsi === saringRental.opsi); });
      var isi = t.length ? '<ul class="daftar-tarif">' + t.map(function (x) {
        return '<li><span class="tarif-ket"><span>' + E(kotaPeta[x.id_kota] || '') + ' · ' + E(x.opsi) + '</span><strong>' + N.rp(x.tarif_per_hari) + '<small>/hari</small></strong></span>' + N.tombolWA(wa('rental', { mobil: a.nama, kota: kotaPeta[x.id_kota], opsi: x.opsi }), 'Pesan', 'kecil') + '</li>';
      }).join('') + '</ul>' : '<p class="redup">Tarif untuk pilihan ini belum tercantum.</p>' + N.tombolWA(wa('rental', { mobil: a.nama, kota: kotaPeta[saringRental.kota] || 'kota tujuan saya', opsi: saringRental.opsi || 'dengan sopir atau lepas kunci' }), 'Tanyakan tarif', 'penuh');
      return '<article class="kartu kartu-media" data-muncul><span class="media">' + ui.gambar(a.gambar, a.nama, { fokus: a.fokus }) + '</span><div class="kartu-isi"><h3>' + E(a.nama) + '</h3><p class="rute">' + I('orang') + '<span>Kapasitas ' + E(a.kapasitas) + ' kursi</span></p>' + isi + '</div></article>';
    }).join('') + '</div></div>';
    return h;
  }
  N.aksi['saring-kota'] = function (el) { saringRental.kota = el.getAttribute('data-v'); gambarUlang(); };
  N.aksi['saring-opsi'] = function (el) { saringRental.opsi = el.getAttribute('data-v'); gambarUlang(); };

  /* ---------- bandara ---------- */
  function bandara() {
    return kepalaHalaman('Antar-Jemput Bandara', 'Layanan penjemputan dan pengantaran bandara.') + '<div class="wadah">' + (data.bandara.length ? '<div class="kisi dua">' + data.bandara.map(function (b) {
      return '<article class="kartu kartu-bandara" data-muncul><div class="baris-layanan"><span class="ubin-ikon">' + I('pesawat') + '</span><h3>' + E(b.nama_layanan) + '</h3></div>' + ui.klem(b.deskripsi, 3) + '<p class="harga">' + (b.tarif ? N.rp(b.tarif) : 'Tanyakan tarif') + '</p>' + N.tombolWA(wa('bandara', { layanan: b.nama_layanan }), 'Pesan layanan ini', 'penuh') + '</article>';
    }).join('') + '</div>' : ui.kosong('pesawat', 'Belum ada layanan', 'Tanyakan antar-jemput bandara lewat WhatsApp.', N.tombolWA(wa('umum'), 'Tanya'))) + '</div>';
  }

  /* ---------- cari ---------- */
  function hasilCari(q) {
    q = q.toLowerCase().trim();
    if (!q) return '<p class="redup">Ketik nama destinasi, paket, mobil, atau layanan bandara.</p>';
    function cocok() { return Array.prototype.join.call(arguments, ' ').toLowerCase().indexOf(q) >= 0; }
    var p = data.paket.filter(function (x) { return cocok(x.nama, x.jenis, x.deskripsi, x.contoh_rute, x.detail); });
    var a = data.armada.filter(function (x) { return cocok(x.nama, 'rental mobil'); });
    var b = data.bandara.filter(function (x) { return cocok(x.nama_layanan, x.deskripsi); });
    var h = '';
    if (p.length) h += '<h2>Paket Tour</h2><div class="kisi">' + p.map(function (x) { return kartuPaket(x, true); }).join('') + '</div>';
    if (a.length) h += '<h2>Rental Mobil</h2><div class="kisi dua">' + a.map(function (x) { return '<a class="kartu baris-layanan" href="#/rental"><span class="ubin-ikon">' + I('mobil') + '</span><span class="ubin-teks"><strong>' + E(x.nama) + '</strong><span>' + E(x.kapasitas) + ' kursi</span></span>' + I('kanan') + '</a>'; }).join('') + '</div>';
    if (b.length) h += '<h2>Antar-Jemput</h2><div class="kisi dua">' + b.map(function (x) { return '<a class="kartu baris-layanan" href="#/bandara"><span class="ubin-ikon">' + I('pesawat') + '</span><span class="ubin-teks"><strong>' + E(x.nama_layanan) + '</strong><span>' + (x.tarif ? N.rp(x.tarif) : 'Tanyakan tarif') + '</span></span>' + I('kanan') + '</a>'; }).join('') + '</div>';
    return h || ui.kosong('cari', 'Tidak ditemukan', 'Tidak ada hasil untuk "' + q + '". Tanyakan langsung lewat WhatsApp.', N.tombolWA(wa('umum'), 'Tanya'));
  }
  function cari() {
    var q = N.ruteKini().q.q || '';
    return kepalaHalaman('Cari', 'Temukan paket, mobil, dan layanan.') + '<div class="wadah"><form class="cari-besar" role="search" data-cari>' + I('cari') + '<input id="cari-besar" type="search" value="' + E(q) + '" placeholder="Cari destinasi…" aria-label="Kata kunci" maxlength="60" autocomplete="off"></form><div id="hasil-cari" aria-live="polite">' + hasilCari(q) + '</div></div>';
  }
  document.addEventListener('input', function (ev) {
    if (ev.target.id !== 'cari-besar' || !data) return;
    var q = ev.target.value, w = document.getElementById('hasil-cari');
    w.innerHTML = hasilCari(q); ui.cekKlem(w);
    N.gantiURL('#/cari' + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : ''));
  });

  var HALAMAN = { '': beranda, 'paket': paket, 'galeri': galeri, 'rental': rental, 'bandara': bandara, 'cari': cari };
  var JUDUL = { '': '', 'paket': 'Paket Tour', 'galeri': 'Galeri', 'rental': 'Rental Mobil', 'bandara': 'Antar-Jemput Bandara', 'cari': 'Cari', 'verifikasi': 'Verifikasi Nota' };
  var kini = null;
  function gambarUlang() {
    if (!kini || !data) return;
    var m = document.getElementById('utama'); if (!m) return;
    var fokus = document.activeElement, tanda = fokus && fokus.getAttribute && fokus.getAttribute('data-act') ? '[data-act="' + fokus.getAttribute('data-act') + '"][data-v="' + (fokus.getAttribute('data-v') || '') + '"]' : null;
    m.innerHTML = HALAMAN[kini](); ui.cekKlem(m); kakiPublik();
    if (tanda) { try { var f = m.querySelector(tanda); if (f) f.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
    N.anim.segarkan();
  }

  function tampilPublik(ctx) {
    var r = ctx.seg[0] || '';
    if (r === 'verifikasi') return verifikasi(ctx);
    if (!HALAMAN[r]) { N.pergi('#/', true); return; }
    kini = r;
    var utama = kerangkaPublik(r), pertama = true;
    document.title = (JUDUL[r] ? JUDUL[r] + ' · ' : '') + ((data && data.usaha.nama_usaha) || 'NUA Tour & Travel');
    N.api.lihat('publik.data', {}, {
      ada: function (d) {
        data = d;
        if (!ctx.hidup()) return;
        kepala(r); kakiPublik();
        if (!pertama && r === 'cari' && document.activeElement && document.activeElement.id === 'cari-besar') return;
        utama.innerHTML = HALAMAN[r]();
        ui.cekKlem(utama);
        if (pertama) {
          pertama = false;
          N.anim.halaman(utama);
          if (r === 'paket' && ctx.q.id && !ui.adaLapisan()) bukaPaket(ctx.q.id, true);
          if (r === 'cari') { var i = document.getElementById('cari-besar'); if (i && !ctx.q.q) i.focus(); }
        } else N.anim.segarkan();
        document.title = (JUDUL[r] ? JUDUL[r] + ' · ' : '') + d.usaha.nama_usaha;
      },
      galat: function (e) { if (ctx.hidup()) utama.innerHTML = '<div class="wadah seksi">' + ui.gagalMuat(e) + '</div>'; }
    });
    if (pertama && !N.api.intip('publik.data', {})) utama.innerHTML = '<div class="wadah seksi"><div class="sk sk-hero"></div>' + ui.kerangka('kartu', 3) + '</div>';
  }

  function verifikasi(ctx) {
    kini = null;
    var utama = kerangkaPublik('verifikasi');
    document.title = 'Verifikasi Nota';
    N.api.lihat('publik.data', {}, { ada: function (d) { data = d; if (ctx.hidup()) { kepala('verifikasi'); kakiPublik(); } } });
    var n = ctx.q.n || '', k = ctx.q.k || '';
    var bingkai = function (isi) { utama.innerHTML = '<div class="wadah sempit seksi">' + isi + '</div>'; };
    if (!n || !k) {
      bingkai('<div class="kartu pad"><h1>Verifikasi Nota</h1><p>Pindai QR pada nota, atau isi nomor nota dan kode verifikasinya.</p><form id="f-verifikasi">' + ui.f.teks({ nama: 'n', label: 'Nomor nota', nilai: n, contoh: 'NTA-2026-0001', maks: 40 }) + ui.f.teks({ nama: 'k', label: 'Kode verifikasi', nilai: k, maks: 40 }) + '<button type="submit" class="btn emas penuh">Periksa</button></form></div>');
      document.getElementById('f-verifikasi').addEventListener('submit', function (ev) {
        ev.preventDefault(); var v = ui.baca(ev.target);
        if (!v.n.trim() || !v.k.trim()) { ui.tunjukGalat(ev.target, { n: v.n.trim() ? '' : 'Wajib diisi.', k: v.k.trim() ? '' : 'Wajib diisi.' }); return; }
        N.pergi('#/verifikasi?n=' + encodeURIComponent(v.n.trim()) + '&k=' + encodeURIComponent(v.k.trim()));
      });
      return;
    }
    bingkai(ui.kerangka('baris', 1));
    N.api.baca('publik.verifikasi', { n: n, k: k }).then(function (v) {
      if (!ctx.hidup()) return;
      if (!v.valid) bingkai('<div class="kartu pad hasil-verifikasi tidak"><span class="bulat">' + I('awas') + '</span><h1>Tidak dapat diverifikasi</h1><p>Nomor atau kode tidak cocok dengan data kami. Hubungi kami bila Anda ragu terhadap keaslian dokumen.</p><a class="btn garis" href="#/verifikasi">Coba isi manual</a></div>');
      else bingkai('<div class="kartu pad hasil-verifikasi"><span class="bulat">' + I('centang') + '</span><h1>Dokumen asli</h1><p>' + E(v.jenis) + ' ini tercatat di ' + E(v.usaha) + '.</p><dl class="rincian"><div><dt>Nomor</dt><dd>' + E(v.nomor) + '</dd></div><div><dt>Tanggal</dt><dd>' + E(N.tgl(v.tanggal)) + '</dd></div><div><dt>Nominal</dt><dd>' + E(N.rp(v.nominal)) + '</dd></div><div><dt>Pelanggan</dt><dd>' + E(v.pelanggan) + '</dd></div><div><dt>Pesanan</dt><dd>' + E(v.nomor_pesanan) + '</dd></div></dl></div>');
    }, function (e) { if (ctx.hidup()) bingkai(ui.gagalMuat(e)); });
  }

  N.publik = { tampil: tampilPublik };
})();
