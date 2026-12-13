import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  KeyRound,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Search,
  Shield,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  InfaqKategori,
  InfaqMetode,
  InfaqStatus,
  InfaqTransaction,
  Santri,
  SetoranJenis,
  SetoranPredikat,
  SetoranRecord,
  StaffAssignment,
  StatusAktif,
  SystemMeta,
} from '../types/domain';
import {
  createInfaqTransaction,
  createSetoranRecord,
  deleteInfaqTransaction,
  deleteSantriRecord,
  deleteSetoranRecord,
  deleteStaffAssignment,
  getSystemMeta,
  importSantriFromCsv,
  listAllInfaqForAdmin,
  listAllSantriForAdmin,
  listAllSetoranForAdmin,
  listStaffAssignments,
  resetGuruPasswordToDefault,
  resetSantriPasswordToDefault,
  reviewInfaqSubmission,
  saveSantri,
  saveStaffAssignment,
} from '../services/firestoreService';
import { fetchBundledSantriCsv } from '../lib/csvSantriData';
import {
  buildWhatsAppNotaText,
  buildWhatsAppNotaUrl,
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
import { GuruDashboard } from './GuruDashboard';
import { WaliDashboard } from './WaliDashboard';

interface AdminDashboardProps {
  userUid: string;
  userName: string;
  userEmail: string;
  onSignOut: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  userUid,
  userName,
  userEmail,
  onSignOut,
}) => {
  const [previewRole, setPreviewRole] = useState<'admin' | 'guru' | 'wali'>('admin');
  const [activeTab, setActiveTab] = useState('ringkasan');

  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [infaqList, setInfaqList] = useState<InfaqTransaction[]>([]);
  const [setoranList, setSetoranList] = useState<SetoranRecord[]>([]);
  const [staffList, setStaffList] = useState<StaffAssignment[]>([]);
  const [systemMeta, setSystemMeta] = useState<SystemMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [importingCsv, setImportingCsv] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterHalaqoh, setFilterHalaqoh] = useState('ALL');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterMonth, setFilterMonth] = useState(getCurrentMonthIso());
  const [santriPage, setSantriPage] = useState(1);
  const [setoranSubView, setSetoranSubView] = useState<'riwayat' | 'rekap'>('rekap');

  // Modals
  const [receiptTx, setReceiptTx] = useState<InfaqTransaction | null>(null);
  const [reportSantri, setReportSantri] = useState<Santri | null>(null);

  // Review / ACC Bukti Modal State
  const [reviewTx, setReviewTx] = useState<InfaqTransaction | null>(null);
  const [reviewNominal, setReviewNominal] = useState(0);
  const [reviewCatatan, setReviewCatatan] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);

  // Reset Password Confirmation State
  const [resetTarget, setResetTarget] = useState<
    | { kind: 'santri'; data: Santri }
    | { kind: 'guru'; data: StaffAssignment }
    | null
  >(null);
  const [resetSaving, setResetSaving] = useState(false);

  // Santri Modal State
  const [santriModalOpen, setSantriModalOpen] = useState(false);
  const [editingSantri, setEditingSantri] = useState<Santri | null>(null);
  const [sFormId, setSFormId] = useState('');
  const [sFormNama, setSFormNama] = useState('');
  const [sFormWa, setSFormWa] = useState('');
  const [sFormHalaqoh, setSFormHalaqoh] = useState('');
  const [sFormKelas, setSFormKelas] = useState('Idad Tahfizh');
  const [sFormNominal, setSFormNominal] = useState(150000);
  const [sFormStatus, setSFormStatus] = useState<StatusAktif>('AKTIF');
  const [sFormSaving, setSFormSaving] = useState(false);

  // Infaq Modal State (Admin Direct Input)
  const [infaqModalOpen, setInfaqModalOpen] = useState(false);
  const [iFormSantriSearch, setIFormSantriSearch] = useState('');
  const [iFormSantriId, setIFormSantriId] = useState('');
  const [iFormBulan, setIFormBulan] = useState(getCurrentMonthIso());
  const [iFormTanggal, setIFormTanggal] = useState(getTodayIso());
  const [iFormNominal, setIFormNominal] = useState(150000);
  const [iFormKategori, setIFormKategori] = useState<InfaqKategori>('Infaq Bulanan');
  const [iFormMetode, setIFormMetode] = useState<InfaqMetode>('Tunai');
  const [iFormStatus, setIFormStatus] = useState<InfaqStatus>('LUNAS');
  const [iFormKeterangan, setIFormKeterangan] = useState('');
  const [iFormSaving, setIFormSaving] = useState(false);

  // Setoran Modal State
  const [setoranModalOpen, setSetoranModalOpen] = useState(false);
  const [stFormSantriId, setStFormSantriId] = useState('');
  const [stFormTanggal, setStFormTanggal] = useState(getTodayIso());
  const [stFormJenis, setStFormJenis] = useState<SetoranJenis>('Ziyadah');
  const [stFormJuz, setStFormJuz] = useState(30);
  const [stFormSurah, setStFormSurah] = useState('An-Naba');
  const [stFormAyatMulai, setStFormAyatMulai] = useState(1);
  const [stFormAyatSelesai, setStFormAyatSelesai] = useState(10);
  const [stFormBaris, setStFormBaris] = useState(8);
  const [stFormPredikat, setStFormPredikat] = useState<SetoranPredikat>('Mumtaz');
  const [stFormCatatan, setStFormCatatan] = useState('');
  const [stFormSaving, setStFormSaving] = useState(false);

  // Staff Modal State
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffAssignment | null>(null);
  const [gFormName, setGFormName] = useState('');
  const [gFormHalaqohs, setGFormHalaqohs] = useState<string[]>([]);
  const [gFormStatus, setGFormStatus] = useState<StatusAktif>('AKTIF');
  const [gFormSaving, setGFormSaving] = useState(false);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [santriData, infaqData, setoranData, staffData, meta] = await Promise.all([
        listAllSantriForAdmin(),
        listAllInfaqForAdmin(),
        listAllSetoranForAdmin(),
        listStaffAssignments(),
        getSystemMeta(),
      ]);
      setSantriList(santriData);
      setInfaqList(infaqData);
      setSetoranList(setoranData);
      setStaffList(staffData);
      setSystemMeta(meta);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  const santriMap = useMemo(() => {
    const map = new Map<string, Santri>();
    for (const s of santriList) map.set(s.id, s);
    return map;
  }, [santriList]);

  const halaqohOptions = useMemo(
    () => Array.from(new Set(santriList.map((s) => s.halaqoh))).sort((a, b) => a.localeCompare(b, 'id')),
    [santriList],
  );

  const kelasOptions = useMemo(
    () => Array.from(new Set(santriList.map((s) => s.kelas))).sort((a, b) => a.localeCompare(b, 'id')),
    [santriList],
  );

  const handleImportCsv = async () => {
    setImportingCsv(true);
    setBannerMessage(null);
    try {
      const parsed = await fetchBundledSantriCsv();
      const { santriCount, guruCount } = await importSantriFromCsv(parsed);
      setBannerMessage(
        `Berhasil mengimpor ${santriCount} data santri dan membuat ${guruCount} akun Guru Halaqoh. Password awal seluruh akun adalah 12345678.`,
      );
      await loadAllData();
    } catch (err) {
      setBannerMessage(err instanceof Error ? err.message : 'Gagal mengimpor data CSV.');
    } finally {
      setImportingCsv(false);
    }
  };

  const handleSeedDemoActivity = async () => {
    if (santriList.length === 0) return;
    setSeedingDemo(true);
    setBannerMessage(null);
    try {
      const targets = santriList.slice(0, 3);
      const month = getCurrentMonthIso();
      const today = getTodayIso();
      for (const s of targets) {
        await createInfaqTransaction({
          santri: s,
          bulan: month,
          tanggalBayar: today,
          nominal: s.nominalInfaq > 0 ? s.nominalInfaq : 150000,
          kategori: 'Infaq Bulanan',
          metode: 'Transfer Bank',
          status: 'LUNAS',
          sumber: 'ADMIN',
          nomorKuitansi: generateReceiptNumber(s.id, month),
          keterangan: 'Pembayaran infaq bulanan terverifikasi',
          recordedByName: userName,
        });
        await createSetoranRecord({
          santri: s,
          tanggal: today,
          jenis: 'Ziyadah',
          juz: 30,
          surah: 'An-Naba',
          ayatMulai: 1,
          ayatSelesai: 15,
          jumlahBaris: 10,
          predikat: 'Mumtaz',
          catatanGuru: 'Makhraj baik dan bacaan lancar.',
          guruNama: s.halaqoh,
        });
      }
      setBannerMessage('Contoh transaksi infaq dan setoran awal berhasil ditambahkan.');
      await loadAllData();
    } finally {
      setSeedingDemo(false);
    }
  };

  // Pending submissions from Wali (kept exclusively in Antrean ACC so no row is duplicated)
  const pendingSubmissions = useMemo(
    () => infaqList.filter((tx) => tx.status === 'MENUNGGU_VERIFIKASI'),
    [infaqList],
  );

  // Approved infaq for metrics & summaries
  const approvedInfaq = useMemo(
    () => infaqList.filter((tx) => tx.status === 'LUNAS' || tx.status === 'SEBAGIAN'),
    [infaqList],
  );

  // Filtered Lists
  const filteredSantri = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return santriList.filter((s) => {
      if (filterHalaqoh !== 'ALL' && s.halaqoh !== filterHalaqoh) return false;
      if (filterKelas !== 'ALL' && s.kelas !== filterKelas) return false;
      if (filterStatus !== 'ALL' && s.statusAktif !== filterStatus) return false;
      if (
        q &&
        !s.nama.toLowerCase().includes(q) &&
        !s.id.toLowerCase().includes(q) &&
        !s.noWa.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filterHalaqoh, filterKelas, filterStatus, santriList, searchTerm]);

  const pageSize = 25;
  const totalSantriPages = Math.max(1, Math.ceil(filteredSantri.length / pageSize));
  const paginatedSantri = useMemo(() => {
    const start = (santriPage - 1) * pageSize;
    return filteredSantri.slice(start, start + pageSize);
  }, [filteredSantri, santriPage]);

  useEffect(() => {
    setSantriPage(1);
  }, [searchTerm, filterHalaqoh, filterKelas, filterStatus]);

  // Processed infaq ledger excludes MENUNGGU_VERIFIKASI so each item lives in exactly one section
  const filteredProcessedInfaq = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return infaqList.filter((tx) => {
      if (tx.status === 'MENUNGGU_VERIFIKASI') return false;
      if (filterMonth && tx.bulan !== filterMonth) return false;
      if (filterHalaqoh !== 'ALL' && tx.halaqoh !== filterHalaqoh) return false;
      if (
        q &&
        !tx.santriNama.toLowerCase().includes(q) &&
        !tx.santriId.toLowerCase().includes(q) &&
        !tx.nomorKuitansi.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filterHalaqoh, filterMonth, infaqList, searchTerm]);

  const filteredApprovedInfaq = useMemo(
    () => filteredProcessedInfaq.filter((tx) => tx.status === 'LUNAS' || tx.status === 'SEBAGIAN'),
    [filteredProcessedInfaq],
  );

  const filteredSetoran = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return setoranList.filter((s) => {
      if (filterMonth && !s.tanggal.startsWith(filterMonth)) return false;
      if (filterHalaqoh !== 'ALL' && s.halaqoh !== filterHalaqoh) return false;
      if (
        q &&
        !s.santriNama.toLowerCase().includes(q) &&
        !s.surah.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [filterHalaqoh, filterMonth, searchTerm, setoranList]);

  // Rekap Hafalan per Santri (scoped to filterHalaqoh & searchTerm)
  const rekapHafalanSantri = useMemo(() => {
    const setoranBySantri = new Map<string, SetoranRecord[]>();
    for (const r of filteredSetoran) {
      const list = setoranBySantri.get(r.santriId) ?? [];
      list.push(r);
      setoranBySantri.set(r.santriId, list);
    }

    return filteredSantri.map((s) => {
      const recs = setoranBySantri.get(s.id) ?? [];
      const ziyadah = recs.filter((r) => r.jenis === 'Ziyadah').length;
      const murajaah = recs.filter((r) => r.jenis === 'Murajaah').length;
      const tasmi = recs.filter((r) => r.jenis === 'Tasmi').length;
      const totalBaris = recs.reduce((sum, r) => sum + (r.jumlahBaris || 0), 0);
      const latest = recs[0] ?? null;
      return {
        santri: s,
        totalSetoran: recs.length,
        ziyadah,
        murajaah,
        tasmi,
        totalBaris,
        latest,
      };
    });
  }, [filteredSantri, filteredSetoran]);

  // Metrics
  const currentMonth = getCurrentMonthIso();
  const activeSantriCount = useMemo(
    () => santriList.filter((s) => s.statusAktif === 'AKTIF').length,
    [santriList],
  );
  const monthInfaqTotal = useMemo(
    () => approvedInfaq.filter((tx) => tx.bulan === currentMonth).reduce((a, b) => a + b.nominal, 0),
    [approvedInfaq, currentMonth],
  );
  const monthSetoranCount = useMemo(
    () => setoranList.filter((s) => s.tanggal.startsWith(currentMonth)).length,
    [currentMonth, setoranList],
  );
  const paidThisMonthIds = useMemo(
    () => new Set(approvedInfaq.filter((tx) => tx.bulan === currentMonth).map((tx) => tx.santriId)),
    [approvedInfaq, currentMonth],
  );

  // Halaqoh summary for report & overview
  const halaqohSummary = useMemo(() => {
    return halaqohOptions.map((h) => {
      const members = santriList.filter((s) => s.halaqoh === h);
      const infaqSum = approvedInfaq
        .filter((tx) => tx.halaqoh === h && (!filterMonth || tx.bulan === filterMonth))
        .reduce((a, b) => a + b.nominal, 0);
      const setoranCount = setoranList.filter(
        (s) => s.halaqoh === h && (!filterMonth || s.tanggal.startsWith(filterMonth)),
      ).length;
      return {
        halaqoh: h,
        santriCount: members.length,
        infaqSum,
        setoranCount,
      };
    });
  }, [approvedInfaq, filterMonth, halaqohOptions, santriList, setoranList]);

  // Open Review Modal
  const openReviewModal = (tx: InfaqTransaction) => {
    setReviewTx(tx);
    setReviewNominal(tx.nominal);
    setReviewCatatan('');
  };

  const handleReviewDecision = async (nextStatus: 'LUNAS' | 'SEBAGIAN' | 'DITOLAK') => {
    if (!reviewTx) return;
    setReviewSaving(true);
    try {
      await reviewInfaqSubmission(reviewTx, nextStatus, reviewCatatan, reviewNominal);
      const approvedCopy: InfaqTransaction = {
        ...reviewTx,
        status: nextStatus,
        nominal: nextStatus === 'DITOLAK' ? reviewTx.nominal : Math.max(1, Math.round(reviewNominal)),
        catatanAdmin: reviewCatatan.trim(),
      };
      setReviewTx(null);
      await loadAllData();
      if (nextStatus === 'LUNAS' || nextStatus === 'SEBAGIAN') {
        setReceiptTx(approvedCopy);
        setBannerMessage(
          `Infaq ${approvedCopy.santriNama} telah di-ACC (${nextStatus}). Klik "Kirim WA Wali" pada nota untuk mengirim bukti ke WhatsApp orang tua.`,
        );
      } else {
        setBannerMessage(`Laporan infaq ${approvedCopy.santriNama} ditandai DITOLAK.`);
      }
    } finally {
      setReviewSaving(false);
    }
  };

  // Open Santri Modal
  const openSantriModal = (santri?: Santri) => {
    if (santri) {
      setEditingSantri(santri);
      setSFormId(santri.id);
      setSFormNama(santri.nama);
      setSFormWa(santri.noWa);
      setSFormHalaqoh(santri.halaqoh);
      setSFormKelas(santri.kelas);
      setSFormNominal(santri.nominalInfaq);
      setSFormStatus(santri.statusAktif);
      setSantriModalOpen(true);
    } else {
      setEditingSantri(null);
      setSFormId(`SNT-${String(santriList.length + 1).padStart(3, '0')}`);
      setSFormNama('');
      setSFormWa('');
      setSFormHalaqoh(halaqohOptions[0] ?? 'Ustadz Zakaria');
      setSFormKelas('Idad Tahfizh');
      setSFormNominal(150000);
      setSFormStatus('AKTIF');
      setSantriModalOpen(true);
    }
  };

  const handleSaveSantri = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sFormId.trim() || !sFormNama.trim()) return;
    setSFormSaving(true);
    try {
      await saveSantri({
        id: sFormId,
        nama: sFormNama,
        noWa: sFormWa,
        halaqoh: sFormHalaqoh,
        kelas: sFormKelas,
        nominalInfaq: sFormNominal,
        statusAktif: sFormStatus,
        existingSantri: editingSantri,
      });
      setSantriModalOpen(false);
      await loadAllData();
    } finally {
      setSFormSaving(false);
    }
  };

  // Open Infaq Modal (Admin Direct Input)
  const openInfaqModal = (santri?: Santri) => {
    const target = santri ?? santriList[0];
    setIFormSantriSearch('');
    setIFormSantriId(target?.id ?? '');
    setIFormBulan(getCurrentMonthIso());
    setIFormTanggal(getTodayIso());
    setIFormNominal(target && target.nominalInfaq > 0 ? target.nominalInfaq : 150000);
    setIFormKategori('Infaq Bulanan');
    setIFormMetode('Tunai');
    setIFormStatus('LUNAS');
    setIFormKeterangan('');
    setInfaqModalOpen(true);
  };

  const handleSaveInfaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = santriList.find((s) => s.id === iFormSantriId);
    if (!target || iFormNominal <= 0) return;
    setIFormSaving(true);
    try {
      const created = await createInfaqTransaction({
        santri: target,
        bulan: iFormBulan,
        tanggalBayar: iFormTanggal,
        nominal: iFormNominal,
        kategori: iFormKategori,
        metode: iFormMetode,
        status: iFormStatus,
        sumber: 'ADMIN',
        nomorKuitansi: generateReceiptNumber(target.id, iFormBulan),
        keterangan: iFormKeterangan,
        recordedByName: userName,
      });
      setInfaqModalOpen(false);
      await loadAllData();
      setReceiptTx(created);
      setBannerMessage(
        `Infaq ${target.nama} (${formatRupiah(created.nominal)}) berhasil dicatat. Anda dapat langsung mengirim notanya ke WhatsApp Wali.`,
      );
    } finally {
      setIFormSaving(false);
    }
  };

  // Open Setoran Modal
  const openSetoranModal = (santri?: Santri) => {
    const target = santri ?? santriList[0];
    setStFormSantriId(target?.id ?? '');
    setStFormTanggal(getTodayIso());
    setStFormJenis('Ziyadah');
    setStFormJuz(30);
    setStFormSurah('An-Naba');
    setStFormAyatMulai(1);
    setStFormAyatSelesai(10);
    setStFormBaris(8);
    setStFormPredikat('Mumtaz');
    setStFormCatatan('');
    setSetoranModalOpen(true);
  };

  const handleSaveSetoran = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = santriList.find((s) => s.id === stFormSantriId);
    if (!target || !stFormSurah.trim()) return;
    setStFormSaving(true);
    try {
      await createSetoranRecord({
        santri: target,
        tanggal: stFormTanggal,
        jenis: stFormJenis,
        juz: stFormJuz,
        surah: stFormSurah,
        ayatMulai: stFormAyatMulai,
        ayatSelesai: stFormAyatSelesai,
        jumlahBaris: stFormBaris,
        predikat: stFormPredikat,
        catatanGuru: stFormCatatan,
        guruNama: userName,
      });
      setSetoranModalOpen(false);
      await loadAllData();
    } finally {
      setStFormSaving(false);
    }
  };

  // Open Staff Modal
  const openStaffModal = (staff?: StaffAssignment) => {
    if (staff) {
      setEditingStaff(staff);
      setGFormName(staff.name);
      setGFormHalaqohs(staff.halaqohs);
      setGFormStatus(staff.status);
    } else {
      setEditingStaff(null);
      setGFormName('');
      setGFormHalaqohs(halaqohOptions[0] ? [halaqohOptions[0]] : []);
      setGFormStatus('AKTIF');
    }
    setStaffModalOpen(true);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gFormName.trim() || gFormHalaqohs.length === 0) return;
    setGFormSaving(true);
    try {
      await saveStaffAssignment({
        existing: editingStaff,
        name: gFormName,
        halaqohs: gFormHalaqohs,
        status: gFormStatus,
      });
      setStaffModalOpen(false);
      await loadAllData();
    } finally {
      setGFormSaving(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetTarget) return;
    setResetSaving(true);
    try {
      if (resetTarget.kind === 'santri') {
        await resetSantriPasswordToDefault(resetTarget.data);
        setBannerMessage(
          `Password login untuk Wali Santri "${resetTarget.data.nama}" telah direset kembali ke 12345678.`,
        );
      } else {
        await resetGuruPasswordToDefault(resetTarget.data);
        setBannerMessage(
          `Password login untuk Guru Halaqoh "${resetTarget.data.name}" telah direset kembali ke 12345678.`,
        );
      }
      setResetTarget(null);
      await loadAllData();
    } finally {
      setResetSaving(false);
    }
  };

  const handleCopyNota = async (tx: InfaqTransaction) => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppNotaText(tx));
      setBannerMessage(`Teks nota ${tx.nomorKuitansi} (${tx.santriNama}) disalin ke clipboard.`);
    } catch {
      setBannerMessage('Gagal menyalin teks nota.');
    }
  };

  if (previewRole === 'guru') {
    return (
      <GuruDashboard
        userUid={userUid}
        userName={userName}
        userEmail={userEmail}
        assignedHalaqohs={[]}
        isAdminPreview
        previewAllSantri={santriList}
        onPreviewRoleChange={setPreviewRole}
        onSignOut={onSignOut}
      />
    );
  }

  if (previewRole === 'wali') {
    return (
      <WaliDashboard
        userUid={userUid}
        userName={userName}
        userEmail={userEmail}
        santri={null}
        isAdminPreview
        previewAllSantri={santriList}
        onPreviewRoleChange={setPreviewRole}
        onSignOut={onSignOut}
      />
    );
  }

  const navItems: NavItem[] = [
    { id: 'ringkasan', label: 'Ringkasan Lembaga', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'santri', label: 'Data Santri & Akun', icon: <Users className="w-4 h-4" /> },
    {
      id: 'infaq',
      label:
        pendingSubmissions.length > 0
          ? `Pencatatan Infaq (${pendingSubmissions.length})`
          : 'Pencatatan Infaq',
      icon: <Wallet className="w-4 h-4" />,
    },
    { id: 'setoran', label: 'Rekap & Setoran Hafalan', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'guru', label: 'Guru Halaqoh', icon: <Shield className="w-4 h-4" /> },
    { id: 'laporan', label: 'Laporan Terpadu', icon: <FileSpreadsheet className="w-4 h-4" /> },
  ];

  const tabTitles: Record<string, string> = {
    ringkasan: 'Admin / Ringkasan',
    santri: 'Admin / Data Santri',
    infaq: 'Admin / Infaq & ACC',
    setoran: 'Admin / Setoran',
    guru: 'Admin / Guru Halaqoh',
    laporan: 'Admin / Laporan',
  };

  const modalSantriChoices = santriList.filter((s) => {
    const q = iFormSantriSearch.trim().toLowerCase();
    if (!q) return true;
    return s.nama.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
  });

  return (
    <AppShell
      role="admin"
      effectiveRole="admin"
      onPreviewRoleChange={setPreviewRole}
      userName={userName}
      userEmail={userEmail}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      breadcrumbTitle={tabTitles[activeTab] ?? 'Admin Lembaga'}
      onRefresh={loadAllData}
      refreshing={loading}
      onSignOut={onSignOut}
      primaryAction={
        activeTab === 'santri' ? (
          <button
            type="button"
            onClick={() => openSantriModal()}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Santri</span>
          </button>
        ) : activeTab === 'setoran' ? (
          <button
            type="button"
            onClick={() => openSetoranModal()}
            disabled={santriList.length === 0}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Catat Setoran</span>
          </button>
        ) : activeTab === 'guru' ? (
          <button
            type="button"
            onClick={() => openStaffModal()}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Guru</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openInfaqModal()}
            disabled={santriList.length === 0}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Infaq</span>
          </button>
        )
      }
    >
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

      {/* CSV Import Onboarding Banner when empty */}
      {!loading && (!systemMeta?.csvImported || santriList.length === 0) && (
        <div className="mb-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Database className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Impor Database Santri Rumah Tahfidz Al Jazary
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                Berkas master santri (201 santri lintas halaqoh Idad Tahfizh, Tahfizh Pagi, Malam, dan Reguler) siap diimpor ke database beserta akun login Wali Santri &amp; Guru Halaqoh (password awal: <span className="font-mono font-semibold">12345678</span>).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleImportCsv}
            disabled={importingCsv}
            className="px-4 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {importingCsv ? 'Mengimpor 201 Santri...' : 'Impor Data Santri (201)'}
          </button>
        </div>
      )}

      {activeTab === 'ringkasan' && (
        <div className="space-y-5 sm:space-y-6">
          {pendingSubmissions.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-amber-900">
                  {pendingSubmissions.length} Laporan Pembayaran Infaq Wali Menunggu ACC
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Tinjau bukti transfer dari Wali Santri, lakukan ACC, dan kirim nota resmi ke WhatsApp mereka.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('infaq')}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                Tinjau Bukti Sekarang
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Total Santri Aktif</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
                {activeSantriCount}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                dari {santriList.length} total · {halaqohOptions.length} halaqoh
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Infaq ACC {formatBulan(currentMonth)}</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
                {formatRupiah(monthInfaqTotal)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {paidThisMonthIds.size} santri · {pendingSubmissions.length} antrean
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Setoran Bulan Ini</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
                {monthSetoranCount}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {setoranList.length} total setoran tercatat
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <p className="text-xs text-slate-500">Guru Halaqoh Aktif</p>
              <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
                {staffList.filter((s) => s.status === 'AKTIF').length}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Akun guru terhubung
              </p>
            </div>
          </div>

          {santriList.length > 0 && infaqList.length === 0 && setoranList.length === 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Belum Ada Transaksi Infaq atau Setoran
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Anda dapat mencatat transaksi secara langsung atau membuat 3 contoh transaksi infaq &amp; setoran awal untuk pengujian.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedDemoActivity}
                disabled={seedingDemo}
                className="px-4 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 self-start sm:self-auto"
              >
                {seedingDemo ? 'Membuat Contoh...' : 'Isi Contoh Transaksi Awal'}
              </button>
            </div>
          )}

          {/* Rekapitulasi per Halaqoh */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Distribusi Santri, Infaq &amp; Setoran per Halaqoh
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Periode {filterMonth ? formatBulan(filterMonth) : 'Semua Periode'}
                </p>
              </div>
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono self-start sm:self-auto"
              />
            </div>

            {halaqohSummary.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada data halaqoh. Silakan impor data santri di atas.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-200">
                  {halaqohSummary.map((row) => (
                    <div key={row.halaqoh} className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{row.halaqoh}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {row.santriCount} santri · {row.setoranCount} setoran
                        </p>
                      </div>
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatRupiah(row.infaqSum)}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4 font-medium">Nama Halaqoh / Ustadz</th>
                        <th className="py-3 px-4 font-medium text-right">Santri</th>
                        <th className="py-3 px-4 font-medium text-right">Setoran</th>
                        <th className="py-3 px-4 font-medium text-right">Total Infaq ACC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {halaqohSummary.map((row) => (
                        <tr key={row.halaqoh} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">{row.halaqoh}</td>
                          <td className="py-3 px-4 font-mono text-right tabular-nums">{row.santriCount}</td>
                          <td className="py-3 px-4 font-mono text-right tabular-nums">{row.setoranCount}</td>
                          <td className="py-3 px-4 font-mono font-semibold text-right tabular-nums">
                            {formatRupiah(row.infaqSum)}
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

      {activeTab === 'santri' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterHalaqoh}
                onChange={(e) => setFilterHalaqoh(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="ALL">Semua Halaqoh ({halaqohOptions.length})</option>
                {halaqohOptions.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
              <select
                value={filterKelas}
                onChange={(e) => setFilterKelas(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="ALL">Semua Kelas</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="ALL">Semua Status</option>
                <option value="AKTIF">AKTIF</option>
                <option value="NONAKTIF">NONAKTIF</option>
              </select>
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama, ID, atau No. WA..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Mobile Card List (HP) */}
          <div className="md:hidden divide-y divide-slate-200">
            {paginatedSantri.map((s) => (
              <div key={s.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{s.nama}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {s.id} · {s.halaqoh} · {s.kelas}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      s.statusAktif === 'AKTIF' ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {s.statusAktif}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Infaq ACC:{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(s.totalInfaqTercatat)}
                    </span>
                  </span>
                  {s.mustChangePassword ? (
                    <span className="font-mono text-amber-700 font-medium">Default: 12345678</span>
                  ) : (
                    <span className="text-emerald-700 font-medium">Password Pribadi</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openInfaqModal(s)}
                    className="px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs font-medium text-amber-800 cursor-pointer"
                  >
                    +Infaq
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetTarget({ kind: 'santri', data: s })}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Reset Password
                  </button>
                  <button
                    type="button"
                    onClick={() => openSantriModal(s)}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportSantri(s)}
                    className="px-2.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-medium cursor-pointer"
                  >
                    Laporan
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
                  <th className="py-3 px-4 font-medium">Halaqoh &amp; Kelas</th>
                  <th className="py-3 px-4 font-medium text-right">Target Infaq</th>
                  <th className="py-3 px-4 font-medium text-right">Total Infaq</th>
                  <th className="py-3 px-4 font-medium">Setoran Terakhir</th>
                  <th className="py-3 px-4 font-medium">Password Wali</th>
                  <th className="py-3 px-4 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedSantri.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">{s.id}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{s.nama}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.statusAktif} {s.noWa ? `· ${s.noWa}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-slate-800">{s.halaqoh}</p>
                      <p className="text-[11px] text-slate-500">{s.kelas}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums whitespace-nowrap">
                      {s.nominalInfaq > 0 ? formatRupiah(s.nominalInfaq) : '-'}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(s.totalInfaqTercatat)}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[200px] truncate">
                      {s.lastSetoranSummary || '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {s.mustChangePassword ? (
                        <span className="font-mono text-amber-700 font-medium">Default: 12345678</span>
                      ) : (
                        <span className="text-emerald-700 font-medium">Password Pribadi</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2.5">
                      <button
                        type="button"
                        onClick={() => openInfaqModal(s)}
                        className="text-xs font-medium text-amber-700 hover:text-amber-800 cursor-pointer"
                      >
                        +Infaq
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetTarget({ kind: 'santri', data: s })}
                        title="Reset password login ke 12345678"
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3 h-3" />
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => openSantriModal(s)}
                        aria-label={`Edit ${s.nama}`}
                        className="text-slate-500 hover:text-slate-900 cursor-pointer inline-flex items-center"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportSantri(s)}
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                      >
                        Laporan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalSantriPages > 1 && (
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {(santriPage - 1) * pageSize + 1}–{Math.min(santriPage * pageSize, filteredSantri.length)} dari {filteredSantri.length} santri
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={santriPage <= 1}
                  onClick={() => setSantriPage((p) => p - 1)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <span className="font-mono tabular-nums">
                  {santriPage} / {totalSantriPages}
                </span>
                <button
                  type="button"
                  disabled={santriPage >= totalSantriPages}
                  onClick={() => setSantriPage((p) => p + 1)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'infaq' && (
        <div className="space-y-5 sm:space-y-6">
          {/* Antrean ACC Bukti Kirim Wali Santri (Eksklusif untuk MENUNGGU_VERIFIKASI) */}
          {pendingSubmissions.length > 0 && (
            <div className="bg-white border border-amber-300 rounded-xl overflow-hidden">
              <div className="px-4 sm:px-5 py-4 bg-amber-50 border-b border-amber-200">
                <h3 className="font-display text-sm font-bold text-amber-950">
                  Antrean ACC Laporan Infaq Wali ({pendingSubmissions.length})
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  Periksa bukti kirim dari wali santri, tekan ACC untuk mengesahkan, lalu kirim nota resmi ke WhatsApp wali.
                </p>
              </div>

              {/* Mobile Card List (HP) */}
              <div className="md:hidden divide-y divide-slate-200">
                {pendingSubmissions.map((tx) => (
                  <div key={tx.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{tx.santriNama}</p>
                        <p className="text-xs text-slate-500">
                          {tx.santriId} · {tx.halaqoh}
                        </p>
                      </div>
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        {formatRupiah(tx.nominal)}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 font-mono tabular-nums">
                      {formatTanggal(tx.tanggalBayar)} · {formatBulan(tx.bulan)} · {tx.metode}
                    </p>
                    <button
                      type="button"
                      onClick={() => openReviewModal(tx)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Tinjau Bukti &amp; ACC
                    </button>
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
                      <th className="py-3 px-4 font-medium">Periode</th>
                      <th className="py-3 px-4 font-medium">Metode</th>
                      <th className="py-3 px-4 font-medium text-right">Nominal Diajukan</th>
                      <th className="py-3 px-4 font-medium text-right">Tindakan Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pendingSubmissions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-amber-50/40">
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                          {formatTanggal(tx.tanggalBayar)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{tx.santriNama}</p>
                          <p className="text-[11px] text-slate-500">{tx.santriId} · {tx.halaqoh}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">{formatBulan(tx.bulan)}</td>
                        <td className="py-3 px-4 whitespace-nowrap">{tx.metode}</td>
                        <td className="py-3 px-4 font-mono font-semibold text-right tabular-nums whitespace-nowrap">
                          {formatRupiah(tx.nominal)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openReviewModal(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Tinjau Bukti &amp; ACC
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Riwayat Transaksi Terproses (Lunas / Sebagian / Ditolak) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                />
                {filterMonth && (
                  <button
                    type="button"
                    onClick={() => setFilterMonth('')}
                    className="px-2.5 py-2 border border-slate-200 rounded-lg text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Semua Bulan
                  </button>
                )}
                <select
                  value={filterHalaqoh}
                  onChange={(e) => setFilterHalaqoh(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="ALL">Semua Halaqoh</option>
                  {halaqohOptions.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
              <div className="relative w-full lg:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari santri atau nomor kuitansi..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            {filteredProcessedInfaq.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada riwayat transaksi infaq terproses pada filter ini.
              </div>
            ) : (
              <>
                {/* Mobile Card List (HP) */}
                <div className="md:hidden divide-y divide-slate-200">
                  {filteredProcessedInfaq.map((tx) => {
                    const noWa = santriMap.get(tx.santriId)?.noWa ?? '';
                    const isApproved = tx.status === 'LUNAS' || tx.status === 'SEBAGIAN';
                    return (
                      <div key={tx.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{tx.santriNama}</p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {tx.santriId} · {formatBulan(tx.bulan)}
                            </p>
                          </div>
                          <p className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                            {formatRupiah(tx.nominal)}
                          </p>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">
                            {formatTanggal(tx.tanggalBayar)} · {tx.metode} ({tx.sumber === 'WALI' ? 'Wali' : 'Admin'})
                          </span>
                          <span
                            className={`font-semibold ${
                              tx.status === 'LUNAS'
                                ? 'text-emerald-700'
                                : tx.status === 'DITOLAK'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {tx.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          {isApproved && (
                            <a
                              href={buildWhatsAppNotaUrl(noWa, tx)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Kirim WA
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setReceiptTx(tx)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Nota
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteInfaqTransaction(tx);
                              await loadAllData();
                            }}
                            className="px-2.5 py-1.5 border border-red-200 rounded-lg text-xs font-medium text-red-600 cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (Laptop) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4 font-medium">Tanggal</th>
                        <th className="py-3 px-4 font-medium">Santri</th>
                        <th className="py-3 px-4 font-medium">Periode</th>
                        <th className="py-3 px-4 font-medium">Kuitansi</th>
                        <th className="py-3 px-4 font-medium">Metode &amp; Sumber</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Nominal</th>
                        <th className="py-3 px-4 font-medium text-right">Nota &amp; WA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredProcessedInfaq.map((tx) => {
                        const noWa = santriMap.get(tx.santriId)?.noWa ?? '';
                        const isApproved = tx.status === 'LUNAS' || tx.status === 'SEBAGIAN';
                        return (
                          <tr key={tx.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                              {formatTanggal(tx.tanggalBayar)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <p className="font-medium text-slate-900">{tx.santriNama}</p>
                              <p className="text-[11px] text-slate-500">{tx.santriId} · {tx.halaqoh}</p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">{formatBulan(tx.bulan)}</td>
                            <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                              {tx.nomorKuitansi}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {tx.metode} · {tx.sumber === 'WALI' ? 'Wali' : 'Admin'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-semibold">
                              <span
                                className={
                                  tx.status === 'LUNAS'
                                    ? 'text-emerald-700'
                                    : tx.status === 'DITOLAK'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                }
                              >
                                {tx.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold text-right tabular-nums whitespace-nowrap">
                              {formatRupiah(tx.nominal)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              {isApproved && (
                                <>
                                  <a
                                    href={buildWhatsAppNotaUrl(noWa, tx)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Kirim Nota Infaq ke WhatsApp Wali"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    Kirim WA
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyNota(tx)}
                                    title="Salin Teks Nota"
                                    className="text-slate-500 hover:text-slate-900 cursor-pointer inline-flex items-center"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setReceiptTx(tx)}
                                title="Lihat Kuitansi / Bukti"
                                className="text-slate-700 hover:text-amber-700 cursor-pointer inline-flex items-center"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteInfaqTransaction(tx);
                                  await loadAllData();
                                }}
                                title="Hapus Transaksi"
                                className="text-slate-400 hover:text-red-600 cursor-pointer inline-flex items-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'setoran' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mr-1">
                <button
                  type="button"
                  onClick={() => setSetoranSubView('rekap')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    setoranSubView === 'rekap' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Rekap Hafalan
                </button>
                <button
                  type="button"
                  onClick={() => setSetoranSubView('riwayat')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    setoranSubView === 'riwayat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Log Setoran
                </button>
              </div>
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
              {filterMonth && (
                <button
                  type="button"
                  onClick={() => setFilterMonth('')}
                  className="px-2.5 py-2 border border-slate-200 rounded-lg text-xs text-slate-600 cursor-pointer"
                >
                  Semua Bulan
                </button>
              )}
              <select
                value={filterHalaqoh}
                onChange={(e) => setFilterHalaqoh(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="ALL">Semua Halaqoh</option>
                {halaqohOptions.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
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

          {setoranSubView === 'rekap' ? (
            <>
              <div className="md:hidden divide-y divide-slate-200">
                {rekapHafalanSantri.slice(0, 50).map((row) => (
                  <div key={row.santri.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{row.santri.nama}</p>
                        <p className="text-xs text-slate-500">
                          {row.santri.id} · {row.santri.halaqoh}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                        {row.totalBaris} baris
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {row.ziyadah} Ziyadah · {row.murajaah} Muraja&apos;ah · {row.tasmi} Tasmi&apos;
                    </p>
                    <p className="text-xs text-slate-500">
                      {row.latest
                        ? `Juz ${row.latest.juz} · ${row.latest.surah} (${row.latest.ayatMulai}–${row.latest.ayatSelesai})`
                        : row.santri.lastSetoranSummary || 'Belum ada setoran'}
                    </p>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openSetoranModal(row.santri)}
                        className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-medium cursor-pointer"
                      >
                        +Setoran
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportSantri(row.santri)}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        Laporan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-medium">ID</th>
                      <th className="py-3 px-4 font-medium">Santri</th>
                      <th className="py-3 px-4 font-medium">Halaqoh</th>
                      <th className="py-3 px-4 font-medium text-right">Ziyadah</th>
                      <th className="py-3 px-4 font-medium text-right">Muraja&apos;ah</th>
                      <th className="py-3 px-4 font-medium text-right">Tasmi&apos;</th>
                      <th className="py-3 px-4 font-medium text-right">Baris</th>
                      <th className="py-3 px-4 font-medium">Capaian Terakhir</th>
                      <th className="py-3 px-4 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {rekapHafalanSantri.slice(0, 50).map((row) => (
                      <tr key={row.santri.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">{row.santri.id}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{row.santri.nama}</td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{row.santri.halaqoh}</td>
                        <td className="py-3 px-4 font-mono text-right tabular-nums">{row.ziyadah}</td>
                        <td className="py-3 px-4 font-mono text-right tabular-nums">{row.murajaah}</td>
                        <td className="py-3 px-4 font-mono text-right tabular-nums">{row.tasmi}</td>
                        <td className="py-3 px-4 font-mono font-semibold text-right tabular-nums">{row.totalBaris}</td>
                        <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
                          {row.latest
                            ? `Juz ${row.latest.juz} · ${row.latest.surah} (${row.latest.ayatMulai}–${row.latest.ayatSelesai})`
                            : row.santri.lastSetoranSummary || '-'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2.5">
                          <button
                            type="button"
                            onClick={() => openSetoranModal(row.santri)}
                            className="text-xs font-medium text-slate-900 hover:text-amber-700 cursor-pointer"
                          >
                            +Setoran
                          </button>
                          <button
                            type="button"
                            onClick={() => setReportSantri(row.santri)}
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
            </>
          ) : filteredSetoran.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada setoran hafalan pada filter ini.
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-200">
                {filteredSetoran.map((s) => (
                  <div key={s.id} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{s.santriNama}</p>
                        <p className="text-xs text-slate-500">{s.halaqoh}</p>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700 shrink-0">{s.predikat}</span>
                    </div>
                    <p className="text-xs text-slate-700">
                      Juz {s.juz} · {s.surah} ({s.ayatMulai}–{s.ayatSelesai}) · {s.jenis}
                    </p>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        {formatTanggal(s.tanggal)} · {s.guruNama}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteSetoranRecord(s);
                          await loadAllData();
                        }}
                        className="text-red-600 font-medium cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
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
                      <th className="py-3 px-4 font-medium">Juz &amp; Surah</th>
                      <th className="py-3 px-4 font-medium">Ayat</th>
                      <th className="py-3 px-4 font-medium">Predikat</th>
                      <th className="py-3 px-4 font-medium">Guru</th>
                      <th className="py-3 px-4 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredSetoran.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                          {formatTanggal(s.tanggal)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{s.santriNama}</p>
                          <p className="text-[11px] text-slate-500">{s.halaqoh}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">{s.jenis}</td>
                        <td className="py-3 px-4 whitespace-nowrap">Juz {s.juz} · {s.surah}</td>
                        <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                          {s.ayatMulai}–{s.ayatSelesai}
                        </td>
                        <td className="py-3 px-4 font-semibold text-emerald-700 whitespace-nowrap">
                          {s.predikat}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-600">{s.guruNama}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteSetoranRecord(s);
                              await loadAllData();
                            }}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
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

      {activeTab === 'guru' && (
        <div className="space-y-5 sm:space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Manajemen Akun &amp; Reset Password Guru Halaqoh
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Setiap Guru Halaqoh masuk menggunakan nama Ustadz/Ustadzah dan password awal <span className="font-mono font-semibold">12345678</span>. Guru hanya dapat menginput nilai dan melihat rekap hafalan santri pada halaqoh binaannya masing-masing.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {staffList.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada akun Guru Halaqoh yang didaftarkan. Gunakan tombol Tambah Guru di kanan atas.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-200">
                  {staffList.map((st) => (
                    <div key={st.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{st.name}</p>
                          <p className="text-xs text-slate-600">{st.halaqohs.join(', ')}</p>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700 shrink-0">{st.status}</span>
                      </div>
                      <p className="text-xs">
                        {st.mustChangePassword ? (
                          <span className="font-mono text-amber-700 font-medium">Default: 12345678</span>
                        ) : (
                          <span className="text-emerald-700 font-medium">Password Pribadi</span>
                        )}
                      </p>
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setResetTarget({ kind: 'guru', data: st })}
                          className="px-2.5 py-1.5 border border-amber-300 text-amber-800 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          Reset 12345678
                        </button>
                        <button
                          type="button"
                          onClick={() => openStaffModal(st)}
                          className="px-2.5 py-1.5 border border-slate-200 text-slate-700 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteStaffAssignment(st);
                            await loadAllData();
                          }}
                          className="px-2.5 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4 font-medium">Nama / Username Masuk</th>
                        <th className="py-3 px-4 font-medium">Halaqoh Binaan</th>
                        <th className="py-3 px-4 font-medium">Status Password</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {staffList.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">{st.name}</td>
                          <td className="py-3 px-4 text-slate-700">{st.halaqohs.join(', ')}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {st.mustChangePassword ? (
                              <span className="font-mono text-amber-700 font-medium">Default: 12345678</span>
                            ) : (
                              <span className="text-emerald-700 font-medium">Password Pribadi</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold text-emerald-700">{st.status}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                            <button
                              type="button"
                              onClick={() => setResetTarget({ kind: 'guru', data: st })}
                              className="inline-flex items-center gap-1 text-amber-700 hover:text-amber-900 font-medium cursor-pointer"
                            >
                              <KeyRound className="w-3 h-3" />
                              Reset 12345678
                            </button>
                            <button
                              type="button"
                              onClick={() => openStaffModal(st)}
                              className="text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteStaffAssignment(st);
                                await loadAllData();
                              }}
                              className="text-red-600 hover:text-red-800 cursor-pointer"
                            >
                              Hapus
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
        </div>
      )}

      {activeTab === 'laporan' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5 sm:space-y-6 print-container">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Logo_Full_Color_d530a31c.png"
                alt="Logo Rumah Tahfidz Al Jazary"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Laporan Keuangan Infaq &amp; Rekap Hafalan RTAJ
                </h2>
                <p className="text-xs text-slate-500">
                  Periode: {filterMonth ? formatBulan(filterMonth) : 'Semua Periode'}
                </p>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `rekap_infaq_${filterMonth || 'semua'}.csv`,
                    ['ID Santri', 'Nama', 'Halaqoh', 'Bulan', 'Tanggal Bayar', 'Kuitansi', 'Sumber', 'Metode', 'Status', 'Nominal'],
                    filteredApprovedInfaq.map((t) => [
                      t.santriId,
                      t.santriNama,
                      t.halaqoh,
                      t.bulan,
                      t.tanggalBayar,
                      t.nomorKuitansi,
                      t.sumber,
                      t.metode,
                      t.status,
                      t.nominal,
                    ]),
                  )
                }
                className="inline-flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV Infaq
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `rekap_hafalan_${filterMonth || 'semua'}.csv`,
                    ['ID Santri', 'Nama', 'Halaqoh', 'Ziyadah', 'Murajaah', 'Tasmi', 'Total Setoran', 'Total Baris', 'Capaian Terakhir'],
                    rekapHafalanSantri.map((r) => [
                      r.santri.id,
                      r.santri.nama,
                      r.santri.halaqoh,
                      r.ziyadah,
                      r.murajaah,
                      r.tasmi,
                      r.totalSetoran,
                      r.totalBaris,
                      r.santri.lastSetoranSummary || '-',
                    ]),
                  )
                }
                className="inline-flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV Hafalan
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Laporan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="p-4 border border-slate-200 rounded-lg bg-slate-50">
              <p className="text-xs text-slate-500">Total Penerimaan Infaq ACC</p>
              <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                {formatRupiah(filteredApprovedInfaq.reduce((a, b) => a + b.nominal, 0))}
              </p>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg bg-slate-50">
              <p className="text-xs text-slate-500">Transaksi Infaq Terverifikasi</p>
              <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                {filteredApprovedInfaq.length} Transaksi
              </p>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg bg-slate-50">
              <p className="text-xs text-slate-500">Total Setoran Hafalan</p>
              <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                {filteredSetoran.length} Setoran
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Rekapitulasi per Halaqoh
            </h3>
            <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {halaqohSummary.map((h) => (
                <div key={h.halaqoh} className="p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{h.halaqoh}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {h.santriCount} santri · {h.setoranCount} setoran
                    </p>
                  </div>
                  <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatRupiah(h.infaqSum)}
                  </p>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Halaqoh</th>
                    <th className="py-2.5 px-4 font-medium text-right">Santri</th>
                    <th className="py-2.5 px-4 font-medium text-right">Setoran</th>
                    <th className="py-2.5 px-4 font-medium text-right">Total Infaq ACC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {halaqohSummary.map((h) => (
                    <tr key={h.halaqoh}>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{h.halaqoh}</td>
                      <td className="py-2.5 px-4 font-mono text-right tabular-nums">{h.santriCount}</td>
                      <td className="py-2.5 px-4 font-mono text-right tabular-nums">{h.setoranCount}</td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-right tabular-nums">
                        {formatRupiah(h.infaqSum)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tinjau Bukti & ACC Laporan Infaq Wali */}
      {reviewTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Tinjau Bukti &amp; ACC Infaq Wali
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {reviewTx.santriNama} ({reviewTx.santriId} · {reviewTx.halaqoh})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTx(null)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              <div>
                <p className="text-slate-500">Periode</p>
                <p className="font-semibold text-slate-900">{formatBulan(reviewTx.bulan)}</p>
              </div>
              <div>
                <p className="text-slate-500">Tanggal Kirim</p>
                <p className="font-mono text-slate-900">{formatTanggal(reviewTx.tanggalBayar)}</p>
              </div>
              <div>
                <p className="text-slate-500">Metode</p>
                <p className="font-medium text-slate-900">{reviewTx.metode}</p>
              </div>
              <div>
                <p className="text-slate-500">No. WA Wali</p>
                <p className="font-mono text-slate-900">
                  {santriMap.get(reviewTx.santriId)?.noWa || 'Belum diisi'}
                </p>
              </div>
            </div>

            {reviewTx.buktiUrl ? (
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <p className="text-xs font-medium text-slate-700 mb-2">Bukti Pembayaran dari Wali:</p>
                <img
                  src={reviewTx.buktiUrl}
                  alt={`Bukti bayar ${reviewTx.santriNama}`}
                  className="max-h-60 w-auto mx-auto rounded border border-slate-200 object-contain"
                />
              </div>
            ) : (
              <div className="p-3 border border-slate-200 rounded-lg text-xs text-slate-500">
                Tidak ada lampiran gambar bukti pembayaran.
              </div>
            )}

            {reviewTx.keterangan && (
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Keterangan Wali:</span> {reviewTx.keterangan}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nominal Disetujui (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  value={reviewNominal}
                  onChange={(e) => setReviewNominal(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Admin (Opsional)
                </label>
                <input
                  type="text"
                  value={reviewCatatan}
                  onChange={(e) => setReviewCatatan(e.target.value)}
                  placeholder="Misal: Dana masuk sesuai mutasi"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={reviewSaving}
                onClick={() => handleReviewDecision('DITOLAK')}
                className="px-3.5 py-2 border border-red-200 text-red-700 rounded-lg text-xs font-semibold hover:bg-red-50 cursor-pointer disabled:opacity-50"
              >
                Tolak
              </button>
              <button
                type="button"
                disabled={reviewSaving}
                onClick={() => handleReviewDecision('SEBAGIAN')}
                className="px-3.5 py-2 border border-amber-300 text-amber-800 rounded-lg text-xs font-semibold hover:bg-amber-50 cursor-pointer disabled:opacity-50"
              >
                ACC Sebagian
              </button>
              <button
                type="button"
                disabled={reviewSaving}
                onClick={() => handleReviewDecision('LUNAS')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white rounded-lg text-xs font-semibold hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {reviewSaving ? 'Memproses...' : 'ACC Lunas & Buat Nota'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Reset Password ke 12345678 */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              Reset Password ke Default (12345678)?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Akun{' '}
              <span className="font-semibold text-slate-900">
                {resetTarget.kind === 'santri'
                  ? `Wali ${resetTarget.data.nama} (${resetTarget.data.id})`
                  : resetTarget.data.name}
              </span>{' '}
              akan direset kembali menggunakan password awal <span className="font-mono font-semibold">12345678</span>. Saat login berikutnya, pengguna wajib mengganti password barunya.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetSaving}
                onClick={handleConfirmResetPassword}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-60"
              >
                {resetSaving ? 'Mereset...' : 'Ya, Reset ke 12345678'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah/Edit Santri */}
      {santriModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingSantri ? `Edit Santri — ${editingSantri.id}` : 'Tambah Santri Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setSantriModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSantri} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">ID Santri</label>
                  <input
                    type="text"
                    disabled={Boolean(editingSantri)}
                    value={sFormId}
                    onChange={(e) => setSFormId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono disabled:bg-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap (Username Login Wali)
                  </label>
                  <input
                    type="text"
                    required
                    value={sFormNama}
                    onChange={(e) => setSFormNama(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Halaqoh</label>
                  <input
                    type="text"
                    required
                    value={sFormHalaqoh}
                    onChange={(e) => setSFormHalaqoh(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
                  <input
                    type="text"
                    required
                    value={sFormKelas}
                    onChange={(e) => setSFormKelas(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">No. WhatsApp Wali</label>
                  <input
                    type="text"
                    value={sFormWa}
                    onChange={(e) => setSFormWa(e.target.value)}
                    placeholder="62812..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nominal Infaq (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={sFormNominal}
                    onChange={(e) => setSFormNominal(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={sFormStatus}
                    onChange={(e) => setSFormStatus(e.target.value as StatusAktif)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="AKTIF">AKTIF</option>
                    <option value="NONAKTIF">NONAKTIF</option>
                  </select>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                Wali Santri masuk menggunakan Nama Lengkap Santri (atau ID Santri) dengan password awal <span className="font-mono font-semibold text-slate-800">12345678</span>.
              </p>

              <div className="flex items-center justify-between pt-3">
                {editingSantri ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteSantriRecord(editingSantri);
                      setSantriModalOpen(false);
                      await loadAllData();
                    }}
                    className="px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    Hapus Santri
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSantriModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={sFormSaving}
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    {sFormSaving ? 'Menyimpan...' : 'Simpan Data'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Infaq Langsung (Admin) */}
      {infaqModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Catat Pembayaran Infaq Langsung
              </h3>
              <button
                type="button"
                onClick={() => setInfaqModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveInfaq} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Cari &amp; Pilih Santri</label>
                <input
                  type="text"
                  placeholder="Ketik nama atau ID santri..."
                  value={iFormSantriSearch}
                  onChange={(e) => setIFormSantriSearch(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs mb-1.5"
                />
                <select
                  value={iFormSantriId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setIFormSantriId(id);
                    const found = santriList.find((s) => s.id === id);
                    if (found && found.nominalInfaq > 0) setIFormNominal(found.nominalInfaq);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {modalSantriChoices.slice(0, 60).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} · {s.nama} ({s.halaqoh})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Periode Bulan</label>
                  <input
                    type="month"
                    value={iFormBulan}
                    onChange={(e) => setIFormBulan(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Bayar</label>
                  <input
                    type="date"
                    value={iFormTanggal}
                    onChange={(e) => setIFormTanggal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={iFormNominal}
                    onChange={(e) => setIFormNominal(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                  <select
                    value={iFormKategori}
                    onChange={(e) => setIFormKategori(e.target.value as InfaqKategori)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="Infaq Bulanan">Infaq Bulanan</option>
                    <option value="Infaq Sukarela">Infaq Sukarela</option>
                    <option value="Pendaftaran">Pendaftaran</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Metode Pembayaran</label>
                  <select
                    value={iFormMetode}
                    onChange={(e) => setIFormMetode(e.target.value as InfaqMetode)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={iFormStatus}
                    onChange={(e) => setIFormStatus(e.target.value as InfaqStatus)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="LUNAS">LUNAS</option>
                    <option value="SEBAGIAN">SEBAGIAN</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={iFormKeterangan}
                  onChange={(e) => setIFormKeterangan(e.target.value)}
                  placeholder="Catatan opsional..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInfaqModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={iFormSaving}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  {iFormSaving ? 'Menyimpan...' : 'Simpan & Buka Nota WA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Catat Setoran (Admin) */}
      {setoranModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Catat Setoran Hafalan
              </h3>
              <button
                type="button"
                onClick={() => setSetoranModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSetoran} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Santri</label>
                <select
                  value={stFormSantriId}
                  onChange={(e) => setStFormSantriId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {santriList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} · {s.nama} ({s.halaqoh})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={stFormTanggal}
                    onChange={(e) => setStFormTanggal(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis</label>
                  <select
                    value={stFormJenis}
                    onChange={(e) => setStFormJenis(e.target.value as SetoranJenis)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="Ziyadah">Ziyadah</option>
                    <option value="Murajaah">Muraja&apos;ah</option>
                    <option value="Tasmi">Tasmi&apos;</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Juz</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={stFormJuz}
                    onChange={(e) => setStFormJuz(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Surah</label>
                  <input
                    type="text"
                    value={stFormSurah}
                    onChange={(e) => setStFormSurah(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ayat Mulai</label>
                  <input
                    type="number"
                    min={1}
                    max={286}
                    value={stFormAyatMulai}
                    onChange={(e) => setStFormAyatMulai(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ayat Selesai</label>
                  <input
                    type="number"
                    min={1}
                    max={286}
                    value={stFormAyatSelesai}
                    onChange={(e) => setStFormAyatSelesai(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Baris</label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={stFormBaris}
                    onChange={(e) => setStFormBaris(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Predikat</label>
                <select
                  value={stFormPredikat}
                  onChange={(e) => setStFormPredikat(e.target.value as SetoranPredikat)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="Mumtaz">Mumtaz</option>
                  <option value="Jayyid Jiddan">Jayyid Jiddan</option>
                  <option value="Jayyid">Jayyid</option>
                  <option value="Maqbul">Maqbul</option>
                  <option value="Perlu Pengulangan">Perlu Pengulangan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
                <textarea
                  rows={2}
                  value={stFormCatatan}
                  onChange={(e) => setStFormCatatan(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSetoranModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={stFormSaving}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  {stFormSaving ? 'Menyimpan...' : 'Simpan Setoran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah/Edit Guru Halaqoh */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingStaff ? 'Edit Penugasan Guru' : 'Daftarkan Guru Halaqoh'}
              </h3>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStaff} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Ustadz / Ustadzah (Username Login Guru)
                </label>
                <input
                  type="text"
                  required
                  value={gFormName}
                  onChange={(e) => setGFormName(e.target.value)}
                  placeholder="Contoh: Ustadz Zakaria"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pilih Halaqoh Binaan ({gFormHalaqohs.length} dipilih)
                </label>
                <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg p-2.5 space-y-1.5">
                  {halaqohOptions.map((h) => {
                    const checked = gFormHalaqohs.includes(h);
                    return (
                      <label key={h} className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setGFormHalaqohs((prev) => [...prev, h]);
                            } else {
                              setGFormHalaqohs((prev) => prev.filter((x) => x !== h));
                            }
                          }}
                        />
                        <span>{h}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={gFormStatus}
                  onChange={(e) => setGFormStatus(e.target.value as StatusAktif)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="AKTIF">AKTIF</option>
                  <option value="NONAKTIF">NONAKTIF</option>
                </select>
              </div>
              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                Guru masuk menggunakan nama di atas dan password awal <span className="font-mono font-semibold text-slate-800">12345678</span>.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStaffModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={gFormSaving || gFormHalaqohs.length === 0}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  {gFormSaving ? 'Menyimpan...' : 'Simpan Guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReceiptModal
        transaction={receiptTx}
        santriNoWa={receiptTx ? (santriMap.get(receiptTx.santriId)?.noWa ?? '') : ''}
        showWhatsAppAction
        onClose={() => setReceiptTx(null)}
      />
      <SantriReportModal
        santri={reportSantri}
        infaqList={reportSantri ? infaqList.filter((i) => i.santriId === reportSantri.id) : []}
        setoranList={reportSantri ? setoranList.filter((s) => s.santriId === reportSantri.id) : []}
        onClose={() => setReportSantri(null)}
      />
    </AppShell>
  );
};
