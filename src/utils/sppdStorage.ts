import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase.ts';
import type {
  CostBreakdown,
  GolonganPegawai,
  InstansiProfile,
  JenisPerjalanan,
  LaporanFotoItem,
  LaporanKegiatanHari,
  LpjReport,
  ModaTransportasi,
  SharedLaporanDoc,
  SharedLaporanSubmission,
  SppdRecord,
  StatusSppd,
} from '../types/sppd.ts';
import { computeCanonicalDigestHex } from './tteCrypto.ts';

const LOCAL_RECORDS_KEY = 'esppd_local_records_v1';
const LOCAL_INSTANSI_KEY = 'esppd_local_instansi_v1';

const VALID_GOLONGAN: GolonganPegawai[] = [
  'Golongan I',
  'Golongan II',
  'Golongan III',
  'Golongan IV',
  'Eselon I/II',
];

const VALID_MODA: ModaTransportasi[] = [
  'Pesawat Udara',
  'Kereta Api',
  'Kendaraan Dinas',
  'Transportasi Darat / Bus',
];

const VALID_STATUS: StatusSppd[] = [
  'Draft',
  'Menunggu TTE',
  'Terverifikasi',
  'LPJ Selesai',
];

const VALID_JENIS: JenisPerjalanan[] = [
  'Luar Provinsi',
  'Dalam Provinsi',
  'Dalam Kota',
  'Diklat',
];

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val : val == null ? fallback : String(val);
  const trimmed = s.length > 0 ? s : fallback;
  return trimmed.slice(0, maxLen);
}

function nonEmptyStr(val: unknown, maxLen: number, fallback: string): string {
  const s = typeof val === 'string' ? val.trim() : '';
  return (s.length > 0 ? s : fallback).slice(0, maxLen);
}

function sanitizeId(val: unknown, fallbackPrefix = 'sppd'): string {
  const raw = typeof val === 'string' ? val.replace(/[^a-zA-Z0-9_\-]/g, '-') : '';
  const cleaned = raw.replace(/-+/g, '-').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

function timestampToIso(val: unknown, fallback?: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return fallback || new Date().toISOString();
}

export function extractFriendlyStorageError(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Akses cloud ditolak oleh aturan keamanan (dokumen LPJ Selesai terkunci atau akun belum terverifikasi).';
        }
        return parsed.error;
      }
    } catch {
      return err.message;
    }
  }
  return 'Terjadi kesalahan saat menyimpan data.';
}

export function loadLocalRecords(): SppdRecord[] | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_RECORDS_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SppdRecord[]) : null;
  } catch {
    return null;
  }
}

export function saveLocalRecords(records: SppdRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('Gagal menyimpan daftar perjalanan ke penyimpanan lokal:', err);
  }
}

export function loadLocalInstansi(): InstansiProfile | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_INSTANSI_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as InstansiProfile) : null;
  } catch {
    return null;
  }
}

export function saveLocalInstansi(profile: InstansiProfile): void {
  try {
    window.localStorage.setItem(LOCAL_INSTANSI_KEY, JSON.stringify(profile));
  } catch (err) {
    console.warn('Gagal menyimpan profil instansi ke penyimpanan lokal:', err);
  }
}

export async function bootstrapInitialStore(
  defaultInstansi: InstansiProfile
): Promise<{ instansi: InstansiProfile; records: SppdRecord[] }> {
  const localRecords = loadLocalRecords();
  const localInstansi = loadLocalInstansi();

  if (localRecords !== null) {
    const instansi = localInstansi || defaultInstansi;
    if (!localInstansi) {
      saveLocalInstansi(instansi);
    }
    return { instansi, records: localRecords };
  }

  try {
    const res = await fetch('/api/sppd');
    if (res.ok) {
      const data = (await res.json()) as {
        instansi?: InstansiProfile;
        records?: SppdRecord[];
      };
      const seededRecords = Array.isArray(data.records) ? data.records : [];
      const seededInstansi = localInstansi || data.instansi || defaultInstansi;
      saveLocalRecords(seededRecords);
      saveLocalInstansi(seededInstansi);
      return { instansi: seededInstansi, records: seededRecords };
    }
  } catch {
    // Offline fallback below
  }

  const fallbackInstansi = localInstansi || defaultInstansi;
  saveLocalRecords([]);
  saveLocalInstansi(fallbackInstansi);
  return { instansi: fallbackInstansi, records: [] };
}

