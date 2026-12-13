export type UserRole = 'admin' | 'guru' | 'wali';

export type StatusAktif = 'AKTIF' | 'NONAKTIF';

export type InfaqKategori = 'Infaq Bulanan' | 'Infaq Sukarela' | 'Pendaftaran' | 'Lainnya';
export type InfaqMetode = 'Tunai' | 'Transfer Bank' | 'QRIS';
export type InfaqStatus = 'LUNAS' | 'SEBAGIAN' | 'MENUNGGU_VERIFIKASI' | 'DITOLAK';
export type InfaqSumber = 'ADMIN' | 'WALI';

export type SetoranJenis = 'Ziyadah' | 'Murajaah' | 'Tasmi';
export type SetoranPredikat = 'Mumtaz' | 'Jayyid Jiddan' | 'Jayyid' | 'Maqbul' | 'Perlu Pengulangan';

export const DEFAULT_INITIAL_PASSWORD = '12345678';

export const SCHEMA_LIMITS = {
  idMax: 64,
  longIdMax: 128,
  namaMax: 120,
  emailMax: 160,
  noWaMax: 32,
  halaqohMax: 100,
  kelasMax: 60,
  surahMax: 80,
  kuitansiMax: 40,
  keteranganMax: 300,
  catatanAdminMax: 300,
  catatanGuruMax: 500,
  buktiMax: 160_000,
  lastSetoranSummaryMax: 200,
  maxGuruHalaqohs: 20,
  maxNominal: 100_000_000,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  bulanPattern: /^\d{4}-\d{2}$/,
  tanggalPattern: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export interface LoginDirectoryEntry {
  key: string;
  accountId: string;
  role: UserRole;
  displayName: string;
  authEmail: string;
  authEpoch: number;
  mustChangePassword: boolean;
  active: boolean;
  uid: string;
  passwordHint: string;
  updatedAt?: unknown;
}

export interface StaffAssignment {
  id: string;
  username: string;
  authEmail: string;
  authEpoch: number;
  mustChangePassword: boolean;
  name: string;
  role: 'guru';
  halaqohs: string[];
  status: StatusAktif;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Santri {
  id: string;
  nama: string;
  noWa: string;
  halaqoh: string;
  kelas: string;
  nominalInfaq: number;
  statusAktif: StatusAktif;
  authEmail: string;
  authEpoch: number;
  mustChangePassword: boolean;
  totalInfaqTercatat: number;
  totalSetoranTercatat: number;
  lastSetoranSummary: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InfaqTransaction {
  id: string;
  santriId: string;
  santriNama: string;
  halaqoh: string;
  kelas: string;
  bulan: string;
  tanggalBayar: string;
  nominal: number;
  kategori: InfaqKategori;
  metode: InfaqMetode;
  status: InfaqStatus;
  sumber: InfaqSumber;
  buktiUrl: string;
  catatanAdmin: string;
  nomorKuitansi: string;
  keterangan: string;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SetoranRecord {
  id: string;
  santriId: string;
  santriNama: string;
  halaqoh: string;
  kelas: string;
  tanggal: string;
  jenis: SetoranJenis;
  juz: number;
  surah: string;
  ayatMulai: number;
  ayatSelesai: number;
  jumlahBaris: number;
  predikat: SetoranPredikat;
  catatanGuru: string;
  guruUid: string;
  guruNama: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SystemMeta {
  id: string;
  csvImported: boolean;
  totalSantriImported: number;
  updatedByUid: string;
  updatedAt?: unknown;
}

export interface ResolvedSession {
  role: UserRole;
  accountId: string;
  displayName: string;
  authEmail: string;
  mustChangePassword: boolean;
  loginKeys: string[];
  guruHalaqohs: string[];
  staffAssignment: StaffAssignment | null;
  santri: Santri | null;
}
