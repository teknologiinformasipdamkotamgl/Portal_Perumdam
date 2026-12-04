<?php
/**
 * API Endpoint: Get Jumlah Pelanggan Aktif Kota & Kabupaten
 * Format: Sesuai Struktur Laporan Perumda Air Minum Kota Magelang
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
function getMockPelangganKotaKab() {
    return [
        'status' => 'success',
        'source' => 'mock_fallback',
        'title' => 'JUMLAH PELANGGAN AKTIF',
        'subtitle' => 'PERUMDA AIR MINUM KOTA MAGELANG',
        'summary' => [
            'cakupan_wilayah' => '23 KELURAHAN',
            'total_aktif' => 33731,
            'total_kota' => 29015,
            'total_kabupaten' => 4716
        ],
        'kota' => [
            ['KODE' => '11', 'NAMA_KELURAHAN' => 'KRAMAT UTARA', 'JUMLAH' => 1034],
            ['KODE' => '12', 'NAMA_KELURAHAN' => 'KRAMAT SELATAN', 'JUMLAH' => 2066],
            ['KODE' => '13', 'NAMA_KELURAHAN' => 'KEDUNGSARI', 'JUMLAH' => 1303],
            ['KODE' => '14', 'NAMA_KELURAHAN' => 'WATES', 'JUMLAH' => 1767],
            ['KODE' => '15', 'NAMA_KELURAHAN' => 'POTROBANGSAN', 'JUMLAH' => 1831],
            ['KODE' => '21', 'NAMA_KELURAHAN' => 'MAGELANG', 'JUMLAH' => 2097],
            ['KODE' => '22', 'NAMA_KELURAHAN' => 'CACABAN', 'JUMLAH' => 1911],
            ['KODE' => '23', 'NAMA_KELURAHAN' => 'KEMIRIREJO', 'JUMLAH' => 1445],
            ['KODE' => '24', 'NAMA_KELURAHAN' => 'GELANGAN', 'JUMLAH' => 1661],
            ['KODE' => '25', 'NAMA_KELURAHAN' => 'PANJANG', 'JUMLAH' => 1176],
            ['KODE' => '26', 'NAMA_KELURAHAN' => 'REJOWINANGUN UTARA', 'JUMLAH' => 2490],
            ['KODE' => '31', 'NAMA_KELURAHAN' => 'TIDAR UTARA', 'JUMLAH' => 1912],
            ['KODE' => '32', 'NAMA_KELURAHAN' => 'TIDAR SELATAN', 'JUMLAH' => 1606],
            ['KODE' => '33', 'NAMA_KELURAHAN' => 'REJOWINANGUN SELATAN', 'JUMLAH' => 1598],
            ['KODE' => '34', 'NAMA_KELURAHAN' => 'MAGERSARI', 'JUMLAH' => 2057],
            ['KODE' => '35', 'NAMA_KELURAHAN' => 'JURANGOMBO UTARA', 'JUMLAH' => 1171],
            ['KODE' => '36', 'NAMA_KELURAHAN' => 'JURANGOMBO SELATAN', 'JUMLAH' => 1890]
        ],
        'kabupaten' => [
            ['KODE' => '41', 'NAMA_KELURAHAN' => 'MERTOYUDAN', 'JUMLAH' => 650],
            ['KODE' => '51', 'NAMA_KELURAHAN' => 'BANDONGAN', 'JUMLAH' => 824],
            ['KODE' => '52', 'NAMA_KELURAHAN' => 'BANYUWANGI', 'JUMLAH' => 1258],
            ['KODE' => '53', 'NAMA_KELURAHAN' => 'T R A S A N', 'JUMLAH' => 1372],
            ['KODE' => '54', 'NAMA_KELURAHAN' => 'TONOBOYO', 'JUMLAH' => 38],
            ['KODE' => '61', 'NAMA_KELURAHAN' => 'SECANG', 'JUMLAH' => 574]
        ],
        'execution_time_ms' => 1.0
    ];
}

if (!$pdo || !Database::isConnected()) {
    sendResponse(getMockPelangganKotaKab());
}

try {
    $sql = "SELECT 
        k.ID AS KODE,
        k.NAMA AS NAMA_KELURAHAN,
        kc.IS_KOTA,
        COUNT(a.NO_PDAM) AS JUMLAH
    FROM 
        spd_kelurahan k
    INNER JOIN 
        spd_kecamatan kc ON k.KECAMATAN_ID = kc.ID
    LEFT JOIN 
        spd_stlgn a ON k.ID = LEFT(a.NO_PDAM, 2) AND a.FLAG != 'l'
    GROUP BY 
        k.ID, k.NAMA, kc.IS_KOTA
    ORDER BY 
        k.ID ASC";

    $stmt = $pdo->query($sql);
    $rawRows = $stmt->fetchAll();

    $kotaRows = [];
    $kabRows = [];
    $totalKota = 0;
    $totalKab = 0;

    foreach ($rawRows as $r) {
        $jml = (int)$r['JUMLAH'];
        $item = [
            'KODE' => $r['KODE'],
            'NAMA_KELURAHAN' => $r['NAMA_KELURAHAN'],
            'JUMLAH' => $jml
        ];

        if ($r['IS_KOTA'] == '1') {
            $kotaRows[] = $item;
            $totalKota += $jml;
        } else {
            $kabRows[] = $item;
            $totalKab += $jml;
        }
    }

    $totalAktif = $totalKota + $totalKab;
    $totalKel = count($kotaRows) + count($kabRows);
    $execTime = round((microtime(true) - $startTime) * 1000, 2);

    sendResponse([
        'status' => 'success',
        'source' => 'live_mysql',
        'title' => 'JUMLAH PELANGGAN AKTIF',
        'subtitle' => 'PERUMDA AIR MINUM KOTA MAGELANG',
        'summary' => [
            'cakupan_wilayah' => "$totalKel KELURAHAN",
            'total_aktif' => $totalAktif,
            'total_kota' => $totalKota,
            'total_kabupaten' => $totalKab
        ],
        'kota' => $kotaRows,
        'kabupaten' => $kabRows,
        'execution_time_ms' => $execTime
    ]);

} catch (Exception $e) {
    error_log('Database error in get_pelanggan_kelurahan.php: ' . $e->getMessage());
    $mock = getMockPelangganKotaKab();
    $mock['db_status']['error'] = 'Terjadi kesalahan saat mengambil data.';
    sendResponse($mock);
}