function sanitizeSppdFieldsForCloud(record: SppdRecord): Record<string, unknown> {
  const golongan: GolonganPegawai = VALID_GOLONGAN.includes(record.pelaksana.golongan)
    ? record.pelaksana.golongan
    : 'Golongan III';
  const moda: ModaTransportasi = VALID_MODA.includes(record.modaTransportasi)
    ? record.modaTransportasi
    : 'Kendaraan Dinas';
  const status: StatusSppd = VALID_STATUS.includes(record.status)
    ? record.status
    : 'Menunggu TTE';

  const sanitized: Record<string, unknown> = {
    nomorSuratTugas: nonEmptyStr(record.nomorSuratTugas, 120, '800/001/SPPD/2026'),
    nomorSppd: nonEmptyStr(record.nomorSppd, 120, '090/001/SPPD/2026'),
    tanggalSurat: nonEmptyStr(record.tanggalSurat, 32, new Date().toISOString().slice(0, 10)),
    status,
    pelaksana: {
      nama: nonEmptyStr(record.pelaksana.nama, 160, 'Pegawai Pelaksana'),
      nip: nonEmptyStr(record.pelaksana.nip, 64, '-'),
      pangkat: clampStr(record.pelaksana.pangkat, 120, ''),
      golongan,
      jabatan: clampStr(record.pelaksana.jabatan, 160, ''),
      unitKerja: clampStr(record.pelaksana.unitKerja, 240, ''),
    },
    pengikut: (Array.isArray(record.pengikut) ? record.pengikut : [])
      .slice(0, 15)
      .map((p, idx) => ({
        id: sanitizeId(p.id, `peng-${idx}`),
        nama: clampStr(p.nama, 160, '-'),
        nip: clampStr(p.nip, 64, '-'),
        jabatan: clampStr(p.jabatan, 160, '-'),
      })),
    dasarSurat: clampStr(record.dasarSurat, 1000, ''),
    maksudPerjalanan: nonEmptyStr(record.maksudPerjalanan, 1000, 'Perjalanan Dinas'),
    kotaAsal: nonEmptyStr(record.kotaAsal, 120, 'Koba'),
    provinsiTujuan: nonEmptyStr(record.provinsiTujuan, 120, 'Kepulauan Bangka Belitung'),
    kotaTujuan: nonEmptyStr(record.kotaTujuan, 120, 'Pangkalpinang'),
    modaTransportasi: moda,
    tingkatBiaya: nonEmptyStr(record.tingkatBiaya, 120, 'Tingkat C'),
    tanggalBerangkat: nonEmptyStr(
      record.tanggalBerangkat,
      32,
      new Date().toISOString().slice(0, 10)
    ),
    tanggalKembali: nonEmptyStr(
      record.tanggalKembali,
      32,
      new Date().toISOString().slice(0, 10)
    ),
    lamaHari: Math.max(1, Math.min(365, Math.round(Number(record.lamaHari) || 1))),
    kodeAkun: nonEmptyStr(record.kodeAkun, 200, '524111'),
    pejabatPenandatangan: stripUndefined({
      nama: nonEmptyStr(record.pejabatPenandatangan?.nama, 160, 'Pejabat Pemberi Tugas'),
      nip: clampStr(record.pejabatPenandatangan?.nip, 64, '-'),
      jabatan: clampStr(record.pejabatPenandatangan?.jabatan, 160, ''),
      pangkat: clampStr(record.pejabatPenandatangan?.pangkat, 120, ''),
    }),
    ppk: stripUndefined({
      nama: nonEmptyStr(record.ppk?.nama, 160, 'Pejabat Pembuat Komitmen'),
      nip: clampStr(record.ppk?.nip, 64, '-'),
      jabatan: clampStr(record.ppk?.jabatan, 160, ''),
      pangkat: clampStr(record.ppk?.pangkat, 120, ''),
    }),
    biaya: stripUndefined(record.biaya),
    tte: stripUndefined(record.tte),
    lpj: stripUndefined(record.lpj),
  };

  if (record.jenisPerjalanan && VALID_JENIS.includes(record.jenisPerjalanan)) {
    sanitized.jenisPerjalanan = record.jenisPerjalanan;
  }

  return sanitized;
}

