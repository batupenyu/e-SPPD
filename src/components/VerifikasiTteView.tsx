import { useState } from 'react';
import { Download, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { InstansiProfile, SppdRecord } from '../types/sppd.ts';
import { formatTanggalIndo } from '../data/sbmRates.ts';
import { downloadSuratTugasPdf } from '../utils/pdfExport.ts';
import { verifySppdCode } from '../utils/sppdStorage.ts';

interface VerifikasiTteViewProps {
  records: SppdRecord[];
  instansi: InstansiProfile;
}

interface VerificationResponse {
  valid: boolean;
  integrityValid?: boolean;
  reason?: string;
  recomputedHash?: string;
  record?: SppdRecord;
}

export function VerifikasiTteView({
  records,
  instansi,
}: VerifikasiTteViewProps) {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerificationResponse | null>(null);

  const signedRecords = records.filter((r) => r.tte.signed);

  const runVerify = async (codeToVerify: string) => {
    const trimmed = codeToVerify.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const data = await verifySppdCode(trimmed, records);
      setResult(data);
    } catch {
      setResult({
        valid: false,
        reason: 'Gagal memverifikasi integritas dokumen TTE.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Verifikasi Keaslian Tanda Tangan Digital (TTE)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Masukkan ID Sertifikat TTE, Nomor Surat Tugas, atau potongan hash SHA-256 untuk memverifikasi integritas dokumen secara kriptografis.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runVerify(codeInput);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Contoh: TTE-2026-014A9B atau ST-014/DTKPE/XII/2026"
              className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !codeInput.trim()}
            className="px-5 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {loading ? 'Memeriksa...' : 'Verifikasi Dokumen'}
          </button>
        </form>

        {signedRecords.length > 0 && (
          <div className="pt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Uji cepat dokumen bertanda tangan:</span>
            {signedRecords.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setCodeInput(r.tte.signatureId);
                  runVerify(r.tte.signatureId);
                }}
                className="font-mono text-slate-800 underline underline-offset-2 hover:text-slate-950 cursor-pointer"
              >
                {r.tte.signatureId}
              </button>
            ))}
          </div>
        )}
      </div>

      {result && (
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          {result.valid && result.record ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div className="flex items-center gap-2.5 text-emerald-700">
                  <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-bold">
                      Sertifikat &amp; Integritas Dokumen Terverifikasi Valid
                    </h3>
                    <p className="text-xs text-slate-500">
                      Hash SHA-256 cocok dengan payload canonical surat tugas di registri instansi.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadSuratTugasPdf(result.record!, instansi)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap self-start"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh Salinan Resmi (PDF)</span>
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-slate-500">Nomor Surat Tugas</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                    {result.record.nomorSuratTugas}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">ID Tanda Tangan Elektronik</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                    {result.record.tte.signatureId}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Pelaksana Tugas</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {result.record.pelaksana.nama} (NIP. {result.record.pelaksana.nip})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Tujuan &amp; Jadwal</dt>
                  <dd className="mt-0.5 text-slate-900">
                    {result.record.kotaTujuan}, {result.record.provinsiTujuan} ·{' '}
                    {formatTanggalIndo(result.record.tanggalBerangkat)} –{' '}
                    {formatTanggalIndo(result.record.tanggalKembali)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Pejabat Penandatangan</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {result.record.tte.signerName} (NIP. {result.record.tte.signerNip})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Waktu TTE</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 tabular-nums">
                    {new Date(result.record.tte.signedAt).toLocaleString('id-ID')}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">SHA-256 Terverifikasi</dt>
                  <dd className="mt-1 p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] text-slate-800 break-all">
                    {result.recomputedHash}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="flex items-start gap-3 text-red-700">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold">Verifikasi Tidak Ditemukan</h3>
                <p className="text-xs text-slate-600 mt-1">
                  {result.reason ||
                    'Kode TTE atau nomor surat tidak cocok dengan catatan sertifikat elektronik.'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
