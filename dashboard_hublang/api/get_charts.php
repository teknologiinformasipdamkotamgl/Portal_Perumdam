<?php
/**
 * API Endpoint: Get Chart Datasets & Recent Activity Logs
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

function sendResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

// Fallback Mock Data Generator
function getMockCharts() {
    return [
        'status' => 'success',
        'source' => 'mock_fallback',
        'db_status' => [
            'connected' => false,
            'database' => 'simpadu',
            'message' => 'Menggunakan visual simulasi (Database belum terhubung)'
        ],
        'trend_daily' => [
            'labels' => ['08 Agu', '09 Agu', '10 Agu', '11 Agu', '12 Agu', '13 Agu', '14 Agu', '15 Agu', '18 Agu', '19 Agu', '20 Agu'],
            'total' =>   [27, 1, 36, 44, 89, 54, 52, 14, 57, 30, 47],
            'selesai' => [18, 1, 27, 35, 68, 42, 39, 11, 51, 23, 38],
            'proses' =>  [9,  0, 9,  9,  21, 12, 13, 3,  6,  7,  9]
        ],
        'category_distribution' => [
            'labels' => ['TTS Team', 'Kerusakan Pipa Dist/Persil', 'Pergantian Meter Air', 'Kerusakan Meter Air', 'Lain-lain', 'Pindah Lokasi Bayar'],
            'values' => [16410, 3026, 780, 730, 423, 365]
        ],
        'pb_monthly' => [
            'labels' => ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu'],
            'values' => [52, 64, 58, 71, 80, 65, 76, 46]
        ],
        'recent_logs' => [
            [
                'no_tiket' => 'RPP26080094',
                'nama' => 'SUMARNO / PM',
                'alamat' => 'METESEH JAYENGAN',
                'layanan' => 'KERUSAKAN METER AIR',
                'detail' => 'STOP KRAN/KOPLING',
                'petugas' => 'METER AIR',
                'status' => 'Proses',
                'status_class' => 'warning'
            ],
            [
                'no_tiket' => 'RPP26080093',
                'nama' => 'S M P NEGERI VIII',
                'alamat' => 'TANON SARI',
                'layanan' => 'KERUSAKAN METER AIR',
                'detail' => 'METER MACET',
                'petugas' => 'METER AIR',
                'status' => 'Proses',
                'status_class' => 'warning'
            ],
            [
                'no_tiket' => 'RPD26080312',
                'nama' => 'WARGA',
                'alamat' => 'ALUN2 DEPAN BANK JATENG',
                'layanan' => 'KERUSAKAN PI.DIST/PERSIL',
                'detail' => 'PIPA BOCOR',
                'petugas' => 'DISTRIBUSI',
                'status' => 'Proses',
                'status_class' => 'warning'
            ],
            [
                'no_tiket' => 'RPD26080309',
                'nama' => 'H. ACHMAD',
                'alamat' => 'KAMPUNG BARU NO. 12',
                'layanan' => 'KERUSAKAN PI.DIST/PERSIL',
                'detail' => 'BOCOR PERSIL',
                'petugas' => 'DISTRIBUSI',
                'status' => 'Selesai',
                'status_class' => 'success'
            ],
            [
                'no_tiket' => 'RPU26080015',
                'nama' => 'BUDI SANTOSO',
                'alamat' => 'JL. PEMUDA 45',
                'layanan' => 'PERGANTIAN METER',
                'detail' => 'USIA METER > 5 TAHUN',
                'petugas' => 'METER AIR',
                'status' => 'Selesai',
                'status_class' => 'success'
            ]
        ],
        'execution_time_ms' => 1.5
    ];
}

if (!$pdo || !Database::isConnected()) {
    $mock = getMockCharts();
    $mock['db_status']['error'] = $dbStatus['error'];
    sendResponse($mock);
}

try {
    // 1. Dapatkan tanggal aktif terbaru
    $stmtDate = $pdo->query("SELECT MAX(TANGGAL) as max_date FROM spd_lgmohon WHERE IS_DELETE = 0");
    $maxDate = $stmtDate->fetchColumn() ?: date('Y-m-d');
    $activeYear = substr($maxDate, 0, 4);

    // 2. Tren Harian (10 Titik Tanggal Terakhir)
    $tglStart = date('Y-m-d', strtotime("$maxDate -14 days"));
    $stmtTrend = $pdo->prepare("
        SELECT 
            TANGGAL,
            COUNT(*) as total,
            SUM(CASE WHEN FLAG = 'E' THEN 1 ELSE 0 END) as selesai,
            SUM(CASE WHEN FLAG != 'E' THEN 1 ELSE 0 END) as proses
        FROM spd_lgmohon
        WHERE TANGGAL >= :tgl_start AND TANGGAL <= :tgl_end AND IS_DELETE = 0
        GROUP BY TANGGAL
        ORDER BY TANGGAL ASC
    ");
    $stmtTrend->execute([
        ':tgl_start' => $tglStart,
        ':tgl_end' => $maxDate
    ]);
    $rawTrend = $stmtTrend->fetchAll();

    $trendDaily = [
        'labels' => [],
        'total' => [],
        'selesai' => [],
        'proses' => []
    ];

    foreach ($rawTrend as $r) {
        $trendDaily['labels'][] = date('d M', strtotime($r['TANGGAL']));
        $trendDaily['total'][] = (int)$r['total'];
        $trendDaily['selesai'][] = (int)$r['selesai'];
        $trendDaily['proses'][] = (int)$r['proses'];
    }

    // 3. Distribusi Kategori Layanan / Gangguan Terbanyak (Tahun Aktif)
    $stmtKat = $pdo->prepare("
        SELECT 
            COALESCE(s.KETERANGAN, m.STPLYN_ID) as nama_layanan,
            COUNT(*) as jumlah
        FROM spd_lgmohon m
        LEFT JOIN spd_stplyn s ON m.STPLYN_ID = s.ID
        WHERE m.TANGGAL >= :thn_start AND m.IS_DELETE = 0
        GROUP BY m.STPLYN_ID, s.KETERANGAN
        ORDER BY jumlah DESC
        LIMIT 6
    ");
    $stmtKat->execute([':thn_start' => "$activeYear-01-01"]);
    $rawKat = $stmtKat->fetchAll();

    $catDistribution = [
        'labels' => [],
        'values' => []
    ];
    foreach ($rawKat as $k) {
        $catDistribution['labels'][] = ucwords(strtolower($k['nama_layanan']));
        $catDistribution['values'][] = (int)$k['jumlah'];
    }

    // 4. Tren Bulanan Pasang Baru (spd_lgregis di tahun berjalan)
    $stmtPB = $pdo->prepare("
        SELECT 
            DATE_FORMAT(TANGGAL, '%m') as bln,
            COUNT(*) as jml
        FROM spd_lgregis
        WHERE TANGGAL LIKE :thn AND IS_DELETE = 0
        GROUP BY DATE_FORMAT(TANGGAL, '%m')
        ORDER BY bln ASC
    ");
    $stmtPB->execute([':thn' => "$activeYear%"]);
    $rawPB = $stmtPB->fetchAll();

    $monthNames = [
        '01' => 'Jan', '02' => 'Feb', '03' => 'Mar', '04' => 'Apr',
        '05' => 'Mei', '06' => 'Jun', '07' => 'Jul', '08' => 'Agu',
        '09' => 'Sep', '10' => 'Okt', '11' => 'Nov', '12' => 'Des'
    ];
    $pbMonthly = [
        'labels' => [],
        'values' => []
    ];
    foreach ($rawPB as $p) {
        $mKey = $p['bln'];
        $pbMonthly['labels'][] = $monthNames[$mKey] ?? $mKey;
        $pbMonthly['values'][] = (int)$p['jml'];
    }

    // 5. 6 Log Pengaduan Terbaru untuk Tabel Real-Time
    $stmtLogs = $pdo->query("
        SELECT 
            m.ID,
            m.NO_PERMOHONAN,
            m.TANGGAL,
            m.NAMA_PEMOHON,
            m.ALAMAT_PEMOHON,
            COALESCE(s.KETERANGAN, m.STPLYN_ID) as jenis_layanan,
            COALESCE(m.KERUSAKAN, '-') as kerusakan,
            COALESCE(m.MENANGANI, 'HUB LANG') as menangani,
            m.FLAG
        FROM spd_lgmohon m
        LEFT JOIN spd_stplyn s ON m.STPLYN_ID = s.ID
        WHERE m.IS_DELETE = 0
        ORDER BY m.TANGGAL DESC, m.ID DESC
        LIMIT 6
    ");
    $rawLogs = $stmtLogs->fetchAll();

    $recentLogs = [];
    foreach ($rawLogs as $log) {
        $isDone = ($log['FLAG'] === 'E');
        $isDispo = ($log['FLAG'] === 'B');
        
        $statusText = $isDone ? 'Selesai' : ($isDispo ? 'Disposisi' : 'Proses');
        $statusClass = $isDone ? 'success' : ($isDispo ? 'info' : 'warning');

        $recentLogs[] = [
            'id' => (int)$log['ID'],
            'no_tiket' => $log['NO_PERMOHONAN'],
            'tanggal' => date('d/m/Y', strtotime($log['TANGGAL'])),
            'nama' => $log['NAMA_PEMOHON'],
            'alamat' => $log['ALAMAT_PEMOHON'],
            'layanan' => ucwords(strtolower($log['jenis_layanan'])),
            'detail' => $log['kerusakan'],
            'petugas' => $log['menangani'],
            'status' => $statusText,
            'status_class' => $statusClass
        ];
    }

    $execTime = round((microtime(true) - $startTime) * 1000, 2);

    sendResponse([
        'status' => 'success',
        'source' => 'live_mysql',
        'db_status' => [
            'connected' => true,
            'database' => $dbStatus['database'],
            'host' => $dbStatus['host']
        ],
        'trend_daily' => $trendDaily,
        'category_distribution' => $catDistribution,
        'pb_monthly' => $pbMonthly,
        'recent_logs' => $recentLogs,
        'execution_time_ms' => $execTime
    ]);

} catch (Exception $e) {
    error_log('Database error in get_charts.php: ' . $e->getMessage());
    $mock = getMockCharts();
    $mock['db_status']['error'] = 'Terjadi kesalahan saat mengambil data.';
    sendResponse($mock);
}
