export type SshKategori =
  | 'Penginapan & Akomodasi'
  | 'Transportasi & Sewa Kendaraan'
  | 'Diklat, Bimtek & Perjalanan'
  | 'Honorarium Pendidikan & Kegiatan'
  | 'Makan Minum & Rapat'
  | 'Sewa Ruang & Pengiriman';

export interface SshItem {
  id: string;
  kategori: SshKategori;
  rekening: string;
  uraian: string;
  satuan: string;
  harga: number;
  sumber: string;
}

export const SSH_PDF_PATH =
  '/assets/aistudio/SHS_TA._2027_Nomor_100.3.3.1.541a.BAKUDA.2026_ttg_Perubahan_Atas_Kepgub_Nomor_100.3.3.1.276.BAKUDA.2026_17712902.pdf';

export const SSH_KATEGORI_LIST: SshKategori[] = [
  'Penginapan & Akomodasi',
  'Transportasi & Sewa Kendaraan',
  'Diklat, Bimtek & Perjalanan',
  'Honorarium Pendidikan & Kegiatan',
  'Makan Minum & Rapat',
  'Sewa Ruang & Pengiriman',
];

export const SSH_PROVINSI_BABEL_ITEMS: SshItem[] = [
  // Penginapan & Akomodasi (Hal. 32 & 92)
  {
    id: 'ssh-htl-js',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Beban Sewa Hotel',
    uraian: 'Sewa Kamar Hotel (Junior Suite)',
    satuan: 'Orang / Hari',
    harga: 4500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-htl-dlx',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Beban Sewa Hotel',
    uraian: 'Sewa Kamar Hotel (Deluxe)',
    satuan: 'Orang / Hari',
    harga: 2500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-htl-sup',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Beban Sewa Hotel',
    uraian: 'Sewa Kamar Hotel Superior',
    satuan: 'Orang / Hari',
    harga: 2000000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-htl-std',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Beban Sewa Hotel',
    uraian: 'Sewa Kamar Hotel Standart',
    satuan: 'Orang / Hari',
    harga: 1400000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-htl-nonvip',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Beban Sewa Hotel',
    uraian: 'Sewa Kamar Tamu Non VIP',
    satuan: 'Hari',
    harga: 600000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-homestay-1',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Beban Sewa Hotel',
    uraian: 'Belanja Sewa Homestay (Kategori A)',
    satuan: 'Orang / Hari',
    harga: 450000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-asrama-umum',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Beban Sewa Asrama',
    uraian: 'Belanja Sewa Asrama',
    satuan: 'OH',
    harga: 300000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-asrama-bkpsdmd',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Belanja Sewa Asrama',
    uraian: 'Asrama BKPSDMD Prov. Kep. Babel (Kamar 2 TT, AC)',
    satuan: 'Per Hari',
    harga: 200000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 92',
  },
  {
    id: 'ssh-balatkop-kamar',
    kategori: 'Penginapan & Akomodasi',
    rekening: 'Belanja Sewa Bangunan Gedung',
    uraian: 'Sewa Kamar Balatkop',
    satuan: 'OH',
    harga: 75000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },

  // Transportasi & Sewa Kendaraan (Hal. 17, 29, 32, 91, 92)
  {
    id: 'ssh-tr-minibus-harian',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Kendaraan Penumpang',
    uraian: 'Sewa Kendaraan Minibus (Harian)',
    satuan: 'Hari',
    harga: 700000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 29',
  },
  {
    id: 'ssh-tr-minibus-std',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Kendaraan Penumpang',
    uraian: 'Sewa Kendaraan Minibus (Standar)',
    satuan: 'Hari',
    harga: 1100000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 29',
  },
  {
    id: 'ssh-tr-minibus-bsr',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Kendaraan Penumpang',
    uraian: 'Sewa Kendaraan Minibus Besar / Bus Kecil',
    satuan: 'Hari',
    harga: 1500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 29',
  },
  {
    id: 'ssh-tr-minibus-vip',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Kendaraan Penumpang',
    uraian: 'Sewa Mini Bus VIP',
    satuan: 'Hari',
    harga: 2000000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 29',
  },
  {
    id: 'ssh-tr-darat-mewah',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Kendaraan Penumpang',
    uraian: 'Sewa Sarana Mobilitas Darat Mewah',
    satuan: 'Hari',
    harga: 2500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 29',
  },
  {
    id: 'ssh-tr-bus-sedang',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Kendaraan Penumpang',
    uraian: 'Sewa Bus Sedang',
    satuan: 'Hari',
    harga: 3000000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 29',
  },
  {
    id: 'ssh-tr-bus-besar',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Kendaraan Penumpang',
    uraian: 'Sewa Bus Besar',
    satuan: 'Hari',
    harga: 5000000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 29',
  },
  {
    id: 'ssh-tr-parkir-tj',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Jasa Jalan/Tol',
    uraian: 'Parkir Kendaraan Bandara H.A.S. Hanandjoeddin',
    satuan: 'Bulan',
    harga: 150000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 17',
  },
  {
    id: 'ssh-tr-pass-bdr-pgk',
    kategori: 'Transportasi & Sewa Kendaraan',
    rekening: 'Beban Sewa Bangunan Parkir',
    uraian: 'Akses Bandara (Pass Bandara Depati Amir)',
    satuan: 'Orang',
    harga: 1000000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },

  // Diklat, Bimtek & Perjalanan (Hal. 72, 85, 90, 94, 95)
  {
    id: 'ssh-pd-dalam-jkt',
    kategori: 'Diklat, Bimtek & Perjalanan',
    rekening: 'Beban Perjalanan Dinas Dalam Kota',
    uraian: 'Belanja Perjalanan Dinas Dalam Kota (DKI Jakarta)',
    satuan: 'Orang / Hari',
    harga: 210000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 72',
  },
  {
    id: 'ssh-pd-diklat-500',
    kategori: 'Diklat, Bimtek & Perjalanan',
    rekening: 'Beban Kursus Singkat/Pelatihan',
    uraian: 'Diklat / Pelatihan / Sosialisasi / Bimtek (Dasar)',
    satuan: 'Orang',
    harga: 500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 94',
  },
  {
    id: 'ssh-pd-diklat-1500',
    kategori: 'Diklat, Bimtek & Perjalanan',
    rekening: 'Beban Kursus Singkat/Pelatihan',
    uraian: 'Diklat / Pelatihan / Sosialisasi / Bimtek (Menengah)',
    satuan: 'Orang',
    harga: 1500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 94',
  },
  {
    id: 'ssh-pd-diklat-3600',
    kategori: 'Diklat, Bimtek & Perjalanan',
    rekening: 'Beban Kursus Singkat/Pelatihan',
    uraian: 'Belanja Kursus-Kursus Singkat / Pelatihan',
    satuan: 'Orang',
    harga: 3600000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 94',
  },
  {
    id: 'ssh-pd-bimtek-5000',
    kategori: 'Diklat, Bimtek & Perjalanan',
    rekening: 'Beban Bimbingan Teknis',
    uraian: 'Belanja Jasa Kontribusi Diklat / Bimtek / Seminar',
    satuan: 'Orang',
    harga: 5000000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 95',
  },
  {
    id: 'ssh-pd-uji-dinas',
    kategori: 'Diklat, Bimtek & Perjalanan',
    rekening: 'Belanja Jasa Kontribusi Asosiasi',
    uraian: 'Biaya Kontribusi Ujian Dinas / Kenaikan Pangkat',
    satuan: 'Orang',
    harga: 150000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 90',
  },
  {
    id: 'ssh-pd-paskibraka',
    kategori: 'Diklat, Bimtek & Perjalanan',
    rekening: 'Belanja Penghargaan Prestasi',
    uraian: 'Uang Harian Diklat Paskibraka / Pengawal',
    satuan: 'Orang / Hari',
    harga: 120000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 85',
  },

  // Honorarium Pendidikan & Kegiatan (Hal. 11, 14, 91)
  {
    id: 'ssh-hon-narsum-es2',
    kategori: 'Honorarium Pendidikan & Kegiatan',
    rekening: 'Beban Honorarium Narasumber',
    uraian: 'Honorarium Narasumber / Pembahas Eselon II (Internal PD)',
    satuan: 'Orang / Jam',
    harga: 450000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 91',
  },
  {
    id: 'ssh-hon-narsum-es3',
    kategori: 'Honorarium Pendidikan & Kegiatan',
    rekening: 'Beban Honorarium Narasumber',
    uraian: 'Honorarium Narasumber / Pembahas Eselon III (Internal PD)',
    satuan: 'Orang / Jam',
    harga: 420000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 91',
  },
  {
    id: 'ssh-hon-osn',
    kategori: 'Honorarium Pendidikan & Kegiatan',
    rekening: 'Beban Honorarium Penyelenggara Ujian',
    uraian: 'Pengawas / Proktor / Teknisi Ujian Kegiatan OSN',
    satuan: 'Orang / Hari',
    harga: 400000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 11',
  },
  {
    id: 'ssh-hon-cat',
    kategori: 'Honorarium Pendidikan & Kegiatan',
    rekening: 'Beban Honorarium Penyelenggara Ujian',
    uraian: 'Honorarium Penyelenggara / Pengawas Ujian CAT',
    satuan: 'Orang / Hari',
    harga: 270000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 11',
  },
  {
    id: 'ssh-hon-juri-fls3n',
    kategori: 'Honorarium Pendidikan & Kegiatan',
    rekening: 'Beban Jasa Juri Perlombaan',
    uraian: 'Juri Daerah Kegiatan FLS3N dan O2SN',
    satuan: 'Orang / Hari',
    harga: 600000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 14',
  },
  {
    id: 'ssh-hon-lo-fls3n',
    kategori: 'Honorarium Pendidikan & Kegiatan',
    rekening: 'Beban Jasa Juri Perlombaan',
    uraian: 'Liaison Officer (LO) Kegiatan FLS3N dan O2SN',
    satuan: 'Orang / Hari',
    harga: 400000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 14',
  },

  // Makan Minum & Rapat (Hal. 9)
  {
    id: 'ssh-mm-kdh',
    kategori: 'Makan Minum & Rapat',
    rekening: 'Beban Makanan dan Minuman Jamuan',
    uraian: 'Makan dan Minum Pertemuan Koordinasi Tingkat KDH / Eselon I',
    satuan: 'OK',
    harga: 110000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 9',
  },
  {
    id: 'ssh-mm-kdh-snack',
    kategori: 'Makan Minum & Rapat',
    rekening: 'Beban Makanan dan Minuman Jamuan',
    uraian: 'Snack Pertemuan Koordinasi Tingkat KDH / Eselon I',
    satuan: 'OK',
    harga: 49000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 9',
  },
  {
    id: 'ssh-mm-biasa',
    kategori: 'Makan Minum & Rapat',
    rekening: 'Beban Makanan dan Minuman Jamuan',
    uraian: 'Makan dan Minum Rapat atau Pertemuan Biasa',
    satuan: 'OK',
    harga: 44000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 9',
  },
  {
    id: 'ssh-mm-biasa-snack',
    kategori: 'Makan Minum & Rapat',
    rekening: 'Beban Makanan dan Minuman Jamuan',
    uraian: 'Snack Rapat atau Pertemuan Biasa',
    satuan: 'OK',
    harga: 19000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 9',
  },
  {
    id: 'ssh-mm-lapangan',
    kategori: 'Makan Minum & Rapat',
    rekening: 'Beban Makanan dan Minuman Lapangan',
    uraian: 'Makan dan Minum Aktivitas Lapangan',
    satuan: 'OK',
    harga: 35000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 9',
  },
  {
    id: 'ssh-mm-lapangan-snack',
    kategori: 'Makan Minum & Rapat',
    rekening: 'Beban Makanan dan Minuman Lapangan',
    uraian: 'Snack Aktivitas Lapangan',
    satuan: 'OK',
    harga: 15000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 9',
  },

  // Sewa Ruang & Pengiriman (Hal. 26, 32, 92)
  {
    id: 'ssh-rg-kelas-bkpsdmd',
    kategori: 'Sewa Ruang & Pengiriman',
    rekening: 'Belanja Sewa Gedung Pertemuan',
    uraian: 'Sewa Ruang Kelas BKPSDMD Prov. Kep. Babel (30–40 orang)',
    satuan: 'Per Hari',
    harga: 500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 92',
  },
  {
    id: 'ssh-rg-natar-praja',
    kategori: 'Sewa Ruang & Pengiriman',
    rekening: 'Belanja Sewa Gedung Pertemuan',
    uraian: 'Sewa Aula Natar Praja BKPSDMD Prov. Kep. Babel (100 orang)',
    satuan: 'Per Hari',
    harga: 1500000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 92',
  },
  {
    id: 'ssh-rg-balatkop',
    kategori: 'Sewa Ruang & Pengiriman',
    rekening: 'Belanja Sewa Gedung Pertemuan',
    uraian: 'Sewa Ruang Kelas Balatkop',
    satuan: 'Hari',
    harga: 900000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 32',
  },
  {
    id: 'ssh-pkt-pgk-koba',
    kategori: 'Sewa Ruang & Pengiriman',
    rekening: 'Beban Paket/Pengiriman',
    uraian: 'Pengiriman Dokumen/Paket Pangkalpinang – Koba / Sungailiat',
    satuan: 'Kg',
    harga: 14000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 26',
  },
  {
    id: 'ssh-pkt-pgk-toboali',
    kategori: 'Sewa Ruang & Pengiriman',
    rekening: 'Beban Paket/Pengiriman',
    uraian: 'Pengiriman Dokumen/Paket Pangkalpinang – Toboali / Mentok',
    satuan: 'Kg',
    harga: 17000,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 26',
  },
  {
    id: 'ssh-pkt-pgk-belitung',
    kategori: 'Sewa Ruang & Pengiriman',
    rekening: 'Beban Paket/Pengiriman',
    uraian: 'Pengiriman Dokumen/Paket Pangkalpinang – Tanjung Pandan',
    satuan: 'Kg',
    harga: 48500,
    sumber: 'Kepgub 541.a/BAKUDA/2026 · Hal. 26',
  },
];

export const SSH_HOTEL_OPTIONS = SSH_PROVINSI_BABEL_ITEMS.filter(
  (item) => item.kategori === 'Penginapan & Akomodasi'
);

export const SSH_TRANSPORT_OPTIONS = SSH_PROVINSI_BABEL_ITEMS.filter(
  (item) => item.kategori === 'Transportasi & Sewa Kendaraan'
);
