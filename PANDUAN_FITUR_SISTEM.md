# Panduan Lengkap Fitur Sistem Informasi Terpadu (Umum & HRD)

Dokumen ini menjelaskan seluruh fitur yang tersedia di dalam **Sistem Informasi Terpadu Perumdam** secara ringkas dan mudah dipahami oleh seluruh pengguna: **Pegawai**, **Atasan/Pimpinan**, **Petugas Pos (Satpam)**, maupun **Admin HRD/IT**.

---

## Gambaran Umum: 4 Modul Terintegrasi

Sistem ini terdiri dari **4 aplikasi web yang saling terhubung** melalui mekanisme **Single Sign-On (SSO)**. Artinya, Anda cukup **login satu kali** di Portal Utama untuk mengakses modul lain sesuai hak akses Anda.

| Modul | Fungsi Utama | Alamat Default |
| :--- | :--- | :--- |
| **1. Portal SSO & Pos Scan** | Pintu masuk login terpadu, manajemen pengguna/modul, dan pos verifikasi QR Satpam. | `http://localhost:3000` |
| **2. Aplikasi Presensi** | Absensi harian berbasis lokasi & foto, pengajuan cuti/izin, penugasan dinas/lembur, dan pengaturan jadwal kerja. | `http://localhost:3001` |
| **3. Aplikasi Kepegawaian** | Pengelolaan data induk pegawai, bagian/divisi, jabatan, dan struktur organisasi. | `http://localhost:3002` |
| **4. Aplikasi TTE (Tanda Tangan Elektronik)** | Penandatanganan dokumen digital (Surat Cuti, SPKL Lembur, dokumen PDF lainnya) secara berjenjang dan terverifikasi. | `http://localhost:3003` |

---

## 1. Portal SSO & Pos Verifikasi QR (`portal-sso-nextjs`)

Portal ini adalah halaman pertama yang dibuka pengguna saat masuk ke sistem.

### A. Login & Menu Modul (`/login` dan `/`)
* **Satu Akun untuk Semua Modul**: Pengguna masuk dengan username dan password satu kali di Portal SSO.
* **Otomatis Sesuai Hak Akses**: Setelah login, portal menampilkan daftar aplikasi yang boleh diakses oleh pengguna (misalnya Pegawai langsung diarahkan ke Presensi, sedangkan Admin/Satpam dapat memilih modul yang sesuai).

### B. Pos Verifikasi & Scan QR (`/scan`) — *Khusus Petugas Pos / Satpam & Admin*
Digunakan di pos keamanan untuk mencatat keluar-masuk pegawai dan pelaksanaan lembur secara *real-time* menggunakan **Barcode Gun Scanner** maupun **Kamera Scan QR**.

* **Tab 1: Scan Ijin Keluar**
  * Petugas cukup mengarahkan kamera atau menembak **QR ID Pegawai** (atau mengetik NIK lalu Enter).
  * **Jika ada Surat Tugas Dinas Luar dari Atasan**: Sistem menampilkan detail keperluan dinas dan tombol konfirmasi keluar/masuk.
  * **Jika tidak ada Surat Tugas Dinas**: Sistem menyediakan pencatatan sebagai **Izin Keluar Kantor / Dinas Pribadi** (petugas dapat mengisi keterangan keperluan jika perlu, lalu klik konfirmasi keluar).
  * **Jika sudah ada data keluar hari ini dan belum kembali**: Sistem tidak membuat data baru, melainkan langsung menampilkan tombol **Konfirmasi Masuk Kembali ke Kantor** untuk mencatat jam kembali.
  * **Jika sudah kembali ke kantor**: Jika pegawai perlu keluar lagi di hari yang sama, form **Scan Keluar Baru** otomatis tersedia di bawah status sebelumnya.
  * **Otomatis Siap Scan Berikutnya**: Setelah tombol konfirmasi diklik, sistem membunyikan nada *beep* konfirmasi, me-refresh halaman otomatis, dan memfokuskan kursor ke kolom scan agar siap melayani pegawai berikutnya.

