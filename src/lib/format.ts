import type { InfaqTransaction } from '../types/domain';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatTanggal(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatBulan(bulanStr: string): string {
  if (!bulanStr) return '-';
  const parts = bulanStr.split('-');
  if (parts.length !== 2) return bulanStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
  if (Number.isNaN(date.getTime())) return bulanStr;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function generateReceiptNumber(santriId: string, bulan: string): string {
  const cleanBulan = bulan.replace('-', '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  const shortId = santriId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
  return `KW-${cleanBulan}-${shortId}-${rand}`;
}

export function makeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
}

export function normalizeWaNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildWhatsAppNotaText(tx: InfaqTransaction): string {
  return [
    "Assalamu'alaikum Warahmatullahi Wabarakatuh.",
    'Berikut Nota Pembayaran Infaq Santri Rumah Tahfidz Al Jazary:',
    '',
    `No. Kuitansi : ${tx.nomorKuitansi}`,
    `Nama Santri  : ${tx.santriNama} (${tx.santriId})`,
    `Halaqoh      : ${tx.halaqoh}`,
    `Periode      : ${formatBulan(tx.bulan)}`,
    `Tanggal Bayar: ${formatTanggal(tx.tanggalBayar)}`,
    `Nominal Infaq: ${formatRupiah(tx.nominal)}`,
    `Metode       : ${tx.metode}`,
    `Status       : ${tx.status}`,
    tx.keterangan ? `Catatan      : ${tx.keterangan}` : '',
    '',
    'Jazakumullahu khairan katsiran.',
    'Rumah Tahfidz Al Jazary',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export function buildWhatsAppNotaUrl(noWa: string, tx: InfaqTransaction): string {
  const phone = normalizeWaNumber(noWa);
  const text = encodeURIComponent(buildWhatsAppNotaText(tx));
  if (!phone) return `https://wa.me/?text=${text}`;
  return `https://wa.me/${phone}?text=${text}`;
}

export async function compressReceiptImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const maxDim = 680;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        if (dataUrl.length > 140_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        }
        if (dataUrl.length > 155_000) {
          reject(new Error('Ukuran gambar terlalu besar setelah dikompresi. Gunakan foto yang lebih kecil.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
