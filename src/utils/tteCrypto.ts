import type { SppdRecord } from '../types/sppd.ts';

export async function computeCanonicalDigestHex(
  record: SppdRecord,
  signerNip: string,
  signedAt: string
): Promise<string> {
  const payload = JSON.stringify({
    id: record.id,
    nomorSuratTugas: record.nomorSuratTugas,
    nomorSppd: record.nomorSppd,
    tanggalSurat: record.tanggalSurat,
    pelaksanaNip: record.pelaksana.nip,
    pelaksanaNama: record.pelaksana.nama,
    kotaTujuan: record.kotaTujuan,
    provinsiTujuan: record.provinsiTujuan,
    tanggalBerangkat: record.tanggalBerangkat,
    tanggalKembali: record.tanggalKembali,
    maksudPerjalanan: record.maksudPerjalanan,
    signerNip,
    signedAt,
  });

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Deterministic fallback hash only if WebCrypto subtle is unavailable
  let h1 = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    h1 ^= payload.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return Math.abs(h1).toString(16).padStart(64, '0');
}
