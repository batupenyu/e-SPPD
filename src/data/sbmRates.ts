import type {
  CostBreakdown,
  GolonganPegawai,
  ModaTransportasi,
  PengeluaranRiilItem,
} from '../types/sppd.ts';

export interface SbmProvinceRate {
  provinsi: string;
  ibuKota: string;
  kotaList: string[];
  uangHarian: number;
  penginapan: {
    eselon: number;
    gol4: number;
    gol3: number;
    gol12: number;
  };
  estimasiTiketPesawatPP: number;
  estimasiKeretaPP: number;
  transportBandaraLokal: number;
}

export const SBM_PROVINCE_RATES: SbmProvinceRate[] = [
  {
    provinsi: 'Kepulauan Bangka Belitung',
    ibuKota: 'Pangkalpinang',
    kotaList: [
      'Pangkalpinang',
      'Koba (Kab. Bangka Tengah)',
      'Sungailiat (Kab. Bangka)',
      'Mentok (Kab. Bangka Barat)',
      'Toboali (Kab. Bangka Selatan)',
      'Tanjung Pandan (Kab. Belitung)',
      'Manggar (Kab. Belitung Timur)',
    ],
    uangHarian: 410000,
    penginapan: { eselon: 2838000, gol4: 1957000, gol3: 1057000, gol12: 749000 },
    estimasiTiketPesawatPP: 2150000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 260000,
  },
  {
    provinsi: 'DKI Jakarta',
    ibuKota: 'Jakarta',
    kotaList: [
      'Jakarta Pusat',
      'Jakarta Selatan',
      'Jakarta Timur',
      'Jakarta Barat',
      'Jakarta Utara',
      'Kepulauan Seribu',
    ],
    uangHarian: 530000,
    penginapan: { eselon: 2060000, gol4: 992000, gol3: 730000, gol12: 610000 },
    estimasiTiketPesawatPP: 2450000,
    estimasiKeretaPP: 850000,
    transportBandaraLokal: 340000,
  },
  {
    provinsi: 'Jawa Barat',
    ibuKota: 'Bandung',
    kotaList: ['Bandung', 'Bogor', 'Bekasi', 'Depok', 'Cirebon', 'Tasikmalaya', 'Karawang'],
    uangHarian: 430000,
    penginapan: { eselon: 1560000, gol4: 1006000, gol3: 570000, gol12: 500000 },
    estimasiTiketPesawatPP: 1900000,
    estimasiKeretaPP: 450000,
    transportBandaraLokal: 260000,
  },
  {
    provinsi: 'Jawa Tengah',
    ibuKota: 'Semarang',
    kotaList: ['Semarang', 'Surakarta (Solo)', 'Magelang', 'Purwokerto', 'Pekalongan', 'Tegal'],
    uangHarian: 370000,
    penginapan: { eselon: 1480000, gol4: 954000, gol3: 600000, gol12: 520000 },
    estimasiTiketPesawatPP: 2250000,
    estimasiKeretaPP: 720000,
    transportBandaraLokal: 240000,
  },
  {
    provinsi: 'DI Yogyakarta',
    ibuKota: 'Yogyakarta',
    kotaList: ['Yogyakarta', 'Sleman', 'Bantul', 'Kulon Progo', 'Gunungkidul'],
    uangHarian: 420000,
    penginapan: { eselon: 1750000, gol4: 1384000, gol3: 845000, gol12: 620000 },
    estimasiTiketPesawatPP: 2400000,
    estimasiKeretaPP: 820000,
    transportBandaraLokal: 260000,
  },
  {
    provinsi: 'Jawa Timur',
    ibuKota: 'Surabaya',
    kotaList: ['Surabaya', 'Malang', 'Sidoarjo', 'Kediri', 'Madiun', 'Banyuwangi'],
    uangHarian: 410000,
    penginapan: { eselon: 1605000, gol4: 1076000, gol3: 664000, gol12: 540000 },
    estimasiTiketPesawatPP: 2850000,
    estimasiKeretaPP: 1050000,
    transportBandaraLokal: 310000,
  },
  {
    provinsi: 'Bali',
    ibuKota: 'Denpasar',
    kotaList: ['Denpasar', 'Badung', 'Gianyar', 'Tabanan', 'Buleleng'],
    uangHarian: 480000,
    penginapan: { eselon: 1946000, gol4: 990000, gol3: 910000, gol12: 680000 },
    estimasiTiketPesawatPP: 3350000,
    estimasiKeretaPP: 1450000,
    transportBandaraLokal: 320000,
  },
  {
    provinsi: 'Sumatera Utara',
    ibuKota: 'Medan',
    kotaList: ['Medan', 'Deli Serdang', 'Binjai', 'Pematangsiantar', 'Toba'],
    uangHarian: 370000,
    penginapan: { eselon: 1518000, gol4: 1100000, gol3: 530000, gol12: 470000 },
    estimasiTiketPesawatPP: 3950000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 360000,
  },
  {
    provinsi: 'Sumatera Selatan',
    ibuKota: 'Palembang',
    kotaList: ['Palembang', 'Banyuasin', 'Prabumulih', 'Lubuklinggau', 'Muara Enim'],
    uangHarian: 380000,
    penginapan: { eselon: 1571000, gol4: 861000, gol3: 590000, gol12: 490000 },
    estimasiTiketPesawatPP: 2750000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 290000,
  },
  {
    provinsi: 'Riau',
    ibuKota: 'Pekanbaru',
    kotaList: ['Pekanbaru', 'Dumai', 'Siak', 'Kampar', 'Bengkalis'],
    uangHarian: 370000,
    penginapan: { eselon: 1650000, gol4: 852000, gol3: 620000, gol12: 510000 },
    estimasiTiketPesawatPP: 3250000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 280000,
  },
  {
    provinsi: 'Kalimantan Timur',
    ibuKota: 'Samarinda',
    kotaList: ['Samarinda', 'Balikpapan', 'Bontang', 'Kutai Kartanegara', 'Penajam Paser Utara'],
    uangHarian: 430000,
    penginapan: { eselon: 2188000, gol4: 1507000, gol3: 804000, gol12: 650000 },
    estimasiTiketPesawatPP: 4150000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 380000,
  },
  {
    provinsi: 'Sulawesi Selatan',
    ibuKota: 'Makassar',
    kotaList: ['Makassar', 'Gowa', 'Maros', 'Parepare', 'Palopo'],
    uangHarian: 430000,
    penginapan: { eselon: 1550000, gol4: 1020000, gol3: 732000, gol12: 580000 },
    estimasiTiketPesawatPP: 4050000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 320000,
  },
  {
    provinsi: 'Nusa Tenggara Barat',
    ibuKota: 'Mataram',
    kotaList: ['Mataram', 'Lombok Tengah', 'Lombok Barat', 'Sumbawa', 'Bima'],
    uangHarian: 440000,
    penginapan: { eselon: 1500000, gol4: 1150000, gol3: 750000, gol12: 560000 },
    estimasiTiketPesawatPP: 3500000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 310000,
  },
  {
    provinsi: 'Papua',
    ibuKota: 'Jayapura',
    kotaList: ['Jayapura', 'Biak Numfor', 'Keerom', 'Sarmi'],
    uangHarian: 580000,
    penginapan: { eselon: 2300000, gol4: 1650000, gol3: 950000, gol12: 750000 },
    estimasiTiketPesawatPP: 8200000,
    estimasiKeretaPP: 0,
    transportBandaraLokal: 450000,
  },
];

