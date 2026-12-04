'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { withBasePath } from '@/lib/urls';
import {
  FileText,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  PenTool,
  Download,
  AlertCircle,
  Loader2,
  UserCheck,
  Ban,
  ShieldAlert,
} from 'lucide-react';
import PdfViewer from '@/components/pdf/PdfViewer';
import SignatureFieldOverlay, {
  SignatureFieldData,
} from '@/components/pdf/SignatureFieldOverlay';
import SignaturePadModal from '@/components/pdf/SignaturePadModal';

interface SignerItem {
  id: string;
  userId: string;
  signOrder: number;
  status: 'WAITING' | 'READY' | 'SIGNED' | 'REJECTED';
  signedAt: string | null;
  signatureImg: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

interface DocumentDetail {
  id: string;
  title: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED';
  currentStep: number;
  rejectionReason: string | null;
  sha256Original: string;
  sha256Final: string | null;
  createdAt: string;
  signers: SignerItem[];
  signatureFields: Array<{
    id: string;
    signerId: string;
    pageNumber: number;
    posX: number;
    posY: number;
    width: number;
    height: number;
    type: string;
  }>;
}

export default function DocumentSigningPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const documentId = resolvedParams.id;

  const [document, setDocument] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbiddenError, setForbiddenError] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<{ id: string; name: string; role: string } | null>(null);
  const [activeSimulatedUserId, setActiveSimulatedUserId] = useState<string>('');
  const [isSignModalOpen, setIsSignModalOpen] = useState(false);
  const [isSigning, setIsSigning] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const fetchDocument = async () => {
    try {
      setLoading(true);
      setForbiddenError(null);

      // Ambil session user saat ini
      const authRes = await fetch(withBasePath('/api/auth/me'));
      const authData = await authRes.json();
      const me = authData.success ? authData.user : null;
      setSessionUser(me);

      const res = await fetch(withBasePath(`/api/documents/${documentId}`));
      const data = await res.json();
      if (res.status === 403 || !data.success) {
        setForbiddenError(data.error || 'Akses ditolak: Anda tidak memiliki wewenang untuk melihat dokumen ini.');
        return;
      }

      setDocument(data.data);

      // Jika role adalah ADMIN, izinkan memilih simulasi user
      // Jika role bukan ADMIN, kunci signer ke user akun yang login saat ini
      if (me && me.role !== 'ADMIN') {
        setActiveSimulatedUserId(me.id);
      } else {
        const activeSigner = data.data.signers.find(
          (s: SignerItem) => s.signOrder === data.data.currentStep && s.status === 'READY'
        );
        if (activeSigner) {
          setActiveSimulatedUserId(activeSigner.userId);
        } else if (data.data.signers.length > 0 && !activeSimulatedUserId) {
          setActiveSimulatedUserId(data.data.signers[0].userId);
        }
      }
    } catch (err: any) {
      console.error('Gagal memuat dokumen:', err);
      setForbiddenError(err.message || 'Terjadi kesalahan sistem saat memuat dokumen.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocument();
  }, [documentId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
        <p className="text-sm">Memuat data dokumen & memvalidasi RBAC...</p>
      </div>
    );
  }

  if (forbiddenError) {
    return (
      <div className="max-w-lg mx-auto my-16 p-8 bg-slate-900 border border-rose-500/30 rounded-3xl text-center space-y-4 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto text-rose-400">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-white tracking-tight">Akses Dibatasi Kebijakan RBAC</h2>
        <p className="text-xs text-slate-400 leading-relaxed">{forbiddenError}</p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl border border-white/10 transition-colors"
          >
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="flex flex-col items-center justify-center p-20 text-slate-400">
        <AlertCircle className="w-8 h-8 text-amber-500 mb-2" />
        <p className="text-sm">Dokumen tidak ditemukan.</p>
      </div>
    );
  }

  // Cari signer aktif berdasarkan giliran saat ini
  const activeSigner = document.signers.find(
    (s) => s.signOrder === document.currentStep
  );

  // User saat ini yang sedang aktif
  const currentUserSigner = document.signers.find(
    (s) => s.userId === activeSimulatedUserId
  );

  const isCurrentUserTurn =
    document.status === 'IN_PROGRESS' &&
    activeSigner?.userId === activeSimulatedUserId &&
    activeSigner?.status === 'READY';

  // Format fields untuk overlay
  const overlayFields: SignatureFieldData[] = document.signatureFields.map((field) => {
    const signer = document.signers.find((s) => s.id === field.signerId);
    return {
      id: field.id,
      documentId: document.id,
      signerId: field.signerId,
      signOrder: signer ? signer.signOrder : 1,
      signerName: signer ? signer.user.name : 'Signer',
      signerRole: signer ? signer.user.role : 'STAFF',
      pageNumber: field.pageNumber,
      posX: field.posX,
      posY: field.posY,
      width: field.width,
      height: field.height,
      type: 'SIGNATURE',
      isSigned: signer ? signer.status === 'SIGNED' : false,
      signatureImg: signer ? signer.signatureImg : null,
    };
  });

  // Handle Simpan Tanda Tangan
  const handleSaveSignature = async (signatureDataUrl: string) => {
    try {
      setIsSigning(true);
      const res = await fetch(withBasePath('/api/sign'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: document.id,
          userId: activeSimulatedUserId,
          signatureImg: signatureDataUrl,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setIsSignModalOpen(false);
        await fetchDocument();
      } else {
        alert(`Gagal menandatangani: ${data.error}`);
      }
    } catch (err: any) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    } finally {
      setIsSigning(false);
    }
  };

  // Handle Tolak Dokumen
  const handleRejectDocument = async () => {
    if (!rejectionReason.trim()) {
      alert('Alasan penolakan wajib diisi.');
      return;
    }

    try {
      const res = await fetch(withBasePath('/api/reject'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: document.id,
          userId: activeSimulatedUserId,
          rejectionReason,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setIsRejectModalOpen(false);
        await fetchDocument();
      } else {
        alert(`Gagal menolak dokumen: ${data.error}`);
      }
    } catch (err: any) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Status & Actions */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                document.status === 'COMPLETED'
                  ? 'bg-emerald-100 text-emerald-800'
                  : document.status === 'IN_PROGRESS'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {document.status}
            </span>
            <span className="text-xs text-slate-400">ID: {document.id}</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            {document.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {document.status === 'COMPLETED' && (
            <Link
              href={`/documents/${document.id}/audit`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors shadow-sm"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Sertifikat Audit (Verifikasi)
            </Link>
          )}

          <a
            href={withBasePath(`/api/documents/${document.id}/file`)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh PDF
          </a>
        </div>
      </div>

      {/* Alur Sekuensial Timeline */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Alur Persetujuan & Penandatanganan Sekuensial
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {document.signers.map((signer) => (
            <div
              key={signer.id}
              className={`p-3.5 rounded-xl border flex items-center gap-3 transition-all ${
                signer.status === 'SIGNED'
                  ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                  : signer.status === 'READY'
                  ? 'bg-blue-50/70 border-blue-300 ring-2 ring-blue-500/20 shadow-sm'
                  : signer.status === 'REJECTED'
                  ? 'bg-rose-50/50 border-rose-200 text-rose-950'
                  : 'bg-slate-50 border-slate-200 text-slate-400 opacity-70'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  signer.status === 'SIGNED'
                    ? 'bg-emerald-600 text-white'
                    : signer.status === 'READY'
                    ? 'bg-blue-600 text-white'
                    : signer.status === 'REJECTED'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-300 text-slate-600'
                }`}
              >
                {signer.signOrder}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold truncate">
                    {signer.user.name}
                  </span>
                  <span className="text-[10px] font-semibold uppercase">
                    {signer.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 flex items-center justify-between mt-0.5">
                  <span>{signer.user.role}</span>
                  {signer.signedAt && (
                    <span className="text-[10px] text-emerald-700">
                      {new Date(signer.signedAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })} WIB
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Simulator Switcher User & Action Bar (Sticky saat scroll) */}
      {document.status === 'IN_PROGRESS' && (
        <div className="sticky top-[72px] z-30 bg-slate-950/95 backdrop-blur-xl text-white p-4 rounded-3xl border border-white/15 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ring-1 ring-white/10">
          <div className="flex items-center gap-3">
            <UserCheck className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              {sessionUser?.role === 'ADMIN' ? (
                <>
                  <span className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider block">
                    Mode Pengujian Admin (Simulasi User):
                  </span>
                  <select
                    value={activeSimulatedUserId}
                    onChange={(e) => setActiveSimulatedUserId(e.target.value)}
                    className="bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-xl border border-white/20 focus:outline-none focus:ring-2 focus:ring-indigo-500 mt-0.5 cursor-pointer font-mono"
                  >
                    {document.signers.map((s) => (
                      <option key={s.userId} value={s.userId} className="bg-slate-900 text-white">
                        {s.user.name} — Tahap {s.signOrder} ({s.user.role}) [{s.status}]
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <>
                  <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
                    Akun Penanda Tangan Aktif:
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-bold text-white">
                      {sessionUser?.name || currentUserSigner?.user.name}
                    </span>
                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {sessionUser?.role || currentUserSigner?.user.role}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isCurrentUserTurn ? (
              <>
                {/* Batasan RBAC: Hanya role yang memiliki hak REJECT_DOCUMENT (Admin, Director, Manager) */}
                {sessionUser?.role !== 'STAFF' && (
                  <button
                    type="button"
                    onClick={() => setIsRejectModalOpen(true)}
                    className="px-3.5 py-2 text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-950/60 rounded-xl border border-rose-500/40 transition-colors cursor-pointer"
                  >
                    Tolak Dokumen
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsSignModalOpen(true)}
                  disabled={isSigning}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-indigo-500 to-sky-600 hover:from-indigo-400 hover:to-sky-500 rounded-xl shadow-lg shadow-indigo-600/30 transition-all animate-pulse cursor-pointer"
                >
                  <PenTool className="w-4 h-4" />
                  <span>Tanda Tangani Sekarang (Tahap {document.currentStep})</span>
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-400 italic">
                {currentUserSigner?.status === 'SIGNED'
                  ? '✔ Anda sudah menandatangani dokumen ini.'
                  : `Sedang menunggu giliran Tahap ${document.currentStep} (${activeSigner?.user.name}).`}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Dokumen Ditolak Alert */}
      {document.status === 'REJECTED' && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-900 text-xs">
          <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Dokumen Ini Telah Dibatalkan / Ditolak</h4>
            <p className="mt-1">
              Alasan: <span className="italic font-medium">&quot;{document.rejectionReason}&quot;</span>
            </p>
          </div>
        </div>
      )}

      {/* PDF Canvas Viewer & Interactive Stamped Signatures */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <PdfViewer
          src={withBasePath(`/api/documents/${document.id}/file`)}
          renderPageOverlay={(pageNum, dim) => (
            <SignatureFieldOverlay
              pageNumber={pageNum}
              containerWidth={dim.width}
              containerHeight={dim.height}
              fields={overlayFields}
              isSetupMode={false}
              currentActiveStep={document.currentStep}
              currentUserId={activeSimulatedUserId}
              onFieldClick={() => {
                if (isCurrentUserTurn) {
                  setIsSignModalOpen(true);
                }
              }}
            />
          )}
        />
      </div>

      {/* Modal Tanda Tangan */}
      <SignaturePadModal
        isOpen={isSignModalOpen}
        onClose={() => setIsSignModalOpen(false)}
        onSave={handleSaveSignature}
        signerName={currentUserSigner?.user.name || 'Signer'}
        signerRole={currentUserSigner?.user.role}
        documentId={document.id}
      />

      {/* Modal Penolakan Dokumen */}
      {isRejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Tolak Persetujuan Dokumen
            </h3>
            <p className="text-xs text-slate-500">
              Alur penandatanganan sekuensial akan dibatalkan seketika dan tercatat di riwayat audit.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Alasan Penolakan
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Tuliskan catatan alasan penolakan..."
                rows={3}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRejectDocument}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm"
              >
                Konfirmasi Penolakan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

