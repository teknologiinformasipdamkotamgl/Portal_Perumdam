'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { withBasePath } from '@/lib/urls';
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldCheck,
  Plus,
  Loader2,
  Sparkles,
  Layers,
  ChevronRight,
  Search,
  Filter,
} from 'lucide-react';

interface Signer {
  id: string;
  signOrder: number;
  status: 'WAITING' | 'READY' | 'SIGNED' | 'REJECTED';
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

interface DocumentItem {
  id: string;
  title: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';
  currentStep: number;
  createdAt: string;
  signers: Signer[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED'>('ALL');
  const [search, setSearch] = useState('');

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const res = await fetch(withBasePath('/api/documents'));
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (data.success) {
        setDocuments(data.data);
      }
    } catch (err) {
      console.error('Gagal mengambil daftar dokumen:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const countTotal = documents.length;
  const countInProgress = documents.filter((d) => d.status === 'IN_PROGRESS').length;
  const countCompleted = documents.filter((d) => d.status === 'COMPLETED').length;
  const countRejected = documents.filter((d) => d.status === 'REJECTED').length;

  const filteredDocs = documents
    .filter((doc) => {
      if (filter === 'ALL') return true;
      return doc.status === filter;
    })
    .filter((doc) => {
      if (!search.trim()) return true;
      return (
        doc.title.toLowerCase().includes(search.toLowerCase()) ||
        doc.signers.some((s) => s.user.name.toLowerCase().includes(search.toLowerCase()))
      );
    });

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Top Banner / Hero Header */}
      <div className="rounded-xl bg-slate-900 text-white p-6 border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-medium text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Mesin sekuensial SHA-256 aktif
            </div>

            <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-white leading-tight">
              Manajemen Dokumen & Persetujuan
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Pantau draf perjanjian, jalankan persetujuan berurutan, dan verifikasi sertifikat integritas SHA-256.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/documents/new"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs sm:text-sm rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Inisiasi Dokumen Baru</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Metric Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl glass-panel relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Dokumen
            </span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-semibold tabular-nums text-slate-900 mt-2.5">
            {countTotal}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Seluruh berkas terdaftar
          </span>
        </div>

        <div className="p-5 rounded-2xl glass-panel border-blue-200/60 relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-700 uppercase tracking-wider">
              Sedang Berjalan
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-semibold tabular-nums text-blue-900 mt-2.5">
            {countInProgress}
          </div>
          <span className="text-[11px] text-blue-600/80 mt-1 block">
            Menunggu giliran penandatangan
          </span>
        </div>

        <div className="p-5 rounded-2xl glass-panel border-emerald-200/60 relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Telah Disahkan
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-emerald-900 mt-2.5">
            {countCompleted}
          </div>
          <span className="text-[11px] text-emerald-600/80 mt-1 block">
            Terkunci dengan halaman sertifikat
          </span>
        </div>

        <div className="p-5 rounded-2xl glass-panel border-rose-200/60 relative overflow-hidden transition-all hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700 uppercase tracking-wider">
              Ditolak / Batal
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-rose-900 mt-2.5">
            {countRejected}
          </div>
          <span className="text-[11px] text-rose-600/80 mt-1 block">
            Alur persetujuan dibatalkan
          </span>
        </div>
      </div>

      {/* Main Section: Search, Filters, and Documents Feed */}
      <div className="rounded-3xl glass-panel overflow-hidden border border-slate-200/80">
        {/* Search & Filter Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-200/60 bg-white/60 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul dokumen atau nama signer..."
              className="w-full pl-10 pr-3 py-2 text-xs bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
            {(
              [
                { key: 'ALL', label: `Semua (${countTotal})` },
                { key: 'IN_PROGRESS', label: `Berjalan (${countInProgress})` },
                { key: 'COMPLETED', label: `Selesai (${countCompleted})` },
                { key: 'REJECTED', label: `Ditolak (${countRejected})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  filter === tab.key
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 border border-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content Feed */}
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center text-slate-400 space-y-2">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <span className="text-xs font-medium">Sinkronisasi repositori dokumen...</span>
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">Tidak ada dokumen ditemukan</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Tidak ada berkas yang cocok dengan filter atau kata kunci pencarian Anda.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredDocs.map((doc) => {
              const isCompleted = doc.status === 'COMPLETED';
              const isInProgress = doc.status === 'IN_PROGRESS';
              const isRejected = doc.status === 'REJECTED';

              return (
                <div
                  key={doc.id}
                  className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-slate-50/70 transition-colors group"
                >
                  <div className="space-y-3 max-w-2xl">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1.5 ${
                          isCompleted
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                            : isInProgress
                            ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                            : isRejected
                            ? 'bg-rose-50 text-rose-700 border border-rose-200/80'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isCompleted
                              ? 'bg-emerald-500'
                              : isInProgress
                              ? 'bg-blue-500 animate-pulse'
                              : isRejected
                              ? 'bg-rose-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        {doc.status}
                      </span>

                      <span className="text-[11px] text-slate-400 font-mono">
                        ID: {doc.id.substring(0, 10)}...
                      </span>

                      <span className="text-[11px] text-slate-400">
                        &bull; {new Date(doc.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug">
                      {doc.title}
                    </h3>

                    {/* Timeline Beads Alur Sekuensial */}
                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      {doc.signers.map((signer, idx) => (
                        <React.Fragment key={signer.id}>
                          <div
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all ${
                              signer.status === 'SIGNED'
                                ? 'bg-emerald-50/90 text-emerald-800 border-emerald-200/80'
                                : signer.status === 'READY'
                                ? 'bg-blue-50 text-blue-800 border-blue-300 ring-2 ring-blue-500/20'
                                : signer.status === 'REJECTED'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-slate-50 text-slate-400 border-slate-200/70'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                                signer.status === 'SIGNED'
                                  ? 'bg-emerald-600 text-white'
                                  : signer.status === 'READY'
                                  ? 'bg-blue-600 text-white'
                                  : signer.status === 'REJECTED'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {signer.signOrder}
                            </span>
                            <span>{signer.user.name.split(' ')[0]}</span>
                            <span className="text-[9px] opacity-70">
                              ({signer.user.role})
                            </span>
                          </div>

                          {idx < doc.signers.length - 1 && (
                            <span className="text-slate-300 text-xs font-bold">➔</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-start lg:self-center shrink-0">
                    {isCompleted && (
                      <Link
                        href={`/documents/${doc.id}/audit`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-xl transition-all shadow-2xs"
                      >
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>Sertifikat Audit</span>
                      </Link>
                    )}

                    <Link
                      href={`/documents/${doc.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-blue-600 rounded-xl shadow-sm transition-all"
                    >
                      <span>Buka Dokumen</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