* **Tab 2: Scan Lembur**
  * Memverifikasi jadwal lembur pegawai yang sudah ditugaskan oleh atasan untuk mencatat jam **Mulai Lembur** dan **Selesai Lembur** secara aktual di pos.

* **Tab 3: Monitoring Pos**
  * Menampilkan daftar pegawai yang **Sedang di Luar Kantor** (belum scan masuk), **Sedang Lembur di Kantor** (belum scan selesai), dan **20 Riwayat Scan Terkini Hari Ini**.
  * Halaman ini **diperbarui otomatis setiap 15 detik**, cocok ditampilkan di layar monitor pos satpam.

### C. Pengelolaan Portal (`/admin`) — *Khusus Admin / Superadmin*
* **Manajemen Pengguna (`/admin/users`)**: Mengelola akun login SSO, peran (*role* seperti pegawai, atasan, satpam, admin, superadmin), serta hak akses ke masing-masing modul.
* **Manajemen Modul (`/admin/modules`)**: Mengatur daftar modul aplikasi yang terdaftar di Portal SSO.

---

## 2. Aplikasi Presensi (`presensi-nextjs`)

Digunakan oleh seluruh pegawai, atasan, dan admin HRD untuk urusan kehadiran, jadwal, izin/cuti, serta penugasan.

### A. Fitur untuk Pegawai (`/pegawai/...`)
* **Dashboard Pegawai (`/pegawai`)**: Ringkasan status absensi hari ini, sisa hak cuti tahunan, notifikasi **Dokumen TTE Menunggu Tanda Tangan**, jadwal kerja aktif, dan pintasan menu utama.
* **Absen Harian (`/pegawai/absen`)**:
  * Melakukan absen **Masuk** dan **Pulang** langsung dari ponsel atau browser.
  * Dilengkapi verifikasi **lokasi GPS** (memastikan pegawai berada dalam radius lokasi presensi yang diizinkan) dan **foto selfie**.
* **Absen Event (`/pegawai/event`)**: Presensi khusus saat mengikuti kegiatan/acara tertentu di luar jam atau lokasi rutin.
* **Pengajuan, Riwayat & Sisa Hak Cuti (`/pegawai/pengajuan`)**:
  * Melihat **Sisa Hak Cuti Tahunan** (jatah 12 hari/tahun, jumlah terpakai, menunggu persetujuan, dan estimasi sisa tersedia) langsung di Dashboard Pegawai maupun di halaman Pengajuan.
  * Mengajukan permohonan **Cuti** atau **Izin** secara daring dengan **Kalender Nasional Indonesia (2025–2027)** yang menandai **Hari Libur Nasional** & **Cuti Bersama** serta mendukung **pemilihan banyak tanggal sekaligus (*multi-tanggal*)**.
  * Memantau **Riwayat Pengajuan** (filter berdasarkan jenis Cuti/Izin dan status Disetujui/Menunggu/Ditolak) beserta tautan langsung ke dokumen digital **TTE**.
* **QR Code ID Pegawai (`/pegawai/qrcode`)**: Menampilkan QR Code pribadi pegawai untuk ditunjukkan saat keluar-masuk pos satpam.
* **Riwayat & Catatan Presensi (`/pegawai/presensi` dan `/pegawai/riwayat`)**: Melihat rekap kehadiran harian, jam masuk/pulang, keterlambatan, dan status pengajuan izin/cuti.
* **Profil & Ubah Password (`/pegawai/profil`)**: Melihat informasi data diri kepegawaian serta mengubah password akun login SSO secara mandiri.

