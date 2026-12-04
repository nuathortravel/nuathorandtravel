/* BERKAS OTOMATIS dari backend/Logika.gs — jangan disunting; jalankan tools/build.py */
/**
 * NUA Tour & Travel — LOGIKA BISNIS MURNI
 * ---------------------------------------------------------------------------
 * Berkas ini TIDAK memakai layanan Google apa pun. Isinya dipakai bersama oleh:
 *   1. server Apps Script (sumber kebenaran),
 *   2. peramban (pratinjau angka & dokumen) sebagai js/logika.js,
 *   3. pengujian otomatis di Node.
 * Jangan mengedit js/logika.js langsung: edit berkas ini lalu jalankan tools/build.py.
 *
 * Semua uang = bilangan bulat rupiah.
 */
var NuaLogika = (function () {
  'use strict';
  var L = {};

  L.LAYANAN = { 'tour': 'Paket Tour', 'rental': 'Rental Mobil', 'antar-jemput': 'Antar-Jemput Bandara' };
  L.DASAR = {
    peserta: 'Per peserta', kamar_malam: 'Per kamar × malam', unit_hari: 'Per kendaraan × hari',
    hari: 'Per hari', paket: 'Per paket (sekali)', manual: 'Manual'
  };
  L.KATEGORI = ['Transportasi', 'Kendaraan', 'Makan', 'Tiket Wisata', 'Akomodasi Tambahan', 'Pemandu', 'Dokumentasi', 'Lain-lain'];
  L.STATUS_PESANAN = ['Draf', 'Penawaran Terkirim', 'Disetujui', 'Berjalan', 'Selesai', 'Dibatalkan'];
  L.STATUS_BAYAR = ['Belum Bayar', 'DP Diterima', 'Lunas', 'Refund Sebagian', 'Refund Penuh'];
  L.JENIS_BAYAR = ['DP', 'cicilan', 'pelunasan', 'pengembalian'];
  L.METODE = ['Transfer Bank', 'Tunai', 'QRIS', 'Lainnya'];
  L.ZONA = ['WIB', 'WITA', 'WIT'];
  L.OPSI_SOPIR = ['dengan sopir', 'lepas kunci'];
  L.JALUR = ['udara', 'laut'];
  L.BATAS = { peserta: 1000, hari: 60, harga: 1e10, jumlah: 100000, total: 1e13, hotel: 15, komponen: 60, jadwal: 120, durasiRental: 365, unit: 100 };

  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  /* ======================= util dasar ======================= */
  function ada(v) { return v !== undefined && v !== null && v !== ''; }
  function teks(v, maks) {
    if (v === undefined || v === null) return '';
    var s = String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\r\n?/g, '\n').trim();
    return maks && s.length > maks ? s.slice(0, maks) : s;
  }
  /** Bilangan bulat ≥ 0. Menerima number bulat, "1500000", atau "1.500.000". Selain itu NaN. */
  function bulat(v) {
    if (typeof v === 'number') return (isFinite(v) && Math.floor(v) === v && v >= 0 && v <= 9e15) ? v : NaN;
    if (typeof v !== 'string') return NaN;
    var s = v.trim();
    if (/^\d{1,15}$/.test(s)) return Number(s);
    if (/^\d{1,3}(\.\d{3}){1,4}$/.test(s)) return Number(s.replace(/\./g, ''));
    return NaN;
  }
  /** Pembagian bulat dibulatkan ke atas, bebas galat floating. */
  function bagiAtas(a, b) {
    if (!(b > 0)) return 0;
    var q = Math.floor(a / b);
    while (q * b > a) q--;
    while (q * b < a) q++;
    return q;
  }
  function jumlahkan(arr, f) { return arr.reduce(function (s, x) { return s + (f ? f(x) : x); }, 0); }
  function idBaru(awalan) {
    return (awalan || 'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function salin(o) { return JSON.parse(JSON.stringify(o)); }

  /* ======================= tanggal & jam ======================= */
  function urai(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
    if (+m[1] < 2000 || +m[1] > 2100) return null;
    return d;
  }
  function tanggalSah(s) { return !!urai(s); }
  function tambahHari(s, n) { var d = urai(s); if (!d) return ''; d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function formatTanggal(s) { var d = urai(s); return d ? d.getUTCDate() + ' ' + BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : '-'; }
  function formatTanggalHari(s) { var d = urai(s); return d ? HARI[d.getUTCDay()] + ', ' + formatTanggal(s) : '-'; }
  function jamSah(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || '')); }

  /* ======================= uang ======================= */
  function formatAngka(n) {
    var neg = n < 0; var s = String(Math.round(Math.abs(Number(n) || 0)));
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg && s !== '0' ? '-' : '') + s;
  }
  function rupiah(n) { if (n === null || n === undefined || n === '') return '-'; var a = formatAngka(n); return a.charAt(0) === '-' ? '-Rp' + a.slice(1) : 'Rp' + a; }
  function persen(n) { if (n === null || n === undefined || !isFinite(n)) return '-'; return (Math.round(n * 10) / 10).toString().replace('.', ',') + '%'; }
  function terbilang(n) {
    n = Math.round(Math.abs(Number(n) || 0));
    var s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    function t(x) {
      if (x < 12) return s[x];
      if (x < 20) return t(x - 10) + ' belas';
      if (x < 100) return t(Math.floor(x / 10)) + ' puluh ' + t(x % 10);
      if (x < 200) return 'seratus ' + t(x - 100);
      if (x < 1000) return t(Math.floor(x / 100)) + ' ratus ' + t(x % 100);
      if (x < 2000) return 'seribu ' + t(x - 1000);
      if (x < 1e6) return t(Math.floor(x / 1000)) + ' ribu ' + t(x % 1000);
      if (x < 1e9) return t(Math.floor(x / 1e6)) + ' juta ' + t(x % 1e6);
      if (x < 1e12) return t(Math.floor(x / 1e9)) + ' miliar ' + t(x % 1e9);
      return t(Math.floor(x / 1e12)) + ' triliun ' + t(x % 1e12);
    }
    var h = n === 0 ? 'nol' : t(n).replace(/\s+/g, ' ').trim();
    return h.charAt(0).toUpperCase() + h.slice(1) + ' rupiah';
  }
  /** Harga usulan per orang: total ÷ pembagi, dibulatkan ke atas ke Rp1.000. */
  function hargaUsulanPerOrang(total, pembagi) { return pembagi > 0 && total > 0 ? bagiAtas(total, pembagi * 1000) * 1000 : 0; }

  /* ======================= WhatsApp & zona waktu ======================= */
  /** Normalisasi nomor ke 62xxxxxxxxxx. Mengembalikan null bila tidak sah. */
  function normalisasiWA(v) {
    var s = String(v || '').trim();
    if (!/^\+?[\d\s\-().]+$/.test(s)) return null;
    var d = s.replace(/\D/g, '');
    if (d.indexOf('620') === 0) d = '62' + d.slice(3);
    else if (d.indexOf('0') === 0) d = '62' + d.slice(1);
    else if (d.indexOf('8') === 0) d = '62' + d;
    else if (d.indexOf('62') !== 0) return null;
    return /^628\d{7,12}$/.test(d) ? d : null;
  }
  function tautanWA(nomor, pesan) {
    var n = normalisasiWA(nomor);
    if (!n) return '';
    return 'https://wa.me/' + n + (pesan ? '?text=' + encodeURIComponent(pesan) : '');
  }
  function isiTemplat(tpl, data) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return ada(data[k]) ? String(data[k]) : ''; }).replace(/[ \t]{2,}/g, ' ').trim();
  }
  var KOTA_ZONA = {
    WITA: 'makassar|manado|palu|kendari|gorontalo|mamuju|parepare|pare-pare|toraja|rantepao|makale|bulukumba|bira|maros|bone|palopo|baubau|bau-bau|bitung|tomohon|sengkang|sulawesi|denpasar|bali|ubud|kuta|mataram|lombok|labuan bajo|kupang|balikpapan|samarinda|banjarmasin|tarakan|nunukan|bima|sumbawa|ende|maumere|ngurah rai|hasanuddin',
    WIB: 'jakarta|surabaya|semarang|solo|surakarta|yogyakarta|jogja|jogjakarta|bandung|malang|magelang|klaten|bogor|cirebon|medan|padang|palembang|pontianak|palangkaraya|juanda|yia|kulon progo|sleman|bantul|gunungkidul|wonosobo|dieng|borobudur|prambanan|banyuwangi|batu|tangerang|bekasi|depok|soekarno|tanjung perak|tanjung emas|adisutjipto|ahmad yani|adi soemarmo',
    WIT: 'ambon|ternate|jayapura|sorong|manokwari|raja ampat|merauke|timika|biak'
  };
  function zonaKota(kota) {
    var s = ' ' + String(kota || '').toLowerCase().replace(/[.,/()]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    if (s.trim() === '') return '';
    var z = ['WIT', 'WITA', 'WIB'];
    for (var i = 0; i < z.length; i++) {
      var daftar = KOTA_ZONA[z[i]].split('|');
      for (var j = 0; j < daftar.length; j++) if (s.indexOf(' ' + daftar[j] + ' ') >= 0) return z[i];
    }
    return '';
  }

  /* ======================= normalisasi & validasi isi pesanan ======================= */
  function Galat() { this.g = {}; }
  Galat.prototype.t = function (k, pesan) { if (!this.g[k]) this.g[k] = pesan; };
  function angka(G, v, kunci, label, o) {
    o = o || {};
    if (!ada(v)) {
      if (o.bawaan !== undefined) return o.bawaan;
      G.t(kunci, label + ' wajib diisi.'); return 0;
    }
    var n = bulat(v);
    if (isNaN(n)) { G.t(kunci, label + ' harus berupa angka bulat, tidak negatif.'); return 0; }
    if (o.min !== undefined && n < o.min) { G.t(kunci, label + ' minimal ' + formatAngka(o.min) + '.'); return n; }
    if (o.maks !== undefined && n > o.maks) { G.t(kunci, label + ' maksimal ' + formatAngka(o.maks) + '.'); return n; }
    return n;
  }
  function pilih(v, daftar, bawaan) { return daftar.indexOf(v) >= 0 ? v : bawaan; }
  function idAman(v, awalan) { return /^[A-Za-z0-9_-]{1,60}$/.test(String(v || '')) ? String(v) : idBaru(awalan); }

  function normalisasiIsi(r) {
    r = r || {};
    var G = new Galat(), B = L.BATAS;
    var jenis = pilih(r.jenis_layanan, Object.keys(L.LAYANAN), '');
    if (!jenis) { G.t('jenis_layanan', 'Pilih jenis layanan.'); jenis = 'tour'; }
    var tour = jenis === 'tour';
    var isi = {
      jenis_layanan: jenis,
      nama_pelanggan: teks(r.nama_pelanggan, 120).replace(/\n/g, ' '),
      no_wa: '',
      jumlah_peserta: angka(G, r.jumlah_peserta, 'jumlah_peserta', 'Jumlah peserta', { min: 1, maks: B.peserta, bawaan: tour ? undefined : 1 }),
      tanggal_berangkat: '', hari: 1, malam: 0, jalur: '', rute: '',
      hotel: [], komponen: [], jadwal: [], detail: null,
      diskon: angka(G, r.diskon, 'diskon', 'Diskon', { bawaan: 0, maks: B.total }),
      catatan_diskon: teks(r.catatan_diskon, 300),
      harga_sepakat: null, sepakat_peserta_acuan: 0,
      catatan_pelanggan: teks(r.catatan_pelanggan, 1500),
      catatan_internal: teks(r.catatan_internal, 1500)
    };
    if (!isi.nama_pelanggan) G.t('nama_pelanggan', 'Nama pelanggan wajib diisi.');
    if (ada(r.no_wa) && teks(r.no_wa)) {
      var wa = normalisasiWA(r.no_wa);
      if (!wa) { G.t('no_wa', 'Nomor WhatsApp tidak sah. Contoh: 081234567890.'); isi.no_wa = teks(r.no_wa, 30); }
      else isi.no_wa = wa;
    }
    var peserta = isi.jumlah_peserta;

    function tanggalOpsional(v, k, label) {
      if (!ada(v)) return '';
      if (!tanggalSah(v)) { G.t(k, label + ' tidak sah.'); return ''; }
      return String(v);
    }

    if (tour) {
      isi.tanggal_berangkat = tanggalOpsional(r.tanggal_berangkat, 'tanggal_berangkat', 'Tanggal berangkat');
      isi.hari = angka(G, r.hari, 'hari', 'Durasi hari', { min: 1, maks: B.hari });
      isi.malam = angka(G, r.malam, 'malam', 'Jumlah malam', { maks: B.hari });
      if (!G.g.hari && !G.g.malam && isi.malam > isi.hari) G.t('malam', 'Jumlah malam tidak boleh melebihi jumlah hari.');
      isi.jalur = pilih(r.jalur, L.JALUR, 'udara');
      isi.rute = teks(r.rute, 300).replace(/\n/g, ' ');

      var hotel = Array.isArray(r.hotel) ? r.hotel : [];
      if (hotel.length > B.hotel) G.t('hotel', 'Maksimal ' + B.hotel + ' baris hotel.');
      var totalMalam = 0;
      isi.hotel = hotel.slice(0, B.hotel).map(function (h, i) {
        var p = 'hotel.' + i + '.', manual = !!h.kamar_manual;
        var o = {
          id: idAman(h.id, 'h'), kota: teks(h.kota, 80), nama_hotel: teks(h.nama_hotel, 120),
          jeda_malam: angka(G, h.jeda_malam, p + 'jeda_malam', 'Malam di perjalanan', { bawaan: 0, maks: B.hari }),
          malam: angka(G, h.malam, p + 'malam', 'Jumlah malam', { min: 1, maks: B.hari }),
          isi_per_kamar: angka(G, h.isi_per_kamar, p + 'isi_per_kamar', 'Isi per kamar', { min: 1, maks: 30, bawaan: 2 }),
          kamar_manual: manual,
          jumlah_kamar: manual ? angka(G, h.jumlah_kamar, p + 'jumlah_kamar', 'Jumlah kamar', { min: 1, maks: B.peserta }) : 0,
          peserta_acuan: 0,
          modal: angka(G, h.modal, p + 'modal', 'Harga modal per kamar/malam', { maks: B.harga }),
          jual: angka(G, h.jual, p + 'jual', 'Harga jual per kamar/malam', { maks: B.harga })
        };
        if (manual) o.peserta_acuan = bulat(h.peserta_acuan) || peserta;
        if (!o.kota) G.t(p + 'kota', 'Kota hotel wajib diisi.');
        totalMalam += o.malam + o.jeda_malam;
        return o;
      });
      if (!G.g.malam && totalMalam > isi.malam) G.t('hotel', 'Total malam hotel dan perjalanan (' + totalMalam + ') melebihi jumlah malam pesanan (' + isi.malam + ').');

      var jadwal = Array.isArray(r.jadwal) ? r.jadwal : [];
      if (jadwal.length > B.jadwal) G.t('jadwal', 'Maksimal ' + B.jadwal + ' baris jadwal.');
      isi.jadwal = jadwal.slice(0, B.jadwal).map(function (j, i) {
        var p = 'jadwal.' + i + '.';
        var kota = teks(j.kota, 80), zm = !!j.zona_manual;
        var o = {
          id: idAman(j.id, 'j'),
          hari_ke: angka(G, j.hari_ke, p + 'hari_ke', 'Hari ke-', { min: 1, maks: B.hari }),
          tanggal: tanggalOpsional(j.tanggal, p + 'tanggal', 'Tanggal kegiatan'),
          jam: '', zona: '', zona_manual: zm, kota: kota, kegiatan: teks(j.kegiatan, 300)
        };
        if (ada(j.jam)) { if (jamSah(j.jam)) o.jam = j.jam; else G.t(p + 'jam', 'Jam tidak sah (format 07:30).'); }
        o.zona = zm ? pilih(j.zona, L.ZONA, 'WIB') : (zonaKota(kota) || pilih(j.zona, L.ZONA, 'WIB'));
        if (!o.kegiatan) G.t(p + 'kegiatan', 'Kegiatan wajib diisi.');
        if (!G.g.hari && o.hari_ke > isi.hari) G.t(p + 'hari_ke', 'Hari ke-' + o.hari_ke + ' melebihi durasi ' + isi.hari + ' hari.');
        return o;
      });
    } else {
      var d = r.detail || {}, q = 'detail.';
      if (jenis === 'rental') {
        var det = {
          id_armada: teks(d.id_armada, 60), nama_armada: teks(d.nama_armada, 120),
          kapasitas: angka(G, d.kapasitas, q + 'kapasitas', 'Kapasitas', { bawaan: 0, maks: 100 }),
          kota: teks(d.kota, 80), opsi_sopir: pilih(d.opsi_sopir, L.OPSI_SOPIR, 'dengan sopir'),
          tanggal_mulai: tanggalOpsional(d.tanggal_mulai, q + 'tanggal_mulai', 'Tanggal mulai'),
          durasi_hari: angka(G, d.durasi_hari, q + 'durasi_hari', 'Durasi hari', { min: 1, maks: B.durasiRental }),
          unit: angka(G, d.unit, q + 'unit', 'Jumlah unit', { min: 1, maks: B.unit, bawaan: 1 }),
          modal: angka(G, d.modal, q + 'modal', 'Harga modal per unit/hari', { maks: B.harga }),
          jual: angka(G, d.jual, q + 'jual', 'Harga jual per unit/hari', { maks: B.harga }),
          tarif_manual: !!d.tarif_manual
        };
        if (!det.nama_armada) G.t(q + 'id_armada', 'Pilih mobil.');
        if (!det.kota) G.t(q + 'kota', 'Pilih kota.');
        isi.detail = det; isi.tanggal_berangkat = det.tanggal_mulai; isi.hari = det.durasi_hari || 1;
      } else {
        var a = {
          id_bandara: teks(d.id_bandara, 60), nama_layanan: teks(d.nama_layanan, 120),
          titik_tujuan: teks(d.titik_tujuan, 200),
          tanggal: tanggalOpsional(d.tanggal, q + 'tanggal', 'Tanggal'),
          jam: '', zona: pilih(d.zona, L.ZONA, 'WIB'),
          unit: angka(G, d.unit, q + 'unit', 'Jumlah perjalanan', { min: 1, maks: B.unit, bawaan: 1 }),
          modal: angka(G, d.modal, q + 'modal', 'Harga modal', { maks: B.harga }),
          jual: angka(G, d.jual, q + 'jual', 'Harga jual', { maks: B.harga }),
          tarif_manual: !!d.tarif_manual
        };
        if (ada(d.jam)) { if (jamSah(d.jam)) a.jam = d.jam; else G.t(q + 'jam', 'Jam tidak sah.'); }
        if (!a.nama_layanan) G.t(q + 'id_bandara', 'Pilih layanan bandara.');
        if (!a.titik_tujuan) G.t(q + 'titik_tujuan', 'Titik tujuan wajib diisi.');
        isi.detail = a; isi.tanggal_berangkat = a.tanggal; isi.hari = 1;
      }
    }

    var komp = Array.isArray(r.komponen) ? r.komponen : [];
    if (komp.length > B.komponen) G.t('komponen', 'Maksimal ' + B.komponen + ' komponen.');
    isi.komponen = komp.slice(0, B.komponen).map(function (c, i) {
      var p = 'komponen.' + i + '.';
      var dasar = pilih(c.dasar, Object.keys(L.DASAR), '');
      if (!dasar) { G.t(p + 'dasar', 'Pilih dasar hitung.'); dasar = 'manual'; }
      var manual = dasar === 'manual' || !!c.jumlah_manual;
      var o = {
        id: idAman(c.id, 'k'), kategori: pilih(c.kategori, L.KATEGORI, 'Lain-lain'), nama: teks(c.nama, 120).replace(/\n/g, ' '), dasar: dasar,
        pengali: (dasar === 'paket' || dasar === 'manual') ? 1 : angka(G, c.pengali, p + 'pengali', dasar === 'unit_hari' ? 'Jumlah unit' : 'Pengali', { min: 1, maks: 1000, bawaan: 1 }),
        jumlah_manual: manual,
        jumlah: manual ? angka(G, c.jumlah, p + 'jumlah', 'Jumlah', { maks: B.jumlah }) : 0,
        kapasitas: angka(G, c.kapasitas, p + 'kapasitas', 'Kapasitas per unit', { bawaan: 0, maks: 500 }),
        peserta_acuan: 0, hari_acuan: 0,
        modal: angka(G, c.modal, p + 'modal', 'Harga modal', { maks: B.harga }),
        jual: angka(G, c.jual, p + 'jual', 'Harga jual', { maks: B.harga })
      };
      if (manual) { o.peserta_acuan = bulat(c.peserta_acuan) || peserta; o.hari_acuan = bulat(c.hari_acuan) || isi.hari; }
      if (!o.nama) G.t(p + 'nama', 'Nama komponen wajib diisi.');
      return o;
    });

    if (ada(r.harga_sepakat)) {
      isi.harga_sepakat = angka(G, r.harga_sepakat, 'harga_sepakat', 'Harga sepakat', { min: 1, maks: B.total });
      isi.sepakat_peserta_acuan = bulat(r.sepakat_peserta_acuan) || peserta;
    }

    if (!Object.keys(G.g).length) {
      var k = hitung(isi);
      if (k.total_hpp > B.total || k.total_kotor > B.total || (k.total_disepakati || 0) > B.total) G.t('komponen', 'Total melebihi batas yang diizinkan.');
      if (isi.diskon > k.total_kotor) G.t('diskon', 'Diskon tidak boleh melebihi total harga jual (' + rupiah(k.total_kotor) + ').');
    }
    return { isi: isi, galat: G.g, sah: !Object.keys(G.g).length };
  }

  /* ======================= perhitungan ======================= */
  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? Math.floor(n) : 0; }

  /**
   * Hitung seluruh angka pesanan. Aman dipanggil pada isian setengah jadi (pratinjau):
   * nilai tidak sah dianggap 0 dan pembagian dengan nol tidak terjadi.
   */
  function hitung(isi) {
    var jenis = isi.jenis_layanan || 'tour', tour = jenis === 'tour';
    var peserta = num(isi.jumlah_peserta), hari = num(isi.hari), malam = num(isi.malam);
    var pembagi = tour ? peserta : 1;
    var peringatan = [];
    function warn(kode, tingkat, pesan, ref) { peringatan.push({ kode: kode, tingkat: tingkat, teks: pesan, ref: ref || null }); }

    var offset = 0, totalKamarMalam = 0, malamHotel = 0;
    var hotel = (tour ? isi.hotel || [] : []).map(function (h) {
      var isiKamar = num(h.isi_per_kamar) || 2;
      var kamar = h.kamar_manual ? num(h.jumlah_kamar) : bagiAtas(peserta, isiKamar);
      var m = num(h.malam), jeda = num(h.jeda_malam);
      var masuk = tanggalSah(isi.tanggal_berangkat) ? tambahHari(isi.tanggal_berangkat, offset + jeda) : '';
      offset += jeda + m; malamHotel += m;
      var km = kamar * m;
      totalKamarMalam += km;
      var o = {
        id: h.id, kota: h.kota || '', nama_hotel: h.nama_hotel || '', malam: m, jeda_malam: jeda, kamar: kamar, isi_per_kamar: isiKamar,
        kamar_default: bagiAtas(peserta, isiKamar), kamar_manual: !!h.kamar_manual,
        tanggal_masuk: masuk, tanggal_keluar: masuk ? tambahHari(masuk, m) : '',
        kamar_malam: km, modal: num(h.modal), jual: num(h.jual),
        sub_modal: km * num(h.modal), sub_jual: km * num(h.jual),
        perlu_periksa: !!h.kamar_manual && num(h.peserta_acuan) > 0 && num(h.peserta_acuan) !== peserta,
        label: ((h.nama_hotel ? (/^(hotel|penginapan|villa|wisma|losmen|resort|homestay|guest)\b/i.test(h.nama_hotel) ? '' : 'Hotel ') + h.nama_hotel : 'Hotel') + (h.kota ? ' (' + h.kota + ')' : '')).trim()
      };
      var nama = o.nama_hotel || ('Hotel ' + (o.kota || '')).trim();
      if (o.perlu_periksa) warn('PERIKSA', 'awas', 'Periksa ulang jumlah kamar ' + nama + ': diisi manual saat peserta ' + h.peserta_acuan + ', sekarang ' + peserta + '.', { jenis: 'hotel', id: h.id });
      if (peserta > 0 && kamar * isiKamar < peserta) warn('KAMAR_KURANG', 'awas', nama + ': ' + kamar + ' kamar hanya menampung ' + (kamar * isiKamar) + ' dari ' + peserta + ' peserta.', { jenis: 'hotel', id: h.id, saran: bagiAtas(peserta, isiKamar) });
      if (o.jual < o.modal) warn('RUGI_ITEM', 'bahaya', nama + ': harga jual di bawah harga modal.', { jenis: 'hotel', id: h.id });
      return o;
    });

    var komponen = (isi.komponen || []).map(function (c) {
      var dasar = c.dasar || 'manual', manual = dasar === 'manual' || !!c.jumlah_manual;
      var kali = (dasar === 'paket' || dasar === 'manual') ? 1 : (num(c.pengali) || 1);
      var otomatis = dasar === 'peserta' ? peserta * kali : dasar === 'kamar_malam' ? totalKamarMalam * kali : dasar === 'unit_hari' ? kali * hari : dasar === 'hari' ? hari * kali : dasar === 'paket' ? 1 : 0;
      var q = manual ? num(c.jumlah) : otomatis;
      var uraian;
      if (manual) uraian = formatAngka(q) + ' ×';
      else if (dasar === 'peserta') uraian = peserta + ' peserta' + (kali > 1 ? ' × ' + kali : '');
      else if (dasar === 'kamar_malam') uraian = totalKamarMalam + ' kamar-malam' + (kali > 1 ? ' × ' + kali : '');
      else if (dasar === 'unit_hari') uraian = kali + ' unit × ' + hari + ' hari';
      else if (dasar === 'hari') uraian = hari + ' hari' + (kali > 1 ? ' × ' + kali : '');
      else uraian = '1 paket';
      var acuanP = num(c.peserta_acuan), acuanH = num(c.hari_acuan);
      var periksa = manual && ((acuanP > 0 && acuanP !== peserta) || (dasar === 'unit_hari' && acuanH > 0 && acuanH !== hari));
      var o = {
        id: c.id, kategori: c.kategori || 'Lain-lain', nama: c.nama || '', dasar: dasar, pengali: kali, manual: manual, jumlah: q, jumlah_otomatis: otomatis,
        kapasitas: num(c.kapasitas), uraian: uraian, modal: num(c.modal), jual: num(c.jual),
        sub_modal: q * num(c.modal), sub_jual: q * num(c.jual), perlu_periksa: periksa
      };
      if (periksa) warn('PERIKSA', 'awas', 'Periksa ulang jumlah "' + (o.nama || 'komponen') + '": diisi manual sebelum peserta/durasi berubah.', { jenis: 'komponen', id: c.id });
      if (o.jual < o.modal) warn('RUGI_ITEM', 'bahaya', '"' + (o.nama || 'komponen') + '": harga jual di bawah harga modal.', { jenis: 'komponen', id: c.id });
      return o;
    });

    var utama = null, d = isi.detail || {};
    if (jenis === 'rental') {
      var unit = num(d.unit) || 1, dur = num(d.durasi_hari), jq = unit * dur;
      utama = {
        nama: 'Rental ' + (d.nama_armada || 'mobil') + (d.kota ? ' – ' + d.kota : '') + ' (' + (d.opsi_sopir || 'dengan sopir') + ')',
        uraian: unit + ' unit × ' + dur + ' hari', jumlah: jq, modal: num(d.modal), jual: num(d.jual), sub_modal: jq * num(d.modal), sub_jual: jq * num(d.jual)
      };
      if (num(d.kapasitas) > 0 && peserta > 1 && num(d.kapasitas) * unit < peserta) warn('KAPASITAS', 'awas', 'Kapasitas ' + unit + ' unit (' + num(d.kapasitas) * unit + ' kursi) kurang dari ' + peserta + ' penumpang. Saran: ' + bagiAtas(peserta, num(d.kapasitas)) + ' unit.', { jenis: 'detail', saran: bagiAtas(peserta, num(d.kapasitas)) });
    } else if (jenis === 'antar-jemput') {
      var u2 = num(d.unit) || 1;
      utama = {
        nama: 'Antar-jemput bandara – ' + (d.nama_layanan || ''), uraian: u2 + ' perjalanan', jumlah: u2,
        modal: num(d.modal), jual: num(d.jual), sub_modal: u2 * num(d.modal), sub_jual: u2 * num(d.jual)
      };
    }
    if (utama) {
      if (utama.jual < utama.modal) warn('RUGI_ITEM', 'bahaya', 'Harga jual layanan utama di bawah harga modal.', { jenis: 'detail' });
      if (d.tarif_manual) warn('TARIF_MANUAL', 'info', 'Tarif diisi manual (kombinasi ini belum ada di tarif master). Tarif master tidak diubah.', { jenis: 'detail' });
    }

    var kendaraan = komponen.filter(function (c) { return c.dasar === 'unit_hari' && c.kapasitas > 0; });
    if (kendaraan.length && peserta > 0) {
      var kursi = jumlahkan(kendaraan, function (c) { return c.pengali * c.kapasitas; });
      if (kursi < peserta) {
        var k0 = kendaraan[0], tambah = bagiAtas(peserta - kursi, k0.kapasitas);
        warn('KAPASITAS', 'awas', 'Kapasitas kendaraan ' + kursi + ' kursi kurang dari ' + peserta + ' peserta. Saran: tambah ' + tambah + ' unit "' + k0.nama + '" (menjadi ' + (k0.pengali + tambah) + ' unit).', { jenis: 'komponen', id: k0.id, saran: k0.pengali + tambah });
      }
    }
    periksaJadwal(isi).forEach(function (x) { if (x.tanggal_salah) warn('JADWAL_TANGGAL', 'awas', teksBarisJadwal(x), { jenis: 'jadwal', i: x.i }); });
    if (tour && malam > malamHotel) warn('MALAM_KOSONG', 'info', (malam - malamHotel) + ' malam tanpa hotel (misalnya bermalam di kapal atau pesawat).');

    var baris = hotel.concat(komponen).concat(utama ? [utama] : []);
    var hpp = jumlahkan(baris, function (x) { return x.sub_modal; });
    var kotor = jumlahkan(baris, function (x) { return x.sub_jual; });
    var diskon = Math.min(num(isi.diskon), kotor);
    var usulan = kotor - diskon;
    var usulanOrang = hargaUsulanPerOrang(usulan, pembagi);
    var sepakat = ada(isi.harga_sepakat) && num(isi.harga_sepakat) > 0 ? num(isi.harga_sepakat) : null;
    var totalSepakat = sepakat === null ? null : sepakat * pembagi;
    var pendapatan = totalSepakat === null ? usulan : totalSepakat;
    var untung = pendapatan - hpp;
    var perluKonfirmasi = sepakat !== null && tour && num(isi.sepakat_peserta_acuan) > 0 && num(isi.sepakat_peserta_acuan) !== peserta;
    if (perluKonfirmasi) warn('SEPAKAT_KONFIRMASI', 'bahaya', 'Peserta berubah dari ' + isi.sepakat_peserta_acuan + ' ke ' + peserta + '. Total disepakati ikut berubah — konfirmasi harga sepakat per orang.', { jenis: 'sepakat' });
    if (untung < 0 && baris.length) warn('RUGI', 'bahaya', 'Keuntungan negatif: ' + rupiah(untung) + '.');

    return {
      jenis: jenis, peserta: peserta, pembagi: pembagi, hari: hari, malam: malam,
      hotel: hotel, komponen: komponen, utama: utama, total_kamar_malam: totalKamarMalam, malam_hotel: malamHotel,
      total_hpp: hpp, total_kotor: kotor, diskon: diskon, total_usulan: usulan,
      usulan_per_orang: usulanOrang, pembulatan_usulan: usulanOrang * pembagi - usulan,
      harga_sepakat: sepakat, total_disepakati: totalSepakat,
      pendapatan: pendapatan, keuntungan: untung, label_keuntungan: sepakat === null ? 'usulan' : 'sepakat',
      margin: pendapatan > 0 ? untung / pendapatan * 100 : null,
      modal_per_orang: pembagi > 0 ? Math.round(hpp / pembagi) : 0,
      keuntungan_per_orang: pembagi > 0 ? Math.round(untung / pembagi) : 0,
      selisih_per_orang: sepakat === null ? null : sepakat - usulanOrang,
      selisih_total: totalSepakat === null ? null : totalSepakat - usulan,
      sepakat_perlu_konfirmasi: perluKonfirmasi,
      tanggal_pulang: tanggalSah(isi.tanggal_berangkat) && hari > 0 ? tambahHari(isi.tanggal_berangkat, hari - 1) : '',
      peringatan: peringatan
    };
  }

  /**
   * Baris jadwal tour yang belum layak untuk penawaran resmi: tiap baris wajib punya jam dan kota (zona selalu terisi),
   * dan tanggal khusus harus berada dalam perjalanan serta paling jauh selisih 1 hari dari "Hari ke-"
   * (kegiatan lewat tengah malam). Draf tetap boleh belum lengkap.
   */
  function periksaJadwal(isi) {
    if ((isi.jenis_layanan || 'tour') !== 'tour') return [];
    var berangkat = tanggalSah(isi.tanggal_berangkat) ? isi.tanggal_berangkat : '', hari = num(isi.hari);
    var pulang = berangkat && hari > 0 ? tambahHari(berangkat, hari - 1) : '';
    var hasil = [];
    (isi.jadwal || []).forEach(function (j, i) {
      var kurang = [], salah = '', ke = num(j.hari_ke);
      if (!jamSah(j.jam)) kurang.push('jam');
      if (!teks(j.kota, 80)) kurang.push('kota');
      if (berangkat && tanggalSah(j.tanggal)) {
        var semestinya = ke >= 1 ? tambahHari(berangkat, ke - 1) : '';
        if (j.tanggal < berangkat || (pulang && j.tanggal > pulang)) salah = 'tanggal ' + formatTanggal(j.tanggal) + ' di luar perjalanan (' + formatTanggal(berangkat) + (pulang && pulang !== berangkat ? ' s.d. ' + formatTanggal(pulang) : '') + ')';
        else if (semestinya && (j.tanggal < tambahHari(semestinya, -1) || j.tanggal > tambahHari(semestinya, 1))) salah = 'tanggal ' + formatTanggal(j.tanggal) + ' tidak cocok dengan Hari ke-' + ke + ' (' + formatTanggal(semestinya) + ')';
      }
      if (!kurang.length && !salah) return;
      var pesan = [];
      if (kurang.length) pesan.push(kurang.join(' dan ') + ' belum diisi');
      if (salah) pesan.push(salah);
      hasil.push({ i: i, hari_ke: ke, kegiatan: teks(j.kegiatan, 40), tanggal_salah: !!salah, pesan: pesan.join('; ') });
    });
    return hasil;
  }
  function teksBarisJadwal(x) { return 'Jadwal baris ' + (x.i + 1) + (x.kegiatan ? ' “' + x.kegiatan + '”' : '') + ': ' + x.pesan + '.'; }

  /**
   * Syarat sebelum penawaran resmi / persetujuan. Mengembalikan daftar alasan (kosong = boleh).
   * opsi.sudahDisetujui: versi yang sudah disetujui sebelum aturan jadwal ada tetap bisa dibuatkan dokumennya.
   */
  function syaratFinal(isi, opsi) {
    var n = normalisasiIsi(isi), a = [];
    Object.keys(n.galat).forEach(function (k) { a.push(n.galat[k]); });
    if (a.length) return a;
    var k = hitung(n.isi);
    if (!n.isi.tanggal_berangkat) a.push('Tanggal keberangkatan/layanan belum diisi.');
    if (k.harga_sepakat === null) a.push('Harga sepakat per ' + (k.jenis === 'tour' ? 'orang' : 'pesanan') + ' belum diisi (tab Harga).');
    if (k.sepakat_perlu_konfirmasi) a.push('Jumlah peserta berubah: konfirmasi ulang harga sepakat (tab Harga).');
    if (k.total_kotor <= 0) a.push('Belum ada komponen biaya dengan harga jual.');
    if (!(opsi && opsi.sudahDisetujui)) {
      var j = periksaJadwal(n.isi);
      j.slice(0, 5).forEach(function (x) { a.push(teksBarisJadwal(x)); });
      if (j.length > 5) a.push('Ada ' + (j.length - 5) + ' baris jadwal lain yang juga perlu diperbaiki (lihat tab Jadwal).');
    }
    return a;
  }

  /* ======================= versi ======================= */
  /** Sidik isi yang memengaruhi dokumen & tagihan (tanpa penanda internal). */
  function sidikIsi(isi) {
    var o = salin(isi);
    delete o.catatan_internal; delete o.no_wa; delete o.sepakat_peserta_acuan;
    // jumlah kamar & kuantitas diwakili hasil hitung (_kamar/_qty): beralih manual↔otomatis dengan angka sama bukan revisi.
    (o.hotel || []).forEach(function (h) { delete h.peserta_acuan; delete h.id; delete h.kamar_manual; delete h.jumlah_kamar; });
    (o.komponen || []).forEach(function (c) { delete c.peserta_acuan; delete c.hari_acuan; delete c.id; delete c.jumlah_manual; delete c.jumlah; });
    (o.jadwal || []).forEach(function (j) { delete j.id; delete j.zona_manual; });
    var k = hitung(isi);
    o._kamar = k.hotel.map(function (h) { return h.kamar; });
    o._qty = k.komponen.map(function (c) { return c.jumlah; });
    return stabil(o);
  }
  function stabil(v) {
    if (Array.isArray(v)) return '[' + v.map(stabil).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + stabil(v[k]); }).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  /** 'sama' = tidak perlu versi baru; 'timpa' = perbarui draf; 'baru' = buat versi berikutnya. */
  function putuskanVersi(statusVersi, beku, berubah) {
    if (!berubah) return 'sama';
    if (statusVersi === 'diajukan' || statusVersi === 'disetujui' || statusVersi === 'digantikan' || beku) return 'baru';
    return 'timpa';
  }

  /* ======================= pembayaran ======================= */
  /**
   * @param daftar  pembayaran [{jenis, nominal}]
   * @param total   total disepakati versi yang disetujui (null bila belum ada)
   * @param batal   null atau {total_dipotong}
   */
  function ringkasBayar(daftar, total, batal) {
    var masuk = 0, keluar = 0;
    (daftar || []).forEach(function (p) { if (p.jenis === 'pengembalian') keluar += num(p.nominal); else masuk += num(p.nominal); });
    var bersih = masuk - keluar;
    var T = total === null || total === undefined ? null : num(total);
    var r = { diterima: masuk, dikembalikan: keluar, bersih: bersih, total_tagihan: T, sisa: null, lebih_bayar: 0, dipotong: 0, refund_tertunda: 0, status: 'Belum Bayar' };
    if (batal) {
      r.dipotong = num(batal.total_dipotong); r.sisa = 0; r.refund_tertunda = Math.max(0, bersih - r.dipotong);
    } else if (T !== null) {
      r.sisa = Math.max(0, T - bersih); r.lebih_bayar = Math.max(0, bersih - T);
    }
    if (masuk === 0) r.status = 'Belum Bayar';
    else if (keluar > 0 && bersih <= 0) r.status = 'Refund Penuh';
    else if (batal) r.status = keluar > 0 ? 'Refund Sebagian' : 'DP Diterima';
    else if (T !== null && T > 0 && bersih >= T) r.status = 'Lunas';
    else r.status = 'DP Diterima';
    return r;
  }

  /** Validasi satu pembayaran terhadap ringkasan saat ini. */
  function cekBayar(masukan, ringkas, ctx) {
    var galat = {}, p = {
      jenis: pilih(masukan.jenis, L.JENIS_BAYAR, ''), nominal: bulat(masukan.nominal),
      tanggal: teks(masukan.tanggal, 10), metode: pilih(masukan.metode, L.METODE, ''), catatan: teks(masukan.catatan, 300)
    };
    if (!p.jenis) galat.jenis = 'Pilih jenis pembayaran.';
    if (isNaN(p.nominal) || p.nominal <= 0) { galat.nominal = 'Nominal harus angka bulat lebih dari 0.'; p.nominal = 0; }
    if (!tanggalSah(p.tanggal)) galat.tanggal = 'Tanggal pembayaran wajib diisi.';
    if (!p.metode) galat.metode = 'Pilih metode pembayaran.';
    var konfirmasi = '';
    if (p.jenis === 'pengembalian') {
      var maks = ctx.batal ? ringkas.refund_tertunda : ringkas.bersih;
      if (!galat.nominal && p.nominal > maks) galat.nominal = 'Pengembalian maksimal ' + rupiah(maks) + (ctx.batal ? ' (sesuai kesepakatan pembatalan).' : ' (uang bersih yang sudah masuk).');
    } else if (p.jenis) {
      if (ctx.batal) galat.jenis = 'Pesanan dibatalkan: hanya pengembalian dana yang bisa dicatat.';
      else if (ringkas.total_tagihan === null) galat.jenis = 'Belum ada versi yang disetujui pelanggan. Tandai "Disetujui" dulu.';
      else if (!galat.nominal && p.nominal > ringkas.sisa) konfirmasi = 'Nominal ' + rupiah(p.nominal) + ' melebihi sisa tagihan ' + rupiah(ringkas.sisa) + '. Kelebihan ' + rupiah(p.nominal - ringkas.sisa) + ' akan tercatat sebagai kelebihan bayar.';
    }
    return { bayar: p, galat: galat, sah: !Object.keys(galat).length, konfirmasi: konfirmasi };
  }

  /** Apakah dua catatan pembayaran berisi sama persis? Kunci kirim yang dipakai ulang hanya sah untuk isi yang sama. */
  function bayarSama(a, b) {
    return a.jenis === b.jenis && bulat(a.nominal) === bulat(b.nominal) && teks(a.tanggal, 10) === teks(b.tanggal, 10) &&
      a.metode === b.metode && teks(a.catatan, 300) === teks(b.catatan, 300);
  }

  /** Pembayaran yang sudah ada dengan arah (masuk/keluar), nominal, dan tanggal yang sama — perlu ditanyakan dulu. */
  function bayarSerupa(daftar, b) {
    var balik = b.jenis === 'pengembalian';
    return (daftar || []).filter(function (x) { return (x.jenis === 'pengembalian') === balik && bulat(x.nominal) === b.nominal && teks(x.tanggal, 10) === b.tanggal; })[0] || null;
  }

  /** Pembatalan: dikembalikan + dipotong = diterima. */
  function cekBatal(masukan, ringkas) {
    var galat = {}, dipotong = bulat(masukan.dipotong === '' || masukan.dipotong === undefined ? 0 : masukan.dipotong);
    if (isNaN(dipotong)) { galat.dipotong = 'Jumlah dipotong harus angka bulat.'; dipotong = 0; }
    if (dipotong > ringkas.bersih) { galat.dipotong = 'Potongan maksimal ' + rupiah(ringkas.bersih) + ' (uang bersih yang dipegang).'; }
    var alasan = teks(masukan.alasan, 500);
    if (dipotong > 0 && !alasan) galat.alasan = 'Tulis alasan potongan.';
    var kembaliSekarang = Math.max(0, ringkas.bersih - dipotong);
    return {
      galat: galat, sah: !Object.keys(galat).length, alasan: alasan,
      total_diterima: ringkas.diterima, total_dikembalikan: ringkas.diterima - dipotong, total_dipotong: dipotong, sisa_dikembalikan: kembaliSekarang
    };
  }

  /* ======================= status pesanan ======================= */
  var TRANSISI = {
    'Draf': ['Penawaran Terkirim'], 'Penawaran Terkirim': ['Draf'],
    'Disetujui': ['Berjalan'], 'Berjalan': ['Selesai', 'Disetujui'], 'Selesai': ['Berjalan'], 'Dibatalkan': []
  };
  function pilihanStatus(status) { return (TRANSISI[status] || []).slice(); }
  function bisaBatal(status) { return status !== 'Selesai' && status !== 'Dibatalkan'; }

  /* ======================= dokumen ======================= */
  var CATATAN_ZONA = { ab: 'WITA lebih cepat 1 jam dari WIB.', ac: 'WIT lebih cepat 2 jam dari WIB.' };
  function catatanZona(zonaDipakai) {
    var c = [];
    if (zonaDipakai.WITA) c.push(CATATAN_ZONA.ab);
    if (zonaDipakai.WIT) c.push(CATATAN_ZONA.ac);
    return c.length ? 'Catatan waktu: ' + c.join(' ') : '';
  }

  /**
   * Data KHUSUS PELANGGAN. Disusun dengan menyalin kolom yang diizinkan satu per satu,
   * sehingga harga modal, HPP, keuntungan, dan catatan internal tidak mungkin ikut.
   */
  function dataPelanggan(isi) {
    var k = hitung(isi), tour = k.jenis === 'tour', zona = {};
    var layanan = [];
    if (k.utama) layanan.push({ nama: k.utama.nama, uraian: k.utama.uraian, jumlah: k.utama.jumlah, harga: k.utama.jual, subtotal: k.utama.sub_jual });
    k.hotel.forEach(function (h) {
      layanan.push({ nama: h.label, uraian: h.kamar + ' kamar × ' + h.malam + ' malam', jumlah: h.kamar_malam, harga: h.jual, subtotal: h.sub_jual });
    });
    k.komponen.forEach(function (c) {
      if (c.jumlah <= 0) return;
      layanan.push({ nama: c.nama, uraian: c.uraian, jumlah: c.jumlah, harga: c.jual, subtotal: c.sub_jual });
    });
    var hotel = k.hotel.map(function (h) {
      return { kota: h.kota, nama: h.nama_hotel || '-', masuk: h.tanggal_masuk, keluar: h.tanggal_keluar, malam: h.malam, kamar: h.kamar };
    });
    var urut = (tour ? isi.jadwal || [] : []).map(function (j, i) {
      var tgl = j.tanggal || (isi.tanggal_berangkat ? tambahHari(isi.tanggal_berangkat, (num(j.hari_ke) || 1) - 1) : '');
      return { i: i, hari_ke: num(j.hari_ke) || 1, tanggal: tgl, jam: j.jam || '', zona: j.zona || 'WIB', kota: j.kota || '', kegiatan: j.kegiatan || '' };
    }).sort(function (a, b) { return a.hari_ke - b.hari_ke || (a.tanggal < b.tanggal ? -1 : a.tanggal > b.tanggal ? 1 : 0) || (a.jam < b.jam ? -1 : a.jam > b.jam ? 1 : a.i - b.i); });
    var jadwal = [];
    urut.forEach(function (j) {
      zona[j.zona] = 1;
      var g = jadwal[jadwal.length - 1];
      if (!g || g.hari_ke !== j.hari_ke) { g = { hari_ke: j.hari_ke, tanggal: j.tanggal, baris: [] }; jadwal.push(g); }
      g.baris.push({ jam: j.jam, zona: j.zona, tanggal: j.tanggal, kota: j.kota, kegiatan: j.kegiatan });
    });
    var ringkas = [];
    ringkas.push(['Subtotal layanan', k.total_kotor]);
    var final = k.harga_sepakat !== null;
    var total, perOrang;
    if (final) {
      total = k.total_disepakati; perOrang = k.harga_sepakat;
      var adj = total - k.total_kotor;
      if (adj < 0) ringkas.push(['Potongan harga', adj]);
      else if (adj > 0) ringkas.push(['Penyesuaian harga kesepakatan', adj]);
    } else {
      perOrang = k.usulan_per_orang; total = k.total_usulan;
      if (k.diskon > 0) ringkas.push(['Diskon', -k.diskon]);
    }
    var d = isi.detail || {};
    var info = [['Nama pelanggan', isi.nama_pelanggan || '-'], ['Jenis layanan', L.LAYANAN[k.jenis]]];
    if (tour) {
      info.push(['Jumlah peserta', k.peserta + ' orang']);
      info.push(['Durasi', k.hari + ' hari ' + k.malam + ' malam']);
      info.push(['Jalur', isi.jalur === 'laut' ? 'Laut' : 'Udara']);
      info.push(['Keberangkatan', isi.tanggal_berangkat ? formatTanggalHari(isi.tanggal_berangkat) : 'Menyusul']);
      if (k.tanggal_pulang) info.push(['Kepulangan', formatTanggalHari(k.tanggal_pulang)]);
      if (isi.rute) info.push(['Rute', isi.rute]);
    } else if (k.jenis === 'rental') {
      info.push(['Mobil', d.nama_armada || '-']); info.push(['Kota', d.kota || '-']); info.push(['Opsi', d.opsi_sopir || '-']);
      info.push(['Mulai', d.tanggal_mulai ? formatTanggalHari(d.tanggal_mulai) : 'Menyusul']);
      info.push(['Durasi', num(d.durasi_hari) + ' hari · ' + (num(d.unit) || 1) + ' unit']);
      if (k.tanggal_pulang) info.push(['Selesai', formatTanggalHari(k.tanggal_pulang)]);
    } else {
      info.push(['Layanan', d.nama_layanan || '-']); info.push(['Titik tujuan', d.titik_tujuan || '-']);
      info.push(['Tanggal', d.tanggal ? formatTanggalHari(d.tanggal) : 'Menyusul']);
      info.push(['Jam', d.jam ? d.jam + ' ' + (d.zona || 'WIB') : 'Menyusul']);
      if (k.peserta > 1) info.push(['Penumpang', k.peserta + ' orang']);
      if (d.jam) zona[d.zona || 'WIB'] = 1;
    }
    return {
      nama_pelanggan: isi.nama_pelanggan || '', jenis: k.jenis, info: info, hotel: hotel, layanan: layanan, jadwal: jadwal,
      catatan_zona: catatanZona(zona), ringkas: ringkas, final: final, total: total, per_orang: perOrang, peserta: k.peserta, pembagi: k.pembagi,
      catatan: isi.catatan_pelanggan || ''
    };
  }

  /* Blok dokumen: satu bentuk untuk Google Docs (server) dan pratinjau HTML (peramban). */
  function blokPenawaran(isi) {
    var p = dataPelanggan(isi), blok = [];
    blok.push({ jenis: 'info', nama: 'INFO', baris: p.info });
    if (p.hotel.length) blok.push({
      jenis: 'tabel', nama: 'HOTEL', judul: 'Akomodasi', kepala: ['Kota', 'Hotel', 'Check-in', 'Check-out', 'Malam', 'Kamar'], lebar: [16, 28, 20, 20, 8, 8], rata: 'llllcc',
      baris: p.hotel.map(function (h) { return [h.kota, h.nama, h.masuk ? formatTanggal(h.masuk) : '-', h.keluar ? formatTanggal(h.keluar) : '-', String(h.malam), String(h.kamar)]; })
    });
    if (p.jadwal.length) {
      var rows = [], grup = [];
      p.jadwal.forEach(function (g) {
        grup.push(rows.length);
        rows.push(['Hari ' + g.hari_ke, '', g.tanggal ? formatTanggalHari(g.tanggal) : '']);
        g.baris.forEach(function (b) {
          var jam = b.jam ? b.jam + ' ' + b.zona : '-';
          if (b.tanggal && g.tanggal && b.tanggal !== g.tanggal) jam += ' (' + formatTanggal(b.tanggal) + ')';
          rows.push([jam, b.kota, b.kegiatan]);
        });
      });
      blok.push({ jenis: 'tabel', nama: 'JADWAL', judul: 'Rencana Perjalanan', kepala: ['Jam', 'Kota', 'Kegiatan'], lebar: [20, 22, 58], rata: 'lll', baris: rows, grup: grup, catatan: p.catatan_zona });
    }
    blok.push({
      jenis: 'tabel', nama: 'LAYANAN', judul: 'Rincian Layanan', kepala: ['Layanan', 'Uraian', 'Harga satuan', 'Subtotal'], lebar: [38, 24, 18, 20], rata: 'llrr',
      baris: p.layanan.map(function (x) { return [x.nama, x.uraian, x.harga > 0 ? rupiah(x.harga) : '-', x.subtotal > 0 ? rupiah(x.subtotal) : 'Termasuk']; })
    });
    var r = p.ringkas.map(function (x) { return [x[0], rupiah(x[1])]; });
    r.push([p.final ? 'Total Disepakati' : 'Total harga usulan', rupiah(p.total)]);
    if (p.jenis === 'tour') r.push([p.final ? 'Harga per orang (' + p.peserta + ' orang)' : 'Harga usulan per orang (dibulatkan)', rupiah(p.per_orang)]);
    blok.push({ jenis: 'ringkas', nama: 'RINGKASAN', judul: 'Ringkasan Harga', baris: r, tebal: [r.length - (p.jenis === 'tour' ? 2 : 1)], catatan: p.catatan_zona && !p.jadwal.length ? p.catatan_zona : '' });
    if (p.catatan) blok.push({ jenis: 'teks', nama: 'CATATAN', judul: 'Catatan', isi: p.catatan });
    return blok;
  }

  function blokInternal(isi) {
    var k = hitung(isi), p = dataPelanggan(isi), rows = [];
    function tambah(nama, uraian, x) { rows.push([nama + '\n' + uraian, rupiah(x.modal), rupiah(x.jual), rupiah(x.sub_modal), rupiah(x.sub_jual), rupiah(x.sub_jual - x.sub_modal)]); }
    if (k.utama) tambah(k.utama.nama, k.utama.uraian, k.utama);
    k.hotel.forEach(function (h) { tambah(h.label, h.kamar + ' kamar × ' + h.malam + ' malam', h); });
    k.komponen.forEach(function (c) { tambah(c.nama, c.uraian, c); });
    var blok = [{ jenis: 'info', nama: 'INFO', baris: p.info }];
    blok.push({ jenis: 'tabel', nama: 'LAYANAN', judul: 'Komponen Biaya', kepala: ['Komponen', 'Modal/sat', 'Jual/sat', 'Σ Modal', 'Σ Jual', 'Selisih'], lebar: [30, 14, 14, 14, 14, 14], rata: 'lrrrrr', baris: rows });
    var org = k.jenis === 'tour' ? 'per orang' : 'per pesanan';
    var r = [['Total HPP (modal)', rupiah(k.total_hpp)], ['Total harga jual', rupiah(k.total_kotor)], ['Diskon', rupiah(-k.diskon)], ['Total usulan', rupiah(k.total_usulan)],
      ['Modal ' + org, rupiah(k.modal_per_orang)], ['Harga usulan ' + org, rupiah(k.usulan_per_orang)],
      ['Harga sepakat ' + org, k.harga_sepakat === null ? 'Belum diisi' : rupiah(k.harga_sepakat)],
      ['Total disepakati', k.total_disepakati === null ? 'Belum diisi' : rupiah(k.total_disepakati)],
      ['Perkiraan keuntungan (' + k.label_keuntungan + ')', rupiah(k.keuntungan)], ['Keuntungan ' + org, rupiah(k.keuntungan_per_orang)], ['Margin', persen(k.margin)]];
    blok.push({ jenis: 'ringkas', nama: 'RINGKASAN', judul: 'Ringkasan Internal', baris: r, tebal: [8], catatan: k.harga_sepakat !== null && k.diskon > 0 ? 'Harga sepakat sudah memuat diskon; diskon tidak dikurangkan lagi.' : '' });
    var cat = [isi.catatan_diskon ? 'Diskon: ' + isi.catatan_diskon : '', isi.catatan_internal || ''].filter(String).join('\n');
    if (cat) blok.push({ jenis: 'teks', nama: 'CATATAN', judul: 'Catatan Internal', isi: cat });
    return blok;
  }

  /** Nota / bukti pengembalian dari salinan beku saat pembayaran dicatat. */
  function blokNota(s) {
    var refund = s.jenis === 'pengembalian';
    var info = [['Nama pelanggan', s.nama_pelanggan], ['Nomor pesanan', s.nomor_pesanan], ['Layanan', s.layanan], ['Tanggal ' + (refund ? 'pengembalian' : 'pembayaran'), formatTanggal(s.tanggal)], ['Jenis', refund ? 'Pengembalian dana' : s.jenis === 'DP' ? 'Uang muka (DP)' : s.jenis === 'cicilan' ? 'Cicilan' : 'Pelunasan'], ['Metode', s.metode]];
    if (s.catatan) info.push(['Keterangan', s.catatan]);
    var r = [];
    if (s.total_tagihan !== null && s.total_tagihan !== undefined && !s.batal) r.push(['Total tagihan (versi V' + s.versi + ')', rupiah(s.total_tagihan)]);
    r.push([refund ? 'Dikembalikan pada bukti ini' : 'Dibayar pada nota ini', rupiah(s.nominal)]);
    if (refund) {
      r.push(['Total diterima', rupiah(s.diterima)]); r.push(['Total dikembalikan', rupiah(s.dikembalikan)]);
      if (s.batal) r.push(['Dipotong sesuai kesepakatan', rupiah(s.dipotong)]);
    }
    r.push([s.dikembalikan > 0 ? 'Pembayaran bersih sampai saat ini' : 'Total dibayar sampai saat ini', rupiah(s.bersih)]);
    if (!s.batal) {
      r.push(['Sisa tagihan', rupiah(s.sisa)]);
      if (s.lebih_bayar > 0) r.push(['Kelebihan bayar', rupiah(s.lebih_bayar)]);
    }
    var blok = [{ jenis: 'info', nama: 'INFO', baris: info }];
    blok.push({ jenis: 'ringkas', nama: 'RINGKASAN', judul: refund ? 'Rincian Pengembalian' : 'Rincian Pembayaran', baris: r, tebal: [(s.total_tagihan !== null && !s.batal) ? 1 : 0] });
    blok.push({ jenis: 'teks', nama: 'TERBILANG', judul: 'Terbilang', isi: terbilang(s.nominal) });
    return blok;
  }

  var JUDUL = { internal: 'Perhitungan Internal', penawaran: 'Rencana Perjalanan & Penawaran', nota: 'Nota Pembayaran', pengembalian: 'Bukti Pengembalian Dana' };
  function judulDokumen(tipe, jenisLayanan) {
    if (tipe === 'penawaran' && jenisLayanan && jenisLayanan !== 'tour') return 'Penawaran ' + L.LAYANAN[jenisLayanan];
    return JUDUL[tipe] || 'Dokumen';
  }

  /* ======================= ekspor ======================= */
  L.ada = ada; L.teks = teks; L.bulat = bulat; L.bagiAtas = bagiAtas; L.jumlahkan = jumlahkan; L.idBaru = idBaru; L.salin = salin; L.stabil = stabil;
  L.tanggalSah = tanggalSah; L.tambahHari = tambahHari; L.formatTanggal = formatTanggal; L.formatTanggalHari = formatTanggalHari; L.jamSah = jamSah;
  L.formatAngka = formatAngka; L.rupiah = rupiah; L.persen = persen; L.terbilang = terbilang; L.hargaUsulanPerOrang = hargaUsulanPerOrang;
  L.normalisasiWA = normalisasiWA; L.tautanWA = tautanWA; L.isiTemplat = isiTemplat; L.zonaKota = zonaKota;
  L.normalisasiIsi = normalisasiIsi; L.hitung = hitung; L.syaratFinal = syaratFinal; L.periksaJadwal = periksaJadwal; L.sidikIsi = sidikIsi; L.putuskanVersi = putuskanVersi;
  L.ringkasBayar = ringkasBayar; L.cekBayar = cekBayar; L.bayarSama = bayarSama; L.bayarSerupa = bayarSerupa; L.cekBatal = cekBatal; L.pilihanStatus = pilihanStatus; L.bisaBatal = bisaBatal;
  L.dataPelanggan = dataPelanggan; L.blokPenawaran = blokPenawaran; L.blokInternal = blokInternal; L.blokNota = blokNota; L.judulDokumen = judulDokumen;
  return L;
})();
if (typeof module !== 'undefined' && module.exports) module.exports = NuaLogika;
