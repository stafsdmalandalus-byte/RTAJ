import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  ImagePlus,
  Printer,
  Receipt,
  Search,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {
  InfaqKategori,
  InfaqMetode,
  InfaqTransaction,
  Santri,
  SetoranRecord,
} from '../types/domain';
import {
  createInfaqTransaction,
  listRecordsForSantriBatch,
} from '../services/firestoreService';
import {
  compressReceiptImage,
  downloadCsv,
  formatBulan,
  formatRupiah,
  formatTanggal,
  generateReceiptNumber,
  getCurrentMonthIso,
  getTodayIso,
} from '../lib/format';
import { AppShell, type NavItem } from './AppShell';
import { ReceiptModal, SantriReportModal } from './ReceiptAndReportModal';

interface WaliDashboardProps {
  userUid: string;
  userName: string;
  userEmail: string;
  santri: Santri | null;
  isAdminPreview?: boolean;
  previewAllSantri?: Santri[];
  onPreviewRoleChange?: (role: 'admin' | 'guru' | 'wali') => void;
  onSignOut: () => void;
}

export const WaliDashboard: React.FC<WaliDashboardProps> = ({
  userName,
  userEmail,
  santri,
  isAdminPreview = false,
  previewAllSantri = [],
  onPreviewRoleChange,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState('ringkasan');
  const [selectedSantriId, setSelectedSantriId] = useState<string>(santri?.id ?? '');
  const [infaqList, setInfaqList] = useState<InfaqTransaction[]>([]);
  const [setoranList, setSetoranList] = useState<SetoranRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Filters
  const [setoranJenisFilter, setSetoranJenisFilter] = useState<string>('ALL');
  const [setoranSearch, setSetoranSearch] = useState('');
  const [reportMonth, setReportMonth] = useState<string>('');

  // Modals
  const [receiptTx, setReceiptTx] = useState<InfaqTransaction | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  // Lapor Pembayaran Infaq Modal (Wali Path 1)
  const [laporOpen, setLaporOpen] = useState(false);
  const [lBulan, setLBulan] = useState(getCurrentMonthIso());
  const [lTanggal, setLTanggal] = useState(getTodayIso());
  const [lNominal, setLNominal] = useState(150000);
  const [lKategori, setLKategori] = useState<InfaqKategori>('Infaq Bulanan');
  const [lMetode, setLMetode] = useState<InfaqMetode>('Transfer Bank');
  const [lKeterangan, setLKeterangan] = useState('');
  const [lBuktiUrl, setLBuktiUrl] = useState('');
  const [lBuktiName, setLBuktiName] = useState('');
  const [lError, setLError] = useState<string | null>(null);
  const [lSaving, setLSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const previewList = useMemo(
    () => (isAdminPreview ? previewAllSantri.slice(0, 30) : santri ? [santri] : []),
    [isAdminPreview, previewAllSantri, santri],
  );

  const activeSantri = useMemo(() => {
    if (isAdminPreview) {
      return previewList.find((s) => s.id === selectedSantriId) ?? previewList[0] ?? null;
    }
    return santri;
  }, [isAdminPreview, previewList, santri, selectedSantriId]);

  useEffect(() => {
    if (isAdminPreview && !selectedSantriId && previewList.length > 0) {
      setSelectedSantriId(previewList[0].id);
    }
  }, [isAdminPreview, previewList, selectedSantriId]);

  const loadWaliData = useCallback(async () => {
    if (!activeSantri) {
      setInfaqList([]);
      setSetoranList([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { infaq, setoran } = await listRecordsForSantriBatch([activeSantri.id]);
      setInfaqList(infaq);
      setSetoranList(setoran);
    } finally {
      setLoading(false);
    }
  }, [activeSantri]);

  useEffect(() => {
    void loadWaliData();
  }, [loadWaliData]);

  const approvedInfaq = useMemo(
    () => infaqList.filter((tx) => tx.status === 'LUNAS' || tx.status === 'SEBAGIAN'),
    [infaqList],
  );
  const pendingInfaq = useMemo(
    () => infaqList.filter((tx) => tx.status === 'MENUNGGU_VERIFIKASI'),
    [infaqList],
  );

  const currentMonth = getCurrentMonthIso();
  const currentMonthPaid = useMemo(
    () =>
      approvedInfaq
        .filter((tx) => tx.bulan === currentMonth)
        .reduce((sum, tx) => sum + tx.nominal, 0),
    [approvedInfaq, currentMonth],
  );

  const hafalanSummary = useMemo(() => {
    const ziyadah = setoranList.filter((s) => s.jenis === 'Ziyadah');
    const murajaah = setoranList.filter((s) => s.jenis === 'Murajaah');
    const tasmi = setoranList.filter((s) => s.jenis === 'Tasmi');
    const totalBaris = setoranList.reduce((sum, s) => sum + (s.jumlahBaris || 0), 0);
    const mumtazCount = setoranList.filter((s) => s.predikat === 'Mumtaz').length;
    return {
      ziyadahCount: ziyadah.length,
      murajaahCount: murajaah.length,
      tasmiCount: tasmi.length,
      totalBaris,
      mumtazCount,
      latest: setoranList[0] ?? null,
    };
  }, [setoranList]);

  const filteredSetoran = useMemo(() => {
    return setoranList.filter((s) => {
      if (setoranJenisFilter !== 'ALL' && s.jenis !== setoranJenisFilter) return false;
      if (
        setoranSearch.trim() &&
        !s.surah.toLowerCase().includes(setoranSearch.trim().toLowerCase()) &&
        !s.catatanGuru.toLowerCase().includes(setoranSearch.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [setoranJenisFilter, setoranSearch, setoranList]);

  const openLaporModal = () => {
    if (!activeSantri) return;
    setLBulan(getCurrentMonthIso());
    setLTanggal(getTodayIso());
    setLNominal(activeSantri.nominalInfaq > 0 ? activeSantri.nominalInfaq : 150000);
    setLKategori('Infaq Bulanan');
    setLMetode('Transfer Bank');
    setLKeterangan('');
    setLBuktiUrl('');
    setLBuktiName('');
    setLError(null);
    setLaporOpen(true);
  };

  const handleBuktiFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLError(null);
    setCompressing(true);
    try {
      const compressed = await compressReceiptImage(file);
      setLBuktiUrl(compressed);
      setLBuktiName(file.name);
    } catch (err) {
      setLError(err instanceof Error ? err.message : 'Gagal memproses gambar bukti.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmitLaporInfaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSantri) return;
    setLError(null);

    if (lNominal <= 0) {
      setLError('Nominal infaq harus lebih dari Rp 0.');
      return;
    }
    if (!lBuktiUrl) {
      setLError('Unggah foto/gambar bukti transfer atau struk pembayaran terlebih dahulu.');
      return;
    }

    setLSaving(true);
    try {
      await createInfaqTransaction({
        santri: activeSantri,
        bulan: lBulan,
        tanggalBayar: lTanggal,
        nominal: Number(lNominal),
        kategori: lKategori,
        metode: lMetode,
        status: 'MENUNGGU_VERIFIKASI',
        sumber: 'WALI',
        buktiUrl: lBuktiUrl,
        nomorKuitansi: generateReceiptNumber(activeSantri.id, lBulan),
        keterangan: lKeterangan || 'Laporan pembayaran dari Wali Santri',
        recordedByName: userName,
      });
      setLaporOpen(false);
      setBannerMessage(
        'Laporan pembayaran infaq & bukti kirim berhasil dikirim. Menunggu peninjauan dan ACC dari Admin.',
      );
      await loadWaliData();
    } catch (err) {
      setLError(err instanceof Error ? err.message : 'Gagal mengirim laporan infaq.');
    } finally {
      setLSaving(false);
    }
  };

  const renderStatusText = (status: InfaqTransaction['status']) => {
    if (status === 'LUNAS') return <span className="font-semibold text-emerald-700">Lunas (ACC)</span>;
    if (status === 'SEBAGIAN') return <span className="font-semibold text-amber-700">Sebagian (ACC)</span>;
    if (status === 'DITOLAK') return <span className="font-semibold text-red-700">Ditolak</span>;
    return <span className="font-semibold text-amber-700">Menunggu ACC Admin</span>;
  };

  const navItems: NavItem[] = [
    { id: 'ringkasan', label: 'Ringkasan Anak', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'infaq', label: 'Transaksi Infaq', icon: <Wallet className="w-4 h-4" /> },
    { id: 'setoran', label: 'Rekap & Setoran Hafalan', icon: <FileText className="w-4 h-4" /> },
    { id: 'laporan', label: 'Laporan Resmi Anak', icon: <Printer className="w-4 h-4" /> },
  ];

  const tabTitles: Record<string, string> = {
    ringkasan: 'Wali / Ringkasan Anak',
    infaq: 'Wali / Transaksi Infaq',
    setoran: 'Wali / Rekap Hafalan',
    laporan: 'Wali / Laporan Resmi',
  };

  return (
    <AppShell
      role={isAdminPreview ? 'admin' : 'wali'}
      effectiveRole="wali"
      onPreviewRoleChange={onPreviewRoleChange}
      userName={userName}
      userEmail={userEmail}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      breadcrumbTitle={tabTitles[activeTab] ?? 'Portal Wali Santri'}
      onRefresh={loadWaliData}
      refreshing={loading}
      onSignOut={onSignOut}
      primaryAction={
        !isAdminPreview && activeTab !== 'laporan' ? (
          <button
            type="button"
            onClick={openLaporModal}
            disabled={!activeSantri}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Lapor Infaq</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            disabled={!activeSantri}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Laporan</span>
          </button>
        )
      }
    >
      {isAdminPreview && (
        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-amber-900">Mode Pratinjau Wali Santri (Admin)</p>
            <p className="text-xs text-amber-800 mt-0.5">
              Pilih santri untuk melihat portal transaksi infaq dan rekap hafalan sebagaimana dilihat oleh Wali Santri tersebut.
            </p>
          </div>
          {previewList.length > 0 && (
            <select
              value={selectedSantriId}
              onChange={(e) => setSelectedSantriId(e.target.value)}
              className="px-3 py-2 bg-white border border-amber-300 rounded-lg text-xs font-medium text-slate-900 w-full sm:w-auto"
            >
              {previewList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} · {s.nama} ({s.halaqoh})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {bannerMessage && (
        <div className="mb-5 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center justify-between gap-4 text-xs text-emerald-900">
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      ) : !activeSantri ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
          Profil santri tidak ditemukan. Silakan hubungi Admin Rumah Tahfidz Al Jazary.
        </div>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {/* Identity Strip (Clean info only, no duplicate action button) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700 tabular-nums">
                {activeSantri.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeSantri.halaqoh}</span>
              <span aria-hidden="true">·</span>
              <span>{activeSantri.kelas}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  activeSantri.statusAktif === 'AKTIF'
                    ? 'font-medium text-emerald-700'
                    : 'font-medium text-slate-500'
                }
              >
                Status: {activeSantri.statusAktif}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 mt-1">
              {activeSantri.nama}
            </h2>
          </div>

          {activeTab === 'ringkasan' && (
            <div className="space-y-5 sm:space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Infaq Bulan {formatBulan(currentMonth)}</p>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                    {formatRupiah(currentMonthPaid)}
                  </p>
                  <p className="text-xs mt-1 text-slate-600">
                    {activeSantri.nominalInfaq > 0 ? (
                      currentMonthPaid >= activeSantri.nominalInfaq ? (
                        <span className="font-medium text-emerald-700">
                          Lunas (Target {formatRupiah(activeSantri.nominalInfaq)})
                        </span>
                      ) : (
                        <span className="font-medium text-amber-700">
                          Target {formatRupiah(activeSantri.nominalInfaq)}
                        </span>
                      )
                    ) : (
                      'Kategori Sukarela'
                    )}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Akumulasi Infaq ACC</p>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                    {formatRupiah(approvedInfaq.reduce((s, t) => s + t.nominal, 0))}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {approvedInfaq.length} disetujui · {pendingInfaq.length} menunggu ACC
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Rekap Setoran Hafalan</p>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                    {setoranList.length} Kali
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {hafalanSummary.ziyadahCount} Ziyadah · {hafalanSummary.murajaahCount} Muraja&apos;ah · {hafalanSummary.tasmiCount} Tasmi&apos;
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Capaian Setoran Terakhir</p>
                  <p className="text-sm font-semibold text-slate-900 mt-1.5 line-clamp-2">
                    {hafalanSummary.latest
                      ? `Juz ${hafalanSummary.latest.juz} · ${hafalanSummary.latest.surah} (${hafalanSummary.latest.ayatMulai}–${hafalanSummary.latest.ayatSelesai})`
                      : 'Belum ada setoran'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {hafalanSummary.latest
                      ? `${hafalanSummary.latest.predikat} · Total ${hafalanSummary.totalBaris} baris`
                      : 'Menunggu input guru halaqoh'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Transaksi Infaq Terbaru
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('infaq')}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
                    >
                      Lihat Semua
                    </button>
                  </div>
                  {infaqList.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500">
                      Belum ada riwayat transaksi infaq untuk {activeSantri.nama}.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {infaqList.slice(0, 5).map((tx) => (
                        <div key={tx.id} className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {formatBulan(tx.bulan)} · {tx.kategori}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                              {formatTanggal(tx.tanggalBayar)} · {tx.metode} · {renderStatusText(tx.status)}
                            </p>
                            {tx.catatanAdmin && (
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                Catatan Admin: {tx.catatanAdmin}
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                              {formatRupiah(tx.nominal)}
                            </p>
                            <button
                              type="button"
                              onClick={() => setReceiptTx(tx)}
                              className="text-xs font-medium text-amber-700 hover:text-amber-800 cursor-pointer mt-0.5"
                            >
                              {tx.status === 'LUNAS' || tx.status === 'SEBAGIAN'
                                ? 'Nota / Kuitansi'
                                : 'Lihat Bukti'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Setoran Hafalan Terbaru
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('setoran')}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
                    >
                      Lihat Rekap
                    </button>
                  </div>
                  {setoranList.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500">
                      Belum ada catatan setoran hafalan untuk {activeSantri.nama}.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {setoranList.slice(0, 5).map((s) => (
                        <div key={s.id} className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900">
                              Juz {s.juz} · {s.surah} ({s.ayatMulai}–{s.ayatSelesai})
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {formatTanggal(s.tanggal)} · {s.jenis} · {s.jumlahBaris} baris · {s.guruNama}
                            </p>
                            {s.catatanGuru && (
                              <p className="text-xs text-slate-600 mt-1 italic">
                                &ldquo;{s.catatanGuru}&rdquo;
                              </p>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-emerald-700 shrink-0">
                            {s.predikat}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'infaq' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Riwayat Transaksi Infaq — {activeSantri.nama}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Menampilkan pencatatan langsung Admin serta laporan pembayaran yang Anda kirimkan melalui tombol Lapor Infaq di atas.
                </p>
              </div>

              {infaqList.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Belum ada catatan transaksi infaq untuk {activeSantri.nama}.
                </div>
              ) : (
                <>
                  {/* Mobile Card List (HP) */}
                  <div className="md:hidden divide-y divide-slate-200">
                    {infaqList.map((tx) => (
                      <div key={tx.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {formatBulan(tx.bulan)}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {formatTanggal(tx.tanggalBayar)} · {tx.nomorKuitansi}
                            </p>
                          </div>
                          <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {formatRupiah(tx.nominal)}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600">
                            {tx.metode} · {tx.sumber === 'WALI' ? 'Lapor Wali' : 'Input Admin'}
                          </span>
                          {renderStatusText(tx.status)}
                        </div>
                        {tx.catatanAdmin && (
                          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            Catatan Admin: {tx.catatanAdmin}
                          </p>
                        )}
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setReceiptTx(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-900 hover:bg-slate-50 cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            {tx.status === 'LUNAS' || tx.status === 'SEBAGIAN'
                              ? 'Lihat Nota / Kuitansi'
                              : 'Lihat Detail Bukti'}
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
                          <th className="py-3 px-4 font-medium">Tanggal</th>
                          <th className="py-3 px-4 font-medium">Periode</th>
                          <th className="py-3 px-4 font-medium">No. Kuitansi</th>
                          <th className="py-3 px-4 font-medium">Metode &amp; Sumber</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">Nominal</th>
                          <th className="py-3 px-4 font-medium text-right">Bukti / Nota</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {infaqList.map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                              {formatTanggal(tx.tanggalBayar)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">{formatBulan(tx.bulan)}</td>
                            <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                              {tx.nomorKuitansi}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {tx.metode} · {tx.sumber === 'WALI' ? 'Lapor Wali' : 'Input Admin'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {renderStatusText(tx.status)}
                              {tx.catatanAdmin && (
                                <p className="text-[11px] text-slate-500 font-normal mt-0.5">
                                  {tx.catatanAdmin}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold text-right tabular-nums whitespace-nowrap">
                              {formatRupiah(tx.nominal)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setReceiptTx(tx)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:text-amber-700 cursor-pointer"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                {tx.status === 'LUNAS' || tx.status === 'SEBAGIAN'
                                  ? 'Nota'
                                  : 'Detail'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'setoran' && (
            <div className="space-y-4">
              {/* Rekap Hafalan Breakdown */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Ziyadah (Hafalan Baru)</p>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {hafalanSummary.ziyadahCount} Kali
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Muraja&apos;ah</p>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {hafalanSummary.murajaahCount} Kali
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Tasmi&apos; (Ujian)</p>
                  <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {hafalanSummary.tasmiCount} Kali
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Total Baris &amp; Mumtaz</p>
                  <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums mt-1">
                    {hafalanSummary.totalBaris} Baris
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {hafalanSummary.mumtazCount} predikat Mumtaz
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                    {(['ALL', 'Ziyadah', 'Murajaah', 'Tasmi'] as const).map((jenis) => (
                      <button
                        key={jenis}
                        type="button"
                        onClick={() => setSetoranJenisFilter(jenis)}
                        className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          setoranJenisFilter === jenis
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {jenis === 'ALL' ? 'Semua' : jenis}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full lg:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari surah atau catatan..."
                      value={setoranSearch}
                      onChange={(e) => setSetoranSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                {filteredSetoran.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada catatan setoran hafalan yang sesuai filter.
                  </div>
                ) : (
                  <>
                    {/* Mobile Card List (HP) */}
                    <div className="md:hidden divide-y divide-slate-200">
                      {filteredSetoran.map((s) => (
                        <div key={s.id} className="p-4 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-900">
                              Juz {s.juz} · {s.surah} ({s.ayatMulai}–{s.ayatSelesai})
                            </p>
                            <span className="text-xs font-semibold text-emerald-700 shrink-0">
                              {s.predikat}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {formatTanggal(s.tanggal)} · {s.jenis} · {s.jumlahBaris} baris
                          </p>
                          <p className="text-xs text-slate-700">
                            Guru: <span className="font-medium">{s.guruNama}</span>
                            {s.catatanGuru ? ` · "${s.catatanGuru}"` : ''}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table (Laptop) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4 font-medium">Tanggal</th>
                            <th className="py-3 px-4 font-medium">Jenis</th>
                            <th className="py-3 px-4 font-medium">Juz &amp; Surah</th>
                            <th className="py-3 px-4 font-medium">Ayat</th>
                            <th className="py-3 px-4 font-medium text-right">Baris</th>
                            <th className="py-3 px-4 font-medium">Predikat</th>
                            <th className="py-3 px-4 font-medium">Guru &amp; Catatan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {filteredSetoran.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                                {formatTanggal(s.tanggal)}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap font-medium">{s.jenis}</td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                Juz {s.juz} · {s.surah}
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                                {s.ayatMulai}–{s.ayatSelesai}
                              </td>
                              <td className="py-3 px-4 font-mono text-right tabular-nums">
                                {s.jumlahBaris}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap font-semibold text-emerald-700">
                                {s.predikat}
                              </td>
                              <td className="py-3 px-4 text-slate-600">
                                <span className="font-medium text-slate-800">{s.guruNama}</span>
                                {s.catatanGuru ? ` · ${s.catatanGuru}` : ''}
                              </td>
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

          {activeTab === 'laporan' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Laporan Resmi Infaq &amp; Hafalan Santri
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Pilih periode bulan atau tampilkan keseluruhan riwayat untuk dicetak atau disimpan sebagai PDF dan CSV.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                  {reportMonth && (
                    <button
                      type="button"
                      onClick={() => setReportMonth('')}
                      className="px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Semua Periode
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `laporan_infaq_${activeSantri.id}.csv`,
                      ['ID Santri', 'Nama', 'Tanggal', 'Bulan', 'Kuitansi', 'Metode', 'Status', 'Nominal'],
                      approvedInfaq.map((t) => [
                        t.santriId,
                        t.santriNama,
                        t.tanggalBayar,
                        t.bulan,
                        t.nomorKuitansi,
                        t.metode,
                        t.status,
                        t.nominal,
                      ]),
                    )
                  }
                  disabled={approvedInfaq.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh CSV Infaq
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `laporan_setoran_${activeSantri.id}.csv`,
                      ['ID Santri', 'Nama', 'Tanggal', 'Jenis', 'Juz', 'Surah', 'Ayat Mulai', 'Ayat Selesai', 'Baris', 'Predikat', 'Catatan'],
                      setoranList.map((s) => [
                        s.santriId,
                        s.santriNama,
                        s.tanggal,
                        s.jenis,
                        s.juz,
                        s.surah,
                        s.ayatMulai,
                        s.ayatSelesai,
                        s.jumlahBaris,
                        s.predikat,
                        s.catatanGuru,
                      ]),
                    )
                  }
                  disabled={setoranList.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh CSV Setoran
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Lapor Pembayaran Infaq & Unggah Bukti */}
      {laporOpen && activeSantri && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Lapor Pembayaran Infaq Santri
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {activeSantri.nama} ({activeSantri.id} · {activeSantri.halaqoh})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLaporOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitLaporInfaq} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Untuk Bulan
                  </label>
                  <input
                    type="month"
                    value={lBulan}
                    onChange={(e) => setLBulan(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Kirim
                  </label>
                  <input
                    type="date"
                    value={lTanggal}
                    onChange={(e) => setLTanggal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal Transfer (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={lNominal}
                    onChange={(e) => setLNominal(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori Infaq
                  </label>
                  <select
                    value={lKategori}
                    onChange={(e) => setLKategori(e.target.value as InfaqKategori)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="Infaq Bulanan">Infaq Bulanan</option>
                    <option value="Infaq Sukarela">Infaq Sukarela</option>
                    <option value="Pendaftaran">Pendaftaran</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  value={lMetode}
                  onChange={(e) => setLMetode(e.target.value as InfaqMetode)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="Transfer Bank">Transfer Bank</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Tunai">Tunai</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Foto Bukti Kirim / Struk Transfer
                </label>
                <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer text-center">
                  <ImagePlus className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="truncate">
                    {compressing
                      ? 'Mengompres gambar...'
                      : lBuktiName
                        ? `Terpilih: ${lBuktiName}`
                        : 'Pilih Foto Bukti Pembayaran (JPG/PNG)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleBuktiFileChange}
                    className="sr-only"
                  />
                </label>
                {lBuktiUrl && (
                  <div className="mt-2 p-2 border border-slate-200 rounded-lg bg-slate-50">
                    <img
                      src={lBuktiUrl}
                      alt="Pratinjau bukti kirim"
                      className="max-h-40 w-auto mx-auto rounded object-contain"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={lKeterangan}
                  onChange={(e) => setLKeterangan(e.target.value)}
                  placeholder="Misal: Transfer dari rekening a.n. Bapak..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              {lError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {lError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLaporOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={lSaving || compressing}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  {lSaving ? 'Mengirim...' : 'Kirim Laporan ke Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReceiptModal
        transaction={receiptTx}
        santriNoWa={activeSantri?.noWa ?? ''}
        onClose={() => setReceiptTx(null)}
      />
      <SantriReportModal
        santri={reportOpen ? activeSantri : null}
        infaqList={infaqList}
        setoranList={setoranList}
        periodeBulan={reportMonth || undefined}
        onClose={() => setReportOpen(false)}
      />
    </AppShell>
  );
};