export const KODE_AKUN_OPTIONS = [
  '524111 · Belanja Perjalanan Dinas Biasa',
  '524113 · Belanja Perjalanan Dinas Dalam Kota',
  '524114 · Belanja Perjalanan Dinas Paket Meeting Dalam Kota',
  '524119 · Belanja Perjalanan Dinas Paket Meeting Luar Kota',
];

export function calculateDurationDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diffMs = end.getTime() - start.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diffDays);
}

export function getTingkatBiaya(golongan: GolonganPegawai): string {
  if (golongan === 'Eselon I/II') return 'Tingkat A (Pejabat Tinggi / Eselon I-II)';
  if (golongan === 'Golongan IV') return 'Tingkat B (Pembina / Golongan IV)';
  return 'Tingkat C (Penata - Pengatur / Golongan I-III)';
}

export function getProvinceRate(provinsi: string): SbmProvinceRate {
  return (
    SBM_PROVINCE_RATES.find((item) => item.provinsi === provinsi) ||
    SBM_PROVINCE_RATES[0]
  );
}

export function getHotelTariffByGolongan(
  rate: SbmProvinceRate,
  golongan: GolonganPegawai
): number {
  switch (golongan) {
    case 'Eselon I/II':
      return rate.penginapan.eselon;
    case 'Golongan IV':
      return rate.penginapan.gol4;
    case 'Golongan III':
      return rate.penginapan.gol3;
    case 'Golongan I':
    case 'Golongan II':
    default:
      return rate.penginapan.gol12;
  }
}

export function getRepresentasiPerHari(golongan: GolonganPegawai): number {
  if (golongan === 'Eselon I/II') return 250000;
  if (golongan === 'Golongan IV') return 150000;
  return 0;
}

export function getDefaultTransportCost(
  rate: SbmProvinceRate,
  moda: ModaTransportasi
): { utama: number; lokal: number } {
  switch (moda) {
    case 'Pesawat Udara':
      return {
        utama: rate.estimasiTiketPesawatPP,
        lokal: rate.transportBandaraLokal,
      };
    case 'Kereta Api':
      return {
        utama: rate.estimasiKeretaPP > 0 ? rate.estimasiKeretaPP : 850000,
        lokal: 180000,
      };
    case 'Kendaraan Dinas':
      return {
        utama: 450000,
        lokal: 0,
      };
    case 'Transportasi Darat / Bus':
    default:
      return {
        utama: 550000,
        lokal: 120000,
      };
  }
}

