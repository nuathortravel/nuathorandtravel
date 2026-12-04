/* NUA — kelola konten publik: beranda, paket, dokumentasi, rental, antar-jemput, pengaturan. */
(function () {
  'use strict';
  var N = window.N, E = N.esc, ui = N.ui, I = N.ikon, L = window.NuaLogika, admin = N.admin, F = ui.f;
  var SESUDAH = [['master.daftar', {}]];

  /* =================================================================== foto */
  /** Kecilkan foto di peramban sebelum diunggah. Selalu menghasilkan JPG/PNG agar bisa dipakai di dokumen. */
  function kecilkan(file, png) {
    return new Promise(function (ok, gagal) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { gagal(new Error('Pilih foto JPG, PNG, atau WEBP.')); return; }
      if (file.size > 25 * 1024 * 1024) { gagal(new Error('Foto terlalu besar (maksimal 25 MB sebelum diperkecil).')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var sisi = png ? 600 : 1600, mutu = 0.85, hasil, mime = png && file.type !== 'image/jpeg' ? 'image/png' : 'image/jpeg';
        for (var n = 0; n < 6; n++) {
          var s = Math.min(1, sisi / Math.max(img.naturalWidth, img.naturalHeight));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
          var g = c.getContext('2d');
          if (mime === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
          g.drawImage(img, 0, 0, c.width, c.height);
          hasil = c.toDataURL(mime, mutu);
          if (hasil.length < 1400000) break;
          sisi = Math.round(sisi * 0.8); mutu = Math.max(0.65, mutu - 0.07);
        }
        ok({ mime: mime, base64: hasil.slice(hasil.indexOf(',') + 1), nama: file.name });
      };
      img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca. Coba berkas lain.')); };
      img.src = url;
    });
  }
  function urlMedia(v) {
    if (!v) return '';
    if (/^assets\/[\w\-./]+$/.test(v) || /^(https:|data:image\/|blob:)/.test(v)) return v;
    if (/^[A-Za-z0-9_-]{8,}$/.test(v)) return 'https://drive.google.com/thumbnail?id=' + v + '&sz=w1600';
    return '';
  }
  /** Kolom foto: unggah / tautan / hapus, dengan pemilih titik fokus. o: {nama,label,nilai,url,fokus,nilaiFokus,png} */
  function medanFoto(o) {
    var url = o.url || urlMedia(o.nilai);
    return '<div class="medan medan-foto penuh-kolom" data-foto="' + E(o.nama) + '"' + (o.png ? ' data-png="1"' : '') + '><span class="label">' + E(o.label) + '</span>' +
      '<input type="hidden" data-f="' + E(o.nama) + '" data-t="teks" value="' + E(o.nilai || '') + '">' +
      (o.fokus ? '<input type="hidden" data-f="' + E(o.fokus) + '" data-t="teks" value="' + E(o.nilaiFokus || '50% 50%') + '">' : '') +
      '<div class="foto-pratinjau" data-url="' + E(url) + '"' + (o.fokus ? ' data-fokus="' + E(o.fokus) + '"' : '') + '></div>' +
      '<div class="baris-tombol"><button type="button" class="btn garis kecil" data-unggah>' + I('kamera') + '<span>Unggah foto</span></button><button type="button" class="btn garis kecil hapus" data-buang>' + I('sampah') + '<span>Lepas foto</span></button><input type="file" accept="image/jpeg,image/png,image/webp" hidden></div>' +
      '<details class="tautan-foto"><summary>Atau tempel tautan foto</summary><input type="text" inputmode="url" aria-label="Tautan foto ' + E(o.label) + '" placeholder="https://… atau tautan Google Drive" maxlength="500" data-tautan></details>' +
      '<p class="galat" data-g="' + E(o.nama) + '" role="alert"></p></div>';
  }
  function gambarPratinjau(w) {
    var url = w.getAttribute('data-url'), nf = w.getAttribute('data-fokus'), medan = w.parentNode;
    medan.querySelector('[data-buang]').hidden = !url;
    if (!url) { w.innerHTML = '<span class="foto-kosong">' + I('foto') + '<span>Belum ada foto</span></span>'; return; }
    if (!nf) { w.innerHTML = '<div class="foto-utuh">' + ui.gambar(url, 'Pratinjau foto', { rasio: 'r43 utuh' }) + '</div>'; return; }
    var fokus = medan.querySelector('[data-f="' + nf + '"]').value || '50% 50%';
    w.innerHTML = '<div class="fokus-dua"><div><span class="fokus-wadah" tabindex="0" role="button" aria-label="Titik fokus foto. Ketuk bagian penting, atau gunakan tombol panah."><img src="' + E(url) + '" alt="" referrerpolicy="no-referrer"><i class="fokus-titik"></i></span><p class="bantu">Ketuk bagian foto yang harus selalu terlihat.</p></div><div class="fokus-hasil">' + ui.gambar(url, 'Hasil potongan', { rasio: 'r43', fokus: fokus, segera: true }) + '<p class="bantu">Hasil potongan di kartu.</p></div></div>';
    taruhTitik(w, fokus);
    var img = w.querySelector('.fokus-wadah img');
    img.onerror = function () { w.innerHTML = '<span class="foto-kosong">' + I('awas') + '<span>Foto tidak bisa dimuat. Periksa tautannya.</span></span>'; };
  }
  function taruhTitik(w, fokus) {
    var a = fokus.split(' '), t = w.querySelector('.fokus-titik');
    if (t) { t.style.left = a[0]; t.style.top = a[1]; }
    var h = w.querySelector('.fokus-hasil img'); if (h) h.style.objectPosition = fokus;
  }
  function pasangFoto(akar, ubah) {
    Array.prototype.forEach.call(akar.querySelectorAll('[data-foto]'), function (medan) {
      var w = medan.querySelector('.foto-pratinjau'), input = medan.querySelector('input[type="file"]'), nilai = medan.querySelector('[data-f="' + medan.getAttribute('data-foto') + '"]');
      var tombol = medan.querySelector('[data-unggah]'), nf = w.getAttribute('data-fokus');
      function pasang(v, url) {
        nilai.value = v; w.setAttribute('data-url', url);
        if (nf) medan.querySelector('[data-f="' + nf + '"]').value = '50% 50%';
        medan.classList.remove('salah'); medan.querySelector('[data-g]').textContent = '';
        gambarPratinjau(w); ubah();
      }
      function aturFokus(x, y) {
        var v = Math.round(Math.max(0, Math.min(100, x))) + '% ' + Math.round(Math.max(0, Math.min(100, y))) + '%';
        medan.querySelector('[data-f="' + nf + '"]').value = v; taruhTitik(w, v); ubah();
      }
      tombol.addEventListener('click', function () { input.click(); });
      input.addEventListener('change', function () {
        var f = input.files && input.files[0]; input.value = '';
        if (!f) return;
        var pulih = ui.sibuk(tombol, 'Mengunggah…'); medan.setAttribute('data-mengunggah', '1');
        kecilkan(f, medan.hasAttribute('data-png')).then(function (d) { return N.api.tulis('media.unggah', d, { batas: 90000 }); }).then(function (r) {
          pulih(); medan.removeAttribute('data-mengunggah');
          if (!medan.isConnected) return;
          pasang(r.id, r.url); ui.toast('Foto terunggah. Tekan Simpan untuk memakainya.', 'sukses');
        }).catch(function (e) { pulih(); medan.removeAttribute('data-mengunggah'); ui.galat(e); });
      });
      medan.querySelector('[data-buang]').addEventListener('click', function () { pasang('', ''); });
      medan.querySelector('[data-tautan]').addEventListener('change', function (ev) {
        var v = ev.target.value.trim(); if (!v) return;
        var m = /drive\.google\.com\/(?:file\/d\/|open\?id=|thumbnail\?id=|uc\?(?:export=\w+&)?id=)([A-Za-z0-9_-]{8,})/.exec(v), id = m ? m[1] : v, url = urlMedia(id);
        if (!url) { medan.classList.add('salah'); medan.querySelector('[data-g]').textContent = 'Tautan harus diawali https://'; return; }
        ev.target.value = ''; pasang(id, url);
      });
      w.addEventListener('click', function (ev) {
        var box = ev.target.closest('.fokus-wadah'); if (!box) return;
        var r = box.getBoundingClientRect(); if (!r.width || !r.height || (ev.clientX === 0 && ev.clientY === 0)) return;
        aturFokus((ev.clientX - r.left) / r.width * 100, (ev.clientY - r.top) / r.height * 100);
      });
      w.addEventListener('keydown', function (ev) {
        var g = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[ev.key];
        if (!g || !ev.target.closest('.fokus-wadah')) return;
        ev.preventDefault();
        var a = medan.querySelector('[data-f="' + nf + '"]').value.split(' ').map(function (x) { return parseInt(x, 10) || 0; });
        aturFokus(a[0] + g[0], a[1] + g[1]);
      });
      gambarPratinjau(w);
    });
  }
  function sedangUnggah(akar) { if (akar.querySelector('[data-mengunggah]')) { ui.toast('Tunggu unggahan foto selesai.', 'info'); return true; } return false; }

  /* =================================================================== daftar konten generik */
  var cekTampil = function (r) { return F.cek({ nama: 'status_tampil', label: 'Tampilkan di situs publik', nilai: r.status_tampil !== false, kelas: 'penuh-kolom' }); };
  var JENIS = {
    paket: {
      satu: 'paket', awalan: 'pak', nama: function (r) { return r.nama; },
      sub: function (r) { return [r.jenis, r.contoh_rute].filter(Boolean).join(' · '); },
      form: function (r) {
        return [F.teks({ nama: 'nama', label: 'Nama paket', nilai: r.nama, wajib: true, maks: 120, kelas: 'penuh-kolom' }), F.teks({ nama: 'jenis', label: 'Jenis (mis. Rombongan, Keluarga)', nilai: r.jenis, maks: 60 }), F.teks({ nama: 'contoh_rute', label: 'Contoh rute', nilai: r.contoh_rute, maks: 300 }),
          F.area({ nama: 'deskripsi', label: 'Deskripsi singkat', nilai: r.deskripsi, maks: 600, kelas: 'penuh-kolom' }), F.area({ nama: 'detail', label: 'Detail paket', nilai: r.detail, maks: 3000, baris: 5, kelas: 'penuh-kolom', bantu: 'Jangan cantumkan harga; harga dibahas lewat WhatsApp.' }),
          medanFoto({ nama: 'media_id', label: 'Foto paket', nilai: r.media_id, url: r.gambar, fokus: 'fokus', nilaiFokus: r.fokus }), cekTampil(r)];
      }
    },
    galeri: {
      satu: 'dokumentasi', awalan: 'gal', nama: function (r) { return r.keterangan || (r.tipe === 'video' ? 'Video' : 'Foto'); },
      sub: function (r) { return r.tipe === 'video' ? 'Video' : 'Foto'; },
      form: function (r) {
        var video = r.tipe === 'video';
        return [F.pilih({ nama: 'tipe', label: 'Jenis', nilai: r.tipe || 'foto', opsi: [['foto', 'Foto'], ['video', 'Video']], kelas: 'penuh-kolom' }), F.teks({ nama: 'keterangan', label: 'Keterangan', nilai: r.keterangan, maks: 200, kelas: 'penuh-kolom' }),
          '<div class="penuh-kolom grup-foto">' + medanFoto({ nama: 'file_id', label: 'Foto', nilai: video ? '' : (r.file_id || r.url), url: video ? '' : r.gambar }) + '</div>',
          '<div class="penuh-kolom grup-video">' + F.teks({ nama: 'url', label: 'Tautan video', nilai: video ? r.url : '', maks: 500, jenis: 'url', mode: 'url', bantu: 'YouTube, Google Drive (akses: siapa saja yang memiliki link), atau .mp4 (https).' }) + '</div>', cekTampil(r)];
      },
      pasang: function (akar) {
        var s = akar.querySelector('[data-f="tipe"]');
        function atur() { var v = s.value === 'video'; akar.querySelector('.grup-foto').hidden = v; akar.querySelector('.grup-video').hidden = !v; }
        s.addEventListener('change', atur); atur();
      },
      rapikan: function (d) { if (d.tipe === 'video') d.file_id = ''; else d.url = ''; return d; }
    },
    armada: {
      satu: 'mobil', awalan: 'arm', nama: function (r) { return r.nama; }, sub: function (r) { return r.kapasitas + ' kursi'; },
      form: function (r) { return [F.teks({ nama: 'nama', label: 'Nama mobil', nilai: r.nama, wajib: true, maks: 120 }), F.angka({ nama: 'kapasitas', label: 'Kapasitas (kursi)', nilai: r.kapasitas, wajib: true }), medanFoto({ nama: 'foto_id', label: 'Foto mobil', nilai: r.foto_id, url: r.gambar, fokus: 'fokus', nilaiFokus: r.fokus }), cekTampil(r)]; }
    },
    kota: {
      satu: 'kota', awalan: 'kot', nama: function (r) { return r.kota; }, sub: function () { return ''; }, tanpaGambar: true,
      form: function (r) { return [F.teks({ nama: 'kota', label: 'Nama kota', nilai: r.kota, wajib: true, maks: 80, kelas: 'penuh-kolom' }), cekTampil(r)]; }
    },
    bandara: {
      satu: 'layanan', awalan: 'ban', nama: function (r) { return r.nama_layanan; }, sub: function (r) { return (r.tarif ? N.rp(r.tarif) : 'Tarif belum diisi') + (r.modal ? ' · modal ' + N.rp(r.modal) : ''); }, tanpaGambar: true,
      form: function (r) { return [F.teks({ nama: 'nama_layanan', label: 'Nama layanan', nilai: r.nama_layanan, wajib: true, maks: 120, kelas: 'penuh-kolom' }), F.area({ nama: 'deskripsi', label: 'Deskripsi', nilai: r.deskripsi, maks: 600, kelas: 'penuh-kolom' }), F.uang({ nama: 'tarif', label: 'Tarif', nilai: r.tarif || '', bantu: 'Kosongkan bila tarif dibahas lewat WhatsApp.' }), F.uang({ nama: 'modal', label: 'Modal (rahasia)', nilai: r.modal || '' }), cekTampil(r)]; }
    },
    tarif: {
      satu: 'tarif', awalan: 'tar', tanpaGambar: true, tanpaUrut: true,
      nama: function (r, m) { var a = m.armada.filter(function (x) { return x.id === r.id_armada; })[0], k = m.kota.filter(function (x) { return x.id === r.id_kota; })[0]; return (a ? a.nama : '?') + ' · ' + (k ? k.kota : '?'); },
      sub: function (r) { return r.opsi + ' · ' + (r.tarif_per_hari ? N.rp(r.tarif_per_hari) + '/hari' : 'tarif belum diisi') + (r.modal_per_hari ? ' · modal ' + N.rp(r.modal_per_hari) : ''); },
      form: function (r, m) {
        return [F.pilih({ nama: 'id_armada', label: 'Mobil', nilai: r.id_armada || '', opsi: [['', 'Pilih mobil']].concat(m.armada.map(function (a) { return [a.id, a.nama]; })), wajib: true }),
          F.pilih({ nama: 'id_kota', label: 'Kota', nilai: r.id_kota || '', opsi: [['', 'Pilih kota']].concat(m.kota.map(function (a) { return [a.id, a.kota]; })), wajib: true }),
          F.pilih({ nama: 'opsi', label: 'Opsi', nilai: r.opsi || 'dengan sopir', opsi: [['dengan sopir', 'Dengan sopir'], ['lepas kunci', 'Lepas kunci']], kelas: 'penuh-kolom' }),
          F.uang({ nama: 'tarif_per_hari', label: 'Tarif per hari', nilai: r.tarif_per_hari || '' }), F.uang({ nama: 'modal_per_hari', label: 'Modal per hari (rahasia)', nilai: r.modal_per_hari || '' }), cekTampil(r)];
      }
    }
  };

  function formKonten(tab, baris, m, selesai) {
    var j = JENIS[tab], baru = !baris, r = baris || {}, idBaru = N.acak(j.awalan), kotor = false, menyimpan = false;
    var l = ui.lapisan({
      judul: (baru ? 'Tambah ' : 'Ubah ') + j.satu, tahanLatar: true,
      html: '<form novalidate><div class="kisi-form">' + j.form(r, m).join('') + '</div><button type="submit" hidden></button></form>',
      kaki: '<button type="button" class="btn garis" data-tutup>Batal</button><button type="button" class="btn emas" data-ya>Simpan</button>'
    });
    var form = l.isi.querySelector('form');
    pasangFoto(form, function () { kotor = true; });
    if (j.pasang) j.pasang(form);
    form.addEventListener('input', function () { kotor = true; });
    function kirim(ev, timpa) {
      if (ev) ev.preventDefault();
      if (menyimpan || sedangUnggah(form)) return;
      if (!baru && !kotor) { l.tutup(); return; }
      var d = ui.baca(form); if (j.rapikan) d = j.rapikan(d);
      if (baru) d.idBaru = idBaru; else d.id = r.id;
      // "Tambah" pada kombinasi yang sudah ada akan memperbarui tarif lama: minta persetujuan dulu
      var ada = tab === 'tarif' && baru && timpa !== true && m.tarif.filter(function (x) { return x.id_armada === d.id_armada && x.id_kota === d.id_kota && x.opsi === d.opsi; })[0];
      if (ada) {
        ui.konfirmasi({ judul: 'Tarif ini sudah ada', pesan: j.nama(ada, m) + (ada.tarif_per_hari ? ' sekarang ' + N.rp(ada.tarif_per_hari) + ' per hari.' : ' sudah tercatat tanpa tarif.') + ' Ganti dengan isian ini, termasuk modal dan status tampil?', ya: 'Ganti tarif' }).then(function (ya) { if (ya) kirim(null, true); });
        return;
      }
      ui.hapusGalat(form); menyimpan = true;
      var pulih = ui.sibuk(l.el.querySelector('[data-ya]'), 'Menyimpan…');
      N.api.tulis('master.simpan', { tab: tab, data: d }, { sesudah: SESUDAH }).then(function () { l.tutup(); ui.toast('Tersimpan.', 'sukses'); selesai(); }, function (e) {
        menyimpan = false; pulih();
        if (e.fields) { var sisa = ui.tunjukGalat(form, e.fields); if (sisa.length) ui.toast(sisa[0], 'galat'); } else ui.galat(e);
      });
    }
    form.addEventListener('submit', kirim);
    l.el.querySelector('[data-ya]').addEventListener('click', function (ev) { kirim(ev); });
  }

  function htmlBaris(tab, r, i, n, m) {
    var j = JENIS[tab];
    return '<article class="kartu baris-konten' + (r.status_tampil ? '' : ' disembunyikan') + '" data-id="' + E(r.id) + '" data-tab="' + tab + '">' +
      (j.tanpaGambar ? '' : '<div class="bk-gambar">' + ui.gambar(r.gambar, '', { rasio: 'r43', fokus: r.fokus, w: 200, h: 150 }) + '</div>') +
      '<div class="bk-isi"><h3>' + E(j.nama(r, m)) + '</h3>' + (j.sub(r) ? '<p class="redup klem b2">' + E(j.sub(r)) + '</p>' : '') + '<p>' + N.lencana(r.status_tampil ? 'aktif' : 'abu', r.status_tampil ? 'Tampil' : 'Disembunyikan') + '</p></div>' +
      '<div class="bk-aksi">' + (j.tanpaUrut ? '' : '<button type="button" class="btn-ikon" data-act="k-naik" aria-label="Naikkan"' + (i === 0 ? ' disabled' : '') + '>' + I('atas') + '</button><button type="button" class="btn-ikon" data-act="k-turun" aria-label="Turunkan"' + (i === n - 1 ? ' disabled' : '') + '>' + I('bawah') + '</button>') +
      '<button type="button" class="btn-ikon" data-act="k-tampil" aria-label="' + (r.status_tampil ? 'Sembunyikan' : 'Tampilkan') + '" aria-pressed="' + (r.status_tampil ? 'true' : 'false') + '">' + I(r.status_tampil ? 'mata' : 'mataTutup') + '</button>' +
      '<button type="button" class="btn-ikon" data-act="k-ubah" aria-label="Ubah">' + I('pena') + '</button><button type="button" class="btn-ikon hapus" data-act="k-hapus" aria-label="Hapus">' + I('sampah') + '</button></div></article>';
  }
  function bagianKonten(tab, m, judul, teksKosong) {
    var a = m[tab];
    return '<section class="grup-konten"><div class="judul-baris"><h2 class="judul-bagian">' + E(judul) + '</h2><button type="button" class="btn emas kecil" data-act="k-tambah" data-tab="' + tab + '">' + I('tambah') + '<span>Tambah</span></button></div>' +
      (a.length ? '<div class="tumpuk">' + a.map(function (r, i) { return htmlBaris(tab, r, i, a.length, m); }).join('') + '</div>' : ui.kosong(tab === 'galeri' ? 'foto' : 'daftar', teksKosong, '')) + '</section>';
  }

  function halamanKonten(ctx, o) {
    var akar = admin.kerangka({ judul: o.judul, aktif: o.aktif, kembali: '#/admin/lainnya' }), m = null, sibuk = false;
    function gambar(d) {
      m = d;
      akar.innerHTML = o.bagian.map(function (b) { return bagianKonten(b[0], m, b[1], b[2]); }).join('');
    }
    function muat() { if (ctx.hidup()) admin.data(ctx, akar, 'master.daftar', {}, gambar, { pertahankan: true }); }
    function dari(el) { var a = el.closest('[data-id]'), tab = a.getAttribute('data-tab'), id = a.getAttribute('data-id'), i = m[tab].map(function (r) { return r.id; }).indexOf(id); return { tab: tab, id: id, i: i, r: m[tab][i] }; }
    function tulis(aksi, muatan, sukses) {
      sibuk = true; akar.classList.add('menulis');
      N.api.tulis(aksi, muatan, { sesudah: SESUDAH }).then(function () { sibuk = false; akar.classList.remove('menulis'); if (sukses) ui.toast(sukses, 'sukses'); muat(); }, function (e) { sibuk = false; akar.classList.remove('menulis'); ui.galat(e); muat(); });
    }
    function urut(el, arah) {
      if (sibuk) return;
      var x = dari(el), k = x.i + arah, a = m[x.tab];
      if (k < 0 || k >= a.length) return;
      var d = N.salin(m), t = d[x.tab][x.i]; d[x.tab][x.i] = d[x.tab][k]; d[x.tab][k] = t; gambar(d);   // tampil seketika
      tulis('master.urut', { tab: x.tab, id: x.id, arah: arah });
    }
    N.aksi['k-naik'] = function (el) { urut(el, -1); };
    N.aksi['k-turun'] = function (el) { urut(el, 1); };
    N.aksi['k-tampil'] = function (el) {
      if (sibuk) return;
      var x = dari(el), d = N.salin(x.r); delete d.gambar; d.status_tampil = !x.r.status_tampil;
      if (x.tab === 'tarif' && d.status_tampil && !d.tarif_per_hari) { ui.toast('Isi tarif per hari sebelum ditampilkan.', 'info'); return; }
      var salinan = N.salin(m); salinan[x.tab][x.i].status_tampil = d.status_tampil; gambar(salinan);
      tulis('master.simpan', { tab: x.tab, data: d }, d.status_tampil ? 'Ditampilkan.' : 'Disembunyikan.');
    };
    N.aksi['k-tambah'] = function (el) {
      var tab = el.getAttribute('data-tab'); if (!m) return;
      if (tab === 'tarif' && (!m.armada.length || !m.kota.length)) { ui.toast('Tambahkan mobil dan kota dulu.', 'info'); return; }
      formKonten(tab, null, m, muat);
    };
    N.aksi['k-ubah'] = function (el) { var x = dari(el); formKonten(x.tab, x.r, m, muat); };
    N.aksi['k-hapus'] = function (el) {
      if (sibuk) return;
      var x = dari(el), ikut = x.tab === 'armada' || x.tab === 'kota' ? ' Tarif yang terkait ikut terhapus.' : '';
      ui.konfirmasi({ judul: 'Hapus ' + JENIS[x.tab].satu + '?', pesan: JENIS[x.tab].nama(x.r, m) + ' akan dihapus permanen.' + ikut + ' Untuk menyembunyikan saja, gunakan tombol mata.', ya: 'Hapus', bahaya: true }).then(function (ya) {
        if (ya && ctx.hidup()) tulis('master.hapus', { tab: x.tab, id: x.id }, 'Dihapus.');
      });
    };
    muat();
  }
  admin.hal['paket'] = function (ctx) { halamanKonten(ctx, { judul: 'Paket Tour', aktif: 'paket', bagian: [['paket', 'Paket di situs', 'Belum ada paket']] }); };
  admin.hal['galeri'] = function (ctx) { halamanKonten(ctx, { judul: 'Dokumentasi', aktif: 'galeri', bagian: [['galeri', 'Foto & video', 'Belum ada dokumentasi']] }); };
  admin.hal['rental'] = function (ctx) { halamanKonten(ctx, { judul: 'Rental Mobil', aktif: 'rental', bagian: [['armada', 'Armada', 'Belum ada mobil'], ['kota', 'Kota layanan', 'Belum ada kota'], ['tarif', 'Tarif per hari', 'Belum ada tarif']] }); };
  admin.hal['bandara'] = function (ctx) { halamanKonten(ctx, { judul: 'Antar-Jemput Bandara', aktif: 'bandara', bagian: [['bandara', 'Layanan', 'Belum ada layanan']] }); };

  /* =================================================================== halaman formulir pengaturan */
  function halamanAtur(ctx, o) {
    var akar = admin.kerangka({ judul: o.judul, aktif: o.aktif, kembali: '#/admin/lainnya' }), kotor = false, awal = null, menyimpan = false;
    function kumpul(form) { var d = ui.baca(form); if (o.kumpul) o.kumpul(form, d); return d; }
    function gambar(m) {
      akar.innerHTML = '<form class="form-atur" novalidate>' + o.isi(m) + '<div class="aksi-lengket"><button type="submit" class="btn emas penuh">' + I('centang') + '<span>Simpan perubahan</span></button></div></form>';
      var form = akar.firstChild;
      function ubah() { kotor = true; N.jaga = function () { return ctx.hidup() && kotor ? 'Perubahan belum disimpan.' : ''; }; }
      pasangFoto(form, ubah);
      if (o.pasang) o.pasang(form, ubah);
      awal = kumpul(form);
      form.addEventListener('input', function (ev) { if (!ev.target.hasAttribute('data-tautan') && ev.target.type !== 'file') ubah(); });
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (menyimpan || sedangUnggah(form)) return;
        var kini = kumpul(form), beda = {};
        Object.keys(kini).forEach(function (k) { if (kini[k] !== awal[k]) beda[k] = kini[k]; });
        if (!Object.keys(beda).length) { kotor = false; N.jaga = null; ui.toast('Tidak ada perubahan.', 'info'); return; }
        ui.hapusGalat(form); menyimpan = true;
        var pulih = ui.sibuk(form.querySelector('[type="submit"]'), 'Menyimpan…'); form.setAttribute('inert', '');
        N.api.tulis('pengaturan.simpan', { data: beda }, { sesudah: SESUDAH }).then(function () {
          menyimpan = false; ui.toast('Tersimpan. Situs publik sudah diperbarui.', 'sukses');
          if (!ctx.hidup()) return;
          kotor = false; N.jaga = null;
          var y = window.pageYOffset, baru = N.api.intip('master.daftar', {});
          if (baru) gambar(baru); else { pulih(); form.removeAttribute('inert'); awal = kini; }
          window.scrollTo(0, y);
        }, function (e) {
          menyimpan = false; pulih(); form.removeAttribute('inert');
          if (e.fields) { var sisa = ui.tunjukGalat(form, e.fields); if (sisa.length) ui.toast(sisa[0], 'galat'); } else ui.galat(e);
        });
      });
    }
    // penyegaran latar tidak boleh menimpa isian yang sedang diubah
    admin.data(ctx, akar, 'master.daftar', {}, function (m) { if (!kotor && !menyimpan) gambar(m); });
  }
  function bagian(judul, isi, ket) { return '<section class="kartu pad bagian"><h2 class="judul-bagian">' + E(judul) + '</h2>' + (ket ? '<p class="bantu">' + E(ket) + '</p>' : '') + '<div class="kisi-form">' + isi.join('') + '</div></section>'; }

  var LAYANAN_BERANDA = { paket: 'Paket Tour', rental: 'Rental Mobil', bandara: 'Antar-Jemput Bandara', galeri: 'Galeri Dokumentasi' };
  function barisLayanan(k, tampil) {
    return '<li data-layanan="' + k + '"><label><input type="checkbox"' + (tampil ? ' checked' : '') + '><span>' + E(LAYANAN_BERANDA[k]) + '</span></label><span><button type="button" class="btn-ikon" data-geser="-1" aria-label="Naikkan ' + E(LAYANAN_BERANDA[k]) + '">' + I('atas') + '</button><button type="button" class="btn-ikon" data-geser="1" aria-label="Turunkan ' + E(LAYANAN_BERANDA[k]) + '">' + I('bawah') + '</button></span></li>';
  }
  admin.hal['beranda'] = function (ctx) {
    halamanAtur(ctx, {
      judul: 'Atur Beranda', aktif: 'beranda',
      isi: function (m) {
        var s = m.pengaturan, aktif = String(s.layanan_beranda || '').split(',').filter(function (x) { return LAYANAN_BERANDA[x]; });
        var semua = aktif.concat(Object.keys(LAYANAN_BERANDA).filter(function (k) { return aktif.indexOf(k) < 0; }));
        return bagian('Bagian utama', [F.teks({ nama: 'hero_label', label: 'Label kecil', nilai: s.hero_label, maks: 80, kelas: 'penuh-kolom' }), F.teks({ nama: 'hero_judul', label: 'Judul besar', nilai: s.hero_judul, maks: 120, kelas: 'penuh-kolom' }), F.area({ nama: 'hero_teks', label: 'Teks pengantar', nilai: s.hero_teks, maks: 400, kelas: 'penuh-kolom' }),
          medanFoto({ nama: 'banner_id', label: 'Foto banner', nilai: s.banner_id, url: m.banner_url, fokus: 'banner_fokus', nilaiFokus: s.banner_fokus })]) +
          '<section class="kartu pad bagian"><h2 class="judul-bagian">Sorotan layanan</h2><p class="bantu">Centang yang ditampilkan di beranda dan atur urutannya.</p><ul class="urut-layanan">' + semua.map(function (k) { return barisLayanan(k, aktif.indexOf(k) >= 0); }).join('') + '</ul></section>' +
          bagian('Profil singkat', [F.teks({ nama: 'profil_judul', label: 'Judul profil', nilai: s.profil_judul, maks: 120, kelas: 'penuh-kolom' }), F.area({ nama: 'profil_teks', label: 'Isi profil', nilai: s.profil_teks, maks: 2000, baris: 6, kelas: 'penuh-kolom' }), F.teks({ nama: 'kutipan', label: 'Kutipan', nilai: s.kutipan, maks: 200, kelas: 'penuh-kolom' })]) +
          '<p class="tengah"><a class="tautan" href="#/">Lihat beranda publik</a></p>';
      },
      pasang: function (form, ubah) {
        var ul = form.querySelector('.urut-layanan');
        ul.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-geser]'); if (!b) return;
          var li = b.closest('li'), arah = Number(b.getAttribute('data-geser'));
          var lain = arah < 0 ? li.previousElementSibling : li.nextElementSibling; if (!lain) return;
          ul.insertBefore(li, arah < 0 ? lain : lain.nextSibling); b.focus(); ubah();
        });
      },
      kumpul: function (form, d) { d.layanan_beranda = Array.prototype.filter.call(form.querySelectorAll('[data-layanan]'), function (li) { return li.querySelector('input').checked; }).map(function (li) { return li.getAttribute('data-layanan'); }).join(',') || '-'; }
    });
  };

  admin.hal['pengaturan'] = function (ctx) {
    halamanAtur(ctx, {
      judul: 'Pengaturan', aktif: 'pengaturan',
      isi: function (m) {
        var s = m.pengaturan;
        function t(nama, label, o) { return F.teks(Object.assign({ nama: nama, label: label, nilai: s[nama], maks: 300 }, o || {})); }
        function a(nama, label, o) { return F.area(Object.assign({ nama: nama, label: label, nilai: s[nama], maks: 500, kelas: 'penuh-kolom' }, o || {})); }
        return bagian('Identitas usaha', [t('nama_usaha', 'Nama usaha', { wajib: true }), t('tagline', 'Tagline'), medanFoto({ nama: 'logo_id', label: 'Logo', nilai: s.logo_id, url: m.logo_url, png: true }),
          t('nomor_wa', 'Nomor WhatsApp pemilik', { jenis: 'tel', mode: 'tel', maks: 30, contoh: '081234567890', bantu: 'Dipakai semua tombol WhatsApp di situs.' }), t('email', 'Email', { jenis: 'email', mode: 'email' }), t('alamat', 'Alamat', { kelas: 'penuh-kolom' }), t('instagram', 'Instagram', { maks: 100 })]) +
          bagian('Pesan WhatsApp', [a('wa_tpl_umum', 'Konsultasi umum'), a('wa_tpl_paket', 'Dari paket tour'), a('wa_tpl_rental', 'Dari rental mobil'), a('wa_tpl_bandara', 'Dari antar-jemput')], 'Kata dalam kurung kurawal diganti otomatis: {usaha} {paket} {mobil} {kota} {opsi} {layanan}.') +
          bagian('Isi dokumen', [a('rekening', 'Rekening pembayaran', { contoh: 'Bank … 1234567890 a.n. …' }), a('syarat', 'Syarat & ketentuan', { maks: 2000, baris: 4 }), t('tanda_tangan', 'Nama penanda tangan', { kelas: 'penuh-kolom' }), t('url_situs', 'Alamat situs (untuk QR verifikasi)', { jenis: 'url', mode: 'url', kelas: 'penuh-kolom', contoh: 'https://nama.github.io/nua/' })]) +
          bagian('Awalan nomor', [t('awalan_pesanan', 'Pesanan', { maks: 6 }), t('awalan_penawaran', 'Penawaran', { maks: 6 }), t('awalan_nota', 'Nota', { maks: 6 }), t('awalan_internal', 'Internal', { maks: 6 }), t('awalan_pengembalian', 'Pengembalian', { maks: 6 })], '2–6 huruf atau angka, harus berbeda satu sama lain.') +
          bagian('Template Google Docs', [t('tpl_internal_id', 'Template Perhitungan Internal', { kelas: 'penuh-kolom' }), t('tpl_penawaran_id', 'Template Penawaran', { kelas: 'penuh-kolom' }), t('tpl_nota_id', 'Template Nota', { kelas: 'penuh-kolom' })], 'Dibuat otomatis saat setup. Ganti hanya bila Anda memakai dokumen sendiri (tempel tautan atau ID). Placeholder {{…}} harus dipertahankan.') +
          '<section class="kartu pad bagian"><h2 class="judul-bagian">Keamanan</h2><button type="button" class="btn garis" data-act="ganti-sandi">' + I('gembok') + '<span>Ganti sandi admin</span></button></section>';
      }
    });
  };
})();
