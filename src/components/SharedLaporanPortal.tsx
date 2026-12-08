import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Download,
  FileText,
  ImagePlus,
  PenLine,
  Plus,
  Printer,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  InstansiProfile,
  LaporanFotoItem,
  LaporanKegiatanHari,
  SharedLaporanDoc,
  SharedLaporanSubmission,
  SppdRecord,
} from '../types/sppd.ts';
import { formatTanggalIndo, getTingkatBiaya, recalculateCostBreakdown } from '../data/sbmRates.ts';
import { downloadLaporanPerjalananDinasPdf } from '../utils/pdfExport.ts';
import {
  extractFriendlyStorageError,
  getTravelerSubmissionId,
  loadSharedLaporanBundle,
  submitSharedLaporan,
} from '../utils/sppdStorage.ts';

interface SharedLaporanPortalProps {
  shareToken: string;
  onExitPortal?: () => void;
}

interface TravelerOption {
  submissionId: string;
  peran: 'Pelaksana Utama' | 'Pengikut';
  nama: string;
  nip: string;
  jabatan: string;
  pangkat?: string;
}

interface ReportFormState {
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
}

function buildDateRange(startStr: string, endStr: string): string[] {
  if (!startStr) return [new Date().toISOString().slice(0, 10)];
  const start = new Date(startStr);
  const end = new Date(endStr || startStr);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return [startStr];
  }
  const dates: string[] = [];
  const cur = new Date(start);
  let guard = 0;
  while (cur <= end && guard < 15) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return dates.length > 0 ? dates : [startStr];
}

