import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { InstansiProfile, SppdRecord } from '../types/sppd.ts';
import { formatRupiah, formatTanggalIndo, terbilang } from '../data/sbmRates.ts';

async function makeQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 240,
    margin: 1,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

function drawKopSurat(doc: jsPDF, instansi: InstansiProfile): number {
  if (instansi.kopSuratImage) {
    try {
      const props = doc.getImageProperties(instansi.kopSuratImage);
      const maxW = 178;
      const maxH = 34;
      const aspect = props.width / Math.max(1, props.height);
      let drawW = maxW;
      let drawH = drawW / aspect;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = drawH * aspect;
      }
      const x = 16 + (maxW - drawW) / 2;
      const y = 10;
      const imgType = instansi.kopSuratImage.includes('image/png')
        ? 'PNG'
        : instansi.kopSuratImage.includes('image/webp')
          ? 'WEBP'
          : 'JPEG';
      doc.addImage(instansi.kopSuratImage, imgType, x, y, drawW, drawH);

      const lineY = y + drawH + 2.5;
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.7);
      doc.line(16, lineY, 194, lineY);
      return lineY + 7;
    } catch {
      // Fallback to text Kop Surat if image fails to parse
    }
  }

  // Institutional emblem seal (geometric vector crest)
  doc.setDrawColor(15, 41, 66);
  doc.setFillColor(15, 41, 66);
  doc.circle(26, 23, 8.5, 'S');
  doc.circle(26, 23, 6.2, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 41, 66);
  doc.text('RI', 26, 24.3, { align: 'center' });

  // Header text
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(instansi.namaInstansiInduk.toUpperCase(), 112, 16, { align: 'center' });

  doc.setFontSize(12);
  doc.text(instansi.namaUnitKerja.toUpperCase(), 112, 22, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(instansi.alamat, 112, 27.5, { align: 'center' });
  doc.text(
    `Telp: ${instansi.telepon}  |  Surel: ${instansi.email}  |  Laman: ${instansi.website}`,
    112,
    32,
    { align: 'center' }
  );

  // Double institutional divider line
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.line(16, 36.5, 194, 36.5);
  doc.setLineWidth(0.25);
  doc.line(16, 37.7, 194, 37.7);

  return 45;
}

