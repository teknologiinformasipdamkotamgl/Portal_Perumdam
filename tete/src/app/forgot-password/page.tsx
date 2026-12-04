'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { withBasePath } from '@/lib/urls';
import {
  Mail,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  Loader2,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Fingerprint,
} from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetData, setResetData] = useState<{
    resetToken: string;
    resetUrl: string;
    email: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(withBasePath('/api/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      if (data.success) {
        if (data.resetToken) {
          setResetData({
            resetToken: data.resetToken,
            resetUrl: data.resetUrl,
            email: data.email,
          });
        } else {
          alert(data.message);
        }
      } else {
        setError(data.error || 'Terjadi kesalahan saat memproses token.');
      }
    } catch {
      setError('Gagal menghubungi server autentikasi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center crypto-grid-dark p-4 selection:bg-indigo-600 selection:text-white">
      <div className="max-w-md w-full space-y-5">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-xs font-mono font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>&larr; KEMBALI KE PORTAL LOGIN</span>
        </Link>

        <div className="bg-[#0b0f19]/90 border border-white/10 rounded-3xl p-7 sm:p-9 shadow-2xl backdrop-blur-2xl space-y-6">
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">
              Pemulihan Akses Vault
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Masukkan alamat email terdaftar untuk meng-generate token pemulihan kata sandi sekali pakai.
            </p>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-950/40 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!resetData ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Alamat Email Akun
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@internal.corp"
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-slate-900/90 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-indigo-500 to-sky-600 hover:from-indigo-400 hover:to-sky-500 shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi Email...</span>
                  </>
                ) : (
                  <>
                    <span>Generate Token Pemulihan</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="p-4 bg-emerald-950/30 border border-emerald-500/30 rounded-2xl space-y-3.5 text-left animate-in fade-in">
              <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Token Keamanan Berhasil Dibuat</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Token reset sementara telah diterbitkan untuk akun{' '}
                <strong className="text-white font-mono">{resetData.email}</strong>.
              </p>
              <div className="bg-slate-950 p-3 rounded-xl border border-white/10 space-y-1">
                <span className="text-[10px] font-mono text-slate-400 block uppercase">
                  Security Token (Expired 1 Jam):
                </span>
                <code className="text-xs font-mono text-emerald-400 break-all select-all block">
                  {resetData.resetToken}
                </code>
              </div>
              <Link
                href={resetData.resetUrl}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md transition-all"
              >
                <span>Buka Reset Kata Sandi Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
