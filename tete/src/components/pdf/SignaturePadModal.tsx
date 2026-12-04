'use client';

import React, { useRef, useState, useEffect } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { X, RotateCcw, Trash2, Check, Pen, Type, QrCode, ShieldCheck } from 'lucide-react';
import * as QRCode from 'qrcode';
import { withBasePath } from '@/lib/urls';

export interface SignaturePadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (signatureDataUrl: string) => void;
  signerName: string;
  signerRole?: string;
  documentId?: string;
}

type TabMode = 'DRAW' | 'TYPE' | 'QR_CODE';
type QrStyle = 'BADGE' | 'QR_ONLY';

const HANDWRITING_FONTS = [
  { id: 'font-1', name: 'Elegan Cursive', fontFamily: '"Brush Script MT", cursive, sans-serif' },
  { id: 'font-2', name: 'Artistik Formal', fontFamily: '"Great Vibes", "Segoe Script", cursive' },
  { id: 'font-3', name: 'Modern Signature', fontFamily: '"Caveat", "Lucida Handwriting", cursive' },
  { id: 'font-4', name: 'Casual Pen', fontFamily: '"Comic Sans MS", cursive, sans-serif' },
];

export const SignaturePadModal: React.FC<SignaturePadModalProps> = ({
  isOpen,
  onClose,
  onSave,
  signerName,
  signerRole = 'Staff',
  documentId,
}) => {
  const [activeTab, setActiveTab] = useState<TabMode>('DRAW');
  const [typedName, setTypedName] = useState<string>(signerName || '');
  const [selectedFont, setSelectedFont] = useState<string>(HANDWRITING_FONTS[0].fontFamily);
  const [qrStyle, setQrStyle] = useState<QrStyle>('BADGE');

  const sigPadRef = useRef<SignatureCanvas | null>(null);
  const typeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTypedName(signerName || '');
    }
  }, [isOpen, signerName]);

  // Update canvas untuk opsi ketik teks
  useEffect(() => {
    if (activeTab === 'TYPE' && typeCanvasRef.current) {
      const canvas = typeCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (typedName.trim()) {
        ctx.font = `italic 36px ${selectedFont}`;
        ctx.fillStyle = '#0f172a'; // Slate-900
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(typedName, canvas.width / 2, canvas.height / 2);
      }
    }
  }, [activeTab, typedName, selectedFont]);

  // Update canvas untuk opsi QR Code
  useEffect(() => {
    if (activeTab === 'QR_CODE' && qrCanvasRef.current) {
      const canvas = qrCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const verificationText =
        typeof window !== 'undefined'
          ? `${window.location.origin}${withBasePath(`/documents/${documentId || 'verify'}/audit?signer=${encodeURIComponent(signerName)}`)}`
          : `https://signature.internal.corp/verify?docId=${documentId || ''}&signer=${encodeURIComponent(signerName)}`;

      const renderQrToCanvas = async () => {
        try {
          if (qrStyle === 'QR_ONLY') {
            // Hanya gambar QR code minimalis
            canvas.width = 150;
            canvas.height = 150;
            await QRCode.toCanvas(canvas, verificationText, {
              width: 150,
              margin: 1,
              errorCorrectionLevel: 'M',
              color: {
                dark: '#0f172a',
                light: '#00000000', // Transparan
              },
            });
          } else {
            // Format Segel / Badge Resmi Elektronik (Modern Indonesian e-Sign Style)
            canvas.width = 380;
            canvas.height = 130;

            // Background badge rounded transparan / putih halus
            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.strokeStyle = '#0284c7'; // Sky-600
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 12);
            ctx.fill();
            ctx.stroke();

            // Buat elemen QR Code offscreen
            const offscreenCanvas = document.createElement('canvas');
            await QRCode.toCanvas(offscreenCanvas, verificationText, {
              width: 100,
              margin: 1,
              errorCorrectionLevel: 'M',
              color: {
                dark: '#0f172a',
                light: '#ffffff',
              },
            });

            // Gambar QR Code di sisi kiri
            ctx.drawImage(offscreenCanvas, 14, 15, 100, 100);

            // Teks Keterangan di Sisi Kanan
            const textX = 126;
            ctx.fillStyle = '#0369a1'; // Sky-700
            ctx.font = 'bold 11px system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('DITANDATANGANI ELEKTRONIK', textX, 18);

            ctx.fillStyle = '#0f172a'; // Slate-900
            ctx.font = 'bold 13px system-ui, sans-serif';
            const displayName =
              signerName.length > 20 ? signerName.substring(0, 18) + '...' : signerName;
            ctx.fillText(displayName, textX, 36);

            ctx.fillStyle = '#475569'; // Slate-600
            ctx.font = '10px system-ui, sans-serif';
            ctx.fillText(`Jabatan: ${signerRole}`, textX, 54);

            const nowStr = new Intl.DateTimeFormat('id-ID', {
              timeZone: 'Asia/Jakarta',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date());
            ctx.fillText(`Waktu: ${nowStr} WIB`, textX, 70);

            ctx.fillStyle = '#16a34a'; // Emerald-600
            ctx.font = 'bold 9px system-ui, sans-serif';
            ctx.fillText('✔ Terverifikasi Internal', textX, 90);
          }
        } catch (err) {
          console.error('Gagal generate QR Code:', err);
        }
      };

      renderQrToCanvas();
    }
  }, [activeTab, qrStyle, signerName, signerRole, documentId]);

  if (!isOpen) return null;

  // Reset goresan tanda tangan
  const handleClear = () => {
    if (sigPadRef.current) {
      sigPadRef.current.clear();
    }
  };

  // Undo stroke terakhir
  const handleUndo = () => {
    if (sigPadRef.current) {
      const data = sigPadRef.current.toData();
      if (data && data.length > 0) {
        data.pop();
        sigPadRef.current.fromData(data);
      }
    }
  };

  // Simpan hasil tanda tangan
  const handleSave = () => {
    if (activeTab === 'DRAW') {
      if (!sigPadRef.current || sigPadRef.current.isEmpty()) {
        alert('Silakan buat tanda tangan terlebih dahulu pada area canvas.');
        return;
      }
      const dataUrl = sigPadRef.current.getTrimmedCanvas().toDataURL('image/png');
      onSave(dataUrl);
    } else if (activeTab === 'TYPE') {
      if (!typedName.trim()) {
        alert('Silakan masukkan nama tanda tangan.');
        return;
      }
      if (typeCanvasRef.current) {
        const dataUrl = typeCanvasRef.current.toDataURL('image/png');
        onSave(dataUrl);
      }
    } else {
      // QR Code
      if (qrCanvasRef.current) {
        const dataUrl = qrCanvasRef.current.toDataURL('image/png');
        onSave(dataUrl);
      }
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Bubuhkan Tanda Tangan Digital
            </h3>
            <p className="text-xs text-slate-500">
              Penandatangan: <span className="font-semibold text-slate-700">{signerName}</span>
              {signerRole ? ` (${signerRole})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher: Gambar Manual vs Ketik Nama vs QR Code */}
        <div className="flex border-b border-slate-200 bg-slate-100/60 p-1 mx-6 mt-4 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('DRAW')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-all ${
              activeTab === 'DRAW'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Pen className="w-3.5 h-3.5" />
            Gambar
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TYPE')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-all ${
              activeTab === 'TYPE'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Ketik Nama
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('QR_CODE')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-all ${
              activeTab === 'QR_CODE'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            Segel QR Code
          </button>
        </div>

        {/* Body Modal */}
        <div className="p-6 flex flex-col gap-4">
          {activeTab === 'DRAW' ? (
            <div className="flex flex-col gap-2">
              <div className="relative w-full h-56 bg-slate-50 rounded-xl border-2 border-dashed border-slate-300 overflow-hidden touch-none flex items-center justify-center">
                <SignatureCanvas
                  ref={(ref) => {
                    sigPadRef.current = ref;
                  }}
                  penColor="#0f172a"
                  velocityFilterWeight={0.7}
                  canvasProps={{
                    className: 'w-full h-full cursor-crosshair',
                  }}
                />
                <span className="absolute bottom-2 text-[10px] text-slate-400 pointer-events-none select-none">
                  Tanda tangani di area garis putus-putus ini
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">
                  Format: PNG Transparan (RGBA)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'TYPE' ? (
            <div className="flex flex-col gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Penandatangan
                </label>
                <input
                  type="text"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  placeholder="Ketik nama Anda..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Gaya Font Tanda Tangan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {HANDWRITING_FONTS.map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => setSelectedFont(font.fontFamily)}
                      className={`p-2.5 rounded-lg border text-left text-sm transition-all ${
                        selectedFont === font.fontFamily
                          ? 'border-blue-600 bg-blue-50/50 text-blue-900 ring-1 ring-blue-500'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                      style={{ fontFamily: font.fontFamily }}
                    >
                      <span className="block text-base truncate">
                        {typedName || 'Contoh TTD'}
                      </span>
                      <span className="block text-[10px] text-slate-500 font-sans mt-0.5">
                        {font.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative w-full h-24 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-center overflow-hidden">
                <canvas
                  ref={typeCanvasRef}
                  width={400}
                  height={120}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          ) : (
            /* ================= TAB 3: QR CODE SIGNATURE ================= */
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  Gaya Tampilan QR Code:
                </label>
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setQrStyle('BADGE')}
                    className={`px-3 py-1 rounded font-semibold transition-all ${
                      qrStyle === 'BADGE'
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Badge Resmi (Rekomendasi)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrStyle('QR_ONLY')}
                    className={`px-3 py-1 rounded font-semibold transition-all ${
                      qrStyle === 'QR_ONLY'
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Hanya QR Code
                  </button>
                </div>
              </div>

              {/* Preview Live QR Code Stamp */}
              <div className="relative w-full h-44 bg-slate-100/70 rounded-xl border border-slate-200 flex flex-col items-center justify-center p-3 overflow-hidden">
                <canvas
                  ref={qrCanvasRef}
                  width={380}
                  height={130}
                  className="max-h-full max-w-full object-contain drop-shadow-sm"
                />
              </div>

              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-start gap-2.5 text-blue-900 text-xs">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  QR Code ini memuat tautan verifikasi integritas digital internal yang dapat langsung dipindai menggunakan kamera ponsel atau scanner untuk memeriksa keaslian tanda tangan.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm hover:shadow transition-all"
          >
            <Check className="w-4 h-4" />
            Terapkan Tanda Tangan
          </button>
        </div>
      </div>
    </div>
  );
};

export default SignaturePadModal;
