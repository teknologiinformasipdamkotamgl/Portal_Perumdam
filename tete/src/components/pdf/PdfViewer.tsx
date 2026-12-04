'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { ZoomIn, ZoomOut, RotateCcw, Loader2 } from 'lucide-react';

// Konfigurasi Worker pdfjs-dist untuk Next.js client-side
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

export interface PageDimension {
  pageNumber: number;
  width: number;
  height: number;
}

export interface PdfViewerProps {
  /** URL PDF atau ArrayBuffer / Uint8Array */
  src: string | ArrayBuffer | Uint8Array;
  /** Skala default tampilan awal (default: 1.0 = 100%) */
  initialScale?: number;
  /** Render overlay khusus di atas setiap halaman (misal: kotak tanda tangan) */
  renderPageOverlay?: (
    pageNumber: number,
    dimension: { width: number; height: number }
  ) => React.ReactNode;
  /** Callback saat seluruh halaman PDF selesai dimuat */
  onDocumentLoaded?: (totalPages: number, dimensions: PageDimension[]) => void;
  className?: string;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  src,
  initialScale = 1.0,
  renderPageOverlay,
  onDocumentLoaded,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(initialScale);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const pageDimensionsRef = useRef<PageDimension[]>([]);

  // Stabilize onDocumentLoaded callback via ref
  const onDocumentLoadedRef = useRef(onDocumentLoaded);
  useEffect(() => {
    onDocumentLoadedRef.current = onDocumentLoaded;
  }, [onDocumentLoaded]);

  // 1. Muat dokumen PDF
  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setError(null);
    pageDimensionsRef.current = [];

    const loadPdf = async () => {
      try {
        const loadingTask = pdfjsLib.getDocument(
          typeof src === 'string'
            ? { url: src }
            : { data: src instanceof Uint8Array ? src : new Uint8Array(src) }
        );
        const doc = await loadingTask.promise;

        if (isCancelled) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
      } catch (err: any) {
        if (!isCancelled) {
          console.error('[PdfViewer] Gagal memuat dokumen PDF:', err);
          setError(err?.message || 'Gagal memuat berkas PDF.');
          setLoading(false);
        }
      }
    };