export function recalculateCostBreakdown(params: {
  provinsi: string;
  golongan: GolonganPegawai;
  moda: ModaTransportasi;
  jumlahHari: number;
  menginapDiHotel?: boolean;
  overrides?: Partial<CostBreakdown>;
}): CostBreakdown {
  const rate = getProvinceRate(params.provinsi);
  const jumlahHari = Math.max(1, params.jumlahHari);
  const jumlahMalam = Math.max(0, jumlahHari - 1);
  const menginapDiHotel = params.menginapDiHotel ?? jumlahMalam > 0;

  const uangHarianPerHari =
    params.overrides?.uangHarianPerHari ?? rate.uangHarian;
  const totalUangHarian = uangHarianPerHari * jumlahHari;

  const baseHotelTariff =
    params.overrides?.tarifPenginapanPerMalam ??
    getHotelTariffByGolongan(rate, params.golongan);
  const tarifPenginapanPerMalam = baseHotelTariff;
  const totalPenginapan = menginapDiHotel
    ? tarifPenginapanPerMalam * jumlahMalam
    : Math.round(tarifPenginapanPerMalam * 0.3 * jumlahMalam);

  const defaultTransport = getDefaultTransportCost(rate, params.moda);
  const tiketTransportUtama =
    params.overrides?.tiketTransportUtama ?? defaultTransport.utama;
  const transportLokal =
    params.overrides?.transportLokal ?? defaultTransport.lokal;
  const totalTransport = tiketTransportUtama + transportLokal;

  const uangRepresentasiPerHari =
    params.overrides?.uangRepresentasiPerHari ??
    getRepresentasiPerHari(params.golongan);
  const totalRepresentasi = uangRepresentasiPerHari * jumlahHari;

  const pengeluaranRiil: PengeluaranRiilItem[] =
    params.overrides?.pengeluaranRiil ?? [];
  const totalPengeluaranRiil = pengeluaranRiil.reduce(
    (sum, item) => sum + (Number(item.jumlah) || 0),
    0
  );

  const totalBiaya =
    totalUangHarian +
    totalPenginapan +
    totalTransport +
    totalRepresentasi +
    totalPengeluaranRiil;

  const keteranganUangHarian =
    params.overrides?.keteranganUangHarian ?? `SBM ${params.provinsi}`;
  const keteranganPenginapan =
    params.overrides?.keteranganPenginapan ??
    (menginapDiHotel ? 'Hotel / At Cost' : 'Lumpsum 30%');
  const keteranganTransport =
    params.overrides?.keteranganTransport ?? 'Tiket & Transport';
  const keteranganRepresentasi =
    params.overrides?.keteranganRepresentasi ??
    (totalRepresentasi > 0 ? params.golongan : 'N/A');
  const keteranganPengeluaranRiil =
    params.overrides?.keteranganPengeluaranRiil ?? 'Daftar Riil';

  return {
    uangHarianPerHari,
    jumlahHari,
    totalUangHarian,
    keteranganUangHarian,
    tarifPenginapanPerMalam,
    jumlahMalam,
    menginapDiHotel,
    totalPenginapan,
    keteranganPenginapan,
    tiketTransportUtama,
    transportLokal,
    totalTransport,
    keteranganTransport,
    uangRepresentasiPerHari,
    totalRepresentasi,
    keteranganRepresentasi,
    pengeluaranRiil,
    totalPengeluaranRiil,
    keteranganPengeluaranRiil,
    totalBiaya,
  };
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0));
}

export function formatTanggalIndo(dateStr: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function terbilang(angka: number): string {
  const n = Math.floor(Math.abs(angka));
  if (n === 0) return 'Nol Rupiah';
  const satuan = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];

  const convert = (val: number): string => {
    if (val < 12) return satuan[val];
    if (val < 20) return `${convert(val - 10)} Belas`;
    if (val < 100) {
      const puluhan = Math.floor(val / 10);
      const sisa = val % 10;
      return `${convert(puluhan)} Puluh${sisa > 0 ? ' ' + convert(sisa) : ''}`;
    }
    if (val < 200) return `Seratus${val - 100 > 0 ? ' ' + convert(val - 100) : ''}`;
    if (val < 1000) {
      const ratusan = Math.floor(val / 100);
      const sisa = val % 100;
      return `${convert(ratusan)} Ratus${sisa > 0 ? ' ' + convert(sisa) : ''}`;
    }
    if (val < 2000) return `Seribu${val - 1000 > 0 ? ' ' + convert(val - 1000) : ''}`;
    if (val < 1000000) {
      const ribuan = Math.floor(val / 1000);
      const sisa = val % 1000;
      return `${convert(ribuan)} Ribu${sisa > 0 ? ' ' + convert(sisa) : ''}`;
    }
    if (val < 1000000000) {
      const jutaan = Math.floor(val / 1000000);
      const sisa = val % 1000000;
      return `${convert(jutaan)} Juta${sisa > 0 ? ' ' + convert(sisa) : ''}`;
    }
    const miliaran = Math.floor(val / 1000000000);
    const sisa = val % 1000000000;
    return `${convert(miliaran)} Miliar${sisa > 0 ? ' ' + convert(sisa) : ''}`;
  };

  const prefix = angka < 0 ? 'Minus ' : '';
  return `${prefix}${convert(n).replace(/\s+/g, ' ').trim()} Rupiah`;
}
