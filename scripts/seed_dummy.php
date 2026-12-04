<?php
// Seed script for dummy Lembur and Dinas Luar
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

// 1. Get some employees from kepegawaian.pegawai
$stmt = $pdo->query("SELECT id, nik, nama, bagian, jabatan FROM kepegawaian.pegawai WHERE is_deleted = 0 ORDER BY id ASC LIMIT 25");
$pegawaiList = $stmt->fetchAll();

if (empty($pegawaiList)) {
    die("No pegawai found in kepegawaian.pegawai\n");
}

echo "Found " . count($pegawaiList) . " pegawai.\n";

// Find atasan / manajer / pimpinan
$atasanId = null;
foreach ($pegawaiList as $p) {
    $jab = strtolower($p['jabatan'] ?? '');
    if (strpos($jab, 'manajer') !== false || strpos($jab, 'kepala') !== false || strpos($jab, 'direktur') !== false) {
        $atasanId = $p['id'];
        echo "Selected atasan: {$p['nama']} ({$p['jabatan']}) [ID: {$p['id']}]\n";
        break;
    }
}
if (!$atasanId) {
    $atasanId = $pegawaiList[0]['id'];
}

$today = date('Y-m-d');
echo "Target Date: {$today}\n";

// Sample candidates (excluding atasan if possible)
$candidates = array_values(array_filter($pegawaiList, function($p) use ($atasanId) {
    return $p['id'] != $atasanId;
}));

if (count($candidates) < 6) {
    $candidates = $pegawaiList;
}

// ==========================================
// 1. DUMMY DINAS LUAR (presensi.ijin)
// ==========================================
// Scenario 1: Belum keluar (sudah ada surat tugas dinas luar, menunggu scan pos keluar)
// Scenario 2: Sedang di luar kantor (sudah scan keluar, belum scan kembali)
// Scenario 3: Sudah selesai (sudah scan keluar dan sudah scan masuk kembali)
// Scenario 4: Izin keluar pribadi yang sedang berlangsung (sedang di luar)

$dinasDummies = [
    [
        'peg' => $candidates[0],
        'jam_keluar' => '13:00',
        'jam_masuk' => '16:00',
        'jam_keluar_aktual' => null,
        'jam_masuk_aktual' => null,
        'keterangan' => 'dinas luar',
        'keperluan' => 'Pemeriksaan meter air induk wilayah Magelang Utara',
        'status' => 'disetujui',
        'petugas_scan' => null
    ],
    [
        'peg' => $candidates[1],
        'jam_keluar' => '10:00',
        'jam_masuk' => '14:30',
        'jam_keluar_aktual' => '10:15',
        'jam_masuk_aktual' => null,
        'keterangan' => 'dinas luar',
        'keperluan' => 'Koordinasi teknis perbaikan pipa transmisi dengan Dinas PUPR',
        'status' => 'keluar_kantor',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'peg' => $candidates[2],
        'jam_keluar' => '11:00',
        'jam_masuk' => '15:00',
        'jam_keluar_aktual' => '11:08',
        'jam_masuk_aktual' => null,
        'keterangan' => 'dinas luar',
        'keperluan' => 'Survey kepuasan pelanggan dan sosialisasi tarif air minum',
        'status' => 'keluar_kantor',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'peg' => $candidates[3],
        'jam_keluar' => '08:30',
        'jam_masuk' => '11:30',
        'jam_keluar_aktual' => '08:35',
        'jam_masuk_aktual' => '11:20',
        'keterangan' => 'dinas luar',
        'keperluan' => 'Pengambilan sampel uji laboratorium kualitas air di mata air',
        'status' => 'selesai',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'peg' => $candidates[4],
        'jam_keluar' => '11:30',
        'jam_masuk' => '13:00',
        'jam_keluar_aktual' => '11:35',
        'jam_masuk_aktual' => null,
        'keterangan' => 'pribadi',
        'keperluan' => 'Urusan perbankan & administrasi keluarga mendesak',
        'status' => 'keluar_kantor',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ]
];

