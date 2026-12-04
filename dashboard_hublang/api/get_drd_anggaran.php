<?php
/**
 * API Endpoint: Realisasi DRD Bulanan vs Anggaran & Persentase Ketercapaian
 * Mendukung filter tahun, ringkasan YTD (Year-To-Date), dan data grafik komparasi.
 */

header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/config/auth.php';
sendHublangCorsHeaders('GET, OPTIONS');
requireHublangAuth(false);

require_once __DIR__ . '/config/database.php';

$startTime = microtime(true);

$bulanIndo = [
    1 => 'Januari',   2 => 'Februari', 3 => 'Maret',
    4 => 'April',     5 => 'Mei',      6 => 'Juni',
    7 => 'Juli',      8 => 'Agustus',  9 => 'September',
    10 => 'Oktober', 11 => 'November', 12 => 'Desember'
];

$bulanShort = [
    1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
    5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
    9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des'
];

$db = Database::getConnection();

// Helper fallback data generator jika koneksi DB bermasalah
if (!function_exists('getFallbackDRDData')) {
function getFallbackDRDData($tahun, $bulanIndo, $bulanShort) {
    $rows = [];
    $kumulatifReal = 0;
    $kumulatifAngg = 0;
    $totalAnggaranTahun = 42000000000; // 42 Milyar default
    $anggaranPerBln = 3500000000;      // 3.5 Milyar
    $cutoff = 5; // s/d Mei

    for ($m = 1; $m <= 12; $m++) {
        $hasReal = ($m <= $cutoff);
        // Realisasi menggunakan kolom AIR
        $realRp = $hasReal ? (3380000000 + ($m * 12000000) + rand(-20000000, 30000000)) : 0;
        $anggRp = $anggaranPerBln;
        $selisihRp = $hasReal ? ($realRp - $anggRp) : 0;
        $capaianBulan = ($hasReal && $anggRp > 0) ? round(($realRp / $anggRp) * 100, 2) : 0;

        if ($hasReal) {
            $kumulatifReal += $realRp;
            $kumulatifAngg += $anggRp;
        }
        $kumulatifPersen = ($kumulatifAngg > 0) ? round(($kumulatifReal / $kumulatifAngg) * 100, 2) : 0;

        $rows[] = [
            'bulan'              => $m,
            'nama_bulan'         => $bulanIndo[$m],
            'kode_bulan'         => $bulanShort[$m],
            'has_realisasi'      => $hasReal,
            'jml_pelanggan'      => $hasReal ? (33400 + ($m * 15)) : 0,
            'volume_m3'          => $hasReal ? (795000 + ($m * 2000)) : 0,
            'rekening_air'       => $hasReal ? ($realRp * 0.982) : 0,
            'non_air'            => $hasReal ? ($realRp * 0.018) : 0,
            'realisasi_drd'      => $realRp,
            'anggaran_rp'        => $anggRp,
            'anggaran_m3'        => 800000,
            'selisih_rp'         => $selisihRp,
            'capaian_persen'     => $capaianBulan,
            'kumulatif_realisasi'=> $kumulatifReal,
            'kumulatif_anggaran' => $kumulatifAngg,
            'kumulatif_persen'   => $kumulatifPersen,
            'status'             => $hasReal ? ($realRp >= $anggRp ? 'TERCAPAI' : 'BELUM TERCAPAI') : 'BELUM TERBIT'
        ];
    }

    $ytdPersen = ($kumulatifAngg > 0) ? round(($kumulatifReal / $kumulatifAngg) * 100, 2) : 0;
    $progresTahun = round(($kumulatifReal / $totalAnggaranTahun) * 100, 2);

    return [
        'success' => true,
        'is_fallback' => true,
        'tahun' => (int)$tahun,
        'available_years' => [2026, 2025, 2024, 2023],
        'latest_real_month' => $cutoff,
        'latest_real_month_name' => $bulanIndo[$cutoff],
        'summary' => [
            'ytd_realisasi_rp'     => $kumulatifReal,
            'ytd_anggaran_rp'      => $kumulatifAngg,
            'ytd_selisih_rp'       => $kumulatifReal - $kumulatifAngg,
            'ytd_capaian_persen'   => $ytdPersen,
            'total_anggaran_tahun' => $totalAnggaranTahun,
            'progres_tahunan_persen'=> $progresTahun,
            'is_surplus'           => ($kumulatifReal >= $kumulatifAngg)
        ],
        'rows' => $rows,
        'chart' => [
            'labels'              => array_values($bulanShort),
            'realisasi'           => array_map(function($r) { return $r['has_realisasi'] ? $r['realisasi_drd'] : null; }, $rows),
            'anggaran'            => array_map(function($r) { return $r['anggaran_rp']; }, $rows),
            'persentase_bulanan'  => array_map(function($r) { return $r['has_realisasi'] ? $r['capaian_persen'] : null; }, $rows),
            'persentase_kumulatif'=> array_map(function($r) { return $r['has_realisasi'] ? $r['kumulatif_persen'] : null; }, $rows)
        ],
        'execution_time_ms' => round((microtime(true) - $startTime) * 1000, 2)
    ];
}
}

