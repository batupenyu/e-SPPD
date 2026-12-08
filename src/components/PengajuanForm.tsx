import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  GolonganPegawai,
  InstansiProfile,
  ModaTransportasi,
  PengikutItem,
  SppdRecord,
} from '../types/sppd.ts';
import {
  KODE_AKUN_OPTIONS,
  SBM_PROVINCE_RATES,
  calculateDurationDays,
  formatRupiah,
  getProvinceRate,
  getTingkatBiaya,
  recalculateCostBreakdown,
} from '../data/sbmRates.ts';
import { SSH_HOTEL_OPTIONS } from '../data/sshBabel.ts';
import { PEGAWAI_LIST } from '../data/pegawaiData.ts';
import {
  createSppdRecord,
  extractFriendlyStorageError,
  updateSppdRecord,
} from '../utils/sppdStorage.ts';

interface PengajuanFormProps {
  instansi: InstansiProfile;
  records: SppdRecord[];
  uid?: string | null;
  nextSequence: number;
  editingRecord?: SppdRecord | null;
  onCancel: () => void;
  onCreated: (record: SppdRecord, openSuratTugasAfter: boolean) => void;
  onUpdated?: (record: SppdRecord, openSuratTugasAfter: boolean) => void;
}

const GOLONGAN_OPTIONS: GolonganPegawai[] = [
  'Golongan I',
  'Golongan II',
  'Golongan III',
  'Golongan IV',
  'Eselon I/II',
];

const MODA_OPTIONS: ModaTransportasi[] = [
  'Kendaraan Dinas',
  'Transportasi Darat / Bus',
  'Pesawat Udara',
  'Kereta Api',
];

