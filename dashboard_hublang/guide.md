# Panduan Vibe Coding: Dashboard Kiosk & Mobile di Google Antigravity

Panduan ini adalah dokumen acuan (*master instruction*) untuk memandu interaksi Anda bersama Autonomous Agent di **Google Antigravity (Antigravity IDE / Platform)**. Tujuannya adalah memastikan agent bekerja mandiri dengan hasil kode yang ringan, performan, dan sesuai spesifikasi tanpa *bloatware*.

---

## 1. Filosofi Vibe Coding di Antigravity

*Vibe coding* di Antigravity bukan sekadar meminta AI menulis cuplikan kode terisolasi, melainkan **mengarahkan misi (*directing a mission*)**:
1. **You Direct, Agent Executes:** Anda menentukan *intent*, batasan teknis, dan tujuan bisnis. Agent menangani pembuatan file, eksekusi terminal, dan pengujian browser.
2. **Review via Artifacts:** Kendalikan agent melalui dokumen artefak:
   * `task_list.md`: Checklist rencana kerja live.
   * `implementation_plan.md`: Cetak biru teknis sebelum kode ditulis.
   * `walkthrough.md`: Ringkasan pembuktian fungsional dan visual setelah pengerjaan.
3. **Strict Constraints First:** Berikan batasan performa (ringan, ramah memori, koneksi MySQL yang ada) di awal agar agent tidak menginstal framework berukuran gigabyte tanpa izin.

---

## 2. Profil Proyek & Batasan Teknis (Tech Guardrails)

Salin spesifikasi ini ke dalam instruksi awal agent atau simpan di root proyek:

* **Tujuan Aplikasi:** Dashboard analitik responsif dengan fitur *auto-rotate* (berganti layar berkala untuk TV/kiosk) dan interaktif ramah gestur sentuh (smartphone).
* **Database:** MySQL yang sudah berjalan (*existing database*).
* **Frontend:**
  * HTML5 + Tailwind CSS (utility-first, modern dark theme).
  * **Swiper.js (Standalone):** Mesin transisi halaman otomatis dan *touch gesture*.
  * **Chart.js:** Visualisasi grafik hemat memori berbasis canvas.
  * Hindari framework monolitik berat (React/Next.js/Angular) demi menjaga performa kiosk 24/7.
* **Backend:**
  * Skrip REST API minimalis (PHP PDO atau Go Chi) yang hanya mereturn data format JSON.
  * *Read-only queries* yang terindeks dan teragregasi.
* **Kebutuhan Kritis:**
  * **Zero Memory Leak:** Hindari penumpukan memori canvas/grafik saat dashboard berputar tanpa henti.
  * **Responsive Adaptive Layout:** Monitor lebar (1920x1080) menampilkan multi-kolom; Mobile (375px–430px) menampilkan single-column vertikal yang bisa di-scroll.
  * **Gesture Friendly:** Autoplay otomatis berhenti sementara saat kursor di-*hover* (PC) atau layar disentuh (Mobile).

---

## 3. Struktur Direktori Rekomendasi

Minta Antigravity untuk membangun struktur direktori minimalis berikut:

```text
dashboard-kiosk/
├── .agent/
│   └── rules.md                # Aturan main khusus untuk Antigravity Agent
├── api/
│   ├── config/
│   │   └── database.php        # Koneksi PDO MySQL
│   ├── get_metrics.php         # Endpoint KPI ringkasan
│   └── get_charts.php          # Endpoint data tren & sebaran
├── assets/
│   ├── css/
│   │   └── custom.css          # Penyesuaian Swiper dan scrollbar
│   └── js/
│       ├── app.js              # Inisialisasi Swiper, timer, & auto-rotate
│       └── charts.js           # Manajemen lifecycle & update Chart.js
├── index.html                  # Antarmuka dashboard (Single Page Dashboard)
└── guide.md                    # File panduan ini
```

---

## 4. Alur Kerja Vibe Coding Bersama Antigravity

Jalankan pengembangan melalui 5 fase terstruktur:

### Fase 1: Inisialisasi Misi & Perencanaan
Buka panel agent Antigravity (`Cmd+L` / `Ctrl+L`), atur ke **Planning Mode**, dan kirimkan prompt inisialisasi:

> **Prompt Template 1 (Kickoff & Implementation Plan):**
> *"Kita akan membangun Dashboard Web responsif untuk layar kiosk TV dan mobile. Database MySQL sudah ada. Gunakan stack ringan: Vanilla HTML, Tailwind CSS, Swiper.js untuk auto-rotate, Chart.js untuk grafik, dan API backend PHP PDO minimalis.*
>
> *Tolong buatkan `implementation_plan.md` dan checklist `task_list.md`. Jangan menulis kode sebelum rancangan disetujui. Pastikan rencana mencakup pencegahan memory leak dan strategi layout multi-breakpoint."*

