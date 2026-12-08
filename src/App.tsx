import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookOpen,
  BookOpenCheck,
  Building2,
  Calculator,
  ClipboardCheck,
  Cloud,
  FilePlus2,
  FileText,
  HardDrive,
  LayoutList,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutFirebase } from './firebase.ts';
import {
  bootstrapInitialStore,
  deleteSppdRecord,
  extractFriendlyStorageError,
  isValidShareTokenFormat,
  loadLocalInstansi,
  loadLocalRecords,
  subscribeCloudInstansi,
  subscribeCloudSppdRecords,
  syncLocalToCloud,
} from './utils/sppdStorage.ts';
import type { InstansiProfile, SppdRecord } from './types/sppd.ts';
import type { SshItem } from './data/sshBabel.ts';
import { DashboardLedger } from './components/DashboardLedger.tsx';
import { PengajuanForm } from './components/PengajuanForm.tsx';
import { RincianBiayaView } from './components/RincianBiayaView.tsx';
import { LaporanPerjalananView } from './components/LaporanPerjalananView.tsx';
import { LpjView } from './components/LpjView.tsx';
import { SuratTugasPreview } from './components/SuratTugasPreview.tsx';
import { VerifikasiTteView } from './components/VerifikasiTteView.tsx';
import { InstansiSettingsModal } from './components/InstansiSettingsModal.tsx';
import { SshReferenceView } from './components/SshReferenceView.tsx';
import { SharedLaporanPortal } from './components/SharedLaporanPortal.tsx';

type ActiveSection =
  | 'daftar'
  | 'pengajuan'
  | 'biaya'
  | 'ssh'
  | 'laporan'
  | 'lpj'
  | 'surat-tugas'
  | 'verifikasi';

const DEFAULT_INSTANSI: InstansiProfile = {
  namaInstansiInduk: 'PEMERINTAH PROVINSI KEPULAUAN BANGKA BELITUNG · DINAS PENDIDIKAN',
  namaUnitKerja: 'SMK NEGERI 1 KOBA',
  alamat: 'Jl. Raya Bypass Koba, Kec. Koba, Kab. Bangka Tengah, Kep. Bangka Belitung 33681',
  telepon: '(0718) 7362014',
  email: 'info@smkn1koba.sch.id',
  website: 'https://smkn1koba.sch.id',
  kotaKedudukan: 'Koba',
  kodeSatker: '417205',
  kopSuratImage: '',
  pejabatDefault: {
    nama: 'SYAHRYANTO, S.T., M.Pd.',
    nip: '19770826 200604 1 005',
    jabatan: 'Kepala SMKN 1 Koba',
    pangkat: 'Pembina Tk. I / IVb',
  },
  ppkDefault: {
    nama: 'SYAHRYANTO, S.T., M.Pd.',
    nip: '19770826 200604 1 005',
    jabatan: 'Kepala SMKN 1 Koba',
    pangkat: 'Pembina Tk. I / IVb',
  },
};

const SECTION_LABELS: Record<ActiveSection, string> = {
  daftar: 'Daftar Perjalanan Dinas',
  pengajuan: 'Pengajuan Baru',
  biaya: 'Rincian Biaya Otomatis',
  ssh: 'Standar Harga Satuan (SSH)',
  laporan: 'Laporan Perjalanan Dinas',
  lpj: 'Laporan Pertanggungjawaban (LPJ)',
  'surat-tugas': 'Surat Tugas & TTE',
  verifikasi: 'Verifikasi TTE',
};

