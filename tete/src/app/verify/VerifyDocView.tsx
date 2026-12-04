import prisma from '@/lib/prisma';
import Link from 'next/link';
import { CheckCircle2, Clock, XCircle, ShieldCheck, FileText, Hash, Search, AlertTriangle } from 'lucide-react';

export async function VerifyDocView({ docId }: { docId?: string }) {
  const cleanId = (docId || '').trim();

  const doc = cleanId
    ? await prisma.document.findUnique({
        where: { id: cleanId },
        include: {
          signers: {
            include: {
              user: {
                select: {
                  name: true,
                  role: true,
                  department: true,
                },
              },
            },
            orderBy: { signOrder: 'asc' },
          },
        },
      })
    : null;

  const statusConfig = doc
    ? doc.status === 'COMPLETED'
      ? {
          label: 'SAH & TERVERIFIKASI',
          desc: 'Dokumen ini telah ditandatangani secara lengkap dan sah melalui AetherSign Vault.',
          boxClass: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300',
          Icon: CheckCircle2,
        }
      : doc.status === 'REJECTED'
      ? {
          label: 'DITOLAK / DIBATALKAN',
          desc: doc.rejectionReason
            ? `Dokumen ditolak dengan alasan: ${doc.rejectionReason}`
            : 'Dokumen ini ditolak dalam proses penandatanganan.',
          boxClass: 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-300',
          Icon: XCircle,
        }
      : {
          label: 'DALAM PROSES TANDA TANGAN',
          desc: 'Dokumen ini terdaftar resmi dan sedang menunggu penyelesaian tanda tangan berjenjang.',
          boxClass: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-300',
          Icon: Clock,
        }
    : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-2xl w-full mx-auto space-y-6 py-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-400 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" />
            Verifikasi Keaslian Dokumen TTE
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            AetherSign Vault • Perumdam Tirta Gemilang
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Periksa keaslian dan status tanda tangan digital dokumen resmi
          </p>
        </div>

        {/* Manual Search Form */}
        <form action="/verify" method="GET" className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              name="docId"
              defaultValue={cleanId}
              placeholder="Masukkan ID Dokumen TTE untuk verifikasi..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold transition-colors"
          >
            Cek
          </button>
        </form>

        {/* Verification Result */}
        {!cleanId ? (
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2 shadow-xs">
            <FileText className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-slate-800 dark:text-slate-300">Masukkan atau Pindai QR Code Dokumen</p>
            <p className="text-xs text-slate-500">
              Tempel ID dokumen pada kolom di atas atau pindai QR Code yang tercetak pada PDF surat.
            </p>
          </div>
        ) : !doc ? (
          <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-2xl p-6 text-center space-y-2">
            <AlertTriangle className="w-10 h-10 text-rose-600 dark:text-rose-400 mx-auto" />
            <h2 className="text-base font-extrabold text-rose-800 dark:text-rose-300">Dokumen Tidak Ditemukan</h2>
            <p className="text-xs text-rose-700 dark:text-rose-200/80">
              ID dokumen <span className="font-mono font-bold">{cleanId}</span> tidak terdaftar pada sistem TTE.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Status Banner */}
            {statusConfig && (
              <div className={`border rounded-2xl p-5 flex items-start gap-3.5 ${statusConfig.boxClass}`}>
                <statusConfig.Icon className="w-7 h-7 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-extrabold tracking-wide">{statusConfig.label}</h2>
                  <p className="text-xs opacity-90 mt-1">{statusConfig.desc}</p>
                </div>
              </div>
            )}

            {/* Document Metadata */}
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-xs">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Judul / Perihal Dokumen
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{doc.title}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 block">ID Dokumen</span>
                  <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300">{doc.id}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Tanggal Dibuat</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {new Date(doc.createdAt).toLocaleString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    WIB
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <span className="text-slate-500 flex items-center gap-1 mb-1">
                  <Hash className="w-3.5 h-3.5" />
                  Sidik Jari Kriptografi (SHA-256)
                </span>
                <code className="block bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-[11px] text-slate-700 dark:text-slate-300 break-all font-mono">
                  {doc.sha256Final || doc.sha256Original}
                </code>
              </div>
            </div>

            {/* Signers List */}
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Daftar Penanda Tangan ({doc.signers.length})
              </h3>
              <div className="space-y-2.5">
                {doc.signers.map((signer) => (
                  <div
                    key={signer.id}
                    className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {signer.signOrder}. {signer.user.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {signer.user.department || signer.user.role}
                      </p>
                      {signer.signedAt && (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                          Ditandatangani:{' '}
                          {new Date(signer.signedAt).toLocaleString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          WIB
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        signer.status === 'SIGNED'
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                          : signer.status === 'REJECTED'
                          ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                          : signer.status === 'READY'
                          ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {signer.status === 'SIGNED'
                        ? 'Ditandatangani'
                        : signer.status === 'REJECTED'
                        ? 'Ditolak'
                        : signer.status === 'READY'
                        ? 'Menunggu TTD'
                        : 'Antrean'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="text-center">
          <Link href="/" className="text-xs font-bold text-cyan-700 dark:text-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300">
            &larr; Kembali ke Beranda AetherSign Vault
          </Link>
        </div>
      </div>

      <footer className="text-center text-[11px] text-slate-500 py-3">
        Sistem Verifikasi Tanda Tangan Elektronik • Perumdam Tirta Gemilang Kota Magelang
      </footer>
    </div>
  );
}
