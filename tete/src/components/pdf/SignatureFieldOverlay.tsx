'use client';

import React, { useState, useRef } from 'react';
import { PenTool, Move, Check, FileText } from 'lucide-react';

export interface SignatureFieldData {
  id: string;
  documentId: string;
  signerId: string;
  signOrder: number;
  signerName: string;
  signerRole: string;
  pageNumber: number;
  posX: number; // 0.0 - 1.0
  posY: number; // 0.0 - 1.0
  width: number; // 0.0 - 1.0
  height: number; // 0.0 - 1.0
  type?: 'SIGNATURE' | 'INITIAL' | 'DATE' | 'TEXT';
  isSigned?: boolean;
  signatureImg?: string | null;
}

export interface AlignmentGuide {
  type: 'h' | 'v';
  posPercent: number; // 0.0 - 1.0
  label?: string;
}

export interface SignatureFieldOverlayProps {
  pageNumber: number;
  containerWidth: number;
  containerHeight: number;
  fields: SignatureFieldData[];
  isSetupMode?: boolean;
  isSnapEnabled?: boolean;
  showGridOverlay?: boolean;
  showEdgeDistances?: boolean;
  currentActiveStep?: number;
  currentUserId?: string;
  totalPages?: number;
  onUpdateFieldPosition?: (
    fieldId: string,
    coords: { posX: number; posY: number; width: number; height: number }
  ) => void;
  onUpdateFieldPage?: (fieldId: string, newPageNumber: number) => void;
  onFieldClick?: (field: SignatureFieldData) => void;
}

// Skema warna border dan badge berdasarkan urutan signer
const STEP_COLORS: Record<
  number,
  { border: string; bg: string; text: string; badge: string }
> = {
  1: {
    border: 'border-blue-600',
    bg: 'bg-blue-50/85',
    text: 'text-blue-900',
    badge: 'bg-blue-600',
  },
  2: {
    border: 'border-emerald-600',
    bg: 'bg-emerald-50/85',
    text: 'text-emerald-900',
    badge: 'bg-emerald-600',
  },
  3: {
    border: 'border-amber-600',
    bg: 'bg-amber-50/85',
    text: 'text-amber-900',
    badge: 'bg-amber-600',
  },
  4: {
    border: 'border-purple-600',
    bg: 'bg-purple-50/85',
    text: 'text-purple-900',
    badge: 'bg-purple-600',
  },
  5: {
    border: 'border-rose-600',
    bg: 'bg-rose-50/85',
    text: 'text-rose-900',
    badge: 'bg-rose-600',
  },
};

const getStepColor = (order: number) => {
  return (
    STEP_COLORS[order] || {
      border: 'border-indigo-600',
      bg: 'bg-indigo-50/85',
      text: 'text-indigo-900',
      badge: 'bg-indigo-600',
    }
  );
};

