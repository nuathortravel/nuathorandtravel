/* BERKAS OTOMATIS dari backend/*.gs + tools/demo-awal.js — jangan disunting; jalankan tools/build.py */
window.NuaDemo = function () {
'use strict';
var VERSI_DEMO = 'dfc43b968c';
var simpanan = null;
try { simpanan = JSON.parse(window.localStorage.getItem('nua.demo.state') || 'null'); } catch (e) { }
var pulih = !!(simpanan && simpanan.v === VERSI_DEMO && simpanan.s);
var sim = window.NuaSim({ ekspor: window.NuaEkspor, awal: pulih ? simpanan.s : null });
var Utilities = sim.layanan.Utilities, PropertiesService = sim.layanan.PropertiesService, CacheService = sim.layanan.CacheService, LockService = sim.layanan.LockService, SpreadsheetApp = sim.layanan.SpreadsheetApp, DriveApp = sim.layanan.DriveApp, DocumentApp = sim.layanan.DocumentApp, ScriptApp = sim.layanan.ScriptApp, Session = sim.layanan.Session, ContentService = sim.layanan.ContentService, MimeType = sim.layanan.MimeType, Logger = sim.layanan.Logger;
var console = { log: function () { }, warn: function () { }, error: window.console.error.bind(window.console) };
/* ===== Config.gs ===== */
/**
 * NUA Tour & Travel — konfigurasi & skema database.
 * Tidak ada rahasia di berkas ini. Rahasia hanya di Script Properties (lihat Rahasia.gs).
 *
 * Tipe kolom: s = teks, n = angka bulat, b = ya/tidak, j = JSON.
 * Kolom pertama setiap tab adalah kunci baris.
 */
var APP_VERSION = '1.0.0';

var SKEMA = {
  Pengaturan: 'kunci:s nilai:s',
  PaketTour: 'id:s nama:s jenis:s deskripsi:s contoh_rute:s media_id:s urutan:n status_tampil:b detail:s fokus:s',
  Armada: 'id:s nama:s kapasitas:n foto_id:s urutan:n status_tampil:b fokus:s',
  KotaRental: 'id:s kota:s status_tampil:b urutan:n',
  Bandara: 'id:s nama_layanan:s deskripsi:s tarif:n status_tampil:b urutan:n modal:n',
  Dokumentasi: 'id:s tipe:s file_id:s url:s keterangan:s urutan:n status_tampil:b',
  TarifRental: 'id:s id_armada:s id_kota:s opsi:s tarif_per_hari:n status_tampil:b modal_per_hari:n',
  TemplatePaket: 'id:s nama_paket_standar:s jumlah_peserta_dasar:n durasi:s komponen:j jadwal:j hotel:j hari:n malam:n jalur:s rute:s',
  Pesanan: 'id:s nomor_pesanan:s jenis_layanan:s nama_pelanggan:s no_wa:s jumlah_peserta:n tanggal_berangkat:s hari:n malam:n jalur:s rute:s ' +
    'status_pesanan:s status_pembayaran:s versi_aktif:n versi_disetujui:n harga_sepakat_per_orang:n total_disepakati:n catatan_diskon:s dibuat_pada:s diubah_pada:s ' +
    'isi:j rev:n nomor_penawaran:s total_usulan:n total_hpp:n total_tagihan:n hpp_disetujui:n dibayar_bersih:n kunci_idem:s dihapus:b',
  HotelPesanan: 'id:s id_pesanan:s urutan:n kota:s nama_hotel:s tanggal_masuk:s malam:n jumlah_kamar:n kamar_manual:b isi_per_kamar:n harga_modal_per_kamar_malam:n harga_jual_per_kamar_malam:n',
  KomponenPesanan: 'id:s id_pesanan:s kategori:s nama_komponen:s dasar_hitung:s jumlah:n jumlah_manual:b kapasitas_unit:n harga_modal_satuan:n harga_jual_satuan:n pengali:n',
  JadwalPesanan: 'id:s id_pesanan:s hari_ke:n tanggal:s jam:s zona_waktu:s kota:s kegiatan:s',
  DetailLayanan: 'id:s id_pesanan:s jenis:s id_armada:s kota:s opsi_sopir:s tanggal_mulai:s durasi_hari:n bandara:s titik_tujuan:s tanggal:s jam:s zona_waktu:s unit:n harga_modal:n harga_jual:n',
  VersiPesanan: 'id:s id_pesanan:s nomor_versi:n status:s snapshot:j total_usulan:n harga_sepakat_per_orang:n total_disepakati:n dibuat_pada:s disetujui_pada:s total_hpp:n beku:b',
  Pembayaran: 'id:s id_pesanan:s id_versi_dasar:s tanggal:s jenis:s nominal:n metode:s catatan:s nomor_nota:s id_dokumen_nota:s snapshot_nota:j dibuat_pada:s kunci_idem:s',
  RiwayatDokumen: 'id:s id_pesanan:s tipe:s versi:n nomor_dokumen:s id_file:s dibuat_pada:s id_doc:s id_pembayaran:s sidik:s status:s nama_file:s',
  PembatalanPesanan: 'id:s id_pesanan:s tanggal:s total_diterima:n total_dikembalikan:n total_dipotong:n alasan_potongan:s',
  Sistem: 'kunci:s nilai:s',
  LogAksi: 'id:s waktu:s siapa:s aksi:s detail:s'
};

/** Urutan penulisan saat flush: data induk dulu, salinan baca (cermin) paling akhir. */
var URUTAN_TULIS = ['Sistem', 'VersiPesanan', 'Pembayaran', 'PembatalanPesanan', 'RiwayatDokumen', 'Pesanan',
  'HotelPesanan', 'KomponenPesanan', 'JadwalPesanan', 'DetailLayanan',
  'Pengaturan', 'PaketTour', 'Armada', 'KotaRental', 'Bandara', 'Dokumentasi', 'TarifRental', 'TemplatePaket', 'LogAksi'];

var _KOLOM = {};
function kolom_(tab) {
  if (!_KOLOM[tab]) _KOLOM[tab] = SKEMA[tab].split(' ').map(function (k) { var p = k.split(':'); return { n: p[0], t: p[1] }; });
  return _KOLOM[tab];
}

/** Pengaturan bawaan (dapat diubah dari menu Pengaturan). Semua di sini boleh tampil di publik kecuali yang tidak masuk PUBLIK_PENGATURAN. */
var PENGATURAN_BAWAAN = {
  nama_usaha: 'NUA Tour & Travel',
  tagline: 'Perjalanan yang dirancang khusus untuk Anda',
  nomor_wa: '',
  email: '',
  alamat: 'Sulawesi · Yogyakarta, Indonesia',
  instagram: '',
  logo_id: '',
  banner_id: 'assets/borobudur.svg',
  banner_fokus: '50% 60%',
  hero_label: 'Sulawesi ke Yogyakarta',
  hero_judul: 'Perjalanan Rombongan yang Tertata Rapi',
  hero_teks: 'Paket tour, rental mobil, dan antar-jemput bandara. Konsultasikan rute rombongan Anda langsung lewat WhatsApp.',
  profil_judul: 'Tentang NUA Tour & Travel',
  profil_teks: 'Kami membantu rombongan dari Sulawesi menikmati Yogyakarta dan sekitarnya: rute disusun sesuai kebutuhan, harga jelas, dan jadwal rapi dari keberangkatan sampai pulang.',
  kutipan: 'Kumpulkan momen, bukan sekadar barang.',
  layanan_beranda: 'paket,rental,bandara,galeri',
  wa_tpl_umum: 'Halo {usaha}, saya ingin berkonsultasi tentang rencana perjalanan.',
  wa_tpl_paket: 'Halo {usaha}, saya tertarik dengan paket tour {paket}. Boleh konsultasi rute dan harga untuk rombongan saya?',
  wa_tpl_rental: 'Halo {usaha}, saya ingin rental mobil {mobil} di {kota} ({opsi}). Boleh info ketersediaannya?',
  wa_tpl_bandara: 'Halo {usaha}, saya ingin memesan layanan antar-jemput bandara: {layanan}. Boleh info lebih lanjut?',
  rekening: '',
  syarat: 'Harga berlaku untuk jumlah peserta dan jadwal pada penawaran ini. Perubahan peserta, hotel, atau rute dapat mengubah harga.',
  tanda_tangan: 'Pemilik NUA Tour & Travel',
  url_situs: '',
  awalan_pesanan: 'NUA',
  awalan_penawaran: 'PNW',
  awalan_nota: 'NTA',
  awalan_internal: 'INT',
  awalan_pengembalian: 'RFD',
  tpl_internal_id: '',
  tpl_penawaran_id: '',
  tpl_nota_id: '',
  folder_media_id: '',
  folder_template_id: '',
  folder_dokumen_id: '',
  folder_internal_id: ''
};
/** Hanya kunci ini yang pernah dikirim ke pengunjung tanpa login. */
var PUBLIK_PENGATURAN = ['nama_usaha', 'tagline', 'nomor_wa', 'email', 'alamat', 'instagram', 'logo_id', 'banner_id', 'banner_fokus', 'hero_label', 'hero_judul', 'hero_teks',
  'profil_judul', 'profil_teks', 'kutipan', 'layanan_beranda', 'wa_tpl_umum', 'wa_tpl_paket', 'wa_tpl_rental', 'wa_tpl_bandara'];
/** Kunci yang diisi sistem, tidak bisa diubah lewat menu Pengaturan. */
var PENGATURAN_SISTEM = ['folder_media_id', 'folder_template_id', 'folder_dokumen_id', 'folder_internal_id'];

/* ===== Logika.gs ===== */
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

/* ===== Qr.gs ===== */
/**
 * Pembuat kode QR mandiri (mode byte, koreksi galat M, versi 1–15) + PNG.
 * Tanpa layanan luar: tautan verifikasi nota tidak pernah dikirim ke pihak ketiga.
 * Dipakai juga di peramban sebagai js/qr.js.
 */
var NuaQR = (function () {
  'use strict';
  // [codeword EC per blok, blok grup1, data/blok g1, blok grup2, data/blok g2]
  var TABEL = [null, [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0], [16, 4, 27, 0, 0], [18, 4, 31, 0, 0],
    [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44], [30, 1, 50, 4, 51], [22, 6, 36, 2, 37], [22, 8, 37, 1, 38], [24, 4, 40, 5, 41], [24, 5, 41, 5, 42]];
  var SEJAJAR = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]];

  var EXP = [], LOG = [];
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; } for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255]; })();
  function kali(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function generator(n) { var g = [1]; for (var i = 0; i < n; i++) { var h = new Array(g.length + 1).fill(0); for (var j = 0; j < g.length; j++) { h[j] ^= g[j]; h[j + 1] ^= kali(g[j], EXP[i]); } g = h; } return g; }
  function sisaRS(data, n) { var g = generator(n), r = data.concat(new Array(n).fill(0)); for (var i = 0; i < data.length; i++) { var k = r[i]; if (k) for (var j = 0; j < g.length; j++) r[i + j] ^= kali(g[j], k); } return r.slice(data.length); }

  function utf8(s) { var o = [], e = encodeURIComponent(s); for (var i = 0; i < e.length; i++) { if (e[i] === '%') { o.push(parseInt(e.substr(i + 1, 2), 16)); i += 2; } else o.push(e.charCodeAt(i)); } return o; }

  function kodeData(byte, v) {
    var t = TABEL[v], total = t[1] * t[2] + t[3] * t[4], bit = [];
    function dorong(val, n) { for (var i = n - 1; i >= 0; i--) bit.push((val >>> i) & 1); }
    dorong(4, 4); dorong(byte.length, v < 10 ? 8 : 16); byte.forEach(function (b) { dorong(b, 8); });
    dorong(0, Math.min(4, total * 8 - bit.length));
    while (bit.length % 8) bit.push(0);
    var cw = []; for (var i = 0; i < bit.length; i += 8) cw.push(parseInt(bit.slice(i, i + 8).join(''), 2));
    for (var p = 0; cw.length < total; p++) cw.push(p % 2 ? 0x11 : 0xEC);
    var blok = [], ec = [], pos = 0;
    for (var g = 0; g < 2; g++) for (var b = 0; b < t[1 + g * 2]; b++) { var d = cw.slice(pos, pos + t[2 + g * 2]); pos += d.length; blok.push(d); ec.push(sisaRS(d, t[0])); }
    var hasil = [], maks = Math.max(t[2], t[4]);
    for (var c = 0; c < maks; c++) blok.forEach(function (d) { if (c < d.length) hasil.push(d[c]); });
    for (var e = 0; e < t[0]; e++) ec.forEach(function (d) { hasil.push(d[e]); });
    return hasil;
  }

  function bch(data, poly, panjang) { var r = data << panjang, gl = poly.toString(2).length; while (r.toString(2).length >= gl && r) r ^= poly << (r.toString(2).length - gl); return (data << panjang) | r; }
  var MASK = [
    function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; }, function (r, c) { return (r + c) % 3 === 0; },
    function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; }, function (r, c) { return (r * c) % 2 + (r * c) % 3 === 0; },
    function (r, c) { return ((r * c) % 2 + (r * c) % 3) % 2 === 0; }, function (r, c) { return ((r + c) % 2 + (r * c) % 3) % 2 === 0; }
  ];

  function susun(cw, v, mask) {
    var n = v * 4 + 17, m = [], f = [];
    for (var i = 0; i < n; i++) { m.push(new Array(n).fill(0)); f.push(new Array(n).fill(false)); }
    function set(r, c, val) { m[r][c] = val ? 1 : 0; f[r][c] = true; }
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
      for (var r = -1; r <= 7; r++) for (var c = -1; c <= 7; c++) {
        var y = p[0] + r, x = p[1] + c; if (y < 0 || x < 0 || y >= n || x >= n) continue;
        var d = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(y, x, d);
      }
    });
    var a = SEJAJAR[v];
    a.forEach(function (r) { a.forEach(function (c) { if (f[r][c]) return; for (var y = -2; y <= 2; y++) for (var x = -2; x <= 2; x++) set(r + y, c + x, Math.max(Math.abs(y), Math.abs(x)) !== 1); }); });
    for (var t = 8; t < n - 8; t++) { if (!f[6][t]) set(6, t, t % 2 === 0); if (!f[t][6]) set(t, 6, t % 2 === 0); }
    set(n - 8, 8, 1);
    var fmt = bch(mask, 0x537, 10) ^ 0x5412;   // level M = bit 00
    for (var k = 0; k < 15; k++) {
      var b = (fmt >>> k) & 1;
      if (k < 6) set(k, 8, b); else if (k < 8) set(k + 1, 8, b); else set(n - 15 + k, 8, b);
      if (k < 8) set(8, n - 1 - k, b); else if (k === 8) set(8, 7, b); else set(8, 14 - k, b);
    }
    if (v >= 7) { var vi = bch(v, 0x1F25, 12); for (var q = 0; q < 18; q++) { var bb = (vi >>> q) & 1, y2 = Math.floor(q / 3), x2 = n - 11 + (q % 3); set(y2, x2, bb); set(x2, y2, bb); } }
    var idx = 0, naik = true, total = cw.length * 8;
    for (var col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var s = 0; s < n; s++) {
        var row = naik ? n - 1 - s : s;
        for (var j = 0; j < 2; j++) {
          var cc = col - j; if (f[row][cc]) continue;
          var bit = idx < total ? (cw[idx >>> 3] >>> (7 - (idx & 7))) & 1 : 0; idx++;
          m[row][cc] = MASK[mask](row, cc) ? bit ^ 1 : bit;
        }
      }
      naik = !naik;
    }
    return m;
  }

  function denda(m) {
    var n = m.length, s = 0, gelap = 0;
    function garis(ambil) {
      for (var i = 0; i < n; i++) {
        var run = 1, str = '' + ambil(i, 0);
        for (var j = 1; j < n; j++) { var v = ambil(i, j); str += v; if (v === ambil(i, j - 1)) { run++; } else { if (run >= 5) s += run - 2; run = 1; } }
        if (run >= 5) s += run - 2;
        var re = /(?=(10111010000|00001011101))/g, h; while ((h = re.exec(str))) { s += 40; re.lastIndex++; }
      }
    }
    garis(function (i, j) { return m[i][j]; }); garis(function (i, j) { return m[j][i]; });
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) { if (m[r][c]) gelap++; if (r < n - 1 && c < n - 1 && m[r][c] === m[r + 1][c] && m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c + 1]) s += 3; }
    return s + Math.floor(Math.abs(gelap * 100 / (n * n) - 50) / 5) * 10;
  }

  /** @return matriks 0/1 */
  function matriks(teks) {
    var byte = utf8(String(teks)), v = 1;
    for (; v <= 15; v++) { var t = TABEL[v], kap = t[1] * t[2] + t[3] * t[4]; if (byte.length + (v < 10 ? 2 : 3) <= kap) break; }
    if (v > 15) throw new Error('Teks QR terlalu panjang.');
    var cw = kodeData(byte, v), terbaik = null, skor = Infinity;
    for (var k = 0; k < 8; k++) { var m = susun(cw, v, k), d = denda(m); if (d < skor) { skor = d; terbaik = m; } }
    return terbaik;
  }

  function svg(teks) {
    var m = matriks(teks), n = m.length, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (m[r][c]) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="Kode QR verifikasi"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }

  /** PNG abu-abu 8-bit tanpa kompresi (zlib "stored"). Mengembalikan array byte 0..255. */
  function png(teks, skala) {
    skala = skala || 6;
    var m = matriks(teks), n = m.length, W = (n + 8) * skala, mentah = [];
    for (var y = 0; y < W; y++) { mentah.push(0); var r = Math.floor(y / skala) - 4; for (var x = 0; x < W; x++) { var c = Math.floor(x / skala) - 4; mentah.push(r >= 0 && r < n && c >= 0 && c < n && m[r][c] ? 0 : 255); } }
    var z = [0x78, 0x01];
    for (var p = 0; p < mentah.length; p += 65535) { var pot = mentah.slice(p, p + 65535), L = pot.length; z.push(p + 65535 >= mentah.length ? 1 : 0, L & 255, L >>> 8, ~L & 255, (~L >>> 8) & 255); for (var q = 0; q < L; q++) z.push(pot[q]); }
    var a = 1, b = 0; for (var i = 0; i < mentah.length; i++) { a = (a + mentah[i]) % 65521; b = (b + a) % 65521; }
    var ad = ((b << 16) | a) >>> 0; z.push(ad >>> 24, (ad >>> 16) & 255, (ad >>> 8) & 255, ad & 255);
    var CRC = []; for (var k = 0; k < 256; k++) { var cr = k; for (var s = 0; s < 8; s++) cr = cr & 1 ? 0xEDB88320 ^ (cr >>> 1) : cr >>> 1; CRC[k] = cr >>> 0; }
    function u32(v) { return [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; }
    function potong(tipe, isi) { var d = tipe.split('').map(function (ch) { return ch.charCodeAt(0); }).concat(isi), cr = 0xFFFFFFFF; for (var i = 0; i < d.length; i++) cr = CRC[(cr ^ d[i]) & 255] ^ (cr >>> 8); return u32(isi.length).concat(d, u32((cr ^ 0xFFFFFFFF) >>> 0)); }
    return [137, 80, 78, 71, 13, 10, 26, 10].concat(potong('IHDR', u32(W).concat(u32(W), [8, 0, 0, 0, 0])), potong('IDAT', z), potong('IEND', []));
  }
  return { matriks: matriks, svg: svg, png: png };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = NuaQR;

/* ===== Rahasia.gs ===== */
/**
 * Rahasia & sesi (pola gas-rahasia-script-properties).
 * Script Properties: SPREADSHEET_ID, SESSION_SECRET, ADMIN_SALT, ADMIN_HASH, REV_ADMIN, KUNCI_SAMPAI, GAGAL_LOGIN.
 */
var SESI_JAM = 12;
var MAKS_GAGAL = 5;
var KUNCI_MENIT = 15;

var _PROP = null;
function props_() { return PropertiesService.getScriptProperties(); }
function prop_(k, def) { if (!_PROP) _PROP = props_().getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { props_().setProperty(k, String(v)); if (_PROP) _PROP[k] = String(v); }
function delProp_(k) { props_().deleteProperty(k); if (_PROP) delete _PROP[k]; }

/* Semua kripto memakai byte UTF-8 agar sandi non-ASCII tidak dipangkas. */
function byte_(s) { return Utilities.newBlob(String(s)).getBytes(); }
function b64_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function dariB64_(s) { while (s.length % 4) s += '='; return Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString('UTF-8'); }
function hmacB64_(teks, kunci) { return b64_(Utilities.computeHmacSha256Signature(byte_(teks), byte_(kunci))); }
function sha_(teks) { return b64_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, byte_(teks))); }