### B. Fitur untuk Atasan / Pimpinan
* **Konfirmasi Izin & Cuti (`/pegawai/konfirmasi-izin`)**: Melihat pengajuan izin/cuti bawahan; pengajuan ber-TTE dikelompokkan per nomor surat dengan tombol langsung menuju dokumen TTE, sedangkan pengajuan non-TTE dapat disetujui/ditolak langsung.
* **Rekap Kehadiran Tim (`/pegawai/rekap-tim`)**: Memantau kehadiran harian bawahan di unit/divisi masing-masing (jumlah hadir, izin/cuti, dan belum presensi).
* **Penugasan Dinas Luar & Lembur (`/pegawai/penugasan`)**:
  * Membuat surat tugas **Dinas Luar** untuk anggota tim (otomatis terbaca saat pegawai scan QR di Pos Satpam).
  * Membuat surat perintah **Lembur (SPKL)** untuk pegawai, lengkap dengan integrasi penerbitan dokumen TTE.

### C. Fitur untuk Admin HRD (`/admin/...`)
* **Dashboard Admin (`/admin`)**: Gambaran umum statistik kehadiran harian seluruh pegawai.
* **Rekap Presensi Harian, Bulanan & Event (`/admin/presensi`, `/admin/presensi/bulanan`, `/admin/presensi/event`)**: Memantau kehadiran seluruh pegawai per hari, laporan rekap bulanan, serta daftar hadir event khusus lengkap dengan ekspor **Excel (`.xlsx`)** dan CSV.
* **Kelola Izin & Cuti (`/admin/izin`)**: Memantau dan mengelola seluruh data pengajuan izin/cuti pegawai.
* **Laporan Tugas Dinas Luar & Lembur (`/admin/laporan-tugas`)**: Memantau rekap penugasan dinas luar, izin keluar pribadi, dan lembur pegawai beserta waktu aktual keluar/masuk dari Pos Satpam dan ekspor **Excel (`.xlsx`)**.
* **Lokasi Presensi (`/admin/lokasi-presensi`)**: Menambah/mengubah titik koordinat GPS kantor, cabang, atau lokasi kegiatan beserta batas radius absensinya.
* **Pengaturan Jam Kerja & Shift (`/admin/jam-kerja/...` & `/admin/tipe-jadwal`)**:
  * Mengatur jam kerja kantor reguler (`/admin/jam-kerja/kantor`).
  * Mengatur pola dan pembagian shift (`/admin/jam-kerja/shift` dan `/admin/jam-kerja/penugasan-shift`).
  * Mengatur jadwal khusus **Satpam** (`/admin/jam-kerja/jadwal-satpam`) dan **Sumber/Instalasi** (`/admin/jam-kerja/jadwal-sumber`).
  * Mengatur tipe jadwal pegawai (`/admin/tipe-jadwal`).

---

## 3. Aplikasi Kepegawaian (`kepegawaian-nextjs`)

Digunakan oleh Admin HRD untuk mengelola struktur organisasi dan data master pegawai yang menjadi acuan bagi seluruh aplikasi lain.

* **Dashboard Kepegawaian (`/`)**: Ringkasan jumlah pegawai, bagian, dan jabatan.
* **Data Pegawai (`/admin/pegawai`)**:
  * Melihat daftar seluruh pegawai, mencari data, melihat detail profil pegawai (`/admin/pegawai/[id]`), serta menambah atau memperbarui data (`/admin/pegawai/form`).
  * Mengatur NIK, nama, foto pegawai, bagian, jabatan, tipe jadwal kerja, serta penempatan lokasi presensi.
* **Data Bagian / Divisi (`/admin/bagian`)**: Mengelola daftar unit kerja/bagian beserta hierarki induknya.
* **Data Jabatan (`/admin/jabatan`)**: Mengelola daftar jabatan pada tiap bagian, termasuk penandaan jabatan pimpinan/kepala (*is_kepala*) yang menentukan hak persetujuan atasan.
* **Struktur Organisasi (`/admin/struktur`)**: Menampilkan bagan hierarki organisasi perusahaan secara visual.

---

## 4. Aplikasi Tanda Tangan Elektronik / TTE (`tete`)

Digunakan untuk menandatangani, mengesahkan, dan melacak dokumen resmi secara digital tanpa perlu mencetak kertas.

