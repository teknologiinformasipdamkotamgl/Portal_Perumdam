'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { withBasePath } from '@/lib/urls';
import {
  ShieldCheck,
  CheckCircle2,
  FileText,
  Download,
  ArrowLeft,
  Copy,
  Check,
  Loader2,
  Lock,
} from 'lucide-react';

interface AuditLogItem {
  id: string;
  action: string;
  createdAt: string;
  metadata: any;
  actor: {
    id: string;
    name: string;
    role: string;
  } | null;
}

interface SignerItem {
  id: string;
  signOrder: number;
  status: string;
  signedAt: string | null;
  ipAddress: string | null;
  user: {
    name: string;
    email: string;
    role: string;
  };
}

interface DocumentAuditDetail {
  id: string;
  title: string;
  status: string;
  sha256Original: string;
  sha256Final: string | null;
  createdAt: string;
  signers: SignerItem[];
  auditLogs: AuditLogItem[];
}

export default function DocumentAuditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const documentId = resolvedParams.id;

  const [document, setDocument] = useState<DocumentAuditDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    fetch(withBasePath(`/api/documents/${documentId}`))
      .then((res) => res.json())
      .then((res) => {
        if (res.success) {
          setDocument(res.data);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [documentId]);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (loading || !document) {
    return (
      <div className="flex flex-col items-center justify-center p-20 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mb-2" />
        <p className="text-sm">Memuat jejak audit kriptografis...</p>
      </div>
    );
  }

  const isCompleted = document.status === 'COMPLETED';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header Verifikasi */}
      <div className="flex items-center justify-between">
        <Link
          href={`/documents/${document.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Dokumen
        </Link>
        <a
          href={withBasePath(`/api/documents/${document.id}/file`)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh Berkas Resmi (PDF)
        </a>
      </div>

      {/* Sertifikat Integritas Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Banner Sertifikat */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shadow-inner">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest block">
                Certificate of Completion & Integrity
              </span>
              <h1 className="text-xl sm:text-2xl font-bold mt-0.5">
                Sertifikat Jejak Audit Dokumen Digital
              </h1>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">Judul Dokumen:</span>
              <span className="font-semibold text-sm text-slate-100 mt-0.5 block truncate">
                {document.title}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Status Dokumen:</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold mt-0.5">
                <CheckCircle2 className="w-4 h-4" />
                {document.status} {isCompleted ? '(Locked & Verified)' : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Checksum SHA-256 Verification Section */}
        <div className="p-6 sm:p-8 space-y-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Integritas Kriptografis (SHA-256 Checksums)
            </h3>
          </div>

          <div className="space-y-3">
            {/* Hash Asli */}
            <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">
                  SHA-256 Dokumen Asli (Sebelum Tanda Tangan):
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(document.sha256Original, 'orig')}
                  className="text-[11px] text-blue-600 hover:text-blue-800 font-medium inline-flex items-center gap-1"
                >
                  {copiedKey === 'orig' ? (
                    <>
                      <Check className="w-3 h-3" /> Salin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Salin Hash
                    </>
                  )}
                </button>
              </div>
              <code className="block font-mono text-[11px] text-slate-800 bg-slate-50 px-2 py-1 rounded break-all select-all">
                {document.sha256Original}
              </code>
            </div>

            {/* Hash Final */}
            <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">
                  SHA-256 Dokumen Final (Setelah Stamping & Audit Page):
                </span>
                {document.sha256Final && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(document.sha256Final!, 'final')}
                    className="text-[11px] text-blue-600 hover:text-blue-800 font-medium inline-flex items-center gap-1"
                  >
                    {copiedKey === 'final' ? (
                      <>
                        <Check className="w-3 h-3" /> Salin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Salin Hash
                      </>
                    )}
                  </button>
                )}
              </div>
              <code className="block font-mono text-[11px] text-emerald-800 bg-emerald-50/50 px-2 py-1 rounded break-all select-all">
                {document.sha256Final || 'Menunggu seluruh proses tanda tangan selesai...'}
              </code>
            </div>
          </div>
        </div>

        {/* Tabel Penandatangan */}
        <div className="p-6 sm:p-8 space-y-4">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Daftar Penandatangan Dokumen
          </h3>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/70 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">Urutan</th>
                  <th className="p-3">Nama Signer</th>
                  <th className="p-3">Peran / Jabatan</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Waktu Tanda Tangan (WIB)</th>
                  <th className="p-3">Alamat IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {document.signers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="p-3 font-bold text-blue-600">Tahap {s.signOrder}</td>
                    <td className="p-3 font-semibold text-slate-900">{s.user.name}</td>
                    <td className="p-3 text-slate-600">{s.user.role}</td>
                    <td className="p-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          s.status === 'SIGNED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : s.status === 'READY'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-600">
                      {s.signedAt
                        ? new Date(s.signedAt).toLocaleString('id-ID', {
                            timeZone: 'Asia/Jakarta',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          }) + ' WIB'
                        : '-'}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-500">
                      {s.ipAddress || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Riwayat Lengkap Audit Trail Events */}
        <div className="p-6 sm:p-8 space-y-4 border-t border-slate-100 bg-slate-50/30">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Kronologi Lengkap Audit Trail Logs ({document.auditLogs.length} Entri)
          </h3>

          <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
            {document.auditLogs.map((log) => (
              <div key={log.id} className="relative group">
                <div className="absolute -left-6 top-1.5 w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(log.createdAt).toLocaleString('id-ID', {
                        timeZone: 'Asia/Jakarta',
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}{' '}
                      WIB
                    </span>
                  </div>
                  {log.actor && (
                    <div className="text-[11px] text-slate-500">
                      Aktor: <span className="font-semibold text-slate-700">{log.actor.name}</span> ({log.actor.role})
                    </div>
                  )}
                  {log.metadata && (
                    <pre className="text-[10px] font-mono text-slate-600 bg-slate-50 p-2 rounded overflow-x-auto">
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

