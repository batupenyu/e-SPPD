import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Plus, Save, Trash2 } from 'lucide-react';
import type {
  InstansiProfile,
  LpjBuktiItem,
  LpjReport,
  SppdRecord,
} from '../types/sppd.ts';
import { formatRupiah, formatTanggalIndo } from '../data/sbmRates.ts';
import { downloadLpjPdf } from '../utils/pdfExport.ts';
import {
  extractFriendlyStorageError,
  updateSppdRecord,
} from '../utils/sppdStorage.ts';

interface LpjViewProps {
  records: SppdRecord[];
  selectedRecordId: string | null;
  instansi: InstansiProfile;
  uid?: string | null;
  onSelectRecord: (id: string) => void;
  onUpdateRecord: (updated: SppdRecord) => void;
}

export function LpjView({
  records,
  selectedRecordId,
  instansi,
  uid,
  onSelectRecord,
  onUpdateRecord,
}: LpjViewProps) {
  const activeRecord =
    records.find((r) => r.id === selectedRecordId) || records[0] || null;

  const [lpj, setLpj] = useState<LpjReport | null>(
    activeRecord ? activeRecord.lpj : null
  );
  const [newDokumen, setNewDokumen] = useState('');
  const [newKategori, setNewKategori] =
    useState<LpjBuktiItem['kategori']>('Transportasi');
  const [newRef, setNewRef] = useState('');
  const [newNominal, setNewNominal] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeRecord) {
      setLpj({
        ...activeRecord.lpj,
        tanggalLaporan:
          activeRecord.lpj.tanggalLaporan ||
          new Date().toISOString().slice(0, 10),
      });
      setNotice(null);
      setErrorNotice(null);
    }
  }, [activeRecord]);

  if (!activeRecord || !lpj) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada perjalanan dinas untuk dilaporkan
        </p>
      </div>
    );
  }

  const updateRealisasi = (patch: Partial<LpjReport>) => {
    const merged = { ...lpj, ...patch };
    const totalRealisasi =
      (Number(merged.realisasiUangHarian) || 0) +
      (Number(merged.realisasiPenginapan) || 0) +
      (Number(merged.realisasiTransport) || 0) +
      (Number(merged.realisasiLainnya) || 0);
    const selisihAnggaran = activeRecord.biaya.totalBiaya - totalRealisasi;
    setLpj({
      ...merged,
      totalRealisasi,
      selisihAnggaran,
    });
    setNotice(null);
  };

  const handleToggleBukti = (id: string) => {
    const nextBukti = lpj.buktiPendukung.map((b) =>
      b.id === id ? { ...b, terlampir: !b.terlampir } : b
    );
    updateRealisasi({ buktiPendukung: nextBukti });
  };

  const handleUpdateBuktiRef = (id: string, ref: string) => {
    const nextBukti = lpj.buktiPendukung.map((b) =>
      b.id === id ? { ...b, nomorReferensi: ref } : b
    );
    updateRealisasi({ buktiPendukung: nextBukti });
  };

  const handleAddBukti = () => {
    if (!newDokumen.trim()) return;
    const item: LpjBuktiItem = {
      id: `bkt-${Date.now()}`,
      namaDokumen: newDokumen.trim(),
      kategori: newKategori,
      nomorReferensi: newRef.trim() || '-',
      nominal: Number(newNominal) || 0,
      terlampir: true,
    };
    updateRealisasi({
      buktiPendukung: [...lpj.buktiPendukung, item],
    });
    setNewDokumen('');
    setNewRef('');
    setNewNominal('');
  };

  const handleSaveLpj = async (
    nextStatusVerifikasi?: LpjReport['statusVerifikasiLpj']
  ) => {
    setSaving(true);
    setErrorNotice(null);
    try {
      const finalStatus = nextStatusVerifikasi || lpj.statusVerifikasiLpj;
      const nextLpj: LpjReport = {
        ...lpj,
        statusVerifikasiLpj: finalStatus,
      };
      const nextRecordStatus =
        finalStatus === 'Disetujui' ? 'LPJ Selesai' : activeRecord.status;

      const updated = await updateSppdRecord(
        activeRecord.id,
        {
          lpj: nextLpj,
          status: nextRecordStatus,
        },
        activeRecord,
        records,
        uid
      );
      onUpdateRecord(updated);
      setNotice(
        finalStatus === 'Disetujui'
          ? 'LPJ telah disahkan dan status perjalanan dinas selesai.'
          : 'Laporan Pertanggungjawaban (LPJ) berhasil disimpan.'
      );
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSaving(false);
    }
  };

  const attachedCount = lpj.buktiPendukung.filter((b) => b.terlampir).length;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 max-w-xl">
          <label className="block text-xs font-medium text-slate-500 mb-1">
            Pilih Perjalanan Dinas untuk LPJ
          </label>
          <select
            value={activeRecord.id}
            onChange={(e) => onSelectRecord(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md font-medium text-slate-900"
          >
            {records.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nomorSppd} — {r.pelaksana.nama} ({r.kotaTujuan})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadLpjPdf(activeRecord, instansi)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unduh Laporan LPJ (PDF)</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveLpj('Diperiksa')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan &amp; Ajukan</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveLpj('Disetujui')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sahkan LPJ</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {errorNotice && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
          {errorNotice}
        </div>
      )}

      {/* Two-Column LPJ Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Narasi Pelaksanaan & Bukti Pendukung */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  01. Ringkasan Pelaksanaan &amp; Visum Tujuan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Status Verifikasi: {lpj.statusVerifikasiLpj} · Jadwal{' '}
                  {formatTanggalIndo(activeRecord.tanggalBerangkat)} –{' '}
                  {formatTanggalIndo(activeRecord.tanggalKembali)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Instansi / Lokasi yang Dikunjungi
                </label>
                <input
                  type="text"
                  value={lpj.instansiTujuan}
                  onChange={(e) =>
                    updateRealisasi({ instansiTujuan: e.target.value })
                  }
                  placeholder="Contoh: Diskominfo Provinsi Jawa Barat"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pejabat yang Ditemui (Visum SPPD)
                </label>
                <input
                  type="text"
                  value={lpj.pejabatDitemui}
                  onChange={(e) =>
                    updateRealisasi({ pejabatDitemui: e.target.value })
                  }
                  placeholder="Nama & jabatan penerima kunjungan"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Uraian Singkat Kegiatan yang Dilaksanakan
              </label>
              <textarea
                rows={3}
                value={lpj.ringkasanKegiatan}
                onChange={(e) =>
                  updateRealisasi({ ringkasanKegiatan: e.target.value })
                }
                placeholder="Jelaskan kegiatan yang dilaksanakan selama penugasan..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hasil yang Dicapai &amp; Tindak Lanjut
              </label>
              <textarea
                rows={2}
                value={lpj.hasilDicapai}
                onChange={(e) =>
                  updateRealisasi({ hasilDicapai: e.target.value })
                }
                placeholder="Output, berita acara, atau rekomendasi tindak lanjut..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
              />
            </div>
          </div>

          {/* Checklist Bukti Pendukung */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  02. Kelengkapan Bukti Pertanggungjawaban
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {attachedCount} dari {lpj.buktiPendukung.length} dokumen terlampir
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
              {lpj.buktiPendukung.map((item) => (
                <div
                  key={item.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={item.terlampir}
                      onChange={() => handleToggleBukti(item.id)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-slate-900"
                    />
                    <div>
                      <div className="font-medium text-slate-900">
                        {item.namaDokumen}
                      </div>
                      <div className="text-slate-500">
                        {item.kategori} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatRupiah(item.nominal)}
                        </span>
                      </div>
                    </div>
                  </label>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={item.nomorReferensi}
                      onChange={(e) =>
                        handleUpdateBuktiRef(item.id, e.target.value)
                      }
                      placeholder="No. Kuitansi/Tiket"
                      className="w-36 px-2 py-1 font-mono text-xs bg-slate-50 border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateRealisasi({
                          buktiPendukung: lpj.buktiPendukung.filter(
                            (b) => b.id !== item.id
                          ),
                        })
                      }
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
              <input
                type="text"
                value={newDokumen}
                onChange={(e) => setNewDokumen(e.target.value)}
                placeholder="Nama bukti (mis. Boarding Pass Pulang)"
                className="sm:col-span-5 px-3 py-1.5 text-xs border border-slate-200 rounded-md"
              />
              <select
                value={newKategori}
                onChange={(e) =>
                  setNewKategori(e.target.value as LpjBuktiItem['kategori'])
                }
                className="sm:col-span-2 px-2 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
              >
                <option value="Transportasi">Transportasi</option>
                <option value="Penginapan">Penginapan</option>
                <option value="Dokumentasi">Dokumentasi</option>
                <option value="Administrasi">Administrasi</option>
              </select>
              <input
                type="text"
                value={newRef}
                onChange={(e) => setNewRef(e.target.value)}
                placeholder="No. Bukti"
                className="sm:col-span-2 px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
              />
              <input
                type="number"
                value={newNominal}
                onChange={(e) => setNewNominal(e.target.value)}
                placeholder="Rp"
                className="sm:col-span-2 px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-md tabular-nums"
              />
              <button
                type="button"
                onClick={handleAddBukti}
                className="sm:col-span-1 inline-flex items-center justify-center p-1.5 bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
                title="Tambah Bukti"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Rekonsiliasi Pagu vs Realisasi */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              03. Rekonsiliasi Pagu vs Realisasi Riil
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Selisih otomatis dihitung untuk pengembalian ke kas atau penggantian kurang bayar.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-12 items-center gap-2 font-semibold text-slate-500 border-b border-slate-100 pb-2">
              <div className="col-span-5">Komponen</div>
              <div className="col-span-3 text-right">Pagu SPPD</div>
              <div className="col-span-4 text-right">Realisasi (Rp)</div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-5 font-medium text-slate-800">Uang Harian</div>
              <div className="col-span-3 text-right font-mono text-slate-500 tabular-nums">
                {formatRupiah(activeRecord.biaya.totalUangHarian)}
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  min={0}
                  value={lpj.realisasiUangHarian}
                  onChange={(e) =>
                    updateRealisasi({
                      realisasiUangHarian: Number(e.target.value),
                    })
                  }
                  className="w-full px-2 py-1.5 text-right font-mono border border-slate-200 rounded-md tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-5 font-medium text-slate-800">Penginapan</div>
              <div className="col-span-3 text-right font-mono text-slate-500 tabular-nums">
                {formatRupiah(activeRecord.biaya.totalPenginapan)}
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  min={0}
                  value={lpj.realisasiPenginapan}
                  onChange={(e) =>
                    updateRealisasi({
                      realisasiPenginapan: Number(e.target.value),
                    })
                  }
                  className="w-full px-2 py-1.5 text-right font-mono border border-slate-200 rounded-md tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-5 font-medium text-slate-800">Transportasi</div>
              <div className="col-span-3 text-right font-mono text-slate-500 tabular-nums">
                {formatRupiah(activeRecord.biaya.totalTransport)}
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  min={0}
                  value={lpj.realisasiTransport}
                  onChange={(e) =>
                    updateRealisasi({
                      realisasiTransport: Number(e.target.value),
                    })
                  }
                  className="w-full px-2 py-1.5 text-right font-mono border border-slate-200 rounded-md tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-5 font-medium text-slate-800">
                Representasi &amp; Riil
              </div>
              <div className="col-span-3 text-right font-mono text-slate-500 tabular-nums">
                {formatRupiah(
                  activeRecord.biaya.totalRepresentasi +
                    activeRecord.biaya.totalPengeluaranRiil
                )}
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  min={0}
                  value={lpj.realisasiLainnya}
                  onChange={(e) =>
                    updateRealisasi({
                      realisasiLainnya: Number(e.target.value),
                    })
                  }
                  className="w-full px-2 py-1.5 text-right font-mono border border-slate-200 rounded-md tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Pagu SPPD</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatRupiah(activeRecord.biaya.totalBiaya)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Realisasi Riil</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatRupiah(lpj.totalRealisasi)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-900">
                {lpj.selisihAnggaran >= 0
                  ? 'Sisa Anggaran (Setor Kas)'
                  : 'Kekurangan Bayar (Klaim)'}
              </span>
              <span
                className={`font-mono text-sm font-bold tabular-nums ${
                  lpj.selisihAnggaran >= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {formatRupiah(Math.abs(lpj.selisihAnggaran))}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Catatan Bendahara / Verifikator
            </label>
            <textarea
              rows={2}
              value={lpj.catatanBendahara}
              onChange={(e) =>
                updateRealisasi({ catatanBendahara: e.target.value })
              }
              placeholder="Catatan pemeriksaan kuitansi atau nomor NTPN pengembalian..."
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
