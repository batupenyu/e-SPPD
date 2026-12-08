import { useEffect, useState } from 'react';
import { Download, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type {
  CostBreakdown,
  InstansiProfile,
  PengeluaranRiilItem,
  SppdRecord,
} from '../types/sppd.ts';
import {
  formatRupiah,
  recalculateCostBreakdown,
  terbilang,
} from '../data/sbmRates.ts';
import {
  SSH_HOTEL_OPTIONS,
  SSH_KATEGORI_LIST,
  SSH_PROVINSI_BABEL_ITEMS,
  SSH_TRANSPORT_OPTIONS,
  type SshItem,
} from '../data/sshBabel.ts';
import { downloadSppdDanRincianPdf } from '../utils/pdfExport.ts';
import {
  extractFriendlyStorageError,
  updateSppdRecord,
} from '../utils/sppdStorage.ts';

interface RincianBiayaViewProps {
  records: SppdRecord[];
  selectedRecordId: string | null;
  instansi: InstansiProfile;
  uid?: string | null;
  pendingSshItem?: SshItem | null;
  onClearPendingSshItem?: () => void;
  onSelectRecord: (id: string) => void;
  onUpdateRecord: (updated: SppdRecord) => void;
}

export function RincianBiayaView({
  records,
  selectedRecordId,
  instansi,
  uid,
  pendingSshItem,
  onClearPendingSshItem,
  onSelectRecord,
  onUpdateRecord,
}: RincianBiayaViewProps) {
  const activeRecord =
    records.find((r) => r.id === selectedRecordId) || records[0] || null;

  const [cost, setCost] = useState<CostBreakdown | null>(
    activeRecord ? activeRecord.biaya : null
  );
  const [riilUraian, setRiilUraian] = useState('');
  const [riilJumlah, setRiilJumlah] = useState('');
  const [riilBukti, setRiilBukti] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [sshNotice, setSshNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeRecord) {
      setCost(activeRecord.biaya);
      setSavedNotice(false);
      setErrorNotice(null);
      setSshNotice(null);
    }
  }, [activeRecord]);

  useEffect(() => {
    if (!pendingSshItem || !activeRecord) return;
    const baseCost = activeRecord.biaya;
    if (pendingSshItem.kategori === 'Penginapan & Akomodasi') {
      const next = recalculateCostBreakdown({
        provinsi: activeRecord.provinsiTujuan,
        golongan: activeRecord.pelaksana.golongan,
        moda: activeRecord.modaTransportasi,
        jumlahHari: baseCost.jumlahHari,
        menginapDiHotel: true,
        overrides: {
          uangHarianPerHari: baseCost.uangHarianPerHari,
          keteranganUangHarian: baseCost.keteranganUangHarian,
          tarifPenginapanPerMalam: pendingSshItem.harga,
          keteranganPenginapan: `SSH ${pendingSshItem.uraian}`,
          tiketTransportUtama: baseCost.tiketTransportUtama,
          transportLokal: baseCost.transportLokal,
          keteranganTransport: baseCost.keteranganTransport,
          uangRepresentasiPerHari: baseCost.uangRepresentasiPerHari,
          keteranganRepresentasi: baseCost.keteranganRepresentasi,
          pengeluaranRiil: baseCost.pengeluaranRiil,
          keteranganPengeluaranRiil: baseCost.keteranganPengeluaranRiil,
        },
      });
      setCost(next);
      setSshNotice(
        `Tarif SSH Provinsi (${pendingSshItem.uraian} · ${formatRupiah(pendingSshItem.harga)}) diterapkan ke Biaya Penginapan. Klik "Simpan Rincian Biaya" untuk menyimpan.`
      );
    } else if (pendingSshItem.kategori === 'Transportasi & Sewa Kendaraan') {
      const next = recalculateCostBreakdown({
        provinsi: activeRecord.provinsiTujuan,
        golongan: activeRecord.pelaksana.golongan,
        moda: activeRecord.modaTransportasi,
        jumlahHari: baseCost.jumlahHari,
        menginapDiHotel: baseCost.menginapDiHotel,
        overrides: {
          uangHarianPerHari: baseCost.uangHarianPerHari,
          keteranganUangHarian: baseCost.keteranganUangHarian,
          tarifPenginapanPerMalam: baseCost.tarifPenginapanPerMalam,
          keteranganPenginapan: baseCost.keteranganPenginapan,
          tiketTransportUtama: pendingSshItem.harga,
          transportLokal: baseCost.transportLokal,
          keteranganTransport: `SSH ${pendingSshItem.uraian}`,
          uangRepresentasiPerHari: baseCost.uangRepresentasiPerHari,
          keteranganRepresentasi: baseCost.keteranganRepresentasi,
          pengeluaranRiil: baseCost.pengeluaranRiil,
          keteranganPengeluaranRiil: baseCost.keteranganPengeluaranRiil,
        },
      });
      setCost(next);
      setSshNotice(
        `Tarif SSH Provinsi (${pendingSshItem.uraian} · ${formatRupiah(pendingSshItem.harga)}) diterapkan ke Transportasi Utama. Klik "Simpan Rincian Biaya" untuk menyimpan.`
      );
    } else {
      const newItem: PengeluaranRiilItem = {
        id: `riil-ssh-${Date.now()}`,
        uraian: `${pendingSshItem.uraian} (${pendingSshItem.satuan})`,
        jumlah: pendingSshItem.harga,
        buktiNomor: 'Kepgub 541.a/2026',
      };
      const next = recalculateCostBreakdown({
        provinsi: activeRecord.provinsiTujuan,
        golongan: activeRecord.pelaksana.golongan,
        moda: activeRecord.modaTransportasi,
        jumlahHari: baseCost.jumlahHari,
        menginapDiHotel: baseCost.menginapDiHotel,
        overrides: {
          uangHarianPerHari: baseCost.uangHarianPerHari,
          keteranganUangHarian: baseCost.keteranganUangHarian,
          tarifPenginapanPerMalam: baseCost.tarifPenginapanPerMalam,
          keteranganPenginapan: baseCost.keteranganPenginapan,
          tiketTransportUtama: baseCost.tiketTransportUtama,
          transportLokal: baseCost.transportLokal,
          keteranganTransport: baseCost.keteranganTransport,
          uangRepresentasiPerHari: baseCost.uangRepresentasiPerHari,
          keteranganRepresentasi: baseCost.keteranganRepresentasi,
          pengeluaranRiil: [...baseCost.pengeluaranRiil, newItem],
          keteranganPengeluaranRiil: baseCost.keteranganPengeluaranRiil,
        },
      });
      setCost(next);
      setSshNotice(
        `Item SSH Provinsi (${pendingSshItem.uraian} · ${formatRupiah(pendingSshItem.harga)}) ditambahkan ke Pengeluaran Riil. Klik "Simpan Rincian Biaya" untuk menyimpan.`
      );
    }
    setSavedNotice(false);
    onClearPendingSshItem?.();
  }, [pendingSshItem, activeRecord, onClearPendingSshItem]);

  if (!activeRecord || !cost) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Belum ada data SPPD untuk dihitung
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Buat pengajuan perjalanan dinas terlebih dahulu untuk mengakses kalkulator biaya SBM &amp; SSH otomatis.
        </p>
      </div>
    );
  }

  const updateCostField = (patch: Partial<CostBreakdown>) => {
    const nextMenginap = patch.menginapDiHotel ?? cost.menginapDiHotel;
    let nextKetPenginapan =
      patch.keteranganPenginapan ?? cost.keteranganPenginapan;
    if (
      patch.menginapDiHotel !== undefined &&
      patch.keteranganPenginapan === undefined &&
      (!nextKetPenginapan ||
        nextKetPenginapan === 'Hotel / At Cost' ||
        nextKetPenginapan === 'Lumpsum 30%')
    ) {
      nextKetPenginapan = nextMenginap ? 'Hotel / At Cost' : 'Lumpsum 30%';
    }

    const next = recalculateCostBreakdown({
      provinsi: activeRecord.provinsiTujuan,
      golongan: activeRecord.pelaksana.golongan,
      moda: activeRecord.modaTransportasi,
      jumlahHari: patch.jumlahHari ?? cost.jumlahHari,
      menginapDiHotel: nextMenginap,
      overrides: {
        uangHarianPerHari: patch.uangHarianPerHari ?? cost.uangHarianPerHari,
        keteranganUangHarian:
          patch.keteranganUangHarian ?? cost.keteranganUangHarian,
        tarifPenginapanPerMalam:
          patch.tarifPenginapanPerMalam ?? cost.tarifPenginapanPerMalam,
        keteranganPenginapan: nextKetPenginapan,
        tiketTransportUtama:
          patch.tiketTransportUtama ?? cost.tiketTransportUtama,
        transportLokal: patch.transportLokal ?? cost.transportLokal,
        keteranganTransport:
          patch.keteranganTransport ?? cost.keteranganTransport,
        uangRepresentasiPerHari:
          patch.uangRepresentasiPerHari ?? cost.uangRepresentasiPerHari,
        keteranganRepresentasi:
          patch.keteranganRepresentasi ?? cost.keteranganRepresentasi,
        pengeluaranRiil: patch.pengeluaranRiil ?? cost.pengeluaranRiil,
        keteranganPengeluaranRiil:
          patch.keteranganPengeluaranRiil ?? cost.keteranganPengeluaranRiil,
      },
    });
    setCost(next);
    setSavedNotice(false);
  };

  const handleResetToSbm = () => {
    const fresh = recalculateCostBreakdown({
      provinsi: activeRecord.provinsiTujuan,
      golongan: activeRecord.pelaksana.golongan,
      moda: activeRecord.modaTransportasi,
      jumlahHari: activeRecord.lamaHari,
      menginapDiHotel: cost.menginapDiHotel,
      overrides: {
        pengeluaranRiil: cost.pengeluaranRiil,
      },
    });
    setCost(fresh);
    setSavedNotice(false);
    setSshNotice(null);
  };

  const handleAddRiil = () => {
    const num = Number(riilJumlah);
    if (!riilUraian.trim() || Number.isNaN(num) || num <= 0) return;
    const item: PengeluaranRiilItem = {
      id: `riil-${Date.now()}`,
      uraian: riilUraian.trim(),
      jumlah: num,
      buktiNomor: riilBukti.trim() || '-',
    };
    updateCostField({
      pengeluaranRiil: [...cost.pengeluaranRiil, item],
    });
    setRiilUraian('');
    setRiilJumlah('');
    setRiilBukti('');
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorNotice(null);
    try {
      const nextLpjTotalRealisasi =
        activeRecord.lpj.statusVerifikasiLpj === 'Belum Diajukan'
          ? cost.totalBiaya
          : activeRecord.lpj.totalRealisasi;
      const updated = await updateSppdRecord(
        activeRecord.id,
        {
          biaya: cost,
          lamaHari: cost.jumlahHari,
          lpj: {
            ...activeRecord.lpj,
            selisihAnggaran: cost.totalBiaya - nextLpjTotalRealisasi,
          },
        },
        activeRecord,
        records,
        uid
      );
      onUpdateRecord(updated);
      setSavedNotice(true);
      setSshNotice(null);
    } catch (err) {
      setErrorNotice(extractFriendlyStorageError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Selector & Quick Actions */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 max-w-xl">
          <label className="block text-xs font-medium text-slate-500 mb-1">
            Pilih Dokumen Perjalanan Dinas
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
            onClick={handleResetToSbm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hitung Ulang SBM</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadSppdDanRincianPdf(
                { ...activeRecord, biaya: cost, lamaHari: cost.jumlahHari },
                instansi
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unduh SPPD &amp; Rincian (PDF)</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Rincian Biaya'}</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800">
          Rincian biaya perjalanan dinas berhasil disimpan dan disinkronkan ke SPPD &amp; LPJ.
        </div>
      )}

      {errorNotice && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
          {errorNotice}
        </div>
      )}

      {sshNotice && (
        <div className="px-4 py-3 bg-sky-50 border border-sky-200 rounded-lg text-xs font-medium text-sky-900">
          {sshNotice}
        </div>
      )}

      {/* Main Cost Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Lembar Perhitungan Otomatis Biaya Perjalanan Dinas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeRecord.pelaksana.nama} · {activeRecord.pelaksana.golongan} · Tujuan{' '}
              {activeRecord.kotaTujuan}, {activeRecord.provinsiTujuan} ·{' '}
              {activeRecord.modaTransportasi}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={cost.menginapDiHotel}
              onChange={(e) =>
                updateCostField({ menginapDiHotel: e.target.checked })
              }
              className="w-4 h-4 rounded border-slate-300 text-slate-900"
            />
            <span>Menginap di Hotel (Penuh) / Non-Hotel (30%)</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Komponen Biaya</th>
                <th className="py-3 px-4">Volume / Satuan</th>
                <th className="py-3 px-4 text-right">Tarif Satuan (Rp)</th>
                <th className="py-3 px-4 text-right">Subtotal (Rp)</th>
                <th className="py-3 px-5">Keterangan (Cetak PDF)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              <tr>
                <td className="py-4 px-5">
                  <div className="font-medium text-slate-900">1. Uang Harian</div>
                  <div className="text-xs text-slate-500">
                    Tarif SBM Provinsi {activeRecord.provinsiTujuan}
                  </div>
                </td>
                <td className="py-4 px-4 font-mono text-xs text-slate-700 tabular-nums">
                  {cost.jumlahHari} hari
                </td>
                <td className="py-4 px-4 text-right">
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={cost.uangHarianPerHari}
                    onChange={(e) =>
                      updateCostField({
                        uangHarianPerHari: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-32 px-2.5 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                  />
                </td>
                <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(cost.totalUangHarian)}
                </td>
                <td className="py-4 px-5">
                  <input
                    type="text"
                    aria-label="Keterangan Uang Harian"
                    value={
                      cost.keteranganUangHarian ??
                      `SBM ${activeRecord.provinsiTujuan}`
                    }
                    onChange={(e) =>
                      updateCostField({ keteranganUangHarian: e.target.value })
                    }
                    placeholder={`SBM ${activeRecord.provinsiTujuan}`}
                    className="w-48 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </td>
              </tr>

              <tr>
                <td className="py-4 px-5">
                  <div className="font-medium text-slate-900">
                    2. Biaya Penginapan
                  </div>
                  <div className="text-xs text-slate-500">
                    {cost.menginapDiHotel
                      ? `Pagu hotel maksimal (${activeRecord.pelaksana.golongan})`
                      : 'Lumpsum 30% tanpa bukti hotel (PMK 113/2012)'}
                  </div>
                  <div className="mt-2">
                    <select
                      aria-label="Pilih tarif penginapan SSH Provinsi"
                      value=""
                      onChange={(e) => {
                        const chosen = SSH_HOTEL_OPTIONS.find(
                          (item) => item.id === e.target.value
                        );
                        if (chosen) {
                          updateCostField({
                            menginapDiHotel: true,
                            tarifPenginapanPerMalam: chosen.harga,
                            keteranganPenginapan: `SSH ${chosen.uraian}`,
                          });
                          setSshNotice(
                            `Tarif SSH "${chosen.uraian}" (${formatRupiah(chosen.harga)}) diterapkan ke Biaya Penginapan.`
                          );
                        }
                      }}
                      className="max-w-xs w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
                    >
                      <option value="">
                        Gunakan Tarif Penginapan SSH Provinsi Kep. Babel...
                      </option>
                      {SSH_HOTEL_OPTIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.uraian} — {formatRupiah(item.harga)}
                        </option>
                      ))}
                    </select>
                  </div>
                </td>
                <td className="py-4 px-4 font-mono text-xs text-slate-700 tabular-nums">
                  {cost.jumlahMalam} malam
                </td>
                <td className="py-4 px-4 text-right">
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={cost.tarifPenginapanPerMalam}
                    onChange={(e) =>
                      updateCostField({
                        tarifPenginapanPerMalam: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                    className="w-32 px-2.5 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                  />
                </td>
                <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(cost.totalPenginapan)}
                </td>
                <td className="py-4 px-5">
                  <input
                    type="text"
                    aria-label="Keterangan Biaya Penginapan"
                    value={
                      cost.keteranganPenginapan ??
                      (cost.menginapDiHotel ? 'Hotel / At Cost' : 'Lumpsum 30%')
                    }
                    onChange={(e) =>
                      updateCostField({ keteranganPenginapan: e.target.value })
                    }
                    placeholder="Hotel / At Cost"
                    className="w-48 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </td>
              </tr>

              <tr>
                <td className="py-4 px-5">
                  <div className="font-medium text-slate-900">
                    3a. Transportasi Utama ({activeRecord.modaTransportasi} PP)
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeRecord.kotaAsal} ↔ {activeRecord.kotaTujuan}
                  </div>
                  <div className="mt-2">
                    <select
                      aria-label="Pilih tarif transportasi SSH Provinsi"
                      value=""
                      onChange={(e) => {
                        const chosen = SSH_TRANSPORT_OPTIONS.find(
                          (item) => item.id === e.target.value
                        );
                        if (chosen) {
                          updateCostField({
                            tiketTransportUtama: chosen.harga,
                            keteranganTransport: `SSH ${chosen.uraian}`,
                          });
                          setSshNotice(
                            `Tarif SSH "${chosen.uraian}" (${formatRupiah(chosen.harga)}) diterapkan ke Transportasi Utama.`
                          );
                        }
                      }}
                      className="max-w-xs w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
                    >
                      <option value="">
                        Gunakan Tarif Sewa / Transportasi SSH Provinsi...
                      </option>
                      {SSH_TRANSPORT_OPTIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.uraian} — {formatRupiah(item.harga)}
                        </option>
                      ))}
                    </select>
                  </div>
                </td>
                <td className="py-4 px-4 font-mono text-xs text-slate-700">1 paket PP</td>
                <td className="py-4 px-4 text-right">
                  <input
                    type="number"
                    min={0}
                    step={25000}
                    value={cost.tiketTransportUtama}
                    onChange={(e) =>
                      updateCostField({
                        tiketTransportUtama: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-32 px-2.5 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                  />
                </td>
                <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(cost.tiketTransportUtama)}
                </td>
                <td rowSpan={2} className="py-4 px-5 align-middle border-l border-slate-100">
                  <input
                    type="text"
                    aria-label="Keterangan Biaya Transportasi"
                    value={cost.keteranganTransport ?? 'Tiket & Transport'}
                    onChange={(e) =>
                      updateCostField({ keteranganTransport: e.target.value })
                    }
                    placeholder="Tiket & Transport"
                    className="w-48 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                  <div className="mt-1 text-[11px] text-slate-400">
                    Untuk baris Transportasi (3a &amp; 3b)
                  </div>
                </td>
              </tr>

              <tr>
                <td className="py-4 px-5">
                  <div className="font-medium text-slate-900">
                    3b. Transportasi Lokal Bandara / Stasiun / Terminal
                  </div>
                  <div className="text-xs text-slate-500">
                    Taksi / angkutan dari dan ke tempat tujuan
                  </div>
                </td>
                <td className="py-4 px-4 font-mono text-xs text-slate-700">1 paket</td>
                <td className="py-4 px-4 text-right">
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={cost.transportLokal}
                    onChange={(e) =>
                      updateCostField({
                        transportLokal: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-32 px-2.5 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                  />
                </td>
                <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(cost.transportLokal)}
                </td>
              </tr>

              <tr>
                <td className="py-4 px-5">
                  <div className="font-medium text-slate-900">
                    4. Uang Representasi
                  </div>
                  <div className="text-xs text-slate-500">
                    Diberikan kepada Pejabat Negara / Eselon / Golongan IV
                  </div>
                </td>
                <td className="py-4 px-4 font-mono text-xs text-slate-700 tabular-nums">
                  {cost.jumlahHari} hari
                </td>
                <td className="py-4 px-4 text-right">
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={cost.uangRepresentasiPerHari}
                    onChange={(e) =>
                      updateCostField({
                        uangRepresentasiPerHari: Math.max(
                          0,
                          Number(e.target.value)
                        ),
                      })
                    }
                    className="w-32 px-2.5 py-1.5 text-right font-mono text-xs border border-slate-200 rounded-md tabular-nums"
                  />
                </td>
                <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(cost.totalRepresentasi)}
                </td>
                <td className="py-4 px-5">
                  <input
                    type="text"
                    aria-label="Keterangan Uang Representasi"
                    value={
                      cost.keteranganRepresentasi ??
                      (cost.totalRepresentasi > 0
                        ? activeRecord.pelaksana.golongan
                        : 'N/A')
                    }
                    onChange={(e) =>
                      updateCostField({
                        keteranganRepresentasi: e.target.value,
                      })
                    }
                    placeholder="N/A"
                    className="w-48 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </td>
              </tr>

              <tr>
                <td className="py-4 px-5">
                  <div className="font-medium text-slate-900">
                    5. Daftar Pengeluaran Riil Tambahan
                  </div>
                  <div className="text-xs text-slate-500">
                    {cost.pengeluaranRiil.length} item pengeluaran riil terlampir
                  </div>
                </td>
                <td className="py-4 px-4 font-mono text-xs text-slate-700 tabular-nums">
                  {cost.pengeluaranRiil.length} item
                </td>
                <td className="py-4 px-4 text-right text-xs text-slate-500">
                  Terinci di bawah
                </td>
                <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(cost.totalPengeluaranRiil)}
                </td>
                <td className="py-4 px-5">
                  <input
                    type="text"
                    aria-label="Keterangan Pengeluaran Riil"
                    value={cost.keteranganPengeluaranRiil ?? 'Daftar Riil'}
                    onChange={(e) =>
                      updateCostField({
                        keteranganPengeluaranRiil: e.target.value,
                      })
                    }
                    placeholder="Daftar Riil"
                    className="w-48 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                  />
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-300">
                <td colSpan={3} className="py-4 px-5">
                  <div className="text-sm font-bold text-slate-900">
                    TOTAL BIAYA PERJALANAN DINAS
                  </div>
                  <div className="text-xs text-slate-600 italic mt-0.5">
                    Terbilang: {terbilang(cost.totalBiaya)}
                  </div>
                </td>
                <td className="py-4 px-4 text-right font-mono text-lg font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(cost.totalBiaya)}
                </td>
                <td className="py-4 px-5" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Daftar Pengeluaran Riil */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Rincian Pengeluaran Riil (Tol, Parkir, Bagasi, Transport Lokal &amp; SSH Provinsi)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tambahkan item pengeluaran riil manual atau ambil langsung dari Standar Harga Satuan (SSH) Kepgub Kep. Babel TA 2027.
            </p>
          </div>
          <div className="w-full lg:w-96 shrink-0">
            <select
              aria-label="Ambil standar harga SSH Provinsi untuk pengeluaran riil"
              value=""
              onChange={(e) => {
                const chosen = SSH_PROVINSI_BABEL_ITEMS.find(
                  (item) => item.id === e.target.value
                );
                if (chosen) {
                  setRiilUraian(`${chosen.uraian} (${chosen.satuan})`);
                  setRiilJumlah(String(chosen.harga));
                  setRiilBukti('Kepgub 541.a/BAKUDA/2026');
                }
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">
                Ambil Standar Harga SSH Provinsi Kep. Babel TA 2027...
              </option>
              {SSH_KATEGORI_LIST.map((kat) => (
                <optgroup key={kat} label={kat}>
                  {SSH_PROVINSI_BABEL_ITEMS.filter(
                    (item) => item.kategori === kat
                  ).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.uraian} — {formatRupiah(item.harga)} ({item.satuan})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {cost.pengeluaranRiil.length > 0 && (
          <div className="border border-slate-200 rounded-md divide-y divide-slate-200">
            {cost.pengeluaranRiil.map((item) => (
              <div
                key={item.id}
                className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{item.uraian}</span>
                  <span className="text-slate-500 font-mono">
                    {' '}
                    · No. Bukti: {item.buktiNomor}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(item.jumlah)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCostField({
                        pengeluaranRiil: cost.pengeluaranRiil.filter(
                          (x) => x.id !== item.id
                        ),
                      })
                    }
                    className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={riilUraian}
            onChange={(e) => setRiilUraian(e.target.value)}
            placeholder="Uraian pengeluaran riil (mis. Tol Cipularang PP)"
            className="sm:col-span-5 px-3 py-2 text-xs bg-white border border-slate-200 rounded-md"
          />
          <input
            type="text"
            value={riilBukti}
            onChange={(e) => setRiilBukti(e.target.value)}
            placeholder="Nomor struk / kuitansi"
            className="sm:col-span-3 px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-md"
          />
          <input
            type="number"
            min={0}
            value={riilJumlah}
            onChange={(e) => setRiilJumlah(e.target.value)}
            placeholder="Nominal (Rp)"
            className="sm:col-span-2 px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-md tabular-nums"
          />
          <button
            type="button"
            onClick={handleAddRiil}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah</span>
          </button>
        </div>
      </div>
    </div>
  );
}
