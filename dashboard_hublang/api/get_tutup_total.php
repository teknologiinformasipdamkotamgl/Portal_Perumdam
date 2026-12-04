<?php
/**
 * API Endpoint: Get Rekapitulasi Pelanggan Tutup Total Per Kelurahan & Bulan
 * Output: JSON
 * Support: ?tahun=2026 (default)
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

// Fallback Mock jika DB offline
function getMockTutupTotal($thn = '2026') {
    return [
        'status' => 'success',
        'source' => 'mock_fallback',
        'tahun' => (int)$thn,
        'available_years' => [2026, 2025, 2024, 2023, 2022, 2021, 2020],
        'title' => 'PELANGGAN TUTUP TOTAL',
        'subtitle' => "TAHUN $thn",
        'rows' => [
            ['KODE' => '11', 'KELURAHAN' => 'KRAMAT UTARA', 'JAN' => 0, 'FEB' => 0, 'MAR' => 0, 'APR' => 0, 'MEI' => 1, 'JUN' => 1, 'JUL' => 0, 'AGU' => 0, 'SEP' => 0, 'OKT' => 0, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 2],
            ['KODE' => '12', 'KELURAHAN' => 'KRAMAT SELATAN', 'JAN' => 0, 'FEB' => 0, 'MAR' => 0, 'APR' => 0, 'MEI' => 1, 'JUN' => 0, 'JUL' => 0, 'AGU' => 1, 'SEP' => 0, 'OKT' => 0, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 2],
            ['KODE' => '22', 'KELURAHAN' => 'CACABAN', 'JAN' => 8, 'FEB' => 5, 'MAR' => 0, 'APR' => 1, 'MEI' => 0, 'JUN' => 0, 'JUL' => 0, 'AGU' => 0, 'SEP' => 0, 'OKT' => 0, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 14],
            ['KODE' => '26', 'KELURAHAN' => 'REJOWINANGUN UTARA', 'JAN' => 0, 'FEB' => 1, 'MAR' => 0, 'APR' => 7, 'MEI' => 1, 'JUN' => 1, 'JUL' => 5, 'AGU' => 6, 'SEP' => 0, 'OKT' => 0, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 21]
        ],
        'total_row' => [
            'KODE' => 'TOTAL',
            'KELURAHAN' => 'JUMLAH PELANGGAN TUTUP TOTAL',
            'JAN' => 18, 'FEB' => 16, 'MAR' => 18, 'APR' => 15, 'MEI' => 26, 'JUN' => 21, 'JUL' => 23, 'AGU' => 27, 'SEP' => 0, 'OKT' => 0, 'NOV' => 0, 'DES' => 0,
            'TOTAL' => 164
        ],
        'monthly_trend' => [
            'labels' => ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'],
            'values' => [18, 16, 18, 15, 26, 21, 23, 27, 0, 0, 0, 0]
        ],
        'yearly_comparison' => [
            'labels' => ['2020', '2021', '2022', '2023', '2024', '2025', '2026'],
            'values' => [180, 210, 240, 195, 280, 235, 164]
        ],
        'execution_time_ms' => 1.0
    ];
}

if (!$pdo || !Database::isConnected()) {
    sendResponse(getMockTutupTotal());
}

try {
    // 1. Ambil daftar tahun unik yang tersedia di spd_realmohon untuk STPLYN_ID LIKE 'tt%'
    $stmtYears = $pdo->query("
        SELECT DISTINCT YEAR(TANGGAL) as thn 
        FROM spd_realmohon 
        WHERE TANGGAL IS NOT NULL AND STPLYN_ID LIKE 'tt%' 
        ORDER BY thn DESC 
        LIMIT 15
    ");
    $availableYears = array_map('intval', $stmtYears->fetchAll(PDO::FETCH_COLUMN));
    if (empty($availableYears)) $availableYears = [2026, 2025, 2024];

    $tahun = isset($_GET['tahun']) ? (int)$_GET['tahun'] : $availableYears[0];
    if (!in_array($tahun, $availableYears)) {
        $tahun = $availableYears[0];
    }

    // 2. Query Utama Sesuai Skrip User
    $sql = "SELECT 
        IFNULL(k.ID, 'TOTAL') AS KODE,
        IF(k.ID IS NULL, 'JUMLAH PELANGGAN TUTUP TOTAL', MAX(k.NAMA)) AS KELURAHAN,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 1  THEN 1 END) AS JAN,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 2  THEN 1 END) AS FEB,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 3  THEN 1 END) AS MAR,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 4  THEN 1 END) AS APR,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 5  THEN 1 END) AS MEI,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 6  THEN 1 END) AS JUN,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 7  THEN 1 END) AS JUL,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 8  THEN 1 END) AS AGU,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 9  THEN 1 END) AS SEP,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 10 THEN 1 END) AS OKT,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 11 THEN 1 END) AS NOV,
        COUNT(CASE WHEN MONTH(a.TANGGAL) = 12 THEN 1 END) AS DES,
        COUNT(a.NO_PDAM) AS TOTAL
    FROM 
        spd_kelurahan k
    LEFT JOIN 
        spd_realmohon a ON k.ID = LEFT(a.NO_PDAM, 2)
                        AND a.TANGGAL LIKE :thn_pattern
                        AND a.STPLYN_ID LIKE 'tt%'
    GROUP BY 
        k.ID WITH ROLLUP";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':thn_pattern' => "$tahun-%"]);
    $rawRows = $stmt->fetchAll();

    $rows = [];
    $totalRow = null;

    foreach ($rawRows as $r) {
        $item = [
            'KODE' => $r['KODE'],
            'KELURAHAN' => $r['KELURAHAN'],
            'JAN' => (int)$r['JAN'],
            'FEB' => (int)$r['FEB'],
            'MAR' => (int)$r['MAR'],
            'APR' => (int)$r['APR'],
            'MEI' => (int)$r['MEI'],
            'JUN' => (int)$r['JUN'],
            'JUL' => (int)$r['JUL'],
            'AGU' => (int)$r['AGU'],
            'SEP' => (int)$r['SEP'],
            'OKT' => (int)$r['OKT'],
            'NOV' => (int)$r['NOV'],
            'DES' => (int)$r['DES'],
            'TOTAL' => (int)$r['TOTAL']
        ];

        if ($r['KODE'] === 'TOTAL') {
            $item['KELURAHAN'] = 'JUMLAH PELANGGAN TUTUP TOTAL';
            $totalRow = $item;
        } else {
            $rows[] = $item;
        }
    }

    // 3. Susun Data Tren Bulanan untuk Grafik
    $monthlyTrend = [
        'labels' => ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'],
        'values' => $totalRow ? [
            $totalRow['JAN'], $totalRow['FEB'], $totalRow['MAR'], $totalRow['APR'],
            $totalRow['MEI'], $totalRow['JUN'], $totalRow['JUL'], $totalRow['AGU'],
            $totalRow['SEP'], $totalRow['OKT'], $totalRow['NOV'], $totalRow['DES']
        ] : array_fill(0, 12, 0)
    ];

    // 4. Susun Perbandingan Total Antar Tahun (Tahun-tahun terakhir)
    $stmtYearly = $pdo->query("
        SELECT 
            YEAR(TANGGAL) as thn,
            COUNT(*) as jml
        FROM spd_realmohon 
        WHERE TANGGAL IS NOT NULL 
          AND STPLYN_ID LIKE 'tt%'
          AND YEAR(TANGGAL) >= (YEAR(CURDATE()) - 6)
        GROUP BY YEAR(TANGGAL)
        ORDER BY thn ASC
    ");
    $rawYearly = $stmtYearly->fetchAll();
    $yearlyComp = [
        'labels' => [],
        'values' => []
    ];
    foreach ($rawYearly as $y) {
        $yearlyComp['labels'][] = (string)$y['thn'];
        $yearlyComp['values'][] = (int)$y['jml'];
    }

    // 5. Top Kelurahan dengan Tutup Total Terbanyak di Tahun Terpilih
    $sortedRows = $rows;
    usort($sortedRows, function($a, $b) {
        return $b['TOTAL'] - $a['TOTAL'];
    });
    $topKelurahan = [
        'labels' => array_slice(array_column($sortedRows, 'KELURAHAN'), 0, 7),
        'values' => array_slice(array_column($sortedRows, 'TOTAL'), 0, 7)
    ];

    $execTime = round((microtime(true) - $startTime) * 1000, 2);

    sendResponse([
        'status' => 'success',
        'source' => 'live_mysql',
        'tahun' => $tahun,
        'available_years' => $availableYears,
        'title' => 'PELANGGAN TUTUP TOTAL',
        'subtitle' => "TAHUN $tahun",
        'rows' => $rows,
        'total_row' => $totalRow,
        'monthly_trend' => $monthlyTrend,
        'yearly_comparison' => $yearlyComp,
        'top_kelurahan' => $topKelurahan,
        'execution_time_ms' => $execTime
    ]);

} catch (Exception $e) {
    error_log('Database error in get_tutup_total.php: ' . $e->getMessage());
    $mock = getMockTutupTotal();
    $mock['db_status']['error'] = 'Terjadi kesalahan saat mengambil data.';
    sendResponse($mock);
}