if (!$db) {
    $tahun = isset($_GET['tahun']) ? (int)$_GET['tahun'] : 2025;
    echo json_encode(getFallbackDRDData($tahun, $bulanIndo, $bulanShort), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit;
}

try {
    // 1. Ambil daftar tahun yang tersedia (dari hublang_anggaran_drd dan default)
    $stmtYears = $db->query("SELECT DISTINCT tahun FROM hublang_anggaran_drd ORDER BY tahun DESC");
    $dbYears = $stmtYears->fetchAll(PDO::FETCH_COLUMN);

    $defaultYears = [2026, 2025, 2024, 2023];
    $availableYears = array_values(array_unique(array_merge($dbYears ?: [], $defaultYears)));
    rsort($availableYears, SORT_NUMERIC);

    // Tentukan tahun aktif
    $requestedYear = isset($_GET['tahun']) ? (int)$_GET['tahun'] : 0;
    if ($requestedYear <= 0 || !in_array($requestedYear, $availableYears)) {
        // Ambil tahun terkini yang memiliki data anggaran atau default 2025
        $currentYear = in_array(2025, $availableYears) ? 2025 : $availableYears[0];
    } else {
        $currentYear = $requestedYear;
    }

    // 2. Ambil Realisasi DRD dari SPD_REKENING menggunakan filter index range
    $pStart = sprintf("%04d01", $currentYear);
    $pEnd   = sprintf("%04d12", $currentYear);

    $sqlReal = "
        SELECT 
            CAST(SUBSTRING(PERIODE, 5, 2) AS UNSIGNED) AS BULAN,
            COUNT(STLGN_ID) AS JML_PELANGGAN,
            SUM(VOLUME_TAGIHAN) AS VOLUME_M3,
            SUM(AIR) AS AIR,
            SUM(ADMINISTRASI) AS ADMIN,
            SUM(PEMELIHARAAN) AS PEMEL,
            SUM(MATERAI) AS MATERAI,
            SUM(RK + MATERAI) AS REKENING_AIR,
            SUM(NON_AIR) AS NON_AIR,
            SUM(RK + MATERAI + NON_AIR) AS TOTAL_DRD
        FROM spd_rekening
        WHERE STATUS IN ('A', 'T')
          AND PERIODE >= :pStart 
          AND PERIODE <= :pEnd
        GROUP BY BULAN
        ORDER BY BULAN ASC
    ";

    $stmtReal = $db->prepare($sqlReal);
    $stmtReal->execute([':pStart' => $pStart, ':pEnd' => $pEnd]);
    $realisasiByMonth = [];
    while ($r = $stmtReal->fetch(PDO::FETCH_ASSOC)) {
        $mIdx = (int)$r['BULAN'];
        $realisasiByMonth[$mIdx] = $r;
    }

    // 3. Ambil Anggaran dari tabel hublang_anggaran_drd
    $sqlAngg = "
        SELECT bulan, anggaran_m3, anggaran_rp, keterangan
        FROM hublang_anggaran_drd
        WHERE tahun = :thn
        ORDER BY bulan ASC
    ";
    $stmtAngg = $db->prepare($sqlAngg);
    $stmtAngg->execute([':thn' => $currentYear]);
    $anggaranByMonth = [];
    while ($a = $stmtAngg->fetch(PDO::FETCH_ASSOC)) {
        $mIdx = (int)$a['bulan'];
        $anggaranByMonth[$mIdx] = $a;
    }

    // 4. Susun Rekapitulasi 12 Bulan (Januari s/d Desember)
    $rows = [];
    $kumulatifReal = 0;
    $kumulatifAngg = 0;
    $totalAnggaranTahun = 0;
    $maxRealBulan = 0;

    for ($m = 1; $m <= 12; $m++) {
        $hasReal = isset($realisasiByMonth[$m]);
        if ($hasReal && $m > $maxRealBulan) {
            $maxRealBulan = $m;
        }

        $real = $hasReal ? $realisasiByMonth[$m] : null;
        $angg = $anggaranByMonth[$m] ?? ['anggaran_rp' => 0, 'anggaran_m3' => 0, 'keterangan' => ''];

        // Realisasi menggunakan kolom AIR dari SPD_REKENING sesuai instruksi user
        $realRp = $hasReal ? (float)$real['AIR'] : 0;
        $anggRp = isset($angg['anggaran_rp']) ? (float)$angg['anggaran_rp'] : 0;
        $anggM3 = isset($angg['anggaran_m3']) ? (float)$angg['anggaran_m3'] : 0;
        $totalAnggaranTahun += $anggRp;

        $selisihRp = $hasReal ? ($realRp - $anggRp) : 0;
        $capaianBulan = ($hasReal && $anggRp > 0) ? round(($realRp / $anggRp) * 100, 2) : 0;

        if ($hasReal) {
            $kumulatifReal += $realRp;
            $kumulatifAngg += $anggRp;
        }
        $kumulatifPersen = ($kumulatifAngg > 0) ? round(($kumulatifReal / $kumulatifAngg) * 100, 2) : 0;

        $rows[] = [
            'bulan'              => $m,
            'nama_bulan'         => $bulanIndo[$m],
            'kode_bulan'         => $bulanShort[$m],
            'has_realisasi'      => $hasReal,
            'jml_pelanggan'      => $hasReal ? (int)$real['JML_PELANGGAN'] : 0,
            'volume_m3'          => $hasReal ? (float)$real['VOLUME_M3'] : 0,
            'rekening_air'       => $hasReal ? (float)$real['REKENING_AIR'] : 0,
            'non_air'            => $hasReal ? (float)$real['NON_AIR'] : 0,
            'realisasi_drd'      => $realRp,
            'anggaran_rp'        => $anggRp,
            'anggaran_m3'        => $anggM3,
            'keterangan'         => $angg['keterangan'] ?? '',
            'selisih_rp'         => $selisihRp,
            'capaian_persen'     => $capaianBulan,
            'kumulatif_realisasi'=> $kumulatifReal,
            'kumulatif_anggaran' => $kumulatifAngg,
            'kumulatif_persen'   => $kumulatifPersen,
            'status'             => $hasReal ? ($realRp >= $anggRp ? 'TERCAPAI' : 'BELUM TERCAPAI') : 'BELUM TERBIT'
        ];
    }

    $ytdPersen = ($kumulatifAngg > 0) ? round(($kumulatifReal / $kumulatifAngg) * 100, 2) : 0;
    $progresTahun = ($totalAnggaranTahun > 0) ? round(($kumulatifReal / $totalAnggaranTahun) * 100, 2) : 0;

    $response = [
        'success' => true,
        'is_fallback' => false,
        'tahun' => $currentYear,
        'available_years' => $availableYears,
        'latest_real_month' => $maxRealBulan,
        'latest_real_month_name' => $maxRealBulan > 0 ? $bulanIndo[$maxRealBulan] : 'Belum Ada',
        'summary' => [
            'ytd_realisasi_rp'      => $kumulatifReal,
            'ytd_anggaran_rp'       => $kumulatifAngg,
            'ytd_selisih_rp'        => $kumulatifReal - $kumulatifAngg,
            'ytd_capaian_persen'    => $ytdPersen,
            'total_anggaran_tahun'  => $totalAnggaranTahun,
            'progres_tahunan_persen' => $progresTahun,
            'is_surplus'            => ($kumulatifReal >= $kumulatifAngg)
        ],
        'rows' => $rows,
        'chart' => [
            'labels'              => array_values($bulanShort),
            'realisasi'           => array_map(function($r) { return $r['has_realisasi'] ? $r['realisasi_drd'] : null; }, $rows),
            'anggaran'            => array_map(function($r) { return $r['anggaran_rp']; }, $rows),
            'persentase_bulanan'  => array_map(function($r) { return $r['has_realisasi'] ? $r['capaian_persen'] : null; }, $rows),
            'persentase_kumulatif'=> array_map(function($r) { return $r['has_realisasi'] ? $r['kumulatif_persen'] : null; }, $rows)
        ],
        'execution_time_ms' => round((microtime(true) - $startTime) * 1000, 2)
    ];

    echo json_encode($response, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

} catch (Exception $e) {
    error_log('Database error in get_drd_anggaran.php: ' . $e->getMessage());
    $fallback = getFallbackDRDData($currentYear ?? 2025, $bulanIndo, $bulanShort);
    $fallback['error_message'] = 'Terjadi kesalahan saat mengambil data.';
    echo json_encode($fallback, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
}
