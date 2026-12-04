'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import * as pdfjsLib from 'pdfjs-dist';
import { withBasePath } from '@/lib/urls';
import {
  Upload,
  UserCheck,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Check,
  Loader2,
  FileText,
  Eye,
  Layers,
  Sparkles,
  Move,
  Magnet,
  LayoutGrid,
  AlignStartHorizontal,
  AlignLeft,
  ArrowDown,
  Ruler,
} from 'lucide-react';
import PdfViewer from '@/components/pdf/PdfViewer';
import SignatureFieldOverlay, {
  SignatureFieldData,
} from '@/components/pdf/SignatureFieldOverlay';

// Konfigurasi Worker pdfjs-dist untuk Next.js client-side
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string | null;
}

interface SignerSetupItem {
  userId: string;
  signOrder: number;
  name: string;
  role: string;
  fields: Array<{
    pageNumber: number;
    posX: number;
    posY: number;
    width: number;
    height: number;
  }>;
}

export default function NewDocumentPage() {
  const router = useRouter();

  // Step wizard: 1 = File & Signers, 2 = Place Signature Boxes
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);

  // Form State
  const [title, setTitle] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [availableUsers, setAvailableUsers] = useState<UserItem[]>([]);
  const [signers, setSigners] = useState<SignerSetupItem[]>([]);
  const [fields, setFields] = useState<SignatureFieldData[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Snap to Grid & Alignment States
  const [isSnapEnabled, setIsSnapEnabled] = useState(true);
  const [showGridOverlay, setShowGridOverlay] = useState(false);
  const [showEdgeDistances, setShowEdgeDistances] = useState(true);

  const fetchUsers = () => {
    fetch(withBasePath('/api/users'))
      .then((res) => res.json())
      .then((res) => {
        if (res.success && res.data.length > 0) {
          setAvailableUsers(res.data);
          // Set default 2 signers awal jika belum ada
          setSigners((prev) => {
            if (prev.length > 0) return prev;
            const mgr = res.data.find((u: UserItem) => u.role === 'MANAGER') || res.data[0];
            const dir = res.data.find((u: UserItem) => u.role === 'DIRECTOR') || res.data[1] || res.data[0];

            return [
              {
                userId: mgr.id,
                signOrder: 1,
                name: mgr.name,
                role: mgr.role,
                fields: [
                  { pageNumber: 1, posX: 0.12, posY: 0.75, width: 0.32, height: 0.085 },
                ],
              },
              {
                userId: dir.id,
                signOrder: 2,
                name: dir.name,
                role: dir.role,
                fields: [
                  { pageNumber: 1, posX: 0.56, posY: 0.75, width: 0.32, height: 0.085 },
                ],
              },
            ];
          });
        }
      })
      .catch((err) => console.error(err));
  };

  // 1. Ambil daftar user internal dari API
  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSyncPejabat = async () => {
    try {
      setIsSyncing(true);
      const res = await fetch(withBasePath('/api/pejabat'), { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        alert(json.message || 'Data pejabat berhasil disinkronkan!');
        fetchUsers();
      } else {
        alert('Gagal sinkron: ' + (json.error || 'Terjadi kesalahan'));
      }
    } catch (err: any) {
      alert('Error sinkron: ' + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  // Handle upload file PDF dan deteksi jumlah halaman
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      setPdfFile(file);
      const url = URL.createObjectURL(file);
      setPdfUrl(url);

      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }

      // Hitung total halaman dokumen secara asinkron
      try {
        const buffer = await file.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const doc = await loadingTask.promise;
        const count = doc.numPages;
        setTotalPages(count);
      } catch (err) {
        console.error('Gagal mendeteksi jumlah halaman:', err);
      }
    } else {
      alert('Silakan pilih berkas berekstensi PDF.');
    }
  };

  // Tambah signer baru
  const handleAddSigner = () => {
    if (availableUsers.length === 0) return;
    const nextOrder = signers.length + 1;
    const unselected =
      availableUsers.find((u) => !signers.some((s) => s.userId === u.id)) ||
      availableUsers[0];

    const posX = nextOrder % 2 === 1 ? 0.12 : 0.56;
    const posY = 0.75 - Math.floor((nextOrder - 1) / 2) * 0.12;

    setSigners((prev) => [
      ...prev,
      {
        userId: unselected.id,
        signOrder: nextOrder,
        name: unselected.name,
        role: unselected.role,
        fields: [
          {
            pageNumber: 1,
            posX: Math.max(0.05, posX),
            posY: Math.max(0.1, posY),
            width: 0.32,
            height: 0.085,
          },
        ],
      },
    ]);
  };

  // Hapus signer
  const handleRemoveSigner = (index: number) => {
    if (signers.length <= 1) {
      alert('Minimal harus ada 1 penandatangan.');
      return;
    }
    const filtered = signers.filter((_, idx) => idx !== index);
    const reordered = filtered.map((s, idx) => ({
      ...s,
      signOrder: idx + 1,
    }));
    setSigners(reordered);
  };

  // Ubah user pada signer
  const handleUserChange = (index: number, userId: string) => {
    const user = availableUsers.find((u) => u.id === userId);
    if (!user) return;
    setSigners((prev) =>
      prev.map((s, idx) =>
        idx === index
          ? { ...s, userId: user.id, name: user.name, role: user.role }
          : s
      )
    );
  };

  // Ubah halaman pada signer (Langkah 1)
  const handleSignerPageChange = (index: number, targetPage: number) => {
    setSigners((prev) =>
      prev.map((s, idx) =>
        idx === index
          ? {
              ...s,
              fields: s.fields.map((f) => ({ ...f, pageNumber: targetPage })),
            }
          : s
      )
    );
  };

  // Set semua signer ke halaman tertentu (misal halaman terakhir)
  const handleSetAllToPage = (targetPage: number) => {
    setSigners((prev) =>
      prev.map((s) => ({
        ...s,
        fields: s.fields.map((f) => ({ ...f, pageNumber: targetPage })),
      }))
    );
    setFields((prev) =>
      prev.map((f) => ({
        ...f,
        pageNumber: targetPage,
      }))
    );
    scrollToPage(targetPage);
  };

  // Pindah ke Step 2: Sinkronkan field overlay
  const handleGoToStep2 = () => {
    if (!title.trim()) {
      alert('Judul dokumen wajib diisi.');
      return;
    }
    if (!pdfFile) {
      alert('Silakan upload berkas PDF terlebih dahulu.');
      return;
    }
    if (signers.length === 0) {
      alert('Minimal harus ada 1 penandatangan.');
      return;
    }

    // Convert signers fields to SignatureFieldData
    const generatedFields: SignatureFieldData[] = [];
    signers.forEach((s) => {
      s.fields.forEach((f, fIdx) => {
        generatedFields.push({
          id: `field-${s.signOrder}-${fIdx}`,
          documentId: 'temp',
          signerId: s.userId,
          signOrder: s.signOrder,
          signerName: s.name,
          signerRole: s.role,
          pageNumber: f.pageNumber,
          posX: f.posX,
          posY: f.posY,
          width: f.width,
          height: f.height,
        });
      });
    });

    setFields(generatedFields);
    setCurrentStep(2);

    // Scroll ke halaman target dari signer pertama
    const firstPage = generatedFields[0]?.pageNumber || 1;
    scrollToPage(firstPage);
  };

  // Helper scroll ke halaman target
  const scrollToPage = (pageNum: number) => {
    setTimeout(() => {
      const el = document.getElementById(`pdf-page-${pageNum}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);
  };

  // Update koordinat saat di-drag di Step 2
  const handleUpdateFieldPosition = (
    fieldId: string,
    coords: { posX: number; posY: number; width: number; height: number }
  ) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, ...coords } : f))
    );
  };

  // Update halaman kotak ttd di Step 2
  const handleUpdateFieldPage = (fieldId: string, newPageNumber: number) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, pageNumber: newPageNumber } : f))
    );
    scrollToPage(newPageNumber);
  };

  // ================= SMART ALIGNMENT ACTIONS =================
  // 1. Sejajarkan Berdampingan (Pihak 1 di Kiri, Pihak 2 di Kanan dengan Garis Y Sejajar Presisi)
  const handleAlignBilateral = (targetPage?: number) => {
    const activePage = targetPage || fields[0]?.pageNumber || 1;
    const pageFields = fields.filter((f) => f.pageNumber === activePage);
    if (pageFields.length === 0) return;

    const sorted = [...pageFields].sort((a, b) => a.signOrder - b.signOrder);
    const baseY = sorted[0].posY;
    const boxHeight = sorted[0].height || 0.085;

    const updatedMap: Record<string, Partial<SignatureFieldData>> = {};

    if (sorted.length === 2) {
      // Pihak Pertama (12%) & Pihak Kedua (55%)
      updatedMap[sorted[0].id] = {
        posX: 0.12,
        posY: baseY,
        width: 0.33,
        height: boxHeight,
      };
      updatedMap[sorted[1].id] = {
        posX: 0.55,
        posY: baseY,
        width: 0.33,
        height: boxHeight,
      };
    } else if (sorted.length === 3) {
      // 3 Kolom simetris
      const colWidth = 0.27;
      updatedMap[sorted[0].id] = { posX: 0.06, posY: baseY, width: colWidth, height: boxHeight };
      updatedMap[sorted[1].id] = { posX: 0.365, posY: baseY, width: colWidth, height: boxHeight };
      updatedMap[sorted[2].id] = { posX: 0.67, posY: baseY, width: colWidth, height: boxHeight };
    } else {
      sorted.forEach((f) => {
        updatedMap[f.id] = { posY: baseY, height: boxHeight };
      });
    }

    setFields((prev) =>
      prev.map((f) => (updatedMap[f.id] ? { ...f, ...updatedMap[f.id] } : f))
    );
    scrollToPage(activePage);
  };

  // 2. Ratakan Atas (Align Top Y)
  const handleAlignTop = (targetPage?: number) => {
    const activePage = targetPage || fields[0]?.pageNumber || 1;
    const pageFields = fields.filter((f) => f.pageNumber === activePage);
    if (pageFields.length < 2) return;

    const minY = Math.min(...pageFields.map((f) => f.posY));
    const baseHeight = pageFields[0].height;

    setFields((prev) =>
      prev.map((f) =>
        f.pageNumber === activePage
          ? { ...f, posY: minY, height: baseHeight }
          : f
      )
    );
    scrollToPage(activePage);
  };

  // 3. Susun Vertikal Bertingkat (Satu Kolom Rata Kiri & Jarak Seragam)
  const handleAlignVerticalStack = (targetPage?: number) => {
    const activePage = targetPage || fields[0]?.pageNumber || 1;
    const pageFields = fields.filter((f) => f.pageNumber === activePage);
    if (pageFields.length === 0) return;

    const sorted = [...pageFields].sort((a, b) => a.signOrder - b.signOrder);
    const baseX = sorted[0].posX;
    const startY = Math.min(...sorted.map((s) => s.posY));
    const boxWidth = sorted[0].width || 0.33;
    const boxHeight = sorted[0].height || 0.085;
    const verticalGap = 0.035; // Gap vertikal seragam antar kotak (~35px)

    const updatedMap: Record<string, Partial<SignatureFieldData>> = {};
    sorted.forEach((field, idx) => {
      updatedMap[field.id] = {
        posX: baseX,
        posY: Math.min(0.88, startY + idx * (boxHeight + verticalGap)),
        width: boxWidth,
        height: boxHeight,
      };
    });

    setFields((prev) =>
      prev.map((f) => (updatedMap[f.id] ? { ...f, ...updatedMap[f.id] } : f))
    );
    scrollToPage(activePage);
  };

  // 4. Ratakan Sisi Kiri (Align Left X)
  const handleAlignLeft = (targetPage?: number) => {
    const activePage = targetPage || fields[0]?.pageNumber || 1;
    const pageFields = fields.filter((f) => f.pageNumber === activePage);
    if (pageFields.length < 2) return;

    const minX = Math.min(...pageFields.map((f) => f.posX));
    setFields((prev) =>
      prev.map((f) =>
        f.pageNumber === activePage ? { ...f, posX: minX } : f
      )
    );
  };

  // 5. Samakan Ukuran Lebar & Tinggi
  const handleMatchDimensions = (targetPage?: number) => {
    const activePage = targetPage || fields[0]?.pageNumber || 1;
    const pageFields = fields.filter((f) => f.pageNumber === activePage);
    if (pageFields.length < 2) return;

    const baseWidth = pageFields[0].width;
    const baseHeight = pageFields[0].height;

    setFields((prev) =>
      prev.map((f) =>
        f.pageNumber === activePage
          ? { ...f, width: baseWidth, height: baseHeight }
          : f
      )
    );
  };

  // Submit Dokumen ke Backend
  const handleSubmitDocument = async () => {
    try {
      setIsSubmitting(true);

      const signersPayload = signers.map((s) => {
        const sFields = fields.filter((f) => f.signOrder === s.signOrder);
        return {
          userId: s.userId,
          signOrder: s.signOrder,
          fields: sFields.map((f) => ({
            pageNumber: f.pageNumber,
            posX: f.posX,
            posY: f.posY,
            width: f.width,
            height: f.height,
            type: 'SIGNATURE' as const,
          })),
        };
      });

      const formData = new FormData();
      formData.append('title', title);
      formData.append('file', pdfFile as Blob);
      formData.append('signers', JSON.stringify(signersPayload));

      const res = await fetch(withBasePath('/api/documents'), {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (data.success) {
        router.push(`/documents/${data.data.id}`);
      } else {
        alert(`Gagal membuat dokumen: ${data.error}`);
        setIsSubmitting(false);
      }
    } catch (err: any) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Wizard Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-4 gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Inisiasi Dokumen Digital Baru
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentStep === 1
              ? 'Langkah 1: Unggah berkas, susun urutan persetujuan, dan pilih halaman tanda tangan'
              : 'Langkah 2: Tempatkan dan sesuaikan kotak tanda tangan dengan bantuan Snap to Grid & Magnet'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              currentStep === 1
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            1. Form & Signer
          </span>
          <span className="text-slate-300 font-bold">&rarr;</span>
          <span
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              currentStep === 2
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            2. Penempatan Kotak TTD
          </span>
        </div>
      </div>

      {currentStep === 1 ? (
        /* ================= STEP 1: FORM & SIGNER ORDER ================= */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Kolom Kiri: Form Judul & Upload File */}
          <div className="lg:col-span-1 space-y-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Judul Dokumen
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Berita Acara Serah Terima (BAST)"
                className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Unggah Berkas PDF
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-6 cursor-pointer bg-slate-50/50 hover:bg-indigo-50/20 transition-all group">
                <Upload className="w-8 h-8 text-slate-400 group-hover:text-indigo-600 mb-2 transition-colors" />
                <span className="text-xs font-semibold text-slate-700 text-center">
                  {pdfFile ? pdfFile.name : 'Klik untuk memilih berkas PDF'}
                </span>
                <span className="text-[10px] text-slate-400 mt-1">
                  Maksimal 15 MB
                </span>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {pdfFile && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{pdfFile.name}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-emerald-700 font-mono">
                  <span>{(pdfFile.size / 1024 / 1024).toFixed(2)} MB</span>
                  <span className="font-bold bg-emerald-100 px-2 py-0.5 rounded-full">
                    {totalPages} Halaman
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Kolom Kanan: Pengaturan Urutan Signer & Pemilihan Halaman */}
          <div className="lg:col-span-2 space-y-5 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Alur Urutan Penandatangan (Sequential Signers)
                </h3>
                <p className="text-xs text-slate-500">
                  Tentukan penandatangan dan nomor halaman di mana tanda tangan diletakkan.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {totalPages > 1 && (
                  <button
                    type="button"
                    onClick={() => handleSetAllToPage(totalPages)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-all"
                    title="Letakkan semua tanda tangan pada halaman terakhir PDF"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Semua di Hal {totalPages}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSyncPejabat}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-all disabled:opacity-50"
                  title="Ambil data pejabat terbaru dari database kepegawaian"
                >
                  {isSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" /> : <UserCheck className="w-3.5 h-3.5 text-emerald-600" />}
                  <span>{isSyncing ? 'Sinkron...' : 'Sinkron Pejabat'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddSigner}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Signer
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {signers.map((signer, index) => {
                const currentPage = signer.fields[0]?.pageNumber || 1;
                return (
                  <div
                    key={index}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border border-slate-200 rounded-2xl bg-slate-50/60"
                  >
                    <div className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-xs font-mono font-bold shrink-0 shadow-sm">
                      {signer.signOrder}
                    </div>

                    {/* Pemilih User */}
                    <div className="flex-1 min-w-0">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Tahap {signer.signOrder} ({signer.role})
                      </label>
                      <select
                        value={signer.userId}
                        onChange={(e) => handleUserChange(index, e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium"
                      >
                        {availableUsers.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.name} &mdash; {user.department ? `${user.department} [${user.role}]` : user.role}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Pemilih Halaman Tanda Tangan */}
                    <div className="w-full sm:w-44 shrink-0">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Letak Halaman
                      </label>
                      <div className="relative">
                        <select
                          value={currentPage}
                          onChange={(e) =>
                            handleSignerPageChange(index, Number(e.target.value))
                          }
                          className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold text-indigo-700"
                        >
                          {Array.from(
                            { length: Math.max(totalPages, 1) },
                            (_, i) => i + 1
                          ).map((p) => (
                            <option key={p} value={p}>
                              Halaman {p} {p === totalPages && totalPages > 1 ? '(Terakhir)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveSigner(index)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors self-end sm:self-center mt-2 sm:mt-4"
                      title="Hapus penandatangan ini"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={handleGoToStep2}
                disabled={!pdfFile || !title}
                className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
              >
                <span>Lanjut: Tempatkan Kotak TTD</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ================= STEP 2: PLACE SIGNATURE BOXES ================= */
        <div className="space-y-4">
          {/* Toolbar Navigasi Halaman & Kontrol Box (Sticky saat scroll) */}
          <div className="sticky top-[72px] z-30 bg-slate-950/95 backdrop-blur-xl text-white p-4 rounded-3xl border border-white/15 shadow-2xl space-y-3.5 transition-all ring-1 ring-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-bold text-xs sm:text-sm flex items-center gap-1.5 text-indigo-400">
                  <Move className="w-4 h-4" />
                  Mode Penempatan Posisi Tanda Tangan
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Geser kotak ke kolom yang sesuai. Tarikan magnetis (Snap) otomatis aktif saat posisi sejajar dengan kotak lain.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 text-slate-300 hover:text-white font-semibold text-xs rounded-xl border border-white/10 hover:bg-slate-700 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali ke Form
                </button>

                <button
                  type="button"
                  onClick={handleSubmitDocument}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-gradient-to-r from-indigo-500 to-sky-600 hover:from-indigo-400 hover:to-sky-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      Simpan & Terbitkan Alur
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Smart Precision & Alignment Toolbar Bar */}
            <div className="pt-2.5 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                  Alat Presisi:
                </span>

                {/* Bilateral / Two-Party Align */}
                <button
                  type="button"
                  onClick={() => handleAlignBilateral(fields[0]?.pageNumber)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/35 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl transition-all cursor-pointer font-bold text-[11px]"
                  title="Ratakan otomatis kotak tanda tangan berdampingan (Pihak 1 di kiri & Pihak 2 di kanan dengan garis Y sejajar presisi)"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Berdampingan (Pihak 1 & 2)</span>
                </button>

                {/* Vertical Stack */}
                <button
                  type="button"
                  onClick={() => handleAlignVerticalStack(fields[0]?.pageNumber)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 rounded-xl transition-all cursor-pointer font-semibold text-[11px]"
                  title="Susun kotak tanda tangan secara bertingkat vertikal ke bawah dengan jarak seragam"
                >
                  <ArrowDown className="w-3.5 h-3.5 text-slate-400" />
                  <span>Susun Vertikal</span>
                </button>

                {/* Align Top */}
                <button
                  type="button"
                  onClick={() => handleAlignTop(fields[0]?.pageNumber)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 rounded-xl transition-all cursor-pointer font-semibold text-[11px]"
                  title="Ratakan posisi garis atas (Y) semua kotak di halaman ini"
                >
                  <AlignStartHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <span>Rata Atas</span>
                </button>

                {/* Align Left */}
                <button
                  type="button"
                  onClick={() => handleAlignLeft(fields[0]?.pageNumber)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 rounded-xl transition-all cursor-pointer font-semibold text-[11px]"
                  title="Ratakan sisi kiri (X) semua kotak di halaman ini"
                >
                  <AlignLeft className="w-3.5 h-3.5 text-slate-400" />
                  <span>Rata Kiri</span>
                </button>

                {/* Match Dimensions */}
                <button
                  type="button"
                  onClick={() => handleMatchDimensions(fields[0]?.pageNumber)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 rounded-xl transition-all cursor-pointer font-semibold text-[11px]"
                  title="Samakan ukuran lebar dan tinggi semua kotak tanda tangan"
                >
                  <span>Samakan Ukuran</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Magnet Snapping Toggle */}
                <button
                  type="button"
                  onClick={() => setIsSnapEnabled(!isSnapEnabled)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-mono font-bold transition-all cursor-pointer ${
                    isSnapEnabled
                      ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40 shadow-xs'
                      : 'bg-slate-800 text-slate-400 border-white/10 hover:text-slate-200'
                  }`}
                  title="Aktifkan atau matikan tarikan magnetik otomatis saat menggeser kotak tanda tangan"
                >
                  <Magnet
                    className={`w-3.5 h-3.5 ${
                      isSnapEnabled ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  />
                  <span>Snap Magnet: {isSnapEnabled ? 'AKTIF' : 'NONAKTIF'}</span>
                </button>

                {/* Edge Distance Indicators Toggle */}
                <button
                  type="button"
                  onClick={() => setShowEdgeDistances(!showEdgeDistances)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono font-bold transition-all cursor-pointer ${
                    showEdgeDistances
                      ? 'bg-cyan-950/50 text-cyan-300 border-cyan-500/40 shadow-xs'
                      : 'bg-slate-800 text-slate-400 border-white/10 hover:text-slate-200'
                  }`}
                  title="Tampilkan garis ukur dan jarak dari tepi halaman (cm & %)"
                >
                  <Ruler
                    className={`w-3.5 h-3.5 ${
                      showEdgeDistances ? 'text-cyan-400' : 'text-slate-500'
                    }`}
                  />
                  <span>Jarak Tepi</span>
                </button>

                {/* Grid Lines Toggle */}
                <button
                  type="button"
                  onClick={() => setShowGridOverlay(!showGridOverlay)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono font-bold transition-all cursor-pointer ${
                    showGridOverlay
                      ? 'bg-indigo-950/50 text-indigo-300 border-indigo-500/40 shadow-xs'
                      : 'bg-slate-800 text-slate-400 border-white/10 hover:text-slate-200'
                  }`}
                  title="Tampilkan garis kisi panduan di atas halaman PDF"
                >
                  <LayoutGrid
                    className={`w-3.5 h-3.5 ${
                      showGridOverlay ? 'text-indigo-400' : 'text-slate-500'
                    }`}
                  />
                  <span>Garis Kisi</span>
                </button>
              </div>
            </div>

            {/* Quick Signer Page Selector Pills Bar */}
            <div className="pt-2.5 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mr-1">
                  Atur Halaman:
                </span>

                {fields.map((field) => (
                  <div
                    key={field.id}
                    className="flex items-center gap-1.5 bg-slate-800/90 border border-white/10 px-2.5 py-1.5 rounded-xl"
                  >
                    <span className="w-4 h-4 rounded-full bg-indigo-500 text-white flex items-center justify-center font-mono font-bold text-[9px]">
                      {field.signOrder}
                    </span>
                    <span className="font-semibold text-[11px] text-slate-200 truncate max-w-[110px]">
                      {field.signerName.split(' ')[0]}
                    </span>

                    <span className="text-slate-500">&bull;</span>

                    <div className="flex items-center gap-1 font-mono text-[11px] text-indigo-300">
                      <span>Hal</span>
                      <select
                        value={field.pageNumber}
                        onChange={(e) =>
                          handleUpdateFieldPage(field.id, Number(e.target.value))
                        }
                        className="bg-slate-900 border border-white/20 text-white font-bold rounded px-1.5 py-0.5 text-[10px] cursor-pointer focus:outline-none"
                      >
                        {Array.from(
                          { length: Math.max(totalPages, 1) },
                          (_, i) => i + 1
                        ).map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollToPage(field.pageNumber)}
                      className="p-1 text-slate-400 hover:text-white rounded hover:bg-white/10"
                      title={`Lompat ke Halaman ${field.pageNumber}`}
                    >
                      <Eye className="w-3 h-3 text-indigo-400" />
                    </button>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <button
                  type="button"
                  onClick={() => handleSetAllToPage(totalPages)}
                  className="text-[11px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 underline underline-offset-4"
                >
                  <Sparkles className="w-3 h-3" />
                  Pindahkan Semua ke Halaman Terakhir (Hal {totalPages})
                </button>
              )}
            </div>
          </div>

          {/* Interactive PDF Viewer dengan Overlay Setup Mode & Smart Grid / Snapping */}
          {pdfUrl && (
            <PdfViewer
              src={pdfUrl}
              onDocumentLoaded={(pages) => {
                setTotalPages(pages);
              }}
              renderPageOverlay={(pageNum, dim) => (
                <SignatureFieldOverlay
                  pageNumber={pageNum}
                  containerWidth={dim.width}
                  containerHeight={dim.height}
                  fields={fields}
                  isSetupMode={true}
                  isSnapEnabled={isSnapEnabled}
                  showGridOverlay={showGridOverlay}
                  showEdgeDistances={showEdgeDistances}
                  totalPages={totalPages}
                  onUpdateFieldPosition={handleUpdateFieldPosition}
                  onUpdateFieldPage={handleUpdateFieldPage}
                />
              )}
            />
          )}
        </div>
      )}
    </div>
  );
}