export default function App() {
  const [section, setSection] = useState<ActiveSection>('daftar');
  const [records, setRecords] = useState<SppdRecord[]>([]);
  const [instansi, setInstansi] = useState<InstansiProfile>(DEFAULT_INSTANSI);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<SppdRecord | null>(null);
  const [pendingSshItem, setPendingSshItem] = useState<SshItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sharedLaporanToken, setSharedLaporanToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const param = new URLSearchParams(window.location.search).get('laporan')?.trim() || '';
    return isValidShareTokenFormat(param) ? param : null;
  });

  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);

  const activeUid = user?.emailVerified ? user.uid : null;

  const openSharePortal = (token: string) => {
    const clean = token.trim();
    if (!isValidShareTokenFormat(clean)) return;
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('laporan', clean);
      window.history.pushState({}, '', url.toString());
    }
    setSharedLaporanToken(clean);
  };

  const exitSharePortal = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('laporan');
      window.history.pushState({}, '', url.toString());
    }
    setSharedLaporanToken(null);
  };

  useEffect(() => {
    let active = true;
    async function initLocal() {
      try {
        const data = await bootstrapInitialStore(DEFAULT_INSTANSI);
        if (active) {
          setInstansi(data.instansi);
          setRecords(data.records);
          if (data.records.length > 0) {
            setSelectedId((prev) => prev || data.records[0].id);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    initLocal();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!activeUid) return;
    let active = true;
    let unsubRecords: (() => void) | undefined;
    let unsubInstansi: (() => void) | undefined;

    async function connectCloud() {
      setSyncing(true);
      setStorageError(null);
      try {
        const localRecs = loadLocalRecords() || [];
        const localInst = loadLocalInstansi() || DEFAULT_INSTANSI;
        await syncLocalToCloud(activeUid!, localRecs, localInst);
      } catch (err) {
        if (active) {
          setStorageError(extractFriendlyStorageError(err));
        }
      } finally {
        if (active) setSyncing(false);
      }

      if (!active) return;

      unsubRecords = subscribeCloudSppdRecords(activeUid!, (cloudRecords) => {
        if (!active) return;
        setRecords(cloudRecords);
        setSelectedId((prev) => {
          if (prev && cloudRecords.some((r) => r.id === prev)) return prev;
          return cloudRecords[0]?.id || null;
        });
      });

      unsubInstansi = subscribeCloudInstansi(activeUid!, (cloudInstansi) => {
        if (!active) return;
        setInstansi(cloudInstansi);
      });
    }

    connectCloud();

    return () => {
      active = false;
      unsubRecords?.();
      unsubInstansi?.();
    };
  }, [activeUid]);

  const handleSignInCloud = async () => {
    setAuthBusy(true);
    setStorageError(null);
    setStorageNotice(null);
    try {
      await signInWithGoogle();
      setStorageNotice(
        'Terhubung ke penyimpanan awan (Cloud Firestore). Data lokal disinkronkan.'
      );
    } catch (err) {
      setStorageError(extractFriendlyStorageError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutCloud = async () => {
    setAuthBusy(true);
    setStorageError(null);
    setStorageNotice(null);
    try {
      await signOutFirebase();
      setStorageNotice('Beralih ke penyimpanan lokal browser.');
    } catch (err) {
      setStorageError(extractFriendlyStorageError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleManualSync = async () => {
    if (!activeUid) return;
    setSyncing(true);
    setStorageError(null);
    setStorageNotice(null);
    try {
      const { uploadedCount } = await syncLocalToCloud(
        activeUid,
        records,
        instansi
      );
      setStorageNotice(
        uploadedCount > 0
          ? `${uploadedCount} dokumen lokal berhasil diunggah ke cloud.`
          : 'Semua data lokal sudah tersinkron dengan cloud.'
      );
    } catch (err) {
      setStorageError(extractFriendlyStorageError(err));
    } finally {
      setSyncing(false);
    }
  };

  const handleUpdateRecord = (updated: SppdRecord) => {
    setRecords((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setSelectedId(updated.id);
  };

  const handleDeleteRecord = async (id: string) => {
    setStorageError(null);
    try {
      const next = await deleteSppdRecord(id, records, activeUid);
      setRecords(next);
      if (selectedId === id) {
        setSelectedId(next[0]?.id || null);
      }
    } catch (err) {
      setStorageError(extractFriendlyStorageError(err));
    }
  };

  const handleNavigate = (next: ActiveSection) => {
    if (next === 'pengajuan') {
      setEditingRecord(null);
    }
    setStorageError(null);
    setSection(next);
    setMobileNavOpen(false);
  };

  const navItems: Array<{
    id: ActiveSection;
    label: string;
    icon: typeof LayoutList;
  }> = [
    { id: 'daftar', label: 'Daftar Perjalanan', icon: LayoutList },
    { id: 'pengajuan', label: 'Buat Pengajuan', icon: FilePlus2 },
    { id: 'surat-tugas', label: 'Surat Tugas & TTE', icon: FileText },
    { id: 'biaya', label: 'Rincian Biaya', icon: Calculator },
    { id: 'ssh', label: 'Standar Harga (SSH)', icon: BookOpen },
    { id: 'laporan', label: 'Laporan Perjalanan', icon: BookOpenCheck },
    { id: 'lpj', label: 'Laporan LPJ', icon: ClipboardCheck },
    { id: 'verifikasi', label: 'Verifikasi TTE', icon: ShieldCheck },
  ];

  if (sharedLaporanToken) {
    return (
      <SharedLaporanPortal
        shareToken={sharedLaporanToken}
        onExitPortal={exitSharePortal}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar (260px desktop) */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-150 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="overflow-y-auto">
          <div className="h-16 px-6 border-b border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleNavigate('daftar')}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              e-SPPD
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Menu Utama" className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          {/* Penyimpanan Lokal & Awan */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
            <div className="flex items-start gap-2 text-xs">
              {activeUid ? (
                <Cloud
                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <HardDrive
                  className="w-4 h-4 text-slate-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="font-semibold text-slate-800">
                  {activeUid ? 'Cloud Firestore & Lokal' : 'Penyimpanan Lokal'}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {activeUid
                    ? user?.email || 'Akun Google Terhubung'
                    : 'Tersimpan di browser perangkat ini'}
                </p>
              </div>
            </div>

            {activeUid ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleManualSync}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{syncing ? 'Sinkron...' : 'Sinkronkan'}</span>
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleSignOutCloud}
                  title="Keluar dari Cloud Sync"
                  className="inline-flex items-center justify-center p-1.5 text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="sr-only">Keluar Cloud</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignInCloud}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {authBusy ? 'Menghubungkan...' : 'Cadangkan ke Google Cloud'}
                </span>
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500 leading-snug">
            <p className="font-semibold text-slate-800 truncate">
              {instansi.namaUnitKerja}
            </p>
            <p className="mt-0.5 font-mono">Satker {instansi.kodeSatker}</p>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Profil Kop Instansi</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on Left, Single Primary Action on Right */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-md border border-slate-200 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Administrasi Perjalanan Dinas
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">
                {section === 'pengajuan' && editingRecord
                  ? 'Edit Perjalanan Dinas'
                  : SECTION_LABELS[section]}
              </h1>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('pengajuan')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pengajuan Baru</span>
            </button>
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto space-y-4">
          {storageNotice && (
            <div className="no-print px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800 flex items-center justify-between gap-3">
              <span>{storageNotice}</span>
              <button
                type="button"
                onClick={() => setStorageNotice(null)}
                className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                aria-label="Tutup pesan"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {storageError && (
            <div className="no-print px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700 flex items-center justify-between gap-3">
              <span>{storageError}</span>
              <button
                type="button"
                onClick={() => setStorageError(null)}
                className="text-red-600 hover:text-red-900 cursor-pointer"
                aria-label="Tutup pesan kesalahan"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {section === 'daftar' && (
            <DashboardLedger
              records={records}
              instansi={instansi}
              uid={activeUid}
              loading={loading}
              onCreateNew={() => handleNavigate('pengajuan')}
              onEditRecord={(record) => {
                setEditingRecord(record);
                setSelectedId(record.id);
                setSection('pengajuan');
              }}
              onOpenSuratTugas={(record) => {
                setSelectedId(record.id);
                setSection('surat-tugas');
              }}
              onOpenBiaya={(record) => {
                setSelectedId(record.id);
                setSection('biaya');
              }}
              onOpenLaporan={(record) => {
                setSelectedId(record.id);
                setSection('laporan');
              }}
              onOpenLpj={(record) => {
                setSelectedId(record.id);
                setSection('lpj');
              }}
              onUpdateRecord={handleUpdateRecord}
              onDelete={handleDeleteRecord}
            />
          )}

          {section === 'pengajuan' && (
            <PengajuanForm
              instansi={instansi}
              records={records}
              uid={activeUid}
              nextSequence={records.length + 14}
              editingRecord={editingRecord}
              onCancel={() => {
                setEditingRecord(null);
                handleNavigate('daftar');
              }}
              onCreated={(created, openSuratTugasAfter) => {
                setRecords((prev) => [created, ...prev]);
                setSelectedId(created.id);
                setEditingRecord(null);
                setSection(openSuratTugasAfter ? 'surat-tugas' : 'daftar');
              }}
              onUpdated={(updated, openSuratTugasAfter) => {
                handleUpdateRecord(updated);
                setEditingRecord(null);
                setSection(openSuratTugasAfter ? 'surat-tugas' : 'daftar');
              }}
            />
          )}

          {section === 'biaya' && (
            <RincianBiayaView
              records={records}
              selectedRecordId={selectedId}
              instansi={instansi}
              uid={activeUid}
              pendingSshItem={pendingSshItem}
              onClearPendingSshItem={() => setPendingSshItem(null)}
              onSelectRecord={(id) => setSelectedId(id)}
              onUpdateRecord={handleUpdateRecord}
            />
          )}

          {section === 'ssh' && (
            <SshReferenceView
              onApplyToCalculator={(item) => {
                setPendingSshItem(item);
                setSection('biaya');
              }}
            />
          )}

          {section === 'laporan' && (
            <LaporanPerjalananView
              records={records}
              selectedRecordId={selectedId}
              instansi={instansi}
              uid={activeUid}
              onSelectRecord={(id) => setSelectedId(id)}
              onUpdateRecord={handleUpdateRecord}
              onOpenSharePortal={openSharePortal}
            />
          )}

          {section === 'lpj' && (
            <LpjView
              records={records}
              selectedRecordId={selectedId}
              instansi={instansi}
              uid={activeUid}
              onSelectRecord={(id) => setSelectedId(id)}
              onUpdateRecord={handleUpdateRecord}
            />
          )}

          {section === 'surat-tugas' && (
            <SuratTugasPreview
              records={records}
              selectedRecordId={selectedId}
              instansi={instansi}
              uid={activeUid}
              onSelectRecord={(id) => setSelectedId(id)}
              onUpdateRecord={handleUpdateRecord}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {section === 'verifikasi' && (
            <VerifikasiTteView records={records} instansi={instansi} />
          )}
        </main>
      </div>

      {settingsOpen && (
        <InstansiSettingsModal
          instansi={instansi}
          uid={activeUid}
          onClose={() => setSettingsOpen(false)}
          onSave={(updated) => setInstansi(updated)}
        />
      )}
    </div>
  );
}