export async function downloadSuratTugasPdf(
  record: SppdRecord,
  instansi: InstansiProfile
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = drawKopSurat(doc, instansi);

  // Title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('SURAT TUGAS', 105, y, { align: 'center' });
  doc.setLineWidth(0.4);
  doc.line(86, y + 1.2, 124, y + 1.2);

  y += 6.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Nomor: ${record.nomorSuratTugas}`, 105, y, { align: 'center' });
  y += 10;

  // Dasar
  doc.setFont('helvetica', 'bold');
  doc.text('Dasar', 18, y);
  doc.text(':', 44, y);
  doc.setFont('helvetica', 'normal');
  const dasarLines = doc.splitTextToSize(record.dasarSurat, 144);
  doc.text(dasarLines, 48, y);
  y += dasarLines.length * 5 + 5;

  // Menugaskan
  doc.setFont('helvetica', 'bold');
  doc.text('MEMERINTAHKAN :', 105, y, { align: 'center' });
  y += 7;

  doc.text('Kepada', 18, y);
  doc.text(':', 44, y);

  const pelaksanaRows: Array<[string, string]> = [
    ['Nama', record.pelaksana.nama],
    ['NIP', record.pelaksana.nip],
    ['Pangkat / Gol.', `${record.pelaksana.pangkat} (${record.pelaksana.golongan})`],
    ['Jabatan', record.pelaksana.jabatan],
    ['Unit Kerja', record.pelaksana.unitKerja],
  ];

  pelaksanaRows.forEach(([label, value], idx) => {
    const rowY = y + idx * 5.2;
    doc.setFont('helvetica', 'normal');
    doc.text(label, 48, rowY);
    doc.text(':', 78, rowY);
    doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
    const valLines = doc.splitTextToSize(value, 112);
    doc.text(valLines, 82, rowY);
  });
  y += pelaksanaRows.length * 5.2 + 3;

  if (record.pengikut.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Pengikut', 48, y);
    doc.text(':', 78, y);
    doc.setFont('helvetica', 'normal');
    record.pengikut.forEach((p, i) => {
      doc.text(`${i + 1}. ${p.nama} (NIP. ${p.nip}) — ${p.jabatan}`, 82, y);
      y += 5;
    });
    y += 2;
  }

  // Untuk
  doc.setFont('helvetica', 'bold');
  doc.text('Untuk', 18, y);
  doc.text(':', 44, y);
  doc.setFont('helvetica', 'normal');

  const untukText = [
    `1. ${record.maksudPerjalanan}`,
    `2. Tempat Tujuan: ${record.kotaTujuan}, Provinsi ${record.provinsiTujuan} (Moda: ${record.modaTransportasi}).`,
    `3. Waktu Pelaksanaan: ${formatTanggalIndo(record.tanggalBerangkat)} s.d. ${formatTanggalIndo(record.tanggalKembali)} (${record.lamaHari} hari).`,
    `4. Segala biaya yang timbul dibebankan pada DIPA Satker ${instansi.kodeSatker} Akun ${record.kodeAkun.split('·')[0].trim()} sesuai ketentuan SBM yang berlaku.`,
    `5. Melaporkan hasil pelaksanaan tugas dan menyampaikan Laporan Pertanggungjawaban (LPJ) selambat-lambatnya 5 (lima) hari kerja setelah kembali.`,
  ];

  untukText.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 144);
    doc.text(wrapped, 48, y);
    y += wrapped.length * 4.8 + 1.5;
  });

  y += 4;
  const closingLines = doc.splitTextToSize(
    'Demikian Surat Tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.',
    174
  );
  doc.text(closingLines, 18, y);
  y += 12;

  // Signature block with QR & verified TTE
  const sigX = 114;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${instansi.kotaKedudukan}, ${formatTanggalIndo(record.tanggalSurat)}`,
    sigX,
    y
  );
  y += 5;
  const jabatanLines = doc.splitTextToSize(record.pejabatPenandatangan.jabatan, 78);
  doc.setFont('helvetica', 'bold');
  doc.text(jabatanLines, sigX, y);
  y += jabatanLines.length * 4.5 + 2;

  if (record.tte.signed) {
    const verifyPayload = JSON.stringify({
      id: record.tte.signatureId,
      st: record.nomorSuratTugas,
      nip: record.tte.signerNip,
      sha256: record.tte.hashSha256,
    });
    const qrDataUrl = await makeQrDataUrl(verifyPayload);

    // Draw clean verified digital signature frame
    doc.setDrawColor(13, 122, 95);
    doc.setFillColor(244, 251, 248);
    doc.roundedRect(sigX, y, 79, 26, 1.5, 1.5, 'FD');

    doc.addImage(qrDataUrl, 'PNG', sigX + 2.5, y + 2.5, 21, 21);

    doc.setTextColor(13, 122, 95);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text('DITANDATANGANI SECARA ELEKTRONIK', sigX + 26, y + 6);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.text(`ID TTE : ${record.tte.signatureId}`, sigX + 26, y + 10.5);
    doc.text(
      `Tanggal: ${new Date(record.tte.signedAt).toLocaleString('id-ID')}`,
      sigX + 26,
      y + 14.5
    );
    doc.text(
      `SHA-256: ${record.tte.hashSha256.slice(0, 18)}...`,
      sigX + 26,
      y + 18.5
    );
    doc.setTextColor(71, 85, 105);
    doc.text('Terverifikasi BSrE / Sistem e-SPPD', sigX + 26, y + 22.8);

    y += 30;
  } else {
    y += 22;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(record.pejabatPenandatangan.nama, sigX, y);
  doc.setFont('helvetica', 'normal');
  if (record.pejabatPenandatangan.pangkat) {
    doc.text(record.pejabatPenandatangan.pangkat, sigX, y + 4.3);
    doc.text(`NIP. ${record.pejabatPenandatangan.nip}`, sigX, y + 8.6);
  } else {
    doc.text(`NIP. ${record.pejabatPenandatangan.nip}`, sigX, y + 4.5);
  }

  // Footer verification notice
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  doc.line(16, 278, 194, 278);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const footerNote = record.tte.signed
    ? `Dokumen ini sah dan ditandatangani secara elektronik (UU ITE No. 11 Tahun 2008). Digest SHA-256: ${record.tte.hashSha256}`
    : 'Dokumen draft — belum dibubuhkan tanda tangan elektronik terverifikasi.';
  doc.text(doc.splitTextToSize(footerNote, 178), 16, 282.5);

  const safeFilename = record.nomorSuratTugas.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Surat_Tugas_${safeFilename}.pdf`);
}

function drawSppdHalaman2Visum(
  doc: jsPDF,
  record: SppdRecord,
  instansi: InstansiProfile
): void {
  const left = 16;
  const idxW = 8;
  const col1W = 85;
  const col2W = 85;
  const totalW = idxW + col1W + col2W; // 178mm
  const col2X = left + idxW + col1W;

  doc.setTextColor(15, 23, 42);
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.25);

  let y = 14;

  // Row I (Left blank, Right populated with I. Berangkat dari ...)
  const row1H = 38;
  doc.rect(left, y, idxW, row1H);
  doc.rect(left + idxW, y, col1W, row1H);
  doc.rect(col2X, y, col2W, row1H);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text('I.', col2X + 2, y + 5);
  doc.text('Berangkat dari', col2X + 7, y + 5);
  doc.text(`: ${record.kotaAsal}`, col2X + 32, y + 5);
  doc.text('(Tempat kedudukan)', col2X + 7, y + 9.2);
  doc.text('Ke', col2X + 7, y + 13.4);
  doc.text(`: ${record.kotaTujuan}`, col2X + 32, y + 13.4);
  doc.text('Pada tanggal', col2X + 7, y + 17.6);
  doc.text(`: ${formatTanggalIndo(record.tanggalBerangkat)}`, col2X + 32, y + 17.6);

  const jabLines1 = doc.splitTextToSize(record.pejabatPenandatangan.jabatan, 74);
  doc.text(jabLines1, col2X + 7, y + 21.8);
  doc.setFont('helvetica', 'bold');
  doc.text(record.pejabatPenandatangan.nama, col2X + 7, y + 32.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${record.pejabatPenandatangan.nip}`, col2X + 7, y + 36.2);

  y += row1H;

  // Rows II, III, IV, V (Visum Perjalanan)
  const visumRoman = ['II.', 'III.', 'IV.', 'V.'];
  const rowVisumH = 35;

  visumRoman.forEach((roman, idx) => {
    doc.rect(left, y, idxW, rowVisumH);
    doc.rect(left + idxW, y, col1W, rowVisumH);
    doc.rect(col2X, y, col2W, rowVisumH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(roman, left + 1.5, y + 5);

    doc.setFont('helvetica', 'normal');
    // Left half: Tiba di
    const lx = left + idxW + 2.5;
    doc.text('Tiba di', lx, y + 5);
    doc.text(idx === 0 ? `: ${record.kotaTujuan}` : ':', lx + 24, y + 5);
    doc.text('Pada tanggal', lx, y + 9.2);
    doc.text(
      idx === 0 ? `: ${formatTanggalIndo(record.tanggalBerangkat)}` : ':',
      lx + 24,
      y + 9.2
    );
    doc.text('Kepala', lx, y + 13.4);
    doc.text('(...........................................)', lx, y + 29);
    doc.text('NIP.', lx, y + 33);

    // Right half: Berangkat dari
    const rx = col2X + 2.5;
    doc.text('Berangkat dari', rx, y + 5);
    doc.text(idx === 0 ? `: ${record.kotaTujuan}` : ':', rx + 25, y + 5);
    doc.text('(Tempat kedudukan)', rx, y + 9.2);
    doc.text('Ke', rx, y + 13.4);
    doc.text(idx === 0 ? `: ${record.kotaAsal}` : ':', rx + 25, y + 13.4);
    doc.text('Pada tanggal', rx, y + 17.6);
    doc.text(
      idx === 0 ? `: ${formatTanggalIndo(record.tanggalKembali)}` : ':',
      rx + 25,
      y + 17.6
    );
    doc.text('Kepala', rx, y + 21.8);
    doc.text('(...........................................)', rx, y + 29);
    doc.text('NIP.', rx, y + 33);

    y += rowVisumH;
  });

  // Row VI (Tiba kembali + Telah diperiksa)
  const row6H = 34;
  doc.rect(left, y, idxW, row6H);
  doc.rect(left + idxW, y, col1W, row6H);
  doc.rect(col2X, y, col2W, row6H);

  doc.setFont('helvetica', 'bold');
  doc.text('VI.', left + 1.5, y + 5);
  doc.setFont('helvetica', 'normal');
  const lx6 = left + idxW + 2.5;
  doc.text('Tiba di', lx6, y + 5);
  doc.text(`: ${record.kotaAsal}`, lx6 + 24, y + 5);
  doc.text('Pada tanggal', lx6, y + 9.2);
  doc.text(`: ${formatTanggalIndo(record.tanggalKembali)}`, lx6 + 24, y + 9.2);
  const jab6 = doc.splitTextToSize(record.pejabatPenandatangan.jabatan, 78);
  doc.text(jab6, lx6, y + 13.4);
  doc.setFont('helvetica', 'bold');
  doc.text(record.pejabatPenandatangan.nama, lx6, y + 28.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${record.pejabatPenandatangan.nip}`, lx6, y + 32.2);

  const rx6 = col2X + 2.5;
  const note6 = doc.splitTextToSize(
    'Telah diperiksa dengan keterangan bahwa perjalanan tersebut atas perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu yang sesingkat-singkatnya.',
    80
  );
  doc.text(note6, rx6, y + 5);

  y += row6H;

  // Row VII (Catatan Lain-lain)
  const row7H = 8;
  doc.rect(left, y, idxW, row7H);
  doc.rect(left + idxW, y, col1W + col2W, row7H);
  doc.setFont('helvetica', 'bold');
  doc.text('VII.', left + 1.2, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.text('Catatan Lain-lain', left + idxW + 2.5, y + 5.2);

  y += row7H;

  // Row VIII (PERHATIAN)
  const row8HeaderH = 6.5;
  const row8BodyH = 16;
  doc.rect(left, y, idxW, row8HeaderH + row8BodyH);
  doc.rect(left + idxW, y, col1W + col2W, row8HeaderH);
  doc.rect(left + idxW, y + row8HeaderH, col1W + col2W, row8BodyH);

  doc.setFont('helvetica', 'bold');
  doc.text('VIII.', left + 1, y + 4.5);
  doc.text('PERHATIAN', left + idxW + 2.5, y + 4.5);
  doc.text(':', left + idxW + 30, y + 4.5);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  const perhatianText = doc.splitTextToSize(
    'Pejabat yang menerbitkan SPPD, pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba serta bendahara pengeluaran bertanggungjawab berdasarkan peraturan-peraturan Keuangan Negara apabila Negara menderita rugi akibat kesalahan, kelalaian dan kealpaannya.',
    col1W + col2W - 5
  );
  doc.text(perhatianText, left + idxW + 2.5, y + row8HeaderH + 4.5);

  y += row8HeaderH + row8BodyH + 7;

  // Bottom PPK Signature
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text('Pejabat Pembuat Komitmen,', col2X + 10, y);
  doc.text(`${instansi.kotaKedudukan}`, col2X + 10, y + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(record.ppk.nama, col2X + 10, y + 21);
  doc.setFont('helvetica', 'normal');
  if (record.ppk.pangkat) {
    doc.text(record.ppk.pangkat, col2X + 10, y + 25.2);
    doc.text(`NIP. ${record.ppk.nip}`, col2X + 10, y + 29.4);
  } else {
    doc.text(`NIP. ${record.ppk.nip}`, col2X + 10, y + 25.2);
  }
}

export async function downloadSppdDanRincianPdf(
  record: SppdRecord,
  instansi: InstansiProfile
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = drawKopSurat(doc, instansi);

  // Page 1: Lembar SPPD (Halaman 1)
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('SURAT PERJALANAN DINAS (SPPD)', 105, y, { align: 'center' });
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Nomor SPPD: ${record.nomorSppd}`, 105, y, { align: 'center' });
  y += 8;

  const sppdRows: Array<[string, string, string]> = [
    ['1.', 'Pejabat Pembuat Komitmen', `${record.ppk.nama}\nNIP. ${record.ppk.nip}`],
    [
      '2.',
      'Pegawai yang Melaksanakan Perjalanan Dinas',
      `${record.pelaksana.nama}\nNIP. ${record.pelaksana.nip}`,
    ],
    [
      '3.',
      'a. Pangkat dan Golongan\nb. Jabatan / Instansi\nc. Tingkat Biaya Perjalanan Dinas',
      `a. ${record.pelaksana.pangkat} (${record.pelaksana.golongan})\nb. ${record.pelaksana.jabatan}\nc. ${record.tingkatBiaya}`,
    ],
    ['4.', 'Maksud Perjalanan Dinas', record.maksudPerjalanan],
    ['5.', 'Alat Angkutan yang Dipergunakan', record.modaTransportasi],
    [
      '6.',
      'a. Tempat Berangkat\nb. Tempat Tujuan',
      `a. ${record.kotaAsal}\nb. ${record.kotaTujuan}, Provinsi ${record.provinsiTujuan}`,
    ],
    [
      '7.',
      'a. Lamanya Perjalanan Dinas\nb. Tanggal Berangkat\nc. Tanggal Harus Kembali',
      `a. ${record.lamaHari} (${record.lamaHari} hari)\nb. ${formatTanggalIndo(record.tanggalBerangkat)}\nc. ${formatTanggalIndo(record.tanggalKembali)}`,
    ],
    [
      '8.',
      'Pengikut',
      record.pengikut.length > 0
        ? record.pengikut.map((p, i) => `${i + 1}. ${p.nama} (${p.nip})`).join('\n')
        : 'Tidak ada pengikut',
    ],
    [
      '9.',
      'Pembebanan Anggaran\na. Instansi\nb. Akun',
      `a. ${instansi.namaUnitKerja}\nb. ${record.kodeAkun}`,
    ],
    ['10.', 'Keterangan Lain-lain', `Ref. Surat Tugas: ${record.nomorSuratTugas}`],
  ];

  sppdRows.forEach(([no, label, val]) => {
    const labelLines = doc.splitTextToSize(label, 66);
    const valLines = doc.splitTextToSize(val, 92);
    const lineCount = Math.max(labelLines.length, valLines.length);
    const rowHeight = Math.max(8, lineCount * 4.6 + 3.5);

    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.2);
    doc.rect(16, y, 10, rowHeight);
    doc.rect(26, y, 70, rowHeight);
    doc.rect(96, y, 98, rowHeight);

    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'normal');
    doc.text(no, 21, y + 5, { align: 'center' });
    doc.text(labelLines, 28, y + 5);
    doc.text(valLines, 98, y + 5);
    y += rowHeight;
  });

  y += 10;
  doc.setFontSize(9.2);
  doc.text(`Dikeluarkan di : ${instansi.kotaKedudukan}`, 118, y);
  doc.text(`Tanggal        : ${formatTanggalIndo(record.tanggalSurat)}`, 118, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.text('Pejabat Pembuat Komitmen,', 118, y + 11);
  doc.text(record.ppk.nama, 118, y + 29);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${record.ppk.nip}`, 118, y + 34);

  // Page 2: Halaman 2 SPPD (Visum I - VIII)
  doc.addPage();
  drawSppdHalaman2Visum(doc, record, instansi);

  // Page 3: Rincian Biaya Perjalanan Dinas
  doc.addPage();
  let y2 = drawKopSurat(doc, instansi);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('RINCIAN BIAYA PERJALANAN DINAS', 105, y2, { align: 'center' });
  y2 += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Lampiran SPPD Nomor: ${record.nomorSppd}`, 105, y2, { align: 'center' });
  y2 += 9;

  // Table header (total width = 12 + 86 + 32 + 48 = 178mm, x: 16..194)
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(148, 163, 184);
  doc.rect(16, y2, 12, 8, 'FD');
  doc.rect(28, y2, 86, 8, 'FD');
  doc.rect(114, y2, 32, 8, 'FD');
  doc.rect(146, y2, 48, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('No.', 22, y2 + 5.2, { align: 'center' });
  doc.text('Perincian Biaya', 31, y2 + 5.2);
  doc.text('Jumlah', 143, y2 + 5.2, { align: 'right' });
  doc.text('Keterangan', 149, y2 + 5.2);
  y2 += 8;

  const costRows: Array<[string, string, string, string]> = [
    [
      '1',
      `Uang Harian (${record.biaya.jumlahHari} hari × ${formatRupiah(record.biaya.uangHarianPerHari)})`,
      formatRupiah(record.biaya.totalUangHarian),
      record.biaya.keteranganUangHarian || `SBM ${record.provinsiTujuan}`,
    ],
    [
      '2',
      `Biaya Penginapan (${record.biaya.jumlahMalam} malam × ${formatRupiah(record.biaya.tarifPenginapanPerMalam)}${record.biaya.menginapDiHotel ? '' : ' × 30%'})`,
      formatRupiah(record.biaya.totalPenginapan),
      record.biaya.keteranganPenginapan ||
        (record.biaya.menginapDiHotel ? 'Hotel / At Cost' : 'Lumpsum 30%'),
    ],
    [
      '3',
      `Biaya Transportasi (${record.modaTransportasi} PP + Lokal)`,
      formatRupiah(record.biaya.totalTransport),
      record.biaya.keteranganTransport || 'Tiket & Transport',
    ],
    [
      '4',
      `Uang Representasi (${record.biaya.jumlahHari} hari × ${formatRupiah(record.biaya.uangRepresentasiPerHari)})`,
      formatRupiah(record.biaya.totalRepresentasi),
      record.biaya.keteranganRepresentasi ||
        (record.biaya.totalRepresentasi > 0 ? record.pelaksana.golongan : 'N/A'),
    ],
    [
      '5',
      `Pengeluaran Riil (${record.biaya.pengeluaranRiil.length} item)`,
      formatRupiah(record.biaya.totalPengeluaranRiil),
      record.biaya.keteranganPengeluaranRiil || 'Daftar Riil',
    ],
  ];

  costRows.forEach(([no, uraian, jml, ket]) => {
    const lines = doc.splitTextToSize(uraian, 80);
    const ketLines = doc.splitTextToSize(ket, 42);
    const maxLines = Math.max(lines.length, ketLines.length);
    const h = Math.max(8.5, maxLines * 4.5 + 3.5);
    doc.rect(16, y2, 12, h);
    doc.rect(28, y2, 86, h);
    doc.rect(114, y2, 32, h);
    doc.rect(146, y2, 48, h);

    doc.setFont('helvetica', 'normal');
    doc.text(no, 22, y2 + 5.2, { align: 'center' });
    doc.text(lines, 31, y2 + 5.2);
    doc.text(jml, 143, y2 + 5.2, { align: 'right' });
    doc.text(ketLines, 149, y2 + 5.2);
    y2 += h;
  });

  // Total row
  doc.setFillColor(241, 245, 249);
  doc.rect(16, y2, 98, 9, 'FD');
  doc.rect(114, y2, 32, 9, 'FD');
  doc.rect(146, y2, 48, 9, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL BIAYA PERJALANAN DINAS', 31, y2 + 6);
  doc.text(formatRupiah(record.biaya.totalBiaya), 143, y2 + 6, { align: 'right' });
  y2 += 12;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  const terbilangLines = doc.splitTextToSize(
    `Terbilang: # ${terbilang(record.biaya.totalBiaya)} #`,
    176
  );
  doc.text(terbilangLines, 16, y2);
  y2 += terbilangLines.length * 5 + 10;

  doc.setFont('helvetica', 'normal');
  doc.text('Telah dibayar sejumlah:', 16, y2);
  doc.text(`${instansi.kotaKedudukan}, ${formatTanggalIndo(record.tanggalSurat)}`, 118, y2);
  y2 += 5;
  doc.setFont('helvetica', 'bold');
  doc.text(formatRupiah(record.biaya.totalBiaya), 16, y2);
  doc.setFont('helvetica', 'normal');
  doc.text('Yang Menerima,', 118, y2);
  y2 += 20;
  doc.setFont('helvetica', 'bold');
  doc.text(record.ppk.nama, 16, y2);
  doc.text(record.pelaksana.nama, 118, y2);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${record.ppk.nip}`, 16, y2 + 4.5);
  doc.text(`NIP. ${record.pelaksana.nip}`, 118, y2 + 4.5);

  const safeFilename = record.nomorSppd.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`SPPD_dan_Rincian_${safeFilename}.pdf`);
}

export async function downloadLpjPdf(
  record: SppdRecord,
  instansi: InstansiProfile
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = drawKopSurat(doc, instansi);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LAPORAN PERTANGGUNGJAWABAN PERJALANAN DINAS (LPJ)', 105, y, {
    align: 'center',
  });
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Nomor ST: ${record.nomorSuratTugas}  |  Nomor SPPD: ${record.nomorSppd}`,
    105,
    y,
    { align: 'center' }
  );
  y += 9;

  const meta: Array<[string, string]> = [
    ['Pelaksana Tugas', `${record.pelaksana.nama} (NIP. ${record.pelaksana.nip})`],
    ['Tujuan & Waktu', `${record.kotaTujuan}, ${record.provinsiTujuan} (${formatTanggalIndo(record.tanggalBerangkat)} – ${formatTanggalIndo(record.tanggalKembali)})`],
    ['Instansi Dikunjungi', record.lpj.instansiTujuan || '-'],
    ['Pejabat Ditemui', record.lpj.pejabatDitemui || '-'],
  ];

  meta.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(k, 16, y);
    doc.text(':', 56, y);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(v, 134);
    doc.text(lines, 60, y);
    y += lines.length * 4.8 + 1.5;
  });

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('I. Ringkasan Pelaksanaan & Hasil Kegiatan', 16, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  const ringkasan = doc.splitTextToSize(
    record.lpj.ringkasanKegiatan || 'Belum diisi.',
    178
  );
  doc.text(ringkasan, 16, y);
  y += ringkasan.length * 4.6 + 4;

  const hasil = doc.splitTextToSize(
    `Hasil / Tindak Lanjut: ${record.lpj.hasilDicapai || '-'}`,
    178
  );
  doc.text(hasil, 16, y);
  y += hasil.length * 4.6 + 6;

  doc.setFont('helvetica', 'bold');
  doc.text('II. Rekonsiliasi Anggaran vs Realisasi', 16, y);
  y += 5;

  const rekHeaders = ['Komponen Biaya', 'Pagu SPPD', 'Realisasi Riil', 'Selisih'];
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(148, 163, 184);
  doc.rect(16, y, 70, 7.5, 'FD');
  doc.rect(86, y, 36, 7.5, 'FD');
  doc.rect(122, y, 36, 7.5, 'FD');
  doc.rect(158, y, 36, 7.5, 'FD');
  doc.setFontSize(8.5);
  doc.text(rekHeaders[0], 19, y + 5);
  doc.text(rekHeaders[1], 119, y + 5, { align: 'right' });
  doc.text(rekHeaders[2], 155, y + 5, { align: 'right' });
  doc.text(rekHeaders[3], 191, y + 5, { align: 'right' });
  y += 7.5;

  const rekRows: Array<[string, number, number]> = [
    ['Uang Harian', record.biaya.totalUangHarian, record.lpj.realisasiUangHarian],
    ['Penginapan', record.biaya.totalPenginapan, record.lpj.realisasiPenginapan],
    ['Transportasi', record.biaya.totalTransport, record.lpj.realisasiTransport],
    [
      'Representasi & Pengeluaran Riil',
      record.biaya.totalRepresentasi + record.biaya.totalPengeluaranRiil,
      record.lpj.realisasiLainnya,
    ],
  ];

  doc.setFont('helvetica', 'normal');
  rekRows.forEach(([label, pagu, real]) => {
    doc.rect(16, y, 70, 7);
    doc.rect(86, y, 36, 7);
    doc.rect(122, y, 36, 7);
    doc.rect(158, y, 36, 7);
    doc.text(label, 19, y + 4.8);
    doc.text(formatRupiah(pagu), 119, y + 4.8, { align: 'right' });
    doc.text(formatRupiah(real), 155, y + 4.8, { align: 'right' });
    doc.text(formatRupiah(pagu - real), 191, y + 4.8, { align: 'right' });
    y += 7;
  });

  doc.setFillColor(241, 245, 249);
  doc.rect(16, y, 70, 8, 'FD');
  doc.rect(86, y, 36, 8, 'FD');
  doc.rect(122, y, 36, 8, 'FD');
  doc.rect(158, y, 36, 8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.text('Total Keseluruhan', 19, y + 5.2);
  doc.text(formatRupiah(record.biaya.totalBiaya), 119, y + 5.2, { align: 'right' });
  doc.text(formatRupiah(record.lpj.totalRealisasi), 155, y + 5.2, { align: 'right' });
  doc.text(formatRupiah(record.lpj.selisihAnggaran), 191, y + 5.2, { align: 'right' });
  y += 14;

  doc.setFont('helvetica', 'bold');
  doc.text('III. Kelengkapan Bukti Pertanggungjawaban', 16, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  record.lpj.buktiPendukung.forEach((b, i) => {
    const status = b.terlampir ? '[TERLAMPIR]' : '[BELUM]';
    doc.text(
      `${i + 1}. ${status} ${b.namaDokumen} (${b.nomorReferensi || 'Tanpa No.'}) — ${formatRupiah(b.nominal)}`,
      18,
      y
    );
    y += 5;
  });

  y += 10;
  doc.text(`${instansi.kotaKedudukan}, ${formatTanggalIndo(record.lpj.tanggalLaporan || record.tanggalKembali)}`, 122, y);
  doc.text('Pelaksana Perjalanan Dinas,', 122, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(record.pelaksana.nama, 122, y + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${record.pelaksana.nip}`, 122, y + 27.5);

  const safeFilename = record.nomorSppd.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`LPJ_Perjalanan_Dinas_${safeFilename}.pdf`);
}

export interface PelaporPdfOverride {
  nama: string;
  nip: string;
  jabatan: string;
  pangkat?: string;
  peran?: 'Pelaksana Utama' | 'Pengikut';
}

export async function downloadLaporanPerjalananDinasPdf(
  record: SppdRecord,
  instansi: InstansiProfile,
  pelaporOverride?: PelaporPdfOverride
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = drawKopSurat(doc, instansi);

  const pelapor = pelaporOverride || {
    nama: record.pelaksana.nama,
    nip: record.pelaksana.nip,
    jabatan: record.pelaksana.jabatan,
    pangkat: record.pelaksana.pangkat,
    peran: 'Pelaksana Utama' as const,
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 276) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text('LAPORAN PELAKSANAAN PERJALANAN DINAS', 105, y, {
    align: 'center',
  });
  doc.setLineWidth(0.35);
  doc.line(58, y + 1.4, 152, y + 1.4);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.text(
    `Surat Tugas Nomor: ${record.nomorSuratTugas}  |  SPPD Nomor: ${record.nomorSppd}`,
    105,
    y,
    { align: 'center' }
  );
  y += 8;

  // Section I: Identitas & Dasar Penugasan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('I. IDENTITAS PELAKSANA & DASAR PENUGASAN', 16, y);
  y += 5.5;

  const pengikutLabel =
    record.pengikut.length > 0
      ? record.pengikut.map((p) => `${p.nama} (${p.jabatan})`).join(', ')
      : '-';

  const infoRows: Array<[string, string]> = [
    [
      pelapor.peran === 'Pengikut' ? 'Penyusun Laporan' : 'Pelaksana Tugas',
      `${pelapor.nama}${pelapor.nip && pelapor.nip !== '-' ? ` (NIP. ${pelapor.nip})` : ''}`,
    ],
    [
      'Pangkat / Jabatan',
      `${pelapor.pangkat ? `${pelapor.pangkat} · ` : ''}${pelapor.jabatan || '-'}`,
    ],
    ...(pelapor.peran === 'Pengikut'
      ? ([
          [
            'Pelaksana Utama',
            `${record.pelaksana.nama} (NIP. ${record.pelaksana.nip})`,
          ],
        ] as Array<[string, string]>)
      : []),
    ['Pengikut', pengikutLabel],
    ['Dasar Surat Tugas', record.dasarSurat],
    ['Maksud Perjalanan', record.maksudPerjalanan],
    [
      'Tempat Tujuan',
      `${record.kotaTujuan}, Provinsi ${record.provinsiTujuan} (${record.modaTransportasi})`,
    ],
    [
      'Waktu Pelaksanaan',
      `${formatTanggalIndo(record.tanggalBerangkat)} s.d. ${formatTanggalIndo(record.tanggalKembali)} (${record.lamaHari} hari)`,
    ],
    ['Instansi Dikunjungi', record.lpj.instansiTujuan || '-'],
    ['Pejabat Ditemui', record.lpj.pejabatDitemui || '-'],
  ];

  infoRows.forEach(([label, val]) => {
    doc.setFontSize(9);
    const valLines = doc.splitTextToSize(val || '-', 128);
    ensureSpace(valLines.length * 4.5 + 3);
    doc.setFont('helvetica', 'bold');
    doc.text(label, 18, y);
    doc.text(':', 60, y);
    doc.setFont('helvetica', 'normal');
    doc.text(valLines, 64, y);
    y += valLines.length * 4.5 + 1.5;
  });

  // Section II: Pendahuluan
  y += 4;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('II. PENDAHULUAN', 16, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const defaultPendahuluan = `Berdasarkan Surat Tugas Nomor ${record.nomorSuratTugas} tanggal ${formatTanggalIndo(record.tanggalSurat)}, telah dilaksanakan perjalanan dinas ke ${record.kotaTujuan}, Provinsi ${record.provinsiTujuan} pada tanggal ${formatTanggalIndo(record.tanggalBerangkat)} s.d. ${formatTanggalIndo(record.tanggalKembali)} dalam rangka ${record.maksudPerjalanan}`;
  const pendahuluanLines = doc.splitTextToSize(
    record.lpj.pendahuluan?.trim() || defaultPendahuluan,
    178
  );
  pendahuluanLines.forEach((line: string) => {
    ensureSpace(5.5);
    doc.text(line, 16, y);
    y += 4.6;
  });

  // Section III: Uraian Pelaksanaan Kegiatan
  y += 4;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('III. URAIAN PELAKSANAAN KEGIATAN', 16, y);
  y += 5;

  if (record.lpj.ringkasanKegiatan?.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    const ringkasLines = doc.splitTextToSize(record.lpj.ringkasanKegiatan, 178);
    ringkasLines.forEach((line: string) => {
      ensureSpace(5.5);
      doc.text(line, 16, y);
      y += 4.6;
    });
    y += 2;
  }

  const agenda = record.lpj.uraianHarian || [];
  if (agenda.length > 0) {
    ensureSpace(16);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.2);
    doc.rect(16, y, 10, 7.5, 'FD');
    doc.rect(26, y, 38, 7.5, 'FD');
    doc.rect(64, y, 42, 7.5, 'FD');
    doc.rect(106, y, 88, 7.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('No.', 21, y + 5, { align: 'center' });
    doc.text('Tanggal & Waktu', 28, y + 5);
    doc.text('Lokasi / Tempat', 66, y + 5);
    doc.text('Uraian Kegiatan', 108, y + 5);
    y += 7.5;

    doc.setFont('helvetica', 'normal');
    agenda.forEach((item, idx) => {
      const waktuLabel = `${formatTanggalIndo(item.tanggal)}${item.waktu ? `\n(${item.waktu})` : ''}`;
      const tglLines = doc.splitTextToSize(waktuLabel, 34);
      const lokLines = doc.splitTextToSize(item.lokasi || '-', 38);
      const uraianLines = doc.splitTextToSize(item.uraian || '-', 84);
      const maxLines = Math.max(tglLines.length, lokLines.length, uraianLines.length);
      const rowH = Math.max(8, maxLines * 4.3 + 3);

      ensureSpace(rowH);
      doc.rect(16, y, 10, rowH);
      doc.rect(26, y, 38, rowH);
      doc.rect(64, y, 42, rowH);
      doc.rect(106, y, 88, rowH);

      doc.text(String(idx + 1), 21, y + 4.8, { align: 'center' });
      doc.text(tglLines, 28, y + 4.8);
      doc.text(lokLines, 66, y + 4.8);
      doc.text(uraianLines, 108, y + 4.8);
      y += rowH;
    });
    y += 3;
  } else if (!record.lpj.ringkasanKegiatan?.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.text('Rincian pelaksanaan kegiatan belum diisi.', 16, y);
    y += 5;
  }

  // Section IV: Hasil yang Dicapai
  y += 3;
  ensureSpace(14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('IV. HASIL YANG DICAPAI', 16, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const hasilLines = doc.splitTextToSize(
    record.lpj.hasilDicapai?.trim() || 'Belum ada uraian hasil yang dicapai.',
    178
  );
  hasilLines.forEach((line: string) => {
    ensureSpace(5.5);
    doc.text(line, 16, y);
    y += 4.6;
  });

  // Section V: Kendala & Saran Tindak Lanjut
  y += 4;
  ensureSpace(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('V. KENDALA & SARAN TINDAK LANJUT', 16, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const kendalaText = `Kendala / Hambatan: ${record.lpj.kendalaHambatan?.trim() || 'Tidak ada kendala berarti selama pelaksanaan tugas.'}`;
  const saranText = `Saran / Tindak Lanjut: ${record.lpj.saranTindakLanjut?.trim() || 'Melakukan diseminasi hasil dan tindak lanjut sesuai arahan pimpinan.'}`;
  const ksLines = [
    ...doc.splitTextToSize(kendalaText, 178),
    ...doc.splitTextToSize(saranText, 178),
  ];
  ksLines.forEach((line: string) => {
    ensureSpace(5.5);
    doc.text(line, 16, y);
    y += 4.6;
  });

  // Section VI: Penutup
  y += 4;
  ensureSpace(14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('VI. PENUTUP', 16, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const defaultPenutup =
    'Demikian laporan pelaksanaan perjalanan dinas ini dibuat dengan sebenar-benarnya sebagai bentuk pertanggungjawaban pelaksanaan tugas kepada pimpinan.';
  const penutupLines = doc.splitTextToSize(
    record.lpj.penutup?.trim() || defaultPenutup,
    178
  );
  penutupLines.forEach((line: string) => {
    ensureSpace(5.5);
    doc.text(line, 16, y);
    y += 4.6;
  });

  // Section VII: Dokumentasi Foto (if any)
  const fotos = record.lpj.dokumentasiFoto || [];
  if (fotos.length > 0) {
    y += 5;
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('VII. DOKUMENTASI KEGIATAN', 16, y);
    y += 6;

    const cardW = 85;
    const imgH = 48;
    for (let i = 0; i < fotos.length; i += 2) {
      ensureSpace(imgH + 16);
      for (let col = 0; col < 2; col += 1) {
        const foto = fotos[i + col];
        if (!foto) continue;
        const x = col === 0 ? 16 : 109;
        doc.setDrawColor(203, 213, 225);
        doc.rect(x, y, cardW, imgH + 9);
        try {
          const imgType = foto.dataUrl.includes('image/png')
            ? 'PNG'
            : foto.dataUrl.includes('image/webp')
              ? 'WEBP'
              : 'JPEG';
          doc.addImage(foto.dataUrl, imgType, x + 2, y + 2, cardW - 4, imgH - 2);
        } catch {
          // Ignore malformed image
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        const cap = doc.splitTextToSize(foto.caption || `Dokumentasi ${i + col + 1}`, cardW - 4);
        doc.text(cap[0] || '', x + 2, y + imgH + 5.5);
      }
      y += imgH + 13;
    }
  }

  // Dual Signature Block
  y += 8;
  ensureSpace(42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Mengetahui,', 16, y);
  doc.text(
    `${instansi.kotaKedudukan}, ${formatTanggalIndo(record.lpj.tanggalLaporan || record.tanggalKembali)}`,
    118,
    y
  );
  y += 4.8;
  const jabPejabat = doc.splitTextToSize(record.pejabatPenandatangan.jabatan, 84);
  doc.text(jabPejabat, 16, y);
  doc.text('Yang Melaksanakan Tugas / Pelapor,', 118, y);
  y += Math.max(jabPejabat.length * 4.5, 5) + 17;

  doc.setFont('helvetica', 'bold');
  doc.text(record.pejabatPenandatangan.nama, 16, y);
  doc.text(pelapor.nama, 118, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${record.pejabatPenandatangan.nip}`, 16, y + 4.5);
  doc.text(`NIP. ${pelapor.nip || '-'}`, 118, y + 4.5);

  const safeFilename = record.nomorSuratTugas.replace(/[^a-zA-Z0-9_-]/g, '_');
  const pelaporSuffix = pelaporOverride
    ? `_${pelapor.nama.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32)}`
    : '';
  doc.save(`Laporan_Perjalanan_Dinas_${safeFilename}${pelaporSuffix}.pdf`);
}

