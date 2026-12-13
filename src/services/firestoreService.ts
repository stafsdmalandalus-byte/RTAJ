import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updatePassword,
  type User,
} from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { makeSlug } from '../lib/format';
import {
  DEFAULT_INITIAL_PASSWORD,
  type InfaqKategori,
  type InfaqMetode,
  type InfaqStatus,
  type InfaqTransaction,
  type LoginDirectoryEntry,
  type ResolvedSession,
  type Santri,
  SCHEMA_LIMITS,
  type SetoranJenis,
  type SetoranPredikat,
  type SetoranRecord,
  type StaffAssignment,
  type StatusAktif,
  type SystemMeta,
  type UserRole,
} from '../types/domain';
import type { ParsedCsvSantri } from '../lib/csvSantriData';

function cleanId(id: string, maxLen: number = SCHEMA_LIMITS.longIdMax): string {
  const cleaned = id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || `id_${Date.now()}`;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function buildAuthEmail(prefix: string, epoch: number): string {
  const safePrefix = prefix.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 64);
  return `${safePrefix}.v${epoch}@rtaj.local`;
}

function extractAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code: unknown }).code);
  }
  return '';
}

export async function signInWithRoleCredentials(
  role: UserRole,
  usernameInput: string,
  passwordInput: string,
): Promise<void> {
  const username = usernameInput.trim();
  const password = passwordInput;
  if (!username) {
    throw new Error(
      role === 'wali'
        ? 'Masukkan Nama Santri terlebih dahulu.'
        : role === 'guru'
          ? 'Masukkan Nama Guru / Halaqoh terlebih dahulu.'
          : 'Masukkan Username Admin terlebih dahulu.',
    );
  }
  if (!password) {
    throw new Error('Masukkan password.');
  }

  let entry: LoginDirectoryEntry | null = null;

  if (role === 'admin') {
    const slug = makeSlug(username);
    if (slug !== 'admin' && username.toLowerCase() !== 'stafsdm.alandalus@gmail.com') {
      throw new Error('Username Admin tidak dikenali. Gunakan username "admin".');
    }
    const adminSnap = await getDoc(doc(db, 'login_directory', 'admin'));
    if (!adminSnap.exists()) {
      if (password !== DEFAULT_INITIAL_PASSWORD) {
        throw new Error('Untuk masuk pertama kali, gunakan password awal 12345678.');
      }
      const bootstrapEmail = buildAuthEmail('admin', 1);
      try {
        try {
          await signInWithEmailAndPassword(auth, bootstrapEmail, DEFAULT_INITIAL_PASSWORD);
        } catch (signInErr) {
          const code = extractAuthErrorCode(signInErr);
          if (code === 'auth/operation-not-allowed') {
            throw new Error('EMAIL_PASSWORD_DISABLED');
          }
          if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
            await createUserWithEmailAndPassword(auth, bootstrapEmail, DEFAULT_INITIAL_PASSWORD);
          } else {
            throw signInErr;
          }
        }
        await setDoc(doc(db, 'login_directory', 'admin'), {
          key: 'admin',
          accountId: 'admin',
          role: 'admin',
          displayName: 'Admin Rumah Tahfidz Al Jazary',
          authEmail: bootstrapEmail,
          authEpoch: 1,
          mustChangePassword: true,
          active: true,
          uid: auth.currentUser?.uid ?? '',
          passwordHint: 'Default: 12345678',
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.message === 'EMAIL_PASSWORD_DISABLED') throw err;
        const code = extractAuthErrorCode(err);
        if (code === 'auth/operation-not-allowed') {
          throw new Error('EMAIL_PASSWORD_DISABLED');
        }
        if (code === 'auth/email-already-in-use') {
          throw new Error('Password Admin salah.');
        }
        throw err;
      }
    }
    entry = adminSnap.data() as LoginDirectoryEntry;
  } else if (role === 'guru') {
    const key = `guru_${makeSlug(username)}`;
    const snap = await getDoc(doc(db, 'login_directory', key));
    if (!snap.exists()) {
      throw new Error('Akun Guru Halaqoh tidak ditemukan. Periksa ejaan nama atau hubungi Admin.');
    }
    entry = snap.data() as LoginDirectoryEntry;
  } else {
    const slug = makeSlug(username);
    const byNameSnap = await getDoc(doc(db, 'login_directory', `wali_${slug}`));
    if (byNameSnap.exists()) {
      entry = byNameSnap.data() as LoginDirectoryEntry;
    } else {
      const byIdSnap = await getDoc(doc(db, 'login_directory', `wali_id_${slug}`));
      if (byIdSnap.exists()) {
        entry = byIdSnap.data() as LoginDirectoryEntry;
      }
    }
    if (!entry) {
      throw new Error('Nama santri tidak ditemukan. Pastikan ejaan sesuai data Rumah Tahfidz Al Jazary.');
    }
  }

  if (!entry.active) {
    throw new Error('Akun berstatus NONAKTIF. Silakan hubungi Admin.');
  }

  try {
    await signInWithEmailAndPassword(auth, entry.authEmail, password);
  } catch (err) {
    const code = extractAuthErrorCode(err);
    if (code === 'auth/operation-not-allowed') {
      throw new Error('EMAIL_PASSWORD_DISABLED');
    }
    if (
      (code === 'auth/user-not-found' || code === 'auth/invalid-credential') &&
      entry.mustChangePassword &&
      password === DEFAULT_INITIAL_PASSWORD
    ) {
      try {
        await createUserWithEmailAndPassword(auth, entry.authEmail, DEFAULT_INITIAL_PASSWORD);
        return;
      } catch (createErr) {
        const createCode = extractAuthErrorCode(createErr);
        if (createCode === 'auth/operation-not-allowed') {
          throw new Error('EMAIL_PASSWORD_DISABLED');
        }
        if (createCode === 'auth/email-already-in-use') {
          throw new Error('Password salah. Silakan coba lagi atau minta Admin mereset password.');
        }
        throw createErr;
      }
    }
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      throw new Error('Password salah. Jika lupa password, minta Admin untuk reset ke 12345678.');
    }
    throw err;
  }
}

