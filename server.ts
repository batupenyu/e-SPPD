import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  InstansiProfile,
  SharedLaporanDoc,
  SharedLaporanSubmission,
  SppdRecord,
} from './src/types/sppd.ts';
import {
  calculateDurationDays,
  getTingkatBiaya,
  recalculateCostBreakdown,
} from './src/data/sbmRates.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'sppd-store.json');
const SHARED_LAPORAN_PATH = path.join(DATA_DIR, 'shared-laporan.json');

interface StoreData {
  instansi: InstansiProfile;
  records: SppdRecord[];
}

interface SharedStoreEntry {
  link: SharedLaporanDoc;
  submissions: Record<string, SharedLaporanSubmission>;
}

type SharedStoreMap = Record<string, SharedStoreEntry>;

function computeCanonicalDigest(record: SppdRecord, signerNip: string, signedAt: string): string {
  const payload = JSON.stringify({
    id: record.id,
    nomorSuratTugas: record.nomorSuratTugas,
    nomorSppd: record.nomorSppd,
    tanggalSurat: record.tanggalSurat,
    pelaksanaNip: record.pelaksana.nip,
    pelaksanaNama: record.pelaksana.nama,
    kotaTujuan: record.kotaTujuan,
    provinsiTujuan: record.provinsiTujuan,
    tanggalBerangkat: record.tanggalBerangkat,
    tanggalKembali: record.tanggalKembali,
    maksudPerjalanan: record.maksudPerjalanan,
    signerNip,
    signedAt,
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function createInitialStore(): StoreData {
  const instansi: InstansiProfile = {
    namaInstansiInduk: 'PEMERINTAH PROVINSI KEPULAUAN BANGKA BELITUNG · DINAS PENDIDIKAN',
    namaUnitKerja: 'SMK NEGERI 1 KOBA',
    alamat: 'Jl. Raya Bypass Koba, Kec. Koba, Kab. Bangka Tengah, Kep. Bangka Belitung 33681',
    telepon: '(0718) 7362014',
    email: 'info@smkn1koba.sch.id',
    website: 'https://smkn1koba.sch.id',
    kotaKedudukan: 'Koba',
    kodeSatker: '417205',
    kopSuratImage: '',
    pejabatDefault: {
      nama: 'SYAHRYANTO, S.T., M.Pd.',
      nip: '19770826 200604 1 005',
      jabatan: 'Kepala SMKN 1 Koba',
      pangkat: 'Pembina Tk. I / IVb',
    },
    ppkDefault: {
      nama: 'SYAHRYANTO, S.T., M.Pd.',
      nip: '19770826 200604 1 005',
      jabatan: 'Kepala SMKN 1 Koba',
      pangkat: 'Pembina Tk. I / IVb',
    },
  };

  const biaya1 = recalculateCostBreakdown({
    provinsi: 'Kepulauan Bangka Belitung',
    golongan: 'Golongan III',
    moda: 'Kendaraan Dinas',
    jumlahHari: 3,
    menginapDiHotel: true,
    overrides: {
      pengeluaranRiil: [
        {
          id: 'riil-1',
          uraian: 'BBM Kendaraan Dinas Koba – Pangkalpinang PP',
          jumlah: 220000,
          buktiNomor: 'SPBU-PGK-1102',
        },
      ],
    },
  });

  const rec1Base: SppdRecord = {
    id: 'sppd-2026-001',
    nomorSuratTugas: '800/014/SMKN1-KOBA/XII/2026',
    nomorSppd: '090/014/SMKN1-KOBA/XII/2026',
    tanggalSurat: '2026-12-01',
    status: 'Terverifikasi',
    pelaksana: {
      nama: 'Dimas Prasetyo, S.Kom., M.T.',
      nip: '19890512 201402 1 003',
      pangkat: 'Penata / III.c',
      golongan: 'Golongan III',
      jabatan: 'Wakil Kepala Sekolah Bidang Kurikulum',
      unitKerja: 'SMK Negeri 1 Koba',
    },
    pengikut: [
      {
        id: 'peng-1',
        nama: 'Nadia Putri Maharani, S.Pd.',
        nip: '19941108 201903 2 006',
        jabatan: 'Guru Produktif RPL',
      },
    ],
    dasarSurat:
      'Undangan Dinas Pendidikan Provinsi Kepulauan Bangka Belitung Nomor 421.5/4821/DISDIK tanggal 25 November 2026 perihal Rapat Koordinasi Implementasi Kurikulum Merdeka SMK.',
    maksudPerjalanan:
      'Mengikuti rapat koordinasi penyelarasan kurikulum industri dan uji kompetensi keahlian SMK tingkat Provinsi Kepulauan Bangka Belitung.',
    kotaAsal: 'Koba',
    provinsiTujuan: 'Kepulauan Bangka Belitung',
    kotaTujuan: 'Pangkalpinang',
    modaTransportasi: 'Kendaraan Dinas',
    tingkatBiaya: getTingkatBiaya('Golongan III'),
    tanggalBerangkat: '2026-12-03',
    tanggalKembali: '2026-12-05',
    lamaHari: calculateDurationDays('2026-12-03', '2026-12-05'),
    kodeAkun: '524111 · Belanja Perjalanan Dinas Biasa',
    pejabatPenandatangan: { ...instansi.pejabatDefault },
    ppk: { ...instansi.ppkDefault },
    biaya: biaya1,
    tte: {
      signed: true,
      signatureId: 'TTE-2026-014A9B',
      hashSha256: '',
      signedAt: '2026-12-01T09:15:00.000Z',
      signerName: instansi.pejabatDefault.nama,
      signerNip: instansi.pejabatDefault.nip,
      signerTitle: instansi.pejabatDefault.jabatan,
      certificateAuthority: 'BSrE - BSSN Sertifikat Elektronik Instansi',
      algorithm: 'SHA-256 / RSA-PSS-2048',
      verificationUrl: '#verifikasi/TTE-2026-014A9B',
    },
    lpj: {
      tanggalLaporan: '2026-12-06',
      ringkasanKegiatan:
        'Telah dilaksanakan penyelarasan skema LSP-P1 dan jadwal uji kompetensi keahlian bersama Dinas Pendidikan Provinsi Kepulauan Bangka Belitung.',
      hasilDicapai:
        'Berita acara kesepakatan skema sertifikasi kompetensi siswa dan jadwal verifikasi TUK ditandatangani.',
      pejabatDitemui: 'Drs. Bambang Sutrisno, M.Pd. (Kabid Pembinaan SMK)',
      instansiTujuan: 'Dinas Pendidikan Provinsi Kepulauan Bangka Belitung',
      realisasiTransport: 450000,
      realisasiPenginapan: 1980000,
      realisasiUangHarian: biaya1.totalUangHarian,
      realisasiLainnya: 220000,
      totalRealisasi: 450000 + 1980000 + biaya1.totalUangHarian + 220000,
      selisihAnggaran:
        biaya1.totalBiaya - (450000 + 1980000 + biaya1.totalUangHarian + 220000),
      buktiPendukung: [
        {
          id: 'bkt-1',
          namaDokumen: 'Struk BBM Koba – Pangkalpinang PP',
          kategori: 'Transportasi',
          nomorReferensi: 'SPBU-PGK-1102',
          nominal: 220000,
          terlampir: true,
        },
        {
          id: 'bkt-2',
          namaDokumen: 'Invoice Hotel 2 Malam (Pangkalpinang)',
          kategori: 'Penginapan',
          nomorReferensi: 'INV-HTL-2026-991',
          nominal: 1980000,
          terlampir: true,
        },
        {
          id: 'bkt-3',
          namaDokumen: 'Lembar SPPD Visum Basah / Elektronik Tujuan',
          kategori: 'Administrasi',
          nomorReferensi: 'SPPD-014-VISUM',
          nominal: 0,
          terlampir: true,
        },
        {
          id: 'bkt-4',
          namaDokumen: 'Dokumentasi Rapat & Daftar Hadir',
          kategori: 'Dokumentasi',
          nomorReferensi: 'DOC-PGK-0312',
          nominal: 0,
          terlampir: false,
        },
      ],
      catatanBendahara: 'Bukti penginapan dan BBM telah sesuai pagu SBM.',
      statusVerifikasiLpj: 'Diperiksa',
    },
    createdAt: '2026-12-01T08:30:00.000Z',
    updatedAt: '2026-12-01T09:15:00.000Z',
  };
  rec1Base.tte.hashSha256 = computeCanonicalDigest(
    rec1Base,
    rec1Base.tte.signerNip,
    rec1Base.tte.signedAt
  );

  const biaya2 = recalculateCostBreakdown({
    provinsi: 'DKI Jakarta',
    golongan: 'Golongan IV',
    moda: 'Pesawat Udara',
    jumlahHari: 4,
    menginapDiHotel: true,
    overrides: {
      pengeluaranRiil: [
        {
          id: 'riil-2',
          uraian: 'Transportasi Bandara Depati Amir & Soekarno-Hatta',
          jumlah: 245000,
          buktiNomor: 'BDR-PGK-441',
        },
      ],
    },
  });

  const rec2Base: SppdRecord = {
    id: 'sppd-2026-002',
    nomorSuratTugas: '800/015/SMKN1-KOBA/XI/2026',
    nomorSppd: '090/015/SMKN1-KOBA/XI/2026',
    tanggalSurat: '2026-11-22',
    status: 'LPJ Selesai',
    pelaksana: {
      nama: 'SYAHRYANTO, S.T., M.Pd.',
      nip: '19770826 200604 1 005',
      pangkat: 'Pembina Tk. I / IVb',
      golongan: 'Golongan IV',
      jabatan: 'Kepala SMKN 1 Koba',
      unitKerja: 'SMK Negeri 1 Koba',
    },
    pengikut: [],
    dasarSurat:
      'Undangan Direktorat SMK Kemendikbudristek Nomor 112/D4/2026 tentang Forum Nasional Penguatan SMK Pusat Keunggulan.',
    maksudPerjalanan:
      'Menghadiri rapat koordinasi nasional penguatan program SMK Pusat Keunggulan dan kemitraan industri di Jakarta.',
    kotaAsal: 'Koba',
    provinsiTujuan: 'DKI Jakarta',
    kotaTujuan: 'Jakarta Pusat',
    modaTransportasi: 'Pesawat Udara',
    tingkatBiaya: getTingkatBiaya('Golongan IV'),
    tanggalBerangkat: '2026-11-24',
    tanggalKembali: '2026-11-27',
    lamaHari: 4,
    kodeAkun: '524111 · Belanja Perjalanan Dinas Biasa',
    pejabatPenandatangan: { ...instansi.pejabatDefault },
    ppk: { ...instansi.ppkDefault },
    biaya: biaya2,
    tte: {
      signed: true,
      signatureId: 'TTE-2026-015C7E',
      hashSha256: '',
      signedAt: '2026-11-22T14:20:00.000Z',
      signerName: instansi.pejabatDefault.nama,
      signerNip: instansi.pejabatDefault.nip,
      signerTitle: instansi.pejabatDefault.jabatan,
      certificateAuthority: 'BSrE - BSSN Sertifikat Elektronik Instansi',
      algorithm: 'SHA-256 / RSA-PSS-2048',
      verificationUrl: '#verifikasi/TTE-2026-015C7E',
    },
    lpj: {
      tanggalLaporan: '2026-11-29',
      ringkasanKegiatan:
        'Rapat koordinasi nasional SMK Pusat Keunggulan berjalan lancar selama 4 hari kalender dengan penandatanganan komitmen kemitraan DUDI.',
      hasilDicapai:
        'Penetapan alokasi bantuan peralatan praktik kejuruan untuk tahun anggaran berikutnya.',
      pejabatDitemui: 'Direktur Pembinaan SMK Kemendikbudristek',
      instansiTujuan: 'Direktorat SMK Jakarta',
      realisasiTransport: biaya2.totalTransport,
      realisasiPenginapan: 2700000,
      realisasiUangHarian: biaya2.totalUangHarian,
      realisasiLainnya: biaya2.totalRepresentasi + 245000,
      totalRealisasi:
        biaya2.totalTransport +
        2700000 +
        biaya2.totalUangHarian +
        biaya2.totalRepresentasi +
        245000,
      selisihAnggaran:
        biaya2.totalBiaya -
        (biaya2.totalTransport +
          2700000 +
          biaya2.totalUangHarian +
          biaya2.totalRepresentasi +
          245000),
      buktiPendukung: [
        {
          id: 'bkt-201',
          namaDokumen: 'E-Ticket & Boarding Pass PP (PGK - CGK)',
          kategori: 'Transportasi',
          nomorReferensi: 'GA-137-PGK-9921',
          nominal: biaya2.tiketTransportUtama,
          terlampir: true,
        },
        {
          id: 'bkt-202',
          namaDokumen: 'Folio Invoice Hotel 3 Malam (Jakarta)',
          kategori: 'Penginapan',
          nomorReferensi: 'HTL-JKT-88120',
          nominal: 2700000,
          terlampir: true,
        },
        {
          id: 'bkt-203',
          namaDokumen: 'Lembar Visum SPPD & Notulensi Forum',
          kategori: 'Administrasi',
          nomorReferensi: 'SPPD-015-FINAL',
          nominal: 0,
          terlampir: true,
        },
      ],
      catatanBendahara:
        'Sisa anggaran penginapan telah disetor kembali ke kas daerah/sekolah.',
      statusVerifikasiLpj: 'Disetujui',
    },
    createdAt: '2026-11-22T10:00:00.000Z',
    updatedAt: '2026-11-29T16:40:00.000Z',
  };
  rec2Base.tte.hashSha256 = computeCanonicalDigest(
    rec2Base,
    rec2Base.tte.signerNip,
    rec2Base.tte.signedAt
  );

  const biaya3 = recalculateCostBreakdown({
    provinsi: 'Kepulauan Bangka Belitung',
    golongan: 'Golongan III',
    moda: 'Transportasi Darat / Bus',
    jumlahHari: 2,
    menginapDiHotel: true,
  });

  const rec3Base: SppdRecord = {
    id: 'sppd-2026-003',
    nomorSuratTugas: '800/016/SMKN1-KOBA/XII/2026',
    nomorSppd: '090/016/SMKN1-KOBA/XII/2026',
    tanggalSurat: '2026-12-01',
    status: 'Menunggu TTE',
    pelaksana: {
      nama: 'Siti Aminah, S.Pd.',
      nip: '19860917 201001 2 004',
      pangkat: 'Penata Tk. I / III.d',
      golongan: 'Golongan III',
      jabatan: 'Bendahara BOS & Pengelola Keuangan',
      unitKerja: 'SMK Negeri 1 Koba',
    },
    pengikut: [],
    dasarSurat:
      'Surat Edaran BPKAD Kab. Bangka Tengah tanggal 30 November 2026 tentang Rekonsiliasi Laporan Keuangan Akhir Tahun.',
    maksudPerjalanan:
      'Melaksanakan rekonsiliasi realisasi anggaran operasional dan pelaporan aset sekolah di Pangkalpinang.',
    kotaAsal: 'Koba',
    provinsiTujuan: 'Kepulauan Bangka Belitung',
    kotaTujuan: 'Pangkalpinang',
    modaTransportasi: 'Transportasi Darat / Bus',
    tingkatBiaya: getTingkatBiaya('Golongan III'),
    tanggalBerangkat: '2026-12-08',
    tanggalKembali: '2026-12-09',
    lamaHari: 2,
    kodeAkun: '524111 · Belanja Perjalanan Dinas Biasa',
    pejabatPenandatangan: { ...instansi.pejabatDefault },
    ppk: { ...instansi.ppkDefault },
    biaya: biaya3,
    tte: {
      signed: false,
      signatureId: '',
      hashSha256: '',
      signedAt: '',
      signerName: instansi.pejabatDefault.nama,
      signerNip: instansi.pejabatDefault.nip,
      signerTitle: instansi.pejabatDefault.jabatan,
      certificateAuthority: 'BSrE - BSSN Sertifikat Elektronik Instansi',
      algorithm: 'SHA-256 / RSA-PSS-2048',
      verificationUrl: '',
    },
    lpj: {
      tanggalLaporan: '',
      ringkasanKegiatan: '',
      hasilDicapai: '',
      pejabatDitemui: '',
      instansiTujuan: 'Dinas Pendidikan / BPKAD Provinsi Kep. Bangka Belitung',
      realisasiTransport: biaya3.totalTransport,
      realisasiPenginapan: biaya3.totalPenginapan,
      realisasiUangHarian: biaya3.totalUangHarian,
      realisasiLainnya: biaya3.totalRepresentasi,
      totalRealisasi: biaya3.totalBiaya,
      selisihAnggaran: 0,
      buktiPendukung: [
        {
          id: 'bkt-301',
          namaDokumen: 'Kuitansi Transportasi Darat PP',
          kategori: 'Transportasi',
          nomorReferensi: '',
          nominal: biaya3.tiketTransportUtama,
          terlampir: false,
        },
        {
          id: 'bkt-302',
          namaDokumen: 'Invoice Penginapan Hotel (1 Malam)',
          kategori: 'Penginapan',
          nomorReferensi: '',
          nominal: biaya3.totalPenginapan,
          terlampir: false,
        },
        {
          id: 'bkt-303',
          namaDokumen: 'Lembar SPPD Bertanda Tangan Tujuan',
          kategori: 'Administrasi',
          nomorReferensi: '',
          nominal: 0,
          terlampir: false,
        },
      ],
      catatanBendahara: '',
      statusVerifikasiLpj: 'Belum Diajukan',
    },
    createdAt: '2026-12-01T11:00:00.000Z',
    updatedAt: '2026-12-01T11:00:00.000Z',
  };

  return {
    instansi,
    records: [rec1Base, rec3Base, rec2Base],
  };
}

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    return JSON.parse(raw) as StoreData;
  } catch {
    return createInitialStore();
  }
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function loadSharedStore(): SharedStoreMap {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(SHARED_LAPORAN_PATH)) {
      return {};
    }
    const raw = fs.readFileSync(SHARED_LAPORAN_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as SharedStoreMap) : {};
  } catch {
    return {};
  }
}