    loadPdf();
    return () => {
      isCancelled = true;
    };
  }, [src]);

  // Handle callback when page is rendered
  const handlePageRendered = useCallback((dimension: PageDimension) => {
    const existing = pageDimensionsRef.current.filter(
      (p) => p.pageNumber !== dimension.pageNumber
    );
    pageDimensionsRef.current = [...existing, dimension];

    if (pageDimensionsRef.current.length === totalPages && totalPages > 0) {
      setLoading(false);
      onDocumentLoadedRef.current?.(totalPages, pageDimensionsRef.current);
    }
  }, [totalPages]);

  // 2. Fungsi Zoom In / Out / Reset
  const handleZoomIn = () => setScale((prev) => Math.min(prev + 0.15, 2.5));
  const handleZoomOut = () => setScale((prev) => Math.max(prev - 0.15, 0.5));
  const handleZoomReset = () => setScale(1.0);

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col items-center w-full bg-slate-900/10 rounded-2xl overflow-hidden border border-slate-200/80 ${className}`}
    >
      {/* Loading & Error States */}
      {loading && (
        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-2" />
          <p className="text-xs font-medium text-slate-600">Memproses & merender halaman PDF...</p>
        </div>
      )}

      {error && (
        <div className="p-8 text-center text-rose-600 text-xs">
          <p className="font-bold">Terjadi Kendala Membaca PDF</p>
          <p>{error}</p>
        </div>
      )}

      {/* Kontainer Seluruh Halaman PDF */}
      <div className="flex flex-col gap-8 p-6 w-full items-center">
        {pdfDoc &&
          Array.from({ length: totalPages }, (_, index) => {
            const pageNum = index + 1;
            return (
              <PdfPageItem
                key={`page-${pageNum}`}
                pdfDoc={pdfDoc}
                pageNumber={pageNum}
                scale={scale}
                renderOverlay={renderPageOverlay}
                onPageRendered={handlePageRendered}
              />
            );
          })}
      </div>

      {/* Floating Toolbar Zoom & Page Info (Sticky mengambang di bawah layar) */}
      <div className="sticky bottom-6 z-20 flex items-center gap-2 px-4 py-2 bg-slate-950/90 text-white backdrop-blur-md rounded-full shadow-2xl border border-white/10 text-xs my-2">
        <button
          type="button"
          onClick={handleZoomOut}
          title="Perkecil (Zoom Out)"
          className="p-1 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4 text-slate-300" />
        </button>
        <span className="font-mono text-xs font-bold px-1 min-w-[42px] text-center text-slate-200">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={handleZoomIn}
          title="Perbesar (Zoom In)"
          className="p-1 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4 text-slate-300" />
        </button>

        <div className="h-4 w-[1px] bg-white/20 mx-1" />

        <button
          type="button"
          onClick={handleZoomReset}
          title="Reset Ukuran (100%)"
          className="p-1 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-300" />
        </button>

        {totalPages > 0 && (
          <span className="font-mono text-[11px] text-slate-400 border-l border-white/20 pl-2 ml-1">
            Total {totalPages} Halaman
          </span>
        )}
      </div>
    </div>
  );
};

interface PdfPageItemProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  renderOverlay?: (
    pageNumber: number,
    dimension: { width: number; height: number }
  ) => React.ReactNode;
  onPageRendered: (dimension: PageDimension) => void;
}

const PdfPageItem: React.FC<PdfPageItemProps> = ({
  pdfDoc,
  pageNumber,
  scale,
  renderOverlay,
  onPageRendered,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRenderTaskRef = useRef<any>(null);
  const onPageRenderedRef = useRef(onPageRendered);

  useEffect(() => {
    onPageRenderedRef.current = onPageRendered;
  }, [onPageRendered]);

  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  useEffect(() => {
    let isCancelled = false;

    const renderPage = async () => {
      if (!canvasRef.current || !pdfDoc) return;

      // 1. Batalkan render task sebelumnya jika masih berjalan pada canvas ini
      if (activeRenderTaskRef.current) {
        try {
          activeRenderTaskRef.current.cancel();
        } catch {
          // Ignore cancellation errors
        }
        activeRenderTaskRef.current = null;
      }

      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (isCancelled) return;

        const viewport = page.getViewport({ scale });

        // Render tajam dengan rasio devicePixelRatio (Retina display friendly)
        const outputScale = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        const renderContext = {
          canvas,
          canvasContext: context,
          transform,
          viewport,
        };

        const renderTask = page.render(renderContext);
        activeRenderTaskRef.current = renderTask;

        await renderTask.promise;
        if (isCancelled) return;

        const pageDim = {
          pageNumber,
          width: Math.floor(viewport.width),
          height: Math.floor(viewport.height),
        };
        setDimensions(pageDim);
        onPageRenderedRef.current(pageDim);
      } catch (err: any) {
        // Abaikan RenderingCancelledException saat resize / zoom / re-render
        if (err?.name === 'RenderingCancelledException') {
          return;
        }
        console.error(`[PdfViewer] Gagal merender halaman ${pageNumber}:`, err);
      } finally {
        activeRenderTaskRef.current = null;
      }
    };

    renderPage();

    return () => {
      isCancelled = true;
      if (activeRenderTaskRef.current) {
        try {
          activeRenderTaskRef.current.cancel();
        } catch {}
        activeRenderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNumber, scale]);

  return (
    <div
      id={`pdf-page-${pageNumber}`}
      className="relative shadow-2xl bg-white rounded-xl border border-slate-300 transition-all select-none"
      style={{
        width: dimensions.width > 0 ? dimensions.width : 'auto',
        height: dimensions.height > 0 ? dimensions.height : 'auto',
      }}
    >
      {/* Watermark Nomor Halaman */}
      <div className="absolute -top-6 left-2 font-mono text-[10px] text-slate-500 font-bold uppercase tracking-wider">
        Halaman {pageNumber}
      </div>

      {/* Canvas PDF */}
      <canvas ref={canvasRef} className="block rounded-xl" />

      {/* Layer Overlay Signature Field di atas Halaman */}
      {dimensions.width > 0 && dimensions.height > 0 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ width: dimensions.width, height: dimensions.height }}
        >
          {renderOverlay && renderOverlay(pageNumber, dimensions)}
        </div>
      )}
    </div>
  );
};

export default PdfViewer;
