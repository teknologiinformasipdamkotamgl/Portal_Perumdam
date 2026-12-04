# Panduan Menjalankan Sistem (Database Lokal MacBook)

Aplikasi telah dikonfigurasi untuk terhubung langsung ke **Database Native di MacBook Anda** (Homebrew MySQL, PostgreSQL, dan Redis).

---

## 1. Status Port & Layanan di MacBook Anda

* **MySQL Lokal:** Port `3306` (Database: `kepegawaian` & `presensi`)
* **PostgreSQL Lokal:** Port `5432` (Database: `digital_signature_db`)
* **Redis Lokal:** Port `6379`
* **Portal SSO Web:** Port `3000`
* **Presensi Web:** Port `3001`
* **Kepegawaian Web:** Port `3002`
* **TTE Web & Worker:** Port `3003`

---

## 2. Integrasi TTE (`tete`) dengan Data Kepegawaian

Aplikasi TTE kini terhubung ganda (*dual-database*):
1. **PostgreSQL (`digital_signature_db`):** Menyimpan dokumen PDF, riwayat penandatanganan, dan audit log hash SHA-256.
2. **MySQL (`kepegawaian`):** Membaca data pejabat resmi Perumdam (Direktur, Manajer, Asisten Manajer, Kepala Unit).

### Fitur Sinkronisasi Pejabat:
* **Endpoint API:** `GET /api/pejabat` dan `POST /api/pejabat`
* **Di Halaman Buat Dokumen (`/documents/new`):**
  - Terdapat tombol **"Sinkron Pejabat"** untuk menarik pejabat terbaru.
  - Nama-nama pejabat otomatis tampil di dropdown pilihan penandatangan (*Sequential Signers*).
* **Di Halaman Kelola Pengguna (`/users`):**
  - Terdapat tombol **"Tarik Pejabat Kepegawaian"** untuk mengimpor atau memperbarui seluruh pejabat secara instan.
* **Akun Pejabat TTE:**
  - Email login menggunakan format: `<NIK>@perumdam.co.id` (atau `pejabat.<id>@perumdam.co.id`)
  - Password default: `password123`

---

## 3. Menjalankan Aplikasi

### Opsi A: Menjalankan via Docker Compose (Aplikasi di Container, DB di MacBook)
Jalankan di root `Umum_HRD`:
```bash
docker compose up -d --build
```
Container otomatis terhubung ke database MacBook Anda melalui `host.docker.internal`.

### Opsi B: Menjalankan Manual per Folder (Tanpa Docker)
Jika Anda ingin mengembangkan kode (*development*) langsung di terminal:
* **Portal SSO:** `cd portal-sso-nextjs && npm run dev` (Port 3000)
* **Presensi:** `cd presensi-nextjs && npm run dev -p 3001` (Port 3001)
* **Kepegawaian:** `cd kepegawaian-nextjs && npm run dev` (Port 3002)
* **TTE Web:** `cd tete && npm run dev -p 3003` (Port 3003)
* **TTE Worker:** `cd tete && npm run worker`
