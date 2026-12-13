import React, { useState } from 'react';
import { LogOut, Menu, RefreshCw, X } from 'lucide-react';
import type { UserRole } from '../types/domain';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

interface AppShellProps {
  role: UserRole;
  effectiveRole: UserRole;
  onPreviewRoleChange?: (role: UserRole) => void;
  userName: string;
  userEmail: string;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  breadcrumbTitle: string;
  primaryAction?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  onSignOut: () => void;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin Lembaga',
  guru: 'Guru Halaqoh',
  wali: 'Wali Santri',
};

export const AppShell: React.FC<AppShellProps> = ({
  role,
  effectiveRole,
  onPreviewRoleChange,
  userName,
  userEmail,
  navItems,
  activeTab,
  onTabChange,
  breadcrumbTitle,
  primaryAction,
  onRefresh,
  refreshing,
  onSignOut,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/aistudio/Logo_Full_Color_d530a31c.png"
            alt="Logo Rumah Tahfidz Al Jazary"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <span className="font-display font-bold text-sm text-slate-900 truncate">
            RTAJ Al Jazary
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <p className="text-[11px] font-medium text-slate-500">Peran Aktif</p>
        <p className="text-xs font-semibold text-slate-900 mt-0.5">
          {ROLE_LABELS[effectiveRole]}
        </p>
      </div>

      {role === 'admin' && onPreviewRoleChange && (
        <div className="px-4 py-3 border-b border-slate-200">
          <p className="text-[11px] font-medium text-slate-500 mb-2">Pratinjau Tampilan</p>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['admin', 'guru', 'wali'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  onPreviewRoleChange(r);
                  setMobileOpen(false);
                }}
                className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  effectiveRole === r
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r === 'admin' ? 'Admin' : r === 'guru' ? 'Guru' : 'Wali'}
              </button>
            ))}
          </div>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTabChange(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 truncate">{userName}</p>
          <p className="text-[11px] text-slate-500 truncate">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-3.5 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-2.5 sm:gap-6">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-sm sm:text-lg font-semibold text-slate-900 truncate">
              {breadcrumbTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label="Muat ulang data"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 border border-slate-200 bg-white text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Segarkan</span>
              </button>
            )}
            {primaryAction}
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
};