function acak_(n) {
  var huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', s = '';
  while (s.length < n) {
    var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, byte_(Utilities.getUuid() + s.length));
    for (var i = 0; i < d.length && s.length < n; i++) s += huruf.charAt((d[i] & 255) % huruf.length);
  }
  return s;
}
function samaAman_(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

function hashSandi_(sandi, salt) { var h = String(sandi); for (var i = 0; i < 200; i++) h = hmacB64_(h + salt, salt); return h; }
function simpanSandi_(sandi) { var salt = acak_(32); var h = hashSandi_(sandi, salt); setProp_('ADMIN_SALT', salt); setProp_('ADMIN_HASH', h); }
function cekSandi_(sandi) { var h = prop_('ADMIN_HASH'), s = prop_('ADMIN_SALT'); return !!h && !!s && samaAman_(hashSandi_(sandi, s), h); }
function sandiAcak_() { var s; do { s = acak_(14); } while (!(/\d/.test(s) && /[A-Za-z]/.test(s))); return s; }

function secret_() { var s = prop_('SESSION_SECRET'); if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); } return s; }

function buatToken_() {
  var now = Date.now();
  var isi = b64_(byte_(JSON.stringify({ r: 'admin', i: now, x: now + SESI_JAM * 3600000 })));
  return isi + '.' + hmacB64_(isi, secret_());
}
/** @return payload sesi, atau null bila tidak sah / kedaluwarsa / sudah dicabut. */
function bacaToken_(t) {
  try {
    var p = String(t || '').split('.');
    if (p.length !== 2 || !samaAman_(hmacB64_(p[0], secret_()), p[1])) return null;
    var o = JSON.parse(dariB64_(p[0]));
    if (o.r !== 'admin' || !o.x || o.x < Date.now() || o.i < Number(prop_('REV_ADMIN', '0'))) return null;
    return o;
  } catch (e) { return null; }
}
/** Cabut semua sesi yang terbit sebelum saat ini. */
function cabutSesi_() { setProp_('REV_ADMIN', Date.now() + 1); }

/** Login dengan pembatasan percobaan: 5 kali gagal → terkunci 15 menit. */
function masuk_(sandi) {
  var kunci = LockService.getScriptLock();
  if (!kunci.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Coba lagi.');
  try {
    _PROP = null;
    var sampai = Number(prop_('KUNCI_SAMPAI', '0'));
    if (sampai > Date.now()) throw galat_('TERKUNCI', 'Terlalu banyak percobaan. Coba lagi dalam ' + Math.ceil((sampai - Date.now()) / 60000) + ' menit.');
    if (!prop_('ADMIN_HASH')) throw galat_('BELUM_SETUP', 'Aplikasi belum disiapkan. Jalankan setupAppEnvironment di editor Apps Script.');
    if (!cekSandi_(String(sandi || '').slice(0, 200))) {
      var n = Number(prop_('GAGAL_LOGIN', '0')) + 1;
      if (n >= MAKS_GAGAL) { setProp_('KUNCI_SAMPAI', Date.now() + KUNCI_MENIT * 60000); setProp_('GAGAL_LOGIN', 0); throw galat_('TERKUNCI', 'Terlalu banyak percobaan. Login dikunci ' + KUNCI_MENIT + ' menit.'); }
      setProp_('GAGAL_LOGIN', n);
      throw galat_('SANDI_SALAH', 'Sandi salah. Sisa percobaan: ' + (MAKS_GAGAL - n) + '.');
    }
    setProp_('GAGAL_LOGIN', 0); delProp_('KUNCI_SAMPAI');
    return { token: buatToken_(), berlaku_jam: SESI_JAM };
  } finally { kunci.releaseLock(); }
}

function gantiSandi_(lama, baru) {
  if (!cekSandi_(String(lama || ''))) throw galat_('VALIDASI', 'Sandi lama salah.', { lama: 'Sandi lama salah.' });
  baru = String(baru || '');
  if (baru.length < 8 || !/[A-Za-z]/.test(baru) || !/\d/.test(baru)) throw galat_('VALIDASI', 'Sandi baru minimal 8 karakter, berisi huruf dan angka.', { baru: 'Minimal 8 karakter, berisi huruf dan angka.' });
  simpanSandi_(baru); cabutSesi_();
}

/** Jalankan dari editor bila lupa sandi. Sandi baru hanya tampil di Log eksekusi. */
function resetSandiAdmin() {
  var s = sandiAcak_();
  simpanSandi_(s); cabutSesi_(); delProp_('KUNCI_SAMPAI'); setProp_('GAGAL_LOGIN', 0);
  Logger.log('🔐 Sandi admin baru: ' + s + '  (catat sekarang, lalu ganti dari menu Pengaturan)');
}

/* ===== Db.gs ===== */
/**
 * Mesin database di atas Google Sheets (pola gas-scale-turbo2):
 * - satu tab dibaca paling banyak sekali per eksekusi, di-cache berversi lintas eksekusi,
 * - semua perubahan ditampung lalu ditulis per blok (setValues) sekali di akhir, di dalam lock,
 * - bila logika gagal sebelum flush, tidak ada satu baris pun yang tertulis.
 */
var _SS = null, _DB = {}, _PEND = {}, _ASLI = {}, _VERS = null;

function resetMemo_() { _DB = {}; _PEND = {}; _ASLI = {}; _VERS = null; _PROP = null; _SS = null; }
function galat_(code, message, fields, info) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; if (info) e.info = info; return e; }

function ss_() {
  if (!_SS) {
    var id = prop_('SPREADSHEET_ID');
    if (!id) throw galat_('BELUM_SETUP', 'Aplikasi belum disiapkan. Jalankan setupAppEnvironment di editor Apps Script.');
    _SS = SpreadsheetApp.openById(id);
  }
  return _SS;
}
function sheet_(t) { var sh = ss_().getSheetByName(t); if (!sh) throw galat_('BELUM_SETUP', 'Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment.'); return sh; }
function sekarang_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }

/* ---------- cache besar & versi ---------- */
var CacheX = {
  SZ: 90000,
  get: function (key) {
    try {
      var c = CacheService.getScriptCache(), head = c.get(key); if (head === null) return null;
      if (head.indexOf('__bagian:') !== 0) return JSON.parse(head);
      var n = Number(head.slice(9)), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] === undefined || parts[keys[j]] === null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      // 30.000 karakter × maks 3 byte UTF-8 tetap di bawah batas 100 KB per nilai.
      var s = JSON.stringify(val), c = CacheService.getScriptCache(), sz = 30000;
      if (s.length <= sz) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / sz); if (n > 80) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * sz, sz);
      c.putAll(m, ttl); c.put(key, '__bagian:' + n, ttl); return true;
    } catch (e) { return false; }
  }
};
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) { _VERS[lingkup] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[lingkup];
}
function naikkanVersi_(daftar) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  daftar.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/** Jalankan manual setelah mengedit data langsung di Sheets. */
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; Logger.log('Cache dibersihkan.'); }

/* ---------- konversi nilai sel ---------- */
function keTeksTanggal_(v) {
  var tz = Session.getScriptTimeZone(), jam = Utilities.formatDate(v, tz, 'HH:mm');
  if (v.getFullYear() < 1901) return jam;
  return Utilities.formatDate(v, tz, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
}
function bacaSel_(tipe, v) {
  if (Object.prototype.toString.call(v) === '[object Date]') v = keTeksTanggal_(v);
  if (typeof v === 'string' && v.charAt(0) === "'" && /^'[=+\-@']/.test(v)) v = v.slice(1);
  if (tipe === 'n') { if (v === '' || v === null || v === undefined) return null; var n = Number(v); return isFinite(n) ? n : null; }
  if (tipe === 'b') return v === true || /^(ya|true|1)$/i.test(String(v));
  if (tipe === 'j') { if (v === '' || v === null || v === undefined) return null; try { return JSON.parse(v); } catch (e) { return null; } }
  return v === null || v === undefined ? '' : String(v);
}
function tulisSel_(tipe, v) {
  if (tipe === 'n') return v === null || v === undefined || v === '' ? '' : Number(v);
  if (tipe === 'b') return v ? 'ya' : 'tidak';
  var s;
  if (tipe === 'j') {
    if (v === null || v === undefined) return '';
    s = JSON.stringify(v);
    if (s.length > 49000) throw galat_('VALIDASI', 'Data pesanan terlalu besar untuk disimpan. Kurangi jumlah baris jadwal atau komponen, atau persingkat teks.');
    return s;
  }
  s = v === null || v === undefined ? '' : String(v);
  if (s.length > 49000) s = s.slice(0, 49000);
  return /^[=+\-@']/.test(s) ? "'" + s : s;      // cegah teks pengguna dibaca sebagai rumus
}

/* ---------- tabel ---------- */
function muat_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (!hit) {
    var sh = sheet_(t), last = sh.getLastRow(), lebar = Math.max(1, sh.getLastColumn());
    var head = sh.getRange(1, 1, 1, lebar).getValues()[0].map(String);
    var tipe = {}; kolom_(t).forEach(function (k) { tipe[k.n] = k.t; });
    kolom_(t).forEach(function (k) { if (head.indexOf(k.n) < 0) throw galat_('BELUM_SETUP', 'Kolom "' + k.n + '" tidak ada di tab ' + t + '. Jalankan setupAppEnvironment untuk melengkapi skema.'); });
    var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
    var kunci = kolom_(t)[0].n;
    var rows = vals.map(function (r) { var o = {}; head.forEach(function (h, j) { if (h) o[h] = bacaSel_(tipe[h] || 's', r[j]); }); if (!o[kunci]) o = { __kosong: true }; return o; });
    hit = { head: head, rows: rows };
    CacheX.put(key, hit, 3600);
  }
  _DB[t] = { head: hit.head, rows: hit.rows };
  return _DB[t];
}
/** Panggil SEBELUM baris diubah: salinan aslinya dipakai untuk membatalkan bila penulisan gagal di tengah jalan. */
function tandai_(t, i) {
  var a = _ASLI[t] = _ASLI[t] || {};
  if (!(i in a)) { var r = _DB[t].rows[i]; a[i] = r ? JSON.parse(JSON.stringify(r)) : { __kosong: true }; }
  (_PEND[t] = _PEND[t] || {})[i] = 1;
}
function cariIndeks_(t, id) { var k = kolom_(t)[0].n, rows = muat_(t).rows; for (var i = 0; i < rows.length; i++) if (!rows[i].__kosong && rows[i][k] === id) return i; return -1; }
function salinBaris_(r) { return r ? JSON.parse(JSON.stringify(r)) : null; }
var DB = {
  semua: function (t) { return muat_(t).rows.filter(function (r) { return !r.__kosong; }).map(salinBaris_); },
  cari: function (t, f) { return muat_(t).rows.filter(function (r) { return !r.__kosong && f(r); }).map(salinBaris_); },
  ambil: function (t, id) { var i = cariIndeks_(t, id); return i < 0 ? null : salinBaris_(muat_(t).rows[i]); },
  sisip: function (t, obj) {
    var d = muat_(t), i = -1;
    for (var x = 0; x < d.rows.length; x++) if (d.rows[x].__kosong) { i = x; break; }
    if (i < 0) i = d.rows.length;
    tandai_(t, i);
    var r = {}; kolom_(t).forEach(function (k) { var v = obj[k.n]; r[k.n] = v === undefined ? (k.t === 's' ? '' : k.t === 'b' ? false : null) : JSON.parse(JSON.stringify(v)); });
    d.rows[i] = r; return salinBaris_(r);
  },
  ubah: function (t, id, patch) {
    var i = cariIndeks_(t, id); if (i < 0) throw galat_('TIDAK_ADA', 'Data tidak ditemukan.');
    var r = muat_(t).rows[i];
    tandai_(t, i);
    Object.keys(patch).forEach(function (k) { if (patch[k] !== undefined) r[k] = patch[k] === null ? null : JSON.parse(JSON.stringify(patch[k])); });
    return salinBaris_(r);
  },
  hapus: function (t, id) { var i = cariIndeks_(t, id); if (i < 0) return false; tandai_(t, i); muat_(t).rows[i] = { __kosong: true }; return true; },
  /** Kosongkan semua baris data satu tab (judul kolom tetap). Ikut mekanisme tulis & pembatalan yang sama. */
  kosongkan: function (t) { var d = muat_(t); d.rows.forEach(function (r, i) { if (!r.__kosong) { tandai_(t, i); d.rows[i] = { __kosong: true }; } }); },
  /** Ganti semua baris anak milik satu induk (dipakai tab salinan baca pesanan). */
  gantiAnak: function (t, kolomInduk, idInduk, baru) {
    var d = muat_(t), slot = [];
    d.rows.forEach(function (r, i) { if (!r.__kosong && r[kolomInduk] === idInduk) slot.push(i); });
    slot.forEach(function (i) { tandai_(t, i); d.rows[i] = { __kosong: true }; });
    baru.forEach(function (o) { DB.sisip(t, o); });
  }
};

function nilaiBaris_(d, tipe, r) { return d.head.map(function (h) { if (!h || !r || r.__kosong) return ''; return tulisSel_(tipe[h] || 's', r[h]); }); }

function flush_() {
  var diubah = Object.keys(_PEND);
  if (!diubah.length) return;
  // siapkan semua baris dulu: kesalahan konversi (mis. data terlalu besar) terjadi SEBELUM ada yang ditulis
  var rencana = URUTAN_TULIS.filter(function (t) { return _PEND[t]; }).map(function (t) {
    var d = _DB[t], tipe = {}; kolom_(t).forEach(function (k) { tipe[k.n] = k.t; });
    var idx = Object.keys(_PEND[t]).map(Number).sort(function (a, b) { return a - b; }), blok = [], i = 0;
    while (i < idx.length) {
      var a = idx[i], b = a; while (i + 1 < idx.length && idx[i + 1] === b + 1) { i++; b = idx[i]; }
      var nilai = [], asli = [];
      for (var x = a; x <= b; x++) { nilai.push(nilaiBaris_(d, tipe, d.rows[x])); asli.push(nilaiBaris_(d, tipe, _ASLI[t][x])); }
      blok.push({ baris: a + 2, nilai: nilai, asli: asli }); i++;
    }
    return { t: t, blok: blok, lebar: d.head.length };
  });
  var tertulis = [];
  try {
    rencana.forEach(function (p) {
      var sh = sheet_(p.t);
      p.blok.forEach(function (b) {
        var perlu = b.baris + b.nilai.length - 1, maks = sh.getMaxRows();
        if (perlu > maks) { sh.insertRowsAfter(maks, perlu - maks + 200); formatTab_(sh, p.t); }
        sh.getRange(b.baris, 1, b.nilai.length, p.lebar).setValues(b.nilai);
        tertulis.push({ sh: sh, b: b, lebar: p.lebar });
      });
    });
    SpreadsheetApp.flush();
  } catch (e) {
    // kembalikan blok yang sudah sempat tertulis agar data tidak setengah tersimpan
    tertulis.reverse().forEach(function (w) { try { w.sh.getRange(w.b.baris, 1, w.b.asli.length, w.lebar).setValues(w.b.asli); } catch (x) { console.error('Gagal membatalkan tulisan: ' + x.message); } });
    throw e;
  }
  naikkanVersi_(diubah.map(function (t) { return 'tab_' + t; }).concat(['data']));
  diubah.forEach(function (t) { CacheX.put('t_' + t + '_' + versi_('tab_' + t), _DB[t], 3600); });
  _PEND = {}; _ASLI = {};
}

/** Aksi tulis: lock pendek, baca versi terbaru, tulis sekali. */
function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang…');
  try { _DB = {}; _PEND = {}; _ASLI = {}; _VERS = null; _PROP = null; var r = fn(); flush_(); return r; }
  catch (e) {
    if (Object.keys(_PEND).length) { naikkanVersi_(Object.keys(_PEND).map(function (t) { return 'tab_' + t; }).concat(['data'])); _DB = {}; _PEND = {}; _ASLI = {}; }
    throw e;
  }
  finally { l.releaseLock(); }
}

/* ---------- pengaturan, nomor, log ---------- */
function pengaturan_() {
  var o = {}; Object.keys(PENGATURAN_BAWAAN).forEach(function (k) { o[k] = PENGATURAN_BAWAAN[k]; });
  DB.semua('Pengaturan').forEach(function (r) { o[r.kunci] = r.nilai; });
  return o;
}
function simpanPengaturan_(k, v) { if (DB.ambil('Pengaturan', k)) DB.ubah('Pengaturan', k, { nilai: String(v) }); else DB.sisip('Pengaturan', { kunci: k, nilai: String(v) }); }
/** Nomor urut per tahun. WAJIB dipanggil di dalam kunci_(). */
function nomorBaru_(jenis) {
  var s = pengaturan_(), tahun = hariIni_().slice(0, 4), awalan = s['awalan_' + jenis] || jenis.toUpperCase().slice(0, 3);
  var kunci = 'nomor_' + jenis + '_' + tahun, r = DB.ambil('Sistem', kunci), n = (r ? Number(r.nilai) || 0 : 0) + 1;
  if (r) DB.ubah('Sistem', kunci, { nilai: String(n) }); else DB.sisip('Sistem', { kunci: kunci, nilai: String(n) });
  return awalan + '-' + tahun + '-' + ('000' + n).slice(Math.min(-4, -String(n).length));
}
function log_(aksi, detail) { DB.sisip('LogAksi', { id: NuaLogika.idBaru('log'), waktu: sekarang_(), siapa: 'admin', aksi: aksi, detail: String(detail || '').slice(0, 500) }); }

/* ===== Api.gs ===== */
/**
 * Pintu masuk REST API (pola gas-pro-api + gas-scale-turbo2).
 * POST text/plain {action, token, payload} → {ok, data, error:{code,message,fields,info}, ms, v}
 *
 * Setiap aksi non-publik WAJIB lolos pemeriksaan token di server (lihat jalankan_).
 */
function registri_() {
  return {
    'publik.data': { publik: true, cache: true, fn: publikData_ },
    'publik.verifikasi': { publik: true, fn: publikVerifikasi_ },
    'auth.login': { publik: true, tulis: true, fn: function (p) { return masuk_(p.sandi); } },
    'auth.cek': { fn: function () { return { ok: true }; } },
    'auth.keluar': { tulis: true, fn: function () { return kunci_(function () { cabutSesi_(); log_('keluar', ''); return {}; }); } },
    'auth.gantiSandi': { tulis: true, fn: function (p) { return kunci_(function () { gantiSandi_(p.lama, p.baru); log_('ganti sandi', ''); return { token: tokenSesudahCabut_() }; }); } },

    'dasbor.data': { cache: true, fn: dasborData_ },
    'laporan.data': { cache: true, fn: laporanData_ },
    'log.daftar': { fn: logDaftar_ },

    'pesanan.daftar': { cache: true, fn: pesananDaftar_ },
    'pesanan.ambil': { fn: function (p) { return paketPesanan_(ambilPesanan_(p.id)); } },
    'pesanan.versi': { fn: pesananVersi_ },
    'pesanan.simpan': { tulis: true, fn: pesananSimpan_ },
    'pesanan.duplikat': { tulis: true, fn: pesananDuplikat_ },
    'pesanan.status': { tulis: true, fn: pesananStatus_ },
    'pesanan.setujui': { tulis: true, fn: pesananSetujui_ },
    'pesanan.buangDraf': { tulis: true, fn: pesananBuangDraf_ },
    'pesanan.batalkan': { tulis: true, fn: pesananBatalkan_ },
    'pesanan.hapus': { tulis: true, fn: pesananHapus_ },
    'pesanan.jadikanTemplate': { tulis: true, fn: pesananJadiTemplate_ },
    'pesanan.ringkasReset': { fn: resetRingkas_ },
    'pesanan.resetSemua': { tulis: true, fn: resetPesanan_ },

    'bayar.catat': { tulis: true, fn: bayarCatat_ },

    'dokumen.buat': { tulis: true, fn: dokumenBuat_ },
    'dokumen.daftar': { cache: true, fn: dokumenDaftar_ },
    'dokumen.unduh': { fn: dokumenUnduh_ },

    'master.daftar': { cache: true, fn: masterDaftar_ },
    'master.simpan': { tulis: true, fn: masterSimpan_ },
    'master.hapus': { tulis: true, fn: masterHapus_ },
    'master.urut': { tulis: true, fn: masterUrut_ },
    'pengaturan.simpan': { tulis: true, fn: pengaturanSimpan_ },
    'media.unggah': { tulis: true, fn: mediaUnggah_ }
  };
}
function aksi_(nama) { var r = registri_(); return Object.prototype.hasOwnProperty.call(r, nama) ? r[nama] : null; }
function tokenSesudahCabut_() { var now = Number(prop_('REV_ADMIN', '0')); var isi = b64_(byte_(JSON.stringify({ r: 'admin', i: Math.max(Date.now(), now), x: Date.now() + SESI_JAM * 3600000 }))); return isi + '.' + hmacB64_(isi, secret_()); }

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  resetMemo_();
  var p = (e && e.parameter) || {};
  if (p.w) { try { hangatkanCache_(); } catch (x) { } }
  return json_({ ok: true, data: { aplikasi: 'NUA Tour & Travel', versi: APP_VERSION } });
}