export async function resolveUserSession(user: User): Promise<ResolvedSession> {
  const email = (user.email ?? '').trim().toLowerCase();

  // Check Admin
  const adminSnap = await getDoc(doc(db, 'login_directory', 'admin'));
  if (adminSnap.exists()) {
    const adminEntry = adminSnap.data() as LoginDirectoryEntry;
    if (adminEntry.authEmail === email && adminEntry.active) {
      return {
        role: 'admin',
        accountId: 'admin',
        displayName: adminEntry.displayName,
        authEmail: email,
        mustChangePassword: adminEntry.mustChangePassword,
        loginKeys: ['admin'],
        guruHalaqohs: [],
        staffAssignment: null,
        santri: null,
      };
    }
  }

  // Check Guru Halaqoh
  try {
    const staffQ = query(
      collection(db, 'staff_assignments'),
      where('authEmail', '==', email),
      limit(5),
    );
    const staffSnap = await getDocs(staffQ);
    if (!staffSnap.empty) {
      const staff = staffSnap.docs[0].data() as StaffAssignment;
      if (staff.status !== 'AKTIF') {
        throw new Error('Akun Guru Halaqoh Anda berstatus NONAKTIF.');
      }

      const memberRef = doc(db, 'staff_members', user.uid);
      const memberSnap = await getDoc(memberRef);
      if (
        !memberSnap.exists() ||
        (memberSnap.data() as { authEmail?: string }).authEmail !== email
      ) {
        await setDoc(memberRef, {
          uid: user.uid,
          assignmentId: staff.id,
          authEmail: email,
          createdAt: serverTimestamp(),
        });
      }

      return {
        role: 'guru',
        accountId: staff.id,
        displayName: staff.name,
        authEmail: email,
        mustChangePassword: staff.mustChangePassword,
        loginKeys: [`guru_${makeSlug(staff.name)}`],
        guruHalaqohs: staff.halaqohs,
        staffAssignment: staff,
        santri: null,
      };
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('NONAKTIF')) throw error;
    handleFirestoreError(error, OperationType.LIST, 'staff_assignments');
  }

  // Check Wali Santri
  try {
    const santriQ = query(collection(db, 'santri'), where('authEmail', '==', email), limit(5));
    const santriSnap = await getDocs(santriQ);
    if (!santriSnap.empty) {
      const santri = santriSnap.docs[0].data() as Santri;
      return {
        role: 'wali',
        accountId: santri.id,
        displayName: `Wali ${santri.nama}`,
        authEmail: email,
        mustChangePassword: santri.mustChangePassword,
        loginKeys: [`wali_${makeSlug(santri.nama)}`, `wali_id_${makeSlug(santri.id)}`],
        guruHalaqohs: [],
        staffAssignment: null,
        santri,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'santri');
  }

  throw new Error('Profil akun tidak ditemukan atau telah direset oleh Admin. Silakan masuk ulang.');
}

export async function completeMandatoryPasswordChange(
  session: ResolvedSession,
  newPassword: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sesi tidak aktif.');
  if (newPassword.length < 6) {
    throw new Error('Password baru minimal 6 karakter.');
  }
  if (newPassword === DEFAULT_INITIAL_PASSWORD) {
    throw new Error('Password baru tidak boleh sama dengan password default 12345678.');
  }

  await updatePassword(user, newPassword);

  const batch = writeBatch(db);
  for (const key of session.loginKeys) {
    const dirRef = doc(db, 'login_directory', key);
    const snap = await getDoc(dirRef);
    if (snap.exists()) {
      batch.update(dirRef, {
        mustChangePassword: false,
        uid: user.uid,
        passwordHint: 'Password pribadi aktif',
        updatedAt: serverTimestamp(),
      });
    }
  }

  if (session.role === 'wali' && session.santri) {
    batch.update(doc(db, 'santri', session.santri.id), {
      mustChangePassword: false,
      updatedAt: serverTimestamp(),
    });
  } else if (session.role === 'guru' && session.staffAssignment) {
    batch.update(doc(db, 'staff_assignments', session.staffAssignment.id), {
      mustChangePassword: false,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

export async function getSystemMeta(): Promise<SystemMeta | null> {
  try {
    const snap = await getDoc(doc(db, 'system_meta', 'rtaj_init'));
    return snap.exists() ? (snap.data() as SystemMeta) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'system_meta/rtaj_init');
  }
}

export async function importSantriFromCsv(rows: ParsedCsvSantri[]): Promise<{
  santriCount: number;
  guruCount: number;
}> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentikasi diperlukan.');

  // Each santri writes 3 docs (santri + 2 login_directory keys) -> chunk 130 * 3 = 390 ops (< 500 limit)
  const chunkSize = 130;
  const uniqueHalaqohs = new Set<string>();

  try {
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const santriId = cleanId(item.id, SCHEMA_LIMITS.idMax);
        const authEmail = buildAuthEmail(santriId, 1);
        uniqueHalaqohs.add(item.halaqoh);

        batch.set(doc(db, 'santri', santriId), {
          id: santriId,
          nama: item.nama.slice(0, SCHEMA_LIMITS.namaMax),
          noWa: item.noWa.slice(0, SCHEMA_LIMITS.noWaMax),
          halaqoh: item.halaqoh.slice(0, SCHEMA_LIMITS.halaqohMax),
          kelas: item.kelas.slice(0, SCHEMA_LIMITS.kelasMax),
          nominalInfaq: Math.max(0, Math.min(SCHEMA_LIMITS.maxNominal, item.nominalInfaq)),
          statusAktif: item.statusAktif,
          authEmail,
          authEpoch: 1,
          mustChangePassword: true,
          totalInfaqTercatat: 0,
          totalSetoranTercatat: 0,
          lastSetoranSummary: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const nameKey = `wali_${makeSlug(item.nama)}`;
        const idKey = `wali_id_${makeSlug(santriId)}`;
        const baseDir = {
          accountId: santriId,
          role: 'wali' as const,
          displayName: item.nama.slice(0, SCHEMA_LIMITS.namaMax),
          authEmail,
          authEpoch: 1,
          mustChangePassword: true,
          active: item.statusAktif === 'AKTIF',
          uid: '',
          passwordHint: 'Default: 12345678',
          updatedAt: serverTimestamp(),
        };
        batch.set(doc(db, 'login_directory', nameKey), { key: nameKey, ...baseDir });
        batch.set(doc(db, 'login_directory', idKey), { key: idKey, ...baseDir });
      }
      await batch.commit();
    }

    // Create Guru Halaqoh assignments automatically for each unique Halaqoh from CSV
    const halaqohArr = Array.from(uniqueHalaqohs);
    const guruBatch = writeBatch(db);
    for (const halaqohName of halaqohArr) {
      const slug = makeSlug(halaqohName);
      const staffId = `stf_${slug}`.slice(0, 64);
      const authEmail = buildAuthEmail(`guru_${slug}`, 1);
      const guruKey = `guru_${slug}`;

      guruBatch.set(doc(db, 'staff_assignments', staffId), {
        id: staffId,
        username: halaqohName.slice(0, 100),
        authEmail,
        authEpoch: 1,
        mustChangePassword: true,
        name: halaqohName.slice(0, SCHEMA_LIMITS.namaMax),
        role: 'guru',
        halaqohs: [halaqohName],
        status: 'AKTIF',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      guruBatch.set(doc(db, 'login_directory', guruKey), {
        key: guruKey,
        accountId: staffId,
        role: 'guru',
        displayName: halaqohName.slice(0, SCHEMA_LIMITS.namaMax),
        authEmail,
        authEpoch: 1,
        mustChangePassword: true,
        active: true,
        uid: '',
        passwordHint: 'Default: 12345678',
        updatedAt: serverTimestamp(),
      });
    }
    await guruBatch.commit();

    await setDoc(doc(db, 'system_meta', 'rtaj_init'), {
      id: 'rtaj_init',
      csvImported: true,
      totalSantriImported: rows.length,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });

    return { santriCount: rows.length, guruCount: halaqohArr.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'santri');
  }
}

export async function listAllSantriForAdmin(): Promise<Santri[]> {
  try {
    const snap = await getDocs(query(collection(db, 'santri'), limit(500)));
    return snap.docs
      .map((d) => d.data() as Santri)
      .sort((a, b) => a.id.localeCompare(b.id, 'id', { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'santri');
  }
}

export async function listSantriForGuru(halaqohs: string[]): Promise<Santri[]> {
  if (halaqohs.length === 0) return [];
  try {
    const batches: string[][] = [];
    for (let i = 0; i < halaqohs.length; i += 10) {
      batches.push(halaqohs.slice(i, i + 10));
    }
    const results: Santri[] = [];
    for (const group of batches) {
      const snap = await getDocs(
        query(collection(db, 'santri'), where('halaqoh', 'in', group), limit(200)),
      );
      snap.docs.forEach((d) => results.push(d.data() as Santri));
    }
    return results.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'santri');
  }
}

export interface UpsertSantriInput {
  id: string;
  nama: string;
  noWa: string;
  halaqoh: string;
  kelas: string;
  nominalInfaq: number;
  statusAktif: StatusAktif;
  existingSantri?: Santri | null;
}

export async function saveSantri(input: UpsertSantriInput): Promise<void> {
  const santriId = cleanId(input.id, SCHEMA_LIMITS.idMax);
  const isCreate = !input.existingSantri;
  const authEpoch = input.existingSantri?.authEpoch ?? 1;
  const authEmail = input.existingSantri?.authEmail ?? buildAuthEmail(santriId, authEpoch);
  const mustChangePassword = input.existingSantri?.mustChangePassword ?? true;

  const ref = doc(db, 'santri', santriId);
  const payloadBase = {
    nama: input.nama.trim().slice(0, SCHEMA_LIMITS.namaMax),
    noWa: input.noWa.trim().slice(0, SCHEMA_LIMITS.noWaMax),
    halaqoh: input.halaqoh.trim().slice(0, SCHEMA_LIMITS.halaqohMax),
    kelas: input.kelas.trim().slice(0, SCHEMA_LIMITS.kelasMax),
    nominalInfaq: Math.max(0, Math.min(SCHEMA_LIMITS.maxNominal, Number(input.nominalInfaq) || 0)),
    statusAktif: input.statusAktif,
    authEmail,
    authEpoch,
    mustChangePassword,
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    if (isCreate) {
      batch.set(ref, {
        id: santriId,
        ...payloadBase,
        totalInfaqTercatat: 0,
        totalSetoranTercatat: 0,
        lastSetoranSummary: '',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(ref, payloadBase);
    }

    const nameKey = `wali_${makeSlug(input.nama)}`;
    const idKey = `wali_id_${makeSlug(santriId)}`;
    const dirData = {
      accountId: santriId,
      role: 'wali' as const,
      displayName: payloadBase.nama,
      authEmail,
      authEpoch,
      mustChangePassword,
      active: input.statusAktif === 'AKTIF',
      uid: '',
      passwordHint: mustChangePassword ? 'Default: 12345678' : 'Password pribadi aktif',
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'login_directory', nameKey), { key: nameKey, ...dirData });
    batch.set(doc(db, 'login_directory', idKey), { key: idKey, ...dirData });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, `santri/${santriId}`);
  }
}

export async function resetSantriPasswordToDefault(santri: Santri): Promise<void> {
  const nextEpoch = (santri.authEpoch || 1) + 1;
  const nextEmail = buildAuthEmail(santri.id, nextEpoch);
  const nameKey = `wali_${makeSlug(santri.nama)}`;
  const idKey = `wali_id_${makeSlug(santri.id)}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'santri', santri.id), {
      authEmail: nextEmail,
      authEpoch: nextEpoch,
      mustChangePassword: true,
      updatedAt: serverTimestamp(),
    });
    const dirPayload = {
      accountId: santri.id,
      role: 'wali' as const,
      displayName: santri.nama,
      authEmail: nextEmail,
      authEpoch: nextEpoch,
      mustChangePassword: true,
      active: santri.statusAktif === 'AKTIF',
      uid: '',
      passwordHint: 'Direset ke 12345678',
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'login_directory', nameKey), { key: nameKey, ...dirPayload });
    batch.set(doc(db, 'login_directory', idKey), { key: idKey, ...dirPayload });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `santri/${santri.id}`);
  }
}

export async function deleteSantriRecord(santri: Santri): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'santri', santri.id));
    batch.delete(doc(db, 'login_directory', `wali_${makeSlug(santri.nama)}`));
    batch.delete(doc(db, 'login_directory', `wali_id_${makeSlug(santri.id)}`));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `santri/${santri.id}`);
  }
}

// --- Infaq Operations (2-Way: Admin Direct & Wali Proof Submission + Admin ACC) ---

export interface CreateInfaqInput {
  santri: Santri;
  bulan: string;
  tanggalBayar: string;
  nominal: number;
  kategori: InfaqKategori;
  metode: InfaqMetode;
  status: InfaqStatus;
  sumber: 'ADMIN' | 'WALI';
  buktiUrl?: string;
  nomorKuitansi: string;
  keterangan: string;
  recordedByName: string;
}

export async function createInfaqTransaction(input: CreateInfaqInput): Promise<InfaqTransaction> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentikasi diperlukan.');

  const txId = makeDocId('inf');
  const txRef = doc(db, 'santri', input.santri.id, 'infaq', txId);
  const santriRef = doc(db, 'santri', input.santri.id);

  const nominal = Math.max(1, Math.min(SCHEMA_LIMITS.maxNominal, Math.round(input.nominal)));
  const docData = {
    id: txId,
    santriId: input.santri.id,
    santriNama: input.santri.nama.slice(0, SCHEMA_LIMITS.namaMax),
    halaqoh: input.santri.halaqoh.slice(0, SCHEMA_LIMITS.halaqohMax),
    kelas: input.santri.kelas.slice(0, SCHEMA_LIMITS.kelasMax),
    bulan: input.bulan,
    tanggalBayar: input.tanggalBayar,
    nominal,
    kategori: input.kategori,
    metode: input.metode,
    status: input.status,
    sumber: input.sumber,
    buktiUrl: (input.buktiUrl ?? '').slice(0, SCHEMA_LIMITS.buktiMax),
    catatanAdmin: '',
    nomorKuitansi: input.nomorKuitansi.trim().slice(0, SCHEMA_LIMITS.kuitansiMax),
    keterangan: input.keterangan.trim().slice(0, SCHEMA_LIMITS.keteranganMax),
    recordedByUid: uid,
    recordedByName: input.recordedByName.trim().slice(0, SCHEMA_LIMITS.namaMax),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(txRef, docData);
    if (input.sumber === 'ADMIN' && (input.status === 'LUNAS' || input.status === 'SEBAGIAN')) {
      batch.update(santriRef, {
        totalInfaqTercatat: increment(nominal),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return docData as InfaqTransaction;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `santri/${input.santri.id}/infaq/${txId}`);
  }
}

export async function reviewInfaqSubmission(
  tx: InfaqTransaction,
  nextStatus: 'LUNAS' | 'SEBAGIAN' | 'DITOLAK',
  catatanAdmin: string,
  adjustedNominal?: number,
): Promise<void> {
  const txRef = doc(db, 'santri', tx.santriId, 'infaq', tx.id);
  const santriRef = doc(db, 'santri', tx.santriId);
  const finalNominal = adjustedNominal !== undefined ? Math.max(1, Math.round(adjustedNominal)) : tx.nominal;

  const wasCounted = tx.status === 'LUNAS' || tx.status === 'SEBAGIAN';
  const willCount = nextStatus === 'LUNAS' || nextStatus === 'SEBAGIAN';
  const delta = (willCount ? finalNominal : 0) - (wasCounted ? tx.nominal : 0);

  try {
    const batch = writeBatch(db);
    batch.update(txRef, {
      status: nextStatus,
      nominal: finalNominal,
      catatanAdmin: catatanAdmin.trim().slice(0, SCHEMA_LIMITS.catatanAdminMax),
      updatedAt: serverTimestamp(),
    });
    if (delta !== 0) {
      batch.update(santriRef, {
        totalInfaqTercatat: increment(delta),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `santri/${tx.santriId}/infaq/${tx.id}`);
  }
}

export async function deleteInfaqTransaction(tx: InfaqTransaction): Promise<void> {
  const txRef = doc(db, 'santri', tx.santriId, 'infaq', tx.id);
  const santriRef = doc(db, 'santri', tx.santriId);
  const wasCounted = tx.status === 'LUNAS' || tx.status === 'SEBAGIAN';
  try {
    const batch = writeBatch(db);
    batch.delete(txRef);
    if (wasCounted) {
      batch.update(santriRef, {
        totalInfaqTercatat: increment(-tx.nominal),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `santri/${tx.santriId}/infaq/${tx.id}`);
  }
}

export async function listSantriInfaq(santriId: string): Promise<InfaqTransaction[]> {
  try {
    const snap = await getDocs(query(collection(db, 'santri', santriId, 'infaq'), limit(100)));
    return snap.docs
      .map((d) => d.data() as InfaqTransaction)
      .sort((a, b) => b.tanggalBayar.localeCompare(a.tanggalBayar));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `santri/${santriId}/infaq`);
  }
}

export async function listAllInfaqForAdmin(): Promise<InfaqTransaction[]> {
  try {
    const snap = await getDocs(query(collectionGroup(db, 'infaq'), limit(500)));
    return snap.docs
      .map((d) => d.data() as InfaqTransaction)
      .sort((a, b) => b.tanggalBayar.localeCompare(a.tanggalBayar));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'collectionGroup/infaq');
  }
}

// --- Setoran Operations ---

export interface CreateSetoranInput {
  santri: Santri;
  tanggal: string;
  jenis: SetoranJenis;
  juz: number;
  surah: string;
  ayatMulai: number;
  ayatSelesai: number;
  jumlahBaris: number;
  predikat: SetoranPredikat;
  catatanGuru: string;
  guruNama: string;
}

export async function createSetoranRecord(input: CreateSetoranInput): Promise<SetoranRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Autentikasi diperlukan.');

  const setoranId = makeDocId('set');
  const setoranRef = doc(db, 'santri', input.santri.id, 'setoran', setoranId);
  const santriRef = doc(db, 'santri', input.santri.id);

  const ayatMulai = Math.max(1, Math.min(286, Math.round(input.ayatMulai)));
  const ayatSelesai = Math.max(ayatMulai, Math.min(286, Math.round(input.ayatSelesai)));
  const juz = Math.max(1, Math.min(30, Math.round(input.juz)));
  const jumlahBaris = Math.max(0, Math.min(300, Math.round(input.jumlahBaris)));
  const surah = input.surah.trim().slice(0, SCHEMA_LIMITS.surahMax);

  const summary = `${input.jenis} · ${surah} (${ayatMulai}-${ayatSelesai}) · ${input.predikat}`.slice(
    0,
    SCHEMA_LIMITS.lastSetoranSummaryMax,
  );

  const docData = {
    id: setoranId,
    santriId: input.santri.id,
    santriNama: input.santri.nama.slice(0, SCHEMA_LIMITS.namaMax),
    halaqoh: input.santri.halaqoh.slice(0, SCHEMA_LIMITS.halaqohMax),
    kelas: input.santri.kelas.slice(0, SCHEMA_LIMITS.kelasMax),
    tanggal: input.tanggal,
    jenis: input.jenis,
    juz,
    surah,
    ayatMulai,
    ayatSelesai,
    jumlahBaris,
    predikat: input.predikat,
    catatanGuru: input.catatanGuru.trim().slice(0, SCHEMA_LIMITS.catatanGuruMax),
    guruUid: uid,
    guruNama: input.guruNama.trim().slice(0, SCHEMA_LIMITS.namaMax),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(setoranRef, docData);
    batch.update(santriRef, {
      totalSetoranTercatat: increment(1),
      lastSetoranSummary: summary,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return docData as SetoranRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `santri/${input.santri.id}/setoran/${setoranId}`);
  }
}

export async function deleteSetoranRecord(record: SetoranRecord): Promise<void> {
  const setoranRef = doc(db, 'santri', record.santriId, 'setoran', record.id);
  const santriRef = doc(db, 'santri', record.santriId);
  try {
    const batch = writeBatch(db);
    batch.delete(setoranRef);
    batch.update(santriRef, {
      totalSetoranTercatat: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `santri/${record.santriId}/setoran/${record.id}`);
  }
}

export async function listSantriSetoran(santriId: string): Promise<SetoranRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'santri', santriId, 'setoran'), limit(100)));
    return snap.docs
      .map((d) => d.data() as SetoranRecord)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `santri/${santriId}/setoran`);
  }
}

export async function listAllSetoranForAdmin(): Promise<SetoranRecord[]> {
  try {
    const snap = await getDocs(query(collectionGroup(db, 'setoran'), limit(500)));
    return snap.docs
      .map((d) => d.data() as SetoranRecord)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'collectionGroup/setoran');
  }
}

export async function listRecordsForSantriBatch(santriIds: string[]): Promise<{
  infaq: InfaqTransaction[];
  setoran: SetoranRecord[];
}> {
  if (santriIds.length === 0) return { infaq: [], setoran: [] };
  const infaqLists = await Promise.all(santriIds.map((id) => listSantriInfaq(id)));
  const setoranLists = await Promise.all(santriIds.map((id) => listSantriSetoran(id)));

  return {
    infaq: infaqLists.flat().sort((a, b) => b.tanggalBayar.localeCompare(a.tanggalBayar)),
    setoran: setoranLists.flat().sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
  };
}

// --- Staff / Guru Halaqoh Management ---

export async function listStaffAssignments(): Promise<StaffAssignment[]> {
  try {
    const snap = await getDocs(query(collection(db, 'staff_assignments'), limit(100)));
    return snap.docs
      .map((d) => d.data() as StaffAssignment)
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staff_assignments');
  }
}

export async function saveStaffAssignment(input: {
  existing?: StaffAssignment | null;
  name: string;
  halaqohs: string[];
  status: StatusAktif;
}): Promise<void> {
  const slug = makeSlug(input.name);
  const staffId = input.existing?.id ?? `stf_${slug}`.slice(0, 64);
  const authEpoch = input.existing?.authEpoch ?? 1;
  const authEmail = input.existing?.authEmail ?? buildAuthEmail(`guru_${slug}`, authEpoch);
  const mustChangePassword = input.existing?.mustChangePassword ?? true;

  const ref = doc(db, 'staff_assignments', staffId);
  const payload = {
    username: input.name.trim().slice(0, 100),
    authEmail,
    authEpoch,
    mustChangePassword,
    name: input.name.trim().slice(0, SCHEMA_LIMITS.namaMax),
    role: 'guru' as const,
    halaqohs: input.halaqohs.slice(0, SCHEMA_LIMITS.maxGuruHalaqohs),
    status: input.status,
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    if (input.existing) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, {
        id: staffId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }

    const dirKey = `guru_${slug}`;
    batch.set(doc(db, 'login_directory', dirKey), {
      key: dirKey,
      accountId: staffId,
      role: 'guru',
      displayName: payload.name,
      authEmail,
      authEpoch,
      mustChangePassword,
      active: input.status === 'AKTIF',
      uid: '',
      passwordHint: mustChangePassword ? 'Default: 12345678' : 'Password pribadi aktif',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, input.existing ? OperationType.UPDATE : OperationType.CREATE, `staff_assignments/${staffId}`);
  }
}

export async function resetGuruPasswordToDefault(staff: StaffAssignment): Promise<void> {
  const nextEpoch = (staff.authEpoch || 1) + 1;
  const slug = makeSlug(staff.name);
  const nextEmail = buildAuthEmail(`guru_${slug}`, nextEpoch);
  const dirKey = `guru_${slug}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'staff_assignments', staff.id), {
      authEmail: nextEmail,
      authEpoch: nextEpoch,
      mustChangePassword: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'login_directory', dirKey), {
      key: dirKey,
      accountId: staff.id,
      role: 'guru',
      displayName: staff.name,
      authEmail: nextEmail,
      authEpoch: nextEpoch,
      mustChangePassword: true,
      active: staff.status === 'AKTIF',
      uid: '',
      passwordHint: 'Direset ke 12345678',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staff_assignments/${staff.id}`);
  }
}

export async function deleteStaffAssignment(staff: StaffAssignment): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'staff_assignments', staff.id));
    batch.delete(doc(db, 'login_directory', `guru_${makeSlug(staff.name)}`));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staff_assignments/${staff.id}`);
  }
}
