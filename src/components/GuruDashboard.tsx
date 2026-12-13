import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  InfaqTransaction,
  Santri,
  SetoranJenis,
  SetoranPredikat,
  SetoranRecord,
} from '../types/domain';
import {
  createSetoranRecord,
  deleteSetoranRecord,
  listRecordsForSantriBatch,
  listSantriForGuru,
} from '../services/firestoreService';
import {
  downloadCsv,
  formatBulan,
  formatRupiah,
  formatTanggal,
  getCurrentMonthIso,
  getTodayIso,
} from '../lib/format';
import { AppShell, type NavItem } from './AppShell';
import { SantriReportModal } from './ReceiptAndReportModal';

interface GuruDashboardProps {
  userUid: string;
  userName: string;
  userEmail: string;
  assignedHalaqohs: string[];
  isAdminPreview?: boolean;
  previewAllSantri?: Santri[];
  onPreviewRoleChange?: (role: 'admin' | 'guru' | 'wali') => void;
  onSignOut: () => void;
}

const SURAH_SUGGESTIONS = [
  'Al-Fatihah', 'Al-Baqarah', 'Ali Imran', 'An-Nisa', 'Al-Kahfi',
  'Yasin', 'Ar-Rahman', 'Al-Waqiah', 'Al-Mulk', 'Al-Qalam',
  'An-Naba', 'An-Naziat', 'Abasa', 'At-Takwir', 'Al-Infitar',
  'Al-Mutaffifin', 'Al-Insyiqaq', 'Al-Buruj', 'At-Tariq', 'Al-Ala',
  'Al-Ghasyiyah', 'Al-Fajr', 'Al-Balad', 'Asy-Syams', 'Al-Lail',
  'Ad-Duha', 'Al-Insyirah', 'At-Tin', 'Al-Alaq', 'Al-Qadr',
  'Al-Bayyinah', 'Az-Zalzalah', 'Al-Adiyat', 'Al-Qariah', 'At-Takasur',
  'Al-Asr', 'Al-Humazah', 'Al-Fil', 'Quraisy', 'Al-Maun',
  'Al-Kausar', 'Al-Kafirun', 'An-Nasr', 'Al-Lahab', 'Al-Ikhlas',
  'Al-Falaq', 'An-Nas',
];

const PREDIKAT_OPTIONS: SetoranPredikat[] = [
  'Mumtaz',
  'Jayyid Jiddan',
  'Jayyid',
  'Maqbul',
  'Perlu Pengulangan',
];