function doPost(e) {
  resetMemo_();
  var t0 = Date.now(), req, res;
  try { req = JSON.parse(e.postData.contents); if (!req || typeof req !== 'object') throw new Error(); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDASI', message: 'Format permintaan tidak valid.' } }); }
  if (req.action === 'batch') {
    var calls = (req.payload && req.payload.calls) || [];
    res = { ok: true, data: calls.slice(0, 10).map(function (c) {
      var a = aksi_(c.action);
      if (!a || a.tulis) return { ok: false, error: { code: 'VALIDASI', message: 'Batch hanya untuk aksi baca.' } };
      return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
    }) };
  } else {
    var sesudah = req.payload && req.payload._sesudah;
    if (sesudah) delete req.payload._sesudah;
    res = jalankan_(req);
    if (res.ok && Array.isArray(sesudah)) {
      var token = (res.data && res.data.token) || res.tokenBaru || req.token;
      res.sesudah = sesudah.slice(0, 5).map(function (c) {
        var a = aksi_(c[0]);
        if (!a || a.tulis) return { ok: false, error: { code: 'VALIDASI', message: '_sesudah hanya untuk aksi baca.' } };
        return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
      });
    }
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}

function jalankan_(req) {
  try {
    var a = aksi_(req.action);
    if (!a) return { ok: false, error: { code: 'VALIDASI', message: 'Aksi tidak dikenal.' } };
    var p = (req.payload && typeof req.payload === 'object') ? req.payload : {}, sesi = null, tokenBaru = null;
    if (!a.publik) {
      sesi = bacaToken_(req.token);
      if (!sesi) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi berakhir. Silakan login kembali.' } };
      if (Date.now() - sesi.i > SESI_JAM * 1800000 && req.action !== 'auth.keluar') tokenBaru = buatToken_();
    }
    var kunciCache = null;
    if (a.cache && !p._segar) {
      kunciCache = 'r_' + versi_('data') + '_' + (a.publik ? 'p' : 'a') + '_' + req.action + '_' + sha_(JSON.stringify(p)).slice(0, 22);
      var hit = CacheX.get(kunciCache);
      if (hit) { var h = { ok: true, data: hit.d, cached: true }; if (tokenBaru) h.tokenBaru = tokenBaru; return h; }
    }
    var data = a.fn(p, sesi);
    if (kunciCache) CacheX.put(kunciCache, { d: data }, 300);
    var res = { ok: true, data: data === undefined ? {} : data };
    if (tokenBaru) res.tokenBaru = tokenBaru;
    return res;
  } catch (err) {
    if (!err.code) { console.error(req.action + ': ' + (err.stack || err.message)); return { ok: false, error: { code: 'SERVER', message: 'Terjadi kesalahan di server: ' + String(err.message || err).slice(0, 300) } }; }
    return { ok: false, error: { code: err.code, message: err.message, fields: err.fields || null, info: err.info || null } };
  }
}

/* ---------- hangatkan (pemicu waktu) ---------- */
function hangatkanCache_() {
  var c = CacheService.getScriptCache(); if (c.get('hangat')) return; c.put('hangat', '1', 60);
  ['Pengaturan', 'PaketTour', 'Armada', 'KotaRental', 'Bandara', 'Dokumentasi', 'TarifRental', 'Pesanan', 'Pembayaran'].forEach(muat_);
  jalankan_({ action: 'publik.data', payload: {} });
}
function hangatkan() { resetMemo_(); hangatkanCache_(); }

/* ===== Publik.gs ===== */
/** Data untuk pengunjung tanpa login. HANYA kolom yang disalin eksplisit di sini yang keluar. */
function urlMedia_(id) {
  id = String(id || '');
  if (!id) return '';
  if (/^assets\/[\w\-./]+$/.test(id) && id.indexOf('..') < 0) return id;
  if (/^https:\/\/[^\s"'<>]+$/.test(id)) return id;
  if (/^[A-Za-z0-9_-]{8,}$/.test(id)) return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1600';
  return '';
}
/** Tautan video → {tipe:'youtube'|'drive'|'berkas', embed, poster} */
function videoInfo_(url) {
  url = String(url || '').trim();
  var m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(url);
  if (m) return { tipe: 'youtube', embed: 'https://www.youtube-nocookie.com/embed/' + m[1], poster: 'https://i.ytimg.com/vi/' + m[1] + '/hqdefault.jpg' };
  m = /drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]{8,})/.exec(url);
  if (m) return { tipe: 'drive', embed: 'https://drive.google.com/file/d/' + m[1] + '/preview', poster: 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w800' };
  if (/^https:\/\/[^\s"'<>]+\.(mp4|webm)(\?[^\s"'<>]*)?$/i.test(url)) return { tipe: 'berkas', embed: url, poster: '' };
  return null;
}
function tampil_(t) { return DB.cari(t, function (r) { return r.status_tampil; }).sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); }); }

function publikData_() {
  var s = pengaturan_(), u = {};
  PUBLIK_PENGATURAN.forEach(function (k) { u[k] = s[k]; });
  u.logo = urlMedia_(s.logo_id); u.banner = urlMedia_(s.banner_id); delete u.logo_id; delete u.banner_id;
  var armada = tampil_('Armada'), kota = tampil_('KotaRental');
  var idArmada = {}, idKota = {}; armada.forEach(function (a) { idArmada[a.id] = 1; }); kota.forEach(function (k) { idKota[k.id] = 1; });
  return {
    usaha: u,
    paket: tampil_('PaketTour').map(function (r) { return { id: r.id, nama: r.nama, jenis: r.jenis, deskripsi: r.deskripsi, contoh_rute: r.contoh_rute, detail: r.detail, gambar: urlMedia_(r.media_id), fokus: r.fokus }; }),
    armada: armada.map(function (r) { return { id: r.id, nama: r.nama, kapasitas: r.kapasitas, gambar: urlMedia_(r.foto_id), fokus: r.fokus }; }),
    kota: kota.map(function (r) { return { id: r.id, kota: r.kota }; }),
    tarif: DB.cari('TarifRental', function (r) { return r.status_tampil && idArmada[r.id_armada] && idKota[r.id_kota] && r.tarif_per_hari > 0; })
      .map(function (r) { return { id_armada: r.id_armada, id_kota: r.id_kota, opsi: r.opsi, tarif_per_hari: r.tarif_per_hari }; }),
    bandara: tampil_('Bandara').map(function (r) { return { id: r.id, nama_layanan: r.nama_layanan, deskripsi: r.deskripsi, tarif: r.tarif }; }),
    galeri: tampil_('Dokumentasi').map(function (r) {
      if (r.tipe === 'video') { var v = videoInfo_(r.url); return v ? { id: r.id, tipe: 'video', keterangan: r.keterangan, video: v.tipe, embed: v.embed, gambar: r.file_id ? urlMedia_(r.file_id) : v.poster } : null; }
      var g = urlMedia_(r.file_id || r.url); return g ? { id: r.id, tipe: 'foto', keterangan: r.keterangan, gambar: g } : null;
    }).filter(Boolean)
  };
}

function kodeVerifikasi_(idBayar, nomor) { return hmacB64_('nota|' + idBayar + '|' + nomor, secret_()).slice(0, 22); }
function samarNama_(n) { return String(n || '').split(/\s+/).map(function (w) { return w.length <= 2 ? w : w.slice(0, 2) + '***'; }).join(' ').slice(0, 60); }

function publikVerifikasi_(p) {
  var n = String(p.n || '').slice(0, 40), k = String(p.k || '').slice(0, 40);
  var b = n ? DB.cari('Pembayaran', function (r) { return r.nomor_nota === n; })[0] : null;
  if (!b || !samaAman_(kodeVerifikasi_(b.id, b.nomor_nota), k)) return { valid: false };
  var s = b.snapshot_nota || {};
  return {
    valid: true, nomor: b.nomor_nota, jenis: b.jenis === 'pengembalian' ? 'Bukti pengembalian dana' : 'Nota pembayaran',
    tanggal: b.tanggal, nominal: b.nominal, pelanggan: samarNama_(s.nama_pelanggan), nomor_pesanan: s.nomor_pesanan || '', usaha: pengaturan_().nama_usaha
  };
}

/* ===== Pesanan.gs ===== */
/** Pesanan, versi, status, pembatalan. Perhitungan selalu memakai NuaLogika di server. */
function ambilPesanan_(id) {
  var r = id ? DB.ambil('Pesanan', String(id)) : null;
  if (!r || r.dihapus) throw galat_('TIDAK_ADA', 'Pesanan tidak ditemukan.');
  return r;
}
function versiPesanan_(id) { return DB.cari('VersiPesanan', function (v) { return v.id_pesanan === id; }).sort(function (a, b) { return a.nomor_versi - b.nomor_versi; }); }
function versiKe_(id, n) { var v = DB.ambil('VersiPesanan', id + '_v' + n); if (!v) throw galat_('TIDAK_ADA', 'Versi pesanan tidak ditemukan.'); return v; }
function pembayaranPesanan_(id) {
  return DB.cari('Pembayaran', function (b) { return b.id_pesanan === id; }).map(function (b, i) { b._i = i; return b; })
    .sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? -1 : a.dibuat_pada > b.dibuat_pada ? 1 : a.nomor_nota < b.nomor_nota ? -1 : 1; });
}
function dokumenPesanan_(id) { return DB.cari('RiwayatDokumen', function (d) { return d.id_pesanan === id; }); }
function batalPesanan_(id) { return DB.ambil('PembatalanPesanan', 'batal_' + id); }

function konteksBayar_(r, daftar) {
  var total = null;
  if (r.versi_disetujui) total = versiKe_(r.id, r.versi_disetujui).total_disepakati;
  var batal = batalPesanan_(r.id);
  return { ringkas: NuaLogika.ringkasBayar(daftar || pembayaranPesanan_(r.id), total, batal), batal: batal, total: total };
}

function dokRingkas_(d) { return { id: d.id, tipe: d.tipe, versi: d.versi, nomor_dokumen: d.nomor_dokumen, nama_file: d.nama_file, status: d.status, dibuat_pada: d.dibuat_pada, id_pembayaran: d.id_pembayaran, ada_file: !!d.id_file }; }

function paketPesanan_(r) {
  var daftarBayar = pembayaranPesanan_(r.id), k = konteksBayar_(r, daftarBayar);
  var versi = versiPesanan_(r.id).map(function (v) {
    return { nomor: v.nomor_versi, status: v.status, total_usulan: v.total_usulan, harga_sepakat_per_orang: v.harga_sepakat_per_orang, total_disepakati: v.total_disepakati, total_hpp: v.total_hpp, dibuat_pada: v.dibuat_pada, disetujui_pada: v.disetujui_pada, beku: !!v.beku };
  });
  var tagihan = k.ringkas; tagihan.versi = r.versi_disetujui || null;
  return {
    pesanan: {
      id: r.id, nomor_pesanan: r.nomor_pesanan, jenis_layanan: r.jenis_layanan, nama_pelanggan: r.nama_pelanggan, no_wa: r.no_wa,
      status_pesanan: r.status_pesanan, status_pembayaran: tagihan.status, versi_aktif: r.versi_aktif, versi_disetujui: r.versi_disetujui || null,
      rev: r.rev, nomor_penawaran: r.nomor_penawaran, dibuat_pada: r.dibuat_pada, diubah_pada: r.diubah_pada
    },
    isi: r.isi, kalkulasi: NuaLogika.hitung(r.isi), versi: versi, tagihan: tagihan,
    pembayaran: daftarBayar.map(function (b) { return { id: b.id, tanggal: b.tanggal, jenis: b.jenis, nominal: b.nominal, metode: b.metode, catatan: b.catatan, nomor_nota: b.nomor_nota, id_dokumen_nota: b.id_dokumen_nota, dibuat_pada: b.dibuat_pada, kunci: b.kunci_idem }; }),
    dokumen: dokumenPesanan_(r.id).filter(function (d) { return d.status !== 'gagal'; }).map(dokRingkas_).sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : -1; }),
    batal: k.batal ? { tanggal: k.batal.tanggal, total_diterima: k.batal.total_diterima, total_dikembalikan: k.batal.total_dikembalikan, total_dipotong: k.batal.total_dipotong, alasan_potongan: k.batal.alasan_potongan } : null,
    pilihan_status: NuaLogika.pilihanStatus(r.status_pesanan).filter(function (s) { return s !== 'Berjalan' || r.versi_disetujui; }),
    bisa_batal: NuaLogika.bisaBatal(r.status_pesanan), bisa_hapus: daftarBayar.length === 0
  };
}

function pesananVersi_(p) {
  var r = ambilPesanan_(p.id), v = versiKe_(r.id, Number(p.nomor));
  return { nomor: v.nomor_versi, status: v.status, isi: v.snapshot, kalkulasi: NuaLogika.hitung(v.snapshot), total_disepakati: v.total_disepakati, harga_sepakat_per_orang: v.harga_sepakat_per_orang };
}

function kolomIsi_(isi, k) {
  return {
    jenis_layanan: isi.jenis_layanan, nama_pelanggan: isi.nama_pelanggan, no_wa: isi.no_wa, jumlah_peserta: isi.jumlah_peserta, tanggal_berangkat: isi.tanggal_berangkat,
    hari: isi.hari, malam: isi.malam, jalur: isi.jalur, rute: isi.rute, harga_sepakat_per_orang: k.harga_sepakat, total_disepakati: k.total_disepakati,
    catatan_diskon: isi.catatan_diskon, total_usulan: k.total_usulan, total_hpp: k.total_hpp, isi: isi
  };
}
function kolomVersi_(isi, k) { return { snapshot: isi, total_usulan: k.total_usulan, harga_sepakat_per_orang: k.harga_sepakat, total_disepakati: k.total_disepakati, total_hpp: k.total_hpp }; }

/** Salinan baca ke tab anak (sesuai arsitektur PRD). Sumber kebenaran tetap Pesanan.isi. */
function tulisCermin_(id, isi, k) {
  DB.gantiAnak('HotelPesanan', 'id_pesanan', id, k.hotel.map(function (h, i) {
    return { id: id + '_h' + (i + 1), id_pesanan: id, urutan: i + 1, kota: h.kota, nama_hotel: h.nama_hotel, tanggal_masuk: h.tanggal_masuk, malam: h.malam, jumlah_kamar: h.kamar, kamar_manual: h.kamar_manual, isi_per_kamar: h.isi_per_kamar, harga_modal_per_kamar_malam: h.modal, harga_jual_per_kamar_malam: h.jual };
  }));
  DB.gantiAnak('KomponenPesanan', 'id_pesanan', id, k.komponen.map(function (c, i) {
    return { id: id + '_k' + (i + 1), id_pesanan: id, kategori: c.kategori, nama_komponen: c.nama, dasar_hitung: c.dasar, jumlah: c.jumlah, jumlah_manual: c.manual, kapasitas_unit: c.kapasitas, harga_modal_satuan: c.modal, harga_jual_satuan: c.jual, pengali: c.pengali };
  }));
  DB.gantiAnak('JadwalPesanan', 'id_pesanan', id, (isi.jadwal || []).map(function (j, i) {
    return { id: id + '_j' + (i + 1), id_pesanan: id, hari_ke: j.hari_ke, tanggal: j.tanggal || (isi.tanggal_berangkat ? NuaLogika.tambahHari(isi.tanggal_berangkat, j.hari_ke - 1) : ''), jam: j.jam, zona_waktu: j.zona, kota: j.kota, kegiatan: j.kegiatan };
  }));
  var d = isi.detail;
  DB.gantiAnak('DetailLayanan', 'id_pesanan', id, d ? [{ id: id + '_d1', id_pesanan: id, jenis: isi.jenis_layanan, id_armada: d.id_armada || '', kota: d.kota || '', opsi_sopir: d.opsi_sopir || '', tanggal_mulai: d.tanggal_mulai || '', durasi_hari: d.durasi_hari || null, bandara: d.nama_layanan || '', titik_tujuan: d.titik_tujuan || '', tanggal: d.tanggal || '', jam: d.jam || '', zona_waktu: d.zona || '', unit: d.unit, harga_modal: d.modal, harga_jual: d.jual }] : []);
}

function normalAtauGalat_(isiMentah) {
  var n = NuaLogika.normalisasiIsi(isiMentah);
  if (!n.sah) throw galat_('VALIDASI', 'Periksa isian yang ditandai: ' + n.galat[Object.keys(n.galat)[0]], n.galat);
  return n.isi;
}

/** Harus dipanggil di dalam kunci_(). */
function buatPesanan_(isi, kunciIdem) {
  if (kunciIdem) { var ada = DB.cari('Pesanan', function (r) { return r.kunci_idem === kunciIdem; })[0]; if (ada) return paketPesanan_(ada); }
  var k = NuaLogika.hitung(isi), id = NuaLogika.idBaru('psn'), kini = sekarang_();
  var baris = kolomIsi_(isi, k);
  baris.id = id; baris.nomor_pesanan = nomorBaru_('pesanan'); baris.status_pesanan = 'Draf'; baris.status_pembayaran = 'Belum Bayar';
  baris.versi_aktif = 1; baris.dibuat_pada = kini; baris.diubah_pada = kini; baris.rev = 1; baris.kunci_idem = kunciIdem || ''; baris.dibayar_bersih = 0; baris.dihapus = false;
  DB.sisip('Pesanan', baris);
  var v = kolomVersi_(isi, k); v.id = id + '_v1'; v.id_pesanan = id; v.nomor_versi = 1; v.status = 'draf'; v.dibuat_pada = kini; v.beku = false;
  DB.sisip('VersiPesanan', v);
  tulisCermin_(id, isi, k);
  log_('buat pesanan', baris.nomor_pesanan + ' · ' + isi.nama_pelanggan);
  return paketPesanan_(DB.ambil('Pesanan', id));
}

function cekRev_(r, rev) { if (Number(rev) !== Number(r.rev)) throw galat_('KONFLIK', 'Pesanan ini sudah diubah (mungkin dari perangkat lain). Muat ulang data lalu coba lagi.'); }
function tolakBatal_(r) { if (r.status_pesanan === 'Dibatalkan') throw galat_('VALIDASI', 'Pesanan sudah dibatalkan dan tidak bisa diubah.'); }
function gantikanDok_(idPesanan, saring) {
  dokumenPesanan_(idPesanan).forEach(function (d) { if ((d.tipe === 'internal' || d.tipe === 'penawaran') && d.status === 'aktif' && saring(d)) DB.ubah('RiwayatDokumen', d.id, { status: 'digantikan' }); });
}

function pesananSimpan_(p) {
  var isi = normalAtauGalat_(p.isi), k = NuaLogika.hitung(isi);
  var penting = k.peringatan.filter(function (w) { return w.tingkat !== 'info'; });
  if (penting.length && !p.abaikanPeringatan) throw galat_('KONFIRMASI', 'Ada peringatan yang perlu dikonfirmasi sebelum menyimpan.', null, { peringatan: penting });
  return kunci_(function () {
    if (!p.id) return buatPesanan_(isi, String(p.kunci || '').slice(0, 60));
    var r = ambilPesanan_(p.id); cekRev_(r, p.rev); tolakBatal_(r);
    if (isi.jenis_layanan !== r.jenis_layanan) throw galat_('VALIDASI', 'Jenis layanan tidak bisa diubah. Buat pesanan baru.');
    var v = versiKe_(r.id, r.versi_aktif), berubah = NuaLogika.sidikIsi(isi) !== NuaLogika.sidikIsi(v.snapshot);
    var putus = NuaLogika.putuskanVersi(v.status, v.beku, berubah), aktif = r.versi_aktif;
    // 'sama' = seluruh isi yang tampil di dokumen identik, jadi aman menyelaraskan salinan versi (mis. konfirmasi ulang harga sepakat, catatan internal)
    if (putus !== 'baru') DB.ubah('VersiPesanan', v.id, kolomVersi_(isi, k));
    if (putus === 'baru') {
      aktif = versiPesanan_(r.id).reduce(function (m, x) { return Math.max(m, x.nomor_versi); }, 0) + 1;
      if (v.status === 'diajukan' || v.status === 'draf') DB.ubah('VersiPesanan', v.id, { status: 'digantikan' });
      var baru = kolomVersi_(isi, k); baru.id = r.id + '_v' + aktif; baru.id_pesanan = r.id; baru.nomor_versi = aktif; baru.status = 'draf'; baru.dibuat_pada = sekarang_(); baru.beku = false;
      DB.sisip('VersiPesanan', baru);
      gantikanDok_(r.id, function (d) { return d.versi !== r.versi_disetujui; });   // dokumen dasar tagihan tetap berlaku
    }
    var patch = kolomIsi_(isi, k); patch.versi_aktif = aktif; patch.rev = r.rev + 1; patch.diubah_pada = sekarang_();
    DB.ubah('Pesanan', r.id, patch);
    tulisCermin_(r.id, isi, k);
    log_('simpan pesanan', r.nomor_pesanan + (putus === 'baru' ? ' → versi V' + aktif : ''));
    var hasil = paketPesanan_(DB.ambil('Pesanan', r.id)); hasil.versi_baru = putus === 'baru' ? aktif : null;
    return hasil;
  });
}

