/* NUA — lapisan data: POST text/plain, cache SWR, batch per tik, dedupe, sesi (pola gas-scale-turbo2). */
(function () {
  'use strict';
  var N = window.N, CFG = window.NUA_CONFIG || {};
  var DEMO = !CFG.GAS_URL, SEGAR_MS = 30000;
  var token = N.lokal.ambil('nua.token') || null;
  var zaman = 0;                       // naik setiap ada tulis: data lama tidak boleh tampil lagi
  var cache = {}, terbang = {}, antre = [], terjadwal = false, mintaLogin = null, penanganSesi = null;
  var TULIS_AMAN_ULANG = { SERVER_BUSY: 1 };

  function Galat(e) { var x = new Error(e.message || 'Terjadi kesalahan.'); x.code = e.code || 'SERVER'; x.fields = e.fields || null; x.info = e.info || null; return x; }
  function kunci(a, p) { return a + '|' + N.stabil(p || {}); }

  /* ---------- muat awal dari penyimpanan (muat ulang tanpa menunggu) ---------- */
  (function () {
    var pub = N.lokal.ambil('nua.publik');
    if (pub && pub.demo === DEMO && pub.d && pub.d.usaha) cache[kunci('publik.data', {})] = { d: pub.d, t: 0, z: 0 };
    var s = token ? N.sesi.ambil('nua.cache') : null;
    if (s && s.demo === DEMO) Object.keys(s.isi).forEach(function (k) { if (!cache[k]) cache[k] = { d: s.isi[k], t: 0, z: 0 }; });
  })();
  var rekam = N.tunda(function () {
    if (!token) { N.sesi.hapus('nua.cache'); return; }
    var isi = {}, besar = 0;
    Object.keys(cache).forEach(function (k) {
      if (cache[k].z !== zaman || k.indexOf('publik.') === 0 || k.indexOf('dokumen.unduh') === 0) return;
      var s = JSON.stringify(cache[k].d).length; if (besar + s > 1200000) return; besar += s; isi[k] = cache[k].d;
    });
    N.sesi.simpan('nua.cache', { demo: DEMO, isi: isi });
  }, 300);
  function taruh(a, p, d, z) {
    z = z === undefined ? zaman : z;
    cache[kunci(a, p)] = { d: d, t: Date.now(), z: z };
    if (a === 'publik.data' && z === zaman) N.lokal.simpan('nua.publik', { demo: DEMO, d: d });
    if (a.indexOf('publik.') !== 0) rekam();
  }
  function batalkanSemua() { zaman++; N.lokal.hapus('nua.publik'); N.sesi.hapus('nua.cache'); }

  /* ---------- transport ---------- */
  var demoSiap = null;
  function muatSkrip(src) {
    return new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { s.remove(); gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); });
  }
  function demo() {
    if (!demoSiap) demoSiap = muatSkrip('js/demo/gas-sim.js').then(function () { return muatSkrip('js/demo/server.js'); }).then(function () { return window.NuaDemo(); })
      .catch(function (e) { demoSiap = null; throw e; });
    return demoSiap;
  }
  function transport(badan, batasMs) {
    if (DEMO) return demo().then(function (srv) { return new Promise(function (ok) { setTimeout(function () { ok(srv.kirim(badan)); }, window.NUA_LATENSI || 10); }); })
      .catch(function (e) { console.error(e); throw Galat({ code: 'JARINGAN', message: 'Mode Demo gagal dijalankan. Muat ulang halaman.' }); });
    var ac = window.AbortController ? new AbortController() : null, t = ac ? setTimeout(function () { ac.abort(); }, batasMs) : null;
    return fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(badan), signal: ac ? ac.signal : undefined, redirect: 'follow' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { clearTimeout(t); return j; }, function (e) {
        clearTimeout(t);
        throw Galat({ code: 'JARINGAN', message: e && e.name === 'AbortError' ? 'Server terlalu lama merespons.' : (navigator.onLine === false ? 'Tidak ada koneksi internet.' : 'Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.') });
      });
  }
  function tunggu(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function setToken(t) { token = t || null; if (token) N.lokal.simpan('nua.token', token); else N.lokal.hapus('nua.token'); }

  function loginUlang() {
    if (!mintaLogin) {
      mintaLogin = (penanganSesi ? penanganSesi() : Promise.reject(Galat({ code: 'AUTH_REQUIRED', message: 'Sesi berakhir.' })))
        .then(function (v) { mintaLogin = null; return v; }, function (e) { mintaLogin = null; throw e; });
    }
    return mintaLogin;
  }

  /** Satu aksi, dengan ulang otomatis. */
  function kirim(a, p, o) {
    o = o || {};
    var ulang = 0;
    function coba(sudahLogin) {
      var dipakai = token;
      return transport({ action: a, token: dipakai || '', payload: p || {} }, o.batas || 45000).then(function (r) {
        if (r.tokenBaru && token === dipakai) setToken(r.tokenBaru);
        if (r.ok) return r;
        if (r.error.code === 'AUTH_REQUIRED' && !sudahLogin && !o.diam) {
          if (token && token !== dipakai) return coba(true);
          return loginUlang().then(function () { return coba(true); });
        }
        if (TULIS_AMAN_ULANG[r.error.code] && ulang < 3) { ulang++; return tunggu(700 * ulang).then(function () { return coba(sudahLogin); }); }
        throw Galat(r.error);
      }, function (e) {
        if (o.baca && e.code === 'JARINGAN' && ulang < 2 && navigator.onLine !== false) { ulang++; return tunggu(600 * ulang).then(function () { return coba(sudahLogin); }); }
        throw e;
      });
    }
    return coba(false);
  }

  /* ---------- baca: digabung per tik ---------- */
  function kuras() {
    terjadwal = false;
    var bagian = antre.splice(0, 10);
    if (antre.length) jadwalkan();
    if (!bagian.length) return;
    if (bagian.length === 1) { var x = bagian[0]; kirim(x.a, x.p, { baca: true, diam: x.diam }).then(function (r) { x.ok(r.data); }, x.gagal); return; }
    var dipakai = token;
    kirim('batch', { calls: bagian.map(function (x) { return { action: x.a, payload: x.p }; }) }, { baca: true }).then(function (r) {
      if (r.tokenBaru && token === dipakai) setToken(r.tokenBaru);
      r.data.forEach(function (h, i) {
        var x = bagian[i];
        if (h.tokenBaru && token === dipakai) setToken(h.tokenBaru);
        if (h.ok) x.ok(h.data);
        else if (h.error.code === 'AUTH_REQUIRED' && !x.diam) kirim(x.a, x.p, { baca: true }).then(function (y) { x.ok(y.data); }, x.gagal);
        else x.gagal(Galat(h.error));
      });
    }, function (e) { bagian.forEach(function (x) { x.gagal(e); }); });
  }
  function jadwalkan() { if (!terjadwal) { terjadwal = true; setTimeout(kuras, 0); } }

  function ambil(a, p, o) {
    o = o || {}; p = p || {};
    var k = kunci(a, p), z = zaman, kt = k + '#' + z;
    if (terbang[kt]) {
      var ada = terbang[kt];
      if (o.diam || !ada.antrean.diam) return ada.janji;
      ada.antrean.diam = false;                      // pengguna kini menunggu: kalau prefetch sudah telanjur gagal sesi, ulangi dengan login
      return ada.janji.catch(function (e) { if (e.code === 'AUTH_REQUIRED') return ambil(a, p, o); throw e; });
    }
    var item = { a: a, p: o.segar ? Object.assign({ _segar: true }, p) : p, diam: !!o.diam };
    var janji = new Promise(function (ok, gagal) {
      item.ok = function (d) { delete terbang[kt]; taruh(a, p, d, z); ok(d); };
      item.gagal = function (e) { delete terbang[kt]; gagal(e); };
    });
    terbang[kt] = { janji: janji, antrean: item };
    antre.push(item); jadwalkan();
    return janji;
  }

  var api = {
    DEMO: DEMO,
    adaSesi: function () { return !!token; },
    aturPenanganSesi: function (f) { penanganSesi = f; },
    intip: function (a, p) { var c = cache[kunci(a, p)]; return c && c.z === zaman ? c.d : null; },
    taruh: taruh,
    /**
     * Tampilkan cache dulu, segarkan di latar.
     * cb.ada(data) dipanggil 1–2 kali; cb.galat(err) hanya bila tidak ada apa pun untuk ditampilkan.
     */
    lihat: function (a, p, cb, o) {
      o = o || {};
      var c = cache[kunci(a, p)], punya = c && c.z === zaman, tampil = null;
      if (punya) { tampil = N.stabil(c.d); cb.ada(c.d, { cache: true }); if (!o.segar && Date.now() - c.t < SEGAR_MS) return Promise.resolve(c.d); }
      return ambil(a, p, { segar: o.segar }).then(function (d) {
        if (tampil === null || N.stabil(d) !== tampil) cb.ada(d, { cache: false, pembaruan: tampil !== null });
        else if (cb.sama) cb.sama();
        return d;
      }, function (e) {
        if (!punya) { if (cb.galat) cb.galat(e); } else if (cb.basi) cb.basi(e);
        return null;
      });
    },
    ambil: function (a, p, o) { var c = cache[kunci(a, p)]; if (!(o && o.segar) && c && c.z === zaman && Date.now() - c.t < SEGAR_MS) return Promise.resolve(c.d); return ambil(a, p, o); },
    prefetch: function (a, p) {
      var c = cache[kunci(a, p)];
      if (c && c.z === zaman && Date.now() - c.t < SEGAR_MS) return;
      if (a.indexOf('publik.') !== 0 && !token) return;
      ambil(a, p, { diam: true }).catch(function () { });
    },
    /** Aksi tulis. o.sesudah = [[aksi, payload]] diambil dalam eksekusi yang sama. */
    tulis: function (a, p, o) {
      o = o || {};
      var badan = Object.assign({}, p || {});
      if (o.sesudah && o.sesudah.length) badan._sesudah = o.sesudah;
      return kirim(a, badan, { batas: o.batas }).then(function (r) {
        batalkanSemua();
        if (r.data && r.data.token) setToken(r.data.token);
        (o.sesudah || []).forEach(function (s, i) { var h = r.sesudah && r.sesudah[i]; if (h && h.ok) taruh(s[0], s[1], h.data); });
        return r.data;
      }, function (e) {
        // jaringan putus: server mungkin sudah menulis; anggap cache basi
        if (e.code === 'JARINGAN' || e.code === 'KONFLIK' || e.code === 'SERVER' || e.code === 'SUDAH_TERCATAT') batalkanSemua();
        throw e;
      });
    },
    baca: function (a, p) { return kirim(a, p, { baca: true }).then(function (r) { return r.data; }); },
    login: function (sandi) {
      var sesudah = [['dasbor.data', {}], ['master.daftar', {}]];
      return kirim('auth.login', { sandi: sandi, _sesudah: sesudah }, { diam: true }).then(function (r) {
        setToken(r.data.token); batalkanSemua();
        sesudah.forEach(function (s, i) { var h = r.sesudah && r.sesudah[i]; if (h && h.ok) taruh(s[0], s[1], h.data); });
        return r.data;
      });
    },
    keluar: function () {
      var t = token;
      var p = t ? transport({ action: 'auth.keluar', token: t, payload: {} }, 15000).catch(function () { }) : Promise.resolve();
      api.lupakan();
      return p;
    },
    lupakan: function () { setToken(null); Object.keys(cache).forEach(function (k) { if (k.indexOf('publik.') !== 0) delete cache[k]; }); N.sesi.hapus('nua.cache'); },
    setToken: setToken,
    siapkan: function () { if (DEMO) demo().catch(function () { }); },
    infoDemo: function () { return DEMO ? demo() : Promise.resolve(null); }
  };
  N.api = api;
})();
