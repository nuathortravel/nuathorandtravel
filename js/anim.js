/*
 * NUA — animasi. Prinsip: konten selalu terlihat bila apa pun gagal.
 * Dasar: IntersectionObserver + Web Animations API (bawaan peramban).
 * Pustaka GSAP / ScrollTrigger / Motion / Lenis hanya penyempurna: dimuat belakangan dari CDN, versi dikunci.
 */
(function () {
  'use strict';
  var N = window.N, CFG = window.NUA_CONFIG || {};
  var CDN = 'https://cdn.jsdelivr.net/npm/';
  var PUSTAKA = {
    gsap: CDN + 'gsap@3.13.0/dist/gsap.min.js',
    st: CDN + 'gsap@3.13.0/dist/ScrollTrigger.min.js',
    motion: CDN + 'motion@12.23.26/dist/motion.js',
    lenis: CDN + 'lenis@1.3.23/dist/lenis.min.js'
  };
  var kurangi = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var halus = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  var pengamat = null, pemicu = [], lenis = null, putaran = null, detik = null, modePublik = false, ditahan = 0, penjaga = null;

  function boleh() { return !kurangi.matches && !!window.IntersectionObserver && !!Element.prototype.animate; }
  function aman(fn) { try { return fn(); } catch (e) { console.warn('animasi dilewati:', e && e.message); return null; } }

  function skrip(src) {
    return new Promise(function (ok) {
      var s = document.createElement('script'), selesai = false;
      function akhir(v) { if (!selesai) { selesai = true; ok(v); } }
      s.src = src; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = function () { akhir(true); }; s.onerror = function () { s.remove(); akhir(false); };
      setTimeout(function () { akhir(false); }, 8000);
      document.head.appendChild(s);
    });
  }
  function muatPustaka() {
    if (CFG.ANIMASI === false || kurangi.matches) return;
    skrip(PUSTAKA.gsap).then(function (a) { return a ? skrip(PUSTAKA.st) : false; }).then(function (b) {
      if (b) aman(function () { window.gsap.registerPlugin(window.ScrollTrigger); });
      return skrip(PUSTAKA.motion);
    }).then(function () { return halus.matches ? skrip(PUSTAKA.lenis) : false; }).then(function () {
      aturLenis();
      var hero = document.querySelector('[data-paralaks]');
      if (hero) paralaks(hero);
    });
  }

  /* ---------- Lenis: hanya desktop (penunjuk halus), hanya halaman publik ---------- */
  function aturLenis() {
    var perlu = modePublik && !!window.Lenis && halus.matches && !kurangi.matches && CFG.ANIMASI !== false;
    if (perlu && !lenis) aman(function () {
      lenis = new window.Lenis({ autoRaf: false, lerp: 0.12 });
      if (window.gsap && window.ScrollTrigger) {
        lenis.on('scroll', window.ScrollTrigger.update);
        detik = function (t) { if (lenis) lenis.raf(t * 1000); };
        window.gsap.ticker.add(detik); window.gsap.ticker.lagSmoothing(0);
      } else {
        var jalan = function (t) { if (!lenis) return; lenis.raf(t); putaran = requestAnimationFrame(jalan); };
        putaran = requestAnimationFrame(jalan);
      }
      if (ditahan > 0) lenis.stop();
    });
    else if (!perlu && lenis) aman(function () {
      if (detik && window.gsap) window.gsap.ticker.remove(detik);
      if (putaran) cancelAnimationFrame(putaran);
      detik = putaran = null; lenis.destroy(); lenis = null;
    });
  }

  /* ---------- muncul saat digulir ---------- */
  function tampilkan(el, urut) {
    if (!el.classList.contains('akan-muncul')) return;
    el.classList.remove('akan-muncul');
    var tunda = Math.min(urut, 6) * 0.07;
    var ok = window.gsap && aman(function () { window.gsap.fromTo(el, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.7, delay: tunda, ease: 'power3.out', clearProps: 'opacity,transform' }); return true; });
    if (!ok) aman(function () { el.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: tunda * 1000, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }); });
  }
  function pecahJudul(h) {
    if (h.dataset.pecah) return;
    var teks = h.textContent.trim(); if (!teks) return;
    h.dataset.pecah = '1';
    h.setAttribute('aria-label', teks);
    h.textContent = '';
    teks.split(/\s+/).forEach(function (kata, i) {
      var luar = document.createElement('span'), dalam = document.createElement('span');
      luar.className = 'kata'; luar.setAttribute('aria-hidden', 'true'); dalam.textContent = kata; luar.appendChild(dalam);
      if (i) h.appendChild(document.createTextNode(' '));
      h.appendChild(luar);
    });
    var bagian = h.querySelectorAll('.kata > span');
    var ok = window.gsap && aman(function () { window.gsap.fromTo(bagian, { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: 'power3.out', stagger: 0.05, clearProps: 'transform' }); return true; });
    if (!ok) Array.prototype.forEach.call(bagian, function (s, i) { aman(function () { s.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 750, delay: i * 55, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }); }); });
  }
  function paralaks(hero) {
    if (!window.gsap || !window.ScrollTrigger || !halus.matches || kurangi.matches || hero.dataset.terpasang) return;
    var img = hero.querySelector('img'); if (!img) return;
    hero.dataset.terpasang = '1';
    aman(function () {
      var t = window.gsap.fromTo(img, { yPercent: 0, scale: 1.08 }, { yPercent: 6, scale: 1.08, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top+=80', end: 'bottom top', scrub: true } });
      pemicu.push(t);
    });
  }
  function bersih() {
    if (pengamat) { pengamat.disconnect(); pengamat = null; }
    clearTimeout(penjaga);
    pemicu.forEach(function (t) { aman(function () { if (t.scrollTrigger) t.scrollTrigger.kill(); t.kill(); }); });
    pemicu = [];
  }

  /** Dipanggil setelah halaman publik digambar. */
  function halaman(akar) {
    bersih();
    if (!boleh()) return;
    pengamat = new IntersectionObserver(function (entri) {
      var n = 0;
      entri.forEach(function (e) { if (e.isIntersecting) { pengamat.unobserve(e.target); tampilkan(e.target, n++); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    Array.prototype.forEach.call(akar.querySelectorAll('[data-muncul]'), function (el) { el.classList.add('akan-muncul'); pengamat.observe(el); });
    Array.prototype.forEach.call(akar.querySelectorAll('[data-judul]'), pecahJudul);
    var hero = akar.querySelector('[data-paralaks]'); if (hero) paralaks(hero);
    // pengaman: apa pun yang sudah berada di layar tidak boleh tetap tersembunyi
    penjaga = setTimeout(function jaga() {
      var sisa = akar.querySelectorAll('.akan-muncul');
      Array.prototype.forEach.call(sisa, function (el) { var r = el.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) el.classList.remove('akan-muncul'); });
      if (sisa.length) penjaga = setTimeout(jaga, 1200);
    }, 1200);
  }

  var segarkan = N.tunda(function () { if (window.ScrollTrigger) aman(function () { window.ScrollTrigger.refresh(); }); if (lenis) aman(function () { lenis.resize(); }); }, 200);

  N.anim = {
    mulai: function () {
      var jalan = function () { if (window.requestIdleCallback) window.requestIdleCallback(muatPustaka, { timeout: 2500 }); else setTimeout(muatPustaka, 600); };
      if (document.readyState === 'complete') jalan(); else window.addEventListener('load', jalan);
    },
    mode: function (publik) { modePublik = publik; if (!publik) bersih(); aturLenis(); },
    halaman: halaman,
    bersih: bersih,
    segarkan: segarkan,
    tahan: function () { ditahan++; if (lenis) aman(function () { lenis.stop(); }); },
    lepas: function () { ditahan = Math.max(0, ditahan - 1); if (!ditahan && lenis) aman(function () { lenis.start(); }); },
    keAtas: function () { this.ke(0); },
    /** Lompat ke posisi gulir; Lenis ikut diselaraskan agar gerak yang sedang berjalan tidak menimpanya. */
    ke: function (y) {
      if (lenis) aman(function () { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); });
      window.scrollTo(0, y);
    },
    /** Animasi masuk komponen (lembar, laci, lampu kotak). */
    masuk: function (el, arah) {
      if (!el || kurangi.matches || !Element.prototype.animate) return;
      var dari = arah === 'kanan' ? { x: 40, y: 0 } : arah === 'tengah' ? { x: 0, y: 12 } : { x: 0, y: 36 };
      var ok = window.Motion && window.Motion.animate && aman(function () { window.Motion.animate(el, { opacity: [0, 1], x: [dari.x, 0], y: [dari.y, 0] }, { duration: 0.28, ease: [0.22, 1, 0.36, 1] }); return true; });
      if (!ok) aman(function () { el.animate([{ opacity: 0, transform: 'translate(' + dari.x + 'px,' + dari.y + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' }); });
    },
    /** Penghitung angka (dasbor). Nilai akhir selalu persis. */
    hitung: function (el, nilai, format) {
      var akhir = format(nilai);
      el.textContent = akhir;
      if (kurangi.matches || !nilai || !window.requestAnimationFrame) return;
      var mulai = null, lama = 600;
      function langkah(t) {
        if (!el.isConnected) return;
        if (mulai === null) mulai = t;
        var k = Math.min(1, (t - mulai) / lama), e = 1 - Math.pow(1 - k, 3);
        el.textContent = k >= 1 ? akhir : format(Math.round(nilai * e));
        if (k < 1) requestAnimationFrame(langkah);
      }
      var ok = window.Motion && window.Motion.animate && aman(function () { window.Motion.animate(0, nilai, { duration: 0.6, ease: 'easeOut', onUpdate: function (v) { el.textContent = format(Math.round(v)); }, onComplete: function () { el.textContent = akhir; } }); return true; });
      if (!ok) requestAnimationFrame(langkah);
      setTimeout(function () { if (el.isConnected) el.textContent = akhir; }, lama + 400);
    }
  };
})();