function pesananDuplikat_(p) {
  return kunci_(function () {
    var r = ambilPesanan_(p.id), isi = NuaLogika.salin(r.isi);
    isi.harga_sepakat = null; isi.sepakat_peserta_acuan = 0; isi.tanggal_berangkat = '';
    (isi.hotel || []).forEach(function (h) { delete h.id; if (h.kamar_manual) h.peserta_acuan = isi.jumlah_peserta; });
    (isi.komponen || []).forEach(function (c) { delete c.id; if (c.jumlah_manual) { c.peserta_acuan = isi.jumlah_peserta; c.hari_acuan = isi.hari; } });
    (isi.jadwal || []).forEach(function (j) { delete j.id; j.tanggal = ''; });
    if (isi.detail) { if ('tanggal_mulai' in isi.detail) isi.detail.tanggal_mulai = ''; if ('tanggal' in isi.detail) isi.detail.tanggal = ''; }
    return buatPesanan_(normalAtauGalat_(isi), String(p.kunci || '').slice(0, 60));
  });
}

function pesananStatus_(p) {
  return kunci_(function () {
    var r = ambilPesanan_(p.id); cekRev_(r, p.rev);
    if (NuaLogika.pilihanStatus(r.status_pesanan).indexOf(p.status) < 0) throw galat_('VALIDASI', 'Status tidak bisa diubah dari "' + r.status_pesanan + '" ke "' + p.status + '".');
    if (p.status === 'Berjalan' && !r.versi_disetujui) throw galat_('VALIDASI', 'Belum ada versi yang disetujui.');
    DB.ubah('Pesanan', r.id, { status_pesanan: p.status, rev: r.rev + 1, diubah_pada: sekarang_() });
    log_('ubah status', r.nomor_pesanan + ' → ' + p.status);
    return paketPesanan_(DB.ambil('Pesanan', r.id));
  });
}

function pesananSetujui_(p) {
  return kunci_(function () {
    var r = ambilPesanan_(p.id); tolakBatal_(r);
    var v = versiKe_(r.id, r.versi_aktif);
    if (v.status === 'disetujui' && r.versi_disetujui === v.nomor_versi) return paketPesanan_(r);   // klik ganda
    cekRev_(r, p.rev);
    var alasan = NuaLogika.syaratFinal(v.snapshot);
    if (alasan.length) throw galat_('VALIDASI', 'Belum bisa disetujui: ' + alasan.join(' '), null, { alasan: alasan });
    if (r.versi_disetujui) {
      DB.ubah('VersiPesanan', r.id + '_v' + r.versi_disetujui, { status: 'digantikan' });
      gantikanDok_(r.id, function (d) { return d.versi === r.versi_disetujui; });
    }
    DB.ubah('VersiPesanan', v.id, { status: 'disetujui', disetujui_pada: sekarang_(), beku: true });
    var status = (r.status_pesanan === 'Draf' || r.status_pesanan === 'Penawaran Terkirim') ? 'Disetujui' : r.status_pesanan;
    DB.ubah('Pesanan', r.id, { versi_disetujui: v.nomor_versi, total_tagihan: v.total_disepakati, hpp_disetujui: v.total_hpp, status_pesanan: status, rev: r.rev + 1, diubah_pada: sekarang_() });
    segarkanStatusBayar_(r.id);
    log_('setujui versi', r.nomor_pesanan + ' V' + v.nomor_versi + ' ' + NuaLogika.rupiah(v.total_disepakati));
    return paketPesanan_(DB.ambil('Pesanan', r.id));
  });
}

function pesananBuangDraf_(p) {
  return kunci_(function () {
    var r = ambilPesanan_(p.id); cekRev_(r, p.rev); tolakBatal_(r);
    var semua = versiPesanan_(r.id), v = versiKe_(r.id, r.versi_aktif);
    var sasaran = r.versi_disetujui && r.versi_disetujui !== r.versi_aktif ? versiKe_(r.id, r.versi_disetujui)
      : semua.filter(function (x) { return x.nomor_versi < r.versi_aktif; }).pop();
    // revisi yang sudah dibuatkan penawaran (diajukan) tetap boleh dibuang selama ada versi disetujui lain sebagai tempat kembali
    var bolehBuang = v.status === 'draf' || (v.status === 'diajukan' && r.versi_disetujui && r.versi_disetujui !== r.versi_aktif);
    if (!bolehBuang || !sasaran) throw galat_('VALIDASI', 'Tidak ada draf revisi yang bisa dibuang.');
    DB.ubah('VersiPesanan', v.id, { status: 'digantikan' });
    if (sasaran.status === 'digantikan') {
      var adaPenawaran = dokumenPesanan_(r.id).some(function (d) { return d.tipe === 'penawaran' && d.versi === sasaran.nomor_versi && d.id_file; });
      DB.ubah('VersiPesanan', sasaran.id, { status: adaPenawaran ? 'diajukan' : 'draf' });
    }
    gantikanDok_(r.id, function (d) { return d.versi === v.nomor_versi; });
    // hidupkan kembali hanya dokumen TERBARU tiap jenis milik versi tujuan (agar tidak ada dua dokumen sejenis yang sama-sama aktif)
    var terbaru = {}, adaAktif = {};
    dokumenPesanan_(r.id).forEach(function (d) {
      if ((d.tipe !== 'internal' && d.tipe !== 'penawaran') || d.versi !== sasaran.nomor_versi || !d.id_file) return;
      if (d.status === 'aktif') adaAktif[d.tipe] = true;
      else if (d.status === 'digantikan' && (!terbaru[d.tipe] || d.dibuat_pada >= terbaru[d.tipe].dibuat_pada)) terbaru[d.tipe] = d;
    });
    Object.keys(terbaru).forEach(function (t) { if (!adaAktif[t]) DB.ubah('RiwayatDokumen', terbaru[t].id, { status: 'aktif' }); });
    var isi = NuaLogika.salin(sasaran.snapshot); isi.catatan_internal = r.isi.catatan_internal; isi.no_wa = r.isi.no_wa;
    var k = NuaLogika.hitung(isi), patch = kolomIsi_(isi, k); patch.versi_aktif = sasaran.nomor_versi; patch.rev = r.rev + 1; patch.diubah_pada = sekarang_();
    DB.ubah('Pesanan', r.id, patch); tulisCermin_(r.id, isi, k);
    log_('buang draf', r.nomor_pesanan + ' V' + v.nomor_versi + ' → V' + sasaran.nomor_versi);
    return paketPesanan_(DB.ambil('Pesanan', r.id));
  });
}

function pesananBatalkan_(p) {
  return kunci_(function () {
    var r = ambilPesanan_(p.id);
    if (r.status_pesanan === 'Dibatalkan') return paketPesanan_(r);    // klik ganda
    cekRev_(r, p.rev);
    if (!NuaLogika.bisaBatal(r.status_pesanan)) throw galat_('VALIDASI', 'Pesanan berstatus ' + r.status_pesanan + ' tidak bisa dibatalkan.');
    var k = konteksBayar_(r), c = NuaLogika.cekBatal(p, k.ringkas), f = c.galat;
    if (!NuaLogika.tanggalSah(p.tanggal)) f.tanggal = 'Tanggal pembatalan wajib diisi.';
    var refund = !!p.catatRefund && c.sisa_dikembalikan > 0;
    if (refund && NuaLogika.METODE.indexOf(p.metode) < 0) f.metode = 'Pilih metode pengembalian.';
    if (Object.keys(f).length) throw galat_('VALIDASI', f[Object.keys(f)[0]], f);
    DB.sisip('PembatalanPesanan', { id: 'batal_' + r.id, id_pesanan: r.id, tanggal: p.tanggal, total_diterima: c.total_diterima, total_dikembalikan: c.total_dikembalikan, total_dipotong: c.total_dipotong, alasan_potongan: c.alasan });
    DB.ubah('Pesanan', r.id, { status_pesanan: 'Dibatalkan', rev: r.rev + 1, diubah_pada: sekarang_() });
    if (refund) tambahPembayaran_(DB.ambil('Pesanan', r.id), { jenis: 'pengembalian', nominal: c.sisa_dikembalikan, tanggal: p.tanggal, metode: p.metode, catatan: 'Pengembalian atas pembatalan' }, String(p.kunci || ''));
    segarkanStatusBayar_(r.id);
    log_('batalkan pesanan', r.nomor_pesanan + ' dipotong ' + NuaLogika.rupiah(c.total_dipotong));
    return paketPesanan_(DB.ambil('Pesanan', r.id));
  });
}

function pesananHapus_(p) {
  return kunci_(function () {
    var r = ambilPesanan_(p.id); cekRev_(r, p.rev);
    if (pembayaranPesanan_(r.id).length) throw galat_('VALIDASI', 'Pesanan yang sudah punya pembayaran tidak bisa dihapus. Gunakan "Batalkan" agar datanya tetap tersimpan.');
    DB.ubah('Pesanan', r.id, { dihapus: true, rev: r.rev + 1, diubah_pada: sekarang_() });
    log_('hapus pesanan', r.nomor_pesanan);
    return {};
  });
}

function pesananJadiTemplate_(p) {
  var nama = NuaLogika.teks(p.nama, 120);
  if (!nama) throw galat_('VALIDASI', 'Nama template wajib diisi.', { nama: 'Wajib diisi.' });
  return kunci_(function () {
    var r = ambilPesanan_(p.id);
    if (r.jenis_layanan !== 'tour') throw galat_('VALIDASI', 'Template paket hanya untuk layanan tour.');
    var i = r.isi;
    DB.sisip('TemplatePaket', {
      id: NuaLogika.idBaru('tpl'), nama_paket_standar: nama, jumlah_peserta_dasar: i.jumlah_peserta, durasi: i.hari + ' hari ' + i.malam + ' malam', hari: i.hari, malam: i.malam, jalur: i.jalur, rute: i.rute,
      komponen: i.komponen.map(function (c) { var x = NuaLogika.salin(c); delete x.id; return x; }), jadwal: i.jadwal.map(function (c) { var x = NuaLogika.salin(c); delete x.id; x.tanggal = ''; return x; }),
      hotel: i.hotel.map(function (c) { var x = NuaLogika.salin(c); delete x.id; return x; })
    });
    log_('buat template', nama);
    return {};
  });
}

function pesananDaftar_(p) {
  var q = String(p.q || '').toLowerCase().trim(), basis = p.basis === 'berangkat' ? 'tanggal_berangkat' : 'dibuat_pada';
  var rows = DB.cari('Pesanan', function (r) {
    if (r.dihapus) return false;
    if (p.status && r.status_pesanan !== p.status) return false;
    if (p.bayar && r.status_pembayaran !== p.bayar) return false;
    if (p.layanan && r.jenis_layanan !== p.layanan) return false;
    var e = berlaku_(r), t = String(e[basis] || '').slice(0, 10);
    if (p.dari && (!t || t < p.dari)) return false;
    if (p.sampai && (!t || t > p.sampai)) return false;
    // pencarian tetap menemukan nama atau rute yang baru diisi pada revisi
    return !q || (e.nama_pelanggan + ' ' + r.nama_pelanggan + ' ' + r.nomor_pesanan + ' ' + e.rute + ' ' + r.rute + ' ' + r.no_wa).toLowerCase().indexOf(q) >= 0;
  }).map(ringkasPesanan_);
  var urut = { dibuat: 'dibuat_pada', berangkat: 'tanggal_berangkat', nama: 'nama_pelanggan', nilai: 'nilai', diubah: 'diubah_pada' }[p.urut] || 'diubah_pada';
  var arah = p.arah === 'naik' ? 1 : -1;
  rows.sort(function (a, b) { var x = a[urut], y = b[urut]; if (typeof x === 'string') { x = x.toLowerCase(); y = String(y).toLowerCase(); } return x < y ? -arah : x > y ? arah : (a.nomor_pesanan < b.nomor_pesanan ? -arah : arah); });
  var per = Math.min(50, Math.max(5, Number(p.per) || 10)), total = rows.length, halMaks = Math.max(1, Math.ceil(total / per)), hal = Math.min(halMaks, Math.max(1, Number(p.hal) || 1));
  return { rows: rows.slice((hal - 1) * per, hal * per), total: total, hal: hal, halaman: halMaks, per: per };
}

/**
 * Selama revisi belum disetujui, daftar, dashboard, dan laporan tetap memakai nama, peserta, jadwal, dan rute
 * versi yang DISETUJUI — isian draf tidak boleh memindahkan tagihan ke periode lain. Data tersimpan tidak diubah.
 */
function berlaku_(r) {
  if (!r.versi_disetujui || r.versi_disetujui === r.versi_aktif) return r;
  var v = DB.ambil('VersiPesanan', r.id + '_v' + r.versi_disetujui), s = v && v.snapshot;
  if (!s) return r;
  var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; });
  ['nama_pelanggan', 'tanggal_berangkat', 'rute'].forEach(function (k) { o[k] = String(s[k] || ''); });
  ['jumlah_peserta', 'hari', 'malam'].forEach(function (k) { o[k] = s[k] === '' || s[k] === undefined || s[k] === null ? null : Number(s[k]); });
  o.isi = s;
  return o;
}

/** Perbedaan isian revisi terhadap yang berlaku, untuk diberi keterangan di kartu pesanan. */
function bedaRevisi_(r, e) {
  if (e === r) return null;
  var b = {}, ada = false;
  ['nama_pelanggan', 'tanggal_berangkat', 'jumlah_peserta'].forEach(function (k) { if (String(r[k] || '') !== String(e[k] || '')) { b[k] = r[k]; ada = true; } });
  return ada ? b : null;
}

function ringkasPesanan_(asli) {
  var r = berlaku_(asli), tagih = r.total_tagihan === null || !r.versi_disetujui ? null : r.total_tagihan;
  return {
    id: r.id, nomor_pesanan: r.nomor_pesanan, jenis_layanan: r.jenis_layanan, nama_pelanggan: r.nama_pelanggan, jumlah_peserta: r.jumlah_peserta,
    tanggal_berangkat: r.tanggal_berangkat, hari: r.hari, malam: r.malam, rute: r.jenis_layanan === 'tour' ? r.rute : r.jenis_layanan === 'rental' ? ((r.isi.detail || {}).nama_armada + ' · ' + (r.isi.detail || {}).kota) : ((r.isi.detail || {}).nama_layanan || ''),
    status_pesanan: r.status_pesanan, status_pembayaran: r.status_pembayaran, versi_aktif: r.versi_aktif, versi_disetujui: r.versi_disetujui || null,
    nilai: tagih !== null ? tagih : (r.total_disepakati !== null ? r.total_disepakati : r.total_usulan), nilai_label: tagih !== null ? 'tagihan' : (r.total_disepakati !== null ? 'sepakat (draf)' : 'usulan'),
    sisa: tagih === null || r.status_pesanan === 'Dibatalkan' ? null : Math.max(0, tagih - (r.dibayar_bersih || 0)),
    dibuat_pada: r.dibuat_pada, diubah_pada: r.diubah_pada, revisi: bedaRevisi_(asli, r)
  };
}

/* ====================== RESET DATA PESANAN ======================
 * Menghapus pesanan beserta turunannya agar dashboard dan laporan kembali nol.
 * Yang disentuh HANYA tab di TAB_DATA_PESANAN (dan, bila diminta, penghitung nomor).
 * Pengaturan, foto, paket, armada, tarif, template, dokumentasi, sandi, dan log aktivitas tidak diubah.
 * Sebelum ada yang dihapus, seluruh spreadsheet disalin ke folder khusus admin; bila salinan gagal, reset batal.
 */
var TAB_DATA_PESANAN = ['Pesanan', 'VersiPesanan', 'HotelPesanan', 'KomponenPesanan', 'JadwalPesanan', 'DetailLayanan', 'Pembayaran', 'PembatalanPesanan', 'RiwayatDokumen'];

function penghitungNomor_() { return DB.cari('Sistem', function (r) { return String(r.kunci).indexOf('nomor_') === 0; }); }

function resetRingkas_() {
  var pesanan = DB.semua('Pesanan');
  return {
    pesanan: pesanan.length, pesanan_tersembunyi: pesanan.filter(function (r) { return r.dihapus; }).length,
    pembayaran: DB.semua('Pembayaran').length, pembatalan: DB.semua('PembatalanPesanan').length,
    dokumen: DB.cari('RiwayatDokumen', function (d) { return !!d.id_file; }).length,
    ada_data: TAB_DATA_PESANAN.some(function (t) { return DB.semua(t).length > 0; }),
    ada_nomor: penghitungNomor_().length > 0
  };
}

function cadangkanData_(s) {
  var nama = 'Cadangan sebelum reset pesanan ' + sekarang_().replace(/:/g, '.');
  try {
    var folder = DriveApp.getFolderById(s.folder_internal_id);
    if (folder.isTrashed()) throw new Error('Folder admin berada di Sampah.');
    SpreadsheetApp.flush();
    DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy(nama, folder);
  } catch (e) {
    console.error('cadangan reset: ' + (e.stack || e.message));
    throw galat_('CADANGAN', 'Cadangan gagal dibuat, jadi TIDAK ADA data yang dihapus. Periksa folder "Perhitungan Internal (Admin)" di Google Drive lalu coba lagi.');
  }
  return nama;
}

function resetPesanan_(p) {
  if (p.konfirmasi !== 'RESET') throw galat_('VALIDASI', 'Ketik RESET untuk menghapus data pesanan.', { konfirmasi: 'Ketik RESET dengan huruf besar.' });
  var ulangNomor = p.mulaiNomorUlang === true;
  var h = kunci_(function () {
    var n = resetRingkas_(), s = pengaturan_(), kini = sekarang_(), harap = p.harap || {};
    if (!n.ada_data && !(ulangNomor && n.ada_nomor)) throw galat_('VALIDASI', 'Tidak ada data pesanan yang perlu dihapus.');
    // jumlah yang dilihat admin di peringatan harus sama dengan yang akan dihapus
    if (harap.pesanan !== n.pesanan || harap.pembayaran !== n.pembayaran) throw galat_('KONFLIK', 'Data pesanan berubah sejak peringatan ditampilkan. Tidak ada yang dihapus. Tekan reset lagi untuk melihat jumlah terbaru.');
    if (DB.cari('RiwayatDokumen', function (d) { return d.status === 'proses' && umurDetik_(d.dibuat_pada, kini) < 300; }).length) throw galat_('SEDANG_DIBUAT', 'Ada dokumen yang sedang dibuat. Tunggu beberapa menit lalu coba lagi.');
    var cadangan = cadangkanData_(s);
    var lindungi = [s.tpl_internal_id, s.tpl_penawaran_id, s.tpl_nota_id, s.logo_id, s.banner_id], berkas = [];
    DB.semua('RiwayatDokumen').forEach(function (d) { [d.id_file, d.id_doc].forEach(function (id) { if (id && lindungi.indexOf(id) < 0 && berkas.indexOf(id) < 0) berkas.push(id); }); });
    TAB_DATA_PESANAN.forEach(function (t) { DB.kosongkan(t); });
    if (ulangNomor) penghitungNomor_().forEach(function (r) { DB.hapus('Sistem', r.kunci); });
    log_('reset data pesanan', n.pesanan + ' pesanan dan ' + n.pembayaran + ' pembayaran dihapus; cadangan "' + cadangan + '"' + (ulangNomor ? '; nomor diulang dari 0001' : ''));
    return { pesanan: n.pesanan, pembayaran: n.pembayaran, dokumen: n.dokumen, cadangan: cadangan, nomor_diulang: ulangNomor, berkas: berkas };
  });
  // di luar kunci: berkas dokumen dipindah ke Sampah Drive (masih bisa dipulihkan 30 hari)
  var gagal = 0;
  h.berkas.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { gagal++; } });
  delete h.berkas; h.berkas_gagal = gagal;
  return h;
}

/* ===== Pembayaran.gs ===== */
/** Pembayaran: satu baris pembayaran = tepat satu nomor nota. Salinan nota dibekukan saat dicatat. */
function segarkanStatusBayar_(id) {
  var r = DB.ambil('Pesanan', id), k = konteksBayar_(r);
  DB.ubah('Pesanan', id, { status_pembayaran: k.ringkas.status, dibayar_bersih: k.ringkas.bersih });
}

function ringkasLayanan_(isi) {
  var k = NuaLogika.hitung(isi);
  if (isi.jenis_layanan === 'tour') return 'Paket Tour' + (isi.rute ? ' · ' + isi.rute : '') + ' · ' + k.peserta + ' orang · ' + k.hari + ' hari ' + k.malam + ' malam';
  return k.utama.nama + ' · ' + k.utama.uraian;
}

