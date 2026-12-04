# Blueprint & Implementation Guide: Internal Digital Document Signature App

Dokumen ini merupakan panduan arsitektur dan eksekusi bertahap (step-by-step) untuk membangun aplikasi web tanda tangan dokumen digital internal dengan alur persetujuan sekuensial (sequential approval workflow) menggunakan ekosistem Next.js, Node.js, PostgreSQL, Prisma, dan pdf-lib.

---

## 1. Arsitektur & Spesifikasi Sistem

### 1.1 Tech Stack

- **Frontend**: Next.js (App Router), TypeScript, Tailwind CSS, Lucide Icons.
- **PDF & Canvas Rendering**: `pdfjs-dist` (Viewer) + `@dnd-kit/core` (Field Placement) + `react-signature-canvas`.
- **Backend & API**: Next.js Server Actions / Route Handlers (Fastify/Node.js runtime).
- **PDF Manipulation Engine**: `pdf-lib` + `@pdf-lib/fontkit` (Stamping, Coordinate Inversion, Append Audit Page).
- **Database & State Management**: PostgreSQL + Prisma ORM.
- **Storage**: S3-compatible storage (MinIO on-premise atau Cloudflare R2).
- **Queue/Background Worker**: BullMQ + Redis (Asynchronous PDF flattening, hashing, notifikasi).

### 1.2 Aturan Kunci Koordinat PDF (Screen vs Canvas PDF)

1. **Penyimpanan Koordinat**: Seluruh posisi signature field disimpan dalam bentuk rasio persentase ($0.0 - 1.0$) relatif terhadap lebar dan tinggi canvas rendered page:
   $$x_{ratio} = \frac{x_{dom}}{width_{dom}}, \quad y_{ratio} = \frac{y_{dom}}{height_{dom}}$$
2. **Inversi Sumbu Y pada Backend (`pdf-lib`)**:
   - Web DOM: Titik origin $(0,0)$ berada di **kiri-atas** (top-left).
   - PDF Spec: Titik origin $(0,0)$ berada di **kiri-bawah** (bottom-left).
   - Rumus Stamping:
     $$x_{pdf} = x_{ratio} \times page.getWidth()$$
     $$y_{pdf} = page.getHeight() - (y_{ratio} \times page.getHeight()) - boxHeight_{pdf}$$

### 1.3 State Machine Sekuensial

- Status Dokumen: `DRAFT` $\rightarrow$ `IN_PROGRESS` $\rightarrow$ `COMPLETED` / `REJECTED`.
- Status Signer: `WAITING` $\rightarrow$ `READY` $\rightarrow$ `SIGNED` / `REJECTED`.
- Dokumen hanya dapat ditandatangani oleh user yang memiliki `signOrder === document.currentStep`.
- Ketika Signer $N$ menandatangani, statusnya menjadi `SIGNED`, file intermediate diperbarui, dan Signer $N+1$ diubah menjadi `READY`.
- Jika penandatangan terakhir selesai, dokumen bertransisi ke `COMPLETED`, memicu pembuatan Halaman Audit (Certificate of Completion) dan kalkulasi SHA-256 final.

---

## 2. Struktur Proyek

```text
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   │   ├── documents/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── page.tsx          # Viewer & Signing Area
│   │   │   │   │   └── audit/page.tsx    # Audit trail verification view
│   │   │   │   └── new/page.tsx          # Upload & Setup Signer Order
│   │   │   └── page.tsx                  # Document Inbox & Outbox
│   │   └── api/
│   │       ├── documents/
│   │       └── sign/
│   ├── components/
│   │   ├── pdf/
│   │   │   ├── PdfViewer.tsx             # Canvas rendering via pdfjs-dist
│   │   │   ├── SignatureFieldOverlay.tsx # Drag & Drop placeholder boxes
│   │   │   └── SignaturePadModal.tsx     # Smooth curve drawing canvas
│   │   └── ui/
│   ├── lib/
│   │   ├── pdf/
│   │   │   ├── stamp.ts                  # Injeksi signature ke PDF koordinat presisi
│   │   │   ├── audit-page.ts             # Render Certificate of Completion
│   │   │   └── hash.ts                   # Generator SHA-256 checksum
│   │   ├── prisma.ts
│   │   └── s3.ts
│   └── services/
│       ├── document-transition.service.ts
│       └── queue.service.ts
├── workers/
│   └── pdf-processor.worker.ts           # BullMQ Worker
└── package.json
```
