<?php
/**
 * Seeder data dummy Lembur, Dinas Luar, dan Presensi untuk Seluruh Tim IT
 * Periode: 1 November 2026 s/d 11 November 2026 (tanggal-tanggal yang sudah lewat bulan ini)
 */

$dbHost = '127.0.0.1';
$dbPort = '3306';
$dbUser = 'root';
$dbPass = '';

try {
    $pdo = new PDO("mysql:host={$dbHost};port={$dbPort};charset=utf8mb4", $dbUser, $dbPass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (Exception $e) {
    die("Connection failed: " . $e->getMessage() . "\n");
}

echo "=== MEMULAI SEEDING DATA DUMMY TIM IT (1 - 11 NOV 2026) ===\n\n";

// 1. Ambil data Tim IT
$stmt = $pdo->query("
    SELECT id, nik, nama, bagian, jabatan 
    FROM kepegawaian.pegawai 
    WHERE (bagian LIKE '%Teknologi Informasi%' OR bagian LIKE '%IT%') 
      AND is_deleted = 0 
    ORDER BY id ASC
");
$itMembers = $stmt->fetchAll();

if (empty($itMembers)) {
    die("Error: Anggota Tim IT tidak ditemukan.\n");
}

echo "Daftar Tim IT Terdaftar (" . count($itMembers) . " orang):\n";
$leaderId = 21; // ARDIYANTO MADA YAHYA (Asisten Manajer IT)
$direkturId = 1; // RAGIL BUDI RAHARJA (Direktur)

foreach ($itMembers as $m) {
    echo "- [ID {$m['id']}] {$m['nik']} | {$m['nama']} ({$m['jabatan']})\n";
    if (stripos($m['jabatan'], 'Asisten Manajer') !== false) {
        $leaderId = $m['id'];
    }
}
echo "\nAtasan Tim IT: ID {$leaderId}\n";
echo "Pemberi Tugas untuk Asisten Manajer: ID {$direkturId} (Direksi)\n\n";

// Hapus data dummy lama khusus 1 - 11 Nov 2026 untuk anggota IT agar idempotent (bisa dijalankan ulang tanpa duplikasi ganda)
$itIds = array_column($itMembers, 'id');
$inClause = implode(',', $itIds);

$pdo->exec("
    DELETE FROM presensi.lembur 
    WHERE id_pegawai IN ($inClause) 
      AND tanggal >= '2026-11-01' AND tanggal <= '2026-11-11'
");
$pdo->exec("
    DELETE FROM presensi.ijin 
    WHERE id_pegawai IN ($inClause) 
      AND tanggal >= '2026-11-01' AND tanggal <= '2026-11-11'
");
$pdo->exec("
    DELETE FROM presensi.presensi 
    WHERE id_pegawai IN ($inClause) 
      AND tanggal_masuk >= '2026-11-01' AND tanggal_masuk <= '2026-11-11'
");

echo "✓ Membersihkan data dummy rentang 1-11 November 2026 untuk Tim IT...\n\n";

// ==============================================================================
// 1. DAFTAR TUGAS LEMBUR REALISTIS UNTUK TIM IT
// ==============================================================================
$lemburList = [
    // Senin, 02 Nov 2026
    [
        'id_pegawai' => 24, // Titus Wahyu
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-02',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => '16:35',
        'jam_selesai_aktual' => '19:50',
        'keterangan' => 'Migrasi dan optimasi query database billing tagihan air perumda',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 22, // Romadhoni
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-02',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => '16:32',
        'jam_selesai_aktual' => '20:05',
        'keterangan' => 'Penyesuaian konfigurasi port router core Mikrotik dan failover gateway',
        'status' => 'selesai_lembur',
    ],

    // Selasa, 03 Nov 2026
    [
        'id_pegawai' => 23, // Tri Sekar Pawening
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-03',
        'jam_mulai' => '16:30',
        'jam_selesai' => '19:30',
        'jam_mulai_aktual' => '16:30',
        'jam_selesai_aktual' => '19:25',
        'keterangan' => 'Verifikasi dan rekonsiliasi data transaksi payment point loket digital',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 26, // Ian Mahesa
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-03',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:30',
        'jam_mulai_aktual' => '16:40',
        'jam_selesai_aktual' => '20:20',
        'keterangan' => 'Instalasi OS dan setup PC workstation baru untuk bagian Hubungan Pelanggan',
        'status' => 'selesai_lembur',
    ],

    // Rabu, 04 Nov 2026
    [
        'id_pegawai' => 21, // Ardiyanto (Asmen) - Ditugaskan Direktur
        'pemberi' => $direkturId,
        'tanggal' => '2026-11-04',
        'jam_mulai' => '16:30',
        'jam_selesai' => '21:00',
        'jam_mulai_aktual' => '16:30',
        'jam_selesai_aktual' => '21:10',
        'keterangan' => 'Review blueprint arsitektur Single Sign On (SSO) dan evaluasi SLA jaringan',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 24, // Titus Wahyu
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-04',
        'jam_mulai' => '16:30',
        'jam_selesai' => '21:00',
        'jam_mulai_aktual' => '16:33',
        'jam_selesai_aktual' => '21:05',
        'keterangan' => 'Integrasi modul QR Code Scanner Portal SSO dan sinkronisasi auth sesi',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 25, // Danang Bagus
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-04',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => '16:35',
        'jam_selesai_aktual' => '19:55',
        'keterangan' => 'Crimping kabel UTP Cat6 dan perapihan rak server distribusi lantai 2',
        'status' => 'selesai_lembur',
    ],

    // Kamis, 05 Nov 2026
    [
        'id_pegawai' => 22, // Romadhoni
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-05',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:30',
        'jam_mulai_aktual' => '16:31',
        'jam_selesai_aktual' => '20:15',
        'keterangan' => 'Penanganan bug reporting pada modul cetak struk loket kasir kas daerah',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 23, // Tri Sekar Pawening
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-05',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => '16:36',
        'jam_selesai_aktual' => '19:50',
        'keterangan' => 'Uji coba penyesuaian tarif air minum baru pada environment staging',
        'status' => 'selesai_lembur',
    ],

    // Jumat, 06 Nov 2026
    [
        'id_pegawai' => 25, // Danang Bagus
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-06',
        'jam_mulai' => '16:30',
        'jam_selesai' => '21:30',
        'jam_mulai_aktual' => '16:35',
        'jam_selesai_aktual' => '21:20',
        'keterangan' => 'Perbaikan konektor FO drop wire kantor unit pelayanan Magelang Utara',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 26, // Ian Mahesa
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-06',
        'jam_mulai' => '16:30',
        'jam_selesai' => '21:30',
        'jam_mulai_aktual' => '16:40',
        'jam_selesai_aktual' => '21:15',
        'keterangan' => 'Maintenance power supply server GIS dan baterai inverter UPS ruang server',
        'status' => 'selesai_lembur',
    ],

    // Sabtu, 07 Nov 2026 (Lembur Akhir Pekan / Maintenance Window)
    [
        'id_pegawai' => 24, // Titus Wahyu
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-07',
        'jam_mulai' => '08:00',
        'jam_selesai' => '13:00',
        'jam_mulai_aktual' => '08:05',
        'jam_selesai_aktual' => '13:10',
        'keterangan' => 'Maintenance window: Full backup VM & testing disaster recovery data center',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 21, // Ardiyanto (Asmen)
        'pemberi' => $direkturId,
        'tanggal' => '2026-11-07',
        'jam_mulai' => '08:00',
        'jam_selesai' => '13:00',
        'jam_mulai_aktual' => '08:00',
        'jam_selesai_aktual' => '13:15',
        'keterangan' => 'Supervisi uji coba failover link komunikasi data center dan data lake',
        'status' => 'selesai_lembur',
    ],

    // Senin, 09 Nov 2026
    [
        'id_pegawai' => 22, // Romadhoni
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-09',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => '16:33',
        'jam_selesai_aktual' => '19:45',
        'keterangan' => 'Implementasi filtering spam firewall dan isolasi endpoint terinfeksi malware',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 23, // Tri Sekar Pawening
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-09',
        'jam_mulai' => '16:30',
        'jam_selesai' => '19:30',
        'jam_mulai_aktual' => '16:35',
        'jam_selesai_aktual' => '19:30',
        'keterangan' => 'Pembersihan duplikasi log audit query pada aplikasi kepegawaian',
        'status' => 'selesai_lembur',
    ],

    // Selasa, 10 Nov 2026
    [
        'id_pegawai' => 24, // Titus Wahyu
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-10',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:30',
        'jam_mulai_aktual' => '16:30',
        'jam_selesai_aktual' => '20:25',
        'keterangan' => 'Deploy update sistem presensi GPS dan penyesuaian radius kantor pusat',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 25, // Danang Bagus
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-10',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => '16:35',
        'jam_selesai_aktual' => '19:50',
        'keterangan' => 'Setting access point baru ruang rapat direksi dan monitoring bandwidth',
        'status' => 'selesai_lembur',
    ],

    // Rabu, 11 Nov 2026
    [
        'id_pegawai' => 26, // Ian Mahesa
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-11',
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => '16:32',
        'jam_selesai_aktual' => '19:55',
        'keterangan' => 'Perapihan cabling data center dan penataan patch cord switch core',
        'status' => 'selesai_lembur',
    ],
    [
        'id_pegawai' => 22, // Romadhoni
        'pemberi' => $leaderId,
        'tanggal' => '2026-11-11',
        'jam_mulai' => '16:30',
        'jam_selesai' => '21:00',
        'jam_mulai_aktual' => '16:30',
        'jam_selesai_aktual' => '20:50',
        'keterangan' => 'Setup SSL certificate wild card dan hardening reverse proxy NGINX',
        'status' => 'selesai_lembur',
    ],
];

echo "Menyimpan " . count($lemburList) . " data penugasan lembur Tim IT...\n";
$insertLembur = $pdo->prepare("
    INSERT INTO presensi.lembur 
    (id_pegawai, id_pemberi_tugas, tanggal, jam_mulai, jam_selesai, jam_mulai_aktual, jam_selesai_aktual, keterangan, status, petugas_scan, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pos Keamanan Gerbang Utama', ?)
");

foreach ($lemburList as $item) {
    $createdAt = "{$item['tanggal']} {$item['jam_mulai']}:00";
    $insertLembur->execute([
        $item['id_pegawai'],
        $item['pemberi'],
        $item['tanggal'],
        $item['jam_mulai'],
        $item['jam_selesai'],
        $item['jam_mulai_aktual'],
        $item['jam_selesai_aktual'],
        $item['keterangan'],
        $item['status'],
        $createdAt
    ]);
}
echo "✓ Selesai memasukkan data lembur!\n\n";

// ==============================================================================
// 2. DAFTAR TUGAS DINAS LUAR & IZIN KELUAR REALISTIS UNTUK TIM IT
// ==============================================================================
$dinasList = [
    // Senin, 02 Nov 2026
    [
        'id_pegawai' => 25, // Danang Bagus
        'atasan' => $leaderId,
        'tanggal' => '2026-11-02',
        'jam_keluar' => '09:00',
        'jam_masuk' => '12:00',
        'jam_keluar_aktual' => '09:10',
        'jam_masuk_aktual' => '11:45',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Pemasangan access point wifi dan setting LAN di Kantor Unit Pelayanan Cacaban',
    ],
    [
        'id_pegawai' => 26, // Ian Mahesa
        'atasan' => $leaderId,
        'tanggal' => '2026-11-02',
        'jam_keluar' => '13:00',
        'jam_masuk' => '15:30',
        'jam_keluar_aktual' => '13:05',
        'jam_masuk_aktual' => '15:20',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Pengecekan perangkat CCTV online di intake Kali Progo',
    ],

    // Selasa, 03 Nov 2026
    [
        'id_pegawai' => 24, // Titus Wahyu
        'atasan' => $leaderId,
        'tanggal' => '2026-11-03',
        'jam_keluar' => '09:30',
        'jam_masuk' => '13:00',
        'jam_keluar_aktual' => '09:35',
        'jam_masuk_aktual' => '12:50',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Koordinasi teknis integrasi data GIS pemetaan pipa dengan Dinas PUPR Kota Magelang',
    ],
    [
        'id_pegawai' => 22, // Romadhoni
        'atasan' => $leaderId,
        'tanggal' => '2026-11-03',
        'jam_keluar' => '11:00',
        'jam_masuk' => '12:30',
        'jam_keluar_aktual' => '11:05',
        'jam_masuk_aktual' => '12:20',
        'keterangan' => 'pribadi',
        'keperluan' => 'Urusan perbankan & administrasi keluarga mendesak',
    ],

    // Rabu, 04 Nov 2026
    [
        'id_pegawai' => 21, // Ardiyanto (Asmen) - Ditugaskan Direktur
        'atasan' => $direkturId,
        'tanggal' => '2026-11-04',
        'jam_keluar' => '09:00',
        'jam_masuk' => '14:00',
        'jam_keluar_aktual' => '09:00',
        'jam_masuk_aktual' => '13:55',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Rapat koordinasi Sistem Pemerintahan Berbasis Elektronik (SPBE) di Diskominfo',
    ],
    [
        'id_pegawai' => 23, // Tri Sekar Pawening
        'atasan' => $leaderId,
        'tanggal' => '2026-11-04',
        'jam_keluar' => '10:00',
        'jam_masuk' => '12:30',
        'jam_keluar_aktual' => '10:08',
        'jam_masuk_aktual' => '12:15',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Pendampingan petugas kasir bank mitra untuk rekonsiliasi data pembayaran online',
    ],

    // Kamis, 05 Nov 2026
    [
        'id_pegawai' => 25, // Danang Bagus
        'atasan' => $leaderId,
        'tanggal' => '2026-11-05',
        'jam_keluar' => '08:30',
        'jam_masuk' => '11:30',
        'jam_keluar_aktual' => '08:35',
        'jam_masuk_aktual' => '11:20',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Troubleshooting koneksi kabel optik terputus di kantor kas Kebonpolo',
    ],
    [
        'id_pegawai' => 26, // Ian Mahesa
        'atasan' => $leaderId,
        'tanggal' => '2026-11-05',
        'jam_keluar' => '13:30',
        'jam_masuk' => '15:30',
        'jam_keluar_aktual' => '13:30',
        'jam_masuk_aktual' => '15:25',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Penggantian hub switch dan UPS di laboratorium kualitas air',
    ],

    // Jumat, 06 Nov 2026
    [
        'id_pegawai' => 24, // Titus Wahyu
        'atasan' => $leaderId,
        'tanggal' => '2026-11-06',
        'jam_keluar' => '08:30',
        'jam_masuk' => '11:00',
        'jam_keluar_aktual' => '08:30',
        'jam_masuk_aktual' => '10:55',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Kalibrasi dan pengujian modul GPS presensi lapangan pada reservoir Tidar',
    ],
    [
        'id_pegawai' => 23, // Tri Sekar Pawening
        'atasan' => $leaderId,
        'tanggal' => '2026-11-06',
        'jam_keluar' => '10:30',
        'jam_masuk' => '11:45',
        'jam_keluar_aktual' => '10:32',
        'jam_masuk_aktual' => '11:40',
        'keterangan' => 'pribadi',
        'keperluan' => 'Pemeriksaan kesehatan rutin di faskes BPJS',
    ],

    // Senin, 09 Nov 2026
    [
        'id_pegawai' => 22, // Romadhoni
        'atasan' => $leaderId,
        'tanggal' => '2026-11-09',
        'jam_keluar' => '09:00',
        'jam_masuk' => '12:00',
        'jam_keluar_aktual' => '09:05',
        'jam_masuk_aktual' => '11:50',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Konfigurasi IP camera pemantau debit air dan repeater radio telemetry Kalibening',
    ],
    [
        'id_pegawai' => 25, // Danang Bagus
        'atasan' => $leaderId,
        'tanggal' => '2026-11-09',
        'jam_keluar' => '13:00',
        'jam_masuk' => '15:30',
        'jam_keluar_aktual' => '13:08',
        'jam_masuk_aktual' => '15:15',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Perawatan rutin PC kasir loket pembayaran kantor cabang Magelang Selatan',
    ],

    // Selasa, 10 Nov 2026
    [
        'id_pegawai' => 21, // Ardiyanto (Asmen)
        'atasan' => $direkturId,
        'tanggal' => '2026-11-10',
        'jam_keluar' => '10:00',
        'jam_masuk' => '14:30',
        'jam_keluar_aktual' => '10:05',
        'jam_masuk_aktual' => '14:20',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Kunjungan benchmarking infrastruktur Smart Water Meter di PDAM Tirta Moedal Semarang',
    ],
    [
        'id_pegawai' => 24, // Titus Wahyu
        'atasan' => $leaderId,
        'tanggal' => '2026-11-10',
        'jam_keluar' => '10:00',
        'jam_masuk' => '14:30',
        'jam_keluar_aktual' => '10:05',
        'jam_masuk_aktual' => '14:20',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Mendampingi Asmen IT benchmarking implementasi IoT Smart Water Meter di Semarang',
    ],

    // Rabu, 11 Nov 2026
    [
        'id_pegawai' => 26, // Ian Mahesa
        'atasan' => $leaderId,
        'tanggal' => '2026-11-11',
        'jam_keluar' => '09:00',
        'jam_masuk' => '11:30',
        'jam_keluar_aktual' => '09:12',
        'jam_masuk_aktual' => '11:25',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Pemasangan display antrian pelanggan digital pada loket customer service',
    ],
    [
        'id_pegawai' => 23, // Tri Sekar Pawening
        'atasan' => $leaderId,
        'tanggal' => '2026-11-11',
        'jam_keluar' => '13:00',
        'jam_masuk' => '15:00',
        'jam_keluar_aktual' => '13:00',
        'jam_masuk_aktual' => '14:50',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Pelatihan user staf loket untuk pengoperasian aplikasi portal presensi baru',
    ],
];

echo "Menyimpan " . count($dinasList) . " data dinas luar & izin Tim IT...\n";
$insertIjin = $pdo->prepare("
    INSERT INTO presensi.ijin 
    (id_pegawai, id_atasan, tanggal, jam_keluar, jam_masuk, jam_keluar_aktual, jam_masuk_aktual, keterangan, keperluan, status, petugas_scan, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'selesai', 'Pos Keamanan Gerbang Utama', ?)
");

foreach ($dinasList as $item) {
    $createdAt = "{$item['tanggal']} {$item['jam_keluar']}:00";
    $insertIjin->execute([
        $item['id_pegawai'],
        $item['atasan'],
        $item['tanggal'],
        $item['jam_keluar'],
        $item['jam_masuk'],
        $item['jam_keluar_aktual'],
        $item['jam_masuk_aktual'],
        $item['keterangan'],
        $item['keperluan'],
        $createdAt
    ]);
}
echo "✓ Selesai memasukkan data dinas luar & izin!\n\n";

// ==============================================================================
// 3. GENERATE REKAP PRESENSI HARIAN & LEMBUR (presensi.presensi)
// ==============================================================================
// Agar riwayat presensi harian di dashboard dan laporan bulanan nampak rapi dan lengkap:
// - Hari kerja: 2, 3, 4, 5, 6, 9, 10, 11 Nov 2026
// - Masuk reguler: ~07:15 s/d 07:28 WIB
// - Pulang reguler: ~16:05 s/d 16:25 WIB (Jumat: ~16:00 WIB)
// - Khusus tanggal lembur, buat juga baris presensi lembur (is_lembur = 1) dengan jam masuk/keluar lembur

$workDates = [
    '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05',
    '2026-11-06', '2026-11-09', '2026-11-10', '2026-11-11'
];

$insertPresensi = $pdo->prepare("
    INSERT INTO presensi.presensi 
    (id_pegawai, tanggal_masuk, jam_masuk, jam_masuk_kantor, foto_masuk, tanggal_keluar, jam_keluar, jam_pulang_kantor, foto_keluar, shift, keterangan, is_lembur)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)
");

echo "Menyimpan data log presensi harian reguler & lembur ke presensi.presensi...\n";
$presensiCount = 0;

foreach ($workDates as $tgl) {
    $isJumat = (date('N', strtotime($tgl)) == 5);

    foreach ($itMembers as $peg) {
        $pegId = $peg['id'];

        // Jam masuk reguler (acak antara 07:12 s/d 07:28)
        $mIn = rand(12, 28);
        $jamMasukStr = sprintf("07:%02d:00", $mIn);
        
        // Jam pulang reguler (acak antara 16:05 s/d 16:25)
        $mOut = rand(5, 25);
        $jamPulangStr = sprintf("16:%02d:00", $mOut);

        // Insert Presensi Reguler
        $insertPresensi->execute([
            $pegId,
            $tgl,
            "{$tgl} {$jamMasukStr}",
            "{$tgl} 07:30:00",
            "dummy_masuk.jpg",
            $tgl,
            "{$tgl} {$jamPulangStr}",
            "{$tgl} 16:00:00",
            "dummy_pulang.jpg",
            "Hadir Tepat Waktu",
            0 // is_lembur = false
        ]);
        $presensiCount++;
    }
}

// Tambahkan data presensi lembur (is_lembur = 1) berdasarkan daftar lembur yang sudah selesai
foreach ($lemburList as $lembur) {
    if ($lembur['status'] === 'selesai_lembur' && $lembur['jam_mulai_aktual'] && $lembur['jam_selesai_aktual']) {
        $tgl = $lembur['tanggal'];
        $jamMasukLembur = "{$tgl} {$lembur['jam_mulai_aktual']}:00";
        $jamKeluarLembur = "{$tgl} {$lembur['jam_selesai_aktual']}:00";

        $insertPresensi->execute([
            $lembur['id_pegawai'],
            $tgl,
            $jamMasukLembur,
            $jamMasukLembur,
            "dummy_lembur_in.jpg",
            $tgl,
            $jamKeluarLembur,
            $jamKeluarLembur,
            "dummy_lembur_out.jpg",
            "Lembur Selesai",
            1 // is_lembur = true
        ]);
        $presensiCount++;
    }
}

echo "✓ Selesai memasukkan {$presensiCount} record presensi harian & lembur!\n\n";

echo "=== RANGKUMAN SEEDING DATA TIM IT ===" . PHP_EOL;
echo "- Penugasan Lembur : " . count($lemburList) . " baris (Semua Selesai & Terverifikasi Pos)" . PHP_EOL;
echo "- Dinas Luar & Izin: " . count($dinasList) . " baris (Semua Selesai & Terverifikasi Pos)" . PHP_EOL;
echo "- Presensi Rekap   : " . $presensiCount . " baris log presensi harian & lembur" . PHP_EOL;
echo "- Rentang Tanggal  : 01 November 2026 s/d 11 November 2026" . PHP_EOL;
echo "======================================" . PHP_EOL;