export function PengajuanForm({
  instansi,
  records,
  uid,
  nextSequence,
  editingRecord = null,
  onCancel,
  onCreated,
  onUpdated,
}: PengajuanFormProps) {
  const isEditMode = Boolean(editingRecord);
  const seqStr = String(nextSequence).padStart(3, '0');
  const today = new Date().toISOString().slice(0, 10);

  const [nomorSuratTugas, setNomorSuratTugas] = useState(
    editingRecord?.nomorSuratTugas ?? `800/${seqStr}/SMKN1-KOBA/XII/2026`
  );
  const [nomorSppd, setNomorSppd] = useState(
    editingRecord?.nomorSppd ?? `090/${seqStr}/SMKN1-KOBA/XII/2026`
  );
  const [tanggalSurat, setTanggalSurat] = useState(
    editingRecord?.tanggalSurat ?? today
  );

  // Pelaksana
  const [selectedPegawaiId, setSelectedPegawaiId] = useState('');
  const [nama, setNama] = useState(editingRecord?.pelaksana.nama ?? '');
  const [nip, setNip] = useState(editingRecord?.pelaksana.nip ?? '');
  const [pangkat, setPangkat] = useState(
    editingRecord?.pelaksana.pangkat ?? 'Penata / III.c'
  );
  const [golongan, setGolongan] = useState<GolonganPegawai>(
    editingRecord?.pelaksana.golongan ?? 'Golongan III'
  );
  const [jabatan, setJabatan] = useState(editingRecord?.pelaksana.jabatan ?? '');
  const [unitKerja, setUnitKerja] = useState(
    editingRecord?.pelaksana.unitKerja ?? instansi.namaUnitKerja
  );

  // Pengikut
  const [pengikut, setPengikut] = useState<PengikutItem[]>(
    editingRecord?.pengikut ?? []
  );
  const [pengNama, setPengNama] = useState('');
  const [pengNip, setPengNip] = useState('');
  const [pengJabatan, setPengJabatan] = useState('');

  // Perjalanan
  const [dasarSurat, setDasarSurat] = useState(editingRecord?.dasarSurat ?? '');
  const [maksudPerjalanan, setMaksudPerjalanan] = useState(
    editingRecord?.maksudPerjalanan ?? ''
  );
  const [kotaAsal, setKotaAsal] = useState(
    editingRecord?.kotaAsal ?? (instansi.kotaKedudukan || 'Koba')
  );
  const [provinsiTujuan, setProvinsiTujuan] = useState(
    editingRecord?.provinsiTujuan ?? 'Kepulauan Bangka Belitung'
  );
  const [kotaTujuan, setKotaTujuan] = useState(
    editingRecord?.kotaTujuan ?? 'Pangkalpinang'
  );
  const [customKotaMode, setCustomKotaMode] = useState(() => {
    if (!editingRecord) return false;
    const prov = getProvinceRate(editingRecord.provinsiTujuan);
    return !prov.kotaList.includes(editingRecord.kotaTujuan);
  });
  const [modaTransportasi, setModaTransportasi] = useState<ModaTransportasi>(
    editingRecord?.modaTransportasi ?? 'Kendaraan Dinas'
  );
  const [tanggalBerangkat, setTanggalBerangkat] = useState(
    editingRecord?.tanggalBerangkat ?? today
  );
  const [tanggalKembali, setTanggalKembali] = useState(
    editingRecord?.tanggalKembali ?? today
  );
  const [menginapDiHotel, setMenginapDiHotel] = useState(
    editingRecord?.biaya.menginapDiHotel ?? true
  );
  const [selectedSshHotelId, setSelectedSshHotelId] = useState('');
  const [kodeAkun, setKodeAkun] = useState(
    editingRecord?.kodeAkun ?? KODE_AKUN_OPTIONS[0]
  );

  // Pejabat
  const [pejabatNama, setPejabatNama] = useState(
    editingRecord?.pejabatPenandatangan.nama ?? instansi.pejabatDefault.nama
  );
  const [pejabatNip, setPejabatNip] = useState(
    editingRecord?.pejabatPenandatangan.nip ?? instansi.pejabatDefault.nip
  );
  const [pejabatJabatan, setPejabatJabatan] = useState(
    editingRecord?.pejabatPenandatangan.jabatan ?? instansi.pejabatDefault.jabatan
  );
  const [pejabatPangkat, setPejabatPangkat] = useState(
    editingRecord?.pejabatPenandatangan.pangkat ??
      instansi.pejabatDefault.pangkat ??
      'Pembina Tk. I / IVb'
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setSelectedSshHotelId('');
    if (editingRecord) {
      setNomorSuratTugas(editingRecord.nomorSuratTugas);
      setNomorSppd(editingRecord.nomorSppd);
      setTanggalSurat(editingRecord.tanggalSurat);
      const matched = PEGAWAI_LIST.find(
        (p) =>
          (p.nip !== '-' &&
            p.nip.replace(/\s+/g, '') ===
              editingRecord.pelaksana.nip.replace(/\s+/g, '')) ||
          p.nama.toLowerCase() === editingRecord.pelaksana.nama.toLowerCase()
      );
      setSelectedPegawaiId(matched?.id ?? '');
      setNama(editingRecord.pelaksana.nama);
      setNip(editingRecord.pelaksana.nip);
      setPangkat(editingRecord.pelaksana.pangkat);
      setGolongan(editingRecord.pelaksana.golongan);
      setJabatan(editingRecord.pelaksana.jabatan);
      setUnitKerja(editingRecord.pelaksana.unitKerja);
      setPengikut(editingRecord.pengikut || []);
      setDasarSurat(editingRecord.dasarSurat);
      setMaksudPerjalanan(editingRecord.maksudPerjalanan);
      setKotaAsal(editingRecord.kotaAsal);
      setProvinsiTujuan(editingRecord.provinsiTujuan);
      setKotaTujuan(editingRecord.kotaTujuan);
      const prov = getProvinceRate(editingRecord.provinsiTujuan);
      setCustomKotaMode(!prov.kotaList.includes(editingRecord.kotaTujuan));
      setModaTransportasi(editingRecord.modaTransportasi);
      setTanggalBerangkat(editingRecord.tanggalBerangkat);
      setTanggalKembali(editingRecord.tanggalKembali);
      setMenginapDiHotel(editingRecord.biaya.menginapDiHotel);
      setKodeAkun(editingRecord.kodeAkun);
      setPejabatNama(editingRecord.pejabatPenandatangan.nama);
      setPejabatNip(editingRecord.pejabatPenandatangan.nip);
      setPejabatJabatan(editingRecord.pejabatPenandatangan.jabatan);
      setPejabatPangkat(
        editingRecord.pejabatPenandatangan.pangkat ||
          instansi.pejabatDefault.pangkat ||
          'Pembina Tk. I / IVb'
      );
    } else {
      setNomorSuratTugas(`800/${seqStr}/SMKN1-KOBA/XII/2026`);
      setNomorSppd(`090/${seqStr}/SMKN1-KOBA/XII/2026`);
      setTanggalSurat(today);
      setSelectedPegawaiId('');
      setNama('');
      setNip('');
      setPangkat('Penata / III.c');
      setGolongan('Golongan III');
      setJabatan('');
      setUnitKerja(instansi.namaUnitKerja);
      setPengikut([]);
      setDasarSurat('');
      setMaksudPerjalanan('');
      setKotaAsal(instansi.kotaKedudukan || 'Koba');
      setProvinsiTujuan('Kepulauan Bangka Belitung');
      setKotaTujuan('Pangkalpinang');
      setCustomKotaMode(false);
      setModaTransportasi('Kendaraan Dinas');
      setTanggalBerangkat(today);
      setTanggalKembali(today);
      setMenginapDiHotel(true);
      setKodeAkun(KODE_AKUN_OPTIONS[0]);
      setPejabatNama(instansi.pejabatDefault.nama);
      setPejabatNip(instansi.pejabatDefault.nip);
      setPejabatJabatan(instansi.pejabatDefault.jabatan);
      setPejabatPangkat(
        instansi.pejabatDefault.pangkat || 'Pembina Tk. I / IVb'
      );
    }
  }, [editingRecord, instansi, seqStr, today]);

  const selectedProvince = useMemo(
    () => getProvinceRate(provinsiTujuan),
    [provinsiTujuan]
  );

  const lamaHari = useMemo(
    () => calculateDurationDays(tanggalBerangkat, tanggalKembali),
    [tanggalBerangkat, tanggalKembali]
  );

  const selectedSshHotel = useMemo(
    () => SSH_HOTEL_OPTIONS.find((item) => item.id === selectedSshHotelId) || null,
    [selectedSshHotelId]
  );

  const previewBiaya = useMemo(() => {
    const keepExistingRates =
      editingRecord &&
      editingRecord.provinsiTujuan === provinsiTujuan &&
      editingRecord.pelaksana.golongan === golongan &&
      editingRecord.modaTransportasi === modaTransportasi;

    return recalculateCostBreakdown({
      provinsi: provinsiTujuan,
      golongan,
      moda: modaTransportasi,
      jumlahHari: lamaHari,
      menginapDiHotel,
      overrides: {
        ...(keepExistingRates
          ? {
              uangHarianPerHari: editingRecord.biaya.uangHarianPerHari,
              keteranganUangHarian: editingRecord.biaya.keteranganUangHarian,
              tarifPenginapanPerMalam:
                editingRecord.biaya.tarifPenginapanPerMalam,
              keteranganPenginapan: editingRecord.biaya.keteranganPenginapan,
              tiketTransportUtama: editingRecord.biaya.tiketTransportUtama,
              transportLokal: editingRecord.biaya.transportLokal,
              keteranganTransport: editingRecord.biaya.keteranganTransport,
              uangRepresentasiPerHari:
                editingRecord.biaya.uangRepresentasiPerHari,
              keteranganRepresentasi:
                editingRecord.biaya.keteranganRepresentasi,
            }
          : {}),
        ...(selectedSshHotel
          ? {
              tarifPenginapanPerMalam: selectedSshHotel.harga,
              keteranganPenginapan: `SSH ${selectedSshHotel.uraian}`,
            }
          : {}),
        ...(editingRecord
          ? {
              pengeluaranRiil: editingRecord.biaya.pengeluaranRiil,
              keteranganPengeluaranRiil:
                editingRecord.biaya.keteranganPengeluaranRiil,
            }
          : {}),
      },
    });
  }, [
    editingRecord,
    provinsiTujuan,
    golongan,
    modaTransportasi,
    lamaHari,
    menginapDiHotel,
    selectedSshHotel,
  ]);

  const handleProvinceChange = (prov: string) => {
    setProvinsiTujuan(prov);
    setCustomKotaMode(false);
    const match = SBM_PROVINCE_RATES.find((r) => r.provinsi === prov);
    if (match) {
      setKotaTujuan(match.kotaList[0] || match.ibuKota);
    }
  };

  const handleSelectPegawai = (pegawaiId: string) => {
    setSelectedPegawaiId(pegawaiId);
    const chosen = PEGAWAI_LIST.find((p) => p.id === pegawaiId);
    if (!chosen) return;
    setNama(chosen.nama);
    setNip(chosen.nip);
    setPangkat(chosen.pangkat);
    setGolongan(chosen.golonganSbm);
    setJabatan(chosen.jabatan);
    setUnitKerja(instansi.namaUnitKerja);
  };

  const handleAddPengikutFromList = (pegawaiId: string) => {
    const chosen = PEGAWAI_LIST.find((p) => p.id === pegawaiId);
    if (!chosen) return;
    setPengikut((prev) => {
      if (prev.length >= 15) return prev;
      const alreadyExists = prev.some(
        (item) => item.nama === chosen.nama && item.nip === chosen.nip
      );
      if (alreadyExists) return prev;
      return [
        ...prev,
        {
          id: `peng-${chosen.id}-${Date.now()}`,
          nama: chosen.nama,
          nip: chosen.nip,
          jabatan: chosen.jabatan,
        },
      ];
    });
  };

  const handleAddPengikut = () => {
    if (!pengNama.trim()) return;
    setPengikut((prev) => [
      ...prev,
      {
        id: `peng-${Date.now()}`,
        nama: pengNama.trim(),
        nip: pengNip.trim() || '-',
        jabatan: pengJabatan.trim() || 'Staf Pendamping',
      },
    ]);
    setPengNama('');
    setPengNip('');
    setPengJabatan('');
  };

  const handleSubmit = async (
    e: React.FormEvent,
    openSuratTugasAfter: boolean
  ) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!nama.trim() || !nip.trim() || !maksudPerjalanan.trim()) {
      setErrorMsg(
        'Mohon lengkapi Nama Pelaksana, NIP, dan Maksud Perjalanan Dinas.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const payloadCommon = {
        nomorSuratTugas: nomorSuratTugas.trim(),
        nomorSppd: nomorSppd.trim(),
        tanggalSurat,
        pelaksana: {
          nama: nama.trim(),
          nip: nip.trim(),
          pangkat: pangkat.trim(),
          golongan,
          jabatan: jabatan.trim() || 'Pegawai Pelaksana',
          unitKerja: unitKerja.trim(),
        },
        pengikut,
        dasarSurat:
          dasarSurat.trim() ||
          `Nota Dinas Kepala Unit Kerja tanggal ${tanggalSurat} perihal Penugasan Perjalanan Dinas.`,
        maksudPerjalanan: maksudPerjalanan.trim(),
        kotaAsal: kotaAsal.trim() || 'Koba',
        provinsiTujuan,
        kotaTujuan: kotaTujuan.trim() || selectedProvince.ibuKota,
        modaTransportasi,
        tingkatBiaya: getTingkatBiaya(golongan),
        tanggalBerangkat,
        tanggalKembali,
        lamaHari,
        kodeAkun,
        pejabatPenandatangan: {
          nama: pejabatNama.trim(),
          nip: pejabatNip.trim(),
          jabatan: pejabatJabatan.trim(),
          pangkat: pejabatPangkat.trim(),
        },
        ppk: { ...instansi.ppkDefault },
        biaya: previewBiaya,
      };

      if (editingRecord) {
        const coreFieldsChanged =
          editingRecord.nomorSuratTugas !== payloadCommon.nomorSuratTugas ||
          editingRecord.nomorSppd !== payloadCommon.nomorSppd ||
          editingRecord.tanggalSurat !== payloadCommon.tanggalSurat ||
          editingRecord.pelaksana.nip !== payloadCommon.pelaksana.nip ||
          editingRecord.pelaksana.nama !== payloadCommon.pelaksana.nama ||
          editingRecord.kotaTujuan !== payloadCommon.kotaTujuan ||
          editingRecord.provinsiTujuan !== payloadCommon.provinsiTujuan ||
          editingRecord.tanggalBerangkat !== payloadCommon.tanggalBerangkat ||
          editingRecord.tanggalKembali !== payloadCommon.tanggalKembali ||
          editingRecord.maksudPerjalanan !== payloadCommon.maksudPerjalanan;

        const resetTte = editingRecord.tte.signed && coreFieldsChanged;
        const nextLpjTotalRealisasi =
          editingRecord.lpj.statusVerifikasiLpj === 'Belum Diajukan'
            ? previewBiaya.totalBiaya
            : editingRecord.lpj.totalRealisasi;

        const updated = await updateSppdRecord(
          editingRecord.id,
          {
            ...payloadCommon,
            status: resetTte ? 'Menunggu TTE' : editingRecord.status,
            tte: resetTte
              ? {
                  ...editingRecord.tte,
                  signed: false,
                  signatureId: '',
                  hashSha256: '',
                  signedAt: '',
                  verificationUrl: '',
                  signerName: payloadCommon.pejabatPenandatangan.nama,
                  signerNip: payloadCommon.pejabatPenandatangan.nip,
                  signerTitle: payloadCommon.pejabatPenandatangan.jabatan,
                }
              : editingRecord.tte,
            lpj: {
              ...editingRecord.lpj,
              totalRealisasi: nextLpjTotalRealisasi,
              selisihAnggaran: previewBiaya.totalBiaya - nextLpjTotalRealisasi,
            },
          },
          editingRecord,
          records,
          uid
        );
        onUpdated?.(updated, openSuratTugasAfter);
      } else {
        const created = await createSppdRecord(
          {
            ...payloadCommon,
            status: 'Menunggu TTE',
          },
          records,
          uid
        );
        onCreated(created, openSuratTugasAfter);
      }
    } catch (err) {
      setErrorMsg(extractFriendlyStorageError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => handleSubmit(e, true)}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left Column: Structured Form */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        {isEditMode && editingRecord && (
          <div className="p-4 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Mode Edit Perjalanan Dinas · {editingRecord.nomorSuratTugas}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {editingRecord.tte.signed
                  ? 'Catatan: Jika nomor surat, identitas pelaksana, tujuan, atau tanggal diubah, TTE akan direset agar dapat ditandatangani ulang demi kevalidan SHA-256.'
                  : 'Perbarui rincian perjalanan dinas, pelaksana, jadwal, atau standar tarif penginapan.'}
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-red-50 text-red-700 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Registrasi Nomor Dokumen */}
        <div className="p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              01. Penomoran Surat Tugas &amp; SPPD
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nomor surat dibuat otomatis sesuai urutan registrasi instansi dan dapat disesuaikan.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nomor Surat Tugas
              </label>
              <input
                type="text"
                value={nomorSuratTugas}
                onChange={(e) => setNomorSuratTugas(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nomor SPPD
              </label>
              <input
                type="text"
                value={nomorSppd}
                onChange={(e) => setNomorSppd(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Diterbitkan
              </label>
              <input
                type="date"
                value={tanggalSurat}
                onChange={(e) => setTanggalSurat(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Identitas Pegawai Pelaksana */}
        <div className="p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              02. Identitas Pelaksana Perjalanan Dinas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih pegawai dari daftar atau isi manual; golongan menentukan pagu tarif SBM otomatis.
            </p>
          </div>

          <div>
            <label
              htmlFor="select-pegawai-pelaksana"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Pilih Pegawai (Database Pegawai)
            </label>
            <select
              id="select-pegawai-pelaksana"
              value={selectedPegawaiId}
              onChange={(e) => handleSelectPegawai(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            >
              <option value="">
                — Pilih Pegawai ({PEGAWAI_LIST.length} terdaftar) atau ketik manual di bawah —
              </option>
              {PEGAWAI_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.no}. {p.nama} — {p.jabatan} (
                  {p.nip !== '-' ? `NIP ${p.nip}` : 'Non-ASN'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap &amp; Gelar
              </label>
              <input
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Budi Santoso, S.Pd."
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NIP / Nomor Induk Pegawai
              </label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="19900415 201503 1 002"
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Golongan / Tingkat Jabatan (SBM)
              </label>
              <select
                value={golongan}
                onChange={(e) => setGolongan(e.target.value as GolonganPegawai)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                {GOLONGAN_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pangkat / Ruang
              </label>
              <input
                type="text"
                value={pangkat}
                onChange={(e) => setPangkat(e.target.value)}
                placeholder="Penata / III.c"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jabatan
              </label>
              <input
                type="text"
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                placeholder="Guru Produktif / Wakil Kepala Sekolah"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit Kerja
              </label>
              <input
                type="text"
                value={unitKerja}
                onChange={(e) => setUnitKerja(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>
          </div>

          {/* Pengikut */}
          <div className="pt-3 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <label className="block text-xs font-medium text-slate-700">
                Daftar Pengikut (Opsional)
              </label>
              <select
                aria-label="Tambah Pengikut dari Daftar Pegawai"
                value=""
                onChange={(e) => {
                  if (e.target.value) {
                    handleAddPengikutFromList(e.target.value);
                  }
                }}
                className="sm:w-80 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
              >
                <option value="">+ Pilih cepat pengikut dari daftar pegawai...</option>
                {PEGAWAI_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.no}. {p.nama} — {p.jabatan}
                  </option>
                ))}
              </select>
            </div>
            {pengikut.length > 0 && (
              <ul className="mb-3 divide-y divide-slate-100 border border-slate-200 rounded-md">
                {pengikut.map((p) => (
                  <li
                    key={p.id}
                    className="px-3 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-medium text-slate-900">{p.nama}</span>
                      <span className="text-slate-500 font-mono"> · {p.nip}</span>
                      <span className="text-slate-500"> · {p.jabatan}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPengikut((prev) => prev.filter((item) => item.id !== p.id))
                      }
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={pengNama}
                onChange={(e) => setPengNama(e.target.value)}
                placeholder="Nama pengikut"
                className="sm:col-span-4 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              />
              <input
                type="text"
                value={pengNip}
                onChange={(e) => setPengNip(e.target.value)}
                placeholder="NIP"
                className="sm:col-span-3 px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md"
              />
              <input
                type="text"
                value={pengJabatan}
                onChange={(e) => setPengJabatan(e.target.value)}
                placeholder="Jabatan"
                className="sm:col-span-3 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              />
              <button
                type="button"
                onClick={handleAddPengikut}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: Rincian Tugas & Jadwal */}
        <div className="p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              03. Tujuan, Jadwal &amp; Pembebanan Anggaran
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dasar Surat Tugas
              </label>
              <textarea
                rows={2}
                value={dasarSurat}
                onChange={(e) => setDasarSurat(e.target.value)}
                placeholder="Undangan / Disposisi / Surat Keputusan yang mendasari penugasan..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Maksud Perjalanan Dinas
              </label>
              <textarea
                rows={2}
                value={maksudPerjalanan}
                onChange={(e) => setMaksudPerjalanan(e.target.value)}
                placeholder="Uraikan agenda dan tujuan penugasan secara spesifik..."
                required
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tempat Berangkat
                </label>
                <input
                  type="text"
                  value={kotaAsal}
                  onChange={(e) => setKotaAsal(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Provinsi Tujuan (Tarif SBM)
                </label>
                <select
                  value={provinsiTujuan}
                  onChange={(e) => handleProvinceChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                >
                  {SBM_PROVINCE_RATES.map((rate) => (
                    <option key={rate.provinsi} value={rate.provinsi}>
                      {rate.provinsi}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kota / Kabupaten Tujuan
                </label>
                {!customKotaMode ? (
                  <select
                    value={
                      selectedProvince.kotaList.includes(kotaTujuan)
                        ? kotaTujuan
                        : '__custom__'
                    }
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setCustomKotaMode(true);
                        setKotaTujuan('');
                      } else {
                        setKotaTujuan(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                  >
                    {selectedProvince.kotaList.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                    <option value="__custom__">Lainnya (Ketik manual...)</option>
                  </select>
                ) : (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={kotaTujuan}
                      onChange={(e) => setKotaTujuan(e.target.value)}
                      placeholder="Ketik kota/kabupaten..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCustomKotaMode(false);
                        setKotaTujuan(selectedProvince.kotaList[0] || selectedProvince.ibuKota);
                      }}
                      className="px-2.5 py-2 text-xs text-slate-600 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer shrink-0"
                    >
                      Daftar
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Berangkat
                </label>
                <input
                  type="date"
                  value={tanggalBerangkat}
                  onChange={(e) => {
                    setTanggalBerangkat(e.target.value);
                    if (e.target.value > tanggalKembali) {
                      setTanggalKembali(e.target.value);
                    }
                  }}
                  required
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Kembali
                </label>
                <input
                  type="date"
                  min={tanggalBerangkat}
                  value={tanggalKembali}
                  onChange={(e) => setTanggalKembali(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Moda Transportasi
                </label>
                <select
                  value={modaTransportasi}
                  onChange={(e) =>
                    setModaTransportasi(e.target.value as ModaTransportasi)
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                >
                  {MODA_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pembebanan Akun Anggaran
                </label>
                <select
                  value={kodeAkun}
                  onChange={(e) => setKodeAkun(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
                >
                  {KODE_AKUN_OPTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-4">
                <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={menginapDiHotel}
                    onChange={(e) => setMenginapDiHotel(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span>Menginap di hotel (jika tidak, berlaku lumpsum 30%)</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Pejabat Penandatangan */}
        <div className="p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              04. Pejabat Pemberi Tugas &amp; PPK (Penandatangan TTE)
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Pejabat
              </label>
              <input
                type="text"
                value={pejabatNama}
                onChange={(e) => setPejabatNama(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NIP Pejabat
              </label>
              <input
                type="text"
                value={pejabatNip}
                onChange={(e) => setPejabatNip(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pangkat / Golongan
              </label>
              <input
                type="text"
                value={pejabatPangkat}
                onChange={(e) => setPejabatPangkat(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jabatan
              </label>
              <input
                type="text"
                value={pejabatJabatan}
                onChange={(e) => setPejabatJabatan(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md"
              />
            </div>
          </div>
        </div>

        {/* Form Footer */}
        <div className="px-6 py-4 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={(e) => handleSubmit(e, false)}
              className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isEditMode ? 'Simpan Perubahan' : 'Simpan ke Daftar'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Menyimpan...'
                : isEditMode
                  ? 'Simpan & Buka Surat Tugas'
                  : 'Simpan & Buka Surat Tugas'}
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Real-Time Automatic Cost Estimation Rail */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-6 lg:sticky lg:top-6 space-y-5">
        <div className="border-b border-slate-200 pb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Kalkulasi Biaya Otomatis (SBM &amp; SSH)
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {provinsiTujuan} · {golongan} · {lamaHari} hari ({previewBiaya.jumlahMalam} malam)
          </p>
          <div className="mt-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Standar Penginapan (SBM / SSH Provinsi)
            </label>
            <select
              value={selectedSshHotelId}
              onChange={(e) => {
                setSelectedSshHotelId(e.target.value);
                if (e.target.value) setMenginapDiHotel(true);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
            >
              <option value="">
                {isEditMode
                  ? 'Gunakan Tarif Tersimpan / SBM Provinsi'
                  : 'Standar SBM Nasional (PMK)'}
              </option>
              {SSH_HOTEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  SSH Babel: {opt.uraian} — {formatRupiah(opt.harga)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <dl className="space-y-3 text-xs">
          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-600">
              Uang Harian
              <span className="block text-slate-400 tabular-nums">
                {previewBiaya.jumlahHari} hr × {formatRupiah(previewBiaya.uangHarianPerHari)}
              </span>
            </dt>
            <dd className="font-mono font-medium text-slate-900 tabular-nums">
              {formatRupiah(previewBiaya.totalUangHarian)}
            </dd>
          </div>

          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-600">
              Penginapan ({menginapDiHotel ? 'Hotel' : 'Lumpsum 30%'})
              <span className="block text-slate-400 tabular-nums">
                {previewBiaya.jumlahMalam} mlm ×{' '}
                {formatRupiah(previewBiaya.tarifPenginapanPerMalam)}
              </span>
            </dt>
            <dd className="font-mono font-medium text-slate-900 tabular-nums">
              {formatRupiah(previewBiaya.totalPenginapan)}
            </dd>
          </div>

          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-600">
              Transportasi ({modaTransportasi})
              <span className="block text-slate-400 tabular-nums">
                Utama {formatRupiah(previewBiaya.tiketTransportUtama)} + Lokal{' '}
                {formatRupiah(previewBiaya.transportLokal)}
              </span>
            </dt>
            <dd className="font-mono font-medium text-slate-900 tabular-nums">
              {formatRupiah(previewBiaya.totalTransport)}
            </dd>
          </div>

          <div className="flex items-start justify-between gap-4">
            <dt className="text-slate-600">
              Uang Representasi
              <span className="block text-slate-400 tabular-nums">
                {previewBiaya.uangRepresentasiPerHari > 0
                  ? `${previewBiaya.jumlahHari} hr × ${formatRupiah(previewBiaya.uangRepresentasiPerHari)}`
                  : 'Khusus Eselon / Gol. IV'}
              </span>
            </dt>
            <dd className="font-mono font-medium text-slate-900 tabular-nums">
              {formatRupiah(previewBiaya.totalRepresentasi)}
            </dd>
          </div>
        </dl>

        <div className="pt-4 border-t border-slate-200">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Total Estimasi Pagu
            </span>
            <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatRupiah(previewBiaya.totalBiaya)}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            Komponen biaya riil seperti tol, parkir, atau penyesuaian tiket dapat diperbarui pada menu Rincian Biaya setelah surat diterbitkan.
          </p>
        </div>
      </aside>
    </form>
  );
}