echo "\n--- Inserting Dummy Dinas Luar / Izin ---\n";
$insertIjin = $pdo->prepare("
    INSERT INTO presensi.ijin 
    (id_pegawai, id_atasan, tanggal, jam_keluar, jam_masuk, jam_keluar_aktual, jam_masuk_aktual, keterangan, keperluan, status, petugas_scan, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
");

foreach ($dinasDummies as $d) {
    $peg = $d['peg'];
    $insertIjin->execute([
        $peg['id'],
        $atasanId,
        $today,
        $d['jam_keluar'],
        $d['jam_masuk'],
        $d['jam_keluar_aktual'],
        $d['jam_masuk_aktual'],
        $d['keterangan'],
        $d['keperluan'],
        $d['status'],
        $d['petugas_scan']
    ]);
    echo "✓ [{$d['keterangan']}] {$peg['nama']} ({$peg['nik']}) - Status: {$d['status']}\n";
}

// ==========================================
// 2. DUMMY LEMBUR (presensi.lembur)
// ==========================================
// Scenario 1: Ditugaskan (rencana sore/malam ini, belum scan mulai lembur)
// Scenario 2: Ditugaskan (rencana sore/malam ini, belum scan mulai lembur)
// Scenario 3: Sedang Lembur (sudah scan mulai lembur oleh petugas pos, belum selesai)
// Scenario 4: Selesai Lembur (sudah mulai dan sudah selesai scan pos)

$lemburCandidates = array_slice($candidates, 5);
if (count($lemburCandidates) < 4) {
    $lemburCandidates = $candidates;
}

$lemburDummies = [
    [
        'peg' => $lemburCandidates[0],
        'jam_mulai' => '16:30',
        'jam_selesai' => '20:00',
        'jam_mulai_aktual' => null,
        'jam_selesai_aktual' => null,
        'keterangan' => 'Maintenance server basis data billing dan backup rutin bulanan',
        'status' => 'ditugaskan',
        'petugas_scan' => null
    ],
    [
        'peg' => $lemburCandidates[1],
        'jam_mulai' => '17:00',
        'jam_selesai' => '21:00',
        'jam_mulai_aktual' => null,
        'jam_selesai_aktual' => null,
        'keterangan' => 'Penyelesaian rekonsiliasi laporan kas masuk loket pembayaran',
        'status' => 'ditugaskan',
        'petugas_scan' => null
    ],
    [
        'peg' => $lemburCandidates[2],
        'jam_mulai' => '12:00',
        'jam_selesai' => '16:00',
        'jam_mulai_aktual' => '12:05',
        'jam_selesai_aktual' => null,
        'keterangan' => 'Penanganan darurat kebocoran pipa distribusi utama Jalan Sudirman',
        'status' => 'sedang_lembur',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'peg' => $lemburCandidates[3],
        'jam_mulai' => '07:00',
        'jam_selesai' => '11:00',
        'jam_mulai_aktual' => '07:02',
        'jam_selesai_aktual' => '10:55',
        'keterangan' => 'Pembersihan bak sedimentasi instalasi pengolahan air minum (IPA)',
        'status' => 'selesai_lembur',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ]
];

echo "\n--- Inserting Dummy Lembur ---\n";
$insertLembur = $pdo->prepare("
    INSERT INTO presensi.lembur 
    (id_pegawai, id_pemberi_tugas, tanggal, jam_mulai, jam_selesai, jam_mulai_aktual, jam_selesai_aktual, keterangan, status, petugas_scan, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
");

foreach ($lemburDummies as $l) {
    $peg = $l['peg'];
    $insertLembur->execute([
        $peg['id'],
        $atasanId,
        $today,
        $l['jam_mulai'],
        $l['jam_selesai'],
        $l['jam_mulai_aktual'],
        $l['jam_selesai_aktual'],
        $l['keterangan'],
        $l['status'],
        $l['petugas_scan']
    ]);
    echo "✓ [Lembur] {$peg['nama']} ({$peg['nik']}) - Status: {$l['status']}\n";
}

echo "\nSemua data dummy berhasil dibuat!\n";

