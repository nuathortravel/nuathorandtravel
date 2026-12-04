/* NUA — pesanan: daftar, pembuatan, editor (negosiasi, dokumen, pembayaran), template paket, daftar dokumen. */
(function () {
  'use strict';
  var N = window.N, E = N.esc, ui = N.ui, I = N.ikon, L = window.NuaLogika, admin = N.admin, F = ui.f;
  var ED = null;                       // keadaan editor yang sedang tampil

  /* =================================================================== daftar */
  var par = N.salin(admin.PARAM_PESANAN);
  admin.parPesanan = function () { return N.salin(par); };
  function opsi(semua, daftar) { return [['', semua]].concat(daftar); }

  function halamanDaftar(ctx) {
    if (ctx.q.status !== undefined) { par = N.salin(admin.PARAM_PESANAN); par.status = L.STATUS_PESANAN.indexOf(ctx.q.status) >= 0 ? ctx.q.status : ''; N.gantiURL('#/admin/pesanan'); }
    var akar = admin.kerangka({ judul: 'Pesanan', aktif: 'pesanan', aksi: '<a class="btn emas kecil" href="#/admin/pesanan/baru">' + I('tambah') + '<span>Pesanan baru</span></a>' });
    var urutan = par.urut + ':' + par.arah;
    akar.innerHTML = '<form class="saring kartu" role="search" id="saring">' +
      '<div class="medan cari-medan"><span class="berikon">' + I('cari') + '<input type="search" data-f="q" aria-label="Cari pesanan" placeholder="Cari nama, nomor, rute, atau WA" value="' + E(par.q) + '" maxlength="60" autocomplete="off" enterkeyhint="search"></span></div>' +
      F.pilih({ nama: 'status', aria: 'Status pesanan', nilai: par.status, opsi: opsi('Semua status', L.STATUS_PESANAN) }) +
      F.pilih({ nama: 'bayar', aria: 'Status pembayaran', nilai: par.bayar, opsi: opsi('Semua bayar', L.STATUS_BAYAR) }) +
      F.pilih({ nama: 'layanan', aria: 'Layanan', nilai: par.layanan, opsi: opsi('Semua layanan', Object.keys(L.LAYANAN).map(function (k) { return [k, L.LAYANAN[k]]; })) }) +
      F.pilih({ nama: 'urutan', aria: 'Urutan', nilai: urutan, opsi: [['diubah:turun', 'Terakhir diubah'], ['dibuat:turun', 'Terbaru dibuat'], ['berangkat:naik', 'Berangkat terdekat'], ['berangkat:turun', 'Berangkat terjauh'], ['nama:naik', 'Nama A–Z'], ['nilai:turun', 'Nilai terbesar']] }) +
      '</form><div id="hasil" aria-live="polite"></div>' + admin.zonaReset();
    var hasil = document.getElementById('hasil'), form = document.getElementById('saring'), nomor = 0;
    function muat() {
      var n = ++nomor;
      admin.data(ctx, hasil, 'pesanan.daftar', N.salin(par), function (d) {
        var adaSaring = par.q || par.status || par.bayar || par.layanan;
        hasil.innerHTML = (d.rows.length ? '<div class="kisi-pesanan">' + d.rows.map(function (r) { return admin.barisPesanan(r); }).join('') + '</div>' :
          ui.kosong('daftar', adaSaring ? 'Tidak ada pesanan yang cocok' : 'Belum ada pesanan', adaSaring ? 'Ubah kata kunci atau saringan.' : 'Mulai dari template paket standar atau dari kosong.', adaSaring ? '<button type="button" class="btn garis" data-act="saring-reset">Hapus saringan</button>' : '<a class="btn emas" href="#/admin/pesanan/baru">Buat pesanan</a>')) + admin.halamanisasi(d);
        admin.pasangHalamanisasi(hasil, function (h) { par.hal = h; muat(); N.anim.keAtas(); });
      }, { berlaku: function () { return n === nomor; }, pertahankan: true });
    }
    var cariTunda = N.tunda(function () { if (ctx.hidup()) muat(); }, 300);
    function baca() {
      var v = ui.baca(form), u = String(v.urutan).split(':');
      par.q = v.q; par.status = v.status; par.bayar = v.bayar; par.layanan = v.layanan; par.urut = u[0]; par.arah = u[1]; par.hal = 1;
    }
    form.addEventListener('input', function (ev) { if (ev.target.type === 'search') { baca(); cariTunda(); } });
    form.addEventListener('change', function (ev) { if (ev.target.type !== 'search') { baca(); cariTunda.batal(); muat(); } });
    form.addEventListener('submit', function (ev) { ev.preventDefault(); cariTunda.batal(); baca(); muat(); if (document.activeElement) document.activeElement.blur(); });
    N.aksi['saring-reset'] = function () { par = N.salin(admin.PARAM_PESANAN); halamanDaftar(ctx); };
    muat();
  }

  /* =================================================================== buat baru */
  function halamanBaru(ctx) {
    var akar = admin.kerangka({ judul: 'Pesanan baru', aktif: 'pesanan', kembali: '#/admin/pesanan' });
    akar.innerHTML = '<section><h2 class="judul-bagian">Buat dari kosong</h2><div class="kisi-pilih">' +
      [['tour', 'koper', 'Paket Tour', 'Hotel, komponen, jadwal'], ['rental', 'mobil', 'Rental Mobil', 'Per unit per hari'], ['antar-jemput', 'pesawat', 'Antar-Jemput', 'Layanan bandara']].map(function (x) {
        return '<a class="kartu pilih-jenis" href="#/admin/pesanan/baru?jenis=' + x[0] + '">' + I(x[1]) + '<strong>' + x[2] + '</strong><span>' + x[3] + '</span></a>';
      }).join('') + '</div></section>' +
      '<section><div class="judul-baris"><h2 class="judul-bagian">Dari template paket standar</h2><a class="tautan" href="#/admin/template">Kelola template</a></div><div id="tpl"></div></section>' +
      '<section><h2 class="judul-bagian">Duplikat pesanan lama</h2><div class="medan"><span class="berikon">' + I('cari') + '<input type="search" id="cari-duplikat" aria-label="Cari pesanan untuk diduplikat" placeholder="Cari nama atau nomor pesanan" maxlength="60" autocomplete="off"></span></div><div id="lama"></div></section>';
    admin.data(ctx, document.getElementById('tpl'), 'master.daftar', {}, function (m) {
      document.getElementById('tpl').innerHTML = m.template.length ? '<div class="kisi-pesanan">' + m.template.map(function (t) {
        return '<a class="kartu kartu-template" href="#/admin/pesanan/baru?template=' + encodeURIComponent(t.id) + '">' + I('salin') + '<span><strong>' + E(t.nama_paket_standar) + '</strong><span>' + E(t.durasi) + ' · ' + E(t.jumlah_peserta_dasar) + ' orang</span>' + (t.rute ? '<span class="klem b1">' + E(t.rute) + '</span>' : '') + '</span>' + I('kanan') + '</a>';
      }).join('') + '</div>' : ui.kosong('salin', 'Belum ada template', 'Template bisa dibuat dari menu Template Paket atau dari pesanan yang sudah ada.');
    });
    var lama = document.getElementById('lama'), kotak = document.getElementById('cari-duplikat'), nomor = 0;
    function muat() {
      var n = ++nomor;
      admin.data(ctx, lama, 'pesanan.daftar', { q: kotak.value.trim(), urut: 'diubah', arah: 'turun', hal: 1, per: 5 }, function (d) {
        lama.innerHTML = d.rows.length ? '<div class="tumpuk">' + d.rows.map(function (r) { return admin.barisPesanan(r, '<button type="button" class="btn garis kecil" data-act="duplikat-lama" data-id="' + E(r.id) + '">' + I('salin') + '<span>Duplikat</span></button>'); }).join('') + '</div>' : '<p class="redup">Tidak ada pesanan yang cocok.</p>';
      }, { berlaku: function () { return n === nomor; }, pertahankan: true });
    }
    kotak.addEventListener('input', N.tunda(function () { if (ctx.hidup()) muat(); }, 300));
    var kunciSalin = {};
    N.aksi['duplikat-lama'] = function (el) { var id = el.getAttribute('data-id'); kunciSalin[id] = kunciSalin[id] || N.acak('dup'); duplikat(id, kunciSalin[id], el, ctx); };
    muat();
  }
  function duplikat(id, kunci, tombol, ctx) {
    var pulih = ui.sibuk(tombol, 'Menyalin…');
    N.api.tulis('pesanan.duplikat', { id: id, kunci: kunci }).then(function (p) {
      N.api.taruh('pesanan.ambil', { id: p.pesanan.id }, p);
      ui.toast('Salinan dibuat: ' + p.pesanan.nomor_pesanan + '. Periksa tanggal dan harga sepakat.', 'sukses');
      if (ctx.hidup()) { N.jaga = null; N.pergi('#/admin/pesanan/' + p.pesanan.id); }
    }, function (e) { pulih(); ui.galat(e); });
  }

  /* =================================================================== isi awal */
  function isiKosong(jenis) {
    var isi = { jenis_layanan: jenis, nama_pelanggan: '', no_wa: '', jumlah_peserta: jenis === 'tour' ? '' : 1, tanggal_berangkat: '', hari: 3, malam: 2, jalur: 'udara', rute: '', hotel: [], komponen: [], jadwal: [], detail: null, diskon: '', catatan_diskon: '', harga_sepakat: null, sepakat_peserta_acuan: 0, catatan_pelanggan: '', catatan_internal: '' };
    if (jenis === 'rental') isi.detail = { id_armada: '', nama_armada: '', kapasitas: 0, kota: '', opsi_sopir: 'dengan sopir', tanggal_mulai: '', durasi_hari: 1, unit: 1, modal: '', jual: '', tarif_manual: false };
    if (jenis === 'antar-jemput') isi.detail = { id_bandara: '', nama_layanan: '', titik_tujuan: '', tanggal: '', jam: '', zona: 'WIB', unit: 1, modal: '', jual: '', tarif_manual: false };
    return isi;
  }
  function isiDariTemplate(t) {
    var isi = isiKosong('tour');
    isi.jumlah_peserta = t.jumlah_peserta_dasar || ''; isi.hari = t.hari || 1; isi.malam = t.malam || 0; isi.jalur = t.jalur || 'udara'; isi.rute = t.rute || '';
    function beriId(a, awalan) { return N.salin(a || []).map(function (x) { x.id = N.acak(awalan); return x; }); }
    isi.hotel = beriId(t.hotel, 'h'); isi.komponen = beriId(t.komponen, 'k'); isi.jadwal = beriId(t.jadwal, 'j');
    isi.hotel.forEach(function (h) { if (h.kamar_manual) h.peserta_acuan = isi.jumlah_peserta; });
    isi.komponen.forEach(function (c) { if (c.jumlah_manual) { c.peserta_acuan = isi.jumlah_peserta; c.hari_acuan = isi.hari; } });
    return isi;
  }

  /* =================================================================== editor */
  var TAB_TOUR = [['pelanggan', 'Pelanggan'], ['hotel', 'Hotel'], ['komponen', 'Komponen'], ['jadwal', 'Jadwal'], ['harga', 'Harga'], ['dokumen', 'Dokumen'], ['pembayaran', 'Pembayaran']];
  var TAB_LAIN = [['pelanggan', 'Pesanan'], ['komponen', 'Biaya tambahan'], ['harga', 'Harga'], ['dokumen', 'Dokumen'], ['pembayaran', 'Pembayaran']];
  var TAB_TPL = [['pelanggan', 'Info'], ['hotel', 'Hotel'], ['komponen', 'Komponen'], ['jadwal', 'Jadwal'], ['harga', 'Perhitungan']];
  function daftarTab() { return ED.mode === 'template' ? TAB_TPL : ED.isi.jenis_layanan === 'tour' ? TAB_TOUR : TAB_LAIN; }
  function aktif() { return ED && ED.ctx.hidup(); }
  function baru() { return !ED.id; }

  function mulaiEditor(ctx, o) {
    ED = { ctx: ctx, mode: o.mode || 'pesanan', id: o.id || null, paket: o.paket || null, isi: o.isi, namaTemplate: o.namaTemplate || '', dirty: false, kunci: N.acak(o.mode === 'template' ? 'tem' : 'psn'), tab: o.tab || 'pelanggan', master: N.api.intip('master.daftar', {}), buka: {}, formBayar: null, sibuk: false, akar: null };
    if (ED.isi) rangka();
    N.api.ambil('master.daftar', {}).then(function (m) {
      if (!ED || ED.ctx !== ctx || !ctx.hidup()) return;
      var tadinya = ED.master; ED.master = m;
      if (!tadinya && ED.isi && ED.isi.jenis_layanan !== 'tour' && ED.tab === 'pelanggan') panel();
    }, function () { });
  }
  function judulEditor() {
    if (ED.mode === 'template') return ED.namaTemplate || 'Template baru';
    return ED.isi.nama_pelanggan || (baru() ? 'Pesanan baru' : '(tanpa nama)');
  }
  function subEditor() {
    if (ED.mode === 'template') return 'Template paket standar';
    return (ED.paket ? ED.paket.pesanan.nomor_pesanan + ' · ' : 'Belum disimpan · ') + L.LAYANAN[ED.isi.jenis_layanan];
  }
  function rangka() {
    var akar = admin.kerangka({ judul: judulEditor(), sub: subEditor(), aktif: ED.mode === 'template' ? 'template' : 'pesanan', kembali: ED.mode === 'template' ? '#/admin/template' : '#/admin/pesanan', tanpaNav: true, aksi: '<button type="button" class="btn emas kecil" data-act="ed-simpan" id="ed-simpan">' + I('centang') + '<span>Simpan</span></button>' });
    akar.innerHTML = '<div class="editor"><div id="ed-status"></div><div class="tabs" role="tablist" aria-label="Bagian pesanan">' +
      daftarTab().map(function (t) { return '<button type="button" role="tab" class="tab" data-act="ed-tab" data-tab="' + t[0] + '" aria-selected="false">' + E(t[1]) + '</button>'; }).join('') +
      '</div><div id="ed-panel" role="tabpanel"></div></div><div class="bilah-hitung" id="ed-bilah" aria-live="off"></div>';
    ED.akar = akar.firstChild;
    ED.akar.addEventListener('input', diketik);
    ED.akar.addEventListener('change', diubah);
    ED.akar.addEventListener('toggle', function (ev) { var d = ev.target.getAttribute && ev.target.getAttribute('data-butir'); if (d) ED.buka[d] = ev.target.open; }, true);
    ED.akar.addEventListener('submit', function (ev) { ev.preventDefault(); if (ev.target.id === 'form-bayar') catatBayar(); });
    status(); if (ED.paket) cocokkanTunda(ED.paket); panel(); tandaiDirty(ED.dirty);
  }
  function tandaiDirty(v) {
    ED.dirty = v;
    var ini = ED;
    N.jaga = v ? function () { return ini.ctx.hidup() ? 'Perubahan belum disimpan.' : ''; } : null;
    var b = document.getElementById('ed-simpan'); if (b) b.classList.toggle('berubah', v || baru());
  }
  function status() {
    var w = document.getElementById('ed-status'); if (!w) return;
    if (ED.mode === 'template' || !ED.paket) { w.innerHTML = ''; return; }
    var p = ED.paket.pesanan;
    w.innerHTML = '<div class="strip-status"><span class="bp-status">' + N.lencana(p.status_pesanan) + N.lencana(p.status_pembayaran) + N.lencana('abu', 'Versi V' + p.versi_aktif) + (p.versi_disetujui && p.versi_disetujui !== p.versi_aktif ? N.lencana('diajukan', 'Tagihan masih V' + p.versi_disetujui) : '') + '</span>' +
      '<button type="button" class="btn garis kecil" data-act="ed-menu">' + I('titik') + '<span>Tindakan</span></button></div>';
  }
  function panel() {
    if (!aktif()) return;
    var el = document.getElementById('ed-panel'); if (!el) return;
    var fokus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.getAttribute('data-f') : null;
    if (ED.tab === 'dokumen' || ED.tab === 'pembayaran') simpanFormBayar();
    var f = { pelanggan: tabPelanggan, hotel: tabHotel, komponen: tabKomponen, jadwal: tabJadwal, harga: tabHarga, dokumen: tabDokumen, pembayaran: tabPembayaran }[ED.tab];
    el.innerHTML = f();
    Array.prototype.forEach.call(ED.akar.querySelectorAll('.tab'), function (b) {
      var on = b.getAttribute('data-tab') === ED.tab; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.classList.toggle('aktif', on);
      if (on) { var r = b.parentNode; var kiri = b.offsetLeft - r.offsetLeft; if (kiri < r.scrollLeft || kiri + b.offsetWidth > r.scrollLeft + r.clientWidth) r.scrollLeft = Math.max(0, kiri - 40); }
    });
    hitungUlang();
    if (fokus) { var x = el.querySelector('[data-f="' + fokus + '"]'); if (x) { try { x.focus({ preventScroll: true }); } catch (e) { /* abaikan */ } } }
  }
  N.aksi['ed-tab'] = function (el) {
    if (!aktif()) return;
    if (ED.tab === 'pembayaran') simpanFormBayar();
    ED.tab = el.getAttribute('data-tab'); panel(); window.scrollTo(0, 0);
  };

  /* ---------- pengikatan isian ---------- */
  function setJalur(obj, jalur, v) { var a = jalur.split('.'), o = obj; for (var i = 0; i < a.length - 1; i++) { o = o[a[i]]; if (!o) return; } o[a[a.length - 1]] = v; }
  function diketik(ev) {
    var el = ev.target, k = el.getAttribute && el.getAttribute('data-f');
    if (!k || !aktif() || el.closest('#form-bayar')) return;
    var v = ui.nilai(el), isi = ED.isi, a = k.split('.'), peserta = Number(isi.jumlah_peserta) || 0;
    if (k === 'nama_paket_standar') ED.namaTemplate = v;
    else if (k === 'harga_sepakat') { isi.harga_sepakat = v === '' || v === 0 ? null : v; isi.sepakat_peserta_acuan = isi.harga_sepakat === null ? 0 : peserta; }
    else if (a[0] === 'hotel' && a[2] === 'jumlah_kamar') { var h = isi.hotel[a[1]]; h.kamar_manual = true; h.jumlah_kamar = v; h.peserta_acuan = peserta; }
    else if (a[0] === 'komponen' && a[2] === 'jumlah') { var c = isi.komponen[a[1]]; c.jumlah_manual = true; c.jumlah = v; c.peserta_acuan = peserta; c.hari_acuan = Number(isi.hari) || 0; }
    else {
      setJalur(isi, k, v);
      if (a[0] === 'jadwal' && a[2] === 'kota') { var j = isi.jadwal[a[1]], z = L.zonaKota(v); if (!j.zona_manual && z) { j.zona = z; var s = ED.akar.querySelector('[data-f="jadwal.' + a[1] + '.zona"]'); if (s) s.value = z; } }
      if (a[0] === 'jadwal' && a[2] === 'zona') isi.jadwal[a[1]].zona_manual = true;
    }
    if (k === 'nama_pelanggan' || k === 'nama_paket_standar') { var j2 = document.querySelector('.atas-judul h1'); if (j2) j2.textContent = judulEditor(); }
    if (!ED.dirty) tandaiDirty(true);
    jadwalkanHitung();
  }
  function diubah(ev) {
    var el = ev.target, k = el.getAttribute && el.getAttribute('data-f');
    if (!k || !aktif() || el.closest('#form-bayar')) return;
    var isi = ED.isi, a = k.split('.'), m = ED.master;
    if (a[0] === 'komponen' && a[2] === 'dasar') {
      // ED.k masih hasil hitungan sebelum dasar diganti (hitung ulang baru berjalan di bingkai berikutnya)
      var c = isi.komponen[a[1]], tampil = ED.k && ED.k.komponen[a[1]] ? ED.k.komponen[a[1]].jumlah : 0;
      if (c.dasar === 'manual') { c.jumlah_manual = true; c.jumlah = tampil || 1; c.peserta_acuan = Number(isi.jumlah_peserta) || 0; c.hari_acuan = Number(isi.hari) || 0; }
      else { c.jumlah_manual = false; c.jumlah = 0; delete c.peserta_acuan; delete c.hari_acuan; }
      panel();
    } else if (isi.jenis_layanan === 'rental' && (k === 'detail.id_armada' || k === 'detail.kota' || k === 'detail.opsi_sopir')) {
      if (k === 'detail.id_armada' && m) { var arm = m.armada.filter(function (x) { return x.id === isi.detail.id_armada; })[0]; isi.detail.nama_armada = arm ? arm.nama : ''; isi.detail.kapasitas = arm ? arm.kapasitas : 0; }
      terapkanTarif(); panel();
    } else if (k === 'detail.id_bandara' && m) {
      var b = m.bandara.filter(function (x) { return x.id === isi.detail.id_bandara; })[0];
      isi.detail.nama_layanan = b ? b.nama_layanan : ''; isi.detail.jual = b && b.tarif ? b.tarif : ''; isi.detail.modal = b && b.modal ? b.modal : ''; isi.detail.tarif_manual = !!b && !b.tarif;
      panel();
    }
  }
  function terapkanTarif() {
    var d = ED.isi.detail, m = ED.master; if (!m) return;
    if (!d.id_armada || !d.kota) { d.tarif_manual = false; return; }
    var kota = m.kota.filter(function (x) { return x.kota === d.kota; })[0];
    var t = kota && m.tarif.filter(function (x) { return x.id_armada === d.id_armada && x.id_kota === kota.id && x.opsi === d.opsi_sopir; })[0];
    if (t && (t.tarif_per_hari || t.modal_per_hari)) { d.jual = t.tarif_per_hari || ''; d.modal = t.modal_per_hari || ''; d.tarif_manual = !t.tarif_per_hari; }
    else { d.jual = ''; d.modal = ''; d.tarif_manual = true; }
  }

  /* ---------- keluaran hitungan ---------- */
  var antreHitung = false;
  function jadwalkanHitung() { if (antreHitung) return; antreHitung = true; requestAnimationFrame(function () { antreHitung = false; if (aktif()) hitungUlang(); }); }
  function satuan() { return ED.isi.jenis_layanan === 'tour' ? 'orang' : 'pesanan'; }
  function keluaran(nama, html) { Array.prototype.forEach.call(ED.akar.parentNode.querySelectorAll('[data-out="' + nama + '"]'), function (x) { if (x.innerHTML !== html) x.innerHTML = html; }); }
  function setNilai(f, v) { var x = ED.akar.querySelector('[data-f="' + f + '"]'); if (x && document.activeElement !== x && x.value !== String(v)) x.value = v; }
  function kotakPeriksa(jenis, i, teks) { return '<div class="periksa">' + I('awas') + '<span>' + E(teks) + '</span><span class="baris-tombol"><button type="button" class="btn garis kecil" data-act="ed-sudah" data-jenis="' + jenis + '" data-i="' + i + '">Sudah diperiksa</button><button type="button" class="btn garis kecil" data-act="ed-otomatis" data-jenis="' + jenis + '" data-i="' + i + '">Hitung otomatis</button></span></div>'; }
  function untungKelas(v) { return v < 0 ? ' rugi' : ''; }

  function hitungUlang() {
    var isi = ED.isi, k = L.hitung(isi);
    ED.k = k;
    k.hotel.forEach(function (h, i) {
      keluaran('h' + i + 'judul', E(h.nama_hotel || h.kota || 'Hotel ' + (i + 1)));
      keluaran('h' + i + 'ringkas', E(h.kamar + ' kamar × ' + h.malam + ' malam'));
      keluaran('h' + i + 'sub', N.rp(h.sub_jual));
      keluaran('h' + i + 'rinci', (h.tanggal_masuk ? '<span>Check-in <b>' + E(N.tglPendek(h.tanggal_masuk)) + '</b> · keluar <b>' + E(N.tglPendek(h.tanggal_keluar)) + '</b></span>' : '<span>Isi tanggal berangkat untuk melihat tanggal inap.</span>') + '<span>Modal <b>' + N.rp(h.sub_modal) + '</b> · Jual <b>' + N.rp(h.sub_jual) + '</b></span>');
      if (!h.kamar_manual) setNilai('hotel.' + i + '.jumlah_kamar', h.kamar);
      keluaran('h' + i + 'mode', h.kamar_manual ? 'Diisi manual · <button type="button" class="tautan" data-act="ed-otomatis" data-jenis="hotel" data-i="' + i + '">hitung otomatis (' + h.kamar_default + ')</button>' : 'Otomatis: peserta ÷ isi per kamar');
      keluaran('h' + i + 'periksa', h.perlu_periksa ? kotakPeriksa('hotel', i, 'Periksa ulang: jumlah kamar diisi manual saat peserta ' + isi.hotel[i].peserta_acuan + ', sekarang ' + k.peserta + '.') : '');
    });
    k.komponen.forEach(function (c, i) {
      keluaran('k' + i + 'judul', E(c.nama || 'Komponen ' + (i + 1)));
      keluaran('k' + i + 'ringkas', E(c.kategori + ' · ' + c.uraian));
      keluaran('k' + i + 'sub', N.rp(c.sub_jual));
      keluaran('k' + i + 'rinci', '<span>Jumlah <b>' + N.angka(c.jumlah) + '</b></span><span>Modal <b>' + N.rp(c.sub_modal) + '</b> · Jual <b>' + N.rp(c.sub_jual) + '</b></span>');
      if (!c.manual) setNilai('komponen.' + i + '.jumlah', c.jumlah);
      if (c.dasar !== 'manual') keluaran('k' + i + 'mode', c.manual ? 'Diisi manual · <button type="button" class="tautan" data-act="ed-otomatis" data-jenis="komponen" data-i="' + i + '">hitung otomatis (' + N.angka(c.jumlah_otomatis) + ')</button>' : 'Otomatis: ' + E(c.uraian));
      keluaran('k' + i + 'periksa', c.perlu_periksa ? kotakPeriksa('komponen', i, 'Periksa ulang: jumlah diisi manual sebelum peserta atau durasi berubah.') : '');
    });
    var kurangJadwal = {};
    if (ED.mode !== 'template') L.periksaJadwal(isi).forEach(function (x) { kurangJadwal[x.i] = x.pesan; });
    (isi.jadwal || []).forEach(function (j, i) {
      var t = j.tanggal || (isi.tanggal_berangkat && Number(j.hari_ke) ? L.tambahHari(isi.tanggal_berangkat, Number(j.hari_ke) - 1) : '');
      keluaran('j' + i + 'tgl', 'Hari ' + E(j.hari_ke || '?') + (t ? ' · ' + E(L.formatTanggalHari(t)) : ''));
      keluaran('j' + i + 'periksa', kurangJadwal[i] ? '<div class="periksa">' + I('awas') + '<span>Perbaiki sebelum penawaran atau persetujuan: ' + E(kurangJadwal[i]) + '.</span></div>' : '');
    });
    if (isi.detail) keluaran('utama', k.utama ? '<span>' + E(k.utama.uraian) + '</span><span>Modal <b>' + N.rp(k.utama.sub_modal) + '</b> · Jual <b>' + N.rp(k.utama.sub_jual) + '</b></span>' : '');
    keluaran('subtotal-hotel', N.rp(L.jumlahkan(k.hotel, function (x) { return x.sub_jual; })));
    keluaran('subtotal-komponen', N.rp(L.jumlahkan(k.komponen, function (x) { return x.sub_jual; })));

    // peringatan
    var w = k.peringatan.filter(function (p) { return !(ED.mode === 'template' && p.kode === 'MALAM_KOSONG'); });
    keluaran('peringatan', w.length ? '<ul class="daftar-awas">' + w.map(function (p) { return '<li class="' + p.tingkat + '">' + I(p.tingkat === 'info' ? 'info' : 'awas') + '<span>' + E(p.teks) + '</span></li>'; }).join('') + '</ul>' : '');

    // empat angka negosiasi
    var s = satuan(), sepakat = k.harga_sepakat;
    keluaran('n-modal', N.rp(k.modal_per_orang));
    keluaran('n-usulan', N.rp(k.usulan_per_orang));
    keluaran('n-sepakat', sepakat === null ? '<span class="redup">Belum diisi</span>' : N.rp(sepakat));
    keluaran('n-untung', '<span class="' + untungKelas(k.keuntungan).trim() + '">' + N.rp(k.keuntungan) + '</span>');
    keluaran('n-untung-rinci', N.rp(k.keuntungan_per_orang) + ' per ' + s + ' · margin ' + L.persen(k.margin) + (sepakat === null ? ' · memakai harga usulan' : ''));
    var kartuUntung = ED.akar.querySelector('.angka-untung'); if (kartuUntung) kartuUntung.classList.toggle('rugi', k.keuntungan < 0);
    keluaran('selisih', sepakat === null ? 'Isi harga sepakat untuk melihat selisih dari usulan.' : 'Selisih dari usulan: <b class="uang' + (k.selisih_per_orang < 0 ? ' rugi' : '') + '">' + (k.selisih_per_orang > 0 ? '+' : '') + N.rp(k.selisih_per_orang) + '</b> per ' + s + (k.pembagi > 1 ? ' <span class="uang">(total ' + (k.selisih_total > 0 ? '+' : '') + N.rp(k.selisih_total) + ')</span>' : '') +
      // usulan per orang dibulatkan ke atas, jadi selisih total tidak selalu sama dengan selisih per orang × peserta
      (k.pembagi > 1 && k.selisih_per_orang * k.pembagi !== k.selisih_total ? '<br><small class="bantu">Selisih total dihitung dari total usulan ' + N.rp(k.total_usulan) + ' (sebelum pembulatan per ' + s + ').</small>' : ''));
    keluaran('dampak', '<span>Total ' + (sepakat === null ? 'usulan' : 'disepakati') + ' <b>' + N.rp(k.pendapatan) + '</b></span><span class="' + untungKelas(k.keuntungan).trim() + '">Keuntungan <b>' + N.rp(k.keuntungan) + '</b> (' + L.persen(k.margin) + ')</span>');
    keluaran('konfirmasi-sepakat', k.sepakat_perlu_konfirmasi ? '<div class="periksa bahaya">' + I('awas') + '<span>Peserta berubah dari ' + E(isi.sepakat_peserta_acuan) + ' ke ' + k.peserta + '. Total disepakati menjadi <b>' + N.rp(k.total_disepakati) + '</b>.</span><span class="baris-tombol"><button type="button" class="btn emas kecil" data-act="ed-konfirmasi-sepakat">Konfirmasi ' + N.rp(sepakat) + ' per orang</button></span></div>' : '');
    keluaran('rincian', '<dl class="rincian">' + [
      ['Total modal (HPP)', N.rp(k.total_hpp)], ['Total harga jual', N.rp(k.total_kotor)], ['Diskon', k.diskon ? N.rp(-k.diskon) : N.rp(0)], ['Total harga usulan', N.rp(k.total_usulan)],
      s === 'orang' ? ['Usulan per orang (dibulatkan ke atas Rp1.000)', N.rp(k.usulan_per_orang)] : null,
      ED.mode === 'template' ? null : ['Total disepakati', k.total_disepakati === null ? 'Belum diisi' : N.rp(k.total_disepakati)],
      ['Perkiraan keuntungan (' + k.label_keuntungan + ')', '<span class="' + untungKelas(k.keuntungan).trim() + '">' + N.rp(k.keuntungan) + '</span>']
    ].filter(Boolean).map(function (r) { return '<div><dt>' + E(r[0]) + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>');

    bilah(k);
  }
  function bilah(k) {
    var el = document.getElementById('ed-bilah'); if (!el) return;
    var s = satuan(), html;
    function sel(label, nilai, kelas) { return '<div class="' + (kelas || '') + '"><span>' + label + '</span><strong>' + nilai + '</strong></div>'; }
    if (ED.tab === 'harga' && ED.mode !== 'template') {
      el.className = 'bilah-hitung empat';
      html = sel('Modal/' + s, N.rp(k.modal_per_orang)) + sel('Usulan/' + s, N.rp(k.usulan_per_orang)) + sel('Sepakat/' + s, k.harga_sepakat === null ? '—' : N.rp(k.harga_sepakat)) + sel('Sisa untung', N.rp(k.keuntungan), 'untung' + untungKelas(k.keuntungan));
    } else {
      el.className = 'bilah-hitung';
      var total = k.pendapatan, per = k.harga_sepakat === null ? k.usulan_per_orang : k.harga_sepakat;
      html = sel(ED.mode === 'template' ? 'Total usulan' : 'Total penawaran', N.rp(total)) + sel('Per ' + s, N.rp(per)) + sel('Keuntungan', N.rp(k.keuntungan), 'untung' + untungKelas(k.keuntungan));
    }
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  /* ---------- tab: pelanggan / info ---------- */
  function bagian(judul, isi, aksi) { return '<section class="kartu pad bagian">' + (judul ? '<div class="judul-baris"><h2 class="judul-bagian">' + E(judul) + '</h2>' + (aksi || '') + '</div>' : '') + isi + '</section>'; }
  function galatGrup(k) { return '<div class="medan galat-grup"><p class="galat" data-g="' + k + '" role="alert"></p></div>'; }
  function kisiForm(a) { return '<div class="kisi-form">' + a.join('') + '</div>'; }
  function tabPelanggan() {
    var i = ED.isi, tour = i.jenis_layanan === 'tour', h = '';
    if (ED.mode === 'template') {
      return bagian('Info template', kisiForm([
        F.teks({ nama: 'nama_paket_standar', label: 'Nama template', nilai: ED.namaTemplate, wajib: true, maks: 120, kelas: 'penuh-kolom' }),
        F.angka({ nama: 'jumlah_peserta', label: 'Jumlah peserta dasar', nilai: i.jumlah_peserta, wajib: true }),
        F.pilih({ nama: 'jalur', label: 'Jalur', nilai: i.jalur, opsi: [['udara', 'Udara'], ['laut', 'Laut']] }),
        F.angka({ nama: 'hari', label: 'Durasi (hari)', nilai: i.hari, wajib: true }),
        F.angka({ nama: 'malam', label: 'Jumlah malam', nilai: i.malam, wajib: true }),
        F.area({ nama: 'rute', label: 'Rute', nilai: i.rute, maks: 300, baris: 2, kelas: 'penuh-kolom' })
      ])) + '<p class="bantu">Template menyimpan peserta dasar, durasi, rute, hotel, komponen, dan jadwal.</p>';
    }
    var pelanggan = [
      F.teks({ nama: 'nama_pelanggan', label: 'Nama pelanggan / instansi', nilai: i.nama_pelanggan, wajib: true, maks: 120, auto: 'off' }),
      F.teks({ nama: 'no_wa', label: 'Nomor WhatsApp (opsional)', nilai: i.no_wa, maks: 30, jenis: 'tel', mode: 'tel', contoh: '081234567890' })
    ];
    h += bagian('Pelanggan', kisiForm(pelanggan));
    if (tour) {
      h += bagian('Perjalanan', kisiForm([
        F.angka({ nama: 'jumlah_peserta', label: 'Jumlah peserta', nilai: i.jumlah_peserta, wajib: true }),
        F.tanggal({ nama: 'tanggal_berangkat', label: 'Tanggal berangkat', nilai: i.tanggal_berangkat }),
        F.angka({ nama: 'hari', label: 'Durasi (hari)', nilai: i.hari, wajib: true }),
        F.angka({ nama: 'malam', label: 'Jumlah malam', nilai: i.malam, wajib: true }),
        F.pilih({ nama: 'jalur', label: 'Jalur', nilai: i.jalur, opsi: [['udara', 'Udara'], ['laut', 'Laut']] }),
        F.area({ nama: 'rute', label: 'Rute', nilai: i.rute, maks: 300, baris: 2, kelas: 'penuh-kolom', contoh: 'Makassar – Yogyakarta – Borobudur' })
      ]));
    } else h += i.jenis_layanan === 'rental' ? formRental() : formBandara();
    h += bagian('Catatan', F.area({ nama: 'catatan_pelanggan', label: 'Catatan untuk pelanggan', nilai: i.catatan_pelanggan, maks: 1500, bantu: 'Tampil di dokumen penawaran.' }) + F.area({ nama: 'catatan_internal', label: 'Catatan internal', nilai: i.catatan_internal, maks: 1500, bantu: 'Hanya untuk Anda. Tidak pernah tampil di dokumen pelanggan.' }));
    return h + '<div data-out="peringatan"></div>';
  }
  function pilihanMaster(daftar, nilai, label, teksSimpan, kosong) {
    var o = [['', kosong]].concat(daftar.map(function (x) { return [x.v, x.t]; }));
    if (nilai && !daftar.some(function (x) { return x.v === nilai; })) o.push([nilai, (teksSimpan || nilai) + ' (tersimpan)']);
    return o;
  }
  function formRental() {
    var d = ED.isi.detail, m = ED.master;
    if (!m) return bagian('Mobil', ui.kerangka('baris', 1));
    var armada = pilihanMaster(m.armada.map(function (a) { return { v: a.id, t: a.nama + ' (' + a.kapasitas + ' kursi)' }; }), d.id_armada, 'Mobil', d.nama_armada, 'Pilih mobil');
    var kota = pilihanMaster(m.kota.map(function (a) { return { v: a.kota, t: a.kota }; }), d.kota, 'Kota', d.kota, 'Pilih kota');
    return bagian('Mobil & jadwal', (!m.armada.length || !m.kota.length ? '<p class="bantu">Belum ada mobil atau kota. Tambahkan di menu <a class="tautan" href="#/admin/rental">Rental Mobil</a>.</p>' : '') + kisiForm([
      F.pilih({ nama: 'detail.id_armada', label: 'Mobil', nilai: d.id_armada, opsi: armada, wajib: true }),
      F.pilih({ nama: 'detail.kota', label: 'Kota', nilai: d.kota, opsi: kota, wajib: true }),
      F.pilih({ nama: 'detail.opsi_sopir', label: 'Opsi', nilai: d.opsi_sopir, opsi: [['dengan sopir', 'Dengan sopir'], ['lepas kunci', 'Lepas kunci']] }),
      F.tanggal({ nama: 'detail.tanggal_mulai', label: 'Tanggal mulai', nilai: d.tanggal_mulai }),
      F.angka({ nama: 'detail.durasi_hari', label: 'Durasi (hari)', nilai: d.durasi_hari, wajib: true }),
      F.angka({ nama: 'detail.unit', label: 'Jumlah unit', nilai: d.unit, wajib: true }),
      F.angka({ nama: 'jumlah_peserta', label: 'Jumlah penumpang', nilai: ED.isi.jumlah_peserta })
    ])) + bagian('Tarif per unit per hari', (d.tarif_manual ? '<p class="catatan-info">' + I('info') + '<span>Kombinasi ini belum punya tarif master. Isi manual; tarif master tidak berubah.</span></p>' : '') + kisiForm([
      F.uang({ nama: 'detail.modal', label: 'Harga modal', nilai: d.modal, wajib: true }), F.uang({ nama: 'detail.jual', label: 'Harga jual', nilai: d.jual, wajib: true })
    ]) + '<div class="rinci-butir" data-out="utama"></div>');
  }
  function formBandara() {
    var d = ED.isi.detail, m = ED.master;
    if (!m) return bagian('Layanan', ui.kerangka('baris', 1));
    var o = pilihanMaster(m.bandara.map(function (a) { return { v: a.id, t: a.nama_layanan }; }), d.id_bandara, 'Layanan', d.nama_layanan, 'Pilih layanan');
    return bagian('Layanan bandara', (!m.bandara.length ? '<p class="bantu">Belum ada layanan. Tambahkan di menu <a class="tautan" href="#/admin/bandara">Antar-Jemput</a>.</p>' : '') + kisiForm([
      F.pilih({ nama: 'detail.id_bandara', label: 'Layanan', nilai: d.id_bandara, opsi: o, wajib: true, kelas: 'penuh-kolom' }),
      F.teks({ nama: 'detail.titik_tujuan', label: 'Titik tujuan / penjemputan', nilai: d.titik_tujuan, wajib: true, maks: 200, kelas: 'penuh-kolom' }),
      F.tanggal({ nama: 'detail.tanggal', label: 'Tanggal', nilai: d.tanggal }),
      F.jam({ nama: 'detail.jam', label: 'Jam', nilai: d.jam }),
      F.pilih({ nama: 'detail.zona', label: 'Zona waktu', nilai: d.zona, opsi: L.ZONA }),
      F.angka({ nama: 'detail.unit', label: 'Jumlah perjalanan', nilai: d.unit, wajib: true }),
      F.angka({ nama: 'jumlah_peserta', label: 'Jumlah penumpang', nilai: ED.isi.jumlah_peserta })
    ])) + bagian('Tarif per perjalanan', kisiForm([F.uang({ nama: 'detail.modal', label: 'Harga modal', nilai: d.modal, wajib: true }), F.uang({ nama: 'detail.jual', label: 'Harga jual', nilai: d.jual, wajib: true })]) + '<div class="rinci-butir" data-out="utama"></div>');
  }

  /* ---------- tab: hotel, komponen, jadwal ---------- */
  function butir(jenis, i, id, awalan, isi, jumlahButir) {
    var kunci = jenis + ':' + id, buka = ED.buka[kunci] !== undefined ? ED.buka[kunci] : jumlahButir <= 2;
    return '<details class="kartu butir" data-butir="' + E(kunci) + '"' + (buka ? ' open' : '') + '><summary><span class="butir-judul"><strong data-out="' + awalan + i + 'judul"></strong><span data-out="' + awalan + i + 'ringkas"></span></span><span class="butir-sub" data-out="' + awalan + i + 'sub"></span>' + I('bawah', 'butir-panah') + '</summary>' +
      '<div class="butir-isi">' + isi + '<div data-out="' + awalan + i + 'periksa"></div><div class="rinci-butir" data-out="' + awalan + i + 'rinci"></div><div class="butir-aksi">' +
      '<button type="button" class="btn-ikon" data-act="ed-geser" data-jenis="' + jenis + '" data-i="' + i + '" data-arah="-1" aria-label="Naikkan"' + (i === 0 ? ' disabled' : '') + '>' + I('atas') + '</button>' +
      '<button type="button" class="btn-ikon" data-act="ed-geser" data-jenis="' + jenis + '" data-i="' + i + '" data-arah="1" aria-label="Turunkan"' + (i === jumlahButir - 1 ? ' disabled' : '') + '>' + I('bawah') + '</button>' +
      '<button type="button" class="btn garis kecil hapus" data-act="ed-hapus-butir" data-jenis="' + jenis + '" data-i="' + i + '">' + I('sampah') + '<span>Hapus</span></button></div></div></details>';
  }
  function tombolTambah(jenis, teks) { return '<button type="button" class="btn garis penuh" data-act="ed-tambah" data-jenis="' + jenis + '">' + I('tambah') + '<span>' + E(teks) + '</span></button>'; }
  function tabHotel() {
    var a = ED.isi.hotel;
    var kartu = a.map(function (h, i) {
      var p = 'hotel.' + i + '.';
      return butir('hotel', i, h.id, 'h', kisiForm([
        F.teks({ nama: p + 'kota', label: 'Kota', nilai: h.kota, wajib: true, maks: 80 }),
        F.teks({ nama: p + 'nama_hotel', label: 'Nama hotel', nilai: h.nama_hotel, maks: 120 }),
        F.angka({ nama: p + 'malam', label: 'Jumlah malam', nilai: h.malam, wajib: true }),
        F.angka({ nama: p + 'jeda_malam', label: 'Malam di perjalanan sebelumnya', nilai: h.jeda_malam, bantu: 'Mis. bermalam di kapal.' }),
        F.angka({ nama: p + 'isi_per_kamar', label: 'Isi per kamar', nilai: h.isi_per_kamar, wajib: true }),
        '<div>' + F.angka({ nama: p + 'jumlah_kamar', label: 'Jumlah kamar', nilai: h.kamar_manual ? h.jumlah_kamar : '' }) + '<p class="bantu mode" data-out="h' + i + 'mode"></p></div>',
        F.uang({ nama: p + 'modal', label: 'Modal per kamar/malam', nilai: h.modal, wajib: true }),
        F.uang({ nama: p + 'jual', label: 'Jual per kamar/malam', nilai: h.jual, wajib: true })
      ]), a.length);
    }).join('');
    return galatGrup('hotel') + (a.length ? '<div class="tumpuk">' + kartu + '</div><p class="subtotal">Subtotal hotel (jual) <strong data-out="subtotal-hotel"></strong></p>' : ui.kosong('ranjang', 'Belum ada hotel', 'Lewati bila perjalanan tanpa menginap.')) + tombolTambah('hotel', 'Tambah hotel') + '<div data-out="peringatan"></div>';
  }
  var LABEL_KALI = { peserta: 'Kali per peserta', kamar_malam: 'Pengali', unit_hari: 'Jumlah unit', hari: 'Kali per hari' };
  function tabKomponen() {
    var a = ED.isi.komponen, tour = ED.isi.jenis_layanan === 'tour';
    var dasar = Object.keys(L.DASAR).filter(function (k) { return tour || k !== 'kamar_malam'; }).map(function (k) { return [k, L.DASAR[k]]; });
    var kartu = a.map(function (c, i) {
      var p = 'komponen.' + i + '.', f = [
        F.teks({ nama: p + 'nama', label: 'Nama komponen', nilai: c.nama, wajib: true, maks: 120, kelas: 'penuh-kolom' }),
        F.pilih({ nama: p + 'kategori', label: 'Kategori', nilai: c.kategori, opsi: L.KATEGORI }),
        F.pilih({ nama: p + 'dasar', label: 'Dasar hitung', nilai: c.dasar, opsi: dasar })
      ];
      if (LABEL_KALI[c.dasar]) f.push(F.angka({ nama: p + 'pengali', label: LABEL_KALI[c.dasar], nilai: c.pengali }));
      if (c.dasar === 'unit_hari') f.push(F.angka({ nama: p + 'kapasitas', label: 'Kursi per unit (opsional)', nilai: c.kapasitas || '' }));
      f.push('<div>' + F.angka({ nama: p + 'jumlah', label: 'Jumlah', nilai: c.jumlah_manual || c.dasar === 'manual' ? c.jumlah : '' }) + (c.dasar === 'manual' ? '' : '<p class="bantu mode" data-out="k' + i + 'mode"></p>') + '</div>');
      f.push(F.uang({ nama: p + 'modal', label: 'Harga modal satuan', nilai: c.modal, wajib: true }), F.uang({ nama: p + 'jual', label: 'Harga jual satuan', nilai: c.jual, wajib: true }));
      return butir('komponen', i, c.id, 'k', kisiForm(f), a.length);
    }).join('');
    return galatGrup('komponen') + (a.length ? '<div class="tumpuk">' + kartu + '</div><p class="subtotal">Subtotal komponen (jual) <strong data-out="subtotal-komponen"></strong></p>' : ui.kosong('daftar', tour ? 'Belum ada komponen' : 'Tidak ada biaya tambahan', tour ? 'Tambahkan transportasi, makan, tiket, dan lainnya.' : 'Opsional, misalnya BBM, tol, atau parkir.')) + tombolTambah('komponen', 'Tambah komponen') + '<div data-out="peringatan"></div>';
  }
  function tabJadwal() {
    var a = ED.isi.jadwal;
    var kartu = a.map(function (j, i) {
      var p = 'jadwal.' + i + '.';
      return '<div class="kartu pad baris-jadwal"><div class="judul-baris"><strong data-out="j' + i + 'tgl"></strong><button type="button" class="btn-ikon" data-act="ed-hapus-butir" data-jenis="jadwal" data-i="' + i + '" aria-label="Hapus kegiatan">' + I('sampah') + '</button></div><div class="kisi-jadwal">' +
        F.angka({ nama: p + 'hari_ke', label: 'Hari ke-', nilai: j.hari_ke, wajib: true }) + F.jam({ nama: p + 'jam', label: 'Jam', nilai: j.jam }) + F.pilih({ nama: p + 'zona', label: 'Zona', nilai: j.zona || 'WIB', opsi: L.ZONA }) +
        F.teks({ nama: p + 'kota', label: 'Kota', nilai: j.kota, maks: 80, kelas: 'lebar-penuh' }) + F.teks({ nama: p + 'kegiatan', label: 'Kegiatan', nilai: j.kegiatan, wajib: true, maks: 300, kelas: 'lebar-penuh' }) +
        F.tanggal({ nama: p + 'tanggal', label: 'Tanggal khusus (opsional)', nilai: j.tanggal, kelas: 'lebar-penuh' }) + '</div><div data-out="j' + i + 'periksa"></div></div>';
    }).join('');
    return galatGrup('jadwal') + '<p class="bantu">Urutan pada dokumen mengikuti hari dan jam. Zona waktu terisi otomatis dari kota.</p>' + (a.length ? '<div class="tumpuk">' + kartu + '</div>' : ui.kosong('kalender', 'Belum ada jadwal', 'Tambahkan kegiatan per hari.')) + tombolTambah('jadwal', 'Tambah kegiatan');
  }
  N.aksi['ed-tambah'] = function (el) {
    if (!aktif()) return;
    var j = el.getAttribute('data-jenis'), i = ED.isi, x;
    if (j === 'hotel') {
      var terpakai = i.hotel.reduce(function (s, h) { return s + (Number(h.malam) || 0) + (Number(h.jeda_malam) || 0); }, 0);
      x = { id: N.acak('h'), kota: '', nama_hotel: '', jeda_malam: '', malam: Math.max(1, (Number(i.malam) || 0) - terpakai), isi_per_kamar: 2, kamar_manual: false, jumlah_kamar: 0, modal: '', jual: '' };
    } else if (j === 'komponen') x = { id: N.acak('k'), kategori: 'Lain-lain', nama: '', dasar: i.jenis_layanan === 'tour' ? 'peserta' : 'paket', pengali: 1, jumlah_manual: false, jumlah: 0, kapasitas: 0, modal: '', jual: '' };
    else {
      var akhir = i.jadwal[i.jadwal.length - 1];
      x = { id: N.acak('j'), hari_ke: akhir ? akhir.hari_ke : 1, tanggal: '', jam: '', zona: akhir ? akhir.zona : 'WIB', zona_manual: false, kota: akhir ? akhir.kota : '', kegiatan: '' };
    }
    i[j].push(x);
    if (j !== 'jadwal') { i[j].forEach(function (y) { var k = j + ':' + y.id; if (ED.buka[k] === undefined) ED.buka[k] = false; }); ED.buka[j + ':' + x.id] = true; }
    tandaiDirty(true); panel();
    var f = ED.akar.querySelector('[data-f="' + j + '.' + (i[j].length - 1) + '.' + (j === 'hotel' ? 'kota' : j === 'komponen' ? 'nama' : 'kegiatan') + '"]');
    if (f) { f.scrollIntoView({ block: 'center' }); if (!window.matchMedia('(pointer: coarse)').matches) f.focus({ preventScroll: true }); }
  };
  N.aksi['ed-hapus-butir'] = function (el) {
    if (!aktif()) return;
    var j = el.getAttribute('data-jenis'), n = Number(el.getAttribute('data-i')), x = ED.isi[j][n], ini = ED;
    if (!x) return;
    function hapus() { if (ED !== ini || !aktif()) return; var p = ED.isi[j].indexOf(x); if (p >= 0) ED.isi[j].splice(p, 1); tandaiDirty(true); panel(); }
    var kosong = j === 'jadwal' ? !x.kegiatan : !(x.nama || x.nama_hotel || x.modal || x.jual);
    if (kosong) hapus();
    else ui.konfirmasi({ judul: 'Hapus ' + (j === 'jadwal' ? 'kegiatan' : j) + ' ini?', pesan: x.nama || x.nama_hotel || x.kegiatan || x.kota || '', ya: 'Hapus', bahaya: true }).then(function (ya) { if (ya) hapus(); });
  };
  N.aksi['ed-geser'] = function (el) {
    if (!aktif()) return;
    var a = ED.isi[el.getAttribute('data-jenis')], i = Number(el.getAttribute('data-i')), k = i + Number(el.getAttribute('data-arah'));
    if (k < 0 || k >= a.length) return;
    var t = a[i]; a[i] = a[k]; a[k] = t; tandaiDirty(true); panel();
  };
  N.aksi['ed-sudah'] = function (el) {
    if (!aktif()) return;
    var x = ED.isi[el.getAttribute('data-jenis')][Number(el.getAttribute('data-i'))];
    x.peserta_acuan = Number(ED.isi.jumlah_peserta) || 0; x.hari_acuan = Number(ED.isi.hari) || 0; tandaiDirty(true); hitungUlang();
  };
  N.aksi['ed-otomatis'] = function (el) {
    if (!aktif()) return;
    var j = el.getAttribute('data-jenis'), i = Number(el.getAttribute('data-i')), x = ED.isi[j][i];
    if (j === 'hotel') { x.kamar_manual = false; x.jumlah_kamar = 0; delete x.peserta_acuan; } else { x.jumlah_manual = false; x.jumlah = 0; delete x.peserta_acuan; delete x.hari_acuan; }
    tandaiDirty(true); panel();
  };

  /* ---------- tab: harga ---------- */
  function tabHarga() {
    var i = ED.isi, s = satuan();
    if (ED.mode === 'template') return bagian('Perhitungan template', '<div data-out="rincian"></div><p class="bantu">Diskon dan harga sepakat diisi pada tiap pesanan.</p>') + '<div data-out="peringatan"></div>';
    return '<div class="empat-angka">' +
      '<div class="kartu angka"><span>Modal per ' + s + '</span><strong data-out="n-modal"></strong></div>' +
      '<div class="kartu angka"><span>Harga usulan per ' + s + '</span><strong data-out="n-usulan"></strong></div>' +
      '<div class="kartu angka sepakat"><span>Harga sepakat per ' + s + '</span><strong data-out="n-sepakat"></strong></div>' +
      '<div class="kartu angka angka-untung"><span>Sisa keuntungan</span><strong data-out="n-untung"></strong><small data-out="n-untung-rinci"></small></div></div>' +
      bagian('Negosiasi', F.uang({ nama: 'harga_sepakat', label: i.jenis_layanan === 'tour' ? 'Harga sepakat per orang' : 'Harga sepakat (total pesanan)', nilai: i.harga_sepakat }) +
        '<div class="dampak" data-out="dampak"></div><p class="selisih" data-out="selisih"></p><div data-out="konfirmasi-sepakat"></div>' +
        '<div class="baris-tombol"><button type="button" class="btn garis kecil" data-act="ed-pakai-usulan">Pakai harga usulan</button><button type="button" class="btn garis kecil" data-act="ed-kosongkan">Kosongkan</button><button type="button" class="btn emas kecil" data-act="ed-pratinjau">' + I('mata') + '<span>Pratinjau dokumen pelanggan</span></button></div>') +
      bagian('Diskon', kisiForm([F.uang({ nama: 'diskon', label: 'Diskon (rupiah)', nilai: i.diskon }), F.teks({ nama: 'catatan_diskon', label: 'Alasan diskon', nilai: i.catatan_diskon, maks: 300 })]) + '<p class="bantu">Diskon memengaruhi harga usulan. Harga sepakat adalah angka akhir dan sudah mencakup diskon.</p>') +
      bagian('Rincian internal', '<div data-out="rincian"></div>') + '<div data-out="peringatan"></div>';
  }
  function setSepakat(v) { ED.isi.harga_sepakat = v; ED.isi.sepakat_peserta_acuan = v === null ? 0 : Number(ED.isi.jumlah_peserta) || 0; var x = ED.akar.querySelector('[data-f="harga_sepakat"]'); if (x) { x.value = v === null ? '' : N.angka(v); var m = x.closest('.medan'); m.classList.remove('salah'); m.querySelector('[data-g]').textContent = ''; } tandaiDirty(true); hitungUlang(); }
  N.aksi['ed-pakai-usulan'] = function () { if (!aktif()) return; var u = L.hitung(ED.isi).usulan_per_orang; if (!u) { ui.toast('Harga usulan masih nol. Lengkapi komponen dulu.', 'info'); return; } setSepakat(u); };
  N.aksi['ed-kosongkan'] = function () { if (aktif() && ED.isi.harga_sepakat !== null) setSepakat(null); };
  N.aksi['ed-konfirmasi-sepakat'] = function () { if (!aktif()) return; ED.isi.sepakat_peserta_acuan = Number(ED.isi.jumlah_peserta) || 0; tandaiDirty(true); hitungUlang(); ui.toast('Harga sepakat dikonfirmasi. Jangan lupa simpan.', 'sukses'); };

  /* ---------- pratinjau dokumen pelanggan (tanpa modal & keuntungan) ---------- */
  function htmlPelanggan(isi) {
    var p = L.dataPelanggan(isi);
    var h = '<div class="pratinjau"><h3>' + E(L.judulDokumen('penawaran', p.jenis)) + '</h3><dl class="rincian">' + p.info.map(function (r) { return '<div><dt>' + E(r[0]) + '</dt><dd>' + E(r[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (p.hotel.length) h += '<h4>Akomodasi</h4><ul class="pra-daftar">' + p.hotel.map(function (x) { return '<li><strong>' + E(x.nama) + ' · ' + E(x.kota) + '</strong><span>' + (x.masuk ? E(N.tglPendek(x.masuk)) + ' – ' + E(N.tglPendek(x.keluar)) + ' · ' : '') + x.malam + ' malam · ' + x.kamar + ' kamar</span></li>'; }).join('') + '</ul>';
    if (p.jadwal.length) h += '<h4>Rencana perjalanan</h4>' + p.jadwal.map(function (g) { return '<p class="pra-hari">Hari ' + g.hari_ke + (g.tanggal ? ' · ' + E(L.formatTanggalHari(g.tanggal)) : '') + '</p><ul class="pra-jadwal">' + g.baris.map(function (b) { return '<li><span>' + (b.jam ? E(b.jam + ' ' + b.zona) : '–') + '</span><span>' + (b.kota ? '<b>' + E(b.kota) + '</b> · ' : '') + E(b.kegiatan) + '</span></li>'; }).join('') + '</ul>'; }).join('');
    h += '<h4>Rincian layanan</h4><ul class="pra-layanan">' + p.layanan.map(function (x) { return '<li><span><strong>' + E(x.nama) + '</strong><small>' + E(x.uraian) + (x.harga > 0 ? ' · @ ' + N.rp(x.harga) : '') + '</small></span><b>' + (x.subtotal > 0 ? N.rp(x.subtotal) : 'Termasuk') + '</b></li>'; }).join('') + '</ul>';
    h += '<dl class="rincian total">' + p.ringkas.map(function (r) { return '<div><dt>' + E(r[0]) + '</dt><dd>' + N.rp(r[1]) + '</dd></div>'; }).join('') + '<div class="tebal"><dt>' + (p.final ? 'Total disepakati' : 'Total harga usulan') + '</dt><dd>' + N.rp(p.total) + '</dd></div>' + (p.jenis === 'tour' ? '<div><dt>' + (p.final ? 'Harga per orang' : 'Usulan per orang') + ' (' + p.peserta + ' orang)</dt><dd>' + N.rp(p.per_orang) + '</dd></div>' : '') + '</dl>';
    if (p.catatan_zona) h += '<p class="bantu">' + E(p.catatan_zona) + '</p>';
    if (p.catatan) h += '<h4>Catatan</h4><p class="pra-catatan">' + E(p.catatan) + '</p>';
    return h + '</div>';
  }
  N.aksi['ed-pratinjau'] = function () { if (aktif()) ui.lapisan({ judul: 'Pratinjau dokumen pelanggan', kelas: 'lebar', html: htmlPelanggan(ED.isi), kaki: '<button type="button" class="btn emas" data-tutup>Tutup</button>' }); };

  /* =================================================================== simpan */
  function tabDariGalat(k) {
    var a = k.split('.')[0];
    if (a === 'hotel' || a === 'komponen' || a === 'jadwal') return a;
    if (a === 'diskon' || a === 'harga_sepakat' || a === 'catatan_diskon') return 'harga';
    return 'pelanggan';
  }
  function tampilkanGalat(fields) {
    var urut = daftarTab().map(function (t) { return t[0]; });
    var kunci = Object.keys(fields).sort(function (a, b) { return urut.indexOf(tabDariGalat(a)) - urut.indexOf(tabDariGalat(b)); });
    var tab = tabDariGalat(kunci[0]); if (urut.indexOf(tab) < 0) tab = 'pelanggan';
    // buka butir yang bermasalah
    kunci.forEach(function (k) { var a = k.split('.'); if ((a[0] === 'hotel' || a[0] === 'komponen') && a[1] !== undefined && ED.isi[a[0]][a[1]]) ED.buka[a[0] + ':' + ED.isi[a[0]][a[1]].id] = true; });
    ED.tab = tab; panel();
    var diTab = {}; kunci.forEach(function (k) { if (tabDariGalat(k) === tab) diTab[k] = fields[k]; });
    var sisa = ui.tunjukGalat(ED.akar, diTab);
    var lain = kunci.length - Object.keys(diTab).length;
    ui.toast((sisa[0] || 'Periksa isian yang ditandai.') + (lain ? ' Ada ' + lain + ' isian lain di tab berbeda.' : ''), 'galat');
  }
  function kunciEditor(v) { ED.sibuk = v; if (ED.akar) { if (v) ED.akar.setAttribute('inert', ''); else ED.akar.removeAttribute('inert'); } }
  function simpan() {
    if (!aktif() || ED.sibuk) return;
    if (ED.mode === 'template') return simpanTemplate();
    if (ED.paket && ED.paket.pesanan.status_pesanan === 'Dibatalkan') { ui.toast('Pesanan sudah dibatalkan dan tidak bisa diubah.', 'info'); return; }
    if (!baru() && !ED.dirty) { ui.toast('Tidak ada perubahan.', 'info'); return; }
    var bersih = N.salin(ED.isi), n = L.normalisasiIsi(bersih);
    if (!n.sah) { tampilkanGalat(n.galat); return; }
    var awas = L.hitung(n.isi).peringatan.filter(function (w) { return w.tingkat !== 'info'; });
    var ini = ED;
    (awas.length ? ui.konfirmasi({ judul: 'Simpan dengan peringatan?', daftar: awas, ya: 'Tetap simpan', tidak: 'Periksa lagi' }) : Promise.resolve(true)).then(function (ya) {
      if (ya && ED === ini && aktif()) kirimSimpan(bersih, awas.length > 0);
    });
  }
  function kirimSimpan(isi, abaikan) {
    var ini = ED, tombol = document.getElementById('ed-simpan');
    var pulih = ui.sibuk(tombol, 'Menyimpan…'); kunciEditor(true);
    N.api.tulis('pesanan.simpan', { id: ini.id || undefined, rev: ini.paket ? ini.paket.pesanan.rev : undefined, isi: isi, kunci: ini.kunci, abaikanPeringatan: abaikan }, { sesudah: [['dasbor.data', {}]] }).then(function (p) {
      N.api.taruh('pesanan.ambil', { id: p.pesanan.id }, p);
      if (ED !== ini || !ini.ctx.hidup()) { ui.toast('Pesanan ' + p.pesanan.nomor_pesanan + ' tersimpan.', 'sukses'); return; }
      pulih(); kunciEditor(false);
      var tadinyaBaru = !ini.id;
      ini.id = p.pesanan.id;
      if (tadinyaBaru) N.gantiURL('#/admin/pesanan/' + p.pesanan.id);
      terapkanPaket(p);
      ui.toast(p.versi_baru ? 'Disimpan sebagai versi V' + p.versi_baru + '.' : 'Pesanan disimpan.', 'sukses');
    }, function (e) {
      if (ED !== ini || !ini.ctx.hidup()) { ui.galat(e); return; }
      pulih(); kunciEditor(false);
      if (e.code === 'KONFIRMASI') ui.konfirmasi({ judul: 'Simpan dengan peringatan?', daftar: (e.info && e.info.peringatan) || [e.message], ya: 'Tetap simpan' }).then(function (ya) { if (ya && ED === ini) kirimSimpan(isi, true); });
      else if (e.code === 'KONFLIK') konflik(e);
      else if (e.fields) tampilkanGalat(e.fields);
      else ui.galat(e);
    });
  }
  function konflik(e) {
    var ini = ED;
    ui.konfirmasi({ judul: 'Data sudah berubah', pesan: e.message + (ini.dirty ? ' Memuat ulang akan membuang perubahan yang belum disimpan.' : ''), ya: 'Muat ulang data', tidak: 'Tetap di sini', bahaya: ini.dirty }).then(function (ya) {
      if (!ya || ED !== ini) return;
      N.api.ambil('pesanan.ambil', { id: ini.id }, { segar: true }).then(function (p) { if (ED === ini && aktif()) terapkanPaket(p); }, ui.galat);
    });
  }
  function terapkanPaket(p) {
    if (!aktif()) return;
    ED.paket = p; ED.id = p.pesanan.id; ED.isi = N.salin(p.isi);
    N.api.taruh('pesanan.ambil', { id: ED.id }, p);
    tandaiDirty(false);
    var j = document.querySelector('.atas-judul h1'), s = document.querySelector('.atas-judul p');
    if (j) j.textContent = judulEditor(); if (s) s.textContent = subEditor();
    status(); cocokkanTunda(p); panel();
  }
  N.aksi['ed-simpan'] = function () { simpan(); };
  document.addEventListener('keydown', function (ev) { if ((ev.ctrlKey || ev.metaKey) && (ev.key === 's' || ev.key === 'S') && ED && ED.ctx.hidup() && !ui.adaLapisan()) { ev.preventDefault(); simpan(); } });

  /* ---------- template ---------- */
  function simpanTemplate() {
    var ini = ED, bersih = N.salin(ED.isi), uji = N.salin(bersih);
    uji.nama_pelanggan = 'Template'; uji.harga_sepakat = null; uji.diskon = 0; uji.tanggal_berangkat = '';
    var n = L.normalisasiIsi(uji), g = n.galat;
    if (!ED.namaTemplate.trim()) g.nama_paket_standar = 'Nama template wajib diisi.';
    if (Object.keys(g).length) { tampilkanGalat(g); return; }
    if (!ED.dirty && ED.id) { ui.toast('Tidak ada perubahan.', 'info'); return; }
    var data = { nama_paket_standar: ED.namaTemplate, isi: bersih };
    if (ED.id) data.id = ED.id; else data.idBaru = ED.kunci;
    var pulih = ui.sibuk(document.getElementById('ed-simpan'), 'Menyimpan…'); kunciEditor(true);
    N.api.tulis('master.simpan', { tab: 'template', data: data }, { sesudah: [['master.daftar', {}]] }).then(function (r) {
      if (ED !== ini || !ini.ctx.hidup()) { ui.toast('Template tersimpan.', 'sukses'); return; }
      pulih(); kunciEditor(false);
      if (!ini.id) { ini.id = r.id; N.gantiURL('#/admin/template/' + r.id); }
      ED.master = N.api.intip('master.daftar', {}) || ED.master;
      tandaiDirty(false); ui.toast('Template disimpan.', 'sukses');
    }, function (e) {
      if (ED !== ini || !ini.ctx.hidup()) { ui.galat(e); return; }
      pulih(); kunciEditor(false);
      if (e.fields) tampilkanGalat(e.fields); else ui.galat(e);
    });
  }
  function halamanTemplate(ctx) {
    var id = ctx.seg[2];
    if (!id) return daftarTemplate(ctx);
    if (id === 'baru') { var kosong = isiKosong('tour'); kosong.jumlah_peserta = 10; ED = null; mulaiEditor(ctx, { mode: 'template', isi: kosong }); return; }
    var akar = admin.kerangka({ judul: 'Template', aktif: 'template', kembali: '#/admin/template', tanpaNav: true }), sudah = false;
    ED = null;
    admin.data(ctx, akar, 'master.daftar', {}, function (m) {
      if (sudah) return;
      var t = m.template.filter(function (x) { return x.id === id; })[0];
      if (!t) { akar.innerHTML = ui.kosong('salin', 'Template tidak ditemukan', 'Mungkin sudah dihapus.', '<a class="btn emas" href="#/admin/template">Ke daftar template</a>'); return; }
      sudah = true;
      mulaiEditor(ctx, { mode: 'template', id: t.id, isi: isiDariTemplate(t), namaTemplate: t.nama_paket_standar });
    });
  }
  function daftarTemplate(ctx) {
    ED = null;
    var akar = admin.kerangka({ judul: 'Template Paket', aktif: 'template', kembali: '#/admin/lainnya', aksi: '<a class="btn emas kecil" href="#/admin/template/baru">' + I('tambah') + '<span>Template</span></a>' });
    var data;
    admin.data(ctx, akar, 'master.daftar', {}, function (m) {
      data = m;
      akar.innerHTML = m.template.length ? '<div class="kisi-pesanan">' + m.template.map(function (t) {
        return '<article class="kartu pad kartu-konten"><h3>' + E(t.nama_paket_standar) + '</h3><p class="redup">' + E(t.durasi) + ' · ' + E(t.jumlah_peserta_dasar) + ' orang</p>' + (t.rute ? '<p class="klem b2">' + E(t.rute) + '</p>' : '') +
          '<div class="baris-tombol"><a class="btn emas kecil" href="#/admin/pesanan/baru?template=' + encodeURIComponent(t.id) + '">Buat pesanan</a><a class="btn garis kecil" href="#/admin/template/' + encodeURIComponent(t.id) + '">' + I('pena') + '<span>Ubah</span></a><button type="button" class="btn garis kecil hapus" data-act="tpl-hapus" data-id="' + E(t.id) + '">' + I('sampah') + '<span>Hapus</span></button></div></article>';
      }).join('') + '</div>' : ui.kosong('salin', 'Belum ada template', 'Buat paket standar agar pesanan baru lebih cepat.', '<a class="btn emas" href="#/admin/template/baru">Buat template</a>');
    });
    N.aksi['tpl-hapus'] = function (el) {
      var id = el.getAttribute('data-id'), t = data.template.filter(function (x) { return x.id === id; })[0];
      ui.konfirmasi({ judul: 'Hapus template?', pesan: (t ? t.nama_paket_standar : '') + '. Pesanan yang sudah dibuat tidak terpengaruh.', ya: 'Hapus', bahaya: true }).then(function (ya) {
        if (!ya) return;
        var pulih = ui.sibuk(el, 'Menghapus…');
        N.api.tulis('master.hapus', { tab: 'template', id: id }, { sesudah: [['master.daftar', {}]] }).then(function () { ui.toast('Template dihapus.', 'sukses'); if (ctx.hidup()) daftarTemplate(ctx); }, function (e) { pulih(); ui.galat(e); });
      });
    };
  }

  /* =================================================================== menu tindakan */
  function butuhBersih() { if (ED.dirty || baru()) { ui.toast('Simpan perubahan dulu.', 'info'); return false; } return true; }
  /** Jalankan aksi tulis yang mengembalikan paket pesanan. */
  function aksiPesanan(aksi, muatan, tombol, pesanSukses, setelah, jejak) {
    var ini = ED;
    if (!ini || ini.sibuk) return Promise.resolve(null);
    var pulih = ui.sibuk(tombol, 'Memproses…'); kunciEditor(true);
    return N.api.tulis(aksi, muatan, { batas: aksi === 'dokumen.buat' ? 90000 : undefined }).then(function (p) {
      N.api.taruh('pesanan.ambil', { id: p.pesanan.id }, p);
      if (jejak) jejak(p, null);
      pulih();
      if (ED !== ini || !ini.ctx.hidup()) { if (pesanSukses) ui.toast(pesanSukses, 'sukses'); return null; }
      kunciEditor(false);
      if (setelah) setelah(p, true);
      terapkanPaket(p);
      if (pesanSukses) ui.toast(pesanSukses, 'sukses');
      if (setelah) setelah(p, false);
      return p;
    }, function (e) {
      if (jejak) jejak(null, e);
      pulih();
      if (ED !== ini || !ini.ctx.hidup()) { ui.galat(e); return null; }
      kunciEditor(false);
      if (e.code === 'KONFLIK') konflik(e);
      else if (e.code !== 'KONFIRMASI' && e.code !== 'SUDAH_TERCATAT') ui.galat(e);
      throw e;
    });
  }
  function diam(p) { if (p && p.catch) p.catch(function () { }); }
  N.aksi['ed-menu'] = function () {
    if (!aktif() || !ED.paket) return;
    var p = ED.paket, ps = p.pesanan;
    function b(act, ikon, teks, kelas, extra) { return '<li><button type="button" class="' + (kelas || '') + '" data-pilih="' + act + '"' + (extra || '') + '>' + I(ikon) + '<span><strong>' + E(teks) + '</strong></span></button></li>'; }
    var item = (p.pilihan_status || []).map(function (s) { return b('status', 'panah', 'Ubah status ke "' + s + '"', '', ' data-status="' + E(s) + '"'); }).join('') +
      b('duplikat', 'salin', 'Duplikat pesanan') + (ps.jenis_layanan === 'tour' ? b('template', 'bintang', 'Jadikan template paket') : '') +
      (ps.no_wa ? '<li><a href="' + E(L.tautanWA(ps.no_wa, 'Halo ' + ps.nama_pelanggan + ', ')) + '" target="_blank" rel="noopener">' + I('obrolan') + '<span><strong>Chat WhatsApp pelanggan</strong></span></a></li>' : '') +
      (p.bisa_batal ? b('batal', 'awas', 'Batalkan pesanan', 'merah') : '') + (p.bisa_hapus ? b('hapus', 'sampah', 'Hapus pesanan', 'merah') : '');
    var l = ui.lapisan({ judul: 'Tindakan', kelas: 'sempit', html: '<ul class="daftar-menu">' + item + '</ul>' });
    l.isi.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-pilih]'); if (!t) return;
      var a = t.getAttribute('data-pilih'), st = t.getAttribute('data-status'); l.tutup();
      tindakan(a, st);
    });
  };
  function tindakan(a, st) {
    if (!aktif()) return;
    var ps = ED.paket.pesanan, ini = ED, tombol = document.querySelector('[data-act="ed-menu"]');
    if (!butuhBersih()) return;
    if (a === 'status') diam(aksiPesanan('pesanan.status', { id: ps.id, rev: ps.rev, status: st }, tombol, 'Status diubah menjadi ' + st + '.'));
    else if (a === 'duplikat') duplikat(ps.id, N.acak('dup'), tombol, ED.ctx);
    else if (a === 'template') ui.tanya({ judul: 'Jadikan template', label: 'Nama template', nilai: ps.nama_pelanggan + ' – paket' }).then(function (nama) {
      if (!nama || ED !== ini) return;
      N.api.tulis('pesanan.jadikanTemplate', { id: ps.id, nama: nama }, { sesudah: [['master.daftar', {}]] }).then(function () { N.api.taruh('pesanan.ambil', { id: ps.id }, ini.paket); ui.toast('Template "' + nama + '" dibuat.', 'sukses'); }, ui.galat);
    });
    else if (a === 'batal') dialogBatal();
    else if (a === 'hapus') ui.konfirmasi({ judul: 'Hapus pesanan?', pesan: ps.nomor_pesanan + ' · ' + ps.nama_pelanggan + ' akan disembunyikan dari daftar.', ya: 'Hapus', bahaya: true }).then(function (ya) {
      if (!ya || ED !== ini) return;
      var pulih = ui.sibuk(tombol, 'Menghapus…'); kunciEditor(true);
      N.api.tulis('pesanan.hapus', { id: ps.id, rev: ps.rev }).then(function () { ui.toast('Pesanan dihapus.', 'sukses'); if (ini.ctx.hidup()) { N.jaga = null; N.pergi('#/admin/pesanan', true); } }, function (e) { pulih(); if (ED === ini) kunciEditor(false); if (e.code === 'KONFLIK') konflik(e); else ui.galat(e); });
    });
  }

  /* =================================================================== dokumen */
  var arsip = {};
  function ambilBerkas(id) {
    if (arsip[id]) return Promise.resolve(arsip[id]);
    return N.api.baca('dokumen.unduh', { idDok: id }).then(function (d) { arsip[id] = { nama: d.nama_file, blob: N.b64KeBlob(d.base64, d.mime) }; return arsip[id]; });
  }
  function bisaBagi() { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] })); } catch (e) { return false; } }
  function bagikan(f) { return navigator.share({ files: [new File([f.blob], f.nama, { type: 'application/pdf' })], title: f.nama }); }
  N.aksi['dok-unduh'] = function (el) {
    var pulih = ui.sibuk(el, 'Menyiapkan…');
    ambilBerkas(el.getAttribute('data-id')).then(function (f) { pulih(); N.unduhBlob(f.blob, f.nama); ui.toast('PDF diunduh.', 'sukses'); }, function (e) { pulih(); ui.galat(e); });
  };
  N.aksi['dok-bagikan'] = function (el) {
    var id = el.getAttribute('data-id'), pulih = ui.sibuk(el, 'Menyiapkan…');
    ambilBerkas(id).then(function (f) {
      pulih();
      return bagikan(f).catch(function (e) {
        if (e && e.name === 'AbortError') return;
        var l = ui.lapisan({ judul: 'Bagikan PDF', kelas: 'sempit', html: '<p>' + E(f.nama) + ' sudah siap.</p>', kaki: '<button type="button" class="btn garis" data-unduh>Unduh saja</button><button type="button" class="btn emas" data-bagi>Bagikan sekarang</button>' });
        l.el.querySelector('[data-bagi]').onclick = function () { bagikan(f).then(function () { l.tutup(); }, function (x) { if (!x || x.name !== 'AbortError') { l.tutup(); N.unduhBlob(f.blob, f.nama); } }); };
        l.el.querySelector('[data-unduh]').onclick = function () { N.unduhBlob(f.blob, f.nama); l.tutup(); };
      });
    }, function (e) { pulih(); ui.galat(e); });
  };
  function tautanKirim(d, ps) {
    if (!ps || !ps.no_wa || d.tipe === 'internal') return '';
    var m = N.api.intip('master.daftar', {}), usaha = m ? m.pengaturan.nama_usaha : 'NUA Tour & Travel';
    return L.tautanWA(ps.no_wa, 'Halo ' + ps.nama_pelanggan + ', berikut ' + N.NAMA_DOK[d.tipe] + ' nomor ' + d.nomor_dokumen + ' dari ' + usaha + '. File PDF kami lampirkan.');
  }
  function tombolDok(d, ps) {
    if (!d.ada_file) return '<span class="redup">Berkas belum tersedia</span>';
    var wa = tautanKirim(d, ps);
    return '<button type="button" class="btn emas kecil" data-act="dok-unduh" data-id="' + E(d.id) + '">' + I('unduh') + '<span>Unduh PDF</span></button>' +
      (d.tipe !== 'internal' && bisaBagi() ? '<button type="button" class="btn garis kecil" data-act="dok-bagikan" data-id="' + E(d.id) + '">' + I('bagikan') + '<span>Bagikan</span></button>' : '') +
      (wa ? '<a class="btn wa kecil" href="' + E(wa) + '" target="_blank" rel="noopener">' + I('obrolan') + '<span>WhatsApp</span></a>' : '');
  }
  function kartuDok(d, ps, extra) {
    return '<article class="kartu pad kartu-dok' + (d.status === 'digantikan' ? ' lama' : '') + '"><div class="judul-baris"><div><h3>' + E(N.NAMA_DOK[d.tipe]) + '</h3><p class="redup">' + E(d.nomor_dokumen) + ' · V' + d.versi + ' · ' + E(String(d.dibuat_pada).slice(0, 16)) + '</p>' + (extra || '') + '</div>' +
      '<span class="bp-status">' + (d.tipe === 'internal' ? N.lencana('Dibatalkan', 'Rahasia') : '') + N.lencana(d.status, d.status === 'aktif' ? 'Terbaru' : 'Versi lama') + '</span></div><div class="baris-tombol">' + tombolDok(d, ps) + '</div></article>';
  }
  function perluSimpan(teks) { return ui.kosong('berkas', 'Simpan dulu', teks, '<button type="button" class="btn emas" data-act="ed-simpan">Simpan sekarang</button>'); }
  function bisaBuang(p) {
    var ps = p.pesanan, v = p.versi.filter(function (x) { return x.nomor === ps.versi_aktif; })[0];
    if (!v || ps.status_pesanan === 'Dibatalkan') return false;
    var lain = ps.versi_disetujui && ps.versi_disetujui !== ps.versi_aktif;
    if (v.status === 'draf') return !!lain || p.versi.some(function (x) { return x.nomor < ps.versi_aktif; });
    return v.status === 'diajukan' && !!lain;
  }
  function tabDokumen() {
    if (ED.dirty || baru()) return perluSimpan('Dokumen dibuat dari data yang sudah tersimpan.');
    var p = ED.paket, ps = p.pesanan, batal = ps.status_pesanan === 'Dibatalkan', alasan = L.syaratFinal(ED.isi, { sudahDisetujui: ps.versi_disetujui === ps.versi_aktif }), perluSetuju = !batal && ps.versi_disetujui !== ps.versi_aktif;
    var h = '';
    if (!batal) {
      h += bagian('Buat dokumen', '<div class="aksi-dok"><div><strong>Rencana Perjalanan &amp; Penawaran</strong><p class="bantu">Untuk pelanggan. Tanpa harga modal.</p>' + (alasan.length ? '<ul class="daftar-awas">' + alasan.map(function (a) { return '<li class="awas">' + I('awas') + '<span>' + E(a) + '</span></li>'; }).join('') + '</ul>' : '') + '<button type="button" class="btn emas" data-act="ed-buat-dok" data-tipe="penawaran"' + (alasan.length ? ' disabled' : '') + '>' + I('berkas') + '<span>Buat penawaran</span></button></div>' +
        '<div><strong>Perhitungan Internal</strong><p class="bantu">Rahasia: memuat modal dan keuntungan. Hanya bisa diunduh admin.</p><button type="button" class="btn garis" data-act="ed-buat-dok" data-tipe="internal">' + I('gembok') + '<span>Buat perhitungan</span></button></div></div>' +
        '<button type="button" class="tautan" data-act="ed-pratinjau">Pratinjau dokumen pelanggan</button>');
    }
    h += bagian('Versi', '<ul class="daftar-versi">' + p.versi.slice().reverse().map(function (v) {
      return '<li><div><strong>V' + v.nomor + '</strong> ' + N.lencana(v.status) + (v.nomor === ps.versi_aktif ? N.lencana('abu', 'sedang diedit') : '') + '<span class="redup">' + (v.total_disepakati !== null ? 'Disepakati ' + N.rp(v.total_disepakati) : 'Usulan ' + N.rp(v.total_usulan)) + ' · ' + E(String(v.disetujui_pada || v.dibuat_pada).slice(0, 10)) + '</span></div><button type="button" class="btn garis kecil" data-act="ed-lihat-versi" data-n="' + v.nomor + '">Lihat</button></li>';
    }).join('') + '</ul>' +
      (perluSetuju ? '<div class="baris-tombol"><button type="button" class="btn emas" data-act="ed-setujui"' + (alasan.length ? ' disabled' : '') + '>' + I('centang') + '<span>Tandai V' + ps.versi_aktif + ' disetujui pelanggan</span></button>' + (bisaBuang(p) ? '<button type="button" class="btn garis hapus" data-act="ed-buang">Buang revisi V' + ps.versi_aktif + '</button>' : '') + '</div>' + (alasan.length ? '<p class="bantu">Lengkapi syarat di atas sebelum menyetujui.</p>' : '') + (ps.versi_disetujui ? '<p class="bantu">Tagihan tetap mengikuti V' + ps.versi_disetujui + ' sampai revisi ini disetujui.</p>' : '') : (ps.versi_disetujui ? '<p class="bantu">V' + ps.versi_disetujui + ' disetujui dan menjadi dasar tagihan. Mengubah isi pesanan membuat versi baru.</p>' : '')));
    var dok = p.dokumen;
    h += '<h2 class="judul-bagian">Riwayat dokumen</h2>' + (dok.length ? '<div class="tumpuk">' + dok.map(function (d) { return kartuDok(d, ps); }).join('') + '</div>' : ui.kosong('berkas', 'Belum ada dokumen', ''));
    return h;
  }
  function dialogDokSiap(d, ulang) {
    var ps = ED && ED.paket && ED.paket.pesanan;
    ui.lapisan({ judul: ulang ? 'Dokumen terbaru sudah ada' : 'Dokumen siap', kelas: 'sempit', html: '<p><strong>' + E(N.NAMA_DOK[d.tipe]) + '</strong><br>' + E(d.nomor_dokumen) + '</p>' + (ulang ? '<p class="bantu">Isi tidak berubah, jadi dokumen yang sama dipakai lagi.</p>' : '') + '<div class="baris-tombol">' + tombolDok(d, ps) + '</div>' });
  }
  N.aksi['ed-buat-dok'] = function (el) {
    if (!aktif() || !butuhBersih()) return;
    var ps = ED.paket.pesanan, hasil;
    diam(aksiPesanan('dokumen.buat', { id: ps.id, tipe: el.getAttribute('data-tipe'), rev: ps.rev, situs: location.origin + location.pathname }, el, '', function (p, sebelum) { if (!sebelum) dialogDokSiap(p.dokumen_baru, p.pakai_ulang); }));
  };
  N.aksi['ed-setujui'] = function (el) {
    if (!aktif() || !butuhBersih()) return;
    var p = ED.paket, ps = p.pesanan, k = L.hitung(ED.isi), ini = ED;
    ui.konfirmasi({ judul: 'Setujui V' + ps.versi_aktif + '?', pesan: 'Total tagihan menjadi ' + N.rp(k.total_disepakati) + (ps.versi_disetujui ? ', menggantikan V' + ps.versi_disetujui : '') + '. Lakukan hanya jika pelanggan sudah setuju.', ya: 'Ya, disetujui' }).then(function (ya) {
      if (ya && ED === ini) diam(aksiPesanan('pesanan.setujui', { id: ps.id, versi: ps.versi_aktif, rev: ps.rev }, el, 'Versi disetujui.'));
    });
  };
  N.aksi['ed-buang'] = function (el) {
    if (!aktif() || !butuhBersih()) return;
    var ps = ED.paket.pesanan, ini = ED;
    ui.konfirmasi({ judul: 'Buang revisi V' + ps.versi_aktif + '?', pesan: 'Isi pesanan kembali ke versi sebelumnya. Revisi ini tetap tercatat di riwayat.', ya: 'Buang revisi', bahaya: true }).then(function (ya) {
      if (ya && ED === ini) diam(aksiPesanan('pesanan.buangDraf', { id: ps.id, rev: ps.rev }, el, 'Revisi dibuang.'));
    });
  };
  N.aksi['ed-lihat-versi'] = function (el) {
    if (!aktif()) return;
    var n = Number(el.getAttribute('data-n')), l = ui.lapisan({ judul: 'Versi V' + n + ' (tampilan pelanggan)', kelas: 'lebar', html: ui.kerangka('baris', 3) });
    N.api.ambil('pesanan.versi', { id: ED.id, nomor: n }).then(function (v) { if (l.el.isConnected) l.isi.innerHTML = htmlPelanggan(v.isi); }, function (e) { if (l.el.isConnected) l.isi.innerHTML = '<p>' + E(e.message) + '</p>'; });
  };

  /* =================================================================== pembayaran */
  function simpanFormBayar() { var f = document.getElementById('form-bayar'); if (f && ED) ED.formBayar = ui.baca(f); }
  function kosongkanFormBayar() { ED.formBayar = null; var x = document.getElementById('form-bayar'); if (x) x.removeAttribute('id'); }

  /* ---------- pembayaran yang balasannya belum diterima ----------
   * Kunci kirim disimpan di perangkat SEBELUM dikirim dan dipakai ulang sampai server memastikan hasilnya,
   * sehingga muat ulang halaman atau koreksi nominal setelah koneksi putus tidak membuat pembayaran kedua. */
  var TUNDA = 'nua.bayarTunda', UMUR_TUNDA = 30 * 86400000, tundaMemori = {};
  /** Balasan server yang pasti berarti "permintaan ini tidak menulis apa pun". */
  var PASTI_DITOLAK = { VALIDASI: 1, KONFIRMASI: 1, KONFLIK: 1, TIDAK_ADA: 1, AUTH_REQUIRED: 1, SERVER_BUSY: 1, BELUM_SETUP: 1 };
  function daftarTunda() { var o = N.lokal.ambil(TUNDA); return o && typeof o === 'object' ? o : {}; }
  function ambilTunda(id) { var t = daftarTunda()[id] || tundaMemori[id]; return t && t.kunci && t.muatan && Date.now() - t.waktu < UMUR_TUNDA ? t : null; }
  function taruhTunda(id, t) {
    var o = daftarTunda();
    Object.keys(o).forEach(function (k) { if (!o[k] || Date.now() - o[k].waktu >= UMUR_TUNDA) delete o[k]; });
    if (t) { o[id] = t; tundaMemori[id] = t; } else { delete o[id]; delete tundaMemori[id]; }
    if (Object.keys(o).length) N.lokal.simpan(TUNDA, o); else N.lokal.hapus(TUNDA);
  }
  function namaBayar(b) { return (b.jenis === 'pengembalian' ? 'Pengembalian ' : 'Pembayaran ') + N.rp(b.nominal); }
  /** Bila riwayat dari server memuat kunci yang ditunggu, percobaan tadi ternyata berhasil. */
  function cocokkanTunda(p) {
    var t = ambilTunda(p.pesanan.id); if (!t) return;
    var ada = p.pembayaran.filter(function (b) { return b.kunci === t.kunci; })[0]; if (!ada) return;
    taruhTunda(p.pesanan.id, null); kosongkanFormBayar();
    ui.toast(namaBayar(ada) + ' yang tadi belum pasti ternyata sudah tersimpan (' + ada.nomor_nota + '). Tidak perlu dicatat lagi.', 'sukses');
  }
  function periksaTunda(diam) {
    var ini = ED; if (!aktif() || !ED.id) return Promise.resolve(false);
    return N.api.ambil('pesanan.ambil', { id: ini.id }, { segar: true }).then(function (p) {
      if (ED !== ini || !aktif() || ini.sibuk || ini.dirty) return false;
      terapkanPaket(p); return true;
    }, function (e) { if (!diam && ED === ini) ui.galat(e); return false; });
  }
  function dialogSudahTercatat(pesan) {
    ui.lapisan({ judul: 'Sudah tersimpan sebelumnya', kelas: 'sempit', tahanLatar: true,
      html: '<p>' + E(pesan) + '</p><p>Periksa riwayat pembayaran. Bila yang baru memang pembayaran terpisah, isi lalu catat sekali lagi.</p>',
      kaki: '<button type="button" class="btn emas" data-tutup>Mengerti</button>' });
  }
  function tabPembayaran() {
    if (ED.dirty || baru()) return perluSimpan('Pembayaran dicatat terhadap data yang sudah tersimpan.');
    var p = ED.paket, ps = p.pesanan, t = p.tagihan, batal = !!p.batal, tunda = ambilTunda(ps.id);
    function brs(a, b, k) { return '<div class="' + (k || '') + '"><dt>' + a + '</dt><dd>' + b + '</dd></div>'; }
    var ringkas = '<dl class="rincian">' + (t.total_tagihan !== null ? brs('Total tagihan (V' + t.versi + ')', N.rp(t.total_tagihan)) : brs('Total tagihan', 'Belum ada versi disetujui')) + brs('Sudah diterima', N.rp(t.diterima)) + (t.dikembalikan ? brs('Dikembalikan', N.rp(t.dikembalikan)) : '') + brs('Bersih masuk', N.rp(t.bersih), 'tebal') +
      (batal ? brs('Dipotong (pembatalan)', N.rp(t.dipotong)) + brs('Pengembalian belum dicatat', N.rp(t.refund_tertunda), t.refund_tertunda ? 'tebal rugi' : '') : (t.total_tagihan !== null ? brs('Sisa tagihan', N.rp(t.sisa), 'tebal') + (t.lebih_bayar ? brs('Kelebihan bayar', N.rp(t.lebih_bayar), 'tebal rugi') : '') : '')) + '</dl>';
    var h = '';
    if (batal) h += '<div class="periksa bahaya">' + I('awas') + '<span>Dibatalkan ' + E(N.tgl(p.batal.tanggal)) + '. Dipotong ' + N.rp(p.batal.total_dipotong) + (p.batal.alasan_potongan ? ' — ' + E(p.batal.alasan_potongan) : '') + '.</span></div>';
    if (tunda) h += '<div class="periksa" id="bayar-tunda">' + I('awas') + '<span>' + E(namaBayar(tunda.muatan) + ' tertanggal ' + N.tgl(tunda.muatan.tanggal) + ' belum dipastikan tersimpan karena balasan server tidak diterima. Periksa dulu. Bila belum ada di riwayat, tekan "Catat pembayaran" lagi; sistem tidak akan mencatatnya dua kali.') + '</span><span class="baris-tombol"><button type="button" class="btn garis kecil" data-act="ed-periksa-bayar">Periksa sekarang</button><button type="button" class="btn garis kecil" data-act="ed-lupakan-bayar">Tutup pengingat</button></span></div>';
    h += bagian('Ringkasan', '<p class="bp-status">' + N.lencana(ps.status_pembayaran) + '</p>' + ringkas);
    var jenis = null;
    if (batal) { if (t.refund_tertunda > 0) jenis = [['pengembalian', 'Pengembalian dana']]; }
    else if (t.total_tagihan !== null) { jenis = [['DP', 'DP (uang muka)'], ['cicilan', 'Cicilan'], ['pelunasan', 'Pelunasan']]; if (t.bersih > 0) jenis.push(['pengembalian', 'Pengembalian dana']); }
    if (jenis) {
      var f = ED.formBayar || (tunda ? tunda.muatan : {}), bawaan = batal ? 'pengembalian' : (t.diterima ? 'cicilan' : 'DP');
      var pilihan = jenis.some(function (x) { return x[0] === f.jenis; }) ? f.jenis : bawaan;
      h += bagian('Catat pembayaran', '<form id="form-bayar" novalidate>' + kisiForm([
        F.pilih({ nama: 'jenis', label: 'Jenis', nilai: pilihan, opsi: jenis }),
        '<div>' + F.uang({ nama: 'nominal', label: 'Nominal', nilai: f.nominal, wajib: true }) + ((batal ? t.refund_tertunda : t.sisa) > 0 ? '<button type="button" class="tautan" data-act="ed-isi-sisa">Isi ' + (batal ? 'sisa pengembalian' : 'sisa tagihan') + ' ' + N.rp(batal ? t.refund_tertunda : t.sisa) + '</button>' : '') + '</div>',
        F.tanggal({ nama: 'tanggal', label: 'Tanggal', nilai: f.tanggal || N.hariIni(), wajib: true }),
        F.pilih({ nama: 'metode', label: 'Metode', nilai: f.metode || L.METODE[0], opsi: L.METODE }),
        F.teks({ nama: 'catatan', label: 'Catatan (opsional)', nilai: f.catatan, maks: 300, kelas: 'penuh-kolom' })
      ]) + '<button type="submit" class="btn emas penuh" id="tombol-bayar">' + I('dompet') + '<span>Catat pembayaran</span></button></form>');
    } else if (!batal) h += '<div class="periksa">' + I('info') + '<span>Pembayaran bisa dicatat setelah pelanggan menyetujui penawaran.</span><span class="baris-tombol"><button type="button" class="btn garis kecil" data-act="ed-tab" data-tab="dokumen">Ke tab Dokumen</button></span></div>';
    h += '<h2 class="judul-bagian">Riwayat pembayaran</h2>';
    h += p.pembayaran.length ? '<div class="tumpuk">' + p.pembayaran.slice().reverse().map(function (b) {
      var balik = b.jenis === 'pengembalian', d = p.dokumen.filter(function (x) { return x.id === b.id_dokumen_nota; })[0];
      return '<article class="kartu pad kartu-bayar"><div class="judul-baris"><div><h3 class="' + (balik ? 'rugi' : '') + '">' + (balik ? '−' : '') + N.rp(b.nominal) + '</h3><p class="redup">' + E(N.tgl(b.tanggal)) + ' · ' + E(balik ? 'Pengembalian' : b.jenis === 'DP' ? 'DP' : b.jenis.charAt(0).toUpperCase() + b.jenis.slice(1)) + ' · ' + E(b.metode) + '</p><p class="redup">' + E(b.nomor_nota) + (b.catatan ? ' · ' + E(b.catatan) : '') + '</p></div></div><div class="baris-tombol">' +
        (d && d.ada_file ? tombolDok(d, ps) : '<button type="button" class="btn garis kecil" data-act="ed-nota" data-id="' + E(b.id) + '">' + I('berkas') + '<span>Buat ' + (balik ? 'bukti pengembalian' : 'nota') + '</span></button>') + '</div></article>';
    }).join('') + '</div>' : ui.kosong('dompet', 'Belum ada pembayaran', '');
    if (p.bisa_batal) h += '<div class="zona-bahaya"><button type="button" class="btn garis hapus" data-act="ed-batalkan">' + I('awas') + '<span>Batalkan pesanan</span></button></div>';
    return h;
  }
  N.aksi['ed-isi-sisa'] = function () {
    var t = ED.paket.tagihan, f = document.getElementById('form-bayar'), x = f.querySelector('[data-f="nominal"]'), j = f.querySelector('[data-f="jenis"]');
    x.value = N.angka(ED.paket.batal ? t.refund_tertunda : t.sisa); x.dispatchEvent(new Event('input', { bubbles: true }));
    if (!ED.paket.batal) j.value = 'pelunasan';
  };
  N.aksi['ed-periksa-bayar'] = function (el) {
    if (!aktif() || ED.sibuk || !butuhBersih()) return;
    var id = ED.id, pulih = ui.sibuk(el, 'Memeriksa…');
    periksaTunda().then(function (bisa) { pulih(); if (bisa && ambilTunda(id)) ui.toast('Belum ada di riwayat server. Aman untuk menekan "Catat pembayaran" lagi.', 'info'); });
  };
  N.aksi['ed-lupakan-bayar'] = function (el) {
    if (!aktif() || ED.sibuk || !butuhBersih()) return;
    var id = ED.id, pulih = ui.sibuk(el, 'Memeriksa…');
    // pengingat hanya dibuang setelah riwayat terbaru berhasil dibaca
    periksaTunda().then(function (bisa) { pulih(); if (!bisa || !aktif() || ED.id !== id || !ambilTunda(id)) return; taruhTunda(id, null); kosongkanFormBayar(); panel(); });
  };
  function catatBayar(setuju) {
    if (!aktif() || ED.sibuk) return;
    setuju = setuju || {};
    var f = document.getElementById('form-bayar'), v = ui.baca(f), p = ED.paket, ini = ED, id = p.pesanan.id;
    ui.hapusGalat(f);
    var c = L.cekBayar(v, p.tagihan, { batal: !!p.batal });
    if (!c.sah) { var sisa = ui.tunjukGalat(f, c.galat); if (sisa.length) ui.toast(sisa[0], 'galat'); return; }
    function tanyaLagi(judul, pesan, ya, tambahan) {
      ui.konfirmasi({ judul: judul, pesan: pesan, ya: ya }).then(function (jawab) { if (jawab && ED === ini) catatBayar({ lebih: setuju.lebih || tambahan.lebih, kembar: setuju.kembar || tambahan.kembar }); });
    }
    if (c.konfirmasi && !setuju.lebih) { tanyaLagi('Melebihi sisa tagihan', c.konfirmasi, 'Tetap catat', { lebih: true }); return; }
    var sebelumnya = ambilTunda(id), kunci = sebelumnya ? sebelumnya.kunci : N.acak('byr');
    var isiBayar = { tanggal: v.tanggal, jenis: v.jenis, nominal: v.nominal, metode: v.metode, catatan: v.catatan };
    var muatan = Object.assign({ id: id, konfirmasiLebih: !!setuju.lebih, konfirmasiKembar: !!setuju.kembar, kunci: kunci }, isiBayar);
    taruhTunda(id, { kunci: kunci, muatan: isiBayar, waktu: Date.now() });
    var pesanHasil = '', berbeda = '';
    aksiPesanan('bayar.catat', muatan, document.getElementById('tombol-bayar'), '', function (h, sebelum) {
      if (sebelum) { kosongkanFormBayar(); return; }
      if (berbeda) dialogSudahTercatat(berbeda); else ui.toast(pesanHasil, 'sukses');
    }, function (h, e) {
      if (h) {
        taruhTunda(id, null);
        var ada = h.pembayaran.filter(function (b) { return b.id === h.id_pembayaran; })[0];
        pesanHasil = h.ulang ? 'Pembayaran ini sudah tersimpan sebelumnya — tidak dicatat dua kali.' : 'Pembayaran tercatat.';
        // server versi lama tidak membandingkan isi: tetap beri tahu bila yang tersimpan berbeda
        if (h.ulang && ada && !L.bayarSama(ada, c.bayar)) berbeda = namaBayar(ada) + ' tertanggal ' + N.tgl(ada.tanggal) + ' ternyata sudah tersimpan (' + ada.nomor_nota + '). Isian yang baru saja dikirim TIDAK dicatat.';
      } else if (e.code === 'SUDAH_TERCATAT') taruhTunda(id, null);
      else if (PASTI_DITOLAK[e.code]) taruhTunda(id, sebelumnya);
    }).catch(function (e) {
      if (ED !== ini || !aktif()) return;
      if (e.code === 'KONFIRMASI') {
        var info = e.info || { lebih: true };
        tanyaLagi(info.kembar ? 'Pembayaran serupa sudah ada' : 'Melebihi sisa tagihan', e.message, info.kembar ? 'Ya, catat lagi' : 'Tetap catat', { lebih: !!info.lebih, kembar: !!info.kembar });
      } else if (e.code === 'SUDAH_TERCATAT') { kosongkanFormBayar(); dialogSudahTercatat(e.message); periksaTunda(true); }
      else if (e.fields) { var form = document.getElementById('form-bayar'); if (form) ui.tunjukGalat(form, e.fields); }
      else if (!PASTI_DITOLAK[e.code]) {                      // hasil belum pasti: tampilkan pengingat, lalu coba cocokkan
        panel();
        setTimeout(function () { if (ED === ini && aktif() && !ini.sibuk && !ini.dirty && ambilTunda(id)) periksaTunda(true); }, 2500);
      }
    });
  }
  N.aksi['ed-nota'] = function (el) {
    if (!aktif() || !butuhBersih()) return;
    diam(aksiPesanan('dokumen.buat', { id: ED.id, tipe: 'nota', idPembayaran: el.getAttribute('data-id'), situs: location.origin + location.pathname }, el, '', function (p, sebelum) { if (!sebelum) dialogDokSiap(p.dokumen_baru, p.pakai_ulang); }));
  };
  N.aksi['ed-batalkan'] = function () { if (aktif() && butuhBersih()) dialogBatal(); };
  function dialogBatal() {
    var p = ED.paket, ps = p.pesanan, t = p.tagihan, ini = ED, kunci = N.acak('byr');
    var l = ui.lapisan({
      judul: 'Batalkan pesanan', tahanLatar: true,
      html: '<form novalidate><p class="bantu">' + E(ps.nomor_pesanan + ' · ' + ps.nama_pelanggan) + '</p>' + F.tanggal({ nama: 'tanggal', label: 'Tanggal pembatalan', nilai: N.hariIni(), wajib: true }) +
        (t.bersih > 0 ? F.uang({ nama: 'dipotong', label: 'Jumlah yang dipotong (tidak dikembalikan)', nilai: 0 }) + F.area({ nama: 'alasan', label: 'Alasan potongan', nilai: '', maks: 500, baris: 2 }) : '') +
        '<div class="hitung-batal"></div>' + (t.bersih > 0 ? '<div class="blok-refund">' + F.cek({ nama: 'catatRefund', label: 'Catat pengembalian sekarang', nilai: false, bantu: 'Centang jika uang sudah dikembalikan.' }) + F.pilih({ nama: 'metode', label: 'Metode pengembalian', nilai: L.METODE[0], opsi: L.METODE }) + '</div>' : '') + '<button type="submit" hidden></button></form>',
      kaki: '<button type="button" class="btn garis" data-tutup>Kembali</button><button type="button" class="btn bahaya" data-ya>Batalkan pesanan</button>'
    });
    var form = l.isi.querySelector('form');
    function hitung() {
      var v = ui.baca(form), c = L.cekBatal(v, t), blok = l.isi.querySelector('.blok-refund');
      l.isi.querySelector('.hitung-batal').innerHTML = '<dl class="rincian"><div><dt>Uang diterima</dt><dd>' + N.rp(t.diterima) + '</dd></div>' + (t.dikembalikan ? '<div><dt>Sudah dikembalikan</dt><dd>' + N.rp(t.dikembalikan) + '</dd></div>' : '') + '<div><dt>Dipotong</dt><dd>' + N.rp(c.total_dipotong) + '</dd></div><div class="tebal"><dt>Masih harus dikembalikan</dt><dd>' + N.rp(c.galat.dipotong ? 0 : c.sisa_dikembalikan) + '</dd></div></dl>';
      if (blok) { blok.hidden = !(c.sisa_dikembalikan > 0) || !!c.galat.dipotong; blok.querySelector('[data-f="metode"]').closest('.medan').hidden = !v.catatRefund; }
    }
    form.addEventListener('input', hitung); form.addEventListener('change', hitung); hitung();
    function kirim(ev) {
      if (ev) ev.preventDefault();
      var v = ui.baca(form), c = L.cekBatal(v, t), g = c.galat; ui.hapusGalat(form);
      if (!L.tanggalSah(v.tanggal)) g.tanggal = 'Tanggal wajib diisi.';
      if (Object.keys(g).length) { ui.tunjukGalat(form, g); return; }
      if (ED !== ini) { l.tutup(); return; }
      var tombol = l.el.querySelector('[data-ya]');
      var pulih = ui.sibuk(tombol, 'Memproses…');
      aksiPesanan('pesanan.batalkan', { id: ps.id, rev: ps.rev, tanggal: v.tanggal, dipotong: v.dipotong || 0, alasan: v.alasan || '', catatRefund: !!v.catatRefund, metode: v.metode, kunci: kunci }, null, 'Pesanan dibatalkan.').then(function () { l.tutup(); }, function (e) { pulih(); if (e.fields) ui.tunjukGalat(form, e.fields); if (e.code === 'KONFLIK') l.tutup(); });
    }
    form.addEventListener('submit', kirim);
    l.el.querySelector('[data-ya]').addEventListener('click', kirim);
  }

  /* =================================================================== pintu pesanan */
  admin.hal['pesanan'] = function (ctx) {
    var id = ctx.seg[2];
    ED = null;
    if (!id) return halamanDaftar(ctx);
    if (id === 'baru') {
      if (ctx.q.jenis && L.LAYANAN[ctx.q.jenis]) return mulaiEditor(ctx, { isi: isiKosong(ctx.q.jenis) });
      if (ctx.q.template) {
        var akar = admin.kerangka({ judul: 'Pesanan baru', aktif: 'pesanan', kembali: '#/admin/pesanan/baru', tanpaNav: true }), sudah = false;
        admin.data(ctx, akar, 'master.daftar', {}, function (m) {
          if (sudah) return;
          var t = m.template.filter(function (x) { return x.id === ctx.q.template; })[0];
          if (!t) { akar.innerHTML = ui.kosong('salin', 'Template tidak ditemukan', '', '<a class="btn emas" href="#/admin/pesanan/baru">Pilih lagi</a>'); return; }
          sudah = true; mulaiEditor(ctx, { isi: isiDariTemplate(t) }); tandaiDirty(true);
          ui.toast('Template diterapkan. Isi nama pelanggan dan tanggal.', 'info');
        });
        return;
      }
      return halamanBaru(ctx);
    }
    var wadah = admin.kerangka({ judul: 'Memuat…', aktif: 'pesanan', kembali: '#/admin/pesanan', tanpaNav: true });
    var tabAwal = ctx.q.tab;
    admin.data(ctx, wadah, 'pesanan.ambil', { id: id }, function (p) {
      if (!ED) mulaiEditor(ctx, { id: id, paket: p, isi: N.salin(p.isi), tab: ['dokumen', 'pembayaran', 'harga'].indexOf(tabAwal) >= 0 ? tabAwal : 'pelanggan' });
      else if (ED.ctx === ctx && !ED.dirty && !ED.sibuk) terapkanPaket(p);
      else if (ED.ctx === ctx && ED.paket && p.pesanan.rev !== ED.paket.pesanan.rev) ui.toast('Pesanan ini diubah dari perangkat lain.', 'info');
    });
  };
  admin.hal['template'] = halamanTemplate;

  /* =================================================================== daftar dokumen */
  var parDok = { q: '', tipe: '', hal: 1 };
  admin.hal['dokumen'] = function (ctx) {
    ED = null;
    var akar = admin.kerangka({ judul: 'Dokumen', aktif: 'dokumen' });
    akar.innerHTML = '<form class="saring kartu dua-saring" role="search" id="saring"><div class="medan cari-medan"><span class="berikon">' + I('cari') + '<input type="search" data-f="q" aria-label="Cari dokumen" placeholder="Cari nomor, nama, atau pesanan" value="' + E(parDok.q) + '" maxlength="60" autocomplete="off" enterkeyhint="search"></span></div>' +
      F.pilih({ nama: 'tipe', aria: 'Jenis dokumen', nilai: parDok.tipe, opsi: opsi('Semua jenis', Object.keys(N.NAMA_DOK).map(function (k) { return [k, N.NAMA_DOK[k]]; })) }) + '</form><div id="hasil"></div>';
    var hasil = document.getElementById('hasil'), form = document.getElementById('saring'), nomor = 0;
    function muat() {
      var n = ++nomor;
      admin.data(ctx, hasil, 'dokumen.daftar', N.salin(parDok), function (d) {
        hasil.innerHTML = (d.rows.length ? '<div class="kisi-pesanan">' + d.rows.map(function (x) { return kartuDok(x, null, '<p><a class="tautan" href="#/admin/pesanan/' + encodeURIComponent(x.id_pesanan) + '?tab=dokumen" data-pra="' + E(x.id_pesanan) + '">' + E(x.nama_pelanggan) + ' · ' + E(x.nomor_pesanan) + '</a></p>'); }).join('') + '</div>' :
          ui.kosong('berkas', parDok.q || parDok.tipe ? 'Tidak ada dokumen yang cocok' : 'Belum ada dokumen', parDok.q || parDok.tipe ? '' : 'Dokumen dibuat dari tab Dokumen atau Pembayaran di tiap pesanan.')) + admin.halamanisasi(d);
        admin.pasangHalamanisasi(hasil, function (h) { parDok.hal = h; muat(); N.anim.keAtas(); });
      }, { berlaku: function () { return n === nomor; }, pertahankan: true });
    }
    var tunda = N.tunda(function () { if (ctx.hidup()) muat(); }, 300);
    function baca() { var v = ui.baca(form); parDok.q = v.q; parDok.tipe = v.tipe; parDok.hal = 1; }
    form.addEventListener('input', function (ev) { if (ev.target.type === 'search') { baca(); tunda(); } });
    form.addEventListener('change', function (ev) { if (ev.target.type !== 'search') { baca(); tunda.batal(); muat(); } });
    form.addEventListener('submit', function (ev) { ev.preventDefault(); tunda.batal(); baca(); muat(); });
    muat();
  };
})();