function sanitizeSppdForCreate(record: SppdRecord, uid: string): Record<string, unknown> {
  const id = sanitizeId(record.id);
  return {
    id,
    ownerId: uid,
    ...sanitizeSppdFieldsForCloud(record),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeInstansiFieldsForCloud(
  profile: InstansiProfile
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    namaInstansiInduk: nonEmptyStr(profile.namaInstansiInduk, 240, 'INSTANSI'),
    namaUnitKerja: nonEmptyStr(profile.namaUnitKerja, 240, 'UNIT KERJA'),
    alamat: clampStr(profile.alamat, 400, ''),
    telepon: clampStr(profile.telepon, 60, ''),
    email: clampStr(profile.email, 120, ''),
    website: clampStr(profile.website, 200, ''),
    kotaKedudukan: nonEmptyStr(profile.kotaKedudukan, 120, 'Koba'),
    kodeSatker: clampStr(profile.kodeSatker, 60, ''),
    pejabatDefault: stripUndefined({
      nama: nonEmptyStr(profile.pejabatDefault?.nama, 160, 'Pejabat'),
      nip: clampStr(profile.pejabatDefault?.nip, 64, '-'),
      jabatan: clampStr(profile.pejabatDefault?.jabatan, 160, ''),
      pangkat: clampStr(profile.pejabatDefault?.pangkat, 120, ''),
    }),
    ppkDefault: stripUndefined({
      nama: nonEmptyStr(profile.ppkDefault?.nama, 160, 'PPK'),
      nip: clampStr(profile.ppkDefault?.nip, 64, '-'),
      jabatan: clampStr(profile.ppkDefault?.jabatan, 160, ''),
      pangkat: clampStr(profile.ppkDefault?.pangkat, 120, ''),
    }),
  };

  if (typeof profile.kopSuratImage === 'string' && profile.kopSuratImage.length <= 750000) {
    payload.kopSuratImage = profile.kopSuratImage;
  }

  return payload;
}

function docDataToSppdRecord(raw: Record<string, unknown>, docId: string): SppdRecord {
  const { ownerId: _ignoredOwner, ...rest } = raw;
  void _ignoredOwner;
  return {
    ...(rest as unknown as SppdRecord),
    id: typeof raw.id === 'string' ? raw.id : docId,
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

export function subscribeCloudSppdRecords(
  uid: string,
  onData: (records: SppdRecord[]) => void
): Unsubscribe {
  const path = `users/${uid}/sppdRecords`;
  const q = query(collection(db, 'users', uid, 'sppdRecords'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => docDataToSppdRecord(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      saveLocalRecords(items);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeCloudInstansi(
  uid: string,
  onData: (profile: InstansiProfile) => void
): Unsubscribe {
  const path = `users/${uid}/settings/instansi`;
  return onSnapshot(
    doc(db, 'users', uid, 'settings', 'instansi'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const localExisting = loadLocalInstansi();
      const cloudImage =
        typeof data.kopSuratImage === 'string' ? data.kopSuratImage : undefined;
      const profile: InstansiProfile = {
        namaInstansiInduk: String(data.namaInstansiInduk || ''),
        namaUnitKerja: String(data.namaUnitKerja || ''),
        alamat: String(data.alamat || ''),
        telepon: String(data.telepon || ''),
        email: String(data.email || ''),
        website: String(data.website || ''),
        kotaKedudukan: String(data.kotaKedudukan || ''),
        kodeSatker: String(data.kodeSatker || ''),
        kopSuratImage:
          cloudImage !== undefined ? cloudImage : localExisting?.kopSuratImage || '',
        pejabatDefault: data.pejabatDefault as InstansiProfile['pejabatDefault'],
        ppkDefault: data.ppkDefault as InstansiProfile['ppkDefault'],
      };
      saveLocalInstansi(profile);
      onData(profile);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function syncLocalToCloud(
  uid: string,
  localRecords: SppdRecord[],
  localInstansi: InstansiProfile
): Promise<{ uploadedCount: number }> {
  const recordsColPath = `users/${uid}/sppdRecords`;
  let existingIds = new Set<string>();

  try {
    const q = query(collection(db, 'users', uid, 'sppdRecords'), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    existingIds = new Set(snap.docs.map((d) => d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, recordsColPath);
  }

  let uploadedCount = 0;
  for (const rec of localRecords) {
    const safeId = sanitizeId(rec.id);
    if (!existingIds.has(safeId)) {
      const docPath = `users/${uid}/sppdRecords/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', uid, 'sppdRecords', safeId),
          sanitizeSppdForCreate({ ...rec, id: safeId }, uid)
        );
        uploadedCount += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    }
  }

  const instansiPath = `users/${uid}/settings/instansi`;
  try {
    const instansiRef = doc(db, 'users', uid, 'settings', 'instansi');
    const instansiSnap = await getDoc(instansiRef);
    if (!instansiSnap.exists()) {
      await setDoc(instansiRef, {
        ownerId: uid,
        ...sanitizeInstansiFieldsForCloud(localInstansi),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, instansiPath);
  }

  return { uploadedCount };
}

export type CreateSppdInput = Omit<
  SppdRecord,
  'id' | 'tte' | 'lpj' | 'createdAt' | 'updatedAt'
> & {
  tte?: SppdRecord['tte'];
  lpj?: LpjReport;
};

export async function createSppdRecord(
  input: CreateSppdInput,
  currentRecords: SppdRecord[],
  uid?: string | null
): Promise<SppdRecord> {
  const nowIso = new Date().toISOString();
  const id = `sppd-${Date.now()}`;
  const biaya: CostBreakdown = input.biaya;

  const created: SppdRecord = {
    ...input,
    id,
    status: input.status || 'Menunggu TTE',
    tte: input.tte || {
      signed: false,
      signatureId: '',
      hashSha256: '',
      signedAt: '',
      signerName: input.pejabatPenandatangan.nama,
      signerNip: input.pejabatPenandatangan.nip,
      signerTitle: input.pejabatPenandatangan.jabatan,
      certificateAuthority: 'BSrE - BSSN Sertifikat Elektronik Instansi',
      algorithm: 'SHA-256 / RSA-PSS-2048',
      verificationUrl: '',
    },
    lpj: input.lpj || {
      tanggalLaporan: '',
      ringkasanKegiatan: '',
      hasilDicapai: '',
      pejabatDitemui: '',
      instansiTujuan: `${input.kotaTujuan}, ${input.provinsiTujuan}`,
      realisasiTransport: biaya.totalTransport,
      realisasiPenginapan: biaya.totalPenginapan,
      realisasiUangHarian: biaya.totalUangHarian,
      realisasiLainnya: biaya.totalRepresentasi + biaya.totalPengeluaranRiil,
      totalRealisasi: biaya.totalBiaya,
      selisihAnggaran: 0,
      buktiPendukung: [
        {
          id: `bkt-${Date.now()}-1`,
          namaDokumen: `Tiket / Bukti Transportasi (${input.modaTransportasi})`,
          kategori: 'Transportasi',
          nomorReferensi: '-',
          nominal: biaya.totalTransport,
          terlampir: false,
        },
        {
          id: `bkt-${Date.now()}-2`,
          namaDokumen: 'Invoice / Kuitansi Penginapan Hotel',
          kategori: 'Penginapan',
          nomorReferensi: '-',
          nominal: biaya.totalPenginapan,
          terlampir: false,
        },
        {
          id: `bkt-${Date.now()}-3`,
          namaDokumen: 'Lembar SPPD Visum Tujuan & Dokumentasi',
          kategori: 'Administrasi',
          nomorReferensi: '-',
          nominal: 0,
          terlampir: false,
        },
      ],
      catatanBendahara: '',
      statusVerifikasiLpj: 'Belum Diajukan',
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextList = [created, ...currentRecords];
  saveLocalRecords(nextList);

  if (uid) {
    const path = `users/${uid}/sppdRecords/${created.id}`;
    try {
      await setDoc(
        doc(db, 'users', uid, 'sppdRecords', created.id),
        sanitizeSppdForCreate(created, uid)
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return created;
}

export async function updateSppdRecord(
  id: string,
  patch: Partial<SppdRecord>,
  existingRecord: SppdRecord,
  currentRecords: SppdRecord[],
  uid?: string | null
): Promise<SppdRecord> {
  const nowIso = new Date().toISOString();
  const updated: SppdRecord = {
    ...existingRecord,
    ...patch,
    id: existingRecord.id,
    updatedAt: nowIso,
  };

  const nextList = currentRecords.map((item) =>
    item.id === existingRecord.id ? updated : item
  );
  saveLocalRecords(nextList);

  if (uid) {
    const safeId = sanitizeId(existingRecord.id);
    const path = `users/${uid}/sppdRecords/${safeId}`;
    const docRef = doc(db, 'users', uid, 'sppdRecords', safeId);
    try {
      const snap = await getDoc(docRef);
      if (!snap.exists()) {
        await setDoc(docRef, sanitizeSppdForCreate({ ...updated, id: safeId }, uid));
      } else {
        const fullSanitized = sanitizeSppdFieldsForCloud(updated);
        const cloudPatch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        const patchKeys = Object.keys(patch) as Array<keyof SppdRecord>;
        for (const key of patchKeys) {
          if (key === 'id' || key === 'createdAt' || key === 'updatedAt') continue;
          if (key in fullSanitized) {
            cloudPatch[key] = fullSanitized[key];
          }
        }
        await updateDoc(docRef, cloudPatch);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return updated;
}

export async function signSppdRecord(
  record: SppdRecord,
  signer: { nama?: string; nip?: string; jabatan?: string },
  currentRecords: SppdRecord[],
  uid?: string | null
): Promise<SppdRecord> {
  const signerName = signer.nama || record.pejabatPenandatangan.nama;
  const signerNip = signer.nip || record.pejabatPenandatangan.nip;
  const signerTitle = signer.jabatan || record.pejabatPenandatangan.jabatan;
  const signedAt = new Date().toISOString();
  const suffix = Math.random().toString(16).slice(2, 8).toUpperCase();
  const signatureId = `TTE-${new Date().getFullYear()}-${suffix}`;
  const hashSha256 = await computeCanonicalDigestHex(record, signerNip, signedAt);

  const nextPejabat = {
    ...record.pejabatPenandatangan,
    nama: signerName,
    nip: signerNip,
    jabatan: signerTitle,
  };

  const nextTte = {
    signed: true,
    signatureId,
    hashSha256,
    signedAt,
    signerName,
    signerNip,
    signerTitle,
    certificateAuthority: 'BSrE - BSSN Sertifikat Elektronik Instansi',
    algorithm: 'SHA-256 / RSA-PSS-2048',
    verificationUrl: `#verifikasi/${signatureId}`,
  };

  const updated: SppdRecord = {
    ...record,
    status: record.status === 'LPJ Selesai' ? 'LPJ Selesai' : 'Terverifikasi',
    pejabatPenandatangan: nextPejabat,
    tte: nextTte,
    updatedAt: signedAt,
  };

  const nextList = currentRecords.map((item) =>
    item.id === record.id ? updated : item
  );
  saveLocalRecords(nextList);

  if (uid) {
    const safeId = sanitizeId(record.id);
    const path = `users/${uid}/sppdRecords/${safeId}`;
    const docRef = doc(db, 'users', uid, 'sppdRecords', safeId);
    try {
      const snap = await getDoc(docRef);
      if (!snap.exists()) {
        await setDoc(docRef, sanitizeSppdForCreate({ ...updated, id: safeId }, uid));
      } else {
        await updateDoc(docRef, {
          status: updated.status,
          pejabatPenandatangan: stripUndefined(nextPejabat),
          tte: stripUndefined(nextTte),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return updated;
}

export async function deleteSppdRecord(
  id: string,
  currentRecords: SppdRecord[],
  uid?: string | null
): Promise<SppdRecord[]> {
  const nextList = currentRecords.filter((item) => item.id !== id);
  saveLocalRecords(nextList);

  if (uid) {
    const safeId = sanitizeId(id);
    const path = `users/${uid}/sppdRecords/${safeId}`;
    const docRef = doc(db, 'users', uid, 'sppdRecords', safeId);
    try {
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        await deleteDoc(docRef);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  return nextList;
}

export async function saveInstansiProfile(
  profile: InstansiProfile,
  uid?: string | null
): Promise<InstansiProfile> {
  saveLocalInstansi(profile);

  if (uid) {
    const path = `users/${uid}/settings/instansi`;
    const docRef = doc(db, 'users', uid, 'settings', 'instansi');
    const cloudFields = sanitizeInstansiFieldsForCloud(profile);
    try {
      const snap = await getDoc(docRef);
      if (!snap.exists()) {
        await setDoc(docRef, {
          ownerId: uid,
          ...cloudFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(docRef, {
          ...cloudFields,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return profile;
}

export async function verifySppdCode(
  code: string,
  records: SppdRecord[]
): Promise<{
  valid: boolean;
  integrityValid?: boolean;
  reason?: string;
  recomputedHash?: string;
  record?: SppdRecord;
}> {
  const trimmed = code.trim();
  const normalized = trimmed.toUpperCase();
  const found = records.find(
    (r) =>
      r.tte.signatureId.toUpperCase() === normalized ||
      r.tte.hashSha256.toLowerCase() === trimmed.toLowerCase() ||
      (trimmed.length >= 8 &&
        r.tte.hashSha256.toLowerCase().startsWith(trimmed.toLowerCase())) ||
      r.nomorSuratTugas.toUpperCase() === normalized
  );

  if (!found || !found.tte.signed) {
    return {
      valid: false,
      reason:
        'Kode TTE atau nomor surat tugas tidak terdaftar sebagai dokumen bertanda tangan elektronik aktif.',
    };
  }

  const recomputedHash = await computeCanonicalDigestHex(
    found,
    found.tte.signerNip,
    found.tte.signedAt
  );
  const integrityValid = recomputedHash === found.tte.hashSha256;

  return {
    valid: integrityValid,
    integrityValid,
    recomputedHash,
    record: found,
    ...(!integrityValid
      ? {
          reason:
            'Hash kriptografis dokumen tidak cocok dengan tanda tangan elektronik yang tersimpan.',
        }
      : {}),
  };
}

// === Shared Laporan Link Helpers ===

const SHARE_TOKEN_RE = /^[a-zA-Z0-9_\-]{24,128}$/;

export function isValidShareTokenFormat(token: string): boolean {
  return SHARE_TOKEN_RE.test(token.trim());
}

export function generateShareToken(): string {
  const bytes = new Uint8Array(21);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let randomPart = '';
  for (let i = 0; i < bytes.length; i += 1) {
    randomPart += alphabet[bytes[i] % alphabet.length];
  }
  return `esppd_${randomPart}`; // 27 chars, matches ^[a-zA-Z0-9_\-]+$
}

export function buildShareLaporanUrl(shareToken: string): string {
  if (typeof window === 'undefined') return `?laporan=${encodeURIComponent(shareToken)}`;
  const url = new URL(window.location.href);
  url.search = `?laporan=${encodeURIComponent(shareToken)}`;
  url.hash = '';
  return url.toString();
}

export function getTravelerSubmissionId(
  peran: 'Pelaksana Utama' | 'Pengikut',
  pengikutId?: string,
  idx = 0
): string {
  if (peran === 'Pelaksana Utama') return 'utama';
  const cleaned = sanitizeId(pengikutId || `p${idx}`, `p${idx}`);
  return `pengikut_${cleaned}`.slice(0, 128);
}

function buildSharedLaporanPayload(
  record: SppdRecord,
  instansi: InstansiProfile,
  shareToken: string,
  ownerId: string
): Omit<SharedLaporanDoc, 'createdAt' | 'updatedAt'> {
  const kopSafe =
    typeof instansi.kopSuratImage === 'string' && instansi.kopSuratImage.length <= 450000
      ? instansi.kopSuratImage
      : '';

  return {
    shareToken,
    ownerId,
    recordId: sanitizeId(record.id),
    active: true,
    nomorSuratTugas: nonEmptyStr(record.nomorSuratTugas, 120, '800/001/SPPD/2026'),
    nomorSppd: nonEmptyStr(record.nomorSppd, 120, '090/001/SPPD/2026'),
    tanggalSurat: nonEmptyStr(record.tanggalSurat, 32, new Date().toISOString().slice(0, 10)),
    dasarSurat: clampStr(record.dasarSurat, 1000, '-'),
    maksudPerjalanan: nonEmptyStr(record.maksudPerjalanan, 1000, 'Perjalanan Dinas'),
    kotaAsal: nonEmptyStr(record.kotaAsal, 120, 'Koba'),
    provinsiTujuan: nonEmptyStr(record.provinsiTujuan, 120, 'Kepulauan Bangka Belitung'),
    kotaTujuan: nonEmptyStr(record.kotaTujuan, 120, 'Pangkalpinang'),
    modaTransportasi: nonEmptyStr(record.modaTransportasi, 80, 'Kendaraan Dinas'),
    tanggalBerangkat: nonEmptyStr(
      record.tanggalBerangkat,
      32,
      new Date().toISOString().slice(0, 10)
    ),
    tanggalKembali: nonEmptyStr(
      record.tanggalKembali,
      32,
      new Date().toISOString().slice(0, 10)
    ),
    lamaHari: Math.max(1, Math.min(365, Math.round(Number(record.lamaHari) || 1))),
    pelaksana: {
      nama: nonEmptyStr(record.pelaksana.nama, 160, 'Pegawai Pelaksana'),
      nip: nonEmptyStr(record.pelaksana.nip, 64, '-'),
      pangkat: clampStr(record.pelaksana.pangkat, 120, ''),
      golongan: clampStr(record.pelaksana.golongan, 60, 'Golongan III'),
      jabatan: clampStr(record.pelaksana.jabatan, 160, ''),
      unitKerja: clampStr(record.pelaksana.unitKerja, 240, ''),
    },
    pengikut: (Array.isArray(record.pengikut) ? record.pengikut : [])
      .slice(0, 15)
      .map((p, idx) => ({
        id: sanitizeId(p.id, `peng-${idx}`),
        nama: clampStr(p.nama, 160, '-'),
        nip: clampStr(p.nip, 64, '-'),
        jabatan: clampStr(p.jabatan, 160, '-'),
      })),
    pejabatPenandatangan: stripUndefined({
      nama: nonEmptyStr(record.pejabatPenandatangan?.nama, 160, 'Pejabat Pemberi Tugas'),
      nip: clampStr(record.pejabatPenandatangan?.nip, 64, '-'),
      jabatan: clampStr(record.pejabatPenandatangan?.jabatan, 160, ''),
      pangkat: clampStr(record.pejabatPenandatangan?.pangkat, 120, ''),
    }),
    instansiRingkas: {
      namaInstansiInduk: nonEmptyStr(instansi.namaInstansiInduk, 240, 'INSTANSI'),
      namaUnitKerja: nonEmptyStr(instansi.namaUnitKerja, 240, 'UNIT KERJA'),
      alamat: clampStr(instansi.alamat, 400, ''),
      telepon: clampStr(instansi.telepon, 60, ''),
      email: clampStr(instansi.email, 120, ''),
      website: clampStr(instansi.website, 200, ''),
      kotaKedudukan: nonEmptyStr(instansi.kotaKedudukan, 120, 'Koba'),
      kopSuratImage: kopSafe,
    },
  };
}

export async function ensureShareLinkForRecord(
  record: SppdRecord,
  instansi: InstansiProfile,
  currentRecords: SppdRecord[],
  uid?: string | null
): Promise<{
  shareToken: string;
  shareUrl: string;
  updatedRecord: SppdRecord;
  cloudBacked: boolean;
}> {
  const existingToken = record.lpj.shareToken?.trim() || '';
  const shareToken = isValidShareTokenFormat(existingToken)
    ? existingToken
    : generateShareToken();
  const ownerId = uid || 'local-server';
  const payload = buildSharedLaporanPayload(record, instansi, shareToken, ownerId);

  let updatedRecord = record;
  if (record.lpj.shareToken !== shareToken) {
    updatedRecord = await updateSppdRecord(
      record.id,
      { lpj: { ...record.lpj, shareToken } },
      record,
      currentRecords,
      uid
    );
  }

  if (uid) {
    const path = `sharedLaporan/${shareToken}`;
    const ref = doc(db, 'sharedLaporan', shareToken);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const {
          shareToken: _st,
          ownerId: _ow,
          recordId: _rid,
          ...updatable
        } = payload;
        void _st;
        void _ow;
        void _rid;
        await updateDoc(ref, {
          ...updatable,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  // Mirror to Express server store so local/non-cloud mode also serves cross-browser links
  try {
    const nowIso = new Date().toISOString();
    await fetch('/api/shared-laporan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        createdAt: nowIso,
        updatedAt: nowIso,
      }),
    });
  } catch {
    // Ignore if server route is unavailable
  }

  return {
    shareToken,
    shareUrl: buildShareLaporanUrl(shareToken),
    updatedRecord,
    cloudBacked: Boolean(uid),
  };
}

export async function revokeShareLinkForRecord(
  record: SppdRecord,
  currentRecords: SppdRecord[],
  uid?: string | null
): Promise<SppdRecord> {
  const token = record.lpj.shareToken?.trim() || '';
  if (uid && isValidShareTokenFormat(token)) {
    const path = `sharedLaporan/${token}`;
    const ref = doc(db, 'sharedLaporan', token);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          active: false,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  if (isValidShareTokenFormat(token)) {
    try {
      await fetch(`/api/shared-laporan/${encodeURIComponent(token)}/revoke`, {
        method: 'POST',
      });
    } catch {
      // Ignore
    }
  }

  const nextLpj = { ...record.lpj };
  delete nextLpj.shareToken;
  return updateSppdRecord(
    record.id,
    { lpj: nextLpj },
    record,
    currentRecords,
    uid
  );
}

function docDataToSharedLaporan(raw: Record<string, unknown>): SharedLaporanDoc {
  return {
    ...(raw as unknown as SharedLaporanDoc),
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

function docDataToSharedSubmission(raw: Record<string, unknown>): SharedLaporanSubmission {
  return {
    ...(raw as unknown as SharedLaporanSubmission),
    uraianHarian: Array.isArray(raw.uraianHarian)
      ? (raw.uraianHarian as LaporanKegiatanHari[])
      : [],
    dokumentasiFoto: Array.isArray(raw.dokumentasiFoto)
      ? (raw.dokumentasiFoto as LaporanFotoItem[])
      : [],
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

export async function loadSharedLaporanBundle(shareToken: string): Promise<{
  link: SharedLaporanDoc;
  submissions: SharedLaporanSubmission[];
  source: 'cloud' | 'server';
}> {
  const token = shareToken.trim();
  if (!isValidShareTokenFormat(token)) {
    throw new Error('Format token tautan laporan tidak valid.');
  }

  // 1. Try Firestore first (cross-device cloud link)
  try {
    const linkRef = doc(db, 'sharedLaporan', token);
    const linkSnap = await getDoc(linkRef);
    if (linkSnap.exists()) {
      const link = docDataToSharedLaporan(linkSnap.data() as Record<string, unknown>);
      if (!link.active) {
        throw new Error('Tautan laporan ini sudah dinonaktifkan oleh operator.');
      }

      const candidateIds = [
        'utama',
        ...(Array.isArray(link.pengikut) ? link.pengikut : []).map((p, idx) =>
          getTravelerSubmissionId('Pengikut', p.id, idx)
        ),
      ];

      const submissions: SharedLaporanSubmission[] = [];
      for (const subId of candidateIds) {
        try {
          const subSnap = await getDoc(
            doc(db, 'sharedLaporan', token, 'submissions', subId)
          );
          if (subSnap.exists()) {
            submissions.push(
              docDataToSharedSubmission(subSnap.data() as Record<string, unknown>)
            );
          }
        } catch {
          // Skip missing or inaccessible doc
        }
      }

      return { link, submissions, source: 'cloud' };
    }
  } catch (err) {
    // If permission denied (revoked or unavailable), try server fallback unless explicit inactive message
    if (err instanceof Error && err.message.includes('dinonaktifkan')) {
      throw err;
    }
  }

  // 2. Fallback to Express API (/api/shared-laporan/:token)
  const res = await fetch(`/api/shared-laporan/${encodeURIComponent(token)}`);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      errBody.error ||
        'Tautan laporan tidak ditemukan, sudah kedaluwarsa, atau belum disinkronkan ke cloud.'
    );
  }
  const data = (await res.json()) as {
    link: SharedLaporanDoc;
    submissions?: SharedLaporanSubmission[];
  };
  return {
    link: data.link,
    submissions: Array.isArray(data.submissions) ? data.submissions : [],
    source: 'server',
  };
}

export interface SubmitSharedLaporanInput {
  submissionId: string;
  peran: 'Pelaksana Utama' | 'Pengikut';
  pelaporNama: string;
  pelaporNip: string;
  pelaporJabatan: string;
  pelaporPangkat?: string;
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

export async function submitSharedLaporan(
  link: SharedLaporanDoc,
  input: SubmitSharedLaporanInput,
  source?: 'cloud' | 'server'
): Promise<SharedLaporanSubmission> {
  const submissionId = sanitizeId(input.submissionId, 'utama');
  const sanitizedBase = {
    submissionId,
    shareToken: link.shareToken,
    ownerId: link.ownerId,
    recordId: link.recordId,
    peran: input.peran,
    pelaporNama: nonEmptyStr(input.pelaporNama, 160, 'Pegawai Pelapor'),
    pelaporNip: clampStr(input.pelaporNip, 64, '-'),
    pelaporJabatan: clampStr(input.pelaporJabatan, 160, '-'),
    pelaporPangkat: clampStr(input.pelaporPangkat, 120, ''),
    tanggalLaporan: clampStr(
      input.tanggalLaporan,
      32,
      new Date().toISOString().slice(0, 10)
    ),
    instansiTujuan: clampStr(input.instansiTujuan, 300, ''),
    pejabatDitemui: clampStr(input.pejabatDitemui, 300, ''),
    pendahuluan: clampStr(input.pendahuluan, 4000, ''),
    ringkasanKegiatan: clampStr(input.ringkasanKegiatan, 6000, ''),
    uraianHarian: (Array.isArray(input.uraianHarian) ? input.uraianHarian : [])
      .slice(0, 30)
      .map((item, idx) => ({
        id: sanitizeId(item.id, `hr-${idx}`),
        tanggal: clampStr(item.tanggal, 32, ''),
        waktu: clampStr(item.waktu, 60, ''),
        lokasi: clampStr(item.lokasi, 200, ''),
        uraian: clampStr(item.uraian, 1000, ''),
      })),
    hasilDicapai: clampStr(input.hasilDicapai, 6000, ''),
    kendalaHambatan: clampStr(input.kendalaHambatan, 4000, ''),
    saranTindakLanjut: clampStr(input.saranTindakLanjut, 4000, ''),
    penutup: clampStr(input.penutup, 3000, ''),
    dokumentasiFoto: (Array.isArray(input.dokumentasiFoto)
      ? input.dokumentasiFoto
      : []
    )
      .slice(0, 3)
      .map((f, idx) => ({
        id: sanitizeId(f.id, `foto-${idx}`),
        caption: clampStr(f.caption, 200, ''),
        dataUrl: clampStr(f.dataUrl, 220000, ''),
      })),
  };

  let shouldWriteCloud = link.ownerId !== 'local-server' && source !== 'server';
  if (shouldWriteCloud) {
    try {
      const linkSnap = await getDoc(doc(db, 'sharedLaporan', link.shareToken));
      if (!linkSnap.exists()) {
        shouldWriteCloud = false;
      }
    } catch {
      // Keep shouldWriteCloud = true so real permission/offline errors surface unless server-only
      if (source === 'server') shouldWriteCloud = false;
    }
  }

  if (shouldWriteCloud) {
    const subPath = `sharedLaporan/${link.shareToken}/submissions/${submissionId}`;
    const subRef = doc(db, 'sharedLaporan', link.shareToken, 'submissions', submissionId);
    try {
      let exists = false;
      try {
        const snap = await getDoc(subRef);
        exists = snap.exists();
      } catch {
        exists = false;
      }
      if (!exists) {
        await setDoc(subRef, {
          ...sanitizedBase,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const {
          submissionId: _s,
          shareToken: _st,
          ownerId: _ow,
          recordId: _rid,
          ...updatable
        } = sanitizedBase;
        void _s;
        void _st;
        void _ow;
        void _rid;
        await updateDoc(subRef, {
          ...updatable,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, subPath);
    }

    const nowIso = new Date().toISOString();
    // Best-effort mirror to server store
    try {
      await fetch(
        `/api/shared-laporan/${encodeURIComponent(link.shareToken)}/submissions/${encodeURIComponent(submissionId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...sanitizedBase, createdAt: nowIso, updatedAt: nowIso }),
        }
      );
    } catch {
      // Ignore server mirror failure when cloud save succeeded
    }

    return {
      ...sanitizedBase,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  const res = await fetch(
    `/api/shared-laporan/${encodeURIComponent(link.shareToken)}/submissions/${encodeURIComponent(submissionId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitizedBase),
    }
  );
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Gagal menyimpan laporan pegawai.');
  }
  return (await res.json()) as SharedLaporanSubmission;
}

export async function fetchIncomingSharedSubmissions(
  record: SppdRecord,
  uid?: string | null
): Promise<SharedLaporanSubmission[]> {
  const token = record.lpj.shareToken?.trim() || '';
  if (!isValidShareTokenFormat(token)) return record.lpj.laporanPegawai || [];

  const mergedMap = new Map<string, SharedLaporanSubmission>();
  for (const existing of record.lpj.laporanPegawai || []) {
    mergedMap.set(existing.submissionId, existing);
  }

  if (uid) {
    const colPath = `sharedLaporan/${token}/submissions`;
    try {
      const q = query(
        collection(db, 'sharedLaporan', token, 'submissions'),
        where('ownerId', '==', uid)
      );
      const snap = await getDocs(q);
      snap.docs.forEach((d) => {
        const parsed = docDataToSharedSubmission(d.data() as Record<string, unknown>);
        mergedMap.set(parsed.submissionId, parsed);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  }

  try {
    const res = await fetch(`/api/shared-laporan/${encodeURIComponent(token)}`);
    if (res.ok) {
      const data = (await res.json()) as { submissions?: SharedLaporanSubmission[] };
      for (const s of data.submissions || []) {
        const prev = mergedMap.get(s.submissionId);
        if (!prev || s.updatedAt > prev.updatedAt) {
          mergedMap.set(s.submissionId, s);
        }
      }
    }
  } catch {
    // Ignore
  }

  return Array.from(mergedMap.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