### Fase 2: Backend API & Koneksi MySQL
Setelah menyetujui plan, beralih ke pembuatan API:

> **Prompt Template 2 (Backend Execution):**
> *"Eksekusi modul backend pada direktori `api/`. Buat koneksi PDO ke MySQL dengan konfigurasi file aman (gunakan environment variables atau template `.env`). Buat endpoint JSON untuk mengambil data ringkasan KPI dan grafik bulanan. Pastikan query menggunakan agregasi efisien (`COUNT`, `SUM`, `AVG`) dan cegah SQL injection dengan prepared statements."*

### Fase 3: Rangka Slider & Layout Responsif
Arahkan agent membangun antarmuka frontend:

> **Prompt Template 3 (UI & Swiper Setup):**
> *"Bangun `index.html` dan `assets/js/app.js`. Struktur dashboard terdiri dari 2–3 slide Swiper:
> 1. Slide 1: Ringkasan KPI dan tren performa.
> 2. Slide 2: Sebaran status dan tabel log transaksi terbaru.
>
> Konfigurasi Swiper: auto-rotate setiap 15 detik, loop aktif, jeda saat kursor hover (`pauseOnMouseEnter: true`), gestur swipe aktif di mobile, dan sediakan tombol floating Play/Pause serta Fullscreen di pojok layar. Gunakan Tailwind grid: 4 kolom di layar lebar (`lg:`), 1 kolom di smartphone."*

### Fase 4: Integrasi Data & Chart Lifecycle
Instruksikan agent untuk memuat data tanpa membebani browser:

> **Prompt Template 4 (Chart.js & Lifecycle):**
> *"Implementasikan `assets/js/charts.js`. Ambil data dari API dan pasang ke Chart.js pada masing-masing slide. Atur `maintainAspectRatio: false` agar pas dengan container CSS responsif.
>
> **Aturan Wajib:** Cegah memory leak! Jangan membuat `new Chart()` setiap kali data di-refresh; gunakan `chart.data = newData; chart.update('none');` atau panggil `chart.destroy()` sebelum rebuild."*

### Fase 5: Verifikasi Otonom via Browser Sub-Agent
Gunakan kemampuan unik Antigravity untuk menguji langsung di browser:

> **Prompt Template 5 (Autonomous Verification):**
> *"Jalankan local server (misal: `php -S localhost:8000`). Luncurkan **Browser Sub-Agent** (`/browser`) untuk menguji:
> 1. Verifikasi tampilan pada resolusi TV/Monitor Desktop (1920x1080) dan pastikan tidak ada elemen terpotong.
> 2. Resize viewport ke ukuran smartphone (390x844) dan pastikan grafik tetap proporsional dan konten slide bisa di-scroll vertikal.
> 3. Uji transisi otomatis slide setelah durasi interval berjalan.
> Rekam screenshot hasil uji dan tuliskan hasilnya di `walkthrough.md`."*

---

## 5. Konfigurasi Khusus Kiosk & Mobile

Pastikan agent menambahkan fungsionalitas berikut pada `app.js`:

### 1. Screen Wake Lock API (Mencegah Layar TV Redup)
```javascript
let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (err) {
    console.warn('Wake Lock error:', err);
  }
}
document.addEventListener('visibilitychange', () => {
  if (wakeLock !== null && document.visibilityState === 'visible') {
    requestWakeLock();
  }
});
requestWakeLock();
```

### 2. Auto-Play Pause Saat Pengguna Membaca Data
```javascript
// Di mobile: tahan auto-rotate saat pengguna sedang menyentuh layar
const swiperEl = document.querySelector('.swiper');
swiperEl.addEventListener('touchstart', () => dashboardSwiper.autoplay.stop(), { passive: true });
swiperEl.addEventListener('touchend', () => dashboardSwiper.autoplay.start(), { passive: true });
```

---

## 6. Aturan Evaluasi Kode (*Agent Guardrails Checklist*)

Sebelum menerima (*accept*) perubahan kode dari Antigravity, periksa checklist ini:

- [ ] **Tidak Ada Framework Berat:** Tidak ada `node_modules` raksasa di folder produksi jika hanya butuh dashboard HTML statis + API.
- [ ] **Prepared Statements:** Semua query ke MySQL menggunakan parameterized PDO bindings.
- [ ] **Chart Destruction:** Instance Chart.js lama dibersihkan dengan benar saat re-inisialisasi.
- [ ] **Relative Height:** Semua canvas grafik dibungkus elemen dengan kelas tinggi relatif (misal: `h-64 sm:h-80 lg:h-96`) dan `maintainAspectRatio: false`.
- [ ] **Error Handling:** Jika koneksi API gagal atau database MySQL offline, UI menampilkan status *badge offline* tanpa merusak perputaran slide Swiper.