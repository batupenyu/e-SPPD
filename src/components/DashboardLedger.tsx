import { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Calculator,
  Check,
  ClipboardCheck,
  Download,
  FileText,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { InstansiProfile, SppdRecord, StatusSppd } from '../types/sppd.ts';
import { formatRupiah, formatTanggalIndo } from '../data/sbmRates.ts';
import { StatusIndicator } from './StatusIndicator.tsx';
import { downloadSuratTugasPdf } from '../utils/pdfExport.ts';
import {
  ensureShareLinkForRecord,
  extractFriendlyStorageError,
} from '../utils/sppdStorage.ts';

interface DashboardLedgerProps {
  records: SppdRecord[];
  instansi: InstansiProfile;
  uid?: string | null;
  loading: boolean;
  onCreateNew: () => void;
  onEditRecord: (record: SppdRecord) => void;
  onOpenSuratTugas: (record: SppdRecord) => void;
  onOpenBiaya: (record: SppdRecord) => void;
  onOpenLaporan: (record: SppdRecord) => void;
  onOpenLpj: (record: SppdRecord) => void;
  onUpdateRecord: (updated: SppdRecord) => void;
  onDelete: (id: string) => void;
}

type FilterOption = 'Semua' | StatusSppd;

export function DashboardLedger({
  records,
  instansi,
  uid,
  loading,
  onCreateNew,
  onEditRecord,
  onOpenSuratTugas,
  onOpenBiaya,
  onOpenLaporan,
  onOpenLpj,
  onUpdateRecord,
  onDelete,
}: DashboardLedgerProps) {
  const [filter, setFilter] = useState<FilterOption>('Semua');
  const [query, setQuery] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const totalPerjalanan = records.length;
    const totalPagu = records.reduce((sum, r) => sum + r.biaya.totalBiaya, 0);
    const menungguTte = records.filter((r) => !r.tte.signed).length;
    const lpjSelesai = records.filter(
      (r) => r.status === 'LPJ Selesai' || r.lpj.statusVerifikasiLpj === 'Disetujui'
    ).length;
    return { totalPerjalanan, totalPagu, menungguTte, lpjSelesai };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (filter !== 'Semua' && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.nomorSuratTugas.toLowerCase().includes(q) ||
        r.nomorSppd.toLowerCase().includes(q) ||
        r.pelaksana.nama.toLowerCase().includes(q) ||
        r.pelaksana.nip.toLowerCase().includes(q) ||
        r.kotaTujuan.toLowerCase().includes(q) ||
        r.provinsiTujuan.toLowerCase().includes(q) ||
        r.maksudPerjalanan.toLowerCase().includes(q)
      );
    });
  }, [records, filter, query]);

  const handleQuickDownload = async (record: SppdRecord) => {
    setDownloadingId(record.id);
    try {
      await downloadSuratTugasPdf(record, instansi);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleQuickShareLink = async (record: SppdRecord) => {
    setSharingId(record.id);
    setShareFeedback(null);
    try {
      const { shareUrl, updatedRecord } = await ensureShareLinkForRecord(
        record,
        instansi,
        records,
        uid
      );
      if (updatedRecord !== record) {
        onUpdateRecord(updatedRecord);
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareId(record.id);
      setShareFeedback(
        `Link laporan untuk ${record.pelaksana.nama} berhasil disalin: ${shareUrl}`
      );
      setTimeout(() => setCopiedShareId(null), 2200);
    } catch (err) {
      setShareFeedback(extractFriendlyStorageError(err));
    } finally {
      setSharingId(null);
    }
  };

  const filterTabs: FilterOption[] = [
    'Semua',
    'Menunggu TTE',
    'Terverifikasi',
    'LPJ Selesai',
  ];

  return (
    <div className="space-y-6">
      {/* KPI Strip: Flat single-elevation container with hairline dividers */}
      <section
        aria-label="Ringkasan Administrasi Perjalanan Dinas"
        className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Perjalanan Dinas</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.totalPerjalanan}
          </p>
          <p className="mt-1 text-xs text-slate-500">Dokumen terdaftar tahun 2026</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Pagu Biaya (SBM)</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(metrics.totalPagu)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Terhitung otomatis sesuai PMK</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Menunggu Tanda Tangan</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.menungguTte}
          </p>
          <p className="mt-1 text-xs text-slate-500">Surat tugas belum ber-TTE</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">LPJ Selesai &amp; Disetujui</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.lpjSelesai}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari {metrics.totalPerjalanan} perjalanan dinas
          </p>
        </div>
      </section>

      {/* Toolbar: Segmented Filter + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter status perjalanan"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start overflow-x-auto max-w-full"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nomor surat, nama pegawai, kota..."
            aria-label="Cari perjalanan dinas"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>
      </div>

      {shareFeedback && (
        <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 break-all">
          {shareFeedback}
        </div>
      )}

      {/* Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((row) => (
              <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-48 bg-slate-100 rounded animate-pulse" />
                  <div className="h-3 w-72 bg-slate-100 rounded animate-pulse" />
                </div>
                <div className="h-4 w-28 bg-slate-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Tidak ada data perjalanan dinas yang sesuai
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
              Buat pengajuan perjalanan dinas baru untuk menghasilkan Surat Tugas bertanda tangan digital, rincian biaya SBM otomatis, dan lembar LPJ.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Buat Pengajuan Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Nomor &amp; Tujuan</th>
                  <th className="py-3 px-4 whitespace-nowrap">Pelaksana Tugas</th>
                  <th className="py-3 px-4 whitespace-nowrap">Jadwal &amp; Durasi</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Estimasi Biaya</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status Dokumen</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 align-top">
                      <button
                        type="button"
                        onClick={() => onOpenSuratTugas(record)}
                        className="font-mono text-xs font-semibold text-slate-900 hover:underline text-left cursor-pointer"
                      >
                        {record.nomorSuratTugas}
                      </button>
                      <div className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-slate-700">
                          {record.kotaTujuan}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{record.provinsiTujuan}</span>
                        <span aria-hidden="true">·</span>
                        <span>{record.modaTransportasi}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="text-sm font-medium text-slate-900">
                        {record.pelaksana.nama}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                        NIP {record.pelaksana.nip} · {record.pelaksana.golongan}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <div className="text-xs font-medium text-slate-800 tabular-nums">
                        {formatTanggalIndo(record.tanggalBerangkat)}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        s.d. {formatTanggalIndo(record.tanggalKembali)} ({record.lamaHari} hari)
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(record.biaya.totalBiaya)}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {record.biaya.menginapDiHotel ? 'Hotel Standar' : 'Lumpsum 30%'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <StatusIndicator status={record.status} />
                      <div className="mt-1 text-xs text-slate-500">
                        {record.tte.signed
                          ? `ID ${record.tte.signatureId}`
                          : 'Belum ditandatangani'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenSuratTugas(record)}
                          title="Pratinjau Surat Tugas & TTE"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Surat Tugas</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickDownload(record)}
                          disabled={downloadingId === record.id}
                          title="Unduh Surat Tugas PDF langsung"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{downloadingId === record.id ? '...' : 'PDF'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditRecord(record)}
                          title="Edit Perjalanan Dinas"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                          <span className="sr-only">Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenBiaya(record)}
                          title="Rincian Biaya Otomatis"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Calculator className="w-4 h-4" aria-hidden="true" />
                          <span className="sr-only">Rincian Biaya</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLaporan(record)}
                          title="Laporan Perjalanan Dinas"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <BookOpenCheck className="w-4 h-4" aria-hidden="true" />
                          <span className="sr-only">Laporan Perjalanan</span>
                        </button>
                        <button
                          type="button"
                          disabled={sharingId === record.id}
                          onClick={() => handleQuickShareLink(record)}
                          title="Salin Link Laporan untuk Pegawai"
                          className={`p-1.5 rounded-md transition-colors cursor-pointer disabled:opacity-50 ${
                            copiedShareId === record.id
                              ? 'text-emerald-700 bg-emerald-50'
                              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          {copiedShareId === record.id ? (
                            <Check className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Link2 className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span className="sr-only">Salin Link Laporan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLpj(record)}
                          title="Laporan Pertanggungjawaban (LPJ)"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                          <span className="sr-only">LPJ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(record.id)}
                          title="Hapus Dokumen"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                          <span className="sr-only">Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
