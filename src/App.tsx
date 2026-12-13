import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth } from './lib/firebase';
import { resolveUserSession } from './services/firestoreService';
import type { ResolvedSession } from './types/domain';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ForceChangePasswordView, LoginView } from './components/LoginView';
import { AdminDashboard } from './components/AdminDashboard';
import { GuruDashboard } from './components/GuruDashboard';
import { WaliDashboard } from './components/WaliDashboard';

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [session, setSession] = useState<ResolvedSession | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const loadSessionForUser = useCallback(async (user: User | null) => {
    setSessionError(null);
    if (!user) {
      setSession(null);
      setAuthReady(true);
      return;
    }

    try {
      let resolved: ResolvedSession | null = null;
      try {
        resolved = await resolveUserSession(user);
      } catch (firstErr) {
        // Handle slight race during first-time Admin bootstrap setDoc
        if ((user.email ?? '').toLowerCase() === 'admin.v1@rtaj.local') {
          await new Promise((r) => setTimeout(r, 700));
          resolved = await resolveUserSession(user);
        } else {
          throw firstErr;
        }
      }
      setSession(resolved);
    } catch (err) {
      setSessionError(
        err instanceof Error ? err.message : 'Gagal memuat profil pengguna.',
      );
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await loadSessionForUser(user);
    });

    return unsubscribe;
  }, [loadSessionForUser]);

  const handleRefreshSession = useCallback(async () => {
    if (auth.currentUser) {
      await loadSessionForUser(auth.currentUser);
    }
  }, [loadSessionForUser]);

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl px-8 py-6 text-center space-y-3">
          <img
            src="/assets/aistudio/Logo_Full_Color_d530a31c.png"
            alt="Logo Rumah Tahfidz Al Jazary"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-full object-cover mx-auto border border-slate-200"
          />
          <p className="text-sm font-medium text-slate-700">
            Menyiapkan Portal Rumah Tahfidz Al Jazary...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView onLoginSuccess={handleRefreshSession} />;
  }

  if (sessionError || !session) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Gagal Memuat Sesi Pengguna
          </h2>
          <p className="text-xs text-slate-600 break-words">
            {sessionError || 'Data sesi tidak ditemukan.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefreshSession()}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (session.mustChangePassword) {
    return (
      <ForceChangePasswordView
        session={session}
        onPasswordChanged={handleRefreshSession}
        onSignOut={handleSignOut}
      />
    );
  }

  if (session.role === 'admin') {
    return (
      <AdminDashboard
        userUid={firebaseUser.uid}
        userName={session.displayName}
        userEmail="Admin Lembaga RTAJ"
        onSignOut={handleSignOut}
      />
    );
  }

  if (session.role === 'guru') {
    return (
      <GuruDashboard
        userUid={firebaseUser.uid}
        userName={session.staffAssignment?.name || session.displayName}
        userEmail={`Guru Halaqoh · ${session.guruHalaqohs.join(', ')}`}
        assignedHalaqohs={session.guruHalaqohs}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <WaliDashboard
      userUid={firebaseUser.uid}
      userName={session.displayName}
      userEmail={session.santri ? `${session.santri.id} · ${session.santri.halaqoh}` : 'Wali Santri'}
      santri={session.santri}
      onSignOut={handleSignOut}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