* **Login Otomatis via SSO**: Pengguna yang sudah login di Portal atau Presensi dapat langsung masuk ke TTE tanpa perlu login ulang.
* **Daftar Dokumen (`/`)**: Menampilkan dokumen yang **menunggu tanda tangan Anda**, sedang diproses penanda tangan lain, maupun yang sudah **selesai disahkan**.
* **Buat Dokumen Baru (`/documents/new`)**: Mengunggah dokumen PDF baru untuk ditandatangani atau membuat dokumen pengajuan (seperti Cuti dengan Kalender Nasional).
* **Halaman Tanda Tangan Dokumen (`/documents/[id]`)**:
  * Menampilkan pratinjau PDF dokumen.
  * Mendukung penandatanganan **secara berjenjang/berurutan** (*sequential signing*) sesuai urutan pejabat penanda tangan.
  * Menyematkan tanda tangan digital serta kode verifikasi keaslian pada file PDF.
  * Dokumen Cuti dan SPKL yang berasal dari **Presensi** otomatis mengirimkan notifikasi balik (*webhook*) ke aplikasi Presensi saat sudah disahkan.
* **Jejak Audit Dokumen (`/documents/[id]/audit`)**: Mencatat riwayat lengkap siapa yang menandatangani, waktu penandatanganan, alamat IP, dan status pengesahan sebagai bukti akuntabilitas.
* **Verifikasi Keaslian Dokumen Publik (`/verify` & `/verify/[id]`)**: Halaman publik untuk memindai QR Code atau memasukkan ID Dokumen guna mengecek keaslian, sidik jari SHA-256, dan status penandatanganan dokumen.
* **Kelola Pengguna TTE (`/users`) & Reset Password (`/forgot-password`, `/reset-password`)**: Pengaturan akun penanda tangan dan pemulihan kata sandi.

---

## Contoh Alur Kerja Sehari-hari

### 1. Alur Pengajuan Cuti / Izin Pegawai
1. **Pegawai** login ke Portal SSO $\rightarrow$ masuk ke **Presensi** $\rightarrow$ buka **Pengajuan** (`/pegawai/pengajuan`).
2. Pegawai memilih tanggal cuti/izin pada **Kalender Nasional** (dapat memilih beberapa tanggal sekaligus dan melihat hari libur nasional/cuti bersama), lalu mengirim pengajuan.
3. **Atasan** membuka menu **Konfirmasi Izin** (`/pegawai/konfirmasi-izin`) untuk menyetujui pengajuan.
4. Dokumen pengajuan otomatis masuk ke **TTE** untuk ditandatangani secara digital oleh pejabat berwenang.
5. Setelah selesai ditandatangani di TTE, status pengajuan di **Presensi** otomatis terbarui menjadi disetujui/sah.

### 2. Alur Keluar-Masuk Kantor (Dinas Luar / Izin Pribadi)
1. **Jika Dinas Luar**: Atasan membuat penugasan di menu **Penugasan** (`/pegawai/penugasan`). **Jika Izin Pribadi**: Pegawai dapat langsung menuju pos keamanan.
2. Saat akan keluar kantor, pegawai menunjukkan **QR ID Pegawai** (`/pegawai/qrcode`) kepada **Satpam** di pos (`/scan` tab **Scan Ijin Keluar**).
3. Satpam memindai QR (atau memasukkan NIK) dan mengklik **Konfirmasi Keluar**. Nama pegawai langsung muncul di **Monitoring Pos** sebagai pegawai yang sedang di luar kantor.
4. Saat kembali ke kantor, pegawai kembali scan QR di pos. Satpam cukup klik **Konfirmasi Masuk Kembali ke Kantor** — data keluar sebelumnya otomatis dilengkapi dengan jam masuk tanpa membuat data baru.

### 3. Alur Penugasan Lembur (SPKL)
1. **Atasan** membuat perintah lembur pegawai di menu **Penugasan** (`/pegawai/penugasan`).
2. Saat mulai dan selesai lembur, **Satpam** memindai QR pegawai di `/scan` tab **Scan Lembur** untuk mencatat jam mulai dan jam selesai aktual.
3. Surat Perintah Kerja Lembur (SPKL) dapat disahkan secara digital melalui **TTE**.