/** Harus dipanggil di dalam kunci_(); masukan sudah divalidasi. */
function tambahPembayaran_(r, b, kunciIdem) {
  var refund = b.jenis === 'pengembalian', id = NuaLogika.idBaru('byr'), nomor = nomorBaru_(refund ? 'pengembalian' : 'nota');
  var daftar = pembayaranPesanan_(r.id), baru = { jenis: b.jenis, nominal: b.nominal };
  var k = konteksBayar_(r, daftar.concat([baru])), s = k.ringkas;
  var versi = r.versi_disetujui || r.versi_aktif, isi = versiKe_(r.id, versi).snapshot;
  var snapshot = {
    nomor: nomor, jenis: b.jenis, tanggal: b.tanggal, nominal: b.nominal, metode: b.metode, catatan: b.catatan || '',
    nama_pelanggan: isi.nama_pelanggan, nomor_pesanan: r.nomor_pesanan, layanan: ringkasLayanan_(isi), versi: versi,
    total_tagihan: k.total, diterima: s.diterima, dikembalikan: s.dikembalikan, bersih: s.bersih, sisa: s.sisa, lebih_bayar: s.lebih_bayar,
    batal: !!k.batal, dipotong: s.dipotong
  };
  DB.sisip('Pembayaran', { id: id, id_pesanan: r.id, id_versi_dasar: r.id + '_v' + versi, tanggal: b.tanggal, jenis: b.jenis, nominal: b.nominal, metode: b.metode, catatan: b.catatan || '', nomor_nota: nomor, id_dokumen_nota: '', snapshot_nota: snapshot, dibuat_pada: sekarang_(), kunci_idem: kunciIdem || '' });
  log_(refund ? 'catat pengembalian' : 'catat pembayaran', r.nomor_pesanan + ' ' + nomor + ' ' + NuaLogika.rupiah(b.nominal));
  return id;
}

function bayarCatat_(p) {
  return kunci_(function () {
    var r = ambilPesanan_(p.id), kunciIdem = String(p.kunci || '').slice(0, 60);
    var daftar = pembayaranPesanan_(r.id), k = konteksBayar_(r, daftar), c = NuaLogika.cekBayar(p, k.ringkas, { batal: !!k.batal });
    if (kunciIdem) {
      var lama = daftar.filter(function (b) { return b.kunci_idem === kunciIdem; })[0];
      if (lama) {
        // kunci yang sama = percobaan kirim yang sama. Isi yang sudah diubah TIDAK boleh menjadi pembayaran kedua.
        if (!NuaLogika.bayarSama(lama, c.bayar)) throw galat_('SUDAH_TERCATAT', 'Pembayaran sebelumnya ' + NuaLogika.rupiah(lama.nominal) + ' tanggal ' + NuaLogika.formatTanggal(lama.tanggal) + ' ternyata sudah tersimpan (' + lama.nomor_nota + '). Isian yang baru saja dikirim TIDAK dicatat.', null, { id: lama.id, nomor_nota: lama.nomor_nota });
        var h = paketPesanan_(r); h.id_pembayaran = lama.id; h.ulang = true; return h;
      }
    }
    if (!c.sah) throw galat_('VALIDASI', c.galat[Object.keys(c.galat)[0]], c.galat);
    var tanya = [], info = {};
    if (c.konfirmasi && !p.konfirmasiLebih) { tanya.push(c.konfirmasi); info.lebih = true; }
    var serupa = NuaLogika.bayarSerupa(daftar, c.bayar);
    // konfirmasiKembar tidak dikirim sama sekali = tampilan versi lama, yang hanya mengenal tombol "Tetap catat"
    var setujuKembar = p.konfirmasiKembar === true || (p.konfirmasiKembar === undefined && p.konfirmasiLebih === true);
    if (serupa && !setujuKembar) {
      tanya.push('Sudah ada ' + (c.bayar.jenis === 'pengembalian' ? 'pengembalian ' : 'pembayaran ') + NuaLogika.rupiah(c.bayar.nominal) + ' tertanggal ' + NuaLogika.formatTanggal(c.bayar.tanggal) + ' pada pesanan ini (' + serupa.nomor_nota + '). Catat lagi hanya bila memang pembayaran yang berbeda.');
      info.kembar = true;
    }
    if (tanya.length) throw galat_('KONFIRMASI', tanya.join(' '), null, info);
    var id = tambahPembayaran_(r, c.bayar, kunciIdem);
    segarkanStatusBayar_(r.id);
    DB.ubah('Pesanan', r.id, { diubah_pada: sekarang_() });
    var hasil = paketPesanan_(DB.ambil('Pesanan', r.id)); hasil.id_pembayaran = id;
    return hasil;
  });
}

/* ===== Dokumen.gs ===== */
/**
 * Mesin dokumen (pola gas-doc-engine): salin template Google Docs → ganti {{...}} → sisipkan blok → PDF.
 * - Master template tidak pernah diubah.
 * - Dokumen pelanggan hanya menerima blok dari NuaLogika.blokPenawaran / blokNota (tanpa harga modal).
 * - Perhitungan Internal disimpan di folder khusus admin. Tidak ada berkas dokumen yang dibagikan lewat tautan publik;
 *   unduhan hanya lewat aksi dokumen.unduh yang memeriksa sesi.
 */
var WARNA_DOK = { navy: '#0F2A3D', emas: '#C8A25D', gading: '#F6F2E9', garis: '#DDD6C8', abu: '#6B6459' };
var NAMA_BLOK = ['INFO', 'HOTEL', 'JADWAL', 'LAYANAN', 'RINGKASAN', 'TERBILANG', 'CATATAN'];
var LEBAR_ISI = 511;   // poin, A4 dengan margin 42
var HURUF_ISI = 'Plus Jakarta Sans';

