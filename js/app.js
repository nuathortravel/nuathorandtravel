/* NUA — perute SPA, penjaga perubahan, pemasangan PWA, dan penyalaan aplikasi. */
(function () {
  'use strict';
  var N = window.N, ui = N.ui;
  var urutan = 0, idKini = null, idBaru = Date.now(), posisi = {}, hashKini = '', bertanya = false;

  /* ---------- alamat ---------- */
  function urai(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  N.ruteKini = function () {
    var h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?'), q = {};
    var jalur = i < 0 ? h : h.slice(0, i);
    (i < 0 ? '' : h.slice(i + 1)).split('&').forEach(function (p) {
      if (!p) return;
      var j = p.indexOf('=');
      q[urai(j < 0 ? p : p.slice(0, j))] = j < 0 ? '' : urai(p.slice(j + 1));
    });
    return { seg: jalur.split('/').filter(Boolean).map(urai), q: q };
  };
  N.pergi = function (hash, ganti) {
    if (location.hash === hash || (hash === '#/' && !location.hash)) { gambar(); return; }
    if (ganti) location.replace(hash); else location.hash = hash;
  };
  /** Ubah alamat tanpa menggambar ulang (mis. pesanan baru yang sudah mendapat ID). */
  N.gantiURL = function (hash) { history.replaceState(history.state, '', hash); hashKini = location.hash; };

  /* ---------- gambar halaman ---------- */
  function gambar() {
    var r = N.ruteKini(), publik = r.seg[0] !== 'admin' && r.seg[0] !== 'login', nomor = ++urutan;
    ui.tutupSemua(true);
    N.anim.mode(publik);
    document.documentElement.classList.toggle('mode-admin', !publik);
    document.documentElement.classList.remove('papan');
    var ctx = { seg: r.seg, q: r.q, hidup: function () { return nomor === urutan; } };
    try { if (publik) N.publik.tampil(ctx); else N.admin.tampil(ctx); }
    catch (e) {
      console.error(e);
      var m = document.getElementById('utama') || document.getElementById('app');
      m.innerHTML = ui.gagalMuat({ message: 'Halaman ini gagal ditampilkan. Coba muat ulang.' });
    }
  }

  window.addEventListener('hashchange', function () {
    var baru = location.hash;
    if (baru && baru.indexOf('#/') !== 0) {            // jangkar di dalam halaman, bukan rute
      history.replaceState(history.state, '', hashKini || '#/');
      var t = document.getElementById(baru.slice(1)); if (t) t.scrollIntoView();
      return;
    }
    if (baru === hashKini) return;
    var alasan = N.jaga ? N.jaga() : '';
    if (alasan) {
      var tujuan = baru;
      history.replaceState({ nua: idKini }, '', hashKini || '#/');
      if (bertanya) return;
      bertanya = true;
      ui.konfirmasi({ judul: 'Tinggalkan halaman?', pesan: alasan + ' Perubahan itu akan hilang.', ya: 'Tinggalkan', tidak: 'Tetap di sini', bahaya: true }).then(function (ya) {
        bertanya = false;
        if (ya) { N.jaga = null; N.pergi(tujuan); }
      });
      return;
    }
    N.jaga = null;
    ui.tutupSemua(true);                                  // sebelum membaca posisi gulir
    posisi[idKini] = window.pageYOffset;
    var st = history.state, kembali = !!(st && st.nua);
    if (kembali) idKini = st.nua; else { idKini = ++idBaru; history.replaceState({ nua: idKini }, '', location.href); }
    hashKini = location.hash;
    gambar();
    var y = kembali ? posisi[idKini] || 0 : 0;
    if (!y) N.anim.keAtas(); else { N.anim.ke(y); requestAnimationFrame(function () { N.anim.ke(y); }); }
  });

  window.addEventListener('beforeunload', function (ev) { if (N.jaga && N.jaga()) { ev.preventDefault(); ev.returnValue = ''; } });

  N.aksi['muat-ulang'] = function () { gambar(); };

  /* ---------- ambil lebih dulu saat kursor/jari mendekat ---------- */
  function niat(ev) {
    var a = ev.target.closest ? ev.target.closest('a[href^="#/"]') : null;
    if (!a) return;
    if (/^#\/admin/.test(a.getAttribute('href'))) N.admin.pramuatTautan(a); else N.api.prefetch('publik.data', {});
  }
  document.addEventListener('pointerover', niat, { passive: true });
  document.addEventListener('touchstart', niat, { passive: true });
  document.addEventListener('focusin', niat);

  /* ---------- koneksi ---------- */
  window.addEventListener('offline', function () { ui.toast('Anda sedang luring. Data tersimpan masih bisa dilihat.', 'info'); });
  window.addEventListener('online', function () { ui.toast('Tersambung kembali.', 'sukses'); });

  /* ---------- pasang di HP ---------- */
  var tawaran = null;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function mandiri() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  N.bisaPasang = function () { return !mandiri() && (!!tawaran || ios); };
  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault(); tawaran = ev;
    if (location.hash === '#/admin/lainnya') gambar();
  });
  window.addEventListener('appinstalled', function () { tawaran = null; ui.toast('Aplikasi terpasang.', 'sukses'); });
  N.aksi['pasang'] = function () {
    ui.tutupSemua(true);
    if (tawaran) { var t = tawaran; tawaran = null; t.prompt(); return; }
    ui.lapisan({ judul: 'Pasang di layar utama', kelas: 'sempit', html: ios ? '<ol class="langkah"><li>Buka situs ini di <strong>Safari</strong>.</li><li>Ketuk tombol <strong>Bagikan</strong> (kotak dengan panah ke atas).</li><li>Pilih <strong>Tambah ke Layar Utama</strong>, lalu <strong>Tambah</strong>.</li></ol>' : '<p>Buka menu peramban, lalu pilih <strong>Pasang aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</p>', kaki: '<button type="button" class="btn emas" data-tutup>Mengerti</button>' });
  };

  /* ---------- service worker ---------- */
  var mintaGanti = false;
  function tawarkanVersi(pekerja) {
    if (document.getElementById('pembaruan')) return;
    var b = document.createElement('div');
    b.id = 'pembaruan'; b.className = 'pembaruan'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>Versi baru siap dipakai.</span><button type="button" class="btn emas kecil" data-ya>Muat ulang</button><button type="button" class="btn-ikon" data-tidak aria-label="Nanti">' + N.ikon('tutup') + '</button>';
    b.querySelector('[data-ya]').onclick = function () { mintaGanti = true; b.remove(); pekerja.postMessage('ganti-versi'); };
    b.querySelector('[data-tidak]').onclick = function () { b.remove(); };
    document.body.appendChild(b);
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    var sudahMuat = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (mintaGanti && !sudahMuat) { sudahMuat = true; location.reload(); } });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        if (!reg) return;
        if (reg.waiting && navigator.serviceWorker.controller) tawarkanVersi(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (w) w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) tawarkanVersi(w); });
        });
      }).catch(function (e) { console.warn('service worker tidak aktif:', e && e.message); });
    });
  }

  /* ---------- nyalakan ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash && location.hash.indexOf('#/') !== 0) history.replaceState(null, '', '#/');
  idKini = history.state && history.state.nua ? history.state.nua : ++idBaru;
  history.replaceState({ nua: idKini }, '', location.href);
  hashKini = location.hash;
  gambar();
  N.anim.mulai();
  if (N.api.adaSesi() && /^#\/admin/.test(location.hash)) N.admin.pramuat();
  if (N.api.DEMO) setTimeout(N.api.siapkan, 50);
})();