export const SignatureFieldOverlay: React.FC<SignatureFieldOverlayProps> = ({
  pageNumber,
  containerWidth,
  containerHeight,
  fields,
  isSetupMode = false,
  isSnapEnabled = true,
  showGridOverlay = false,
  showEdgeDistances = true,
  currentActiveStep,
  currentUserId,
  totalPages,
  onUpdateFieldPosition,
  onUpdateFieldPage,
  onFieldClick,
}) => {
  // Filter hanya field yang berada pada halaman ini
  const pageFields = fields.filter((f) => f.pageNumber === pageNumber);

  // State untuk visual alignment guides saat drag / snap aktif
  const [activeGuides, setActiveGuides] = useState<AlignmentGuide[]>([]);

  // State untuk box yang sedang aktif di-drag atau dipilih
  const [activeBoxId, setActiveBoxId] = useState<string | null>(
    pageFields[0]?.id || null
  );

  const activeBox = pageFields.find((f) => f.id === activeBoxId) || pageFields[0];

  // Kalkulasi jarak dari tepi halaman (Estimasi standar ukuran kertas A4: 21.0cm x 29.7cm)
  const leftDistCm = activeBox ? (activeBox.posX * 21.0).toFixed(1) : '0';
  const leftDistPct = activeBox ? Math.round(activeBox.posX * 100) : 0;

  const rightDistCm = activeBox
    ? (Math.max(0, 1 - activeBox.posX - activeBox.width) * 21.0).toFixed(1)
    : '0';
  const rightDistPct = activeBox
    ? Math.max(0, Math.round((1 - activeBox.posX - activeBox.width) * 100))
    : 0;

  const topDistCm = activeBox ? (activeBox.posY * 29.7).toFixed(1) : '0';
  const topDistPct = activeBox ? Math.round(activeBox.posY * 100) : 0;

  const bottomDistCm = activeBox
    ? (Math.max(0, 1 - activeBox.posY - activeBox.height) * 29.7).toFixed(1)
    : '0';
  const bottomDistPct = activeBox
    ? Math.max(0, Math.round((1 - activeBox.posY - activeBox.height) * 100))
    : 0;

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none">
      {/* Grid Pattern Overlay jika diaktifkan (Horizontal & Vertical 20px Grid) */}
      {isSetupMode && showGridOverlay && (
        <div
          className="absolute inset-0 pointer-events-none opacity-25 z-0"
          style={{
            backgroundImage:
              'radial-gradient(circle, #6366f1 1.2px, transparent 1.2px), linear-gradient(to right, rgba(99,102,241,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.08) 1px, transparent 1px)',
            backgroundSize: '20px 20px, 20px 20px, 20px 20px',
          }}
        />
      )}

      {/* ================= INDIKATOR JARAK DARI TEPI HALAMAN (EDGE MEASUREMENTS) ================= */}
      {isSetupMode && showEdgeDistances && activeBox && (
        <>
          {/* Garis & Indikator Jarak Tepi Kiri */}
          <div
            className="absolute pointer-events-none flex items-center justify-center z-25 transition-all"
            style={{
              left: 0,
              width: `${activeBox.posX * 100}%`,
              top: `${(activeBox.posY + activeBox.height / 2) * 100}%`,
              transform: 'translateY(-50%)',
            }}
          >
            <div className="w-full border-t-2 border-dashed border-cyan-500/80 relative">
              <div className="absolute left-0 -top-1.5 w-1 h-3 bg-cyan-600 rounded-sm" />
              <div className="absolute right-0 -top-1.5 w-1 h-3 bg-cyan-600 rounded-sm" />
            </div>
            {activeBox.posX > 0.05 && (
              <span className="absolute bg-slate-950/90 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono px-2 py-0.5 rounded shadow whitespace-nowrap font-bold">
                Kiri: {leftDistCm} cm ({leftDistPct}%)
              </span>
            )}
          </div>

          {/* Garis & Indikator Jarak Tepi Kanan */}
          <div
            className="absolute pointer-events-none flex items-center justify-center z-25 transition-all"
            style={{
              left: `${(activeBox.posX + activeBox.width) * 100}%`,
              right: 0,
              top: `${(activeBox.posY + activeBox.height / 2) * 100}%`,
              transform: 'translateY(-50%)',
            }}
          >
            <div className="w-full border-t-2 border-dashed border-cyan-500/80 relative">
              <div className="absolute left-0 -top-1.5 w-1 h-3 bg-cyan-600 rounded-sm" />
              <div className="absolute right-0 -top-1.5 w-1 h-3 bg-cyan-600 rounded-sm" />
            </div>
            {1 - activeBox.posX - activeBox.width > 0.05 && (
              <span className="absolute bg-slate-950/90 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono px-2 py-0.5 rounded shadow whitespace-nowrap font-bold">
                Kanan: {rightDistCm} cm ({rightDistPct}%)
              </span>
            )}
          </div>

          {/* Garis & Indikator Jarak Tepi Atas */}
          <div
            className="absolute pointer-events-none flex flex-col items-center justify-center z-25 transition-all"
            style={{
              top: 0,
              height: `${activeBox.posY * 100}%`,
              left: `${(activeBox.posX + activeBox.width / 2) * 100}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <div className="h-full border-l-2 border-dashed border-cyan-500/80 relative">
              <div className="absolute top-0 -left-1.5 h-1 w-3 bg-cyan-600 rounded-sm" />
              <div className="absolute bottom-0 -left-1.5 h-1 w-3 bg-cyan-600 rounded-sm" />
            </div>
            {activeBox.posY > 0.06 && (
              <span className="absolute bg-slate-950/90 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono px-2 py-0.5 rounded shadow whitespace-nowrap font-bold">
                Atas: {topDistCm} cm ({topDistPct}%)
              </span>
            )}
          </div>

          {/* Garis & Indikator Jarak Tepi Bawah */}
          <div
            className="absolute pointer-events-none flex flex-col items-center justify-center z-25 transition-all"
            style={{
              top: `${(activeBox.posY + activeBox.height) * 100}%`,
              bottom: 0,
              left: `${(activeBox.posX + activeBox.width / 2) * 100}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <div className="h-full border-l-2 border-dashed border-cyan-500/80 relative">
              <div className="absolute top-0 -left-1.5 h-1 w-3 bg-cyan-600 rounded-sm" />
              <div className="absolute bottom-0 -left-1.5 h-1 w-3 bg-cyan-600 rounded-sm" />
            </div>
            {1 - activeBox.posY - activeBox.height > 0.06 && (
              <span className="absolute bg-slate-950/90 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono px-2 py-0.5 rounded shadow whitespace-nowrap font-bold">
                Bawah: {bottomDistCm} cm ({bottomDistPct}%)
              </span>
            )}
          </div>
        </>
      )}

      {/* Visual Alignment Guides (Garis Magnetik Merah Putus-Putus) */}
      {activeGuides.map((g, idx) =>
        g.type === 'h' ? (
          <div
            key={`guide-h-${idx}`}
            className="absolute left-0 right-0 border-t-2 border-dashed border-rose-500 z-30 pointer-events-none flex items-center justify-end pr-2 transition-all"
            style={{ top: `${g.posPercent * 100}%` }}
          >
            <span className="bg-rose-600 text-white text-[9px] font-mono px-2 py-0.5 rounded shadow font-bold tracking-tight">
              {g.label || 'Snap Sejajar Y'}
            </span>
          </div>
        ) : (
          <div
            key={`guide-v-${idx}`}
            className="absolute top-0 bottom-0 border-l-2 border-dashed border-rose-500 z-30 pointer-events-none flex flex-col items-center justify-end pb-2 transition-all"
            style={{ left: `${g.posPercent * 100}%` }}
          >
            <span className="bg-rose-600 text-white text-[9px] font-mono px-2 py-0.5 rounded shadow font-bold tracking-tight">
              {g.label || 'Snap Sejajar X'}
            </span>
          </div>
        )
      )}

      {/* Render Kotak Tanda Tangan */}
      {pageFields.map((field) => (
        <DraggableFieldBox
          key={field.id}
          field={field}
          peerFields={pageFields.filter((p) => p.id !== field.id)}
          containerWidth={containerWidth}
          containerHeight={containerHeight}
          isSetupMode={isSetupMode}
          isSnapEnabled={isSnapEnabled}
          isSelected={activeBox?.id === field.id}
          currentActiveStep={currentActiveStep}
          currentUserId={currentUserId}
          totalPages={totalPages}
          onUpdate={onUpdateFieldPosition}
          onUpdatePage={onUpdateFieldPage}
          onSetGuides={setActiveGuides}
          onSelectBox={() => setActiveBoxId(field.id)}
          onClick={() => onFieldClick?.(field)}
        />
      ))}
    </div>
  );
};

interface DraggableFieldBoxProps {
  field: SignatureFieldData;
  peerFields: SignatureFieldData[];
  containerWidth: number;
  containerHeight: number;
  isSetupMode: boolean;
  isSnapEnabled: boolean;
  isSelected?: boolean;
  currentActiveStep?: number;
  currentUserId?: string;
  totalPages?: number;
  onUpdate?: (
    fieldId: string,
    coords: { posX: number; posY: number; width: number; height: number }
  ) => void;
  onUpdatePage?: (fieldId: string, newPageNumber: number) => void;
  onSetGuides: (guides: AlignmentGuide[]) => void;
  onSelectBox?: () => void;
  onClick?: () => void;
}

const DraggableFieldBox: React.FC<DraggableFieldBoxProps> = ({
  field,
  peerFields,
  containerWidth,
  containerHeight,
  isSetupMode,
  isSnapEnabled,
  isSelected,
  currentActiveStep,
  totalPages = 1,
  onUpdate,
  onUpdatePage,
  onSetGuides,
  onSelectBox,
  onClick,
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const color = getStepColor(field.signOrder);

  // Status apakah field ini aktif untuk ditandatangani saat ini
  const isTurnToSign = currentActiveStep === field.signOrder && !field.isSigned;

  // Handler Drag & Move untuk Setup Mode dengan Magnetic Snapping (Horizontal & Vertikal)
  const handlePointerDownMove = (e: React.PointerEvent) => {
    if (!isSetupMode) return;
    if (
      (e.target as HTMLElement).tagName === 'SELECT' ||
      (e.target as HTMLElement).tagName === 'BUTTON'
    ) {
      return;
    }
    e.stopPropagation();
    onSelectBox?.();

    const startX = e.clientX;
    const startY = e.clientY;
    const initialPosX = field.posX;
    const initialPosY = field.posY;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = (moveEvent.clientX - startX) / containerWidth;
      const deltaY = (moveEvent.clientY - startY) / containerHeight;

      let rawPosX = Math.max(0, Math.min(1 - field.width, initialPosX + deltaX));
      let rawPosY = Math.max(0, Math.min(1 - field.height, initialPosY + deltaY));

      const guides: AlignmentGuide[] = [];

      if (isSnapEnabled) {
        // Toleransi snapping dalam pixel (12px)
        const SNAP_THRESHOLD_PX = 12;
        const snapThreshX = SNAP_THRESHOLD_PX / containerWidth;
        const snapThreshY = SNAP_THRESHOLD_PX / containerHeight;

        let hasSnappedY = false;
        let hasSnappedX = false;

        // 1. Peer Snapping (Snap magnet ke kotak lain pada halaman yang sama)
        for (const peer of peerFields) {
          // ================= VERTICAL / Y-AXIS SNAPPING =================
          // A. Snap Sejajar Atas (Top Edge Alignment)
          if (Math.abs(rawPosY - peer.posY) <= snapThreshY) {
            rawPosY = peer.posY;
            hasSnappedY = true;
            guides.push({
              type: 'h',
              posPercent: peer.posY,
              label: `Rata Atas (${peer.signerRole})`,
            });
          }
          // B. Snap Sejajar Tengah Y (Center Y Alignment)
          else if (
            Math.abs(
              rawPosY + field.height / 2 - (peer.posY + peer.height / 2)
            ) <= snapThreshY
          ) {
            rawPosY = peer.posY + (peer.height - field.height) / 2;
            hasSnappedY = true;
            guides.push({
              type: 'h',
              posPercent: peer.posY + peer.height / 2,
              label: `Rata Tengah Y (${peer.signerRole})`,
            });
          }
          // C. Snap Sejajar Bawah (Bottom Edge Alignment)
          else if (
            Math.abs(
              rawPosY + field.height - (peer.posY + peer.height)
            ) <= snapThreshY
          ) {
            rawPosY = peer.posY + peer.height - field.height;
            hasSnappedY = true;
            guides.push({
              type: 'h',
              posPercent: peer.posY + peer.height,
              label: `Rata Bawah (${peer.signerRole})`,
            });
          }
          // D. Snap Jarak Susun Vertikal Rapi (Vertical Stacking Gap)
          else {
            const standardGaps = [0.02, 0.035, 0.05]; // ~20px, 35px, 50px gap
            for (const gap of standardGaps) {
              const targetBelowY = peer.posY + peer.height + gap;
              if (Math.abs(rawPosY - targetBelowY) <= snapThreshY) {
                rawPosY = targetBelowY;
                hasSnappedY = true;
                guides.push({
                  type: 'h',
                  posPercent: targetBelowY,
                  label: `Jarak Vertikal di bawah ${peer.signerRole}`,
                });
                break;
              }

              const targetAboveY = peer.posY - field.height - gap;
              if (Math.abs(rawPosY - targetAboveY) <= snapThreshY) {
                rawPosY = targetAboveY;
                hasSnappedY = true;
                guides.push({
                  type: 'h',
                  posPercent: peer.posY,
                  label: `Jarak Vertikal di atas ${peer.signerRole}`,
                });
                break;
              }
            }
          }

          // ================= HORIZONTAL / X-AXIS SNAPPING =================
          // A. Snap Sejajar Kiri (Left Edge Alignment)
          if (Math.abs(rawPosX - peer.posX) <= snapThreshX) {
            rawPosX = peer.posX;
            hasSnappedX = true;
            guides.push({
              type: 'v',
              posPercent: peer.posX,
              label: `Rata Kiri (${peer.signerRole})`,
            });
          }
          // B. Snap Sejajar Tengah X (Center X Alignment)
          else if (
            Math.abs(
              rawPosX + field.width / 2 - (peer.posX + peer.width / 2)
            ) <= snapThreshX
          ) {
            rawPosX = peer.posX + (peer.width - field.width) / 2;
            hasSnappedX = true;
            guides.push({
              type: 'v',
              posPercent: peer.posX + peer.width / 2,
              label: `Rata Tengah X`,
            });
          }
          // C. Snap Sejajar Kanan (Right Edge Alignment)
          else if (
            Math.abs(
              rawPosX + field.width - (peer.posX + peer.width)
            ) <= snapThreshX
          ) {
            rawPosX = peer.posX + peer.width - field.width;
            hasSnappedX = true;
            guides.push({
              type: 'v',
              posPercent: peer.posX + peer.width,
              label: `Rata Kanan (${peer.signerRole})`,
            });
          }
        }

        // 2. Snap ke Garis Tengah Halaman
        // Tengah Horisontal (Page Center X: 50%)
        const pageCenterX = 0.5;
        if (!hasSnappedX && Math.abs(rawPosX + field.width / 2 - pageCenterX) <= snapThreshX) {
          rawPosX = pageCenterX - field.width / 2;
          hasSnappedX = true;
          guides.push({
            type: 'v',
            posPercent: 0.5,
            label: 'Tengah Halaman X (50%)',
          });
        }

        // Tengah Vertikal (Page Center Y: 50%)
        const pageCenterY = 0.5;
        if (!hasSnappedY && Math.abs(rawPosY + field.height / 2 - pageCenterY) <= snapThreshY) {
          rawPosY = pageCenterY - field.height / 2;
          hasSnappedY = true;
          guides.push({
            type: 'h',
            posPercent: 0.5,
            label: 'Tengah Halaman Y (50%)',
          });
        }

        // 3. Snap ke Garis Ketinggian Standar Dokumen (70%, 75%, 80%, 85%)
        if (!hasSnappedY) {
          const standardBaselines = [0.65, 0.70, 0.75, 0.80, 0.85];
          for (const base of standardBaselines) {
            if (Math.abs(rawPosY - base) <= snapThreshY) {
              rawPosY = base;
              hasSnappedY = true;
              guides.push({
                type: 'h',
                posPercent: base,
                label: `Garis TTD (${Math.round(base * 100)}%)`,
              });
              break;
            }
          }
        }

        // 4. Snap Grid Halus Mandiri (Step 0.005 / 0.5%) untuk X dan Y
        const gridStep = 0.005; // ~5-6 pixel
        if (!hasSnappedX) {
          rawPosX = Math.round(rawPosX / gridStep) * gridStep;
        }
        if (!hasSnappedY) {
          rawPosY = Math.round(rawPosY / gridStep) * gridStep;
        }
      }

      onSetGuides(guides);

      onUpdate?.(field.id, {
        posX: rawPosX,
        posY: rawPosY,
        width: field.width,
        height: field.height,
      });
    };

    const onPointerUp = () => {
      onSetGuides([]);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // Handler Resize untuk Setup Mode dengan Magnetic Dimension Snapping
  const handlePointerDownResize = (e: React.PointerEvent) => {
    if (!isSetupMode) return;
    e.stopPropagation();
    onSelectBox?.();

    const startX = e.clientX;
    const startY = e.clientY;
    const initialWidth = field.width;
    const initialHeight = field.height;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaW = (moveEvent.clientX - startX) / containerWidth;
      const deltaH = (moveEvent.clientY - startY) / containerHeight;

      const minW = 0.08; // Min 8% lebar
      const minH = 0.04; // Min 4% tinggi

      let newWidth = Math.max(minW, Math.min(1 - field.posX, initialWidth + deltaW));
      let newHeight = Math.max(minH, Math.min(1 - field.posY, initialHeight + deltaH));

      const guides: AlignmentGuide[] = [];

      if (isSnapEnabled) {
        const SNAP_THRESHOLD_PX = 10;
        const snapThreshX = SNAP_THRESHOLD_PX / containerWidth;
        const snapThreshY = SNAP_THRESHOLD_PX / containerHeight;

        // Snap dimensi ke peer box lain agar ukurannya seragam
        for (const peer of peerFields) {
          if (Math.abs(newHeight - peer.height) <= snapThreshY) {
            newHeight = peer.height;
            guides.push({
              type: 'h',
              posPercent: field.posY + peer.height,
              label: `Tinggi Sama (${Math.round(peer.height * 100)}%)`,
            });
          }
          if (Math.abs(newWidth - peer.width) <= snapThreshX) {
            newWidth = peer.width;
            guides.push({
              type: 'v',
              posPercent: field.posX + peer.width,
              label: `Lebar Sama (${Math.round(peer.width * 100)}%)`,
            });
          }
        }
      }

      onSetGuides(guides);

      onUpdate?.(field.id, {
        posX: field.posX,
        posY: field.posY,
        width: newWidth,
        height: newHeight,
      });
    };

    const onPointerUp = () => {
      onSetGuides([]);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return (
    <div
      ref={boxRef}
      onClick={() => {
        if (isSetupMode) {
          onSelectBox?.();
        } else if (isTurnToSign) {
          onClick?.();
        }
      }}
      className={`absolute pointer-events-auto border-2 rounded-lg transition-shadow select-none ${
        color.border
      } ${color.bg} ${
        isSetupMode
          ? isSelected
            ? 'cursor-move shadow-2xl ring-4 ring-indigo-500/40 border-indigo-600'
            : 'cursor-move hover:shadow-xl ring-2 ring-offset-1 ring-slate-400'
          : isTurnToSign
          ? 'cursor-pointer animate-pulse ring-2 ring-indigo-500 shadow-lg hover:scale-[1.02]'
          : 'opacity-90'
      }`}
      style={{
        left: `${field.posX * 100}%`,
        top: `${field.posY * 100}%`,
        width: `${field.width * 100}%`,
        height: `${field.height * 100}%`,
      }}
      onPointerDown={isSetupMode ? handlePointerDownMove : undefined}
    >
      {/* Label Badge Urutan & Signer + Pilihan Halaman */}
      <div className="absolute -top-7 left-0 flex items-center gap-1.5 z-20 whitespace-nowrap">
        <span
          className={`text-[10px] font-bold text-white px-2 py-0.5 rounded shadow-sm flex items-center gap-1 ${color.badge}`}
        >
          Urutan {field.signOrder}: {field.signerRole}
        </span>

        {/* Pemilih Halaman Langsung pada Kotak Tanda Tangan */}
        {isSetupMode && totalPages && totalPages > 1 && (
          <div
            className="flex items-center gap-1 bg-slate-900 text-white px-1.5 py-0.5 rounded shadow text-[10px] font-mono border border-white/20"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <FileText className="w-2.5 h-2.5 text-indigo-400" />
            <select
              value={field.pageNumber}
              onChange={(e) => onUpdatePage?.(field.id, Number(e.target.value))}
              className="bg-transparent text-white font-bold cursor-pointer focus:outline-none"
              title="Pindahkan kotak ini ke halaman lain"
            >
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <option key={p} value={p} className="bg-slate-900 text-white">
                  Hal {p}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Konten Kotak Tanda Tangan */}
      <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center overflow-hidden">
        {field.isSigned && field.signatureImg ? (
          <div className="relative w-full h-full flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={field.signatureImg}
              alt={`Tanda tangan ${field.signerName}`}
              className="max-w-full max-h-full object-contain"
            />
            <div className="absolute bottom-0.5 right-0.5 bg-emerald-600 text-white rounded-full p-0.5 shadow">
              <Check className="w-2.5 h-2.5" />
            </div>
          </div>
        ) : isSetupMode ? (
          <div className="flex flex-col items-center justify-center text-slate-700">
            <Move className="w-3.5 h-3.5 mb-0.5 text-slate-500" />
            <span className="text-[10px] font-bold leading-tight truncate max-w-full px-1">
              {field.signerName}
            </span>
            <span className="text-[9px] text-slate-500 font-mono">
              Hal {field.pageNumber} &bull; X:{Math.round(field.posX * 100)}% Y:
              {Math.round(field.posY * 100)}%
            </span>
          </div>
        ) : isTurnToSign ? (
          <div className="flex flex-col items-center justify-center text-indigo-900">
            <PenTool className="w-4 h-4 mb-0.5 animate-bounce text-indigo-600" />
            <span className="text-[11px] font-bold">Klik untuk Tanda Tangan</span>
            <span className="text-[9px] opacity-75">Giliran: {field.signerName}</span>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center opacity-70">
            <span className="text-[10px] font-semibold text-slate-700">
              {field.signerName}
            </span>
            <span className="text-[9px] text-slate-500">
              {field.isSigned
                ? 'Sudah Ditandatangani'
                : `Menunggu Tahap ${field.signOrder}`}
            </span>
          </div>
        )}
      </div>

      {/* Handle Resize di Sudut Kanan-Bawah (Khusus Mode Setup) */}
      {isSetupMode && (
        <div
          onPointerDown={handlePointerDownResize}
          className="absolute -bottom-1.5 -right-1.5 w-4 h-4 bg-white border-2 border-slate-700 rounded-sm cursor-se-resize shadow-md hover:bg-slate-200"
          title="Tarik untuk mengubah ukuran kotak tanda tangan"
        />
      )}
    </div>
  );
};

export default SignatureFieldOverlay;
