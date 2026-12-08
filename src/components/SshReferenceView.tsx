import { useMemo, useState } from 'react';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import {
  SSH_KATEGORI_LIST,
  SSH_PDF_PATH,
  SSH_PROVINSI_BABEL_ITEMS,
  type SshItem,
  type SshKategori,
} from '../data/sshBabel.ts';
import { formatRupiah } from '../data/sbmRates.ts';

interface SshReferenceViewProps {
  onApplyToCalculator: (item: SshItem) => void;
}

type FilterKat = 'Semua' | SshKategori;

export function SshReferenceView({
  onApplyToCalculator,
}: SshReferenceViewProps) {
  const [kategori, setKategori] = useState<FilterKat>('Semua');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SSH_PROVINSI_BABEL_ITEMS.filter((item) => {
      if (kategori !== 'Semua' && item.kategori !== kategori) return false;
      if (!q) return true;
      return (
        item.uraian.toLowerCase().includes(q) ||
        item.rekening.toLowerCase().includes(q) ||
        item.satuan.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q)
      );
    });
  }, [kategori, query]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Standar Harga Satuan (SSH) Provinsi Kepulauan Bangka Belitung TA 2027
          </h2>
          <p className="text-xs text-slate-600 max-w-3xl">
            Keputusan Gubernur Kepulauan Bangka Belitung Nomor 100.3.3.1/541.a/BAKUDA/2026 tentang Perubahan Atas Keputusan Gubernur Nomor 100.3.3.1/276/BAKUDA/2026 tentang Besaran Standar Harga Satuan Tahun Anggaran 2027.
          </p>
        </div>

        <a
          href={SSH_PDF_PATH}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start"
        >
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Buka Dokumen Kepgub (PDF)</span>
        </a>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter kategori SSH Provinsi"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
        >
          {(['Semua', ...SSH_KATEGORI_LIST] as FilterKat[]).map((tab) => {
            const active = kategori === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setKategori(tab)}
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

        <div className="relative w-full xl:w-80 shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari uraian SSH, hotel, kendaraan, diklat..."
            aria-label="Cari standar harga satuan"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
        </div>
      </div>

      {/* SSH Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center text-xs text-slate-500">
            Tidak ada item SSH Provinsi yang cocok dengan kata kunci pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Uraian Standar Harga</th>
                  <th className="py-3 px-4 whitespace-nowrap">Kategori &amp; Rekening</th>
                  <th className="py-3 px-4 whitespace-nowrap">Satuan</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Harga Satuan (Rp)</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Gunakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 align-top">
                      <div className="font-medium text-slate-900">{item.uraian}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{item.sumber}</div>
                    </td>
                    <td className="py-3 px-4 align-top">
                      <div className="text-xs font-medium text-slate-800">
                        {item.kategori}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {item.rekening}
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top text-xs font-mono text-slate-700 whitespace-nowrap">
                      {item.satuan}
                    </td>
                    <td className="py-3 px-4 align-top text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(item.harga)}
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onApplyToCalculator(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors cursor-pointer"
                      >
                        <span>Terapkan ke Biaya</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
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