export const GuruDashboard: React.FC<GuruDashboardProps> = ({
  userUid,
  userName,
  userEmail,
  assignedHalaqohs,
  isAdminPreview = false,
  previewAllSantri = [],
  onPreviewRoleChange,
  onSignOut,
}) => {
  const availablePreviewHalaqohs = useMemo(
    () => Array.from(new Set(previewAllSantri.map((s) => s.halaqoh))).sort((a, b) => a.localeCompare(b, 'id')),
    [previewAllSantri],
  );

  const [previewHalaqoh, setPreviewHalaqoh] = useState<string>(availablePreviewHalaqohs[0] ?? '');
  const activeHalaqohs = useMemo(() => {
    if (isAdminPreview) {
      return previewHalaqoh ? [previewHalaqoh] : availablePreviewHalaqohs.slice(0, 1);
    }
    return assignedHalaqohs;
  }, [assignedHalaqohs, availablePreviewHalaqohs, isAdminPreview, previewHalaqoh]);

  useEffect(() => {
    if (isAdminPreview && !previewHalaqoh && availablePreviewHalaqohs.length > 0) {
      setPreviewHalaqoh(availablePreviewHalaqohs[0]);
    }
  }, [availablePreviewHalaqohs, isAdminPreview, previewHalaqoh]);

  const [activeTab, setActiveTab] = useState('halaqoh');
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [setoranList, setSetoranList] = useState<SetoranRecord[]>([]);
  const [infaqList, setInfaqList] = useState<InfaqTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMonth, setFilterMonth] = useState(getCurrentMonthIso());
  const [filterJenis, setFilterJenis] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [formSantriId, setFormSantriId] = useState('');
  const [formTanggal, setFormTanggal] = useState(getTodayIso());
  const [formJenis, setFormJenis] = useState<SetoranJenis>('Ziyadah');
  const [formJuz, setFormJuz] = useState(30);
  const [formSurah, setFormSurah] = useState('An-Naba');
  const [formAyatMulai, setFormAyatMulai] = useState(1);
  const [formAyatSelesai, setFormAyatSelesai] = useState(10);
  const [formBaris, setFormBaris] = useState(8);
  const [formPredikat, setFormPredikat] = useState<SetoranPredikat>('Mumtaz');
  const [formCatatan, setFormCatatan] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [reportSantri, setReportSantri] = useState<Santri | null>(null);

  const loadGuruData = useCallback(async () => {
    setLoading(true);
    try {
      let sList: Santri[] = [];
      if (isAdminPreview) {
        sList = previewAllSantri.filter((s) => activeHalaqohs.includes(s.halaqoh));
      } else {
        sList = await listSantriForGuru(activeHalaqohs);
      }
      setSantriList(sList);
      if (sList.length > 0 && !sList.some((s) => s.id === formSantriId)) {
        setFormSantriId(sList[0].id);
      }

      if (sList.length > 0) {
        const { infaq, setoran } = await listRecordsForSantriBatch(sList.map((s) => s.id));
        setInfaqList(infaq);
        setSetoranList(setoran);
      } else {
        setInfaqList([]);
        setSetoranList([]);
      }
    } finally {
      setLoading(false);
    }
  }, [activeHalaqohs, formSantriId, isAdminPreview, previewAllSantri]);

  useEffect(() => {
    void loadGuruData();
  }, [loadGuruData]);

  const currentMonth = getCurrentMonthIso();
  const monthSetoran = useMemo(
    () => setoranList.filter((s) => s.tanggal.startsWith(currentMonth)),
    [currentMonth, setoranList],
  );

  const mumtazCount = useMemo(
    () => monthSetoran.filter((s) => s.predikat === 'Mumtaz').length,
    [monthSetoran],
  );

  const santriSudahSetorIds = useMemo(
    () => new Set(monthSetoran.map((s) => s.santriId)),
    [monthSetoran],
  );

  const belumSetorCount = useMemo(
    () => santriList.filter((s) => s.statusAktif === 'AKTIF' && !santriSudahSetorIds.has(s.id)).length,
    [santriList, santriSudahSetorIds],
  );

  const rekapPerSantri = useMemo(() => {
    return santriList.map((s) => {
      const recs = setoranList.filter((r) => r.santriId === s.id);
      const ziyadah = recs.filter((r) => r.jenis === 'Ziyadah').length;
      const murajaah = recs.filter((r) => r.jenis === 'Murajaah').length;
      const tasmi = recs.filter((r) => r.jenis === 'Tasmi').length;
      const totalBaris = recs.reduce((acc, r) => acc + (r.jumlahBaris || 0), 0);
      const latest = recs[0] ?? null;
      const sInfaq = infaqList
        .filter((t) => t.santriId === s.id && (t.status === 'LUNAS' || t.status === 'SEBAGIAN'))
        .reduce((a, b) => a + b.nominal, 0);
      return {
        santri: s,
        totalSetoran: recs.length,
        ziyadah,
        murajaah,
        tasmi,
        totalBaris,
        latest,
        totalInfaq: sInfaq,
      };
    });
  }, [infaqList, santriList, setoranList]);

  const filteredRekapSantri = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rekapPerSantri;
    return rekapPerSantri.filter(
      (r) =>
        r.santri.nama.toLowerCase().includes(q) ||
        r.santri.id.toLowerCase().includes(q) ||
        r.santri.kelas.toLowerCase().includes(q),
    );
  }, [rekapPerSantri, searchTerm]);

  const filteredSetoran = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return setoranList.filter((s) => {
      if (filterMonth && !s.tanggal.startsWith(filterMonth)) return false;
      if (filterJenis !== 'ALL' && s.jenis !== filterJenis) return false;
      if (
        q &&
        !s.santriNama.toLowerCase().includes(q) &&
        !s.surah.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filterJenis, filterMonth, searchTerm, setoranList]);

  const openModalForSantri = (santriId?: string) => {
    if (santriId) setFormSantriId(santriId);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveSetoran = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const targetSantri = santriList.find((s) => s.id === formSantriId);
    if (!targetSantri) {
      setFormError('Pilih santri terlebih dahulu.');
      return;
    }
    if (!formSurah.trim()) {
      setFormError('Nama surah wajib diisi.');
      return;
    }
    if (formAyatSelesai < formAyatMulai) {
      setFormError('Ayat selesai harus lebih besar atau sama dengan ayat mulai.');
      return;
    }

    setSaving(true);
    try {
      await createSetoranRecord({
        santri: targetSantri,
        tanggal: formTanggal,
        jenis: formJenis,
        juz: Number(formJuz),
        surah: formSurah,
        ayatMulai: Number(formAyatMulai),
        ayatSelesai: Number(formAyatSelesai),
        jumlahBaris: Number(formBaris),
        predikat: formPredikat,
        catatanGuru: formCatatan,
        guruNama: userName,
      });
      setFormCatatan('');
      setModalOpen(false);
      await loadGuruData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan setoran.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSetoran = async (record: SetoranRecord) => {
    await deleteSetoranRecord(record);
    await loadGuruData();
  };

  const navItems: NavItem[] = [
    { id: 'halaqoh', label: 'Ringkasan Halaqoh', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'santri', label: 'Santri Binaan', icon: <Users className="w-4 h-4" /> },
    { id: 'riwayat', label: 'Riwayat Setoran', icon: <FileText className="w-4 h-4" /> },
    { id: 'laporan', label: 'Rekap Hafalan Halaqoh', icon: <Printer className="w-4 h-4" /> },
  ];

  const tabTitles: Record<string, string> = {
    halaqoh: 'Guru / Ringkasan',
    santri: 'Guru / Santri Binaan',
    riwayat: 'Guru / Riwayat Setoran',
    laporan: 'Guru / Rekap Hafalan',
  };

  return (
    <AppShell
      role={isAdminPreview ? 'admin' : 'guru'}
      effectiveRole="guru"
      onPreviewRoleChange={onPreviewRoleChange}
      userName={userName}
      userEmail={userEmail}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      breadcrumbTitle={tabTitles[activeTab] ?? 'Guru Halaqoh'}
      onRefresh={loadGuruData}
      refreshing={loading}
      onSignOut={onSignOut}
      primaryAction={
        <button
          type="button"
          onClick={() => openModalForSantri()}
          disabled={santriList.length === 0}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Catat Setoran</span>
        </button>
      }
    >
      {isAdminPreview && (
        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-amber-900">Mode Pratinjau Guru Halaqoh (Admin)</p>
            <p className="text-xs text-amber-800 mt-0.5">
              Pilih nama halaqoh untuk meninjau daftar santri binaan dan rekap hafalannya.
            </p>
          </div>
          {availablePreviewHalaqohs.length > 0 && (
            <select
              value={previewHalaqoh}
              onChange={(e) => setPreviewHalaqoh(e.target.value)}
              className="px-3 py-2 bg-white border border-amber-300 rounded-lg text-xs font-medium text-slate-900 w-full sm:w-auto"
            >
              {availablePreviewHalaqohs.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Halaqoh Identity Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 mb-5 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs text-slate-500">Halaqoh Binaan (Akses Terbatas Santri Sendiri)</p>
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 mt-0.5">
            {activeHalaqohs.length > 0 ? activeHalaqohs.join(' · ') : 'Belum ada halaqoh ditugaskan'}
          </h2>
        </div>
        <p className="text-xs text-slate-600 font-mono tabular-nums">
          Periode Aktif: {formatBulan(currentMonth)}
        </p>
      </div>

      {activeTab === 'halaqoh' && (
        <div className="space-y-5 sm:space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Total Santri Binaan</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
                {santriList.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {santriList.filter((s) => s.statusAktif === 'AKTIF').length} santri aktif
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Setoran Bulan Ini</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
                {monthSetoran.length}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {monthSetoran.reduce((sum, s) => sum + s.jumlahBaris, 0)} total baris
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Predikat Mumtaz</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums mt-1.5">
                {mumtazCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {monthSetoran.length > 0
                  ? `${Math.round((mumtazCount / monthSetoran.length) * 100)}% bulan ini`
                  : 'Belum ada setoran'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Belum Setoran Bulan Ini</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-amber-700 tabular-nums mt-1.5">
                {belumSetorCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">Santri aktif perlu follow-up</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Setoran Terbaru Halaqoh
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('riwayat')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Lihat Semua
              </button>
            </div>
            {setoranList.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada catatan setoran untuk halaqoh ini. Gunakan tombol &ldquo;Catat Setoran&rdquo; di pojok kanan atas untuk menginput setoran.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-200">
                  {setoranList.slice(0, 8).map((s) => (
                    <div key={s.id} className="p-4 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{s.santriNama}</p>
                        <span className="text-xs font-semibold text-emerald-700 shrink-0">{s.predikat}</span>
                      </div>
                      <p className="text-xs text-slate-700">
                        Juz {s.juz} · {s.surah} ({s.ayatMulai}–{s.ayatSelesai}) · {s.jenis}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {formatTanggal(s.tanggal)} {s.catatanGuru ? `· ${s.catatanGuru}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4 font-medium">Tanggal</th>
                        <th className="py-3 px-4 font-medium">Santri</th>
                        <th className="py-3 px-4 font-medium">Jenis</th>
                        <th className="py-3 px-4 font-medium">Surah &amp; Ayat</th>
                        <th className="py-3 px-4 font-medium">Predikat</th>
                        <th className="py-3 px-4 font-medium">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {setoranList.slice(0, 10).map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                            {formatTanggal(s.tanggal)}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                            {s.santriNama}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">{s.jenis}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            Juz {s.juz} · {s.surah} ({s.ayatMulai}–{s.ayatSelesai})
                          </td>
                          <td className="py-3 px-4 font-semibold text-emerald-700 whitespace-nowrap">
                            {s.predikat}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{s.catatanGuru || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'santri' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Daftar Santri Binaan ({filteredRekapSantri.length})
            </h3>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama atau ID santri..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {/* Mobile Card List (HP) */}
          <div className="md:hidden divide-y divide-slate-200">
            {filteredRekapSantri.map((r) => (
              <div key={r.santri.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{r.santri.nama}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {r.santri.id} · {r.santri.kelas}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-700 tabular-nums shrink-0">
                    {r.totalSetoran} setoran
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {r.santri.lastSetoranSummary || 'Belum ada setoran'}
                </p>
                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportSantri(r.santri)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Laporan
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalForSantri(r.santri.id)}
                    className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    + Input Nilai
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (Laptop) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">ID</th>
                  <th className="py-3 px-4 font-medium">Nama Santri</th>
                  <th className="py-3 px-4 font-medium">Kelas</th>
                  <th className="py-3 px-4 font-medium text-right">Total Setoran</th>
                  <th className="py-3 px-4 font-medium">Capaian Terakhir</th>
                  <th className="py-3 px-4 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRekapSantri.map((r) => (
                  <tr key={r.santri.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">{r.santri.id}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{r.santri.nama}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">{r.santri.kelas}</td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums">{r.totalSetoran}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {r.santri.lastSetoranSummary || 'Belum ada setoran'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => openModalForSantri(r.santri.id)}
                        className="text-xs font-semibold text-slate-900 hover:text-amber-700 cursor-pointer"
                      >
                        + Input Nilai
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportSantri(r.santri)}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Laporan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'riwayat' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['ALL', 'Ziyadah', 'Murajaah', 'Tasmi'] as const).map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setFilterJenis(j)}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                      filterJenis === j ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {j === 'ALL' ? 'Semua' : j}
                  </button>
                ))}
              </div>
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono"
              />
              {filterMonth && (
                <button
                  type="button"
                  onClick={() => setFilterMonth('')}
                  className="text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Semua Bulan
                </button>
              )}
            </div>
            <div className="relative w-full lg:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari santri atau surah..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Mobile Card List (HP) */}
          <div className="md:hidden divide-y divide-slate-200">
            {filteredSetoran.map((s) => (
              <div key={s.id} className="p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{s.santriNama}</p>
                  <span className="text-xs font-semibold text-emerald-700 shrink-0">{s.predikat}</span>
                </div>
                <p className="text-xs text-slate-700">
                  Juz {s.juz} · {s.surah} ({s.ayatMulai}–{s.ayatSelesai}) · {s.jenis} · {s.jumlahBaris} baris
                </p>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono tabular-nums">{formatTanggal(s.tanggal)}</span>
                  {(isAdminPreview || s.guruUid === userUid) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSetoran(s)}
                      className="text-red-600 font-medium cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (Laptop) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">Tanggal</th>
                  <th className="py-3 px-4 font-medium">Santri</th>
                  <th className="py-3 px-4 font-medium">Jenis</th>
                  <th className="py-3 px-4 font-medium">Juz &amp; Surah</th>
                  <th className="py-3 px-4 font-medium">Ayat</th>
                  <th className="py-3 px-4 font-medium text-right">Baris</th>
                  <th className="py-3 px-4 font-medium">Predikat</th>
                  <th className="py-3 px-4 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredSetoran.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      {formatTanggal(s.tanggal)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {s.santriNama}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{s.jenis}</td>
                    <td className="py-3 px-4 whitespace-nowrap">Juz {s.juz} · {s.surah}</td>
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      {s.ayatMulai}–{s.ayatSelesai}
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums">{s.jumlahBaris}</td>
                    <td className="py-3 px-4 font-semibold text-emerald-700 whitespace-nowrap">
                      {s.predikat}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {(isAdminPreview || s.guruUid === userUid) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSetoran(s)}
                          aria-label="Hapus setoran"
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'laporan' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5 sm:space-y-6 print-container">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Rekap Hafalan &amp; Capaian Halaqoh — {activeHalaqohs.join(', ')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekapitulasi otomatis Ziyadah, Muraja&apos;ah, Tasmi&apos;, akumulasi baris, serta ringkasan infaq santri binaan.
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `rekap_hafalan_${activeHalaqohs[0] ?? 'rtaj'}.csv`,
                    ['ID Santri', 'Nama', 'Kelas', 'Ziyadah', 'Murajaah', 'Tasmi', 'Total Setoran', 'Total Baris', 'Capaian Terakhir', 'Total Infaq Terverifikasi'],
                    rekapPerSantri.map((r) => [
                      r.santri.id,
                      r.santri.nama,
                      r.santri.kelas,
                      r.ziyadah,
                      r.murajaah,
                      r.tasmi,
                      r.totalSetoran,
                      r.totalBaris,
                      r.santri.lastSetoranSummary || '-',
                      r.totalInfaq,
                    ]),
                  )
                }
                className="inline-flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Rekap
              </button>
            </div>
          </div>

          {/* Mobile Card List (HP) */}
          <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {rekapPerSantri.map((r) => (
              <div key={r.santri.id} className="p-3.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{r.santri.nama}</p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {r.santri.id} · {r.santri.kelas}
                    </p>
                  </div>
                  <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {r.totalBaris} baris
                  </p>
                </div>
                <p className="text-xs text-slate-600 tabular-nums">
                  {r.ziyadah} Ziyadah · {r.murajaah} Muraja&apos;ah · {r.tasmi} Tasmi&apos;
                </p>
                <p className="text-xs text-slate-500">
                  Terakhir: {r.santri.lastSetoranSummary || '-'}
                </p>
              </div>
            ))}
          </div>

          {/* Desktop Table (Laptop) */}
          <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">ID</th>
                  <th className="py-3 px-4 font-medium">Nama Santri</th>
                  <th className="py-3 px-4 font-medium">Kelas</th>
                  <th className="py-3 px-4 font-medium text-right">Ziyadah</th>
                  <th className="py-3 px-4 font-medium text-right">Muraja&apos;ah</th>
                  <th className="py-3 px-4 font-medium text-right">Tasmi&apos;</th>
                  <th className="py-3 px-4 font-medium text-right">Baris</th>
                  <th className="py-3 px-4 font-medium">Capaian Terakhir</th>
                  <th className="py-3 px-4 font-medium text-right">Infaq ACC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rekapPerSantri.map((r) => (
                  <tr key={r.santri.id}>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{r.santri.id}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{r.santri.nama}</td>
                    <td className="py-2.5 px-4 text-slate-600">{r.santri.kelas}</td>
                    <td className="py-2.5 px-4 font-mono text-right tabular-nums">{r.ziyadah}</td>
                    <td className="py-2.5 px-4 font-mono text-right tabular-nums">{r.murajaah}</td>
                    <td className="py-2.5 px-4 font-mono text-right tabular-nums">{r.tasmi}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-right tabular-nums">{r.totalBaris}</td>
                    <td className="py-2.5 px-4 text-slate-600">{r.santri.lastSetoranSummary || '-'}</td>
                    <td className="py-2.5 px-4 font-mono text-right tabular-nums">
                      {formatRupiah(r.totalInfaq)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Catat Setoran */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Catat Setoran Hafalan Santri
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSetoran} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Santri Binaan</label>
                <select
                  value={formSantriId}
                  onChange={(e) => setFormSantriId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {santriList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} ({s.id} · {s.kelas})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={formTanggal}
                    onChange={(e) => setFormTanggal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Setoran</label>
                  <select
                    value={formJenis}
                    onChange={(e) => setFormJenis(e.target.value as SetoranJenis)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="Ziyadah">Ziyadah (Hafalan Baru)</option>
                    <option value="Murajaah">Muraja&apos;ah (Pengulangan)</option>
                    <option value="Tasmi">Tasmi&apos; (Ujian)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Juz (1–30)</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={formJuz}
                    onChange={(e) => setFormJuz(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Surah</label>
                  <input
                    type="text"
                    list="rtaj-surah-list"
                    value={formSurah}
                    onChange={(e) => setFormSurah(e.target.value)}
                    placeholder="Contoh: An-Naba"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <datalist id="rtaj-surah-list">
                    {SURAH_SUGGESTIONS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ayat Mulai</label>
                  <input
                    type="number"
                    min={1}
                    max={286}
                    value={formAyatMulai}
                    onChange={(e) => setFormAyatMulai(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ayat Selesai</label>
                  <input
                    type="number"
                    min={1}
                    max={286}
                    value={formAyatSelesai}
                    onChange={(e) => setFormAyatSelesai(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Baris</label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={formBaris}
                    onChange={(e) => setFormBaris(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Predikat / Nilai</label>
                <select
                  value={formPredikat}
                  onChange={(e) => setFormPredikat(e.target.value as SetoranPredikat)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {PREDIKAT_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan Ustadz / Ustadzah</label>
                <textarea
                  rows={2}
                  value={formCatatan}
                  onChange={(e) => setFormCatatan(e.target.value)}
                  placeholder="Catatan tajwid, makhraj, atau kelancaran..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              {formError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Setoran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SantriReportModal
        santri={reportSantri}
        infaqList={reportSantri ? infaqList.filter((i) => i.santriId === reportSantri.id) : []}
        setoranList={reportSantri ? setoranList.filter((s) => s.santriId === reportSantri.id) : []}
        onClose={() => setReportSantri(null)}
      />
    </AppShell>
  );
};
