import { useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import type { InstansiProfile } from '../types/sppd.ts';
import {
  extractFriendlyStorageError,
  saveInstansiProfile,
} from '../utils/sppdStorage.ts';

interface InstansiSettingsModalProps {
  instansi: InstansiProfile;
  uid?: string | null;
  onClose: () => void;
  onSave: (updated: InstansiProfile) => void;
}

async function compressImageIfNeeded(dataUrl: string): Promise<string> {
  if (dataUrl.length <= 580000) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1400;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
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
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.85);
      resolve(jpegUrl.length < dataUrl.length ? jpegUrl : dataUrl);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function InstansiSettingsModal({
  instansi,
  uid,
  onClose,
  onSave,
}: InstansiSettingsModalProps) {
  const [form, setForm] = useState<InstansiProfile>(instansi);
  const [saving, setSaving] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Format file harus berupa gambar (PNG, JPG, atau WEBP).');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setUploadError('Ukuran gambar kop surat maksimal 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const compressed = await compressImageIfNeeded(result);
      setForm((prev) => ({ ...prev, kopSuratImage: compressed }));
    };
    reader.onerror = () => {
      setUploadError('Gagal membaca file gambar kop surat.');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setSaving(true);
    try {
      const updated = await saveInstansiProfile(form, uid);
      onSave(updated);
      onClose();
    } catch (err) {
      setUploadError(extractFriendlyStorageError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="instansi-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="instansi-modal-title" className="text-base font-semibold text-slate-900">
            Profil Instansi &amp; Kop Surat Resmi
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span className="sr-only">Tutup</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs">
          {/* Upload Gambar Kop Surat */}
          <div className="p-4 border border-slate-200 rounded-lg bg-slate-50/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label
                  htmlFor="kop-surat-upload"
                  className="block font-semibold text-slate-900"
                >
                  Gambar Kop Surat Resmi (Opsional)
                </label>
                <p className="text-slate-500 mt-0.5">
                  Unggah gambar banner kop surat (PNG/JPG) agar tampil otomatis di Surat Tugas, SPPD, dan PDF.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  id="kop-surat-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {form.kopSuratImage ? 'Ganti Gambar' : 'Upload Kop Surat'}
                  </span>
                </button>
                {form.kopSuratImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, kopSuratImage: '' }));
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>

            {uploadError && (
              <p className="text-red-600 font-medium">{uploadError}</p>
            )}

            {form.kopSuratImage ? (
              <div className="bg-white border border-slate-200 rounded p-3">
                <img
                  src={form.kopSuratImage}
                  alt="Pratinjau Gambar Kop Surat"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-32 object-contain mx-auto"
                />
              </div>
            ) : (
              <div className="border border-dashed border-slate-300 rounded py-4 px-3 text-center text-slate-500 bg-white">
                Belum ada gambar kop surat diunggah — dokumen menggunakan kop surat teks &amp; lambang bawaan di bawah.
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Nama Kementerian / Lembaga / Sekolah / Perusahaan
              </label>
              <input
                type="text"
                value={form.namaInstansiInduk}
                onChange={(e) =>
                  setForm({ ...form, namaInstansiInduk: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Nama Unit Kerja / Direktorat / Satuan Pendidikan
              </label>
              <input
                type="text"
                value={form.namaUnitKerja}
                onChange={(e) =>
                  setForm({ ...form, namaUnitKerja: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Alamat Lengkap
              </label>
              <input
                type="text"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Kota Kedudukan
              </label>
              <input
                type="text"
                value={form.kotaKedudukan}
                onChange={(e) =>
                  setForm({ ...form, kotaKedudukan: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Kode Satker / DIPA
              </label>
              <input
                type="text"
                value={form.kodeSatker}
                onChange={(e) =>
                  setForm({ ...form, kodeSatker: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Pejabat Pemberi Tugas Default
              </label>
              <input
                type="text"
                value={form.pejabatDefault.nama}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pejabatDefault: {
                      ...form.pejabatDefault,
                      nama: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                NIP Pejabat Pemberi Tugas
              </label>
              <input
                type="text"
                value={form.pejabatDefault.nip}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pejabatDefault: {
                      ...form.pejabatDefault,
                      nip: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Jabatan Pejabat Pemberi Tugas
              </label>
              <input
                type="text"
                value={form.pejabatDefault.jabatan}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pejabatDefault: {
                      ...form.pejabatDefault,
                      jabatan: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Pangkat / Golongan Pejabat
              </label>
              <input
                type="text"
                value={form.pejabatDefault.pangkat || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pejabatDefault: {
                      ...form.pejabatDefault,
                      pangkat: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Pejabat Pembuat Komitmen (PPK)
              </label>
              <input
                type="text"
                value={form.ppkDefault.nama}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ppkDefault: { ...form.ppkDefault, nama: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                NIP PPK
              </label>
              <input
                type="text"
                value={form.ppkDefault.nip}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ppkDefault: { ...form.ppkDefault, nip: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Jabatan PPK
              </label>
              <input
                type="text"
                value={form.ppkDefault.jabatan}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ppkDefault: { ...form.ppkDefault, jabatan: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Pangkat / Golongan PPK
              </label>
              <input
                type="text"
                value={form.ppkDefault.pangkat || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ppkDefault: { ...form.ppkDefault, pangkat: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil Instansi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
