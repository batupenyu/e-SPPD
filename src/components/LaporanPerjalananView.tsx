import { useEffect, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  MessageSquareShare,
  PenLine,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  InstansiProfile,
  LaporanFotoItem,
  LaporanKegiatanHari,
  LpjReport,
  SharedLaporanSubmission,
  SppdRecord,
} from '../types/sppd.ts';
import { formatTanggalIndo } from '../data/sbmRates.ts';
import { downloadLaporanPerjalananDinasPdf } from '../utils/pdfExport.ts';
import {
  buildShareLaporanUrl,
  ensureShareLinkForRecord,
  extractFriendlyStorageError,
  fetchIncomingSharedSubmissions,
  revokeShareLinkForRecord,
  updateSppdRecord,
} from '../utils/sppdStorage.ts';

interface LaporanPerjalananViewProps {
  records: SppdRecord[];
  selectedRecordId: string | null;
  instansi: InstansiProfile;
  uid?: string | null;
  onSelectRecord: (id: string) => void;
  onUpdateRecord: (updated: SppdRecord) => void;
  onOpenSharePortal?: (token: string) => void;
}

type LaporanTab = 'editor' | 'preview';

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
      const maxDim = 800;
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
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function LaporanPerjalananView({
  records,
  selectedRecordId,
  instansi,
  uid,
  onSelectRecord,
  onUpdateRecord,
  onOpenSharePortal,
}: LaporanPerjalananViewProps) {
  const activeRecord =
    records.find((r) => r.id === selectedRecordId) || records[0] || null;

  const [tab, setTab] = useState<LaporanTab>('editor');
  const [form, setForm] = useState<LpjReport | null>(
    activeRecord ? activeRecord.lpj : null
  );
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [syncingIncoming, setSyncingIncoming] = useState(false);
  const [incomingReports, setIncomingReports] = useState<SharedLaporanSubmission[]>(
    activeRecord?.lpj.laporanPegawai || []
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const fotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeRecord) {
      setForm({
        ...activeRecord.lpj,
        tanggalLaporan:
          activeRecord.lpj.tanggalLaporan ||
          activeRecord.tanggalKembali ||
          new Date().toISOString().slice(0, 10),
        uraianHarian: activeRecord.lpj.uraianHarian || [],
        dokumentasiFoto: activeRecord.lpj.dokumentasiFoto || [],
      });
      setIncomingReports(activeRecord.lpj.laporanPegawai || []);
      setNotice(null);
      setErrorNotice(null);
    }
  }, [activeRecord]);

  useEffect(() => {
    let active = true;
    async function loadIncoming() {
      if (!activeRecord?.lpj.shareToken) return;
      try {
        const list = await fetchIncomingSharedSubmissions(activeRecord, uid);
        if (active) {
          setIncomingReports(list);
        }
      } catch {
        // Silent background refresh fallback
      }
    }
    loadIncoming();
    return () => {
      active = false;
    };
  }, [activeRecord?.id, activeRecord?.lpj.shareToken, uid]);

  if (!activeRecord || !form) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada perjalanan dinas untuk dibuatkan laporan
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Buat pengajuan perjalanan dinas terlebih dahulu untuk menyusun Laporan Pelaksanaan Perjalanan Dinas.
        </p>
      </div>
    );
  }

  const updateField = (patch: Partial<LpjReport>) => {
    setForm((prev) => (prev ? { ...prev, ...patch } : prev));
    setNotice(null);
    setErrorNotice(null);
  };

  const handleGenerateTemplate = () => {
    const dates = buildDateRange(
      activeRecord.tanggalBerangkat,
      activeRecord.tanggalKembali
    );
    const defaultAgenda: LaporanKegiatanHari[] = dates.map((tgl, idx) => {
      if (dates.length === 1) {
        return {
          id: `hr-${Date.now()}-${idx}`,
          tanggal: tgl,
          waktu: '08.00 – 16.00 WIB',
          lokasi: form.instansiTujuan || activeRecord.kotaTujuan,
          uraian: `Berangkat dari ${activeRecord.kotaAsal} menuju ${activeRecord.kotaTujuan}, melaksanakan ${activeRecord.maksudPerjalanan}, dan kembali ke ${activeRecord.kotaAsal}.`,
        };
      }
      if (idx === 0) {
        return {
          id: `hr-${Date.now()}-${idx}`,
          tanggal: tgl,
          waktu: '08.00 – 17.00 WIB',
          lokasi: `${activeRecord.kotaAsal} → ${activeRecord.kotaTujuan}`,
          uraian: `Keberangkatan dari ${activeRecord.kotaAsal}, registrasi dan koordinasi awal di ${form.instansiTujuan || activeRecord.kotaTujuan}.`,
        };
      }
      if (idx === dates.length - 1) {
        return {
          id: `hr-${Date.now()}-${idx}`,
          tanggal: tgl,
          waktu: '08.30 – 16.00 WIB',
          lokasi: `${activeRecord.kotaTujuan} → ${activeRecord.kotaAsal}`,
          uraian: `Penyelesaian materi/evaluasi kegiatan, pengesahan visum SPPD, dan perjalanan kembali ke ${activeRecord.kotaAsal}.`,
        };
      }
      return {
        id: `hr-${Date.now()}-${idx}`,
        tanggal: tgl,
        waktu: '08.30 – 16.30 WIB',
        lokasi: form.instansiTujuan || activeRecord.kotaTujuan,
        uraian: `Pelaksanaan agenda inti: ${activeRecord.maksudPerjalanan}`,
      };
    });

    updateField({
      pendahuluan:
        form.pendahuluan?.trim() ||
        `Berdasarkan Surat Tugas Nomor ${activeRecord.nomorSuratTugas} tanggal ${formatTanggalIndo(activeRecord.tanggalSurat)}, telah dilaksanakan perjalanan dinas ke ${activeRecord.kotaTujuan}, Provinsi ${activeRecord.provinsiTujuan} pada tanggal ${formatTanggalIndo(activeRecord.tanggalBerangkat)} s.d. ${formatTanggalIndo(activeRecord.tanggalKembali)} dalam rangka ${activeRecord.maksudPerjalanan}`,
      uraianHarian:
        (form.uraianHarian || []).length > 0 ? form.uraianHarian : defaultAgenda,
      kendalaHambatan:
        form.kendalaHambatan?.trim() ||
        'Seluruh rangkaian kegiatan berjalan lancar dan tidak ditemukan kendala berarti di lapangan.',
      saranTindakLanjut:
        form.saranTindakLanjut?.trim() ||
        'Hasil koordinasi perlu ditindaklanjuti pada tingkat unit kerja dan disosialisasikan kepada pihak terkait.',
      penutup:
        form.penutup?.trim() ||
        'Demikian laporan pelaksanaan perjalanan dinas ini dibuat dengan sebenar-benarnya sebagai bentuk pertanggungjawaban pelaksanaan tugas kepada pimpinan.',
    });
    setNotice('Template isi laporan berhasil diterapkan. Silakan sesuaikan seperlunya lalu klik Simpan Laporan.');
  };

  const handleAddAgenda = () => {
    const nextItem: LaporanKegiatanHari = {
      id: `hr-${Date.now()}`,
      tanggal: activeRecord.tanggalBerangkat,
      waktu: '08.30 – 16.00 WIB',
      lokasi: form.instansiTujuan || activeRecord.kotaTujuan,
      uraian: '',
    };
    updateField({
      uraianHarian: [...(form.uraianHarian || []), nextItem],
    });
  };

  const handleGenerateAgendaDates = () => {
    const dates = buildDateRange(
      activeRecord.tanggalBerangkat,
      activeRecord.tanggalKembali
    );
    const items: LaporanKegiatanHari[] = dates.map((tgl, idx) => ({
      id: `hr-${Date.now()}-${idx}`,
      tanggal: tgl,
      waktu: '08.00 – 16.00 WIB',
      lokasi: form.instansiTujuan || activeRecord.kotaTujuan,
      uraian: '',
    }));
    updateField({
      uraianHarian: [...(form.uraianHarian || []), ...items],
    });
  };

  const handleUpdateAgenda = (
    id: string,
    patch: Partial<LaporanKegiatanHari>
  ) => {
    updateField({
      uraianHarian: (form.uraianHarian || []).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  };

  const handleRemoveAgenda = (id: string) => {
    updateField({
      uraianHarian: (form.uraianHarian || []).filter((item) => item.id !== id),
    });
  };

  const handleUploadFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorNotice(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorNotice('File dokumentasi harus berupa gambar (JPG, PNG, atau WEBP).');
      return;
    }
    const currentFotos = form.dokumentasiFoto || [];
    if (currentFotos.length >= 3) {
      setErrorNotice('Maksimal 3 foto dokumentasi per laporan agar dokumen tetap ringkas.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      const compressed = await compressFotoDokumentasi(raw);
      const nextFoto: LaporanFotoItem = {
        id: `foto-${Date.now()}`,
        caption: file.name.replace(/\.[^/.]+$/, ''),
        dataUrl: compressed,
      };
      updateField({
        dokumentasiFoto: [...currentFotos, nextFoto],
      });
      if (fotoInputRef.current) fotoInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorNotice(null);
    setNotice(null);
    try {
      const updated = await updateSppdRecord(
        activeRecord.id,
        { lpj: form },
        activeRecord,
        records,
        uid
      );
      onUpdateRecord(updated);
      setNotice('Laporan perjalanan dinas berhasil disimpan dan disinkronkan.');
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadLaporanPerjalananDinasPdf(
        { ...activeRecord, lpj: form },
        instansi
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleGenerateAndCopyLink = async () => {
    setSharing(true);
    setErrorNotice(null);
    try {
      const { shareUrl, updatedRecord, cloudBacked } =
        await ensureShareLinkForRecord(
          { ...activeRecord, lpj: form },
          instansi,
          records,
          uid
        );
      setForm(updatedRecord.lpj);
      onUpdateRecord(updatedRecord);
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      setNotice(
        cloudBacked
          ? `Link laporan pegawai berhasil dibuat dan disalin: ${shareUrl}`
          : `Link laporan disalin (${shareUrl}). Aktifkan Cloud Firestore di sidebar jika ingin tautan selalu dapat diakses lintas jaringan.`
      );
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSharing(false);
    }
  };

  const handleCopyWhatsAppInvite = async () => {
    setSharing(true);
    setErrorNotice(null);
    try {
      const { shareUrl, updatedRecord } = await ensureShareLinkForRecord(
        { ...activeRecord, lpj: form },
        instansi,
        records,
        uid
      );
      setForm(updatedRecord.lpj);
      onUpdateRecord(updatedRecord);
      const peserta = [
        activeRecord.pelaksana.nama,
        ...activeRecord.pengikut.map((p) => p.nama),
      ].join(', ');
      const message = [
        `Yth. ${peserta},`,
        `Mohon melengkapi *Laporan Pelaksanaan Perjalanan Dinas* masing-masing sesuai Surat Tugas Nomor *${activeRecord.nomorSuratTugas}* (Tujuan: ${activeRecord.kotaTujuan}, ${formatTanggalIndo(activeRecord.tanggalBerangkat)} – ${formatTanggalIndo(activeRecord.tanggalKembali)}).`,
        '',
        `Silakan buka tautan berikut lalu pilih nama Anda:`,
        shareUrl,
      ].join('\n');
      await navigator.clipboard.writeText(message);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2000);
      setNotice('Pesan WhatsApp beserta link laporan pegawai berhasil disalin.');
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSharing(false);
    }
  };

  const handleRevokeShareLink = async () => {
    setSharing(true);
    setErrorNotice(null);
    try {
      const updated = await revokeShareLinkForRecord(
        { ...activeRecord, lpj: form },
        records,
        uid
      );
      setForm(updated.lpj);
      onUpdateRecord(updated);
      setNotice('Tautan berbagi laporan telah dinonaktifkan.');
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSharing(false);
    }
  };

  const handleSyncIncomingReports = async () => {
    setSyncingIncoming(true);
    setErrorNotice(null);
    try {
      const list = await fetchIncomingSharedSubmissions(
        { ...activeRecord, lpj: form },
        uid
      );
      setIncomingReports(list);
      const nextLpj = { ...form, laporanPegawai: list };
      setForm(nextLpj);
      const updated = await updateSppdRecord(
        activeRecord.id,
        { lpj: nextLpj },
        activeRecord,
        records,
        uid
      );
      onUpdateRecord(updated);
      setNotice(
        list.length > 0
          ? `${list.length} laporan pegawai berhasil disinkronkan.`
          : 'Belum ada laporan baru yang masuk melalui tautan berbagi.'
      );
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSyncingIncoming(false);
    }
  };

  const handleApplyIncomingToMain = (sub: SharedLaporanSubmission) => {
    updateField({
      tanggalLaporan: sub.tanggalLaporan || form.tanggalLaporan,
      instansiTujuan: sub.instansiTujuan || form.instansiTujuan,
      pejabatDitemui: sub.pejabatDitemui || form.pejabatDitemui,
      pendahuluan: sub.pendahuluan || form.pendahuluan,
      ringkasanKegiatan: sub.ringkasanKegiatan || form.ringkasanKegiatan,
      uraianHarian:
        sub.uraianHarian.length > 0 ? sub.uraianHarian : form.uraianHarian,
      hasilDicapai: sub.hasilDicapai || form.hasilDicapai,
      kendalaHambatan: sub.kendalaHambatan || form.kendalaHambatan,
      saranTindakLanjut: sub.saranTindakLanjut || form.saranTindakLanjut,
      penutup: sub.penutup || form.penutup,
      dokumentasiFoto:
        sub.dokumentasiFoto.length > 0
          ? sub.dokumentasiFoto
          : form.dokumentasiFoto,
    });
    setNotice(
      `Isi laporan dari ${sub.pelaporNama} telah diterapkan ke editor utama. Klik Simpan Laporan untuk menyimpan.`
    );
  };

  const handleDownloadIncomingPdf = async (sub: SharedLaporanSubmission) => {
    const syntheticRecord: SppdRecord = {
      ...activeRecord,
      lpj: {
        ...form,
        tanggalLaporan: sub.tanggalLaporan || form.tanggalLaporan,
        instansiTujuan: sub.instansiTujuan || form.instansiTujuan,
        pejabatDitemui: sub.pejabatDitemui || form.pejabatDitemui,
        pendahuluan: sub.pendahuluan,
        ringkasanKegiatan: sub.ringkasanKegiatan,
        uraianHarian: sub.uraianHarian,
        hasilDicapai: sub.hasilDicapai,
        kendalaHambatan: sub.kendalaHambatan,
        saranTindakLanjut: sub.saranTindakLanjut,
        penutup: sub.penutup,
        dokumentasiFoto: sub.dokumentasiFoto,
      },
    };
    await downloadLaporanPerjalananDinasPdf(syntheticRecord, instansi, {
      nama: sub.pelaporNama,
      nip: sub.pelaporNip,
      jabatan: sub.pelaporJabatan,
      pangkat: sub.pelaporPangkat,
      peran: sub.peran,
    });
  };

  const activeShareUrl = form.shareToken
    ? buildShareLaporanUrl(form.shareToken)
    : '';
  const agendaList = form.uraianHarian || [];
  const fotoList = form.dokumentasiFoto || [];

  const defaultPendahuluan = `Berdasarkan Surat Tugas Nomor ${activeRecord.nomorSuratTugas} tanggal ${formatTanggalIndo(activeRecord.tanggalSurat)}, telah dilaksanakan perjalanan dinas ke ${activeRecord.kotaTujuan}, Provinsi ${activeRecord.provinsiTujuan} pada tanggal ${formatTanggalIndo(activeRecord.tanggalBerangkat)} s.d. ${formatTanggalIndo(activeRecord.tanggalKembali)} dalam rangka ${activeRecord.maksudPerjalanan}`;
  const defaultPenutup =
    'Demikian laporan pelaksanaan perjalanan dinas ini dibuat dengan sebenar-benarnya sebagai bentuk pertanggungjawaban pelaksanaan tugas kepada pimpinan.';

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <select
            aria-label="Pilih Dokumen Perjalanan Dinas"
            value={activeRecord.id}
            onChange={(e) => onSelectRecord(e.target.value)}
            className="w-full sm:w-80 px-3 py-2 text-sm bg-white border border-slate-200 rounded-md font-medium text-slate-900"
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nomorSuratTugas} — {r.pelaksana.nama}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setTab('editor')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'editor'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Susun Laporan</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pratinjau Resmi A4</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={sharing}
            onClick={handleGenerateAndCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {copiedLink
                ? 'Link Disalin'
                : sharing
                  ? 'Menyiapkan...'
                  : 'Bagikan Link Pegawai'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleGenerateTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Isi Template Otomatis</span>
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{downloading ? 'Menyiapkan...' : 'Unduh Laporan (PDF)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('preview');
              setTimeout(() => window.print(), 100);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak A4</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Laporan'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="no-print px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {errorNotice && (
        <div className="no-print px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
          {errorNotice}
        </div>
      )}

      {tab === 'editor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Narrative Editor */}
          <div className="lg:col-span-8 space-y-6">
            {/* Identitas & Kunjungan */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  01. Identitas Laporan &amp; Tempat Kunjungan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeRecord.pelaksana.nama} · Tujuan {activeRecord.kotaTujuan},{' '}
                  {activeRecord.provinsiTujuan} (
                  {formatTanggalIndo(activeRecord.tanggalBerangkat)} –{' '}
                  {formatTanggalIndo(activeRecord.tanggalKembali)})
                </p>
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
                  value={form.pendahuluan ?? ''}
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
                  placeholder="Tuliskan gambaran umum kegiatan yang diikuti selama perjalanan dinas..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>
            </div>

            {/* Kronologi Kegiatan Harian */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    02. Rincian Kronologi Kegiatan Perjalanan Dinas
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Catat aktivitas harian sesuai tanggal berangkat hingga kembali.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateAgendaDates}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Generate Tanggal ({activeRecord.lamaHari} hr)</span>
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

              {agendaList.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-md p-6 text-center text-xs text-slate-500">
                  Belum ada rincian agenda harian. Klik{' '}
                  <strong>Generate Tanggal</strong> atau{' '}
                  <strong>Tambah Baris</strong> untuk menambahkan log kegiatan.
                </div>
              ) : (
                <div className="space-y-3">
                  {agendaList.map((item, idx) => (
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
                          onClick={() => handleRemoveAgenda(item.id)}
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
                            handleUpdateAgenda(item.id, {
                              tanggal: e.target.value,
                            })
                          }
                          className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="text"
                          value={item.waktu}
                          onChange={(e) =>
                            handleUpdateAgenda(item.id, { waktu: e.target.value })
                          }
                          placeholder="08.00 – 16.00 WIB"
                          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="text"
                          value={item.lokasi}
                          onChange={(e) =>
                            handleUpdateAgenda(item.id, {
                              lokasi: e.target.value,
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
                          handleUpdateAgenda(item.id, {
                            uraian: e.target.value,
                          })
                        }
                        placeholder="Uraikan aktivitas yang dilaksanakan pada sesi/hari ini..."
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Hasil, Kendala, Saran, Penutup */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  03. Hasil Kegiatan, Kendala &amp; Saran Tindak Lanjut
                </h2>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hasil yang Dicapai / Output Tugas
                </label>
                <textarea
                  rows={3}
                  value={form.hasilDicapai}
                  onChange={(e) =>
                    updateField({ hasilDicapai: e.target.value })
                  }
                  placeholder="Dokumen, kesepakatan, materi bimbingan teknis, atau output utama yang dihasilkan..."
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
                    value={form.kendalaHambatan ?? ''}
                    onChange={(e) =>
                      updateField({ kendalaHambatan: e.target.value })
                    }
                    placeholder="Kosongkan atau tuliskan kendala teknis/operasional..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Saran &amp; Rekomendasi Tindak Lanjut
                  </label>
                  <textarea
                    rows={3}
                    value={form.saranTindakLanjut ?? ''}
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
                  value={form.penutup ?? ''}
                  onChange={(e) => updateField({ penutup: e.target.value })}
                  placeholder={defaultPenutup}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>
            </div>
          </div>

          {/* Right Rail: Share Link, Laporan Masuk, Ringkasan Surat & Foto */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Share Link Card */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Link Pengisian Laporan Pegawai
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bagikan tautan ini agar pelaksana dan setiap pengikut dapat membuat laporan perjalanan dinas masing-masing.
                </p>
              </div>

              {activeShareUrl ? (
                <div className="space-y-3">
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md text-[11px] font-mono text-slate-700 break-all">
                    {activeShareUrl}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={sharing}
                      onClick={handleGenerateAndCopyLink}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                    >
                      {copiedLink ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedLink ? 'Tersalin' : 'Salin Link'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={sharing}
                      onClick={handleCopyWhatsAppInvite}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                    >
                      <MessageSquareShare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copiedWa ? 'WA Tersalin' : 'Salin ke WA'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    {onOpenSharePortal && form.shareToken && (
                      <button
                        type="button"
                        onClick={() => onOpenSharePortal(form.shareToken!)}
                        className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Buka Portal Pelapor</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={sharing}
                      onClick={handleRevokeShareLink}
                      className="text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer ml-auto"
                    >
                      Nonaktifkan Link
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={sharing}
                  onClick={handleGenerateAndCopyLink}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {sharing ? 'Membuat Link...' : 'Buat & Salin Link untuk Pegawai'}
                  </span>
                </button>
              )}
            </div>

            {/* Incoming Employee Submissions */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Laporan Masuk Pegawai ({incomingReports.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rekap laporan yang dikirim melalui link berbagi.
                  </p>
                </div>
                {form.shareToken && (
                  <button
                    type="button"
                    disabled={syncingIncoming}
                    onClick={handleSyncIncomingReports}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${syncingIncoming ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{syncingIncoming ? 'Memuat...' : 'Ambil'}</span>
                  </button>
                )}
              </div>

              {incomingReports.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-md p-4 text-center text-xs text-slate-500">
                  Belum ada laporan masuk dari tautan berbagi.
                </div>
              ) : (
                <div className="space-y-3">
                  {incomingReports.map((sub) => (
                    <div
                      key={sub.submissionId}
                      className="p-3 bg-slate-50/70 border border-slate-200 rounded-md space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                            <UserCheck
                              className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">{sub.pelaporNama}</span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {sub.peran} ·{' '}
                            {new Date(sub.updatedAt).toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>
                      {sub.ringkasanKegiatan && (
                        <p className="text-[11px] text-slate-700 line-clamp-2">
                          {sub.ringkasanKegiatan}
                        </p>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApplyIncomingToMain(sub)}
                          className="flex-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                        >
                          Terapkan ke Utama
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadIncomingPdf(sub)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          <span>PDF</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Referensi Penugasan
                </h3>
              </div>
              <dl className="space-y-2.5 text-xs">
                <div>
                  <dt className="text-slate-500">Nomor Surat Tugas</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                    {activeRecord.nomorSuratTugas}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nomor SPPD</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                    {activeRecord.nomorSppd}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Pelaksana</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {activeRecord.pelaksana.nama}
                  </dd>
                  <dd className="font-mono text-slate-500">
                    NIP. {activeRecord.pelaksana.nip}
                  </dd>
                </div>
                {activeRecord.pengikut.length > 0 && (
                  <div>
                    <dt className="text-slate-500">
                      Pengikut ({activeRecord.pengikut.length})
                    </dt>
                    <dd className="mt-0.5 text-slate-800 space-y-0.5">
                      {activeRecord.pengikut.map((p) => (
                        <div key={p.id}>· {p.nama}</div>
                      ))}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-500">Pejabat Pemberi Tugas</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {activeRecord.pejabatPenandatangan.nama}
                  </dd>
                  <dd className="text-slate-500">
                    {activeRecord.pejabatPenandatangan.jabatan}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Dokumentasi Foto */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Dokumentasi Foto (Opsional)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Maksimal 3 foto kegiatan ({fotoList.length}/3).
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
                  disabled={fotoList.length >= 3}
                  onClick={() => fotoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unggah</span>
                </button>
              </div>

              {fotoList.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-md py-6 px-4 text-center text-xs text-slate-500">
                  Belum ada foto dokumentasi dilampirkan.
                </div>
              ) : (
                <div className="space-y-3">
                  {fotoList.map((foto) => (
                    <div
                      key={foto.id}
                      className="border border-slate-200 rounded-md p-2.5 space-y-2"
                    >
                      <img
                        src={foto.dataUrl}
                        alt={foto.caption || 'Dokumentasi kegiatan'}
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover rounded bg-slate-100"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={foto.caption}
                          onChange={(e) =>
                            updateField({
                              dokumentasiFoto: fotoList.map((f) =>
                                f.id === foto.id
                                  ? { ...f, caption: e.target.value }
                                  : f
                              ),
                            })
                          }
                          placeholder="Keterangan foto..."
                          className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateField({
                              dokumentasiFoto: fotoList.filter(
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
          </aside>
        </div>
      ) : (
        /* Official A4 Preview */
        <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-lg p-8 sm:p-12 print-only-sheet text-slate-900 space-y-6 text-sm leading-relaxed">
          {/* Kop Surat */}
          {instansi.kopSuratImage ? (
            <div className="pb-3 border-b-2 border-slate-900">
              <img
                src={instansi.kopSuratImage}
                alt="Kop Surat Instansi"
                referrerPolicy="no-referrer"
                className="w-full max-h-36 object-contain mx-auto"
              />
            </div>
          ) : (
            <div className="text-center pb-4 border-b-4 border-double border-slate-900">
              <p className="text-xs font-bold tracking-wide text-slate-800">
                {instansi.namaInstansiInduk}
              </p>
              <p className="text-base font-bold text-slate-950 mt-0.5">
                {instansi.namaUnitKerja}
              </p>
              <p className="text-xs text-slate-600 mt-1">{instansi.alamat}</p>
              <p className="text-xs text-slate-600">
                Telp: {instansi.telepon} · Surel: {instansi.email}
              </p>
            </div>
          )}

          <div className="text-center">
            <h2 className="text-base font-bold tracking-wider underline underline-offset-4">
              LAPORAN PELAKSANAAN PERJALANAN DINAS
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-700">
              Surat Tugas: {activeRecord.nomorSuratTugas} · SPPD:{' '}
              {activeRecord.nomorSppd}
            </p>
          </div>

          <section className="space-y-2 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              I. IDENTITAS PELAKSANA &amp; DASAR PENUGASAN
            </h3>
            <div className="grid grid-cols-12 gap-y-1.5">
              <span className="col-span-4 text-slate-600">Pelaksana Tugas</span>
              <span className="col-span-8 font-semibold">
                : {activeRecord.pelaksana.nama} (NIP. {activeRecord.pelaksana.nip})
              </span>
              <span className="col-span-4 text-slate-600">Pangkat / Jabatan</span>
              <span className="col-span-8">
                : {activeRecord.pelaksana.pangkat} ·{' '}
                {activeRecord.pelaksana.jabatan}
              </span>
              <span className="col-span-4 text-slate-600">Pengikut</span>
              <span className="col-span-8">
                :{' '}
                {activeRecord.pengikut.length > 0
                  ? activeRecord.pengikut
                      .map((p) => `${p.nama} (${p.jabatan})`)
                      .join(', ')
                  : '-'}
              </span>
              <span className="col-span-4 text-slate-600">Dasar Surat Tugas</span>
              <span className="col-span-8">: {activeRecord.dasarSurat}</span>
              <span className="col-span-4 text-slate-600">Maksud Perjalanan</span>
              <span className="col-span-8">: {activeRecord.maksudPerjalanan}</span>
              <span className="col-span-4 text-slate-600">Tempat Tujuan</span>
              <span className="col-span-8">
                : {activeRecord.kotaTujuan}, Provinsi {activeRecord.provinsiTujuan}{' '}
                ({activeRecord.modaTransportasi})
              </span>
              <span className="col-span-4 text-slate-600">Waktu Pelaksanaan</span>
              <span className="col-span-8">
                : {formatTanggalIndo(activeRecord.tanggalBerangkat)} s.d.{' '}
                {formatTanggalIndo(activeRecord.tanggalKembali)} (
                {activeRecord.lamaHari} hari)
              </span>
              <span className="col-span-4 text-slate-600">
                Instansi Dikunjungi
              </span>
              <span className="col-span-8">: {form.instansiTujuan || '-'}</span>
              <span className="col-span-4 text-slate-600">Pejabat Ditemui</span>
              <span className="col-span-8">: {form.pejabatDitemui || '-'}</span>
            </div>
          </section>

          <section className="space-y-1.5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">II. PENDAHULUAN</h3>
            <p className="text-slate-800 whitespace-pre-line">
              {form.pendahuluan?.trim() || defaultPendahuluan}
            </p>
          </section>

          <section className="space-y-2.5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              III. URAIAN PELAKSANAAN KEGIATAN
            </h3>
            {form.ringkasanKegiatan?.trim() && (
              <p className="text-slate-800 whitespace-pre-line">
                {form.ringkasanKegiatan}
              </p>
            )}
            {agendaList.length > 0 && (
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-semibold">
                    <th className="border border-slate-300 p-2 w-10 text-center">
                      No.
                    </th>
                    <th className="border border-slate-300 p-2 w-40">
                      Tanggal &amp; Waktu
                    </th>
                    <th className="border border-slate-300 p-2 w-44">
                      Lokasi / Tempat
                    </th>
                    <th className="border border-slate-300 p-2">
                      Uraian Kegiatan
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {agendaList.map((item, idx) => (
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
            <h3 className="text-sm font-bold text-slate-900">
              IV. HASIL YANG DICAPAI
            </h3>
            <p className="text-slate-800 whitespace-pre-line">
              {form.hasilDicapai?.trim() || 'Belum ada uraian hasil yang dicapai.'}
            </p>
          </section>

          <section className="space-y-1.5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              V. KENDALA &amp; SARAN TINDAK LANJUT
            </h3>
            <p className="text-slate-800 whitespace-pre-line">
              <strong>Kendala / Hambatan:</strong>{' '}
              {form.kendalaHambatan?.trim() ||
                'Tidak ada kendala berarti selama pelaksanaan tugas.'}
            </p>
            <p className="text-slate-800 whitespace-pre-line">
              <strong>Saran / Tindak Lanjut:</strong>{' '}
              {form.saranTindakLanjut?.trim() ||
                'Melakukan diseminasi hasil dan tindak lanjut sesuai arahan pimpinan.'}
            </p>
          </section>

          <section className="space-y-1.5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">VI. PENUTUP</h3>
            <p className="text-slate-800 whitespace-pre-line">
              {form.penutup?.trim() || defaultPenutup}
            </p>
          </section>

          {fotoList.length > 0 && (
            <section className="space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">
                VII. DOKUMENTASI KEGIATAN
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {fotoList.map((foto, idx) => (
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

          {/* Signature Block */}
          <div className="pt-8 grid grid-cols-2 gap-8 text-xs">
            <div className="space-y-1">
              <p>Mengetahui,</p>
              <p className="font-semibold">
                {activeRecord.pejabatPenandatangan.jabatan},
              </p>
              <div className="pt-14 font-bold">
                {activeRecord.pejabatPenandatangan.nama}
              </div>
              <div className="font-mono">
                NIP. {activeRecord.pejabatPenandatangan.nip}
              </div>
            </div>

            <div className="space-y-1">
              <p>
                {instansi.kotaKedudukan},{' '}
                {formatTanggalIndo(
                  form.tanggalLaporan || activeRecord.tanggalKembali
                )}
              </p>
              <p className="font-semibold">Yang Melaksanakan Tugas / Pelapor,</p>
              <div className="pt-14 font-bold">
                {activeRecord.pelaksana.nama}
              </div>
              <div className="font-mono">NIP. {activeRecord.pelaksana.nip}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
