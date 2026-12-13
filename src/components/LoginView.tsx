import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { ResolvedSession, UserRole } from '../types/domain';
import {
  completeMandatoryPasswordChange,
  signInWithRoleCredentials,
} from '../services/firestoreService';

interface LoginViewProps {
  onLoginSuccess?: () => void;
}

const ROLE_OPTIONS: { id: UserRole; label: string; desc: string }[] = [
  { id: 'wali', label: 'Wali Santri', desc: 'Infaq & hafalan anak' },
  { id: 'guru', label: 'Guru Halaqoh', desc: 'Input setoran binaan' },
  { id: 'admin', label: 'Admin', desc: 'Kelola seluruh sistem' },
];

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [role, setRole] = useState<UserRole>('wali');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showEmailProviderGuide, setShowEmailProviderGuide] = useState(false);

  const usernameLabel =
    role === 'wali'
      ? 'Nama Lengkap Santri (atau ID Santri)'
      : role === 'guru'
        ? 'Nama Ustadz / Ustadzah / Halaqoh'
        : 'Username Admin';

  const usernamePlaceholder =
    role === 'wali'
      ? 'Contoh: Ahmad Fauzan atau SNT-001'
      : role === 'guru'
        ? 'Contoh: Ustadz Zakaria'
        : 'admin';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setShowEmailProviderGuide(false);
    try {
      await signInWithRoleCredentials(role, username, password);
      onLoginSuccess?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk ke portal.';
      if (msg === 'EMAIL_PASSWORD_DISABLED') {
        setShowEmailProviderGuide(true);
        setErrorMsg(
          'Metode login Username/Password (Email/Password Provider) belum diaktifkan di Firebase Console proyek ini.',
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <img
              src="/assets/aistudio/Logo_Full_Color_d530a31c.png"
              alt="Logo Rumah Tahfidz Al Jazary"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-200"
            />
            <span className="font-display font-bold text-slate-900 text-base tracking-tight whitespace-nowrap shrink-0">
              Rumah Tahfidz Al Jazary
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#peran" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Masuk Portal
            </a>
            <a href="#fitur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Layanan Sistem
            </a>
          </nav>
          <a
            href="#peran"
            className="lg:hidden px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Login Akun
          </a>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-amber-700 tracking-wide mb-3">
              Sistem Administrasi &amp; Mutaba&apos;ah Santri
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-bold text-slate-900 leading-[1.15] tracking-tight text-balance mb-5">
              Pencatatan Infaq &amp; Setoran Hafalan Rumah Tahfidz Al Jazary
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Masuk sesuai peran Anda tanpa memerlukan akun Google. Wali santri masuk menggunakan nama santri dengan password awal standar <span className="font-mono font-semibold text-slate-900">12345678</span>, lalu mengganti password pribadi saat login pertama.
            </p>

            <div id="fitur" className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-slate-200 pt-7">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Infaq 2 Arah</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Wali melapor bukti transfer untuk di-ACC Admin, atau Admin mencatat pembayaran langsung dan mengirim nota ke WhatsApp.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1.5">
                  <BookOpen className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Setoran &amp; Rekap</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Guru halaqoh mencatat Ziyadah, Muraja&apos;ah, dan Tasmi&apos; santri binaannya dengan rekap hafalan otomatis.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1.5">
                  <ShieldCheck className="w-4 h-4 text-slate-800 shrink-0" />
                  <span>Privat per Peran</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Wali hanya melihat data anaknya sendiri, Guru hanya halaqohnya, dan Admin mengelola seluruh lembaga.
                </p>
              </div>
            </div>
          </div>

          <div id="peran" className="lg:col-span-6 flex flex-col justify-center">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <div className="flex items-center gap-4 pb-5 border-b border-slate-200">
                <img
                  src="/assets/aistudio/Logo_Full_Color_d530a31c.png"
                  alt="Lambang Rumah Tahfidz Al Jazary"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Masuk ke Portal RTAJ
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih peran Anda lalu masukkan nama/username &amp; password
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="pt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Pilih Peran Masuk
                  </label>
                  <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
                    {ROLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setRole(opt.id);
                          setErrorMsg(null);
                          if (opt.id === 'admin' && !username.trim()) {
                            setUsername('admin');
                          } else if (opt.id !== 'admin' && username.trim().toLowerCase() === 'admin') {
                            setUsername('');
                          }
                        }}
                        className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer text-center ${
                          role === opt.id
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    {ROLE_OPTIONS.find((r) => r.id === role)?.desc}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {usernameLabel}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={usernamePlaceholder}
                      className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Password
                    </label>
                    <span className="text-[11px] text-slate-500 font-mono">
                      Default awal: 12345678
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
                    <p className="font-medium">{errorMsg}</p>
                    {showEmailProviderGuide && (
                      <div className="pt-2 border-t border-red-200 space-y-1.5 text-[11px] text-red-900">
                        <p className="font-semibold">Langkah Aktivasi di Firebase Console:</p>
                        <ol className="list-decimal pl-4 space-y-1">
                          <li>Buka Authentication &rarr; Sign-in method pada Firebase Console proyek.</li>
                          <li>Klik <strong>Email/Password</strong>, aktifkan toggle <strong>Enable</strong>, lalu tekan <strong>Save</strong>.</li>
                          <li>Kembali ke halaman ini dan klik tombol <strong>Masuk ke Portal</strong>.</li>
                        </ol>
                        <a
                          href="https://console.firebase.google.com/project/gen-lang-client-0810303390/authentication/providers"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-red-900 underline pt-1"
                        >
                          Buka Firebase Authentication Providers
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <span>{loading ? 'Memverifikasi Akun...' : 'Masuk ke Portal'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-500 space-y-1 leading-relaxed">
                  <p>
                    Login pertama kali menggunakan password <span className="font-mono font-semibold text-slate-700">12345678</span>, kemudian Anda wajib membuat password baru yang tersimpan otomatis di database.
                  </p>
                  <p>
                    Lupa password? Hubungi Admin Rumah Tahfidz Al Jazary untuk mereset kembali ke <span className="font-mono">12345678</span>.
                  </p>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Rumah Tahfidz Al Jazary</span>
          <span>Sistem Pencatatan Infaq &amp; Mutaba&apos;ah Tahfidz</span>
        </div>
      </footer>
    </div>
  );
};

interface ForceChangePasswordViewProps {
  session: ResolvedSession;
  onPasswordChanged: () => Promise<void>;
  onSignOut: () => void;
}

export const ForceChangePasswordView: React.FC<ForceChangePasswordViewProps> = ({
  session,
  onPasswordChanged,
  onSignOut,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword.length < 6) {
      setErrorMsg('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword === '12345678') {
      setErrorMsg('Password baru tidak boleh sama dengan password default 12345678.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    setSaving(true);
    try {
      await completeMandatoryPasswordChange(session, newPassword);
      await onPasswordChanged();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui password. Silakan keluar dan masuk kembali.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-7 space-y-5">
        <div className="flex items-center gap-3.5 pb-4 border-b border-slate-200">
          <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5 text-amber-700" />
          </div>
          <div>
            <h1 className="font-display text-base font-bold text-slate-900">
              Wajib Ganti Password Awal
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {session.displayName} ({session.role.toUpperCase()})
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Demi keamanan data santri dan infaq, Anda wajib mengganti password awal (<span className="font-mono font-semibold">12345678</span>) sebelum mengakses portal. Password baru akan tersimpan di database akun Anda.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Password Baru (minimal 6 karakter)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Masukkan password baru"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Ulangi Password Baru
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang password baru"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Keluar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 px-4 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan Password...' : 'Simpan Password & Masuk Portal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
