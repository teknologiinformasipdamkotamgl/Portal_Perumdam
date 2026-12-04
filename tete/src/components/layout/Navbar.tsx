'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { PORTAL_URL, withBasePath } from '@/lib/urls';
import {
  FileSignature,
  PlusCircle,
  KeyRound,
  LogOut,
  Shield,
  Lock,
  Loader2,
  Check,
  X,
  ShieldCheck,
  ChevronDown,
  Layers,
  Sparkles,
  LayoutGrid,
} from 'lucide-react';
import { AuthSessionUser } from '@/lib/auth';
import { ROLE_DESCRIPTIONS } from '@/lib/rbac';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Modal Ganti Password State
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);
  const [changePasswordError, setChangePasswordError] = useState<string | null>(null);
  const [changePasswordSuccess, setChangePasswordSuccess] = useState(false);

  const fetchSession = async () => {
    try {
      const res = await fetch(withBasePath('/api/auth/me'));
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
      } else {
        setUser(null);
        if (pathname !== '/login' && pathname !== '/forgot-password' && pathname !== '/reset-password') {
          router.push('/login');
        }
      }
    } catch {
      setUser(null);
      if (pathname !== '/login' && pathname !== '/forgot-password' && pathname !== '/reset-password') {
        router.push('/login');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSession();
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch(withBasePath('/api/auth/logout'), { method: 'POST' });
      setUser(null);
      // Logout serentak via Portal SSO Terpusat
      window.location.href = `${PORTAL_URL}/api/auth/signout?callbackUrl=${encodeURIComponent(`${PORTAL_URL}/login`)}`;
    } catch (err) {
      console.error(err);
      window.location.href = `${PORTAL_URL}/login`;
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangePasswordError(null);
    setChangePasswordSuccess(false);

    if (newPassword !== confirmPassword) {
      setChangePasswordError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    if (newPassword.length < 6) {
      setChangePasswordError('Kata sandi baru minimal harus 6 karakter.');
      return;
    }

    try {
      setIsSubmittingPassword(true);
      const res = await fetch(withBasePath('/api/auth/change-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();
      if (data.success) {
        setChangePasswordSuccess(true);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => {
          setIsChangePasswordOpen(false);
          setChangePasswordSuccess(false);
        }, 1500);
      } else {
        setChangePasswordError(data.error || 'Gagal mengubah kata sandi.');
      }
    } catch {
      setChangePasswordError('Terjadi kesalahan jaringan.');
    } finally {
      setIsSubmittingPassword(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-xl border-b border-white/[0.08] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Judul Sistem */}
          <Link href={user ? '/' : '/login'} className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-lg bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400">
              <FileSignature className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-xs sm:text-base tracking-tight text-white block leading-tight truncate">
                Tanda Tangan Elektronik
              </span>
              <span className="hidden sm:block text-[11px] text-slate-400">
                Perumda Air Minum Kota Magelang
              </span>
            </div>
          </Link>

          {/* Navigasi Utama */}
          <nav className="flex items-center gap-2 sm:gap-3">
            <a
              href={`${PORTAL_URL}?from_module=1`}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/40 text-cyan-400 hover:bg-cyan-900/60 hover:text-cyan-300 transition-all shadow-xs"
              title="Kembali ke Portal SSO Terpadu"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kembali ke Portal</span>
            </a>

            <Link
              href="/"
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all ${
                pathname === '/'
                  ? 'text-white bg-white/10 shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Dashboard
            </Link>

            {/* Menu RBAC Khusus Admin */}
            {user?.role === 'ADMIN' && (
              <Link
                href="/users"
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  pathname === '/users'
                    ? 'text-white bg-white/10 shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-purple-400" />
                <span>Pengguna & RBAC</span>
              </Link>
            )}

            <Link
              href="/documents/new"
              className="flex items-center gap-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 px-3.5 py-2 rounded-lg transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Inisiasi Dokumen</span>
              <span className="sm:hidden">Baru</span>
            </Link>

            <ThemeToggle />

            {/* Profil User / Dropdown */}
            {loading ? (
              <div className="w-8 h-8 rounded-full bg-slate-900 border border-white/10 flex items-center justify-center">
                <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
              </div>
            ) : user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl border border-white/10 bg-slate-900/60 hover:bg-slate-800/80 transition-all text-left"
                >
                  <div className="w-6 h-6 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 flex items-center justify-center text-xs font-bold uppercase">
                    {user.name.charAt(0)}
                  </div>
                  <div className="hidden md:block leading-none pr-1">
                    <span className="text-xs font-bold text-slate-200 block truncate max-w-[120px]">
                      {user.name}
                    </span>
                    <span className="text-[9px] font-mono text-indigo-400 uppercase tracking-wider block">
                      {user.role}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {/* Dropdown Menu */}
                {isDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-60 bg-slate-900 rounded-2xl shadow-2xl border border-white/10 py-1.5 z-50 animate-in fade-in"
                    onClick={() => setIsDropdownOpen(false)}
                  >
                    <div className="px-4 py-2.5 border-b border-white/[0.08]">
                      <p className="text-xs font-bold text-white truncate">
                        {user.name}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono truncate">
                        {user.email}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          {user.role}
                        </span>
                        {user.department && (
                          <span className="text-[10px] text-slate-400 truncate">
                            &bull; {user.department}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-1 space-y-0.5">
                      <a
                        href={`${PORTAL_URL}?from_module=1`}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-cyan-400 hover:text-cyan-300 hover:bg-cyan-950/40 rounded-xl transition-colors cursor-pointer"
                      >
                        <LayoutGrid className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Kembali ke Portal SSO</span>
                      </a>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsDropdownOpen(false);
                          setIsChangePasswordOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 rounded-xl transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                        <span>Ganti Kata Sandi</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-950/30 rounded-xl transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar Sistem</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white transition-all"
              >
                Masuk
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Modal Ganti Password */}
      {isChangePasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-white/10 rounded-2xl max-w-md w-full p-6 shadow-2xl relative text-white">
            <button
              onClick={() => setIsChangePasswordOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Ganti Kata Sandi
                </h3>
                <p className="text-xs text-slate-400">
                  Perbarui kata sandi akun internal Anda
                </p>
              </div>
            </div>

            {changePasswordError && (
              <div className="mb-4 p-3 bg-rose-950/50 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
                {changePasswordError}
              </div>
            )}

            {changePasswordSuccess && (
              <div className="mb-4 p-3 bg-emerald-950/50 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Kata sandi berhasil diperbarui!</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Kata Sandi Saat Ini
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Kata Sandi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  className="w-full px-3 py-2 text-xs bg-slate-950 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsChangePasswordOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white rounded-xl hover:bg-white/5"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPassword}
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-md transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmittingPassword && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>Simpan Kata Sandi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
