/* NUA — komponen antarmuka: aksi terdelegasi, lapisan (modal/laci/lampu), notifikasi, formulir, gambar. */
(function () {
  'use strict';
  var N = window.N, E = N.esc;
  var ui = N.ui = {};
  N.aksi = {};

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    var f = N.aksi[el.getAttribute('data-act')];
    if (!f) return;
    if (el.tagName === 'BUTTON' || el.getAttribute('href') === '#') ev.preventDefault();
    f(el, ev);
  });

  /* ---------- notifikasi ---------- */
  ui.toast = function (pesan, jenis) {
    var w = document.getElementById('toast');
    var t = document.createElement('div');
    t.className = 'toast ' + (jenis || 'info');
    t.innerHTML = N.ikon(jenis === 'galat' ? 'awas' : jenis === 'sukses' ? 'centang' : 'info') + '<span></span>';
    t.lastChild.textContent = pesan;
    while (w.children.length > 2) w.removeChild(w.firstChild);
    w.appendChild(t);
    var hapus = function () { if (t.parentNode) t.parentNode.removeChild(t); };
    t.addEventListener('click', hapus);
    setTimeout(hapus, jenis === 'galat' ? 6500 : 3500);
  };
  ui.galat = function (e) { ui.toast((e && e.message) || 'Terjadi kesalahan.', 'galat'); };

  /* ---------- lapisan ---------- */
  var tumpuk = [], posisiGulir = 0, nomorLapis = 0;
  function kunciGulir() {
    if (tumpuk.length !== 1) return;
    posisiGulir = window.pageYOffset;
    var lebarBilah = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.top = -posisiGulir + 'px';
    if (lebarBilah > 0) document.body.style.paddingRight = lebarBilah + 'px';
    document.documentElement.classList.add('terkunci');
    N.anim.tahan();
  }
  function bukaGulir() {
    if (tumpuk.length) return;
    document.documentElement.classList.remove('terkunci');
    document.body.style.top = ''; document.body.style.paddingRight = '';
    window.scrollTo(0, posisiGulir);
    N.anim.lepas();
  }
  function aturInert() {
    var app = document.getElementById('app');
    if (tumpuk.length) app.setAttribute('inert', ''); else app.removeAttribute('inert');
    tumpuk.forEach(function (l, i) { if (i < tumpuk.length - 1) l.el.setAttribute('inert', ''); else l.el.removeAttribute('inert'); });
  }
  var FOKUS = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),iframe,video[controls],[tabindex]:not([tabindex="-1"])';

  ui.lapisan = function (o) {
    var id = 'lapis' + (++nomorLapis), jenis = o.jenis || 'lembar';
    var el = document.createElement('div');
    el.className = 'lapis ' + jenis + (o.kelas ? ' ' + o.kelas : '');
    el.innerHTML = '<div class="lapis-latar"></div>' +
      '<div class="lapis-panel" role="dialog" aria-modal="true" aria-labelledby="' + id + 'j" tabindex="-1">' +
      '<header class="lapis-kepala"><h2 id="' + id + 'j"></h2>' +
      (o.wajib ? '' : '<button type="button" class="btn-ikon" data-tutup aria-label="Tutup">' + N.ikon('tutup') + '</button>') + '</header>' +
      '<div class="lapis-isi" data-lenis-prevent></div>' + (o.kaki ? '<footer class="lapis-kaki"></footer>' : '') + '</div>';
    el.querySelector('h2').textContent = o.judul || '';
    var isi = el.querySelector('.lapis-isi'); isi.innerHTML = o.html || '';
    if (o.kaki) el.querySelector('.lapis-kaki').innerHTML = o.kaki;
    var asal = document.activeElement, ditutup = false;
    var l = {
      el: el, isi: isi, panel: el.querySelector('.lapis-panel'), wajib: !!o.wajib,
      tutup: function (hasil) {
        if (ditutup) return; ditutup = true;
        var i = tumpuk.indexOf(l); if (i >= 0) tumpuk.splice(i, 1);
        el.remove(); aturInert(); bukaGulir();
        if (asal && asal.isConnected && asal.focus) { try { asal.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
        if (o.onTutup) o.onTutup(hasil);
      }
    };
    el.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-tutup]')) { ev.preventDefault(); l.tutup(); }
      else if (ev.target.classList.contains('lapis-latar') && !o.wajib && !o.tahanLatar) l.tutup();
    });
    document.body.appendChild(el);
    tumpuk.push(l); kunciGulir(); aturInert();
    try { (o.fokus ? el.querySelector(o.fokus) : l.panel).focus({ preventScroll: true }); } catch (e) { /* abaikan */ }
    N.anim.masuk(l.panel, jenis === 'laci' ? 'kanan' : jenis === 'lembar' ? 'bawah' : 'tengah');
    return l;
  };
  ui.tutupSemua = function (kecualiWajib) { tumpuk.slice().reverse().forEach(function (l) { if (!(kecualiWajib && l.wajib)) l.tutup(); }); };
  ui.adaLapisan = function () { return tumpuk.length > 0; };
  document.addEventListener('keydown', function (ev) {
    if (!tumpuk.length) return;
    var l = tumpuk[tumpuk.length - 1];
    if (ev.key === 'Escape' && !l.wajib) { ev.preventDefault(); l.tutup(); return; }
    if (ev.key === 'Tab') {
      var f = Array.prototype.filter.call(l.panel.querySelectorAll(FOKUS), function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var a = f[0], z = f[f.length - 1], kini = document.activeElement;
      if (ev.shiftKey && (kini === a || kini === l.panel)) { ev.preventDefault(); z.focus(); }
      else if (!ev.shiftKey && kini === z) { ev.preventDefault(); a.focus(); }
    }
  });

  ui.konfirmasi = function (o) {
    return new Promise(function (ok) {
      var daftar = o.daftar && o.daftar.length ? '<ul class="daftar-awas">' + o.daftar.map(function (d) { return '<li class="' + E(d.tingkat || 'awas') + '">' + N.ikon('awas') + '<span>' + E(d.teks || d) + '</span></li>'; }).join('') + '</ul>' : '';
      var l = ui.lapisan({
        judul: o.judul, jenis: 'lembar', kelas: 'sempit', tahanLatar: true,
        html: (o.pesan ? '<p>' + E(o.pesan) + '</p>' : '') + daftar,
        kaki: '<button type="button" class="btn garis" data-tutup>' + E(o.tidak || 'Batal') + '</button><button type="button" class="btn ' + (o.bahaya ? 'bahaya' : 'emas') + '" data-ya>' + E(o.ya || 'Lanjutkan') + '</button>',
        onTutup: function (h) { ok(h === true); }
      });
      l.el.querySelector('[data-ya]').addEventListener('click', function () { l.tutup(true); });
    });
  };
  ui.tanya = function (o) {
    return new Promise(function (ok) {
      var l = ui.lapisan({
        judul: o.judul, kelas: 'sempit', tahanLatar: true, fokus: 'input',
        html: '<form>' + ui.f.teks({ nama: 'jawab', label: o.label, nilai: o.nilai || '', maks: 120 }) + '<button type="submit" hidden></button></form>',
        kaki: '<button type="button" class="btn garis" data-tutup>Batal</button><button type="button" class="btn emas" data-ya>' + E(o.ya || 'Simpan') + '</button>',
        onTutup: function (h) { ok(typeof h === 'string' ? h : null); }
      });
      function kirim(ev) {
        if (ev) ev.preventDefault();
        var v = l.isi.querySelector('input').value.trim();
        if (!v) { ui.tunjukGalat(l.isi, { jawab: 'Wajib diisi.' }); return; }
        l.tutup(v);
      }
      l.el.querySelector('[data-ya]').addEventListener('click', kirim);
      l.isi.querySelector('form').addEventListener('submit', kirim);
    });
  };

  /** Nonaktifkan tombol selama proses; kembalikan fungsi pemulih. */
  ui.sibuk = function (btn, teks) {
    if (!btn) return function () { };
    var lama = btn.innerHTML;
    btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '<span class="putar-muat" aria-hidden="true"></span><span>' + E(teks || 'Memproses…') + '</span>';
    return function () { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = lama; };
  };

  /* ---------- gambar tahan galat ---------- */
  ui.gambar = function (src, alt, o) {
    o = o || {};
    var kelas = 'bingkai ' + (o.rasio || 'r43') + (o.kelas ? ' ' + o.kelas : '');
    if (!src) return '<span class="' + kelas + ' kosong">' + N.ikon('foto') + '</span>';
    var fokus = /^\d{1,3}% \d{1,3}%$/.test(o.fokus || '') ? o.fokus : '50% 50%';
    return '<span class="' + kelas + ' muat">' + N.ikon('foto') + '<img data-g src="' + E(src) + '" alt="' + E(alt || '') + '" width="' + (o.w || 800) + '" height="' + (o.h || 600) + '" ' +
      (o.segera ? 'fetchpriority="high" ' : 'loading="lazy" ') + 'decoding="async" referrerpolicy="no-referrer" style="object-position:' + fokus + '"></span>';
  };
  function statusGambar(ev, gagal) {
    var t = ev.target;
    if (!t || t.tagName !== 'IMG' || !t.hasAttribute('data-g')) return;
    var b = t.parentNode;
    b.classList.remove('muat');
    if (gagal) { b.classList.add('kosong'); t.remove(); } else b.classList.add('siap');
    N.anim.segarkan();
  }
  document.addEventListener('load', function (ev) { statusGambar(ev, false); }, true);
  document.addEventListener('error', function (ev) { statusGambar(ev, true); }, true);

  /* ---------- keadaan kosong, kerangka, galat ---------- */
  ui.kosong = function (ikon, judul, teks, tombol) {
    return '<div class="hampa">' + N.ikon(ikon) + '<h3>' + E(judul) + '</h3>' + (teks ? '<p>' + E(teks) + '</p>' : '') + (tombol || '') + '</div>';
  };
  ui.kerangka = function (jenis, n) {
    var a = [];
    for (var i = 0; i < (n || 3); i++) a.push(jenis === 'kartu' ? '<div class="kartu sk-kartu"><div class="sk sk-gambar"></div><div class="sk-isi"><div class="sk sk-garis w60"></div><div class="sk sk-garis"></div></div></div>' : '<div class="kartu sk-baris"><div class="sk sk-garis w60"></div><div class="sk sk-garis w90"></div><div class="sk sk-garis w40"></div></div>');
    return '<div class="' + (jenis === 'kartu' ? 'kisi' : 'tumpuk') + '" aria-busy="true" aria-label="Memuat">' + a.join('') + '</div>';
  };
  ui.gagalMuat = function (e, act) {
    return ui.kosong('awas', 'Data belum bisa dimuat', (e && e.message) || 'Periksa koneksi lalu coba lagi.', '<button type="button" class="btn emas" data-act="' + E(act || 'muat-ulang') + '">' + N.ikon('segar') + '<span>Coba lagi</span></button>');
  };

  /* ---------- formulir ---------- */
  var nomorMedan = 0;
  function medan(o, kontrol, id) {
    return '<div class="medan' + (o.kelas ? ' ' + o.kelas : '') + '">' + (o.label ? '<label for="' + id + '">' + E(o.label) + (o.wajib ? ' <span class="wajib" aria-hidden="true">*</span>' : '') + '</label>' : '') + kontrol +
      (o.bantu ? '<p class="bantu">' + E(o.bantu) + '</p>' : '') + '<p class="galat" data-g="' + E(o.nama) + '" role="alert"></p></div>';
  }
  function atribut(o, id, tipe) {
    return 'id="' + id + '" name="' + E(o.nama) + '" data-f="' + E(o.nama) + '" data-t="' + tipe + '"' + (o.wajib ? ' aria-required="true"' : '') + (o.mati ? ' disabled' : '') +
      (o.contoh ? ' placeholder="' + E(o.contoh) + '"' : '') + (o.label ? '' : ' aria-label="' + E(o.aria || o.nama) + '"');
  }
  function idMedan() { return 'm' + (++nomorMedan); }
  function nilaiAngka(v) { return v === '' || v === null || v === undefined || isNaN(Number(v)) ? '' : N.angka(Number(v)); }
  ui.f = {
    teks: function (o) { var id = idMedan(); return medan(o, '<input type="' + (o.jenis || 'text') + '" ' + atribut(o, id, 'teks') + ' value="' + E(o.nilai) + '"' + (o.maks ? ' maxlength="' + o.maks + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + ' autocomplete="' + (o.auto || 'off') + '">', id); },
    area: function (o) { var id = idMedan(); return medan(o, '<textarea ' + atribut(o, id, 'teks') + ' rows="' + (o.baris || 3) + '"' + (o.maks ? ' maxlength="' + o.maks + '"' : '') + '>' + E(o.nilai) + '</textarea>', id); },
    uang: function (o) { var id = idMedan(); return medan(o, '<span class="berawalan"><span aria-hidden="true">Rp</span><input type="text" inputmode="numeric" ' + atribut(o, id, 'uang') + ' value="' + nilaiAngka(o.nilai) + '" maxlength="18" autocomplete="off"></span>', id); },
    angka: function (o) { var id = idMedan(); return medan(o, '<input type="text" inputmode="numeric" ' + atribut(o, id, 'int') + ' value="' + (o.nilai === '' || o.nilai === null || o.nilai === undefined ? '' : E(o.nilai)) + '" maxlength="7" autocomplete="off">', id); },
    pilih: function (o) {
      var id = idMedan();
      var opsi = o.opsi.map(function (p) { var v = Array.isArray(p) ? p[0] : p, t = Array.isArray(p) ? p[1] : p; return '<option value="' + E(v) + '"' + (String(v) === String(o.nilai === null || o.nilai === undefined ? '' : o.nilai) ? ' selected' : '') + '>' + E(t) + '</option>'; }).join('');
      return medan(o, '<select ' + atribut(o, id, 'teks') + '>' + opsi + '</select>', id);
    },
    tanggal: function (o) { var id = idMedan(); return medan(o, '<input type="date" ' + atribut(o, id, 'teks') + ' value="' + E(o.nilai) + '" min="2000-01-01" max="2100-12-31">', id); },
    jam: function (o) { var id = idMedan(); return medan(o, '<input type="time" ' + atribut(o, id, 'teks') + ' value="' + E(o.nilai) + '">', id); },
    cek: function (o) { var id = idMedan(); return '<div class="medan cek' + (o.kelas ? ' ' + o.kelas : '') + '"><label for="' + id + '"><input type="checkbox" ' + atribut(o, id, 'cek') + (o.nilai ? ' checked' : '') + '><span>' + E(o.label) + '</span></label>' + (o.bantu ? '<p class="bantu">' + E(o.bantu) + '</p>' : '') + '<p class="galat" data-g="' + E(o.nama) + '" role="alert"></p></div>'; }
  };

  /** Format angka ribuan saat diketik tanpa melompatkan kursor. */
  document.addEventListener('input', function (ev) {
    var el = ev.target, t = el.getAttribute && el.getAttribute('data-t');
    if (t !== 'uang' && t !== 'int') return;
    var mentah = el.value, pos = el.selectionStart === null ? mentah.length : el.selectionStart;
    var sebelum = mentah.slice(0, pos).replace(/\D/g, '').length;
    var digit = mentah.replace(/\D/g, '').slice(0, t === 'uang' ? 13 : 6);
    var buang = digit.length - digit.replace(/^0+(?=\d)/, '').length;
    digit = digit.slice(buang); sebelum = Math.max(0, Math.min(digit.length, sebelum - buang));
    var baru = t === 'uang' && digit ? digit.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : digit;
    if (baru === mentah) return;
    el.value = baru;
    var p = 0, h = 0;
    while (p < baru.length && h < sebelum) { if (/\d/.test(baru.charAt(p))) h++; p++; }
    if (document.activeElement === el) { try { el.setSelectionRange(p, p); } catch (e) { /* abaikan */ } }
  }, true);

  ui.nilai = function (el) {
    var t = el.getAttribute('data-t');
    if (t === 'cek') return el.checked;
    if (t === 'uang' || t === 'int') { var d = el.value.replace(/\D/g, ''); return d === '' ? '' : Number(d); }
    return el.value;
  };
  ui.baca = function (akar) {
    var o = {};
    Array.prototype.forEach.call(akar.querySelectorAll('[data-f]'), function (el) { o[el.getAttribute('data-f')] = ui.nilai(el); });
    return o;
  };
  ui.hapusGalat = function (akar) {
    Array.prototype.forEach.call(akar.querySelectorAll('[data-g]'), function (p) { p.textContent = ''; });
    Array.prototype.forEach.call(akar.querySelectorAll('.salah'), function (m) { m.classList.remove('salah'); });
    Array.prototype.forEach.call(akar.querySelectorAll('[aria-invalid]'), function (m) { m.removeAttribute('aria-invalid'); });
  };
  /** Tampilkan pesan galat di bawah kolom terkait. Mengembalikan daftar pesan yang tidak punya kolom. */
  ui.tunjukGalat = function (akar, fields, tanpaGulir) {
    var sisa = [], pertama = null;
    Object.keys(fields || {}).forEach(function (k) {
      var p = akar.querySelector('[data-g="' + String(k).replace(/["\\]/g, '') + '"]');
      if (!p) { sisa.push(fields[k]); return; }
      p.textContent = fields[k];
      var m = p.parentNode; m.classList.add('salah');
      var c = m.querySelector('[data-f]'); if (c) c.setAttribute('aria-invalid', 'true');
      if (!pertama) pertama = m;
    });
    if (pertama && !tanpaGulir) {
      pertama.scrollIntoView({ block: 'center' });
      var c = pertama.querySelector('[data-f]'); if (c) { try { c.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } }
    }
    return sisa;
  };
  document.addEventListener('input', function (ev) {
    var m = ev.target.closest && ev.target.closest('.medan.salah');
    if (!m) return;
    m.classList.remove('salah'); ev.target.removeAttribute('aria-invalid');
    var p = m.querySelector('[data-g]'); if (p) p.textContent = '';
  });

  /* Keyboard layar: sembunyikan bilah bawah agar tidak menutupi kolom yang sedang diisi. */
  var kasar = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
  function kolomKetik(el) { return el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|range)$/.test(el.type))); }
  document.addEventListener('focusin', function (ev) {
    if (!kolomKetik(ev.target)) return;
    if (kasar.matches || window.innerWidth < 900) {
      document.documentElement.classList.add('papan');
      var el = ev.target;
      setTimeout(function () { if (document.activeElement !== el) return; var r = el.getBoundingClientRect(), t = window.visualViewport ? window.visualViewport.height : window.innerHeight; if (r.bottom > t - 12 || r.top < 70) el.scrollIntoView({ block: 'center' }); }, 320);
    }
  });
  document.addEventListener('focusout', function () {
    setTimeout(function () { if (!kolomKetik(document.activeElement)) document.documentElement.classList.remove('papan'); }, 80);
  });

  N.aksi['wa-kosong'] = function () { ui.toast('Nomor WhatsApp belum diatur oleh pemilik.', 'info'); };
  N.aksi['selengkapnya'] = function (el) {
    var p = document.getElementById(el.getAttribute('aria-controls'));
    if (!p) return;
    var buka = p.classList.toggle('terbuka');
    el.setAttribute('aria-expanded', buka ? 'true' : 'false');
    el.textContent = buka ? 'Ringkas' : 'Selengkapnya';
    N.anim.segarkan();
  };
  var nomorKlem = 0;
  /** Teks panjang dipotong rapi dengan tombol "Selengkapnya" (hanya bila memang terpotong). */
  ui.klem = function (teks, baris) {
    if (!teks) return '';
    var id = 'k' + (++nomorKlem);
    return '<div class="klem-wadah"><p class="klem b' + (baris || 3) + '" id="' + id + '">' + E(teks) + '</p><button type="button" class="tautan klem-tombol" data-act="selengkapnya" aria-expanded="false" aria-controls="' + id + '" hidden>Selengkapnya</button></div>';
  };
  ui.cekKlem = function (akar) {
    requestAnimationFrame(function () {
      Array.prototype.forEach.call((akar || document).querySelectorAll('.klem-wadah'), function (w) {
        var p = w.firstChild, b = w.lastChild;
        if (!p.classList.contains('terbuka')) b.hidden = !(p.scrollHeight > p.clientHeight + 1);
      });
    });
  };
  window.addEventListener('resize', N.tunda(function () { ui.cekKlem(); }, 200));
})();
