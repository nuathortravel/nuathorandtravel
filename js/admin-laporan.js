/* NUA — laporan: saringan, ringkasan, grafik, tabel, arus kas, unduh Excel/PDF. */
(function () {
  'use strict';
  var N = window.N, E = N.esc, ui = N.ui, I = N.ikon, L = window.NuaLogika, admin = N.admin, F = ui.f;
  var PER = 10;
  function awal() { return { dari: '', sampai: '', basis: 'dibuat', status: '', bayar: '', layanan: '', q: '', urut: 'dibuat', arah: 'turun' }; }
  var par = awal();
  admin.parLaporan = function () { return N.salin(par); };
  var URUT = [['dibuat:turun', 'Dibuat terbaru'], ['dibuat:naik', 'Dibuat terlama'], ['berangkat:naik', 'Berangkat terdekat'], ['berangkat:turun', 'Berangkat terjauh'], ['nama:naik', 'Nama A–Z'], ['nama:turun', 'Nama Z–A'], ['tagihan:turun', 'Tagihan terbesar'], ['untung:turun', 'Keuntungan terbesar'], ['untung:naik', 'Keuntungan terkecil'], ['sisa:turun', 'Sisa tagihan terbesar']];
  var WARNA_BAYAR = { 'Belum Bayar': 'abu', 'DP Diterima': 'kuning', 'Lunas': 'hijau', 'Refund Sebagian': 'biru', 'Refund Penuh': 'navy' };

  function rpAtau(v) { return v === null || v === undefined ? '–' : N.rp(v); }
  function kapital(s) { return s === 'DP' ? 'DP' : s.charAt(0).toUpperCase() + s.slice(1); }
  function rentangCepat(kode) {
    var h = N.hariIni(), y = +h.slice(0, 4), m = +h.slice(5, 7);
    function dua(n) { return (n < 10 ? '0' : '') + n; }
    function akhirBulan(yy, mm) { return yy + '-' + dua(mm) + '-' + dua(new Date(Date.UTC(yy, mm, 0)).getUTCDate()); }
    if (kode === 'bulan') return [y + '-' + dua(m) + '-01', akhirBulan(y, m)];
    if (kode === 'tiga') { var mm = m - 2, yy = y; if (mm < 1) { mm += 12; yy--; } return [yy + '-' + dua(mm) + '-01', akhirBulan(y, m)]; }
    if (kode === 'tahun') return [y + '-01-01', y + '-12-31'];
    return ['', ''];
  }
  function ketSaringan() {
    var a = [];
    a.push(par.dari || par.sampai ? 'Tanggal ' + (par.basis === 'berangkat' ? 'berangkat' : 'dibuat') + ': ' + (par.dari ? N.tgl(par.dari) : 'awal') + ' s.d. ' + (par.sampai ? N.tgl(par.sampai) : 'akhir') : 'Semua tanggal');
    if (par.status) a.push('Status: ' + par.status);
    if (par.bayar) a.push('Pembayaran: ' + par.bayar);
    if (par.layanan) a.push('Layanan: ' + L.LAYANAN[par.layanan]);
    if (par.q) a.push('Cari: "' + par.q + '"');
    return a.join(' · ');
  }

  /* ---------- ekspor ---------- */
  function ringkasan(d) {
    var t = d.total;
    return [['Jumlah pesanan', t.pesanan], ['Pesanan disetujui', t.disetujui], ['Total penawaran (tanpa yang dibatalkan)', t.penawaran], ['Total tagihan disetujui', t.tagihan], ['Total modal pesanan disetujui', t.hpp], ['Perkiraan keuntungan pesanan disetujui', t.untung], ['Pendapatan dari pembatalan', t.pendapatan_batal], ['Sisa tagihan', t.sisa], ['Kas diterima (menurut tanggal bayar)', d.kas.diterima], ['Kas dikembalikan', d.kas.dikembalikan], ['Kas bersih', d.kas.bersih]];
  }
  function unduhExcel(d) {
    var kolom = [{ judul: 'No. Pesanan', lebar: 18 }, { judul: 'Dibuat', lebar: 12, tipe: 'tgl' }, { judul: 'Berangkat', lebar: 12, tipe: 'tgl' }, { judul: 'Pelanggan', lebar: 30 }, { judul: 'Layanan', lebar: 14 }, { judul: 'Peserta', lebar: 9, tipe: 'n' }, { judul: 'Status Pesanan', lebar: 18 }, { judul: 'Status Pembayaran', lebar: 18 }]
      .concat(['Penawaran', 'Tagihan', 'Modal', 'Keuntungan', 'Pendapatan Batal', 'Diterima', 'Dikembalikan', 'Bersih', 'Sisa'].map(function (j) { return { judul: j, lebar: 16, tipe: 'n' }; }));
    var t = d.total;
    var bytes = window.NuaEkspor.xlsx([
      { nama: 'Ringkasan', kolom: [{ judul: 'Keterangan', lebar: 46 }, { judul: 'Nilai', lebar: 22, tipe: 'n' }], baris: ringkasan(d).concat([['Saringan', ketSaringan()]]) },
      { nama: 'Pesanan', kolom: kolom, baris: d.rows.map(function (r) { return [r.nomor_pesanan, r.dibuat, r.berangkat, r.nama, L.LAYANAN[r.layanan], r.peserta === '' ? null : Number(r.peserta), r.status_pesanan, r.status_pembayaran, r.penawaran, r.tagihan, r.hpp, r.untung, r.pendapatan_batal, r.diterima, r.dikembalikan, r.bersih, r.sisa]; }),
        total: d.terpotong ? null : ['TOTAL', null, null, t.pesanan + ' pesanan', null, null, null, null, t.penawaran, t.tagihan, t.hpp, t.untung, t.pendapatan_batal, t.diterima, t.dikembalikan, t.bersih, t.sisa] },
      { nama: 'Arus Kas', kolom: [{ judul: 'Tanggal', lebar: 12, tipe: 'tgl' }, { judul: 'No. Nota', lebar: 20 }, { judul: 'Jenis', lebar: 14 }, { judul: 'Metode', lebar: 14 }, { judul: 'Pelanggan', lebar: 30 }, { judul: 'No. Pesanan', lebar: 18 }, { judul: 'Nominal', lebar: 16, tipe: 'n' }],
        baris: d.pembayaran.map(function (b) { return [b.tanggal, b.nomor, kapital(b.jenis), b.metode, b.nama, b.nomor_pesanan, b.jenis === 'pengembalian' ? -b.nominal : b.nominal]; }), total: ['TOTAL', null, null, null, null, null, d.kas.bersih] }
    ]);
    N.unduhBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Laporan-NUA-' + N.hariIni() + '.xlsx');
  }
  function unduhPdf(d) {
    var p = new window.NuaEkspor.Pdf({ lanskap: true, margin: 32, kaki: 'RAHASIA - laporan internal. Dibuat ' + N.tgl(N.hariIni()) });
    var NAVY = '#0F2A3D', PUTIH = '#FFFFFF', KREM = '#F3EFE8';
    function kepala(i, c) { return i === 0 ? { isi: NAVY, warna: PUTIH, tebal: true } : null; }
    p.teks('NUA Tour & Travel - Laporan', { ukuran: 15, tebal: true });
    p.teks(ketSaringan(), { ukuran: 9, warna: '#5B6B78', bawah: 4 });
    p.garis();
    p.tabel({ lebar: [62, 38], rata: 'lr', baris: ringkasan(d).map(function (r, i) { return [r[0], i < 2 ? N.angka(r[1]) : N.rp(r[1])]; }) });
    p.teks('Daftar pesanan', { ukuran: 11, tebal: true, atas: 8, bawah: 3 });
    var isi = [['No. / Dibuat', 'Pelanggan', 'Status', 'Penawaran', 'Tagihan', 'Keuntungan', 'Bersih masuk', 'Sisa']].concat(d.rows.map(function (r) {
      return [r.nomor_pesanan + '\n' + N.tglPendek(r.dibuat), r.nama + '\n' + L.LAYANAN[r.layanan] + (r.berangkat ? ' - ' + N.tglPendek(r.berangkat) : ''), r.status_pesanan + '\n' + r.status_pembayaran, rpAtau(r.penawaran), rpAtau(r.tagihan), rpAtau(r.untung), rpAtau(r.bersih), rpAtau(r.sisa)];
    }));
    var t = d.total;
    if (!d.terpotong) isi.push(['TOTAL', t.pesanan + ' pesanan', '', N.rp(t.penawaran), N.rp(t.tagihan), N.rp(t.untung), N.rp(t.bersih), N.rp(t.sisa)]);
    var akhir = isi.length - 1;
    if (d.rows.length) p.tabel({ lebar: [15, 19, 13, 11, 11, 11, 11, 9], rata: 'lllrrrrr', kepala: true, ukuran: 7.5, baris: isi, gaya: function (i, c) { return kepala(i, c) || (!d.terpotong && i === akhir ? { isi: KREM, tebal: true } : {}); } });
    else p.teks('Tidak ada pesanan pada saringan ini.', { ukuran: 9 });
    p.teks('Arus kas (menurut tanggal pembayaran)', { ukuran: 11, tebal: true, atas: 8, bawah: 3 });
    if (d.pembayaran.length) {
      p.tabel({ lebar: [11, 18, 12, 10, 23, 14, 12], rata: 'llllllr', kepala: true, ukuran: 7.5, gaya: kepala, baris: [['Tanggal', 'No. Nota', 'Jenis', 'Metode', 'Pelanggan', 'No. Pesanan', 'Nominal']].concat(d.pembayaran.map(function (b) { return [N.tglPendek(b.tanggal), b.nomor, kapital(b.jenis), b.metode, b.nama, b.nomor_pesanan, N.rp(b.jenis === 'pengembalian' ? -b.nominal : b.nominal)]; })) });
    } else p.teks('Tidak ada pembayaran pada rentang ini.', { ukuran: 9 });
    if (d.terpotong) p.teks('Catatan: daftar dipotong pada 1.000 baris. Total pada ringkasan tetap mencakup semua data.', { ukuran: 8, atas: 6 });
    N.unduhBlob(new Blob([p.bytes()], { type: 'application/pdf' }), 'Laporan-NUA-' + N.hariIni() + '.pdf');
  }

  admin.hal['laporan'] = function (ctx) {
    var akar = admin.kerangka({ judul: 'Laporan', aktif: 'laporan' });
    var data = null, hal = 1, halKas = 1, nomor = 0;
    function formHtml() {
      return '<form class="saring-laporan kartu pad" id="saring-lap"><div class="chips" role="group" aria-label="Rentang cepat">' + [['bulan', 'Bulan ini'], ['tiga', '3 bulan'], ['tahun', 'Tahun ini'], ['semua', 'Semua']].map(function (x) { return '<button type="button" class="pil" data-rentang="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div class="kisi-form tiga">' +
        F.tanggal({ nama: 'dari', label: 'Dari tanggal', nilai: par.dari }) + F.tanggal({ nama: 'sampai', label: 'Sampai tanggal', nilai: par.sampai }) +
        F.pilih({ nama: 'basis', label: 'Berdasarkan', nilai: par.basis, opsi: [['dibuat', 'Tanggal dibuat'], ['berangkat', 'Tanggal berangkat']] }) +
        F.pilih({ nama: 'status', label: 'Status pesanan', nilai: par.status, opsi: [['', 'Semua']].concat(L.STATUS_PESANAN) }) +
        F.pilih({ nama: 'bayar', label: 'Status pembayaran', nilai: par.bayar, opsi: [['', 'Semua']].concat(L.STATUS_BAYAR) }) +
        F.pilih({ nama: 'layanan', label: 'Layanan', nilai: par.layanan, opsi: [['', 'Semua']].concat(Object.keys(L.LAYANAN).map(function (k) { return [k, L.LAYANAN[k]]; })) }) +
        F.teks({ nama: 'q', label: 'Cari nama / nomor', nilai: par.q, maks: 60, jenis: 'search' }) +
        F.pilih({ nama: 'urutan', label: 'Urutkan', nilai: par.urut + ':' + par.arah, opsi: URUT }) + '</div></form>';
    }
    akar.innerHTML = formHtml() + '<div id="hasil-lap"></div>';
    var form = document.getElementById('saring-lap'), hasil = document.getElementById('hasil-lap');
    function baca() {
      var v = ui.baca(form), u = String(v.urutan).split(':');
      ['dari', 'sampai', 'basis', 'status', 'bayar', 'layanan', 'q'].forEach(function (k) { par[k] = v[k]; });
      par.urut = u[0]; par.arah = u[1]; hal = 1; halKas = 1;
    }
    function muat() {
      var n = ++nomor;
      ui.hapusGalat(form);
      if (par.dari && par.sampai && par.dari > par.sampai) { data = null; ui.tunjukGalat(form, { sampai: 'Harus sama atau setelah tanggal "dari".' }, true); hasil.innerHTML = ui.kosong('kalender', 'Rentang tanggal terbalik', 'Perbaiki tanggal untuk melihat laporan.'); return; }
      admin.data(ctx, hasil, 'laporan.data', N.salin(par), function (d) { data = d; gambar(); }, { berlaku: function () { return n === nomor; }, pertahankan: true });
    }
    function gambar() {
      var d = data, t = d.total;
      function m(label, nilai, ket, kelas) { return '<div class="kartu metrik ' + (kelas || '') + '"><span class="metrik-label">' + E(label) + '</span><strong>' + nilai + '</strong>' + (ket ? '<span class="metrik-ket">' + E(ket) + '</span>' : '') + '</div>'; }
      var banyakTahun = d.bulanan.length && d.bulanan[0].bulan.slice(0, 4) !== d.bulanan[d.bulanan.length - 1].bulan.slice(0, 4);
      var label = d.bulanan.map(function (b) { return { pendek: N.bulanPendek(b.bulan) + (banyakTahun ? ' ' + b.bulan.slice(2, 4) : ''), panjang: N.bulanPendek(b.bulan) + ' ' + b.bulan.slice(0, 4) }; });
      function seri(k) { return d.bulanan.map(function (b) { return b[k]; }); }
      hasil.innerHTML = '<div class="baris-tombol unduh-lap"><button type="button" class="btn emas" data-act="lap-excel">' + I('unduh') + '<span>Unduh Excel</span></button><button type="button" class="btn garis" data-act="lap-pdf">' + I('unduh') + '<span>Unduh PDF</span></button></div>' +
        '<div class="kisi-metrik">' + m('Perkiraan keuntungan pesanan disetujui', N.rp(t.untung), 'Tagihan ' + N.rp(t.tagihan) + ' − modal ' + N.rp(t.hpp), 'sorot lebar' + (t.untung < 0 ? ' rugi' : '')) +
        m('Pesanan', N.angka(t.pesanan), t.disetujui + ' disetujui') + m('Total penawaran', N.rp(t.penawaran), 'Tanpa yang dibatalkan') + m('Sisa tagihan', N.rp(t.sisa)) +
        m('Kas bersih masuk', N.rp(d.kas.bersih), 'Diterima ' + N.rp(d.kas.diterima) + ' · kembali ' + N.rp(d.kas.dikembalikan)) + m('Pendapatan dari pembatalan', N.rp(t.pendapatan_batal)) + '</div>' +
        '<div class="dua-kolom"><section class="kartu pad"><h2 class="judul-bagian">Pesanan per bulan</h2>' + N.grafik.batang({ label: label, seri: [{ nama: 'Pesanan', warna: 'navy', nilai: seri('pesanan') }], format: N.angka }) + '</section>' +
        '<section class="kartu pad"><h2 class="judul-bagian">Status pembayaran</h2>' + N.grafik.donat({ label: 'Komposisi status pembayaran', data: L.STATUS_BAYAR.map(function (s) { return { nama: s, nilai: d.komposisi_bayar[s] || 0, warna: WARNA_BAYAR[s] }; }) }) + '</section></div>' +
        '<section class="kartu pad"><h2 class="judul-bagian">Penawaran dan keuntungan per bulan</h2>' + N.grafik.batang({ label: label, seri: [{ nama: 'Nilai penawaran', warna: 'navy', nilai: seri('penawaran') }, { nama: 'Keuntungan disetujui', warna: 'emas', nilai: seri('untung') }], format: N.rpRingkas }) + '</section>' +
        '<section><h2 class="judul-bagian">Daftar pesanan</h2>' + (d.terpotong ? '<p class="bantu">Menampilkan 1.000 baris pertama. Persempit saringan untuk melihat sisanya.</p>' : '') + '<div id="tabel-lap"></div></section>' +
        '<section><h2 class="judul-bagian">Arus kas</h2><p class="bantu">Menurut tanggal pembayaran pada rentang yang sama.</p><div id="kas-lap"></div></section>';
      tabel(); kas();
    }
    function potong(a, h) { var halaman = Math.max(1, Math.ceil(a.length / PER)); h = Math.min(halaman, Math.max(1, h)); return { rows: a.slice((h - 1) * PER, h * PER), total: a.length, hal: h, halaman: halaman }; }
    function sel(label, isi, kelas) { return '<td data-label="' + E(label) + '"' + (kelas ? ' class="' + kelas + '"' : '') + '>' + isi + '</td>'; }
    function tabel() {
      var w = document.getElementById('tabel-lap'), d = potong(data.rows, hal); hal = d.hal;
      w.innerHTML = d.total ? '<div class="tabel-kartu"><table><thead><tr><th>Pesanan</th><th>Status</th><th class="kanan">Penawaran</th><th class="kanan">Tagihan</th><th class="kanan">Keuntungan</th><th class="kanan">Bersih masuk</th><th class="kanan">Sisa</th></tr></thead><tbody>' + d.rows.map(function (r) {
        return '<tr>' + sel('Pesanan', '<a href="#/admin/pesanan/' + encodeURIComponent(r.id) + '" data-pra="' + E(r.id) + '"><strong>' + E(r.nama) + '</strong></a><small>' + E(r.nomor_pesanan) + ' · ' + E(L.LAYANAN[r.layanan]) + ' · dibuat ' + E(N.tglPendek(r.dibuat)) + (r.berangkat ? ' · berangkat ' + E(N.tglPendek(r.berangkat)) : '') + '</small>', 'utama') +
          sel('Status', '<span class="bp-status">' + N.lencana(r.status_pesanan) + N.lencana(r.status_pembayaran) + '</span>', 'status') + sel('Penawaran', rpAtau(r.penawaran), 'kanan') + sel('Tagihan', rpAtau(r.tagihan), 'kanan') +
          sel(r.pendapatan_batal !== null ? 'Pendapatan batal' : 'Keuntungan', r.pendapatan_batal !== null ? N.rp(r.pendapatan_batal) + '<small>pendapatan batal</small>' : rpAtau(r.untung), 'kanan' + (r.untung < 0 ? ' rugi' : '')) + sel('Bersih masuk', rpAtau(r.bersih), 'kanan') + sel('Sisa', rpAtau(r.sisa), 'kanan') + '</tr>';
      }).join('') + '</tbody></table></div>' + admin.halamanisasi(d) : ui.kosong('grafik', 'Tidak ada pesanan', 'Ubah rentang tanggal atau saringan.');
      admin.pasangHalamanisasi(w, function (h) { hal = h; tabel(); w.scrollIntoView({ block: 'start' }); });
    }
    function kas() {
      var w = document.getElementById('kas-lap'), d = potong(data.pembayaran, halKas); halKas = d.hal;
      w.innerHTML = d.total ? '<ul class="kartu daftar-kas">' + d.rows.map(function (b) {
        var balik = b.jenis === 'pengembalian';
        return '<li><a href="#/admin/pesanan/' + encodeURIComponent(b.id) + '?tab=pembayaran" data-pra="' + E(b.id) + '"><span><strong>' + E(b.nama) + '</strong><small>' + E(N.tglPendek(b.tanggal)) + ' · ' + E(kapital(b.jenis)) + ' · ' + E(b.metode) + ' · ' + E(b.nomor) + '</small></span><b class="' + (balik ? 'rugi' : '') + '">' + (balik ? '−' : '+') + N.rp(b.nominal) + '</b></a></li>';
      }).join('') + '</ul>' + admin.halamanisasi(d) : ui.kosong('dompet', 'Tidak ada pembayaran', '');
      admin.pasangHalamanisasi(w, function (h) { halKas = h; kas(); w.scrollIntoView({ block: 'start' }); });
    }
    function unduh(el, fn, nama) {
      if (!data) return;
      var pulih = ui.sibuk(el, 'Menyusun…');
      setTimeout(function () { try { fn(data); ui.toast(nama + ' diunduh.', 'sukses'); } catch (e) { console.error(e); ui.toast('Gagal menyusun berkas.', 'galat'); } pulih(); }, 30);
    }
    N.aksi['lap-excel'] = function (el) { unduh(el, unduhExcel, 'Excel'); };
    N.aksi['lap-pdf'] = function (el) { unduh(el, unduhPdf, 'PDF'); };
    var tunda = N.tunda(function () { if (ctx.hidup()) muat(); }, 350);
    form.addEventListener('input', function (ev) { if (ev.target.type === 'search') { baca(); data = null; tunda(); } });
    form.addEventListener('change', function (ev) { if (ev.target.type !== 'search') { baca(); tunda.batal(); data = null; muat(); } });
    form.addEventListener('submit', function (ev) { ev.preventDefault(); baca(); tunda.batal(); muat(); });
    form.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-rentang]'); if (!b) return;
      var r = rentangCepat(b.getAttribute('data-rentang'));
      form.querySelector('[data-f="dari"]').value = r[0]; form.querySelector('[data-f="sampai"]').value = r[1];
      baca(); tunda.batal(); data = null; muat();
    });
    muat();
  };
})();