function umurDetik_(a, b) {
  function u(s) { var m = /^(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)/.exec(String(s)); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 : 0; }
  return u(b) - u(a);
}
function namaAman_(s) { return String(s || '').replace(/[\\\/:*?"<>|\u0000-\u001F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90); }
function waTampil_(n) { return n ? '+' + n.slice(0, 2) + ' ' + n.slice(2, 5) + '-' + n.slice(5, 9) + '-' + n.slice(9) : ''; }
function fileAda_(id) { if (!id) return false; try { return !DriveApp.getFileById(id).isTrashed(); } catch (e) { return false; } }

function skalarDok_(s, judul, nomor, versi, nama, nomorPesanan) {
  var kontak = [s.nomor_wa ? 'WhatsApp ' + waTampil_(s.nomor_wa) : '', s.email, s.instagram ? 'Instagram ' + s.instagram : ''].filter(String).join(' · ');
  return {
    NAMA_USAHA: s.nama_usaha, TAGLINE: s.tagline, ALAMAT: s.alamat, EMAIL: s.email, KONTAK: kontak, JUDUL: judul, NOMOR: nomor,
    TANGGAL: NuaLogika.formatTanggal(hariIni_()), VERSI: 'V' + versi, NAMA_PELANGGAN: nama, NOMOR_PESANAN: nomorPesanan,
    REKENING: s.rekening || '-', SYARAT: s.syarat, TANDA_TANGAN: s.tanda_tangan, KODE_VERIFIKASI: '', URL_VERIFIKASI: ''
  };
}
function identitasSidik_(s, tplId) { return [s.nama_usaha, s.tagline, s.alamat, s.email, s.instagram, s.nomor_wa, s.rekening, s.syarat, s.tanda_tangan, s.logo_id, tplId].join('|'); }

function templatDok_(s, tipe) {
  var id = tipe === 'internal' ? s.tpl_internal_id : tipe === 'penawaran' ? s.tpl_penawaran_id : s.tpl_nota_id;
  if (!id) throw galat_('BELUM_SETUP', 'Template dokumen belum diatur. Jalankan setupAppEnvironment atau isi ID template di Pengaturan.');
  return id;
}

/** Tahap 1 (di dalam kunci): tentukan apakah dokumen lama bisa dipakai ulang; bila tidak, pesan nomor dan baris "proses". */
function siapkanDok_(p) {
  var r = ambilPesanan_(p.id), s = pengaturan_(), kini = sekarang_();
  var semua = dokumenPesanan_(r.id);
  var tipe = p.tipe, versi, sidik, nomor, blok, judul, nama = r.nama_pelanggan, bayar = null, v = null;

  if (tipe === 'nota') {
    bayar = p.idPembayaran ? DB.ambil('Pembayaran', String(p.idPembayaran)) : null;
    if (!bayar || bayar.id_pesanan !== r.id) throw galat_('VALIDASI', 'Nota hanya bisa dibuat dari pembayaran yang sudah tercatat.');
    var snap = bayar.snapshot_nota;
    if (!snap) throw galat_('VALIDASI', 'Salinan data nota tidak ditemukan.');
    if (bayar.jenis === 'pengembalian') tipe = 'pengembalian';
    versi = snap.versi; sidik = 'nota:' + bayar.id; nomor = bayar.nomor_nota; nama = snap.nama_pelanggan;
    judul = NuaLogika.judulDokumen(tipe, r.jenis_layanan); blok = NuaLogika.blokNota(snap);
  } else if (tipe === 'internal' || tipe === 'penawaran') {
    if (r.status_pesanan === 'Dibatalkan') throw galat_('VALIDASI', 'Pesanan sudah dibatalkan. Dokumen penawaran dan perhitungan baru tidak bisa dibuat.');
    if (p.rev !== undefined && p.rev !== null) cekRev_(r, p.rev);
    v = versiKe_(r.id, r.versi_aktif); versi = v.nomor_versi;
    if (tipe === 'penawaran') {
      var alasan = NuaLogika.syaratFinal(r.isi, { sudahDisetujui: v.status === 'disetujui' && r.versi_disetujui === v.nomor_versi });
      if (alasan.length) throw galat_('VALIDASI', 'Penawaran belum bisa dibuat: ' + alasan.join(' '), null, { alasan: alasan });
    }
    sidik = sha_([tipe, versi, NuaLogika.sidikIsi(r.isi), tipe === 'internal' ? r.isi.catatan_internal : '', identitasSidik_(s, templatDok_(s, tipe))].join('#'));
    judul = NuaLogika.judulDokumen(tipe, r.jenis_layanan);
    blok = tipe === 'internal' ? NuaLogika.blokInternal(r.isi) : NuaLogika.blokPenawaran(r.isi);
  } else throw galat_('VALIDASI', 'Jenis dokumen tidak dikenal.');

  // pakai ulang / cegah ganda
  var sama = semua.filter(function (d) { return d.sidik === sidik && (d.status === 'aktif' || d.status === 'proses' || (bayar && d.status === 'digantikan')); });
  for (var i = 0; i < sama.length; i++) {
    var d = sama[i];
    if (d.status === 'proses') {
      if (umurDetik_(d.dibuat_pada, kini) < 300) throw galat_('SEDANG_DIBUAT', 'Dokumen ini sedang dibuat. Tunggu sebentar lalu muat ulang.');
      DB.ubah('RiwayatDokumen', d.id, { status: 'gagal' });
    } else if (fileAda_(d.id_file)) {
      return { pakaiUlang: d.id };
    } else DB.ubah('RiwayatDokumen', d.id, { status: 'gagal' });
  }

  if (tipe === 'penawaran') {
    var dasar = r.nomor_penawaran;
    if (!dasar) { dasar = nomorBaru_('penawaran'); DB.ubah('Pesanan', r.id, { nomor_penawaran: dasar }); }
    nomor = dasar + (versi > 1 ? '-R' + versi : '');
  } else if (tipe === 'internal') {
    nomor = s.awalan_internal + r.nomor_pesanan.slice(r.nomor_pesanan.indexOf('-')) + '-V' + versi;
  }

  var skalar = skalarDok_(s, judul, nomor, versi, nama, r.nomor_pesanan), qr = '';
  if (bayar) {
    skalar.TANGGAL = NuaLogika.formatTanggal(bayar.tanggal);
    var kode = kodeVerifikasi_(bayar.id, bayar.nomor_nota);
    var situs = s.url_situs || (/^https:\/\/[^\s"'<>#?]+$/.test(String(p.situs || '')) ? p.situs : '');
    var url = situs ? situs.replace(/[#?].*$/, '') + '#/verifikasi?n=' + encodeURIComponent(nomor) + '&k=' + kode : '';
    skalar.KODE_VERIFIKASI = kode; skalar.URL_VERIFIKASI = url;
    qr = url || ('NUA|' + nomor + '|' + kode);
  }

  var id = NuaLogika.idBaru('dok'), namaFile = namaAman_(judul + ' - ' + nomor + ' - ' + nama);
  var internal = tipe === 'internal';
  DB.sisip('RiwayatDokumen', { id: id, id_pesanan: r.id, tipe: tipe, versi: versi, nomor_dokumen: nomor, id_file: '', dibuat_pada: kini, id_doc: '', id_pembayaran: bayar ? bayar.id : '', sidik: sidik, status: 'proses', nama_file: namaFile });
  var bekukan = false;
  if (v && !v.beku) { DB.ubah('VersiPesanan', v.id, { beku: true }); bekukan = true; }
  return {
    job: {
      id: id, idPesanan: r.id, tipe: tipe, versi: versi, nomor: nomor, namaFile: namaFile, idBayar: bayar ? bayar.id : '', bekukan: bekukan,
      template: templatDok_(s, tipe === 'pengembalian' ? 'nota' : tipe),
      folderId: internal ? s.folder_internal_id : s.folder_dokumen_id,
      subfolder: internal ? '' : namaAman_(r.nama_pelanggan + ' - ' + r.nomor_pesanan),
      skalar: skalar, blok: blok, qr: qr, logo: s.logo_id
    }
  };
}

function dokumenBuat_(p) {
  var awal = kunci_(function () { return siapkanDok_(p); });
  if (awal.pakaiUlang) return hasilDok_(p.id, awal.pakaiUlang, true);
  var job = awal.job, berkas;
  try { berkas = renderDokumen_(job); }                     // di luar kunci: lambat
  catch (e) {
    console.error('dokumen ' + job.nomor + ': ' + (e.stack || e.message));
    kunci_(function () {
      DB.ubah('RiwayatDokumen', job.id, { status: 'gagal' });
      var lain = dokumenPesanan_(job.idPesanan).some(function (d) { return d.id !== job.id && d.versi === job.versi && d.status !== 'gagal' && d.tipe !== 'nota' && d.tipe !== 'pengembalian'; });
      if (job.bekukan && !lain) { var v = DB.ambil('VersiPesanan', job.idPesanan + '_v' + job.versi); if (v && v.status === 'draf') DB.ubah('VersiPesanan', v.id, { beku: false }); }
    });
    if (e.code) throw e;
    throw galat_('DOKUMEN', 'Dokumen gagal dibuat: ' + String(e.message || e).slice(0, 200) + ' Silakan coba lagi.');
  }
  kunci_(function () {
    var r = DB.ambil('Pesanan', job.idPesanan);
    var patch = { status: 'aktif', id_file: berkas.idPdf, id_doc: berkas.idDoc };
    if (job.idBayar) DB.ubah('Pembayaran', job.idBayar, { id_dokumen_nota: job.id });
    else {
      var v = versiKe_(r.id, job.versi), masihAktif = r.versi_aktif === job.versi || r.versi_disetujui === job.versi;
      if (!masihAktif) patch.status = 'digantikan';      // isi pesanan berubah selagi dokumen dibuat
      else dokumenPesanan_(r.id).forEach(function (d) {
        if (d.id !== job.id && d.tipe === job.tipe && d.status === 'aktif' && (d.versi === job.versi || d.versi !== r.versi_disetujui)) DB.ubah('RiwayatDokumen', d.id, { status: 'digantikan' });
      });
      if (job.tipe === 'penawaran' && masihAktif) {
        if (v.status === 'draf') DB.ubah('VersiPesanan', v.id, { status: 'diajukan' });
        if (r.status_pesanan === 'Draf') DB.ubah('Pesanan', r.id, { status_pesanan: 'Penawaran Terkirim', diubah_pada: sekarang_() });
      }
    }
    DB.ubah('RiwayatDokumen', job.id, patch);
    log_('buat dokumen', job.nomor + ' · ' + r.nomor_pesanan);
  });
  return hasilDok_(job.idPesanan, job.id, false);
}
function hasilDok_(idPesanan, idDok, ulang) {
  var h = paketPesanan_(ambilPesanan_(idPesanan));
  h.dokumen_baru = dokRingkas_(DB.ambil('RiwayatDokumen', idDok)); h.pakai_ulang = ulang;
  return h;
}

function dokumenUnduh_(p) {
  var d = p.idDok ? DB.ambil('RiwayatDokumen', String(p.idDok)) : null;
  if (!d || !d.id_file || d.status === 'gagal' || d.status === 'proses') throw galat_('TIDAK_ADA', 'Berkas dokumen tidak ditemukan.');
  var blob;
  try { blob = DriveApp.getFileById(d.id_file).getBlob(); }
  catch (e) { throw galat_('TIDAK_ADA', 'Berkas PDF tidak ditemukan di Drive (mungkin sudah dihapus).'); }
  return { nama_file: d.nama_file + '.pdf', mime: 'application/pdf', base64: Utilities.base64Encode(blob.getBytes()) };
}

function dokumenDaftar_(p) {
  var q = String(p.q || '').toLowerCase().trim(), psn = {};
  DB.semua('Pesanan').forEach(function (r) { if (!r.dihapus) psn[r.id] = r; });
  var rows = DB.cari('RiwayatDokumen', function (d) { return (d.status === 'aktif' || d.status === 'digantikan') && psn[d.id_pesanan] && (!p.tipe || d.tipe === p.tipe); })
    .map(function (d) { var o = dokRingkas_(d), r = psn[d.id_pesanan]; o.id_pesanan = r.id; o.nama_pelanggan = r.nama_pelanggan; o.nomor_pesanan = r.nomor_pesanan; return o; })
    .filter(function (o) { return !q || (o.nomor_dokumen + ' ' + o.nama_pelanggan + ' ' + o.nomor_pesanan).toLowerCase().indexOf(q) >= 0; });
  rows.sort(function (a, b) { return a.dibuat_pada < b.dibuat_pada ? 1 : a.dibuat_pada > b.dibuat_pada ? -1 : a.nomor_dokumen < b.nomor_dokumen ? 1 : -1; });
  var per = 15, total = rows.length, halMaks = Math.max(1, Math.ceil(total / per)), hal = Math.min(halMaks, Math.max(1, Number(p.hal) || 1));
  return { rows: rows.slice((hal - 1) * per, hal * per), total: total, hal: hal, halaman: halMaks };
}

/* ====================== RENDER ====================== */
function renderDokumen_(job) {
  var induk;
  try { induk = DriveApp.getFolderById(job.folderId); } catch (e) { throw galat_('BELUM_SETUP', 'Folder dokumen tidak ditemukan. Jalankan setupAppEnvironment.'); }
  var folder = induk;
  if (job.subfolder) { var it = induk.getFoldersByName(job.subfolder); folder = it.hasNext() ? it.next() : induk.createFolder(job.subfolder); }
  var master;
  try { master = DriveApp.getFileById(job.template); } catch (e) { throw galat_('BELUM_SETUP', 'Template dokumen tidak bisa dibuka. Periksa ID template di Pengaturan.'); }
  var salinan = master.makeCopy(job.namaFile, folder);
  try {
    var doc = DocumentApp.openById(salinan.getId()), body = doc.getBody();
    var bagian = [doc.getHeader(), body, doc.getFooter()].filter(Boolean);
    bagian.forEach(function (b) {
      Object.keys(job.skalar).forEach(function (k) { gantiTeks_(b, k, job.skalar[k]); });
      sisipGambar_(b, 'LOGO', ambilLogo_(job.logo), 110);
    });
    sisipBlok_(body, job.blok);
    if (job.qr) {
      var png = NuaQR.png(job.qr, 5).map(function (x) { return x > 127 ? x - 256 : x; });
      var blob = Utilities.newBlob(png, 'image/png', 'qr.png');
      var ada = false;
      bagian.forEach(function (b) { if (sisipGambar_(b, 'QR', blob, 104)) ada = true; });
      if (!ada) body.appendParagraph('').appendInlineImage(blob).setWidth(104).setHeight(104);
    }
    bagian.forEach(bersihkanPenanda_);
    doc.saveAndClose();
    var pdf = folder.createFile(salinan.getAs(MimeType.PDF).setName(job.namaFile + '.pdf'));
    return { idDoc: salinan.getId(), idPdf: pdf.getId() };
  } catch (e) {
    try { salinan.setTrashed(true); } catch (x) { }
    throw e;
  }
}

function polaPenanda_(k) { return '\\{\\{\\s*' + k + '\\s*\\}\\}'; }
/** Ganti penanda sambil mempertahankan gaya huruf penanda. */
function gantiTeks_(wadah, kunci, nilai) {
  var isi = String(nilai === undefined || nilai === null ? '' : nilai).replace(/\{\{/g, '{ {');
  var pola = polaPenanda_(kunci), r, jaga = 0;
  while ((r = wadah.findText(pola)) && jaga++ < 50) {
    var t = r.getElement().asText(), a = r.getStartOffset(), b = r.getEndOffsetInclusive();
    if (isi) t.insertText(b + 1, isi);
    t.deleteText(a, b);
  }
}
function ambilLogo_(id) {
  if (!id || !/^[A-Za-z0-9_-]{8,}$/.test(id)) return null;
  try { var b = DriveApp.getFileById(id).getBlob(); return /^image\/(png|jpe?g|gif)$/.test(b.getContentType()) ? b : null; } catch (e) { return null; }
}
function sisipGambar_(wadah, kunci, blob, lebar) {
  var r = wadah.findText(polaPenanda_(kunci));
  if (!r) return false;
  var t = r.getElement().asText(), p = t.getParent().asParagraph();
  t.deleteText(r.getStartOffset(), r.getEndOffsetInclusive());
  if (!blob) return false;
  var img = p.appendInlineImage(blob), w = img.getWidth(), h = img.getHeight();
  if (w > 0 && h > 0) img.setHeight(Math.round(h * lebar / w)).setWidth(lebar);
  return true;
}

function sisipBlok_(body, blok) {
  var sudah = {};
  function posisi(nama) {
    var r = body.findText(polaPenanda_(nama));
    if (!r) return null;
    var p = r.getElement().getParent();
    if (p.getParent().getType() !== DocumentApp.ElementType.BODY_SECTION) return null;
    r.getElement().asText().deleteText(r.getStartOffset(), r.getEndOffsetInclusive());
    return p;
  }
  blok.forEach(function (b, i) {
    var p = posisi('BLOK_' + b.nama);
    if (!p) return;
    tulisBlok_(body, body.getChildIndex(p), b); sudah[i] = true; buangJikaKosong_(body, p);
  });
  var sisa = blok.filter(function (b, i) { return !sudah[i]; });
  if (!sisa.length) return;
  var isi = posisi('ISI'), idx = isi ? body.getChildIndex(isi) : body.getNumChildren();
  sisa.forEach(function (b) { idx = tulisBlok_(body, idx, b); });
  if (isi) buangJikaKosong_(body, isi);
}
function buangJikaKosong_(body, p) {
  if (p.asParagraph && String(p.asParagraph().getText()).trim() === '' && p.getNumChildren() <= 1 && body.getChildIndex(p) < body.getNumChildren() - 1) p.removeFromParent();
}
function bersihkanPenanda_(wadah) {
  var r, jaga = 0;
  while ((r = wadah.findText('\\{\\{[^{}]*\\}\\}')) && jaga++ < 80) {
    var t = r.getElement().asText(), induk = t.getParent();
    t.deleteText(r.getStartOffset(), r.getEndOffsetInclusive());
    if (induk.getType() === DocumentApp.ElementType.PARAGRAPH && String(induk.asParagraph().getText()).trim() === '' && induk.getNumChildren() <= 1
      && induk.getParent().getType() === DocumentApp.ElementType.BODY_SECTION && induk.getParent().getChildIndex(induk) < induk.getParent().getNumChildren() - 1) induk.removeFromParent();
  }
}

function paragraf_(body, idx, teks, opsi) {
  var p = body.insertParagraph(idx, teks);
  p.setSpacingBefore(opsi.atas || 0); p.setSpacingAfter(opsi.bawah || 0);
  p.editAsText().setFontFamily(HURUF_ISI).setFontSize(opsi.ukuran || 10).setBold(!!opsi.tebal).setItalic(!!opsi.miring).setForegroundColor(opsi.warna || WARNA_DOK.navy);
  return p;
}
/** Menulis satu blok mulai indeks idx; mengembalikan indeks berikutnya. */
function tulisBlok_(body, idx, b) {
  if (b.judul) paragraf_(body, idx++, b.judul, { ukuran: 12, tebal: true, atas: 12, bawah: 4 });
  if (b.jenis === 'teks') {
    String(b.isi).split('\n').forEach(function (baris) { paragraf_(body, idx++, baris, { ukuran: 10, bawah: 2 }); });
    return idx;
  }
  var data, lebar, rata, kepala = false;
  if (b.jenis === 'tabel') { data = [b.kepala].concat(b.baris); lebar = b.lebar; rata = b.rata; kepala = true; }
  else if (b.jenis === 'info') { data = b.baris; lebar = [30, 70]; rata = 'll'; }
  else { data = b.baris; lebar = [62, 38]; rata = 'lr'; }
  if (!data.length) return idx;
  var tabel = body.insertTable(idx++, data.map(function (r) { return r.map(function (c) { return String(c === undefined || c === null ? '' : c); }); }));
  tabel.setBorderColor(WARNA_DOK.garis); tabel.setBorderWidth(b.jenis === 'info' ? 0 : 0.6);
  lebar.forEach(function (w, c) { tabel.setColumnWidth(c, Math.round(LEBAR_ISI * w / 100)); });
  for (var i = 0; i < data.length; i++) {
    var isKepala = kepala && i === 0, j = kepala ? i - 1 : i;
    var grup = b.grup && b.grup.indexOf(j) >= 0, tebal = b.tebal && b.tebal.indexOf(j) >= 0;
    for (var c = 0; c < data[i].length; c++) {
      var sel = tabel.getRow(i).getCell(c);
      sel.setPaddingTop(3).setPaddingBottom(3).setPaddingLeft(5).setPaddingRight(5);
      var huruf = sel.editAsText();
      huruf.setFontFamily(HURUF_ISI).setFontSize(b.jenis === 'tabel' ? 8.5 : 10).setBold(isKepala || grup || tebal || false).setForegroundColor(isKepala ? '#FFFFFF' : (b.jenis === 'info' && c === 0 ? WARNA_DOK.abu : WARNA_DOK.navy));
      sel.setBackgroundColor(isKepala ? WARNA_DOK.navy : (grup || tebal) ? WARNA_DOK.gading : '#FFFFFF');
      var kanan = rata.charAt(c) === 'r', tengah = rata.charAt(c) === 'c';
      if (kanan || tengah) for (var n = 0; n < sel.getNumChildren(); n++) sel.getChild(n).asParagraph().setAlignment(kanan ? DocumentApp.HorizontalAlignment.RIGHT : DocumentApp.HorizontalAlignment.CENTER);
    }
  }
  if (b.catatan) paragraf_(body, idx++, b.catatan, { ukuran: 8.5, miring: true, warna: WARNA_DOK.abu, atas: 3 });
  return idx;
}

/* ===== Konten.gs ===== */
/** Konten publik, template paket, pengaturan, dan unggah media. Hanya admin. */
var TAB_KONTEN = { paket: 'PaketTour', armada: 'Armada', kota: 'KotaRental', bandara: 'Bandara', galeri: 'Dokumentasi', tarif: 'TarifRental', template: 'TemplatePaket' };

function masterDaftar_() {
  var s = pengaturan_(), atur = {};
  Object.keys(PENGATURAN_BAWAAN).forEach(function (k) { if (PENGATURAN_SISTEM.indexOf(k) < 0) atur[k] = s[k]; });
  var o = { pengaturan: atur, logo_url: urlMedia_(s.logo_id), banner_url: urlMedia_(s.banner_id) };
  Object.keys(TAB_KONTEN).forEach(function (k) {
    var rows = DB.semua(TAB_KONTEN[k]);
    if (k !== 'tarif' && k !== 'template') rows.sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); });
    if (k === 'template') rows.sort(function (a, b) { return a.nama_paket_standar.toLowerCase() < b.nama_paket_standar.toLowerCase() ? -1 : 1; });
    rows.forEach(function (r) {
      if (k === 'paket') r.gambar = urlMedia_(r.media_id);
      if (k === 'armada') r.gambar = urlMedia_(r.foto_id);
      if (k === 'galeri') { var v = r.tipe === 'video' ? videoInfo_(r.url) : null; r.gambar = urlMedia_(r.file_id) || (v ? v.poster : urlMedia_(r.url)); }
    });
    o[k] = rows;
  });
  return o;
}

function tabKonten_(nama) { var t = TAB_KONTEN[nama]; if (!t) throw galat_('VALIDASI', 'Jenis data tidak dikenal.'); return t; }
function mediaSah_(v) { return v === '' || urlMedia_(v) !== ''; }
function idMedia_(v) {                                       // terima ID Drive, tautan Drive, https, atau assets/
  v = NuaLogika.teks(v, 500);
  var m = /drive\.google\.com\/(?:file\/d\/|open\?id=|thumbnail\?id=|uc\?(?:export=\w+&)?id=)([A-Za-z0-9_-]{8,})/.exec(v);
  return m ? m[1] : v;
}

/** Menyusun baris yang sudah divalidasi. Kolom di luar daftar ini tidak pernah ditulis. */
function susunKonten_(nama, d, lama) {
  var T = NuaLogika.teks, g = {}, o = {};
  function wajib(k, label, maks) { o[k] = T(d[k], maks).replace(/\n/g, ' '); if (!o[k]) g[k] = label + ' wajib diisi.'; }
  function angka(k, label, min, maks) { var n = NuaLogika.bulat(d[k] === '' || d[k] === undefined || d[k] === null ? 0 : d[k]); if (isNaN(n) || n < min || n > maks) { g[k] = label + ' harus angka ' + NuaLogika.formatAngka(min) + '–' + NuaLogika.formatAngka(maks) + '.'; n = 0; } o[k] = n; }
  function media(k) { o[k] = idMedia_(d[k]); if (!mediaSah_(o[k])) g[k] = 'Tautan atau ID media tidak sah.'; }
  function fokus() { var f = T(d.fokus, 20); o.fokus = /^\d{1,3}% \d{1,3}%$/.test(f) ? f : '50% 50%'; }
  if (nama !== 'template') o.status_tampil = d.status_tampil === undefined ? (lama ? lama.status_tampil : true) : !!d.status_tampil;

  if (nama === 'paket') { wajib('nama', 'Nama paket', 120); o.jenis = T(d.jenis, 60); o.deskripsi = T(d.deskripsi, 600); o.contoh_rute = T(d.contoh_rute, 300).replace(/\n/g, ' '); o.detail = T(d.detail, 3000); media('media_id'); fokus(); }
  else if (nama === 'armada') { wajib('nama', 'Nama mobil', 120); angka('kapasitas', 'Kapasitas', 1, 100); media('foto_id'); fokus(); }
  else if (nama === 'kota') {
    wajib('kota', 'Nama kota', 80);
    if (DB.cari('KotaRental', function (r) { return r.kota.toLowerCase() === o.kota.toLowerCase() && (!lama || r.id !== lama.id); }).length) g.kota = 'Kota ini sudah ada.';
  }
  else if (nama === 'bandara') { wajib('nama_layanan', 'Nama layanan', 120); o.deskripsi = T(d.deskripsi, 600); angka('tarif', 'Tarif', 0, NuaLogika.BATAS.harga); angka('modal', 'Modal', 0, NuaLogika.BATAS.harga); }
  else if (nama === 'galeri') {
    o.tipe = d.tipe === 'video' ? 'video' : 'foto'; o.keterangan = T(d.keterangan, 200).replace(/\n/g, ' '); o.url = T(d.url, 500); media('file_id');
    if (o.tipe === 'video') { if (!videoInfo_(o.url)) g.url = 'Isi tautan video YouTube, Google Drive, atau berkas .mp4 (https).'; }
    else { if (o.url) { o.url = idMedia_(o.url); if (!urlMedia_(o.url)) g.url = 'Tautan foto tidak sah.'; } if (!o.file_id && !o.url) g.file_id = 'Unggah foto atau isi tautannya.'; }
  }
  else if (nama === 'tarif') {
    o.id_armada = T(d.id_armada, 60); o.id_kota = T(d.id_kota, 60); o.opsi = d.opsi;
    if (!DB.ambil('Armada', o.id_armada)) g.id_armada = 'Pilih mobil.';
    if (!DB.ambil('KotaRental', o.id_kota)) g.id_kota = 'Pilih kota.';
    if (NuaLogika.OPSI_SOPIR.indexOf(o.opsi) < 0) g.opsi = 'Pilih opsi sopir.';
    angka('tarif_per_hari', 'Tarif per hari', 0, NuaLogika.BATAS.harga); angka('modal_per_hari', 'Modal per hari', 0, NuaLogika.BATAS.harga);
    if (o.status_tampil && !o.tarif_per_hari) g.tarif_per_hari = 'Isi tarif sebelum ditampilkan ke publik.';
  }
  if (Object.keys(g).length) throw galat_('VALIDASI', g[Object.keys(g)[0]], g);
  return o;
}

function susunTemplate_(d, lama) {
  var nama = NuaLogika.teks(d.nama_paket_standar, 120).replace(/\n/g, ' ');
  if (!nama) throw galat_('VALIDASI', 'Nama template wajib diisi.', { nama_paket_standar: 'Wajib diisi.' });
  if (!d.isi) { if (!lama) throw galat_('VALIDASI', 'Isi template kosong.'); return { nama_paket_standar: nama }; }
  var src = NuaLogika.salin(d.isi);
  src.jenis_layanan = 'tour'; src.nama_pelanggan = 'Template'; src.no_wa = ''; src.harga_sepakat = null; src.tanggal_berangkat = ''; src.diskon = 0;
  var i = normalAtauGalat_(src);
  function tanpaId(a) { return a.map(function (c) { var x = NuaLogika.salin(c); delete x.id; if ('tanggal' in x) x.tanggal = ''; return x; }); }
  return { nama_paket_standar: nama, jumlah_peserta_dasar: i.jumlah_peserta, durasi: i.hari + ' hari ' + i.malam + ' malam', hari: i.hari, malam: i.malam, jalur: i.jalur, rute: i.rute, komponen: tanpaId(i.komponen), jadwal: tanpaId(i.jadwal), hotel: tanpaId(i.hotel) };
}

function masterSimpan_(p) {
  var tab = tabKonten_(p.tab), d = p.data || {};
  return kunci_(function () {
    var idKlien = /^[a-z]{2,4}_[a-z0-9]{6,30}$/.test(String(d.idBaru || '')) ? String(d.idBaru) : '';
    var lama = d.id ? DB.ambil(tab, String(d.id)) : null;
    if (d.id && !lama) throw galat_('TIDAK_ADA', 'Data sudah tidak ada. Muat ulang halaman.');
    if (!lama && idKlien) lama = DB.ambil(tab, idKlien);   // permintaan "tambah" yang terkirim dua kali tidak membuat data ganda
    if (p.tab === 'tarif' && !lama) {          // kombinasi mobil + kota + opsi harus unik
      lama = DB.cari(tab, function (r) { return r.id_armada === d.id_armada && r.id_kota === d.id_kota && r.opsi === d.opsi; })[0] || null;
    }
    var o = p.tab === 'template' ? susunTemplate_(d, lama) : susunKonten_(p.tab, d, lama);
    if (p.tab === 'tarif' && lama && DB.cari(tab, function (r) { return r.id !== lama.id && r.id_armada === o.id_armada && r.id_kota === o.id_kota && r.opsi === o.opsi; }).length)
      throw galat_('VALIDASI', 'Kombinasi mobil + kota + opsi ini sudah ada.', { opsi: 'Sudah ada.' });
    var id;
    if (lama) { id = lama.id; DB.ubah(tab, id, o); }
    else {
      id = idKlien || NuaLogika.idBaru(p.tab.slice(0, 3));
      o.id = id;
      if (p.tab !== 'tarif' && p.tab !== 'template') o.urutan = DB.semua(tab).reduce(function (m, r) { return Math.max(m, r.urutan || 0); }, 0) + 1;
      DB.sisip(tab, o);
    }
    log_((lama ? 'ubah ' : 'tambah ') + p.tab, o.nama || o.kota || o.nama_layanan || o.nama_paket_standar || o.keterangan || id);
    return { id: id };
  });
}

function masterHapus_(p) {
  var tab = tabKonten_(p.tab);
  return kunci_(function () {
    var r = DB.ambil(tab, String(p.id));
    if (!r) return {};
    DB.hapus(tab, r.id);
    if (p.tab === 'armada' || p.tab === 'kota') {
      var kol = p.tab === 'armada' ? 'id_armada' : 'id_kota';
      DB.cari('TarifRental', function (t) { return t[kol] === r.id; }).forEach(function (t) { DB.hapus('TarifRental', t.id); });
    }
    log_('hapus ' + p.tab, r.nama || r.kota || r.nama_layanan || r.nama_paket_standar || r.keterangan || r.id);
    return {};
  });
}

function masterUrut_(p) {
  var tab = tabKonten_(p.tab);
  if (p.tab === 'tarif' || p.tab === 'template') throw galat_('VALIDASI', 'Data ini tidak memakai urutan manual.');
  return kunci_(function () {
    var rows = DB.semua(tab).sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); });
    var i = rows.map(function (r) { return r.id; }).indexOf(p.id), j = i + (Number(p.arah) < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= rows.length) return {};
    var t = rows[i]; rows[i] = rows[j]; rows[j] = t;
    rows.forEach(function (r, n) { if (r.urutan !== n + 1) DB.ubah(tab, r.id, { urutan: n + 1 }); });
    return {};
  });
}

function pengaturanSimpan_(p) {
  var data = p.data || {}, T = NuaLogika.teks, g = {}, baru = {};
  var panjang = { profil_teks: 2000, syarat: 2000, hero_teks: 400, rekening: 500, wa_tpl_umum: 500, wa_tpl_paket: 500, wa_tpl_rental: 500, wa_tpl_bandara: 500 };
  Object.keys(data).forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(PENGATURAN_BAWAAN, k) || PENGATURAN_SISTEM.indexOf(k) >= 0) return;
    var v = T(data[k], panjang[k] || 300);
    if (k === 'nama_usaha' && !v) g[k] = 'Nama usaha wajib diisi.';
    if (k === 'nomor_wa' && v) { var n = NuaLogika.normalisasiWA(v); if (!n) g[k] = 'Nomor WhatsApp tidak sah. Contoh: 081234567890.'; else v = n; }
    if (k === 'url_situs' && v && !/^https:\/\/[^\s"'<>#?]+$/.test(v)) g[k] = 'Isi alamat lengkap diawali https:// tanpa tanda # atau ?.';
    if (/^awalan_/.test(k)) { v = v.toUpperCase(); if (!/^[A-Z0-9]{2,6}$/.test(v)) g[k] = '2–6 huruf/angka.'; }
    if (/^tpl_/.test(k)) { var m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(v); if (m) v = m[1]; if (v && !fileAda_(v)) g[k] = 'Dokumen template tidak bisa dibuka oleh akun pemilik.'; }
    if (k === 'logo_id' || k === 'banner_id') { v = idMedia_(v); if (!mediaSah_(v)) g[k] = 'Media tidak sah.'; }
    if (k === 'banner_fokus' && !/^\d{1,3}% \d{1,3}%$/.test(v)) v = '50% 50%';
    if (k === 'layanan_beranda') v = v.split(',').map(function (x) { return x.trim(); }).filter(function (x, i, a) { return ['paket', 'rental', 'bandara', 'galeri'].indexOf(x) >= 0 && a.indexOf(x) === i; }).join(',') || '-';
    if (k === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) g[k] = 'Email tidak sah.';
    baru[k] = v;
  });
  if (Object.keys(g).length) throw galat_('VALIDASI', g[Object.keys(g)[0]], g);
  return kunci_(function () {
    var s = pengaturan_(); Object.keys(baru).forEach(function (k) { s[k] = baru[k]; });
    var awalan = ['awalan_pesanan', 'awalan_penawaran', 'awalan_nota', 'awalan_internal', 'awalan_pengembalian'].map(function (k) { return s[k]; });
    if (awalan.some(function (a, i) { return awalan.indexOf(a) !== i; })) throw galat_('VALIDASI', 'Awalan nomor tidak boleh sama satu dengan lainnya.', { awalan_pesanan: 'Awalan harus berbeda-beda.' });
    Object.keys(baru).forEach(function (k) { simpanPengaturan_(k, baru[k]); });
    log_('ubah pengaturan', Object.keys(baru).join(', '));
    return {};
  });
}

function mediaUnggah_(p) {
  var mime = String(p.mime || ''), ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime];
  if (!ext) throw galat_('VALIDASI', 'Hanya foto JPG, PNG, atau WEBP. Video gunakan tautan YouTube/Drive.');
  var b64 = String(p.base64 || '');
  if (!b64 || b64.length > 5600000) throw galat_('VALIDASI', 'Ukuran foto maksimal 4 MB.');
  var bytes;
  try { bytes = Utilities.base64Decode(b64); } catch (e) { throw galat_('VALIDASI', 'Berkas rusak.'); }
  var a = bytes[0] & 255, b = bytes[1] & 255;
  var cocok = (ext === 'jpg' && a === 255 && b === 216) || (ext === 'png' && a === 137 && b === 80) || (ext === 'webp' && a === 82 && b === 73);
  if (!cocok) throw galat_('VALIDASI', 'Isi berkas tidak sesuai dengan jenis foto.');
  var folderId = pengaturan_().folder_media_id;
  if (!folderId) throw galat_('BELUM_SETUP', 'Folder Media Publik belum ada. Jalankan setupAppEnvironment.');
  var nama = namaAman_(String(p.nama || 'foto').replace(/\.[A-Za-z0-9]+$/, '')) || 'foto';
  var file = DriveApp.getFolderById(folderId).createFile(Utilities.newBlob(bytes, mime, nama + '-' + Date.now().toString(36) + '.' + ext));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  kunci_(function () { log_('unggah media', file.getName()); });
  return { id: file.getId(), url: urlMedia_(file.getId()) };
}

/* ===== Laporan.gs ===== */
/**
 * Dashboard & laporan.
 * Aturan: keuntungan usaha hanya dari versi yang DISETUJUI pada pesanan yang tidak dibatalkan.
 * Pesanan batal hanya menyumbang jumlah yang dipotong ("Pendapatan dari pembatalan").
 */
function dataKeuangan_() {
  var bayar = {}, batal = {};
  DB.semua('Pembayaran').forEach(function (b) { (bayar[b.id_pesanan] = bayar[b.id_pesanan] || []).push(b); });
  DB.semua('PembatalanPesanan').forEach(function (b) { batal[b.id_pesanan] = b; });
  return DB.cari('Pesanan', function (r) { return !r.dihapus; }).map(function (r) {
    var b = batal[r.id] || null, disetujui = !!r.versi_disetujui && !b && r.status_pesanan !== 'Dibatalkan';
    var ringkas = NuaLogika.ringkasBayar(bayar[r.id] || [], r.versi_disetujui ? r.total_tagihan : null, b);
    return {
      r: r, e: berlaku_(r), batal: b, pembayaran: bayar[r.id] || [], ringkas: ringkas,
      tagihan: disetujui ? (r.total_tagihan || 0) : null,
      hpp: disetujui ? (r.hpp_disetujui || 0) : null,
      untung: disetujui ? (r.total_tagihan || 0) - (r.hpp_disetujui || 0) : null,
      dipotong: b ? (b.total_dipotong || 0) : 0
    };
  });
}

function daftarBulan_(sampai, n) {
  var y = +sampai.slice(0, 4), m = +sampai.slice(5, 7), a = [];
  for (var i = n - 1; i >= 0; i--) { var x = m - 1 - i, yy = y + Math.floor(x / 12), mm = ((x % 12) + 12) % 12 + 1; a.push(yy + '-' + (mm < 10 ? '0' : '') + mm); }
  return a;
}
function rentangBulan_(dari, sampai) {
  var n = (+sampai.slice(0, 4) - +dari.slice(0, 4)) * 12 + (+sampai.slice(5, 7) - +dari.slice(5, 7)) + 1;
  return daftarBulan_(sampai, Math.max(1, Math.min(24, n)));
}

function dasborData_() {
  var data = dataKeuangan_(), hariIni = hariIni_();
  var status = {}; NuaLogika.STATUS_PESANAN.forEach(function (s) { status[s] = 0; });
  var bayarStatus = {}; NuaLogika.STATUS_BAYAR.forEach(function (s) { bayarStatus[s] = 0; });
  var o = { total_pesanan: data.length, disetujui: 0, nilai_disetujui: 0, untung_disetujui: 0, pendapatan_batal: 0, bersih_masuk: 0, sisa_tagihan: 0 };
  var bulan = daftarBulan_(hariIni, 6), perBulan = {}; bulan.forEach(function (b) { perBulan[b] = { bulan: b, pesanan: 0, bersih: 0 }; });
  var perhatian = [];
  data.forEach(function (x) {
    var r = x.r;
    status[r.status_pesanan] = (status[r.status_pesanan] || 0) + 1;
    bayarStatus[x.ringkas.status]++;
    if (x.tagihan !== null) { o.disetujui++; o.nilai_disetujui += x.tagihan; o.untung_disetujui += x.untung; o.sisa_tagihan += x.ringkas.sisa || 0; }
    o.pendapatan_batal += x.dipotong;
    o.bersih_masuk += x.ringkas.bersih;
    var bln = String(r.dibuat_pada).slice(0, 7); if (perBulan[bln]) perBulan[bln].pesanan++;
    x.pembayaran.forEach(function (b) { var k = String(b.tanggal).slice(0, 7); if (perBulan[k]) perBulan[k].bersih += b.jenis === 'pengembalian' ? -b.nominal : b.nominal; });
    function perlu(jenis, teks) { perhatian.push({ id: r.id, jenis: jenis, teks: teks, nama: x.e.nama_pelanggan, nomor: r.nomor_pesanan }); }
    if (x.batal && x.ringkas.refund_tertunda > 0) perlu('refund', 'Pengembalian ' + NuaLogika.rupiah(x.ringkas.refund_tertunda) + ' belum dicatat');
    if (!x.batal && x.ringkas.lebih_bayar > 0) perlu('lebih', 'Kelebihan bayar ' + NuaLogika.rupiah(x.ringkas.lebih_bayar));
    if (!x.batal && r.versi_disetujui && r.versi_aktif !== r.versi_disetujui) perlu('revisi', 'Revisi V' + r.versi_aktif + ' belum disetujui');
  });
  var urutBaru = data.slice().sort(function (a, b) { return a.r.diubah_pada < b.r.diubah_pada ? 1 : -1; });
  var berangkat = data.filter(function (x) { var s = x.r.status_pesanan; return x.e.tanggal_berangkat >= hariIni && (s === 'Disetujui' || s === 'Berjalan'); })
    .sort(function (a, b) { return a.e.tanggal_berangkat < b.e.tanggal_berangkat ? -1 : 1; });
  o.status = status; o.status_bayar = bayarStatus; o.bulanan = bulan.map(function (b) { return perBulan[b]; });
  o.terbaru = urutBaru.slice(0, 5).map(function (x) { return ringkasPesanan_(x.r); });
  o.berangkat = berangkat.slice(0, 4).map(function (x) { return ringkasPesanan_(x.r); });
  o.perhatian = perhatian.slice(0, 8);
  o.jumlah_perhatian = perhatian.length;
  return o;
}

function laporanData_(p) {
  var basis = p.basis === 'berangkat' ? 'tanggal_berangkat' : 'dibuat_pada';
  var dari = NuaLogika.tanggalSah(p.dari) ? p.dari : '', sampai = NuaLogika.tanggalSah(p.sampai) ? p.sampai : '';
  if (dari && sampai && dari > sampai) throw galat_('VALIDASI', 'Tanggal "dari" tidak boleh setelah tanggal "sampai".', { dari: 'Rentang terbalik.' });
  var q = String(p.q || '').toLowerCase().trim();
  var semua = dataKeuangan_();
  function cocokIdentitas(x) {
    var r = x.r;
    if (p.status && r.status_pesanan !== p.status) return false;
    if (p.bayar && x.ringkas.status !== p.bayar) return false;
    if (p.layanan && r.jenis_layanan !== p.layanan) return false;
    return !q || (x.e.nama_pelanggan + ' ' + r.nama_pelanggan + ' ' + r.nomor_pesanan).toLowerCase().indexOf(q) >= 0;
  }
  function dalam(t) { t = String(t || '').slice(0, 10); if (dari && (!t || t < dari)) return false; if (sampai && (!t || t > sampai)) return false; return true; }
  var saring = semua.filter(cocokIdentitas);
  var pilih = saring.filter(function (x) { return dalam(x.e[basis]); });
  var rows = pilih.map(function (x) {
    var r = x.r, e = x.e;
    return {
      id: r.id, nomor_pesanan: r.nomor_pesanan, dibuat: String(r.dibuat_pada).slice(0, 10), berangkat: e.tanggal_berangkat, nama: e.nama_pelanggan, layanan: r.jenis_layanan,
      peserta: e.jumlah_peserta, status_pesanan: r.status_pesanan, status_pembayaran: x.ringkas.status,
      penawaran: r.total_disepakati !== null ? r.total_disepakati : r.total_usulan,
      tagihan: x.tagihan, hpp: x.hpp, untung: x.untung, pendapatan_batal: x.batal ? x.dipotong : null,
      diterima: x.ringkas.diterima, dikembalikan: x.ringkas.dikembalikan, bersih: x.ringkas.bersih, sisa: x.tagihan === null ? null : x.ringkas.sisa
    };
  });
  var total = { pesanan: rows.length, disetujui: 0, penawaran: 0, tagihan: 0, hpp: 0, untung: 0, pendapatan_batal: 0, diterima: 0, dikembalikan: 0, bersih: 0, sisa: 0 };
  rows.forEach(function (x) {
    if (x.tagihan !== null) total.disetujui++;
    ['penawaran', 'tagihan', 'hpp', 'untung', 'pendapatan_batal', 'diterima', 'dikembalikan', 'bersih', 'sisa'].forEach(function (k) { if (k === 'penawaran' && x.status_pesanan === 'Dibatalkan') return; total[k] += x[k] || 0; });
  });
  // arus kas menurut TANGGAL PEMBAYARAN pada rentang yang sama
  var kas = { diterima: 0, dikembalikan: 0 }, daftarKas = [];
  saring.forEach(function (x) {
    x.pembayaran.forEach(function (b) {
      if (!dalam(b.tanggal)) return;
      if (b.jenis === 'pengembalian') kas.dikembalikan += b.nominal; else kas.diterima += b.nominal;
      daftarKas.push({ tanggal: b.tanggal, nomor: b.nomor_nota, jenis: b.jenis, metode: b.metode, nominal: b.nominal, nama: x.e.nama_pelanggan, nomor_pesanan: x.r.nomor_pesanan, id: x.r.id });
    });
  });
  daftarKas.sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : a.nomor < b.nomor ? 1 : -1; });
  kas.bersih = kas.diterima - kas.dikembalikan;
  // grafik per bulan
  var tanggal = rows.map(function (x) { return basis === 'tanggal_berangkat' ? x.berangkat : x.dibuat; }).filter(Boolean).concat(daftarKas.map(function (b) { return b.tanggal; })).sort();
  var akhir = (sampai || tanggal[tanggal.length - 1] || hariIni_()).slice(0, 10);
  var awal = (dari || tanggal[0] || akhir).slice(0, 10);
  var bulan = dari ? rentangBulan_(awal, akhir) : daftarBulan_(akhir, Math.max(6, Math.min(12, rentangBulan_(awal, akhir).length)));
  var m = {}; bulan.forEach(function (b) { m[b] = { bulan: b, pesanan: 0, penawaran: 0, untung: 0, bersih: 0 }; });
  rows.forEach(function (x) {
    var k = String(basis === 'tanggal_berangkat' ? x.berangkat : x.dibuat).slice(0, 7); if (!m[k]) return;
    m[k].pesanan++;
    if (x.status_pesanan !== 'Dibatalkan') m[k].penawaran += x.penawaran || 0;
    m[k].untung += x.untung || 0;
  });
  daftarKas.forEach(function (b) { var k = b.tanggal.slice(0, 7); if (m[k]) m[k].bersih += b.jenis === 'pengembalian' ? -b.nominal : b.nominal; });
  var komposisi = {}; NuaLogika.STATUS_BAYAR.forEach(function (s) { komposisi[s] = 0; }); rows.forEach(function (x) { komposisi[x.status_pembayaran]++; });
  var urut = ['dibuat', 'berangkat', 'nama', 'tagihan', 'untung', 'sisa'].indexOf(p.urut) >= 0 ? p.urut : 'dibuat', arah = p.arah === 'naik' ? 1 : -1;
  rows.sort(function (a, b) { var x = a[urut], y = b[urut]; if (x === null) x = ''; if (y === null) y = ''; if (typeof x === 'string' && typeof y === 'string') { x = x.toLowerCase(); y = y.toLowerCase(); } if (x === '' && y !== '') return 1; if (y === '' && x !== '') return -1; return x < y ? -arah : x > y ? arah : (a.nomor_pesanan < b.nomor_pesanan ? -arah : arah); });
  var terpotong = rows.length > 1000;
  return { rows: rows.slice(0, 1000), terpotong: terpotong, total: total, kas: kas, pembayaran: daftarKas.slice(0, 1000), bulanan: bulan.map(function (b) { return m[b]; }), komposisi_bayar: komposisi };
}

