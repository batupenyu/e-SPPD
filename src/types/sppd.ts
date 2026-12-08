export type GolonganPegawai =
  | 'Golongan I'
  | 'Golongan II'
  | 'Golongan III'
  | 'Golongan IV'
  | 'Eselon I/II';

export type ModaTransportasi =
  | 'Pesawat Udara'
  | 'Kereta Api'
  | 'Kendaraan Dinas'
  | 'Transportasi Darat / Bus';

export type StatusSppd =
  | 'Draft'
  | 'Menunggu TTE'
  | 'Terverifikasi'
  | 'LPJ Selesai';

export type JenisPerjalanan =
  | 'Luar Provinsi'
  | 'Dalam Provinsi'
  | 'Dalam Kota'
  | 'Diklat';

export interface PengikutItem {
  id: string;
  nama: string;
  nip: string;
  jabatan: string;
}

export interface PengeluaranRiilItem {
  id: string;
  uraian: string;
  jumlah: number;
  buktiNomor: string;
}

export interface LpjBuktiItem {
  id: string;
  namaDokumen: string;
  kategori: 'Transportasi' | 'Penginapan' | 'Dokumentasi' | 'Administrasi';
  nomorReferensi: string;
  nominal: number;
  terlampir: boolean;
}

export interface DigitalSignature {
  signed: boolean;
  signatureId: string;
  hashSha256: string;
  signedAt: string;
  signerName: string;
  signerNip: string;
  signerTitle: string;
  certificateAuthority: string;
  algorithm: string;
  verificationUrl: string;
}

export interface CostBreakdown {
  uangHarianPerHari: number;
  jumlahHari: number;
  totalUangHarian: number;
  keteranganUangHarian?: string;
  tarifPenginapanPerMalam: number;
  jumlahMalam: number;
  menginapDiHotel: boolean;
  totalPenginapan: number;
  keteranganPenginapan?: string;
  tiketTransportUtama: number;
  transportLokal: number;
  totalTransport: number;
  keteranganTransport?: string;
  uangRepresentasiPerHari: number;
  totalRepresentasi: number;
  keteranganRepresentasi?: string;
  pengeluaranRiil: PengeluaranRiilItem[];
  totalPengeluaranRiil: number;
  keteranganPengeluaranRiil?: string;
  totalBiaya: number;
}

export interface LaporanKegiatanHari {
  id: string;
  tanggal: string;
  waktu: string;
  lokasi: string;
  uraian: string;
}

export interface LaporanFotoItem {
  id: string;
  caption: string;
  dataUrl: string;
}

export interface SharedLaporanSubmission {
  submissionId: string;
  shareToken: string;
  ownerId: string;
  recordId: string;
  peran: 'Pelaksana Utama' | 'Pengikut';
  pelaporNama: string;
  pelaporNip: string;
  pelaporJabatan: string;
  pelaporPangkat?: string;
  tanggalLaporan: string;
  instansiTujuan: string;
  pejabatDitemui: string;
  pendahuluan: string;
  ringkasanKegiatan: string;
  uraianHarian: LaporanKegiatanHari[];
  hasilDicapai: string;
  kendalaHambatan: string;
  saranTindakLanjut: string;
  penutup: string;
  dokumentasiFoto: LaporanFotoItem[];
  createdAt: string;
  updatedAt: string;
}

export interface SharedLaporanDoc {
  shareToken: string;
  ownerId: string;
  recordId: string;
  active: boolean;
  nomorSuratTugas: string;
  nomorSppd: string;
  tanggalSurat: string;
  dasarSurat: string;
  maksudPerjalanan: string;
  kotaAsal: string;
  provinsiTujuan: string;
  kotaTujuan: string;
  modaTransportasi: string;
  tanggalBerangkat: string;
  tanggalKembali: string;
  lamaHari: number;
  pelaksana: {
    nama: string;
    nip: string;
    pangkat: string;
    golongan: string;
    jabatan: string;
    unitKerja: string;
  };
  pengikut: PengikutItem[];
  pejabatPenandatangan: {
    nama: string;
    nip: string;
    jabatan: string;
    pangkat?: string;
  };
  instansiRingkas: {
    namaInstansiInduk: string;
    namaUnitKerja: string;
    alamat: string;
    telepon: string;
    email: string;
    website: string;
    kotaKedudukan: string;
    kopSuratImage?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface LpjReport {
  tanggalLaporan: string;
  ringkasanKegiatan: string;
  hasilDicapai: string;
  pejabatDitemui: string;
  instansiTujuan: string;
  pendahuluan?: string;
  uraianHarian?: LaporanKegiatanHari[];
  kendalaHambatan?: string;
  saranTindakLanjut?: string;
  penutup?: string;
  dokumentasiFoto?: LaporanFotoItem[];
  shareToken?: string;
  laporanPegawai?: SharedLaporanSubmission[];
  realisasiTransport: number;
  realisasiPenginapan: number;
  realisasiUangHarian: number;
  realisasiLainnya: number;
  totalRealisasi: number;
  selisihAnggaran: number;
  buktiPendukung: LpjBuktiItem[];
  catatanBendahara: string;
  statusVerifikasiLpj: 'Belum Diajukan' | 'Diperiksa' | 'Disetujui';
}

export interface SppdRecord {
  id: string;
  nomorSuratTugas: string;
  nomorSppd: string;
  tanggalSurat: string;
  status: StatusSppd;
  jenisPerjalanan?: JenisPerjalanan;
  pelaksana: {
    nama: string;
    nip: string;
    pangkat: string;
    golongan: GolonganPegawai;
    jabatan: string;
    unitKerja: string;
  };
  pengikut: PengikutItem[];
  dasarSurat: string;
  maksudPerjalanan: string;
  kotaAsal: string;
  provinsiTujuan: string;
  kotaTujuan: string;
  modaTransportasi: ModaTransportasi;
  tingkatBiaya: string;
  tanggalBerangkat: string;
  tanggalKembali: string;
  lamaHari: number;
  kodeAkun: string;
  pejabatPenandatangan: {
    nama: string;
    nip: string;
    jabatan: string;
    pangkat?: string;
  };
  ppk: {
    nama: string;
    nip: string;
    jabatan: string;
    pangkat?: string;
  };
  biaya: CostBreakdown;
  tte: DigitalSignature;
  lpj: LpjReport;
  createdAt: string;
  updatedAt: string;
}

export interface InstansiProfile {
  namaInstansiInduk: string;
  namaUnitKerja: string;
  alamat: string;
  telepon: string;
  email: string;
  website: string;
  kotaKedudukan: string;
  kodeSatker: string;
  kopSuratImage?: string;
  pejabatDefault: {
    nama: string;
    nip: string;
    jabatan: string;
    pangkat?: string;
  };
  ppkDefault: {
    nama: string;
    nip: string;
    jabatan: string;
    pangkat?: string;
  };
}