function saveSharedStore(map: SharedStoreMap): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(SHARED_LAPORAN_PATH, JSON.stringify(map, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/sppd', (_req, res) => {
    const store = loadStore();
    res.json(store);
  });

  app.post('/api/sppd', (req, res) => {
    const store = loadStore();
    const incoming = req.body as Partial<SppdRecord>;
    const seq = store.records.length + 14;
    const seqStr = String(seq).padStart(3, '0');
    const now = new Date().toISOString();

    const newId = `sppd-${Date.now()}`;
    const newRecord: SppdRecord = {
      id: newId,
      nomorSuratTugas: incoming.nomorSuratTugas?.trim() || `ST-${seqStr}/DTKPE/XII/2026`,
      nomorSppd: incoming.nomorSppd?.trim() || `SPPD-${seqStr}/DTKPE/XII/2026`,
      tanggalSurat: incoming.tanggalSurat || now.slice(0, 10),
      status: incoming.status || 'Menunggu TTE',
      pelaksana: incoming.pelaksana || {
        nama: 'Pegawai Pelaksana',
        nip: '199001012015031001',
        pangkat: 'Penata Muda / III.a',
        golongan: 'Golongan III',
        jabatan: 'Staf Pelaksana',
        unitKerja: store.instansi.namaUnitKerja,
      },
      pengikut: incoming.pengikut || [],
      dasarSurat: incoming.dasarSurat || '-',
      maksudPerjalanan: incoming.maksudPerjalanan || '-',
      kotaAsal: incoming.kotaAsal || store.instansi.kotaKedudukan,
      provinsiTujuan: incoming.provinsiTujuan || 'Jawa Barat',
      kotaTujuan: incoming.kotaTujuan || 'Bandung',
      modaTransportasi: incoming.modaTransportasi || 'Kereta Api',
      tingkatBiaya:
        incoming.tingkatBiaya ||
        getTingkatBiaya(incoming.pelaksana?.golongan || 'Golongan III'),
      tanggalBerangkat: incoming.tanggalBerangkat || now.slice(0, 10),
      tanggalKembali: incoming.tanggalKembali || now.slice(0, 10),
      lamaHari: incoming.lamaHari || 1,
      kodeAkun: incoming.kodeAkun || '524111 · Belanja Perjalanan Dinas Biasa',
      pejabatPenandatangan: incoming.pejabatPenandatangan || store.instansi.pejabatDefault,
      ppk: incoming.ppk || store.instansi.ppkDefault,
      biaya:
        incoming.biaya ||
        recalculateCostBreakdown({
          provinsi: incoming.provinsiTujuan || 'Jawa Barat',
          golongan: incoming.pelaksana?.golongan || 'Golongan III',
          moda: incoming.modaTransportasi || 'Kereta Api',
          jumlahHari: incoming.lamaHari || 1,
        }),
      tte: incoming.tte || {
        signed: false,
        signatureId: '',
        hashSha256: '',
        signedAt: '',
        signerName: (incoming.pejabatPenandatangan || store.instansi.pejabatDefault).nama,
        signerNip: (incoming.pejabatPenandatangan || store.instansi.pejabatDefault).nip,
        signerTitle: (incoming.pejabatPenandatangan || store.instansi.pejabatDefault).jabatan,
        certificateAuthority: 'BSrE - BSSN Sertifikat Elektronik Instansi',
        algorithm: 'SHA-256 / RSA-PSS-2048',
        verificationUrl: '',
      },
      lpj: incoming.lpj || {
        tanggalLaporan: '',
        ringkasanKegiatan: '',
        hasilDicapai: '',
        pejabatDitemui: '',
        instansiTujuan: '',
        realisasiTransport: incoming.biaya?.totalTransport || 0,
        realisasiPenginapan: incoming.biaya?.totalPenginapan || 0,
        realisasiUangHarian: incoming.biaya?.totalUangHarian || 0,
        realisasiLainnya:
          (incoming.biaya?.totalRepresentasi || 0) +
          (incoming.biaya?.totalPengeluaranRiil || 0),
        totalRealisasi: incoming.biaya?.totalBiaya || 0,
        selisihAnggaran: 0,
        buktiPendukung: [
          {
            id: `bkt-${Date.now()}-1`,
            namaDokumen: 'Tiket Transportasi / Boarding Pass PP',
            kategori: 'Transportasi',
            nomorReferensi: '',
            nominal: incoming.biaya?.tiketTransportUtama || 0,
            terlampir: false,
          },
          {
            id: `bkt-${Date.now()}-2`,
            namaDokumen: 'Kuitansi / Invoice Hotel Penginapan',
            kategori: 'Penginapan',
            nomorReferensi: '',
            nominal: incoming.biaya?.totalPenginapan || 0,
            terlampir: false,
          },
          {
            id: `bkt-${Date.now()}-3`,
            namaDokumen: 'Lembar Visum SPPD & Laporan Singkat',
            kategori: 'Administrasi',
            nomorReferensi: '',
            nominal: 0,
            terlampir: false,
          },
        ],
        catatanBendahara: '',
        statusVerifikasiLpj: 'Belum Diajukan',
      },
      createdAt: now,
      updatedAt: now,
    };

    store.records.unshift(newRecord);
    saveStore(store);
    res.status(201).json(newRecord);
  });

  app.put('/api/sppd/:id', (req, res) => {
    const store = loadStore();
    const idx = store.records.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Dokumen SPPD tidak ditemukan.' });
      return;
    }
    const existing = store.records[idx];
    const patch = req.body as Partial<SppdRecord>;
    const updated: SppdRecord = {
      ...existing,
      ...patch,
      id: existing.id,
      updatedAt: new Date().toISOString(),
    };
    store.records[idx] = updated;
    saveStore(store);
    res.json(updated);
  });

  app.delete('/api/sppd/:id', (req, res) => {
    const store = loadStore();
    const nextRecords = store.records.filter((r) => r.id !== req.params.id);
    if (nextRecords.length === store.records.length) {
      res.status(404).json({ error: 'Dokumen SPPD tidak ditemukan.' });
      return;
    }
    store.records = nextRecords;
    saveStore(store);
    res.json({ deleted: true });
  });

  app.post('/api/sppd/:id/sign', (req, res) => {
    const store = loadStore();
    const idx = store.records.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Dokumen SPPD tidak ditemukan.' });
      return;
    }
    const record = store.records[idx];
    const body = req.body as {
      signerName?: string;
      signerNip?: string;
      signerTitle?: string;
    };

    const signerName = body.signerName || record.pejabatPenandatangan.nama;
    const signerNip = body.signerNip || record.pejabatPenandatangan.nip;
    const signerTitle = body.signerTitle || record.pejabatPenandatangan.jabatan;
    const signedAt = new Date().toISOString();
    const hashSha256 = computeCanonicalDigest(record, signerNip, signedAt);
    const shortCode = hashSha256.slice(0, 6).toUpperCase();
    const signatureId = `TTE-${new Date().getFullYear()}-${shortCode}`;

    const updated: SppdRecord = {
      ...record,
      pejabatPenandatangan: {
        nama: signerName,
        nip: signerNip,
        jabatan: signerTitle,
      },
      status: record.status === 'LPJ Selesai' ? 'LPJ Selesai' : 'Terverifikasi',
      tte: {
        signed: true,
        signatureId,
        hashSha256,
        signedAt,
        signerName,
        signerNip,
        signerTitle,
        certificateAuthority: 'BSrE - BSSN Sertifikat Elektronik Instansi',
        algorithm: 'SHA-256 / RSA-PSS-2048',
        verificationUrl: `#verifikasi/${signatureId}`,
      },
      updatedAt: signedAt,
    };

    store.records[idx] = updated;
    saveStore(store);
    res.json(updated);
  });

  app.get('/api/verify/:code', (req, res) => {
    const code = decodeURIComponent(req.params.code || '').trim().toLowerCase();
    const store = loadStore();
    const match = store.records.find(
      (r) =>
        r.tte.signed &&
        (r.tte.signatureId.toLowerCase() === code ||
          r.tte.hashSha256.toLowerCase() === code ||
          r.tte.hashSha256.toLowerCase().startsWith(code) ||
          r.nomorSuratTugas.toLowerCase() === code)
    );

    if (!match) {
      res.status(404).json({
        valid: false,
        reason: 'Kode TTE atau hash SHA-256 tidak ditemukan dalam registri dokumen instansi.',
      });
      return;
    }

    const expectedHash = computeCanonicalDigest(
      match,
      match.tte.signerNip,
      match.tte.signedAt
    );
    const integrityValid = expectedHash === match.tte.hashSha256;

    res.json({
      valid: integrityValid,
      integrityValid,
      record: match,
      recomputedHash: expectedHash,
    });
  });

  app.put('/api/instansi', (req, res) => {
    const store = loadStore();
    store.instansi = {
      ...store.instansi,
      ...(req.body as Partial<InstansiProfile>),
    };
    saveStore(store);
    res.json(store.instansi);
  });

  // Shared Laporan Link API (works across devices even when user is in local mode)
  app.post('/api/shared-laporan', (req, res) => {
    const body = req.body as SharedLaporanDoc;
    const token = typeof body?.shareToken === 'string' ? body.shareToken.trim() : '';
    if (!/^[a-zA-Z0-9_\-]{24,128}$/.test(token)) {
      res.status(400).json({ error: 'Token berbagi tidak valid.' });
      return;
    }
    const map = loadSharedStore();
    const existing = map[token];
    const now = new Date().toISOString();
    const savedLink: SharedLaporanDoc = {
      ...body,
      shareToken: token,
      active: body.active !== false,
      createdAt: existing?.link.createdAt || body.createdAt || now,
      updatedAt: now,
    };
    map[token] = {
      link: savedLink,
      submissions: existing?.submissions || {},
    };
    saveSharedStore(map);
    res.json({
      link: savedLink,
      submissions: Object.values(map[token].submissions),
    });
  });

  app.get('/api/shared-laporan/:token', (req, res) => {
    const token = decodeURIComponent(req.params.token || '').trim();
    if (!/^[a-zA-Z0-9_\-]{24,128}$/.test(token)) {
      res.status(400).json({ error: 'Token tautan laporan tidak valid.' });
      return;
    }
    const map = loadSharedStore();
    const entry = map[token];
    if (!entry || !entry.link.active) {
      res.status(404).json({
        error: 'Tautan laporan tidak ditemukan atau telah dinonaktifkan oleh operator.',
      });
      return;
    }
    res.json({
      link: entry.link,
      submissions: Object.values(entry.submissions),
    });
  });

  app.put('/api/shared-laporan/:token/submissions/:submissionId', (req, res) => {
    const token = decodeURIComponent(req.params.token || '').trim();
    const submissionId = decodeURIComponent(req.params.submissionId || '').trim();
    if (
      !/^[a-zA-Z0-9_\-]{24,128}$/.test(token) ||
      !/^(utama|pengikut_[a-zA-Z0-9_\-]+)$/.test(submissionId)
    ) {
      res.status(400).json({ error: 'Parameter tautan atau identitas pelapor tidak valid.' });
      return;
    }
    const map = loadSharedStore();
    const entry = map[token];
    if (!entry || !entry.link.active) {
      res.status(404).json({
        error: 'Tautan laporan tidak aktif atau tidak ditemukan.',
      });
      return;
    }
    const payload = req.body as SharedLaporanSubmission;
    const now = new Date().toISOString();
    const prev = entry.submissions[submissionId];
    const saved: SharedLaporanSubmission = {
      ...payload,
      submissionId,
      shareToken: token,
      ownerId: entry.link.ownerId,
      recordId: entry.link.recordId,
      createdAt: prev?.createdAt || payload.createdAt || now,
      updatedAt: now,
    };
    entry.submissions[submissionId] = saved;
    saveSharedStore(map);
    res.json(saved);
  });

  app.post('/api/shared-laporan/:token/revoke', (req, res) => {
    const token = decodeURIComponent(req.params.token || '').trim();
    const map = loadSharedStore();
    if (map[token]) {
      map[token].link.active = false;
      map[token].link.updatedAt = new Date().toISOString();
      saveSharedStore(map);
    }
    res.json({ revoked: true });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`e-SPPD server running on http://localhost:${PORT}`);
  });
}

startServer();