function logDaftar_(p) {
  var rows = DB.semua('LogAksi').sort(function (a, b) { return a.waktu < b.waktu ? 1 : a.waktu > b.waktu ? -1 : 0; });
  var per = 30, total = rows.length, halMaks = Math.max(1, Math.ceil(total / per)), hal = Math.min(halMaks, Math.max(1, Number(p.hal) || 1));
  return { rows: rows.slice((hal - 1) * per, hal * per), total: total, hal: hal, halaman: halMaks };
}

/* ===== Setup.gs ===== */
/**
 * Penyiapan otomatis. Jalankan setupAppEnvironment() SEKALI dari editor Apps Script.
 * Aman dijalankan berulang: data, rahasia, dan template yang sudah ada tidak ditimpa.
 */
function formatTab_(sh, tab) {
  var lebar = Math.max(1, sh.getLastColumn()), head = sh.getRange(1, 1, 1, lebar).getValues()[0].map(String);
  var tipe = {}; kolom_(tab).forEach(function (k) { tipe[k.n] = k.t; });
  var baris = sh.getMaxRows() - 1;
  if (baris < 1) return;
  head.forEach(function (h, i) { if (h) sh.getRange(2, i + 1, baris, 1).setNumberFormat(tipe[h] === 'n' ? '0' : '@'); });
}

function siapkanSpreadsheet_() {
  var id = prop_('SPREADSHEET_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { throw new Error('Spreadsheet database (ID ' + id + ') tidak bisa dibuka. Pulihkan dari Sampah, atau hapus Script Property SPREADSHEET_ID bila ingin membuat database baru.'); } }
  if (!ss) { ss = SpreadsheetApp.create('NUA Tour & Travel — Database'); setProp_('SPREADSHEET_ID', ss.getId()); }
  ss.setSpreadsheetTimeZone('Asia/Makassar');
  Object.keys(SKEMA).forEach(function (tab) {
    var sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
    var perlu = kolom_(tab).map(function (k) { return k.n; });
    var lebar = sh.getLastColumn(), head = lebar ? sh.getRange(1, 1, 1, lebar).getValues()[0].map(String) : [];
    var kurang = perlu.filter(function (n) { return head.indexOf(n) < 0; });
    if (kurang.length) {
      var total = head.length + kurang.length;
      if (total > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), total - sh.getMaxColumns());
      sh.getRange(1, head.length + 1, 1, kurang.length).setValues([kurang]);
    }
    sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#0F2A3D').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    formatTab_(sh, tab);
  });
  ss.getSheets().forEach(function (sh) { if (!SKEMA[sh.getName()] && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh); });
  return ss;
}

function folderSiap_(id, nama, induk) {
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  return induk ? induk.createFolder(nama) : DriveApp.createFolder(nama);
}

function siapkanFolder_(ss) {
  var s = pengaturan_();
  var akar = folderSiap_(prop_('ROOT_FOLDER_ID'), 'NUA Tour & Travel', null);
  var baru = akar.getId() !== prop_('ROOT_FOLDER_ID');
  setProp_('ROOT_FOLDER_ID', akar.getId());
  if (baru) { try { DriveApp.getFileById(ss.getId()).moveTo(akar); } catch (e) { } }
  var peta = { folder_media_id: 'Media Publik', folder_template_id: 'Template Dokumen', folder_dokumen_id: 'Dokumen Pesanan', folder_internal_id: 'Perhitungan Internal (Admin)' };
  var hasil = {};
  Object.keys(peta).forEach(function (k) { hasil[k] = folderSiap_(s[k], peta[k], akar).getId(); });
  return hasil;
}

/* ---------- template Google Docs bawaan ---------- */
function buatTemplat_(tipe, folder) {
  var judul = tipe === 'internal' ? 'Template - Perhitungan Internal' : tipe === 'penawaran' ? 'Template - Rencana Perjalanan & Penawaran' : 'Template - Nota Pembayaran';
  var doc = DocumentApp.create(judul), body = doc.getBody();
  body.setPageWidth(595.3).setPageHeight(841.9).setMarginTop(40).setMarginBottom(40).setMarginLeft(42).setMarginRight(42);
  var pertama = true;
  function baris(teks, o) {
    o = o || {};
    var p;
    if (pertama) { p = body.getParagraphs()[0]; p.setText(teks); }   // Paragraph.setText tidak mengembalikan nilai
    else p = body.appendParagraph(teks);
    pertama = false;
    p.setSpacingBefore(o.atas || 0); p.setSpacingAfter(o.bawah || 0);
    p.setAlignment(o.kanan ? DocumentApp.HorizontalAlignment.RIGHT : DocumentApp.HorizontalAlignment.LEFT);
    p.editAsText().setFontFamily(o.serif ? 'Playfair Display' : 'Plus Jakarta Sans').setFontSize(o.ukuran || 10).setBold(!!o.tebal).setItalic(!!o.miring).setForegroundColor(o.warna || WARNA_DOK.navy);
    return p;
  }
  baris('{{LOGO}}');
  baris('{{NAMA_USAHA}}', { ukuran: 20, tebal: true, serif: true });
  baris('{{TAGLINE}}', { ukuran: 9, miring: true, warna: '#8A6A2F' });
  baris('{{ALAMAT}}', { ukuran: 8.5, warna: WARNA_DOK.abu });
  baris('{{KONTAK}}', { ukuran: 8.5, warna: WARNA_DOK.abu });
  body.appendHorizontalRule();
  baris('{{JUDUL}}', { ukuran: 15, tebal: true, serif: true, atas: 6 });
  baris('Nomor {{NOMOR}}  ·  {{TANGGAL}}  ·  Pesanan {{NOMOR_PESANAN}} ({{VERSI}})', { ukuran: 9, warna: WARNA_DOK.abu, bawah: 8 });
  if (tipe === 'internal') {
    baris('RAHASIA — hanya untuk pemilik. Jangan diteruskan kepada pelanggan.', { ukuran: 9, tebal: true, warna: '#9B1C1C', bawah: 6 });
    ['{{BLOK_INFO}}', '{{BLOK_LAYANAN}}', '{{BLOK_RINGKASAN}}', '{{BLOK_CATATAN}}'].forEach(function (m) { baris(m); });
  } else if (tipe === 'penawaran') {
    baris('Kepada Yth. {{NAMA_PELANGGAN}}, berikut rencana perjalanan dan penawaran harga kami.', { bawah: 6 });
    ['{{BLOK_INFO}}', '{{BLOK_HOTEL}}', '{{BLOK_JADWAL}}', '{{BLOK_LAYANAN}}', '{{BLOK_RINGKASAN}}', '{{BLOK_CATATAN}}'].forEach(function (m) { baris(m); });
    baris('Syarat & Ketentuan', { ukuran: 11, tebal: true, atas: 12, bawah: 3 });
    baris('{{SYARAT}}', { ukuran: 9 });
    baris('Pembayaran: {{REKENING}}', { ukuran: 9, atas: 4 });
    baris('Hormat kami,', { atas: 18, bawah: 36, kanan: true });
    baris('{{TANDA_TANGAN}}', { tebal: true, kanan: true });
  } else {
    ['{{BLOK_INFO}}', '{{BLOK_RINGKASAN}}', '{{BLOK_TERBILANG}}'].forEach(function (m) { baris(m); });
    baris('Pembayaran: {{REKENING}}', { ukuran: 9, atas: 8 });
    baris('{{QR}}', { atas: 14 });
    baris('Pindai QR untuk memeriksa keaslian bukti ini. Kode: {{KODE_VERIFIKASI}}', { ukuran: 8, warna: WARNA_DOK.abu });
    baris('{{URL_VERIFIKASI}}', { ukuran: 7, warna: WARNA_DOK.abu });
    baris('Penerima,', { atas: 14, bawah: 36, kanan: true });
    baris('{{TANDA_TANGAN}}', { tebal: true, kanan: true });
  }
  var kaki = doc.addFooter().appendParagraph('{{NAMA_USAHA}} · {{NOMOR}}');
  kaki.editAsText().setFontSize(7.5).setForegroundColor(WARNA_DOK.abu);
  doc.saveAndClose();
  var file = DriveApp.getFileById(doc.getId());
  file.moveTo(folder);
  return doc.getId();
}

