<?php
/**
 * API Endpoint: Get Summary KPI Metrics
 * Output: JSON
 */

header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/config/auth.php';
sendHublangCorsHeaders('GET, OPTIONS');
requireHublangAuth(false);

require_once __DIR__ . '/config/database.php';

$startTime = microtime(true);
$pdo = Database::getConnection();
$dbStatus = Database::getStatus();

// Helper fungsi untuk format response
function sendResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

// Fallback Mock Generator jika DB belum online
function getMockMetrics() {
    return [
        'status' => 'success',
        'source' => 'mock_fallback',
        'db_status' => [
            'connected' => false,
            'database' => 'simpadu',
            'message' => 'Menggunakan data simulasi (Database belum terhubung)'
        ],
        'period' => [
            'active_date' => date('Y-m-d'),
            'active_month' => date('Y-m'),
            'formatted_date' => date('d F Y')
        ],
        'kpi' => [
            'hari_ini' => [
                'total' => 24,
                'selesai' => 18,
                'proses' => 6,
                'sla_percent' => 75.0
            ],
            'bulan_ini' => [
                'total' => 726,
                'selesai' => 580,
                'proses' => 146,
                'sla_percent' => 79.88
            ],
            'pasang_baru' => [
                'bulan_ini' => 46,
                'tahun_ini' => 512
            ],
            'layanan_populer' => [
                'balik_nama' => 18,
                'pipa_bocor' => 142,
                'meter_rusak' => 86
            ]
        ],
        'execution_time_ms' => 1.2
    ];
}

// Jika koneksi gagal, kembalikan mock data
if (!$pdo || !Database::isConnected()) {
    $mock = getMockMetrics();
    $mock['db_status']['error'] = $dbStatus['error'];
    sendResponse($mock);
}

try {
    // 1. Dapatkan tanggal aktif terbaru di spd_lgmohon
    $stmtDate = $pdo->query("SELECT MAX(TANGGAL) as max_date FROM spd_lgmohon WHERE IS_DELETE = 0");
    $maxDate = $stmtDate->fetchColumn() ?: date('Y-m-d');
    $activeMonth = substr($maxDate, 0, 7);
    $activeYear = substr($maxDate, 0, 4);

    // 2. Metrik Tanggal Terkini (Hari Ini di DB)
    $stmtHari = $pdo->prepare("
        SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN FLAG = 'E' THEN 1 ELSE 0 END) as selesai,
            SUM(CASE WHEN FLAG != 'E' THEN 1 ELSE 0 END) as proses
        FROM spd_lgmohon
        WHERE TANGGAL = :tgl AND IS_DELETE = 0
    ");
    $stmtHari->execute([':tgl' => $maxDate]);
    $rowHari = $stmtHari->fetch();
    $totalHari = (int)($rowHari['total'] ?? 0);
    $selesaiHari = (int)($rowHari['selesai'] ?? 0);
    $prosesHari = (int)($rowHari['proses'] ?? 0);
    $slaHari = $totalHari > 0 ? round(($selesaiHari / $totalHari) * 100, 1) : 0;

    // 3. Metrik Bulan Berjalan
    $stmtBulan = $pdo->prepare("
        SELECT 
            COUNT(*) as total,
            SUM(CASE WHEN FLAG = 'E' THEN 1 ELSE 0 END) as selesai,
            SUM(CASE WHEN FLAG != 'E' THEN 1 ELSE 0 END) as proses
        FROM spd_lgmohon
        WHERE TANGGAL LIKE :bln AND IS_DELETE = 0
    ");
    $stmtBulan->execute([':bln' => "$activeMonth%"]);
    $rowBulan = $stmtBulan->fetch();
    $totalBulan = (int)($rowBulan['total'] ?? 0);
    $selesaiBulan = (int)($rowBulan['selesai'] ?? 0);
    $prosesBulan = (int)($rowBulan['proses'] ?? 0);
    $slaBulan = $totalBulan > 0 ? round(($selesaiBulan / $totalBulan) * 100, 1) : 0;

    // 4. Pasang Baru dari spd_lgregis
    $stmtRegisBulan = $pdo->prepare("
        SELECT COUNT(*) FROM spd_lgregis 
        WHERE TANGGAL LIKE :bln AND IS_DELETE = 0
    ");
    $stmtRegisBulan->execute([':bln' => "$activeMonth%"]);
    $pbBulan = (int)$stmtRegisBulan->fetchColumn();

    $stmtRegisTahun = $pdo->prepare("
        SELECT COUNT(*) FROM spd_lgregis 
        WHERE TANGGAL LIKE :thn AND IS_DELETE = 0
    ");
    $stmtRegisTahun->execute([':thn' => "$activeYear%"]);
    $pbTahun = (int)$stmtRegisTahun->fetchColumn();

    // 5. Layanan Populer Bulan Berjalan
    $stmtPopuler = $pdo->prepare("
        SELECT 
            SUM(CASE WHEN STPLYN_ID = 'BN' THEN 1 ELSE 0 END) as balik_nama,
            SUM(CASE WHEN STPLYN_ID = 'RPD' THEN 1 ELSE 0 END) as pipa_bocor,
            SUM(CASE WHEN STPLYN_ID = 'RPP' THEN 1 ELSE 0 END) as meter_rusak
        FROM spd_lgmohon
        WHERE TANGGAL LIKE :bln AND IS_DELETE = 0
    ");
    $stmtPopuler->execute([':bln' => "$activeMonth%"]);
    $rowPopuler = $stmtPopuler->fetch();

    $execTime = round((microtime(true) - $startTime) * 1000, 2);

    $response = [
        'status' => 'success',
        'source' => 'live_mysql',
        'db_status' => [
            'connected' => true,
            'database' => $dbStatus['database'],
            'host' => $dbStatus['host']
        ],
        'period' => [
            'active_date' => $maxDate,
            'active_month' => $activeMonth,
            'formatted_date' => date('d M Y', strtotime($maxDate))
        ],
        'kpi' => [
            'hari_ini' => [
                'total' => $totalHari,
                'selesai' => $selesaiHari,
                'proses' => $prosesHari,
                'sla_percent' => $slaHari
            ],
            'bulan_ini' => [
                'total' => $totalBulan,
                'selesai' => $selesaiBulan,
                'proses' => $prosesBulan,
                'sla_percent' => $slaBulan
            ],
            'pasang_baru' => [
                'bulan_ini' => $pbBulan,
                'tahun_ini' => $pbTahun
            ],
            'layanan_populer' => [
                'balik_nama' => (int)($rowPopuler['balik_nama'] ?? 0),
                'pipa_bocor' => (int)($rowPopuler['pipa_bocor'] ?? 0),
                'meter_rusak' => (int)($rowPopuler['meter_rusak'] ?? 0)
            ]
        ],
        'execution_time_ms' => $execTime
    ];

    sendResponse($response);

} catch (Exception $e) {
    // Graceful error fallback
    error_log('Database error in get_metrics.php: ' . $e->getMessage());
    $mock = getMockMetrics();
    $mock['db_status']['error'] = 'Terjadi kesalahan saat mengambil data.';
    sendResponse($mock);
}

