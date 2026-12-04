<?php
/**
 * API Endpoint: Get Rekapitulasi Pelanggan Pasang Baru Per Kelurahan & Bulan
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
function getMockPasangBaru($thn = '2026') {
    return [
        'status' => 'success',
        'source' => 'mock_fallback',
        'tahun' => (int)$thn,
        'available_years' => [2026, 2025, 2024, 2023, 2022, 2021, 2020],
        'title' => 'PELANGGAN PASANG BARU',
        'subtitle' => "TAHUN $thn",
        'rows' => [
            ['KODE' => '11', 'KELURAHAN' => 'KRAMAT UTARA', 'JAN' => 0, 'FEB' => 0, 'MAR' => 1, 'APR' => 0, 'MEI' => 0, 'JUN' => 0, 'JUL' => 2, 'AGU' => 0, 'SEP' => 2, 'OKT' => 1, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 6],
            ['KODE' => '12', 'KELURAHAN' => 'KRAMAT SELATAN', 'JAN' => 1, 'FEB' => 1, 'MAR' => 2, 'APR' => 1, 'MEI' => 1, 'JUN' => 1, 'JUL' => 2, 'AGU' => 2, 'SEP' => 9, 'OKT' => 3, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 23],
            ['KODE' => '13', 'KELURAHAN' => 'KEDUNGSARI', 'JAN' => 0, 'FEB' => 7, 'MAR' => 2, 'APR' => 2, 'MEI' => 1, 'JUN' => 3, 'JUL' => 4, 'AGU' => 0, 'SEP' => 5, 'OKT' => 7, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 31],
            ['KODE' => '14', 'KELURAHAN' => 'WATES', 'JAN' => 1, 'FEB' => 2, 'MAR' => 1, 'APR' => 0, 'MEI' => 2, 'JUN' => 3, 'JUL' => 0, 'AGU' => 1, 'SEP' => 9, 'OKT' => 3, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 22],
            ['KODE' => '15', 'KELURAHAN' => 'POTROBANGSAN', 'JAN' => 1, 'FEB' => 2, 'MAR' => 2, 'APR' => 0, 'MEI' => 2, 'JUN' => 0, 'JUL' => 6, 'AGU' => 2, 'SEP' => 6, 'OKT' => 2, 'NOV' => 0, 'DES' => 0, 'TOTAL' => 23]
        ],
        'total_row' => [
            'KODE' => 'TOTAL',
            'KELURAHAN' => 'JUMLAH PELANGGAN PASANG BARU',
            'JAN' => 11, 'FEB' => 26, 'MAR' => 21, 'APR' => 12, 'MEI' => 22, 'JUN' => 18, 'JUL' => 23, 'AGU' => 17, 'SEP' => 77, 'OKT' => 39, 'NOV' => 0, 'DES' => 0,
            'TOTAL' => 266
        ],
        'monthly_trend' => [
            'labels' => ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'],
            'values' => [11, 26, 21, 12, 22, 18, 23, 17, 77, 39, 0, 0]
        ],
        'yearly_comparison' => [
            'labels' => ['2020', '2021', '2022', '2023', '2024', '2025', '2026'],
            'values' => [380, 420, 510, 445, 774, 567, 266]
        ],
        'execution_time_ms' => 1.0
    ];
}

if (!$pdo || !Database::isConnected()) {
    sendResponse(getMockPasangBaru());
}

try {
    // 1. Ambil daftar tahun unik yang tersedia
    $stmtYears = $pdo->query("SELECT DISTINCT YEAR(TANGGAL) as thn FROM spd_stlgn WHERE TANGGAL IS NOT NULL AND TANGGAL > '1970-01-01' ORDER BY thn DESC LIMIT 15");
    $availableYears = array_map('intval', $stmtYears->fetchAll(PDO::FETCH_COLUMN));
    if (empty($availableYears)) $availableYears = [2025, 2024, 2023, 2022, 2021];

    $tahun = isset($_GET['tahun']) ? (int)$_GET['tahun'] : $availableYears[0];
    if (!in_array($tahun, $availableYears)) {
        $tahun = $availableYears[0];
    }

    // 2. Query Utama Sesuai Skrip User
    $sql = "SELECT 
        IFNULL(k.ID, 'TOTAL') AS KODE,
        IF(k.ID IS NULL, 'JUMLAH PELANGGAN PASANG BARU', MAX(k.NAMA)) AS KELURAHAN,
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
        spd_stlgn a ON k.ID = LEFT(a.NO_PDAM, 2)
                    AND a.TANGGAL >= :startDate AND a.TANGGAL <= :endDate
    GROUP BY 
        k.ID WITH ROLLUP";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':startDate' => "$tahun-01-01",
        ':endDate'   => "$tahun-12-31"
    ]);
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
            $item['KELURAHAN'] = 'JUMLAH PELANGGAN PASANG BARU';
            $totalRow = $item;
        } else {
            $rows[] = $item;
        }
    }

    // 3. Susun Data Tren Bulanan untuk Grafik Tahun Terpilih
    $monthlyTrend = [
        'labels' => ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'],
        'values' => $totalRow ? [
            $totalRow['JAN'], $totalRow['FEB'], $totalRow['MAR'], $totalRow['APR'],
            $totalRow['MEI'], $totalRow['JUN'], $totalRow['JUL'], $totalRow['AGU'],
            $totalRow['SEP'], $totalRow['OKT'], $totalRow['NOV'], $totalRow['DES']
        ] : array_fill(0, 12, 0)
    ];

    // 4. Susun Perbandingan Total Pasang Baru Antar Tahun (7 Tahun Terakhir)
    $stmtYearly = $pdo->query("
        SELECT 
            YEAR(TANGGAL) as thn,
            COUNT(*) as jml
        FROM spd_stlgn 
        WHERE TANGGAL IS NOT NULL AND TANGGAL > '1970-01-01' AND YEAR(TANGGAL) >= 2019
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

    // 5. Top 5 Kelurahan Pasang Baru di Tahun Terpilih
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
        'title' => 'PELANGGAN PASANG BARU',
        'subtitle' => "TAHUN $tahun",
        'rows' => $rows,
        'total_row' => $totalRow,
        'monthly_trend' => $monthlyTrend,
        'yearly_comparison' => $yearlyComp,
        'top_kelurahan' => $topKelurahan,
        'execution_time_ms' => $execTime
    ]);

} catch (Exception $e) {
    error_log('Database error in get_pasang_baru.php: ' . $e->getMessage());
    $mock = getMockPasangBaru();
    $mock['db_status']['error'] = 'Terjadi kesalahan saat mengambil data.';
    sendResponse($mock);
}