/* ---------- contoh isi awal ---------- */
function isiContoh_(tampilkanHarga) {
  function sisip(tab, rows) { rows.forEach(function (r) { DB.sisip(tab, r); }); }
  sisip('PaketTour', [
    { id: 'pak_contoh01', nama: 'Jogja Klasik Rombongan', jenis: 'Jalur Udara', deskripsi: 'Candi, keraton, dan kuliner Yogyakarta dalam alur santai yang cocok untuk keluarga besar maupun instansi.', contoh_rute: 'Makassar – Yogyakarta – Borobudur – Prambanan', media_id: 'assets/borobudur.svg', urutan: 1, status_tampil: true, detail: 'Keraton dan Malioboro\nCandi Borobudur dan Prambanan\nPantai Gunungkidul\nHotel, makan, dan kendaraan diatur sesuai rombongan', fokus: '50% 60%' },
    { id: 'pak_contoh02', nama: 'Overland Surabaya – Jogja', jenis: 'Kapal + Darat', deskripsi: 'Perjalanan darat dari Surabaya melewati Semarang dan Solo sebelum menetap di Yogyakarta.', contoh_rute: 'Surabaya – Semarang – Solo – Yogyakarta', media_id: 'assets/jalan.svg', urutan: 2, status_tampil: true, detail: 'Penjemputan di pelabuhan\nKota Lama Semarang\nMenginap di Solo\nBelanja batik dan wisata Yogyakarta', fokus: '50% 55%' },
    { id: 'pak_contoh03', nama: 'Dieng & Wonosobo', jenis: 'Alam Pegunungan', deskripsi: 'Udara sejuk dataran tinggi: telaga, kawah, dan matahari terbit.', contoh_rute: 'Yogyakarta – Wonosobo – Dieng', media_id: 'assets/dieng.svg', urutan: 3, status_tampil: true, detail: 'Matahari terbit Sikunir\nTelaga Warna\nKompleks Candi Arjuna', fokus: '50% 50%' }
  ]);
  sisip('Armada', [
    { id: 'arm_contoh01', nama: 'Toyota Avanza', kapasitas: 6, foto_id: 'assets/mpv.svg', urutan: 1, status_tampil: true, fokus: '50% 50%' },
    { id: 'arm_contoh02', nama: 'Toyota Innova Reborn', kapasitas: 7, foto_id: 'assets/mpv-gelap.svg', urutan: 2, status_tampil: true, fokus: '50% 50%' },
    { id: 'arm_contoh03', nama: 'Toyota HiAce Commuter', kapasitas: 14, foto_id: 'assets/van.svg', urutan: 3, status_tampil: true, fokus: '50% 50%' }
  ]);
  sisip('KotaRental', [{ id: 'kot_contoh01', kota: 'Yogyakarta', status_tampil: true, urutan: 1 }, { id: 'kot_contoh02', kota: 'Makassar', status_tampil: true, urutan: 2 }]);
  var tarif = [], harga = { arm_contoh01: [550000, 350000], arm_contoh02: [850000, 600000], arm_contoh03: [1500000, 1200000] }, n = 0;
  Object.keys(harga).forEach(function (a) {
    ['kot_contoh01', 'kot_contoh02'].forEach(function (k) {
      NuaLogika.OPSI_SOPIR.forEach(function (o, i) {
        var t = harga[a][i] + (k === 'kot_contoh02' ? 50000 : 0);
        tarif.push({ id: 'tar_contoh' + (++n < 10 ? '0' : '') + n, id_armada: a, id_kota: k, opsi: o, tarif_per_hari: t, modal_per_hari: Math.round(t * 0.8 / 5000) * 5000, status_tampil: !!tampilkanHarga });
      });
    });
  });
  sisip('TarifRental', tarif);
  sisip('Bandara', [
    { id: 'ban_contoh01', nama_layanan: 'Bandara YIA ↔ Kota Yogyakarta', deskripsi: 'Penjemputan atau pengantaran Bandara Internasional Yogyakarta ke hotel di dalam kota.', tarif: 350000, modal: 275000, status_tampil: !!tampilkanHarga, urutan: 1 },
    { id: 'ban_contoh02', nama_layanan: 'Bandara Sultan Hasanuddin ↔ Makassar', deskripsi: 'Penjemputan atau pengantaran bandara ke alamat di Kota Makassar.', tarif: 200000, modal: 150000, status_tampil: !!tampilkanHarga, urutan: 2 }
  ]);
  sisip('Dokumentasi', [['borobudur', 'Pagi di Borobudur'], ['dieng', 'Dataran tinggi Dieng'], ['pantai', 'Pantai selatan Yogyakarta'], ['jalan', 'Perjalanan darat lintas kota'], ['keraton', 'Sudut kota budaya']].map(function (g, i) {
    return { id: 'gal_contoh0' + (i + 1), tipe: 'foto', file_id: 'assets/' + g[0] + '.svg', url: '', keterangan: g[1] + ' (ilustrasi)', urutan: i + 1, status_tampil: !!tampilkanHarga };
  }));
  var k = function (kategori, nama, dasar, modal, jual, lain) { var o = { kategori: kategori, nama: nama, dasar: dasar, pengali: 1, jumlah_manual: false, jumlah: 0, kapasitas: 0, modal: modal, jual: jual }; if (lain) Object.keys(lain).forEach(function (x) { o[x] = lain[x]; }); return o; };
  var j = function (h, jam, kota, kegiatan) { return { hari_ke: h, tanggal: '', jam: jam, zona: NuaLogika.zonaKota(kota) || 'WIB', zona_manual: false, kota: kota, kegiatan: kegiatan }; };
  sisip('TemplatePaket', [{
    id: 'tem_contoh01', nama_paket_standar: 'Jogja Klasik 10 Orang (contoh)', jumlah_peserta_dasar: 10, durasi: '4 hari 3 malam', hari: 4, malam: 3, jalur: 'udara', rute: 'Makassar – Yogyakarta – Borobudur – Prambanan',
    hotel: [{ kota: 'Yogyakarta', nama_hotel: 'Hotel bintang 3 area Malioboro', jeda_malam: 0, malam: 3, isi_per_kamar: 2, kamar_manual: false, jumlah_kamar: 0, modal: 400000, jual: 475000 }],
    komponen: [
      k('Transportasi', 'Tiket pesawat pulang pergi', 'peserta', 2100000, 2300000),
      k('Kendaraan', 'Sewa HiAce + sopir + BBM', 'unit_hari', 1300000, 1600000, { kapasitas: 14 }),
      k('Makan', 'Makan (3 kali sehari)', 'peserta', 40000, 50000, { pengali: 10 }),
      k('Tiket Wisata', 'Tiket masuk destinasi', 'peserta', 200000, 250000),
      k('Pemandu', 'Pemandu wisata', 'hari', 300000, 400000),
      k('Dokumentasi', 'Dokumentasi foto dan video', 'paket', 500000, 750000)
    ],
    jadwal: [
      j(1, '07:00', 'Makassar', 'Berkumpul di Bandara Sultan Hasanuddin'), j(1, '10:30', 'Yogyakarta', 'Tiba di YIA, penjemputan, makan siang'), j(1, '14:00', 'Yogyakarta', 'Check-in hotel lalu jalan sore di Malioboro'),
      j(2, '05:00', 'Magelang', 'Candi Borobudur'), j(2, '13:00', 'Yogyakarta', 'Keraton dan Taman Sari'),
      j(3, '09:00', 'Yogyakarta', 'Candi Prambanan'), j(3, '15:00', 'Gunungkidul', 'Pantai selatan dan matahari terbenam'),
      j(4, '09:00', 'Yogyakarta', 'Belanja oleh-oleh dan menuju bandara'), j(4, '13:00', 'Yogyakarta', 'Penerbangan kembali ke Makassar')
    ]
  }]);
}

function pasangPemicu_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'hangatkan') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hangatkan').timeBased().everyMinutes(10).create();
}

function setupAppEnvironment() {
  resetMemo_();
  Logger.log('🚀 Menyiapkan NUA Tour & Travel…');
  secret_();
  var ss = siapkanSpreadsheet_();
  _SS = ss;
  bersihkanCache();
  var folder = kunci_(function () { _SS = ss; return siapkanFolder_(ss); });
  kunci_(function () {
    _SS = ss;
    var ada = {}; DB.semua('Pengaturan').forEach(function (r) { ada[r.kunci] = true; });
    Object.keys(PENGATURAN_BAWAAN).forEach(function (k) { if (!ada[k]) simpanPengaturan_(k, PENGATURAN_BAWAAN[k]); });
    Object.keys(folder).forEach(function (k) { simpanPengaturan_(k, folder[k]); });
  });
  var s = pengaturan_(), tpl = {}, dirTpl = DriveApp.getFolderById(folder.folder_template_id);
  [['internal', 'tpl_internal_id'], ['penawaran', 'tpl_penawaran_id'], ['nota', 'tpl_nota_id']].forEach(function (x) {
    if (!fileAda_(s[x[1]])) { tpl[x[1]] = buatTemplat_(x[0], dirTpl); Logger.log('📄 Template ' + x[0] + ' dibuat.'); }
  });
  if (Object.keys(tpl).length) kunci_(function () { Object.keys(tpl).forEach(function (k) { simpanPengaturan_(k, tpl[k]); }); });
  if (!prop_('SUDAH_CONTOH')) {
    kunci_(function () { if (!DB.semua('PaketTour').length && !DB.semua('Armada').length && !DB.semua('Pesanan').length) isiContoh_(false); });
    setProp_('SUDAH_CONTOH', '1');
  }
  if (!prop_('ADMIN_HASH')) {
    var sandi = sandiAcak_(); simpanSandi_(sandi);
    Logger.log('🔐 SANDI ADMIN (hanya tampil sekali — catat sekarang): ' + sandi);
  } else Logger.log('🔐 Sandi admin sudah ada (tidak diubah). Lupa sandi? Jalankan resetSandiAdmin.');
  try { pasangPemicu_(); } catch (e) { Logger.log('⚠️ Pemicu belum terpasang: ' + e.message); }
  Logger.log('📊 Database: ' + ss.getUrl());
  Logger.log('✅ Setup selesai. Lanjutkan: Deploy → New deployment → Web app.');
}

/* ===== Migrasi.gs ===== */
/**
 * Migrasi & sinkronisasi database (pola gas-migrasi-database).
 * - perbaruiSkema()      : melengkapi tab/kolom baru tanpa mengubah data.
 * - pindaiMigrasi()      : simulasi (tidak menulis apa pun) impor dari spreadsheet lama.
 * - jalankanMigrasi()    : upsert idempoten berdasarkan kolom kunci; aman diulang (delta sync).
 * Spreadsheet sumber HANYA dibaca. Isi Script Property MIGRASI_SUMBER_ID dengan ID spreadsheet lama.
 */
function perbaruiSkema() {
  resetMemo_();
  siapkanSpreadsheet_();
  bersihkanCache();
  Logger.log('✅ Skema sudah lengkap.');
}

function pindaiMigrasi() { return migrasi_(true); }
function jalankanMigrasi() { return migrasi_(false); }

function bukaSumber_() {
  var v = prop_('MIGRASI_SUMBER_ID');
  if (!v) throw new Error('Isi dulu Script Property MIGRASI_SUMBER_ID (ID atau tautan spreadsheet lama).');
  var m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(v), id = m ? m[1] : String(v).trim();
  if (id === prop_('SPREADSHEET_ID')) throw new Error('MIGRASI_SUMBER_ID menunjuk database aplikasi ini sendiri. Isi dengan spreadsheet LAMA.');
  return SpreadsheetApp.openById(id);
}

function migrasi_(simulasi) {
  resetMemo_();
  var sumber = bukaSumber_(), laporan = {};
  var kerja = function () {
    Object.keys(SKEMA).forEach(function (tab) {
      if (tab === 'LogAksi') return;
      var sh = sumber.getSheetByName(tab);
      if (!sh || sh.getLastRow() < 2) return;
      var nilai = sh.getDataRange().getValues(), head = nilai[0].map(String);
      var kolom = kolom_(tab), kunci = kolom[0].n, res = laporan[tab] = { tambah: 0, perbarui: 0, lewati: 0 }, sudah = {};
      nilai.slice(1).forEach(function (r) {
        var o = {};
        kolom.forEach(function (k) { var i = head.indexOf(k.n); if (i >= 0) o[k.n] = bacaSel_(k.t, r[i]); });
        var id = o[kunci];
        if (!id || sudah[id]) { if (r.join('') !== '') res.lewati++; return; }
        sudah[id] = true;
        var lama = DB.ambil(tab, id);
        // ID folder/template & penghitung nomor milik aplikasi baru tidak boleh dimundurkan oleh data lama
        if (tab === 'Pengaturan' && (PENGATURAN_SISTEM.indexOf(id) >= 0 || /^tpl_/.test(id))) { res.lewati++; return; }
        if (tab === 'Sistem' && lama && Number(lama.nilai) >= Number(o.nilai)) { res.lewati++; return; }
        if (!lama) { res.tambah++; if (!simulasi) DB.sisip(tab, o); return; }
        // data di aplikasi baru yang lebih mutakhir dipertahankan
        if (lama.rev !== undefined && Number(lama.rev || 0) > Number(o.rev || 0)) { res.lewati++; return; }
        var beda = {}; Object.keys(o).forEach(function (k) { if (o[k] !== '' && o[k] !== null && NuaLogika.stabil(o[k]) !== NuaLogika.stabil(lama[k])) beda[k] = o[k]; });
        if (!Object.keys(beda).length) { res.lewati++; return; }
        res.perbarui++; if (!simulasi) DB.ubah(tab, id, beda);
      });
    });
  };
  if (simulasi) kerja(); else kunci_(kerja);
  Logger.log((simulasi ? '🔎 SIMULASI (tidak ada yang ditulis)\n' : '✅ MIGRASI selesai\n') + JSON.stringify(laporan, null, 2));
  return laporan;
}

/* ---------- Mode Demo: penyiapan, data contoh, penyimpanan lokal ---------- */
var KUNCI_SIMPAN = 'nua.demo.state', SANDI_DEMO = 'demo-nua-2026';

function mentah_(badan) { return JSON.parse(doPost({ postData: { contents: JSON.stringify(badan) } }).getContent()); }

function contohPesanan_() {
  var token = '';
  function ok(action, payload) {
    var r = mentah_({ action: action, token: token, payload: payload || {} });
    if (!r.ok) throw new Error('Data contoh gagal pada ' + action + ': ' + r.error.message);
    if (r.data && r.data.token) token = r.data.token;
    return r.data;
  }
  ok('auth.login', { sandi: SANDI_DEMO });
  var hariIni = Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd');
  function nanti(n) { return NuaLogika.tambahHari(hariIni, n); }
  var master = ok('master.daftar'), tpl = master.template[0], n = 0;
  function kunci() { return 'contoh' + (++n); }
  function tour(nama, wa, berangkat, sepakatPerOrang, lain) {
    var isi = {
      jenis_layanan: 'tour', nama_pelanggan: nama, no_wa: wa, jumlah_peserta: tpl.jumlah_peserta_dasar, tanggal_berangkat: nanti(berangkat),
      hari: tpl.hari, malam: tpl.malam, jalur: tpl.jalur, rute: tpl.rute,
      hotel: NuaLogika.salin(tpl.hotel), komponen: NuaLogika.salin(tpl.komponen), jadwal: NuaLogika.salin(tpl.jadwal)
    };
    if (lain) Object.keys(lain).forEach(function (k) { isi[k] = lain[k]; });
    var k = NuaLogika.hitung(NuaLogika.normalisasiIsi(isi).isi);
    if (sepakatPerOrang) isi.harga_sepakat = Math.round(k.usulan_per_orang * sepakatPerOrang / 5000) * 5000;
    return ok('pesanan.simpan', { isi: isi, kunci: kunci(), abaikanPeringatan: true });
  }
  function setujui(r) { return ok('pesanan.setujui', { id: r.pesanan.id, versi: r.pesanan.versi_aktif, rev: r.pesanan.rev }); }
  function bayar(r, jenis, nominal) { return ok('bayar.catat', { id: r.pesanan.id, jenis: jenis, nominal: nominal, tanggal: hariIni, metode: 'Transfer Bank', kunci: kunci() }); }

  // 1. disetujui, sudah DP, punya penawaran & nota
  var a = tour('Ibu Rahma (contoh)', '6280000000001', 38, 0.98);
  a = ok('dokumen.buat', { id: a.pesanan.id, tipe: 'penawaran', situs: '' });
  a = setujui(a);
  a = bayar(a, 'DP', Math.round(a.tagihan.total_tagihan * 0.3 / 100000) * 100000);
  ok('dokumen.buat', { id: a.pesanan.id, tipe: 'nota', idPembayaran: a.id_pembayaran, situs: '' });
  // 2. penawaran terkirim, masih negosiasi
  var b = tour('SMA Harapan Bangsa (contoh)', '6280000000002', 61, 0.95);
  ok('dokumen.buat', { id: b.pesanan.id, tipe: 'penawaran', situs: '' });
  // 3. draf baru tanpa harga sepakat
  tour('Keluarga Pak Andi (contoh)', '6280000000003', 80, 0);
  // 4. rental disetujui & lunas
  var t = master.tarif.filter(function (x) { return x.opsi === 'dengan sopir'; })[0];
  var arm = master.armada.filter(function (x) { return x.id === t.id_armada; })[0];
  var kota = master.kota.filter(function (x) { return x.id === t.id_kota; })[0];
  var r = ok('pesanan.simpan', {
    isi: { jenis_layanan: 'rental', nama_pelanggan: 'CV Sinar Timur (contoh)', no_wa: '6280000000004', jumlah_peserta: 5, detail: { id_armada: arm.id, nama_armada: arm.nama, kapasitas: arm.kapasitas, kota: kota.kota, opsi_sopir: t.opsi, tanggal_mulai: nanti(9), durasi_hari: 3, unit: 1, modal: t.modal_per_hari, jual: t.tarif_per_hari }, komponen: [], harga_sepakat: t.tarif_per_hari * 3 },
    kunci: kunci(), abaikanPeringatan: true
  });
  r = setujui(r); bayar(r, 'pelunasan', r.tagihan.total_tagihan);
  // 5. antar-jemput yang dibatalkan dengan potongan
  var ban = master.bandara[0];
  var c = ok('pesanan.simpan', {
    isi: { jenis_layanan: 'antar-jemput', nama_pelanggan: 'Bapak Yusuf (contoh)', no_wa: '6280000000005', jumlah_peserta: 4, detail: { id_bandara: ban.id, nama_layanan: ban.nama_layanan, titik_tujuan: 'Hotel di kawasan Malioboro', tanggal: nanti(5), jam: '14:00', zona: 'WIB', unit: 1, modal: ban.modal, jual: ban.tarif }, komponen: [], harga_sepakat: ban.tarif },
    kunci: kunci(), abaikanPeringatan: true
  });
  c = setujui(c); c = bayar(c, 'DP', 150000);
  ok('pesanan.batalkan', { id: c.pesanan.id, rev: c.pesanan.rev, tanggal: hariIni, dipotong: 50000, alasan: 'Biaya pemesanan', catatRefund: true, metode: 'Transfer Bank', kunci: kunci() });
}

function siapkanDemo_() {
  resetMemo_();
  setProp_('SUDAH_CONTOH', '1');
  setupAppEnvironment();
  resetMemo_();
  kunci_(function () {
    isiContoh_(true);
    simpanPengaturan_('nomor_wa', '6280000000000');
    simpanPengaturan_('rekening', 'Bank Contoh 000-000-000 a.n. NUA (contoh)');
  });
  simpanSandi_(SANDI_DEMO);
  contohPesanan_();
  resetMemo_();
  kunci_(function () { cabutSesi_(); });
}

/* Berkas yang diunggah di Mode Demo tidak ada di Google Drive: tampilkan langsung dari memori. */
function gantiMedia_(o, berkas) {
  if (typeof o === 'string') {
    var m = /^https:\/\/drive\.google\.com\/thumbnail\?id=(sim[a-z0-9]+)&sz=w\d+$/.exec(o);
    var f = m && berkas[m[1]];
    return f && f.b64 ? 'data:' + f.jenis + ';base64,' + f.b64 : o;
  }
  if (Array.isArray(o)) return o.map(function (x) { return gantiMedia_(x, berkas); });
  if (o && typeof o === 'object') { var h = {}; Object.keys(o).forEach(function (k) { h[k] = gantiMedia_(o[k], berkas); }); return h; }
  return o;
}

var sudahPeringatan = false;
function simpanKeadaan_() {
  try { window.localStorage.setItem(KUNCI_SIMPAN, JSON.stringify({ v: VERSI_DEMO, s: sim.state() })); }
  catch (e) {
    try { window.localStorage.removeItem(KUNCI_SIMPAN); } catch (x) { }
    if (!sudahPeringatan) { sudahPeringatan = true; window.console.warn('Mode Demo: penyimpanan peramban penuh atau diblokir. Data demo hanya bertahan sampai halaman ditutup.'); }
  }
}

if (!pulih) { siapkanDemo_(); simpanKeadaan_(); }
/* dua tab Mode Demo memakai data yang sama */
window.addEventListener('storage', function (e) {
  if (e.key !== KUNCI_SIMPAN || !e.newValue) return;
  try { var d = JSON.parse(e.newValue); if (d.v === VERSI_DEMO) sim.muatState(d.s); } catch (x) { }
});

return {
  get sandi() { resetMemo_(); return cekSandi_(SANDI_DEMO) ? SANDI_DEMO : ''; },
  kirim: function (badan) {
    var tulis = badan.action !== 'batch' && !!(aksi_(badan.action) || {}).tulis;
    var res = mentah_(badan);
    if (tulis) simpanKeadaan_();
    return gantiMedia_(res, sim.state().files);
  },
  reset: function () { try { window.localStorage.removeItem(KUNCI_SIMPAN); } catch (e) { } }
};
};
