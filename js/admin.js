/* NUA — area admin: kerangka, masuk, dasbor, menu lainnya, log, grafik. */
(function () {
  'use strict';
  var N = window.N, E = N.esc, ui = N.ui, I = N.ikon;
  var NAV = [['', 'Dashboard', 'kotak'], ['pesanan', 'Pesanan', 'daftar'], ['dokumen', 'Dokumen', 'berkas'], ['laporan', 'Laporan', 'grafik'], ['lainnya', 'Lainnya', 'titik']];
  var KONTEN = [['beranda', 'Atur Beranda', 'rumah', 'Teks, banner, urutan layanan'], ['paket', 'Paket Tour', 'koper', 'Kartu paket di situs'], ['galeri', 'Dokumentasi', 'foto', 'Foto dan video galeri'], ['rental', 'Rental Mobil', 'mobil', 'Armada, kota, dan tarif'], ['bandara', 'Antar-Jemput', 'pesawat', 'Layanan bandara'], ['template', 'Template Paket', 'salin', 'Paket standar untuk pesanan baru'], ['pengaturan', 'Pengaturan', 'atur', 'Identitas, logo, WhatsApp, dokumen'], ['log', 'Log Aktivitas', 'jam', 'Catatan aksi admin']];
  var hal = {};
  var admin = N.admin = { hal: hal };

  function kerangka(o) {
    var app = document.getElementById('app');
    if (!app.querySelector('.admin')) {
      app.innerHTML = '<div class="admin"><aside class="rel" id="rel"></aside><div class="admin-badan"><header class="atas-admin" id="atas"></header><main id="utama" tabindex="-1"></main></div><nav class="nav-bawah" id="nav-bawah" aria-label="Menu admin"></nav></div>';
    }
    var kontenAktif = KONTEN.some(function (k) { return k[0] === o.aktif; });
    function tautan(x, aktif) { return '<a href="#/admin' + (x[0] ? '/' + x[0] : '') + '"' + (aktif ? ' class="aktif" aria-current="page"' : '') + '>' + I(x[2]) + '<span>' + E(x[1]) + '</span></a>'; }
    document.getElementById('rel').innerHTML = '<a class="merek terang" href="#/admin"><span class="logo-tanda">' + I('kompas') + '</span><span class="merek-nama">NUA Admin</span></a><nav aria-label="Menu admin">' +
      NAV.slice(0, 4).map(function (x) { return tautan(x, o.aktif === x[0]); }).join('') + '<p class="rel-judul">Konten &amp; pengaturan</p>' + KONTEN.map(function (x) { return tautan(x, o.aktif === x[0]); }).join('') + '</nav>' +
      '<div class="rel-bawah"><a href="#/">' + I('rumah') + '<span>Lihat situs</span></a><button type="button" data-act="keluar">' + I('keluar') + '<span>Keluar</span></button></div>';
    document.getElementById('nav-bawah').innerHTML = NAV.map(function (x) { var on = o.aktif === x[0] || (x[0] === 'lainnya' && kontenAktif); return tautan(x, on); }).join('');
    document.getElementById('atas').innerHTML = (o.kembali ? '<a class="btn-ikon" href="' + o.kembali + '" aria-label="Kembali">' + I('kiri') + '</a>' : '<a class="btn-ikon logo-hp" href="#/" aria-label="Lihat situs publik">' + I('kompas') + '</a>') +
      '<div class="atas-judul"><h1>' + E(o.judul) + '</h1>' + (o.sub ? '<p>' + E(o.sub) + '</p>' : '') + '</div><div class="atas-aksi">' + (N.api.DEMO ? '<span class="lencana kuning">Demo</span>' : '') + (o.aksi || '') + '</div>';
    app.querySelector('.admin').classList.toggle('tanpa-nav', !!o.tanpaNav);
    return document.getElementById('utama');
  }
  admin.kerangka = kerangka;

  /** Pola halaman data: tampilkan cache dulu, segarkan di latar. */
  admin.data = function (ctx, akar, aksi, p, gambar, o) {
    o = o || {};
    var pernah = false;
    var janji = N.api.lihat(aksi, p, {
      ada: function (d, m) { if (!ctx.hidup() || (o.berlaku && !o.berlaku())) return; pernah = true; akar.classList.remove('memuat'); gambar(d, m); },
      galat: function (e) { if (ctx.hidup() && (!o.berlaku || o.berlaku())) { akar.classList.remove('memuat'); akar.innerHTML = ui.gagalMuat(e); } },
      sama: function () { akar.classList.remove('memuat'); },
      basi: function () { akar.classList.remove('memuat'); ui.toast('Menampilkan data tersimpan. Gagal menyegarkan.', 'info'); }
    }, o);
    if (!pernah) { if (o.pertahankan && akar.children.length) akar.classList.add('memuat'); else akar.innerHTML = ui.kerangka(o.kerangka || 'baris', 4); }
    return janji;
  };

  /* ---------- masuk ---------- */
  function formMasuk(akar, selesai) {
    akar.innerHTML = '<form class="form-masuk" novalidate>' + ui.f.teks({ nama: 'sandi', label: 'Sandi admin', jenis: 'password', auto: 'current-password', maks: 100 }) +
      '<label class="lihat-sandi"><input type="checkbox" data-lihat> Tampilkan sandi</label><p class="galat-form" role="alert"></p><button type="submit" class="btn emas penuh">' + I('gembok') + '<span>Masuk</span></button>' +
      '<p class="bantu demo-info" hidden></p></form>';
    var f = akar.querySelector('form'), input = f.querySelector('[data-f="sandi"]'), pesan = f.querySelector('.galat-form');
    f.querySelector('[data-lihat]').addEventListener('change', function (ev) { input.type = ev.target.checked ? 'text' : 'password'; });
    N.api.infoDemo().then(function (d) { var sandiDemo = d && d.sandi; if (!sandiDemo) return; var p = f.querySelector('.demo-info'); p.hidden = false; p.innerHTML = 'Mode Demo — sandi: <code>' + E(sandiDemo) + '</code> <button type="button" class="tautan" data-isi>Isi otomatis</button>'; p.querySelector('[data-isi]').addEventListener('click', function () { input.value = sandiDemo; input.focus(); }); }, function () { });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault(); pesan.textContent = '';
      if (!input.value) { ui.tunjukGalat(f, { sandi: 'Sandi wajib diisi.' }); return; }
      var pulih = ui.sibuk(f.querySelector('[type="submit"]'), 'Memeriksa…');
      N.api.login(input.value).then(function () { pulih(); selesai(); }, function (e) { pulih(); pesan.textContent = e.message; input.select(); });
    });
  }
  function halamanMasuk(ctx) {
    if (N.api.adaSesi()) { N.pergi(tujuanAman(ctx.q.tuju), true); return; }
    var app = document.getElementById('app');
    app.innerHTML = '<main class="layar-masuk" id="utama"><div class="kartu kartu-masuk"><span class="logo-tanda besar">' + I('kompas') + '</span><h1>NUA Tour &amp; Travel</h1><p>Masuk ke area admin</p><div id="isi-masuk"></div><a class="tautan" href="#/">Kembali ke situs</a></div></main>';
    document.title = 'Masuk Admin';
    formMasuk(document.getElementById('isi-masuk'), function () { N.pergi(tujuanAman(ctx.q.tuju), true); pramuat(); });
  }
  function tujuanAman(t) { return /^#\/admin(\/[\w\-/]*)?(\?[\w\-=&%.]*)?$/.test(t || '') ? t : '#/admin'; }
  N.api.aturPenanganSesi(function () {
    return new Promise(function (ok, gagal) {
      if (!/^#\/admin/.test(location.hash)) { N.api.lupakan(); gagal(Object.assign(new Error('Sesi berakhir. Silakan masuk lagi.'), { code: 'AUTH_REQUIRED' })); return; }
      var sukses = false;
      var l = ui.lapisan({
        judul: 'Sesi berakhir', wajib: true, kelas: 'sempit', html: '<p>Masuk lagi untuk melanjutkan. Isian Anda tidak hilang.</p><div></div><button type="button" class="tautan" data-tutup>Keluar ke halaman masuk</button>',
        onTutup: function () { if (!sukses) { N.api.lupakan(); N.jaga = null; gagal(Object.assign(new Error('Sesi berakhir.'), { code: 'AUTH_REQUIRED' })); N.pergi('#/login'); } }
      });
      formMasuk(l.isi.children[1], function () { sukses = true; l.tutup(); ok(); });
    });
  });
  N.aksi['keluar'] = function () {
    ui.konfirmasi({ judul: 'Keluar dari admin?', pesan: N.jaga ? 'Perubahan yang belum disimpan akan hilang.' : 'Sesi di semua perangkat akan diakhiri.', ya: 'Keluar' }).then(function (ya) {
      if (!ya) return; N.jaga = null; N.api.keluar(); N.pergi('#/login'); ui.toast('Anda sudah keluar.', 'sukses');
    });
  };

  /* ---------- grafik ringan (tanpa pustaka) ---------- */
  N.grafik = {
    batang: function (o) {
      var maks = 0; o.seri.forEach(function (s) { s.nilai.forEach(function (v) { maks = Math.max(maks, Math.abs(v)); }); });
      var kolom = o.label.map(function (lb, i) {
        var rinci = lb.panjang + ': ' + o.seri.map(function (s) { return s.nama + ' ' + o.format(s.nilai[i]); }).join(', ');
        return '<button type="button" class="g-kolom" data-act="rinci-grafik" data-teks="' + E(rinci) + '" aria-label="' + E(rinci) + '" title="' + E(rinci) + '"><span class="g-batang">' + o.seri.map(function (s) {
          var v = s.nilai[i], t = maks ? Math.abs(v) / maks * 100 : 0;
          return '<span class="g-isi ' + (v < 0 ? 'negatif' : s.warna) + '" style="height:' + (v ? Math.max(3, t) : 0) + '%"></span>';
        }).join('') + '</span><span class="g-label">' + E(lb.pendek) + '</span></button>';
      }).join('');
      return '<div class="grafik"><div class="g-legenda">' + o.seri.map(function (s) { return '<span><i class="' + s.warna + '"></i>' + E(s.nama) + '</span>'; }).join('') + '<span class="g-maks">Tertinggi: ' + E(o.format(maks)) + '</span></div>' +
        '<div class="g-area" style="--n:' + o.label.length + '">' + kolom + '</div><p class="g-rinci" aria-live="polite">Ketuk batang untuk melihat angka.</p></div>';
    },
    donat: function (o) {
      var total = o.data.reduce(function (s, x) { return s + x.nilai; }, 0), offset = 25;
      var busur = total ? o.data.filter(function (x) { return x.nilai; }).map(function (x) { var p = x.nilai / total * 100; var s = '<circle cx="21" cy="21" r="15.915" fill="none" stroke-width="6" class="' + x.warna + '" stroke-dasharray="' + p.toFixed(3) + ' ' + (100 - p).toFixed(3) + '" stroke-dashoffset="' + offset.toFixed(3) + '"/>'; offset = (offset - p + 100) % 100; return s; }).join('') : '';
      return '<div class="donat"><svg viewBox="0 0 42 42" role="img" aria-label="' + E(o.label) + '"><circle cx="21" cy="21" r="15.915" fill="none" stroke-width="6" class="dasar"/>' + busur + '<text x="21" y="22.500" text-anchor="middle">' + total + '</text></svg><ul>' +
        o.data.map(function (x) { return '<li><i class="' + x.warna + '"></i><span>' + E(x.nama) + '</span><strong>' + x.nilai + (total ? ' <small>(' + Math.round(x.nilai / total * 100) + '%)</small>' : '') + '</strong></li>'; }).join('') + '</ul></div>';
    }
  };
  N.aksi['rinci-grafik'] = function (el) { var p = el.closest('.grafik').querySelector('.g-rinci'); p.textContent = el.getAttribute('data-teks'); };

  /** Kartu ringkas satu pesanan (dipakai dasbor & daftar). */
  admin.barisPesanan = function (r, aksiTambah) {
    return '<article class="kartu baris-pesanan"><a class="utama-baris" href="#/admin/pesanan/' + encodeURIComponent(r.id) + '" data-pra="' + E(r.id) + '">' +
      '<span class="bp-atas"><strong class="bp-nama">' + E(r.nama_pelanggan) + '</strong><span class="bp-nilai">' + N.rp(r.nilai) + '<small>' + E(r.nilai_label) + '</small></span></span>' +
      '<span class="bp-tengah">' + E(r.nomor_pesanan) + ' · ' + E(window.NuaLogika.LAYANAN[r.jenis_layanan]) + (r.jenis_layanan === 'tour' ? ' · ' + E(r.jumlah_peserta) + ' orang' : '') + (r.tanggal_berangkat ? ' · ' + E(N.tglPendek(r.tanggal_berangkat)) : '') + '</span>' +
      (r.rute ? '<span class="bp-rute klem b1">' + E(r.rute) + '</span>' : '') +
      (r.revisi ? '<span class="bp-rute">Usulan revisi: ' + E([r.revisi.nama_pelanggan, r.revisi.tanggal_berangkat === undefined ? null : r.revisi.tanggal_berangkat ? 'berangkat ' + N.tglPendek(r.revisi.tanggal_berangkat) : 'tanggal dikosongkan', r.revisi.jumlah_peserta ? r.revisi.jumlah_peserta + ' orang' : null].filter(Boolean).join(' · ')) + '</span>' : '') +
      '<span class="bp-status">' + N.lencana(r.status_pesanan) + N.lencana(r.status_pembayaran) + (r.versi_disetujui && r.versi_aktif !== r.versi_disetujui ? N.lencana('diajukan', 'Revisi V' + r.versi_aktif) : '') + (r.sisa ? '<span class="redup">Sisa ' + N.rp(r.sisa) + '</span>' : '') + '</span></a>' + (aksiTambah || '') + '</article>';
  };

  /* ---------- reset data pesanan ---------- */
  admin.zonaReset = function () { return '<div class="zona-bahaya"><button type="button" class="btn garis hapus" data-act="reset-pesanan">' + I('sampah') + '<span>Reset data pesanan</span></button><p class="bantu">Menghapus seluruh pesanan (mis. percobaan) agar dashboard kembali nol. Pengaturan, foto, dan paket tidak disentuh.</p></div>'; };
  function pemberitahuan(judul, html) { ui.lapisan({ judul: judul, kelas: 'sempit', tahanLatar: true, html: html, kaki: '<button type="button" class="btn emas" data-tutup>Mengerti</button>' }); }
  N.aksi['reset-pesanan'] = function (el) {
    var pulih = ui.sibuk(el, 'Memeriksa…');
    N.api.baca('pesanan.ringkasReset', {}).then(function (n) { pulih(); if (el.isConnected) dialogReset(n); }, function (e) { pulih(); ui.galat(e); });
  };
  function dialogReset(n) {
    if (!n.ada_data && !n.ada_nomor) { pemberitahuan('Tidak ada data pesanan', '<p>Belum ada pesanan yang tersimpan. Dashboard sudah nol.</p>'); return; }
    function li(teks) { return '<li class="bahaya">' + I('awas') + '<span>' + E(teks) + '</span></li>'; }
    var l = ui.lapisan({
      judul: 'Reset data pesanan?', kelas: 'sempit', tahanLatar: true,
      html: (n.ada_data ? '' : '<div class="periksa">' + I('info') + '<span>Belum ada pesanan, dashboard sudah nol. Centang pilihan nomor di bawah bila hanya ingin mengulang nomor dari 0001.</span></div>') +
        '<p><strong>Peringatan:</strong> data berikut dihapus dari aplikasi dan tidak bisa dikembalikan dari aplikasi.</p><ul class="daftar-awas">' +
        li(n.pesanan + ' pesanan' + (n.pesanan_tersembunyi ? ' (termasuk ' + n.pesanan_tersembunyi + ' yang sudah dihapus dari daftar)' : '') + ', beserta semua versi, hotel, komponen, dan jadwalnya') +
        li(n.pembayaran + ' pembayaran dan ' + n.pembatalan + ' pembatalan') + li(n.dokumen + ' dokumen PDF dipindahkan ke Sampah Google Drive; QR nota lama tidak bisa diverifikasi lagi') + '</ul>' +
        '<p>Dashboard, daftar pesanan, dokumen, dan laporan kembali nol.</p>' +
        '<p><strong>Tidak diubah:</strong> pengaturan usaha, logo, foto, dokumentasi, paket tour, armada, tarif rental, antar-jemput, template paket, sandi, dan log aktivitas.</p>' +
        '<p class="bantu">Sebelum menghapus, salinan spreadsheet disimpan di folder “Perhitungan Internal (Admin)” di Google Drive.</p>' +
        '<form novalidate>' + ui.f.cek({ nama: 'mulaiNomorUlang', label: 'Mulai lagi nomor pesanan, penawaran, dan nota dari 0001', nilai: false, bantu: 'Centang hanya bila nomor lama belum pernah diberikan ke pelanggan.' }) +
        ui.f.teks({ nama: 'konfirmasi', label: 'Ketik RESET untuk melanjutkan', nilai: '', maks: 5, auto: 'off' }) + '<button type="submit" hidden></button></form>',
      kaki: '<button type="button" class="btn garis" data-tutup>Batal</button><button type="button" class="btn bahaya" data-ya disabled>Hapus data pesanan</button>'
    });
    var form = l.isi.querySelector('form'), tombol = l.el.querySelector('[data-ya]'), jalan = false;
    function siap() { var v = ui.baca(form); return v.konfirmasi.trim().toUpperCase() === 'RESET' && (n.ada_data || !!v.mulaiNomorUlang); }
    function segarkan() { if (!jalan) tombol.disabled = !siap(); }
    form.addEventListener('input', segarkan); form.addEventListener('change', segarkan);
    function kirim(ev) {
      if (ev) ev.preventDefault();
      if (jalan || !siap()) return;
      var v = ui.baca(form), pulih = ui.sibuk(tombol, 'Mencadangkan & menghapus…'); jalan = true;
      N.api.tulis('pesanan.resetSemua', { konfirmasi: 'RESET', mulaiNomorUlang: !!v.mulaiNomorUlang, harap: { pesanan: n.pesanan, pembayaran: n.pembayaran } }, { batas: 180000 }).then(function (h) {
        N.lokal.hapus('nua.bayarTunda');
        l.tutup(); N.aksi['muat-ulang']();
        pemberitahuan('Data pesanan sudah direset', '<p>' + E(h.pesanan + ' pesanan dan ' + h.pembayaran + ' pembayaran dihapus. Dashboard kembali nol.') + '</p><p>Cadangan: <strong>' + E(h.cadangan) + '</strong> di folder “Perhitungan Internal (Admin)”.</p>' + (h.berkas_gagal ? '<p class="bantu">' + E(h.berkas_gagal + ' berkas dokumen tidak bisa dipindahkan ke Sampah; hapus manual di Google Drive bila perlu.') + '</p>' : ''));
      }, function (e) {
        pulih(); jalan = false;
        if (e.code === 'JARINGAN') { l.tutup(); N.aksi['muat-ulang'](); pemberitahuan('Hasil belum pasti', '<p>Balasan server tidak diterima. Periksa dashboard setelah koneksi pulih. Bila data masih ada, tekan reset sekali lagi.</p>'); return; }
        if (e.code === 'KONFLIK') l.tutup();
        ui.galat(e);
      });
    }
    tombol.addEventListener('click', kirim);
    form.addEventListener('submit', kirim);
  }

  /* ---------- dasbor ---------- */
  hal[''] = function (ctx) {
    var akar = kerangka({ judul: 'Dashboard', aktif: '', aksi: '<a class="btn emas kecil" href="#/admin/pesanan/baru">' + I('tambah') + '<span>Pesanan</span></a>' });
    var pertama = true;
    admin.data(ctx, akar, 'dasbor.data', {}, function (d) {
      function metrik(label, nilai, uang, ket, kelas, ikon) { return '<div class="kartu metrik ' + (kelas || '') + '"><span class="metrik-label">' + I(ikon) + E(label) + '</span><strong data-hitung="' + nilai + '" data-uang="' + (uang ? 1 : '') + '">' + (uang ? N.rp(nilai) : N.angka(nilai)) + '</strong>' + (ket ? '<span class="metrik-ket">' + E(ket) + '</span>' : '') + '</div>'; }
      var bulan = d.bulanan.map(function (b) { return { pendek: N.bulanPendek(b.bulan), panjang: N.bulanPendek(b.bulan) + ' ' + b.bulan.slice(0, 4) }; });
      akar.innerHTML = '<div class="kisi-metrik">' +
        metrik('Perkiraan keuntungan pesanan disetujui', d.untung_disetujui, true, 'Tidak termasuk penawaran yang masih dinegosiasikan', 'sorot lebar' + (d.untung_disetujui < 0 ? ' rugi' : ''), 'uang') +
        metrik('Pembayaran bersih masuk', d.bersih_masuk, true, 'Diterima dikurangi pengembalian', '', 'dompet') +
        metrik('Sisa tagihan', d.sisa_tagihan, true, 'Pesanan disetujui', '', 'jam') +
        metrik('Pesanan disetujui', d.disetujui, false, 'Senilai ' + N.rp(d.nilai_disetujui), '', 'centang') +
        metrik('Total pesanan', d.total_pesanan, false, '', '', 'daftar') +
        metrik('Pendapatan dari pembatalan', d.pendapatan_batal, true, 'Jumlah yang dipotong', '', 'awas') + '</div>' +
        '<section><h2 class="judul-bagian">Pesanan per status</h2><div class="kisi-status">' + Object.keys(d.status).map(function (s) { return '<a class="kartu status-kotak" href="#/admin/pesanan?status=' + encodeURIComponent(s) + '"><strong>' + d.status[s] + '</strong>' + N.lencana(s) + '</a>'; }).join('') + '</div></section>' +
        (d.perhatian.length ? '<section><h2 class="judul-bagian">Perlu perhatian <span class="angka-bulat">' + d.jumlah_perhatian + '</span></h2><ul class="kartu daftar-perhatian">' + d.perhatian.map(function (p) { return '<li><a href="#/admin/pesanan/' + encodeURIComponent(p.id) + '" data-pra="' + E(p.id) + '">' + I('awas') + '<span><strong>' + E(p.nama) + '</strong><span>' + E(p.nomor) + ' · ' + E(p.teks) + '</span></span>' + I('kanan') + '</a></li>'; }).join('') + '</ul></section>' : '') +
        '<div class="dua-kolom"><section class="kartu pad"><h2 class="judul-bagian">Pesanan baru per bulan</h2>' + N.grafik.batang({ label: bulan, seri: [{ nama: 'Pesanan', warna: 'navy', nilai: d.bulanan.map(function (b) { return b.pesanan; }) }], format: N.angka }) + '</section>' +
        '<section class="kartu pad"><h2 class="judul-bagian">Pembayaran bersih per bulan</h2>' + N.grafik.batang({ label: bulan, seri: [{ nama: 'Bersih masuk', warna: 'emas', nilai: d.bulanan.map(function (b) { return b.bersih; }) }], format: N.rpRingkas }) + '</section></div>' +
        (d.berangkat.length ? '<section><h2 class="judul-bagian">Segera berangkat</h2><div class="tumpuk">' + d.berangkat.map(function (r) { return admin.barisPesanan(r); }).join('') + '</div></section>' : '') +
        '<section><div class="judul-baris"><h2 class="judul-bagian">Pesanan terbaru</h2><a class="tautan" href="#/admin/pesanan">Semua pesanan</a></div>' + (d.terbaru.length ? '<div class="tumpuk">' + d.terbaru.map(function (r) { return admin.barisPesanan(r); }).join('') + '</div>' : ui.kosong('daftar', 'Belum ada pesanan', 'Mulai dari template paket standar atau buat dari kosong.', '<a class="btn emas" href="#/admin/pesanan/baru">Buat pesanan</a>')) + '</section>' + admin.zonaReset();
      if (pertama) { pertama = false; Array.prototype.forEach.call(akar.querySelectorAll('[data-hitung]'), function (el) { N.anim.hitung(el, Number(el.getAttribute('data-hitung')), el.getAttribute('data-uang') ? N.rp : N.angka); }); }
    });
  };

  /* ---------- lainnya, log, sandi ---------- */
  hal['lainnya'] = function () {
    var akar = kerangka({ judul: 'Lainnya', aktif: 'lainnya' });
    akar.innerHTML = '<ul class="kartu daftar-menu">' + KONTEN.map(function (k) { return '<li><a href="#/admin/' + k[0] + '">' + I(k[2]) + '<span><strong>' + E(k[1]) + '</strong><span>' + E(k[3]) + '</span></span>' + I('kanan') + '</a></li>'; }).join('') + '</ul>' +
      '<ul class="kartu daftar-menu"><li><button type="button" data-act="ganti-sandi">' + I('gembok') + '<span><strong>Ganti sandi</strong><span>Sandi lama diperlukan</span></span>' + I('kanan') + '</button></li>' +
      (N.bisaPasang() ? '<li><button type="button" data-act="pasang">' + I('pasang') + '<span><strong>Pasang aplikasi</strong><span>Buka dari layar utama HP</span></span>' + I('kanan') + '</button></li>' : '') +
      '<li><a href="#/">' + I('rumah') + '<span><strong>Lihat situs publik</strong><span>Tampilan pengunjung</span></span>' + I('kanan') + '</a></li>' +
      (N.api.DEMO ? '<li><button type="button" data-act="reset-demo">' + I('segar') + '<span><strong>Atur ulang Mode Demo</strong><span>Kembalikan data contoh</span></span>' + I('kanan') + '</button></li>' : '') +
      '<li><button type="button" data-act="keluar">' + I('keluar') + '<span><strong>Keluar</strong><span>Akhiri sesi</span></span>' + I('kanan') + '</button></li></ul>';
  };
  N.aksi['reset-demo'] = function () {
    ui.konfirmasi({ judul: 'Atur ulang data demo?', pesan: 'Semua perubahan di Mode Demo pada peramban ini akan dihapus.', ya: 'Atur ulang', bahaya: true }).then(function (ya) {
      if (!ya) return;
      N.api.infoDemo().then(function (d) { d.reset(); N.api.lupakan(); N.lokal.hapus('nua.publik'); location.hash = '#/'; location.reload(); });
    });
  };
  N.aksi['ganti-sandi'] = function () {
    var l = ui.lapisan({
      judul: 'Ganti sandi', kelas: 'sempit', tahanLatar: true,
      html: '<form novalidate>' + ui.f.teks({ nama: 'lama', label: 'Sandi lama', jenis: 'password', auto: 'current-password', maks: 100 }) + ui.f.teks({ nama: 'baru', label: 'Sandi baru', jenis: 'password', auto: 'new-password', maks: 100, bantu: 'Minimal 8 karakter, berisi huruf dan angka.' }) + ui.f.teks({ nama: 'ulang', label: 'Ulangi sandi baru', jenis: 'password', auto: 'new-password', maks: 100 }) + '<button type="submit" hidden></button></form>',
      kaki: '<button type="button" class="btn garis" data-tutup>Batal</button><button type="button" class="btn emas" data-ya>Simpan sandi</button>'
    });
    function kirim(ev) {
      if (ev) ev.preventDefault();
      var v = ui.baca(l.isi); ui.hapusGalat(l.isi);
      if (v.baru !== v.ulang) { ui.tunjukGalat(l.isi, { ulang: 'Tidak sama dengan sandi baru.' }); return; }
      var pulih = ui.sibuk(l.el.querySelector('[data-ya]'), 'Menyimpan…');
      N.api.tulis('auth.gantiSandi', { lama: v.lama, baru: v.baru }).then(function () { l.tutup(); ui.toast('Sandi diganti. Perangkat lain otomatis keluar.', 'sukses'); }, function (e) { pulih(); if (e.fields) ui.tunjukGalat(l.isi, e.fields); else ui.galat(e); });
    }
    l.el.querySelector('[data-ya]').addEventListener('click', kirim);
    l.isi.querySelector('form').addEventListener('submit', kirim);
  };
  hal['log'] = function (ctx) {
    var akar = kerangka({ judul: 'Log Aktivitas', aktif: 'log', kembali: '#/admin/lainnya' }), h = 1, nomor = 0;
    function muat() {
      var n = ++nomor;
      admin.data(ctx, akar, 'log.daftar', { hal: h }, function (d) {
        akar.innerHTML = (d.rows.length ? '<ul class="kartu daftar-log">' + d.rows.map(function (r) { return '<li><span class="redup">' + E(r.waktu) + ' · ' + E(r.siapa) + '</span><strong>' + E(r.aksi) + '</strong><span>' + E(r.detail) + '</span></li>'; }).join('') + '</ul>' : ui.kosong('jam', 'Belum ada catatan', '')) + admin.halamanisasi(d);
        admin.pasangHalamanisasi(akar, function (x) { h = x; muat(); N.anim.keAtas(); });
      }, { berlaku: function () { return n === nomor; }, pertahankan: true });
    }
    muat();
  };
  admin.halamanisasi = function (d) {
    if (d.halaman <= 1) return d.total ? '<p class="redup tengah">' + d.total + ' data</p>' : '';
    return '<nav class="halamanisasi" aria-label="Halaman"><button type="button" class="btn garis kecil" data-hal="' + (d.hal - 1) + '"' + (d.hal <= 1 ? ' disabled' : '') + '>' + I('kiri') + '<span>Sebelumnya</span></button><span>' + d.hal + ' / ' + d.halaman + '<small>' + d.total + ' data</small></span><button type="button" class="btn garis kecil" data-hal="' + (d.hal + 1) + '"' + (d.hal >= d.halaman ? ' disabled' : '') + '><span>Berikutnya</span>' + I('kanan') + '</button></nav>';
  };
  admin.pasangHalamanisasi = function (akar, ke) {
    Array.prototype.forEach.call(akar.querySelectorAll('[data-hal]'), function (b) { b.onclick = function () { ke(Number(b.getAttribute('data-hal'))); }; });
  };

  /* ---------- pintu ---------- */
  admin.PARAM_PESANAN = { q: '', status: '', bayar: '', layanan: '', urut: 'diubah', arah: 'turun', hal: 1, per: 10 };
  function pramuat() {
    setTimeout(function () { N.api.prefetch('dasbor.data', {}); N.api.prefetch('pesanan.daftar', admin.parPesanan ? admin.parPesanan() : admin.PARAM_PESANAN); N.api.prefetch('master.daftar', {}); }, 250);
  }
  admin.pramuatTautan = function (a) {
    if (!N.api.adaSesi()) return;
    var h = a.getAttribute('href') || '', id = a.getAttribute('data-pra');
    if (id) { N.api.prefetch('pesanan.ambil', { id: id }); return; }
    if (h === '#/admin') N.api.prefetch('dasbor.data', {});
    else if (h === '#/admin/pesanan') N.api.prefetch('pesanan.daftar', admin.parPesanan ? admin.parPesanan() : admin.PARAM_PESANAN);
    else if (h === '#/admin/dokumen') N.api.prefetch('dokumen.daftar', { q: '', tipe: '', hal: 1 });
    else if (h === '#/admin/laporan' && admin.parLaporan) N.api.prefetch('laporan.data', admin.parLaporan());
    else if (/^#\/admin\/(beranda|paket|galeri|rental|bandara|template|pengaturan)$/.test(h)) N.api.prefetch('master.daftar', {});
  };
  admin.tampil = function (ctx) {
    if (ctx.seg[0] === 'login') return halamanMasuk(ctx);
    if (!N.api.adaSesi()) { N.pergi('#/login?tuju=' + encodeURIComponent(location.hash), true); return; }
    var r = ctx.seg[1] || '';
    if (!hal[r]) { N.pergi('#/admin', true); return; }
    document.title = 'Admin · NUA Tour & Travel';
    // wadah halaman selalu baru: isi dan pendengar halaman sebelumnya tidak ikut terbawa
    var lama = document.querySelector('.admin #utama');
    if (lama) { var segar = lama.cloneNode(false); segar.removeAttribute('class'); lama.parentNode.replaceChild(segar, lama); }
    hal[r](ctx);
  };
  admin.pramuat = pramuat;
})();
