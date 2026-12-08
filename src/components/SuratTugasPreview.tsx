import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  Link2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { InstansiProfile, SppdRecord } from '../types/sppd.ts';
import { formatRupiah, formatTanggalIndo } from '../data/sbmRates.ts';
import {
  downloadSppdDanRincianPdf,
  downloadSuratTugasPdf,
} from '../utils/pdfExport.ts';
import {
  ensureShareLinkForRecord,
  extractFriendlyStorageError,
  signSppdRecord,
} from '../utils/sppdStorage.ts';

interface SuratTugasPreviewProps {
  records: SppdRecord[];
  selectedRecordId: string | null;
  instansi: InstansiProfile;
  uid?: string | null;
  onSelectRecord: (id: string) => void;
  onUpdateRecord: (updated: SppdRecord) => void;
  onOpenSettings: () => void;
}

type DocTab = 'surat-tugas' | 'sppd' | 'sppd-hal2';

export function SuratTugasPreview({
  records,
  selectedRecordId,
  instansi,
  uid,
  onSelectRecord,
  onUpdateRecord,
  onOpenSettings,
}: SuratTugasPreviewProps) {
  const activeRecord =
    records.find((r) => r.id === selectedRecordId) || records[0] || null;

  const [docTab, setDocTab] = useState<DocTab>('surat-tugas');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [signing, setSigning] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [sharingLink, setSharingLink] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function generateQr() {
      if (!activeRecord || !activeRecord.tte.signed) {
        setQrDataUrl('');
        return;
      }
      const payload = JSON.stringify({
        id: activeRecord.tte.signatureId,
        st: activeRecord.nomorSuratTugas,
        nip: activeRecord.tte.signerNip,
        sha256: activeRecord.tte.hashSha256,
      });
      const url = await QRCode.toDataURL(payload, {
        width: 220,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      if (!cancelled) {
        setQrDataUrl(url);
      }
    }
    generateQr();
    return () => {
      cancelled = true;
    };
  }, [activeRecord]);

  if (!activeRecord) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada dokumen Surat Tugas
        </p>
      </div>
    );
  }

  const handleSignTte = async () => {
    setSigning(true);
    setSignError(null);
    try {
      const updated = await signSppdRecord(
        activeRecord,
        {
          nama: activeRecord.pejabatPenandatangan.nama,
          nip: activeRecord.pejabatPenandatangan.nip,
          jabatan: activeRecord.pejabatPenandatangan.jabatan,
        },
        records,
        uid
      );
      onUpdateRecord(updated);
    } catch (err) {
      setSignError(extractFriendlyStorageError(err));
    } finally {
      setSigning(false);
    }
  };

  const handleDownloadSuratTugas = async () => {
    setDownloading(true);
    try {
      await downloadSuratTugasPdf(activeRecord, instansi);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSppd = async () => {
    setDownloading(true);
    try {
      await downloadSppdDanRincianPdf(activeRecord, instansi);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopySignatureId = async () => {
    if (!activeRecord.tte.signatureId) return;
    await navigator.clipboard.writeText(activeRecord.tte.signatureId);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  const handleCopyReportLink = async () => {
    setSharingLink(true);
    setSignError(null);
    try {
      const { shareUrl, updatedRecord } = await ensureShareLinkForRecord(
        activeRecord,
        instansi,
        records,
        uid
      );
      if (updatedRecord !== activeRecord) {
        onUpdateRecord(updatedRecord);
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2000);
    } catch (err) {
      setSignError(extractFriendlyStorageError(err));
    } finally {
      setSharingLink(false);
    }
  };

  const renderKopSurat = () => {
    if (instansi.kopSuratImage) {
      return (
        <div className="pb-3 border-b-2 border-slate-900">
          <img
            src={instansi.kopSuratImage}
            alt="Kop Surat Instansi"
            referrerPolicy="no-referrer"
            className="w-full max-h-36 object-contain mx-auto"
          />
        </div>
      );
    }

    return (
      <div className="flex items-center gap-5 pb-4 border-b-4 border-double border-slate-900">
        <svg
          viewBox="0 0 64 64"
          className="w-16 h-16 shrink-0 text-slate-900"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="29"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <circle
            cx="32"
            cy="32"
            r="23"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
          <path
            d="M32 14 L42 26 L37 46 L27 46 L22 26 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="32"
            y="35"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="currentColor"
          >
            RI
          </text>
        </svg>
        <div className="flex-1 text-center">
          <p className="text-xs font-bold tracking-wide text-slate-800">
            {instansi.namaInstansiInduk}
          </p>
          <p className="text-sm sm:text-base font-bold text-slate-950 mt-0.5">
            {instansi.namaUnitKerja}
          </p>
          <p className="text-xs text-slate-600 mt-1">{instansi.alamat}</p>
          <p className="text-xs text-slate-600">
            Telp: {instansi.telepon} · Surel: {instansi.email} · {instansi.website}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Control Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <select
            value={activeRecord.id}
            onChange={(e) => onSelectRecord(e.target.value)}
            aria-label="Pilih Surat Tugas"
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
              onClick={() => setDocTab('surat-tugas')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                docTab === 'surat-tugas'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Surat Tugas
            </button>
            <button
              type="button"
              onClick={() => setDocTab('sppd')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                docTab === 'sppd'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SPPD Hal. 1
            </button>
            <button
              type="button"
              onClick={() => setDocTab('sppd-hal2')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                docTab === 'sppd-hal2'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SPPD Hal. 2 (Visum)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{instansi.kopSuratImage ? 'Ganti Kop Surat' : 'Upload Kop Surat'}</span>
          </button>

          {!activeRecord.tte.signed && (
            <button
              type="button"
              disabled={signing}
              onClick={handleSignTte}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {signing ? 'Memproses TTE...' : 'Bubuhkan TTE & Verifikasi'}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadSuratTugas}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unduh Surat Tugas (PDF)</span>
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadSppd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unduh SPPD Lengkap (PDF)</span>
          </button>

          <button
            type="button"
            disabled={sharingLink}
            onClick={handleCopyReportLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {copiedShareLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {copiedShareLink ? 'Link Laporan Disalin' : 'Bagikan Link Laporan'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak A4</span>
          </button>
        </div>
      </div>

      {signError && (
        <div className="no-print px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
          {signError}
        </div>
      )}

      {/* Main Split: Official A4 Document + TTE Verification Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* A4 Sheet */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-8 sm:p-12 print-only-sheet text-slate-900">
          {docTab !== 'sppd-hal2' && renderKopSurat()}

          {docTab === 'surat-tugas' && (
            <div className="mt-7 space-y-6 text-sm leading-relaxed">
              <div className="text-center">
                <h2 className="text-base font-bold tracking-wider underline underline-offset-4">
                  SURAT TUGAS
                </h2>
                <p className="mt-1 font-mono text-xs text-slate-700">
                  Nomor: {activeRecord.nomorSuratTugas}
                </p>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-3 sm:col-span-2 font-semibold">Dasar</div>
                <div className="col-span-9 sm:col-span-10 flex gap-2">
                  <span>:</span>
                  <span>{activeRecord.dasarSurat}</span>
                </div>
              </div>

              <div className="text-center font-bold tracking-wide pt-1">
                MEMERINTAHKAN :
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-3 sm:col-span-2 font-semibold">Kepada</div>
                <div className="col-span-9 sm:col-span-10 space-y-1.5">
                  <div className="grid grid-cols-12 gap-1">
                    <span className="col-span-4 text-slate-600">Nama</span>
                    <span className="col-span-8 font-semibold">
                      : {activeRecord.pelaksana.nama}
                    </span>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <span className="col-span-4 text-slate-600">NIP</span>
                    <span className="col-span-8 font-mono text-xs">
                      : {activeRecord.pelaksana.nip}
                    </span>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <span className="col-span-4 text-slate-600">Pangkat / Gol.</span>
                    <span className="col-span-8">
                      : {activeRecord.pelaksana.pangkat} ({activeRecord.pelaksana.golongan})
                    </span>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <span className="col-span-4 text-slate-600">Jabatan</span>
                    <span className="col-span-8">: {activeRecord.pelaksana.jabatan}</span>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <span className="col-span-4 text-slate-600">Unit Kerja</span>
                    <span className="col-span-8">: {activeRecord.pelaksana.unitKerja}</span>
                  </div>
                  {activeRecord.pengikut.length > 0 && (
                    <div className="pt-2">
                      <span className="font-semibold text-slate-700">Pengikut:</span>
                      <ol className="list-decimal list-inside mt-1 space-y-0.5 text-xs">
                        {activeRecord.pengikut.map((p) => (
                          <li key={p.id}>
                            {p.nama} (NIP. {p.nip}) — {p.jabatan}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-3 sm:col-span-2 font-semibold">Untuk</div>
                <div className="col-span-9 sm:col-span-10">
                  <ol className="list-decimal list-outside ml-4 space-y-1.5">
                    <li>{activeRecord.maksudPerjalanan}</li>
                    <li>
                      Tempat Tujuan: {activeRecord.kotaTujuan}, Provinsi{' '}
                      {activeRecord.provinsiTujuan} menggunakan{' '}
                      {activeRecord.modaTransportasi}.
                    </li>
                    <li>
                      Waktu Pelaksanaan:{' '}
                      {formatTanggalIndo(activeRecord.tanggalBerangkat)} s.d.{' '}
                      {formatTanggalIndo(activeRecord.tanggalKembali)} (
                      {activeRecord.lamaHari} hari).
                    </li>
                    <li>
                      Segala biaya perjalanan dinas dibebankan pada DIPA Satker{' '}
                      {instansi.kodeSatker} Akun{' '}
                      {activeRecord.kodeAkun.split('·')[0].trim()} sesuai standar
                      biaya masukan (SBM) yang berlaku.
                    </li>
                    <li>
                      Melaporkan hasil pelaksanaan tugas dan menyerahkan Laporan
                      Pertanggungjawaban (LPJ) paling lambat 5 (lima) hari kerja
                      setelah selesai bertugas.
                    </li>
                  </ol>
                </div>
              </div>

              <p className="pt-2">
                Demikian Surat Tugas ini diterbitkan untuk dilaksanakan dengan penuh
                tanggung jawab.
              </p>

              {/* Signature Block */}
              <div className="pt-4 flex justify-end">
                <div className="w-80 space-y-2 text-xs">
                  <p>
                    {instansi.kotaKedudukan},{' '}
                    {formatTanggalIndo(activeRecord.tanggalSurat)}
                  </p>
                  <p className="font-semibold">
                    {activeRecord.pejabatPenandatangan.jabatan},
                  </p>

                  {activeRecord.tte.signed ? (
                    <div className="my-2 p-2.5 border border-emerald-700/40 bg-emerald-50/40 rounded flex items-center gap-3">
                      {qrDataUrl && (
                        <img
                          src={qrDataUrl}
                          alt={`QR Verifikasi TTE ${activeRecord.tte.signatureId}`}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 shrink-0 bg-white p-0.5 border border-slate-200"
                        />
                      )}
                      <div className="min-w-0 space-y-0.5 text-[11px] leading-tight">
                        <div className="font-bold text-emerald-800 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>TTE TERVERIFIKASI</span>
                        </div>
                        <div className="font-mono text-slate-700 truncate">
                          {activeRecord.tte.signatureId}
                        </div>
                        <div className="text-slate-600">
                          {new Date(activeRecord.tte.signedAt).toLocaleString('id-ID')}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 truncate">
                          SHA-256: {activeRecord.tte.hashSha256.slice(0, 14)}...
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="my-3 h-20 border border-dashed border-slate-300 rounded flex items-center justify-center text-slate-400">
                      Menunggu Tanda Tangan Elektronik (TTE)
                    </div>
                  )}

                  <div className="pt-1">
                    <p className="font-bold text-sm text-slate-900">
                      {activeRecord.pejabatPenandatangan.nama}
                    </p>
                    {activeRecord.pejabatPenandatangan.pangkat && (
                      <p className="text-xs text-slate-700">
                        {activeRecord.pejabatPenandatangan.pangkat}
                      </p>
                    )}
                    <p className="font-mono text-xs text-slate-700">
                      NIP. {activeRecord.pejabatPenandatangan.nip}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 text-[11px] text-slate-500">
                {activeRecord.tte.signed
                  ? `Dokumen ini telah ditandatangani secara elektronik menggunakan sertifikat elektronik (${activeRecord.tte.certificateAuthority}). Keaslian dapat diverifikasi melalui QR Code atau kode ${activeRecord.tte.signatureId}.`
                  : 'Catatan: Dokumen ini berstatus Draft/Menunggu TTE dan belum memiliki kekuatan tanda tangan elektronik terverifikasi.'}
              </div>
            </div>
          )}

          {docTab === 'sppd' && (
            <div className="mt-7 space-y-5 text-xs">
              <div className="text-center">
                <h2 className="text-base font-bold tracking-wider">
                  SURAT PERJALANAN DINAS (SPPD)
                </h2>
                <p className="mt-1 font-mono text-slate-700">
                  Nomor: {activeRecord.nomorSppd}
                </p>
              </div>

              <table className="w-full border-collapse border border-slate-300">
                <tbody>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 w-10 text-center">1.</td>
                    <td className="p-2.5 border-r border-slate-300 w-64">
                      Pejabat Pembuat Komitmen
                    </td>
                    <td className="p-2.5 font-medium">
                      {activeRecord.ppk.nama} (NIP. {activeRecord.ppk.nip})
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 text-center">2.</td>
                    <td className="p-2.5 border-r border-slate-300">
                      Pegawai yang Melaksanakan Perjalanan Dinas
                    </td>
                    <td className="p-2.5 font-semibold">
                      {activeRecord.pelaksana.nama} (NIP. {activeRecord.pelaksana.nip})
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 text-center">3.</td>
                    <td className="p-2.5 border-r border-slate-300">
                      Pangkat/Golongan, Jabatan &amp; Tingkat Biaya
                    </td>
                    <td className="p-2.5">
                      {activeRecord.pelaksana.pangkat} · {activeRecord.pelaksana.jabatan} ·{' '}
                      {activeRecord.tingkatBiaya}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 text-center">4.</td>
                    <td className="p-2.5 border-r border-slate-300">
                      Maksud Perjalanan Dinas
                    </td>
                    <td className="p-2.5">{activeRecord.maksudPerjalanan}</td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 text-center">5.</td>
                    <td className="p-2.5 border-r border-slate-300">
                      Alat Angkutan yang Dipergunakan
                    </td>
                    <td className="p-2.5">{activeRecord.modaTransportasi}</td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 text-center">6.</td>
                    <td className="p-2.5 border-r border-slate-300">
                      Tempat Berangkat / Tempat Tujuan
                    </td>
                    <td className="p-2.5">
                      {activeRecord.kotaAsal} → {activeRecord.kotaTujuan},{' '}
                      {activeRecord.provinsiTujuan}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 text-center">7.</td>
                    <td className="p-2.5 border-r border-slate-300">
                      Lama &amp; Jadwal Perjalanan
                    </td>
                    <td className="p-2.5 tabular-nums">
                      {activeRecord.lamaHari} hari (
                      {formatTanggalIndo(activeRecord.tanggalBerangkat)} s.d.{' '}
                      {formatTanggalIndo(activeRecord.tanggalKembali)})
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300">
                    <td className="p-2.5 border-r border-slate-300 text-center">8.</td>
                    <td className="p-2.5 border-r border-slate-300">
                      Pembebanan Anggaran &amp; Pagu
                    </td>
                    <td className="p-2.5 font-mono tabular-nums">
                      {activeRecord.kodeAkun} · Estimasi Total:{' '}
                      {formatRupiah(activeRecord.biaya.totalBiaya)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {docTab === 'sppd-hal2' && (
            <div className="space-y-5 text-[11px] leading-snug">
              <table className="w-full border-collapse border border-slate-800 table-fixed">
                <colgroup>
                  <col className="w-8" />
                  <col className="w-[46%]" />
                  <col className="w-[46%]" />
                </colgroup>
                <tbody>
                  {/* Row I */}
                  <tr className="border-b border-slate-800 align-top">
                    <td className="border-r border-slate-800 p-2" />
                    <td className="border-r border-slate-800 p-2" />
                    <td className="p-2.5 space-y-1">
                      <div className="grid grid-cols-12">
                        <span className="col-span-5">
                          <strong className="mr-1">I.</strong>Berangkat dari
                        </span>
                        <span className="col-span-7">: {activeRecord.kotaAsal}</span>
                      </div>
                      <div className="pl-4 text-slate-600">(Tempat kedudukan)</div>
                      <div className="grid grid-cols-12">
                        <span className="col-span-5 pl-4">Ke</span>
                        <span className="col-span-7">: {activeRecord.kotaTujuan}</span>
                      </div>
                      <div className="grid grid-cols-12">
                        <span className="col-span-5 pl-4">Pada tanggal</span>
                        <span className="col-span-7">
                          : {formatTanggalIndo(activeRecord.tanggalBerangkat)}
                        </span>
                      </div>
                      <div className="pl-4 pt-0.5">
                        {activeRecord.pejabatPenandatangan.jabatan}
                      </div>
                      <div className="pl-4 pt-8 font-bold">
                        {activeRecord.pejabatPenandatangan.nama}
                      </div>
                      <div className="pl-4 font-mono text-[10px]">
                        NIP. {activeRecord.pejabatPenandatangan.nip}
                      </div>
                    </td>
                  </tr>

                  {/* Rows II - V */}
                  {(['II.', 'III.', 'IV.', 'V.'] as const).map((roman, idx) => (
                    <tr key={roman} className="border-b border-slate-800 align-top">
                      <td className="border-r border-slate-800 p-2 font-bold text-center">
                        {roman}
                      </td>
                      <td className="border-r border-slate-800 p-2.5 space-y-1">
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Tiba di</span>
                          <span className="col-span-7">
                            : {idx === 0 ? activeRecord.kotaTujuan : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Pada tanggal</span>
                          <span className="col-span-7">
                            :{' '}
                            {idx === 0
                              ? formatTanggalIndo(activeRecord.tanggalBerangkat)
                              : ''}
                          </span>
                        </div>
                        <div>Kepala</div>
                        <div className="pt-9">(................................................)</div>
                        <div>NIP.</div>
                      </td>
                      <td className="p-2.5 space-y-1">
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Berangkat dari</span>
                          <span className="col-span-7">
                            : {idx === 0 ? activeRecord.kotaTujuan : ''}
                          </span>
                        </div>
                        <div className="text-slate-600">(Tempat kedudukan)</div>
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Ke</span>
                          <span className="col-span-7">
                            : {idx === 0 ? activeRecord.kotaAsal : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-12">
                          <span className="col-span-5">Pada tanggal</span>
                          <span className="col-span-7">
                            :{' '}
                            {idx === 0
                              ? formatTanggalIndo(activeRecord.tanggalKembali)
                              : ''}
                          </span>
                        </div>
                        <div>Kepala</div>
                        <div className="pt-4">(................................................)</div>
                        <div>NIP.</div>
                      </td>
                    </tr>
                  ))}

                  {/* Row VI */}
                  <tr className="border-b border-slate-800 align-top">
                    <td className="border-r border-slate-800 p-2 font-bold text-center">
                      VI.
                    </td>
                    <td className="border-r border-slate-800 p-2.5 space-y-1">
                      <div className="grid grid-cols-12">
                        <span className="col-span-5">Tiba di</span>
                        <span className="col-span-7">: {activeRecord.kotaAsal}</span>
                      </div>
                      <div className="grid grid-cols-12">
                        <span className="col-span-5">Pada tanggal</span>
                        <span className="col-span-7">
                          : {formatTanggalIndo(activeRecord.tanggalKembali)}
                        </span>
                      </div>
                      <div>{activeRecord.pejabatPenandatangan.jabatan}</div>
                      <div className="pt-8 font-bold">
                        {activeRecord.pejabatPenandatangan.nama}
                      </div>
                      <div className="font-mono text-[10px]">
                        NIP. {activeRecord.pejabatPenandatangan.nip}
                      </div>
                    </td>
                    <td className="p-2.5">
                      Telah diperiksa dengan keterangan bahwa perjalanan tersebut atas
                      perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu
                      yang sesingkat-singkatnya.
                    </td>
                  </tr>

                  {/* Row VII */}
                  <tr className="border-b border-slate-800 align-top">
                    <td className="border-r border-slate-800 p-2 font-bold text-center">
                      VII.
                    </td>
                    <td colSpan={2} className="p-2">
                      Catatan Lain-lain
                    </td>
                  </tr>

                  {/* Row VIII Header */}
                  <tr className="border-b border-slate-800 align-top">
                    <td
                      rowSpan={2}
                      className="border-r border-slate-800 p-2 font-bold text-center"
                    >
                      VIII.
                    </td>
                    <td colSpan={2} className="p-2 font-bold">
                      PERHATIAN &nbsp;&nbsp;&nbsp; :
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td colSpan={2} className="p-2 italic text-[10.5px]">
                      Pejabat yang menerbitkan SPPD, pegawai yang melakukan perjalanan
                      dinas, para pejabat yang mengesahkan tanggal berangkat/tiba serta
                      bendahara pengeluaran bertanggungjawab berdasarkan peraturan-peraturan
                      Keuangan Negara apabila Negara menderita rugi akibat kesalahan,
                      kelalaian dan kealpaannya.
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="flex justify-end pt-2">
                <div className="w-72 space-y-1 text-xs">
                  <p>Pejabat Pembuat Komitmen,</p>
                  <div className="pt-12 font-bold">{activeRecord.ppk.nama}</div>
                  {activeRecord.ppk.pangkat && (
                    <div className="text-[11px] text-slate-700">
                      {activeRecord.ppk.pangkat}
                    </div>
                  )}
                  <div className="font-mono text-[11px]">
                    NIP. {activeRecord.ppk.nip}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: TTE Cryptographic Status Card */}
        <aside className="no-print xl:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="border-b border-slate-200 pb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Status Tanda Tangan Digital (TTE)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Sertifikat elektronik mengikat keaslian dokumen dengan digest SHA-256.
            </p>
          </div>

          {activeRecord.tte.signed ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Dokumen Terverifikasi &amp; Sah</span>
              </div>

              <dl className="space-y-3 text-xs">
                <div>
                  <dt className="text-slate-500">ID Sertifikat TTE</dt>
                  <dd className="mt-0.5 flex items-center justify-between gap-2 font-mono font-semibold text-slate-900">
                    <span>{activeRecord.tte.signatureId}</span>
                    <button
                      type="button"
                      onClick={handleCopySignatureId}
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedHash ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedHash ? 'Disalin' : 'Salin'}</span>
                    </button>
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">Penandatangan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {activeRecord.tte.signerName}
                  </dd>
                  <dd className="font-mono text-slate-500">
                    NIP {activeRecord.tte.signerNip}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">Waktu Penandatanganan</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 tabular-nums">
                    {new Date(activeRecord.tte.signedAt).toLocaleString('id-ID')}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">Algoritma &amp; Otoritas</dt>
                  <dd className="mt-0.5 text-slate-800">
                    {activeRecord.tte.algorithm} · {activeRecord.tte.certificateAuthority}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">Digest Kriptografi (SHA-256)</dt>
                  <dd className="mt-1 p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] text-slate-700 break-all">
                    {activeRecord.tte.hashSha256}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Surat Tugas ini belum memiliki tanda tangan elektronik terverifikasi. Bubuhkan TTE untuk menyematkan QR Code verifikasi dan mengaktifkan dokumen resmi sebelum diunduh.
              </p>
              <button
                type="button"
                disabled={signing}
                onClick={handleSignTte}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>
                  {signing ? 'Menghasilkan Hash SHA-256...' : 'Bubuhkan TTE Sekarang'}
                </span>
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