async function compressFotoDokumentasi(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 720;
      const scale =
        img.width > maxDim || img.height > maxDim
          ? maxDim / Math.max(img.width, img.height)
          : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let out = canvas.toDataURL('image/jpeg', 0.72);
      if (out.length > 200000) {
        out = canvas.toDataURL('image/jpeg', 0.52);
      }
      resolve(out);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function makeInitialForm(
  link: SharedLaporanDoc,
  existing?: SharedLaporanSubmission
): ReportFormState {
  if (existing) {
    return {
      tanggalLaporan:
        existing.tanggalLaporan || link.tanggalKembali || new Date().toISOString().slice(0, 10),
      instansiTujuan: existing.instansiTujuan || `${link.kotaTujuan}, ${link.provinsiTujuan}`,
      pejabatDitemui: existing.pejabatDitemui || '',
      pendahuluan: existing.pendahuluan || '',
      ringkasanKegiatan: existing.ringkasanKegiatan || '',
      uraianHarian: existing.uraianHarian || [],
      hasilDicapai: existing.hasilDicapai || '',
      kendalaHambatan: existing.kendalaHambatan || '',
      saranTindakLanjut: existing.saranTindakLanjut || '',
      penutup: existing.penutup || '',
      dokumentasiFoto: existing.dokumentasiFoto || [],
    };
  }
  return {
    tanggalLaporan: link.tanggalKembali || new Date().toISOString().slice(0, 10),
    instansiTujuan: `${link.kotaTujuan}, ${link.provinsiTujuan}`,
    pejabatDitemui: '',
    pendahuluan: '',
    ringkasanKegiatan: '',
    uraianHarian: [],
    hasilDicapai: '',
    kendalaHambatan: '',
    saranTindakLanjut: '',
    penutup: '',
    dokumentasiFoto: [],
  };
}

export function SharedLaporanPortal({
  shareToken,
  onExitPortal,
}: SharedLaporanPortalProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [linkDoc, setLinkDoc] = useState<SharedLaporanDoc | null>(null);
  const [linkSource, setLinkSource] = useState<'cloud' | 'server'>('server');
  const [submissions, setSubmissions] = useState<SharedLaporanSubmission[]>([]);
  const [selectedSubId, setSelectedSubId] = useState<string>('utama');
  const [tab, setTab] = useState<'editor' | 'preview'>('editor');
  const [form, setForm] = useState<ReportFormState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const fotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    async function fetchBundle() {
      setLoading(true);
      setLoadError(null);
      try {
        const bundle = await loadSharedLaporanBundle(shareToken);
        if (!active) return;
        setLinkDoc(bundle.link);
        setLinkSource(bundle.source);
        setSubmissions(bundle.submissions);
        const firstSub = bundle.submissions.find((s) => s.submissionId === 'utama');
        setSelectedSubId('utama');
        setForm(makeInitialForm(bundle.link, firstSub));
      } catch (err) {
        if (!active) return;
        setLoadError(extractFriendlyStorageError(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchBundle();
    return () => {
      active = false;
    };
  }, [shareToken]);

  const travelers: TravelerOption[] = useMemo(() => {
    if (!linkDoc) return [];
    const list: TravelerOption[] = [
      {
        submissionId: 'utama',
        peran: 'Pelaksana Utama',
        nama: linkDoc.pelaksana.nama,
        nip: linkDoc.pelaksana.nip,
        jabatan: linkDoc.pelaksana.jabatan,
        pangkat: linkDoc.pelaksana.pangkat,
      },
    ];
    (linkDoc.pengikut || []).forEach((p, idx) => {
      list.push({
        submissionId: getTravelerSubmissionId('Pengikut', p.id, idx),
        peran: 'Pengikut',
        nama: p.nama,
        nip: p.nip,
        jabatan: p.jabatan,
      });
    });
    return list;
  }, [linkDoc]);

  const activeTraveler =
    travelers.find((t) => t.submissionId === selectedSubId) || travelers[0] || null;

  const existingSubmission = useMemo(
    () => submissions.find((s) => s.submissionId === selectedSubId) || null,
    [submissions, selectedSubId]
  );

  const handleSelectTraveler = (subId: string) => {
    if (!linkDoc) return;
    setSelectedSubId(subId);
    const existing = submissions.find((s) => s.submissionId === subId);
    setForm(makeInitialForm(linkDoc, existing));
    setNotice(null);
    setErrorNotice(null);
  };

  const updateField = (patch: Partial<ReportFormState>) => {
    setForm((prev) => (prev ? { ...prev, ...patch } : prev));
    setNotice(null);
    setErrorNotice(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-md w-full text-center space-y-3">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-900">
            Memuat Formulir Laporan Perjalanan Dinas...
          </p>
          <p className="text-xs text-slate-500">
            Menyiapkan rincian penugasan sesuai Surat Tugas.
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !linkDoc || !form || !activeTraveler) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-md w-full text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-600 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h1 className="text-base font-bold text-slate-900">
              Tautan Laporan Tidak Dapat Dibuka
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {loadError || 'Tautan tidak ditemukan atau sudah dinonaktifkan oleh operator.'}
            </p>
          </div>
          {onExitPortal && (
            <button
              type="button"
              onClick={onExitPortal}
              className="inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Kembali ke Halaman Utama
            </button>
          )}
        </div>
      </div>
    );
  }

  const buildSyntheticRecordAndInstansi = (): {
    record: SppdRecord;
    instansi: InstansiProfile;
  } => {
    const instansi: InstansiProfile = {
      namaInstansiInduk: linkDoc.instansiRingkas.namaInstansiInduk,
      namaUnitKerja: linkDoc.instansiRingkas.namaUnitKerja,
      alamat: linkDoc.instansiRingkas.alamat,
      telepon: linkDoc.instansiRingkas.telepon,
      email: linkDoc.instansiRingkas.email,
      website: linkDoc.instansiRingkas.website,
      kotaKedudukan: linkDoc.instansiRingkas.kotaKedudukan,
      kodeSatker: '-',
      kopSuratImage: linkDoc.instansiRingkas.kopSuratImage || '',
      pejabatDefault: linkDoc.pejabatPenandatangan,
      ppkDefault: linkDoc.pejabatPenandatangan,
    };

    const dummyBiaya = recalculateCostBreakdown({
      provinsi: linkDoc.provinsiTujuan,
      golongan: 'Golongan III',
      moda: 'Kendaraan Dinas',
      jumlahHari: linkDoc.lamaHari,
    });

    const record: SppdRecord = {
      id: linkDoc.recordId,
      nomorSuratTugas: linkDoc.nomorSuratTugas,
      nomorSppd: linkDoc.nomorSppd,
      tanggalSurat: linkDoc.tanggalSurat,
      status: 'Terverifikasi',
      pelaksana: linkDoc.pelaksana as SppdRecord['pelaksana'],
      pengikut: linkDoc.pengikut,
      dasarSurat: linkDoc.dasarSurat,
      maksudPerjalanan: linkDoc.maksudPerjalanan,
      kotaAsal: linkDoc.kotaAsal,
      provinsiTujuan: linkDoc.provinsiTujuan,
      kotaTujuan: linkDoc.kotaTujuan,
      modaTransportasi: linkDoc.modaTransportasi as SppdRecord['modaTransportasi'],
      tingkatBiaya: getTingkatBiaya('Golongan III'),
      tanggalBerangkat: linkDoc.tanggalBerangkat,
      tanggalKembali: linkDoc.tanggalKembali,
      lamaHari: linkDoc.lamaHari,
      kodeAkun: '524111',
      pejabatPenandatangan: linkDoc.pejabatPenandatangan,
      ppk: linkDoc.pejabatPenandatangan,
      biaya: dummyBiaya,
      tte: {
        signed: false,
        signatureId: '',
        hashSha256: '',
        signedAt: '',
        signerName: linkDoc.pejabatPenandatangan.nama,
        signerNip: linkDoc.pejabatPenandatangan.nip,
        signerTitle: linkDoc.pejabatPenandatangan.jabatan,
        certificateAuthority: 'BSrE - BSSN',
        algorithm: 'SHA-256',
        verificationUrl: '',
      },
      lpj: {
        tanggalLaporan: form.tanggalLaporan,
        instansiTujuan: form.instansiTujuan,
        pejabatDitemui: form.pejabatDitemui,
        pendahuluan: form.pendahuluan,
        ringkasanKegiatan: form.ringkasanKegiatan,
        uraianHarian: form.uraianHarian,
        hasilDicapai: form.hasilDicapai,
        kendalaHambatan: form.kendalaHambatan,
        saranTindakLanjut: form.saranTindakLanjut,
        penutup: form.penutup,
        dokumentasiFoto: form.dokumentasiFoto,
        realisasiTransport: 0,
        realisasiPenginapan: 0,
        realisasiUangHarian: 0,
        realisasiLainnya: 0,
        totalRealisasi: 0,
        selisihAnggaran: 0,
        buktiPendukung: [],
        catatanBendahara: '',
        statusVerifikasiLpj: 'Belum Diajukan',
      },
      createdAt: linkDoc.createdAt,
      updatedAt: linkDoc.updatedAt,
    };

    return { record, instansi };
  };

  const defaultPendahuluan = `Berdasarkan Surat Tugas Nomor ${linkDoc.nomorSuratTugas} tanggal ${formatTanggalIndo(linkDoc.tanggalSurat)}, saya (${activeTraveler.nama}) telah melaksanakan perjalanan dinas ke ${linkDoc.kotaTujuan}, Provinsi ${linkDoc.provinsiTujuan} pada tanggal ${formatTanggalIndo(linkDoc.tanggalBerangkat)} s.d. ${formatTanggalIndo(linkDoc.tanggalKembali)} dalam rangka ${linkDoc.maksudPerjalanan}`;
  const defaultPenutup =
    'Demikian laporan pelaksanaan perjalanan dinas ini saya buat dengan sebenar-benarnya sebagai bentuk pertanggungjawaban pelaksanaan tugas kepada pimpinan.';

  const handleGenerateTemplate = () => {
    const dates = buildDateRange(linkDoc.tanggalBerangkat, linkDoc.tanggalKembali);
    const defaultAgenda: LaporanKegiatanHari[] = dates.map((tgl, idx) => {
      if (dates.length === 1) {
        return {
          id: `hr-${Date.now()}-${idx}`,
          tanggal: tgl,
          waktu: '08.00 – 16.00 WIB',
          lokasi: form.instansiTujuan || linkDoc.kotaTujuan,
          uraian: `Berangkat dari ${linkDoc.kotaAsal} menuju ${linkDoc.kotaTujuan}, melaksanakan ${linkDoc.maksudPerjalanan}, dan kembali ke ${linkDoc.kotaAsal}.`,
        };
      }
      if (idx === 0) {
        return {
          id: `hr-${Date.now()}-${idx}`,
          tanggal: tgl,
          waktu: '08.00 – 17.00 WIB',
          lokasi: `${linkDoc.kotaAsal} → ${linkDoc.kotaTujuan}`,
          uraian: `Keberangkatan dari ${linkDoc.kotaAsal}, registrasi dan koordinasi awal di ${form.instansiTujuan || linkDoc.kotaTujuan}.`,
        };
      }
      if (idx === dates.length - 1) {
        return {
          id: `hr-${Date.now()}-${idx}`,
          tanggal: tgl,
          waktu: '08.30 – 16.00 WIB',
          lokasi: `${linkDoc.kotaTujuan} → ${linkDoc.kotaAsal}`,
          uraian: `Penyelesaian materi/evaluasi kegiatan, pengesahan visum SPPD, dan perjalanan kembali ke ${linkDoc.kotaAsal}.`,
        };
      }
      return {
        id: `hr-${Date.now()}-${idx}`,
        tanggal: tgl,
        waktu: '08.30 – 16.30 WIB',
        lokasi: form.instansiTujuan || linkDoc.kotaTujuan,
        uraian: `Pelaksanaan agenda inti: ${linkDoc.maksudPerjalanan}`,
      };
    });

    updateField({
      pendahuluan: form.pendahuluan.trim() || defaultPendahuluan,
      ringkasanKegiatan:
        form.ringkasanKegiatan.trim() ||
        `Pelaksanaan ${linkDoc.maksudPerjalanan} di ${form.instansiTujuan || linkDoc.kotaTujuan} berjalan dengan tertib dan lancar sesuai jadwal penugasan.`,
      uraianHarian: form.uraianHarian.length > 0 ? form.uraianHarian : defaultAgenda,
      kendalaHambatan:
        form.kendalaHambatan.trim() ||
        'Seluruh rangkaian kegiatan berjalan lancar dan tidak ditemukan kendala berarti di lapangan.',
      saranTindakLanjut:
        form.saranTindakLanjut.trim() ||
        'Hasil koordinasi perlu ditindaklanjuti pada tingkat unit kerja dan disosialisasikan kepada pihak terkait.',
      penutup: form.penutup.trim() || defaultPenutup,
    });
    setNotice('Template isi laporan berhasil diterapkan. Silakan lengkapi sesuai kegiatan Anda lalu klik Kirim Laporan Perjalanan Dinas.');
  };

  const handleAddAgenda = () => {
    const nextItem: LaporanKegiatanHari = {
      id: `hr-${Date.now()}`,
      tanggal: linkDoc.tanggalBerangkat,
      waktu: '08.30 – 16.00 WIB',
      lokasi: form.instansiTujuan || linkDoc.kotaTujuan,
      uraian: '',
    };
    updateField({ uraianHarian: [...form.uraianHarian, nextItem] });
  };

  const handleGenerateAgendaDates = () => {
    const dates = buildDateRange(linkDoc.tanggalBerangkat, linkDoc.tanggalKembali);
    const items: LaporanKegiatanHari[] = dates.map((tgl, idx) => ({
      id: `hr-${Date.now()}-${idx}`,
      tanggal: tgl,
      waktu: '08.00 – 16.00 WIB',
      lokasi: form.instansiTujuan || linkDoc.kotaTujuan,
      uraian: '',
    }));
    updateField({ uraianHarian: [...form.uraianHarian, ...items] });
  };

  const handleUploadFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorNotice(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorNotice('File dokumentasi harus berupa gambar (JPG, PNG, atau WEBP).');
      return;
    }
    if (form.dokumentasiFoto.length >= 3) {
      setErrorNotice('Maksimal 3 foto dokumentasi per laporan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      const compressed = await compressFotoDokumentasi(raw);
      updateField({
        dokumentasiFoto: [
          ...form.dokumentasiFoto,
          {
            id: `foto-${Date.now()}`,
            caption: file.name.replace(/\.[^/.]+$/, ''),
            dataUrl: compressed,
          },
        ],
      });
      if (fotoInputRef.current) fotoInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    const hasAnyContent =
      Boolean(form.ringkasanKegiatan.trim()) ||
      form.uraianHarian.length > 0 ||
      Boolean(form.pendahuluan.trim()) ||
      Boolean(form.hasilDicapai.trim()) ||
      Boolean(form.pejabatDitemui.trim()) ||
      Boolean(form.kendalaHambatan.trim()) ||
      Boolean(form.saranTindakLanjut.trim()) ||
      form.dokumentasiFoto.length > 0;

    if (!hasAnyContent) {
      setErrorNotice(
        'Mohon isi minimal satu bagian laporan (misalnya Pendahuluan, Ringkasan Kegiatan, Hasil, atau Agenda Harian) sebelum mengirim. Anda juga dapat menekan tombol "Isi Template".'
      );
      return;
    }

    setSubmitting(true);
    setErrorNotice(null);
    setNotice(null);
    try {
      const saved = await submitSharedLaporan(
        linkDoc,
        {
          submissionId: activeTraveler.submissionId,
          peran: activeTraveler.peran,
          pelaporNama: activeTraveler.nama,
          pelaporNip: activeTraveler.nip,
          pelaporJabatan: activeTraveler.jabatan,
          pelaporPangkat: activeTraveler.pangkat || '',
          ...form,
        },
        linkSource
      );
      setSubmissions((prev) => {
        const filtered = prev.filter((s) => s.submissionId !== saved.submissionId);
        return [saved, ...filtered];
      });
      setNotice(
        `Laporan atas nama ${activeTraveler.nama} berhasil dikirim dan tersimpan pada sistem.`
      );
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const { record, instansi } = buildSyntheticRecordAndInstansi();
      await downloadLaporanPerjalananDinasPdf(record, instansi, {
        nama: activeTraveler.nama,
        nip: activeTraveler.nip,
        jabatan: activeTraveler.jabatan,
        pangkat: activeTraveler.pangkat,
        peran: activeTraveler.peran,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Minimal Portal Topbar */}
      <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900">
                e-SPPD
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="text-xs font-semibold text-slate-600 truncate">
                Portal Laporan Pegawai
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {linkDoc.instansiRingkas.namaUnitKerja} · {linkDoc.nomorSuratTugas}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onExitPortal && (
              <button
                type="button"
                onClick={onExitPortal}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Buka Aplikasi Utama
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Assignment Header Card */}
        <section className="no-print bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Surat Tugas {linkDoc.nomorSuratTugas} · SPPD {linkDoc.nomorSppd}
              </p>
              <h1 className="text-lg font-bold text-slate-900">
                Laporan Pelaksanaan Perjalanan Dinas
              </h1>
              <p className="text-xs text-slate-600 leading-relaxed">
                {linkDoc.maksudPerjalanan}
              </p>
            </div>
            <div className="shrink-0 text-xs bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 space-y-1">
              <div className="font-semibold text-slate-800">
                {linkDoc.kotaTujuan}, {linkDoc.provinsiTujuan}
              </div>
              <div className="text-slate-500 tabular-nums">
                {formatTanggalIndo(linkDoc.tanggalBerangkat)} s.d.{' '}
                {formatTanggalIndo(linkDoc.tanggalKembali)} ({linkDoc.lamaHari} hari)
              </div>
            </div>
          </div>

          {/* Traveler Selector (Pelaksana & Pengikut masing-masing) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <Users className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <span>
                  Pilih Nama Anda untuk Membuat / Memperbarui Laporan Masing-Masing:
                </span>
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {submissions.length}/{travelers.length} laporan masuk
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {travelers.map((t) => {
                const active = t.submissionId === activeTraveler.submissionId;
                const submitted = submissions.find(
                  (s) => s.submissionId === t.submissionId
                );
                return (
                  <button
                    key={t.submissionId}
                    type="button"
                    onClick={() => handleSelectTraveler(t.submissionId)}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wide ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {t.peran}
                      </span>
                      {submitted ? (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                            active ? 'text-emerald-300' : 'text-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Terkirim</span>
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] ${
                            active ? 'text-slate-400' : 'text-slate-400'
                          }`}
                        >
                          Belum diisi
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-bold truncate">{t.nama}</p>
                    <p
                      className={`text-[11px] truncate ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {t.jabatan || t.nip}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Action Toolbar */}
        <div className="no-print bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setTab('editor')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'editor'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Isi Laporan ({activeTraveler.nama.split(',')[0]})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pratinjau A4</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Isi Template</span>
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{downloading ? 'Menyiapkan...' : 'Unduh PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('preview');
                setTimeout(() => window.print(), 100);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {submitting
                  ? 'Mengirim...'
                  : existingSubmission
                    ? 'Perbarui Laporan Saya'
                    : 'Kirim Laporan Saya'}
              </span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="no-print px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-center gap-2">
            <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {errorNotice && (
          <div className="no-print px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
            {errorNotice}
          </div>
        )}

        {tab === 'editor' ? (
          <div className="space-y-6">
            {/* 01. Identitas & Kunjungan */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    01. Identitas Pelapor &amp; Tempat Kunjungan
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pelapor: <strong>{activeTraveler.nama}</strong> ({activeTraveler.peran})
                    {existingSubmission && (
                      <>
                        {' '}
                        · Terakhir diperbarui{' '}
                        {new Date(existingSubmission.updatedAt).toLocaleString('id-ID')}
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Laporan
                  </label>
                  <input
                    type="date"
                    value={form.tanggalLaporan}
                    onChange={(e) =>
                      updateField({ tanggalLaporan: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Instansi / Tempat Dikunjungi
                  </label>
                  <input
                    type="text"
                    value={form.instansiTujuan}
                    onChange={(e) =>
                      updateField({ instansiTujuan: e.target.value })
                    }
                    placeholder="Contoh: Dinas Pendidikan Prov. Kep. Babel"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pejabat yang Ditemui
                  </label>
                  <input
                    type="text"
                    value={form.pejabatDitemui}
                    onChange={(e) =>
                      updateField({ pejabatDitemui: e.target.value })
                    }
                    placeholder="Nama & jabatan"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pendahuluan / Latar Belakang Penugasan
                </label>
                <textarea
                  rows={3}
                  value={form.pendahuluan}
                  onChange={(e) => updateField({ pendahuluan: e.target.value })}
                  placeholder={defaultPendahuluan}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ringkasan Pelaksanaan Kegiatan
                </label>
                <textarea
                  rows={3}
                  value={form.ringkasanKegiatan}
                  onChange={(e) =>
                    updateField({ ringkasanKegiatan: e.target.value })
                  }
                  placeholder="Tuliskan ringkasan kegiatan yang Anda ikuti selama perjalanan dinas..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>
            </div>

            {/* 02. Kronologi Harian */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    02. Rincian Kegiatan Harian
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Uraikan agenda dan aktivitas harian Anda selama perjalanan.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateAgendaDates}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Generate Tanggal ({linkDoc.lamaHari} hr)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddAgenda}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah Baris</span>
                  </button>
                </div>
              </div>

              {form.uraianHarian.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-md p-6 text-center text-xs text-slate-500">
                  Belum ada rincian agenda harian. Klik <strong>Generate Tanggal</strong> atau{' '}
                  <strong>Tambah Baris</strong> untuk menambahkan kegiatan.
                </div>
              ) : (
                <div className="space-y-3">
                  {form.uraianHarian.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-md space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Agenda #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateField({
                              uraianHarian: form.uraianHarian.filter(
                                (u) => u.id !== item.id
                              ),
                            })
                          }
                          className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                          title="Hapus baris"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="date"
                          value={item.tanggal}
                          onChange={(e) =>
                            updateField({
                              uraianHarian: form.uraianHarian.map((u) =>
                                u.id === item.id ? { ...u, tanggal: e.target.value } : u
                              ),
                            })
                          }
                          className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="text"
                          value={item.waktu}
                          onChange={(e) =>
                            updateField({
                              uraianHarian: form.uraianHarian.map((u) =>
                                u.id === item.id ? { ...u, waktu: e.target.value } : u
                              ),
                            })
                          }
                          placeholder="08.00 – 16.00 WIB"
                          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="text"
                          value={item.lokasi}
                          onChange={(e) =>
                            updateField({
                              uraianHarian: form.uraianHarian.map((u) =>
                                u.id === item.id ? { ...u, lokasi: e.target.value } : u
                              ),
                            })
                          }
                          placeholder="Lokasi kegiatan"
                          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={item.uraian}
                        onChange={(e) =>
                          updateField({
                            uraianHarian: form.uraianHarian.map((u) =>
                              u.id === item.id ? { ...u, uraian: e.target.value } : u
                            ),
                          })
                        }
                        placeholder="Uraikan aktivitas yang dilaksanakan..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 03. Hasil, Kendala, Saran, Penutup & Foto */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  03. Hasil Kegiatan, Saran &amp; Dokumentasi
                </h2>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hasil yang Dicapai / Output Tugas
                </label>
                <textarea
                  rows={3}
                  value={form.hasilDicapai}
                  onChange={(e) => updateField({ hasilDicapai: e.target.value })}
                  placeholder="Tuliskan hasil, kesepakatan, atau output tugas Anda..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kendala / Hambatan di Lapangan
                  </label>
                  <textarea
                    rows={3}
                    value={form.kendalaHambatan}
                    onChange={(e) =>
                      updateField({ kendalaHambatan: e.target.value })
                    }
                    placeholder="Kosongkan jika tidak ada kendala..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Saran &amp; Tindak Lanjut
                  </label>
                  <textarea
                    rows={3}
                    value={form.saranTindakLanjut}
                    onChange={(e) =>
                      updateField({ saranTindakLanjut: e.target.value })
                    }
                    placeholder="Langkah tindak lanjut untuk unit kerja / pimpinan..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kalimat Penutup
                </label>
                <textarea
                  rows={2}
                  value={form.penutup}
                  onChange={(e) => updateField({ penutup: e.target.value })}
                  placeholder={defaultPenutup}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>

              {/* Foto Upload */}
              <div className="pt-2 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Foto Dokumentasi Kegiatan (Maksimal 3 Foto)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Terlampir {form.dokumentasiFoto.length}/3 foto.
                    </p>
                  </div>
                  <input
                    ref={fotoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadFoto}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={form.dokumentasiFoto.length >= 3}
                    onClick={() => fotoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Unggah Foto</span>
                  </button>
                </div>

                {form.dokumentasiFoto.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {form.dokumentasiFoto.map((foto) => (
                      <div
                        key={foto.id}
                        className="border border-slate-200 rounded-md p-2 space-y-2"
                      >
                        <img
                          src={foto.dataUrl}
                          alt={foto.caption || 'Dokumentasi kegiatan'}
                          referrerPolicy="no-referrer"
                          className="w-full h-32 object-cover rounded bg-slate-100"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={foto.caption}
                            onChange={(e) =>
                              updateField({
                                dokumentasiFoto: form.dokumentasiFoto.map((f) =>
                                  f.id === foto.id
                                    ? { ...f, caption: e.target.value }
                                    : f
                                ),
                              })
                            }
                            placeholder="Keterangan foto..."
                            className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded min-w-0"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateField({
                                dokumentasiFoto: form.dokumentasiFoto.filter(
                                  (f) => f.id !== foto.id
                                ),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Hapus foto"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {notice && (
                <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{notice}</span>
                </div>
              )}

              {errorNotice && (
                <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorNotice}</span>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  {existingSubmission
                    ? `Status: Terkirim (${new Date(existingSubmission.updatedAt).toLocaleString('id-ID')})`
                    : `Pelapor aktif: ${activeTraveler.nama}`}
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Mengirim Laporan...'
                      : existingSubmission
                        ? 'Simpan Perubahan Laporan'
                        : 'Kirim Laporan Perjalanan Dinas'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Official A4 Preview */
          <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-lg p-8 sm:p-12 print-only-sheet text-slate-900 space-y-6 text-sm leading-relaxed">
            {linkDoc.instansiRingkas.kopSuratImage ? (
              <div className="pb-3 border-b-2 border-slate-900">
                <img
                  src={linkDoc.instansiRingkas.kopSuratImage}
                  alt="Kop Surat Instansi"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-36 object-contain mx-auto"
                />
              </div>
            ) : (
              <div className="text-center pb-4 border-b-4 border-double border-slate-900">
                <p className="text-xs font-bold tracking-wide text-slate-800">
                  {linkDoc.instansiRingkas.namaInstansiInduk}
                </p>
                <p className="text-base font-bold text-slate-950 mt-0.5">
                  {linkDoc.instansiRingkas.namaUnitKerja}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {linkDoc.instansiRingkas.alamat}
                </p>
                <p className="text-xs text-slate-600">
                  Telp: {linkDoc.instansiRingkas.telepon} · Surel:{' '}
                  {linkDoc.instansiRingkas.email}
                </p>
              </div>
            )}

            <div className="text-center">
              <h2 className="text-base font-bold tracking-wider underline underline-offset-4">
                LAPORAN PELAKSANAAN PERJALANAN DINAS
              </h2>
              <p className="mt-1 font-mono text-xs text-slate-700">
                Surat Tugas: {linkDoc.nomorSuratTugas} · SPPD: {linkDoc.nomorSppd}
              </p>
            </div>

            <section className="space-y-2 text-xs">
              <h3 className="text-sm font-bold text-slate-900">
                I. IDENTITAS PELAKSANA &amp; DASAR PENUGASAN
              </h3>
              <div className="grid grid-cols-12 gap-y-1.5">
                <span className="col-span-4 text-slate-600">Penyusun Laporan</span>
                <span className="col-span-8 font-semibold">
                  : {activeTraveler.nama}{' '}
                  {activeTraveler.nip && activeTraveler.nip !== '-'
                    ? `(NIP. ${activeTraveler.nip})`
                    : ''}
                </span>
                <span className="col-span-4 text-slate-600">Jabatan / Peran</span>
                <span className="col-span-8">
                  : {activeTraveler.jabatan || '-'} ({activeTraveler.peran})
                </span>
                <span className="col-span-4 text-slate-600">Dasar Surat Tugas</span>
                <span className="col-span-8">: {linkDoc.dasarSurat}</span>
                <span className="col-span-4 text-slate-600">Maksud Perjalanan</span>
                <span className="col-span-8">: {linkDoc.maksudPerjalanan}</span>
                <span className="col-span-4 text-slate-600">Tempat Tujuan</span>
                <span className="col-span-8">
                  : {linkDoc.kotaTujuan}, Provinsi {linkDoc.provinsiTujuan} (
                  {linkDoc.modaTransportasi})
                </span>
                <span className="col-span-4 text-slate-600">Waktu Pelaksanaan</span>
                <span className="col-span-8">
                  : {formatTanggalIndo(linkDoc.tanggalBerangkat)} s.d.{' '}
                  {formatTanggalIndo(linkDoc.tanggalKembali)} ({linkDoc.lamaHari} hari)
                </span>
                <span className="col-span-4 text-slate-600">Instansi Dikunjungi</span>
                <span className="col-span-8">: {form.instansiTujuan || '-'}</span>
                <span className="col-span-4 text-slate-600">Pejabat Ditemui</span>
                <span className="col-span-8">: {form.pejabatDitemui || '-'}</span>
              </div>
            </section>

            <section className="space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">II. PENDAHULUAN</h3>
              <p className="text-slate-800 whitespace-pre-line">
                {form.pendahuluan.trim() || defaultPendahuluan}
              </p>
            </section>

            <section className="space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">
                III. URAIAN PELAKSANAAN KEGIATAN
              </h3>
              {form.ringkasanKegiatan.trim() && (
                <p className="text-slate-800 whitespace-pre-line">
                  {form.ringkasanKegiatan}
                </p>
              )}
              {form.uraianHarian.length > 0 && (
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-semibold">
                      <th className="border border-slate-300 p-2 w-10 text-center">No.</th>
                      <th className="border border-slate-300 p-2 w-40">
                        Tanggal &amp; Waktu
                      </th>
                      <th className="border border-slate-300 p-2 w-44">
                        Lokasi / Tempat
                      </th>
                      <th className="border border-slate-300 p-2">Uraian Kegiatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.uraianHarian.map((item, idx) => (
                      <tr key={item.id} className="align-top">
                        <td className="border border-slate-300 p-2 text-center">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 p-2">
                          <div className="font-medium">
                            {formatTanggalIndo(item.tanggal)}
                          </div>
                          {item.waktu && (
                            <div className="text-slate-500">{item.waktu}</div>
                          )}
                        </td>
                        <td className="border border-slate-300 p-2">
                          {item.lokasi || '-'}
                        </td>
                        <td className="border border-slate-300 p-2 whitespace-pre-line">
                          {item.uraian || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">IV. HASIL YANG DICAPAI</h3>
              <p className="text-slate-800 whitespace-pre-line">
                {form.hasilDicapai.trim() || 'Belum ada uraian hasil yang dicapai.'}
              </p>
            </section>

            <section className="space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">
                V. KENDALA &amp; SARAN TINDAK LANJUT
              </h3>
              <p className="text-slate-800 whitespace-pre-line">
                <strong>Kendala / Hambatan:</strong>{' '}
                {form.kendalaHambatan.trim() ||
                  'Tidak ada kendala berarti selama pelaksanaan tugas.'}
              </p>
              <p className="text-slate-800 whitespace-pre-line">
                <strong>Saran / Tindak Lanjut:</strong>{' '}
                {form.saranTindakLanjut.trim() ||
                  'Melakukan diseminasi hasil dan tindak lanjut sesuai arahan pimpinan.'}
              </p>
            </section>

            <section className="space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">VI. PENUTUP</h3>
              <p className="text-slate-800 whitespace-pre-line">
                {form.penutup.trim() || defaultPenutup}
              </p>
            </section>

            {form.dokumentasiFoto.length > 0 && (
              <section className="space-y-2.5 text-xs">
                <h3 className="text-sm font-bold text-slate-900">
                  VII. DOKUMENTASI KEGIATAN
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {form.dokumentasiFoto.map((foto, idx) => (
                    <figure
                      key={foto.id}
                      className="border border-slate-200 rounded p-2 space-y-1.5"
                    >
                      <img
                        src={foto.dataUrl}
                        alt={foto.caption || `Dokumentasi ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-44 object-cover rounded"
                      />
                      <figcaption className="text-[11px] text-slate-600 text-center">
                        {foto.caption || `Dokumentasi Kegiatan ${idx + 1}`}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            <div className="pt-8 grid grid-cols-2 gap-8 text-xs">
              <div className="space-y-1">
                <p>Mengetahui,</p>
                <p className="font-semibold">{linkDoc.pejabatPenandatangan.jabatan},</p>
                <div className="pt-14 font-bold">{linkDoc.pejabatPenandatangan.nama}</div>
                <div className="font-mono">NIP. {linkDoc.pejabatPenandatangan.nip}</div>
              </div>
              <div className="space-y-1">
                <p>
                  {linkDoc.instansiRingkas.kotaKedudukan},{' '}
                  {formatTanggalIndo(form.tanggalLaporan || linkDoc.tanggalKembali)}
                </p>
                <p className="font-semibold">Yang Melaksanakan Tugas / Pelapor,</p>
                <div className="pt-14 font-bold">{activeTraveler.nama}</div>
                <div className="font-mono">NIP. {activeTraveler.nip || '-'}</div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
