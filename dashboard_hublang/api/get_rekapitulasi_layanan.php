<?php
/**
 * API Endpoint: Rekapitulasi Realisasi Layanan Hublang
 * Tabel: SPD_REALMOHON, SPD_STPLYN, SPD_STLGN, SPD_KELURAHAN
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

$bulanIndo = [
    '01' => 'Januari', '02' => 'Februari', '03' => 'Maret',
    '04' => 'April',   '05' => 'Mei',      '06' => 'Juni',
    '07' => 'Juli',    '08' => 'Agustus',   '09' => 'September',
    '10' => 'Oktober', '11' => 'November', '12' => 'Desember'
];

function formatPeriodLabel($str, $bulanIndo) {
    if (strlen($str) === 7 && strpos($str, '-') !== false) {
        list($y, $m) = explode('-', $str);
        $bln = isset($bulanIndo[$m]) ? $bulanIndo[$m] : $m;
        return "$bln $y";
    }
    if (strlen($str) === 4) {
        return "Tahun $str (Semua Bulan)";
    }
    return $str;
}

// Mapping kode kerusakan SIMPADU ke keterangan lengkap
function formatKerusakanLabel($rawCode) {
    $clean = strtoupper(trim((string)$rawCode));
    if ($clean === '') {
        return 'Lain-lain';
    }
    $compact = preg_replace('/\s+/', ' ', $clean);
    $noSpace = str_replace(' ', '', $compact);

    $map = [
        'PDB'               => 'Pipa Dinas Bocor',
        'ATM'               => 'Air Tidak Mengalir',
        'TIDAK NORMAL'      => 'Meter Tidak Normal',
        'ATL'               => 'Air Tidak Lancar',
        'METER MACET'       => 'Meter Macet',
        'PPB'               => 'Pipa Persil Bocor',
        'KRAN'              => 'Ganti Stopkran',
        'GM'                => 'Ganti Meter',
        'STOP KRAN/KOPLING' => 'Ganti Stopkran / Kopling',
        'STOPKRAN/KOPLING'  => 'Ganti Stopkran / Kopling',
        'BURAM'             => 'Meter Buram',
    ];

    if (isset($map[$compact])) {
        return $map[$compact];
    }
    if (isset($map[$noSpace])) {
        return $map[$noSpace];
    }
    return $rawCode;
}

// Color palette mapping untuk badge dan chart
function getServiceColor($code) {
    $colors = [
        'TST' => '#f59e0b', // Amber / Warning (Tutup Sementara Tim)
        'TTS' => '#d97706',
        'TTT' => '#ef4444', // Red / Danger (Tutup Total Tim)
        'TTL' => '#dc2626',
        'BN'  => '#10b981', // Emerald / Success (Balik Nama)
        'BKN' => '#06b6d4', // Cyan (Buka Kembali)
        'BK'  => '#0891b2',
        'PKN' => '#3b82f6', // Blue (Pasang Kembali)
        'PK'  => '#2563eb',
        'PG'  => '#8b5cf6', // Violet / Purple (Pindah Golongan)
        'PL'  => '#ec4899', // Pink (Pindah Lokasi)
        'GM'  => '#14b8a6', // Teal (Ganti Ukuran Meter)
        'PB'  => '#6366f1', // Indigo (Pasang Baru)
    ];
    return $colors[$code] ?? '#64748b'; // Default Slate
}

if ($pdo) {
    try {
        // 1. Ambil daftar periode bulan yang tersedia dari database (gabungan realisasi & laporan kerusakan)
        $stmtPeriods = $pdo->query("
            SELECT PERIODE_BLN FROM (
                SELECT DISTINCT LEFT(TANGGAL, 7) AS PERIODE_BLN
                FROM spd_realmohon
                WHERE TANGGAL IS NOT NULL AND TANGGAL != ''
                UNION
                SELECT DISTINCT LEFT(TANGGAL, 7) AS PERIODE_BLN
                FROM spd_lgmohon
                WHERE TANGGAL IS NOT NULL AND TANGGAL != ''
                  AND JENIS_PELAYANAN = 'lk'
            ) t
            ORDER BY PERIODE_BLN DESC
            LIMIT 48
        ");
        $rawPeriods = $stmtPeriods->fetchAll(PDO::FETCH_COLUMN);

        $availablePeriods = [];
        $uniqueYears = [];

        foreach ($rawPeriods as $p) {
            $availablePeriods[] = [
                'value' => $p,
                'label' => formatPeriodLabel($p, $bulanIndo),
                'type' => 'month'
            ];
            $yr = substr($p, 0, 4);
            if (!in_array($yr, $uniqueYears)) {
                $uniqueYears[] = $yr;
            }
        }

        // Tambahkan opsi filter tahun penuh di awal/pilihan
        $yearOptions = [];
        foreach ($uniqueYears as $yr) {
            $yearOptions[] = [
                'value' => $yr,
                'label' => "Tahun $yr (Semua Bulan)",
                'type' => 'year'
            ];
        }

        // Tentukan periode aktif
        $requested = isset($_GET['periode']) ? trim($_GET['periode']) : '';
        if (empty($requested)) {
            $currentPeriode = !empty($rawPeriods) ? $rawPeriods[0] : '2025-05';
        } else {
            $currentPeriode = preg_replace('/[^0-9\-]/', '', $requested);
        }

        $activeLabel = formatPeriodLabel($currentPeriode, $bulanIndo);
        $isYearMode = (strlen($currentPeriode) === 4);

        // 2. Services Breakdown
        $sqlBreakdown = "
            SELECT 
                r.STPLYN_ID,
                COALESCE(l.KETERANGAN, r.STPLYN_ID) as NAMA_LAYANAN,
                COUNT(*) as JUMLAH
            FROM spd_realmohon r
            LEFT JOIN spd_stplyn l ON l.ID = r.STPLYN_ID
            WHERE r.TANGGAL LIKE :p
            GROUP BY r.STPLYN_ID, l.KETERANGAN
            ORDER BY JUMLAH DESC
        ";
        $stmt = $pdo->prepare($sqlBreakdown);
        $stmt->execute([':p' => "$currentPeriode%"]);
        $rawServices = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $totalRealisasi = 0;
        $cntBalikNama = 0;
        $cntTutupSementara = 0;
        $cntTutupTotal = 0;
        $cntBukaKembali = 0;
        $cntPindahGolongan = 0;
        $cntGantiMeter = 0;
        $cntLainnya = 0;

        foreach ($rawServices as $s) {
            $jml = (int)$s['JUMLAH'];
            $totalRealisasi += $jml;
            $code = strtoupper(trim($s['STPLYN_ID']));

            if ($code === 'BN') {
                $cntBalikNama += $jml;
            } elseif (in_array($code, ['TST', 'TTS'])) {
                $cntTutupSementara += $jml;
            } elseif (in_array($code, ['TTT', 'TTL'])) {
                $cntTutupTotal += $jml;
            } elseif (in_array($code, ['BKN', 'BK', 'PK', 'PKN'])) {
                $cntBukaKembali += $jml;
            } elseif ($code === 'PG') {
                $cntPindahGolongan += $jml;
            } elseif ($code === 'GM') {
                $cntGantiMeter += $jml;
            } else {
                $cntLainnya += $jml;
            }
        }

        $servicesBreakdown = [];
        foreach ($rawServices as $s) {
            $jml = (int)$s['JUMLAH'];
            $pct = $totalRealisasi > 0 ? round(($jml / $totalRealisasi) * 100, 1) : 0;
            $code = strtoupper(trim($s['STPLYN_ID']));
            $servicesBreakdown[] = [
                'kode' => $code,
                'nama' => $s['NAMA_LAYANAN'],
                'jumlah' => $jml,
                'persen' => $pct,
                'warna' => getServiceColor($code)
            ];
        }

        // 2b. Permohonan Laporan Kerusakan (SPD_LGMOHON - JENIS_PELAYANAN = 'lk')
        $sqlKerusakan = "
            SELECT
                COALESCE(NULLIF(TRIM(a.kerusakan), ''), 'LAIN-LAIN') AS kerusakan,
                SUM(CASE
                    WHEN EXISTS (SELECT 1 FROM spd_realperbaikan b WHERE b.lgmohon_id = a.id)
                      OR EXISTS (SELECT 1 FROM spd_megsegel c WHERE c.idreg = a.no_permohonan)
                    THEN 1 ELSE 0
                END) AS sudah_dikerjakan,
                SUM(CASE
                    WHEN NOT EXISTS (SELECT 1 FROM spd_realperbaikan b WHERE b.lgmohon_id = a.id)
                     AND NOT EXISTS (SELECT 1 FROM spd_megsegel c WHERE c.idreg = a.no_permohonan)
                    THEN 1 ELSE 0
                END) AS belum_dikerjakan,
                COUNT(*) AS total_pelayanan
            FROM spd_lgmohon a
            WHERE a.TANGGAL LIKE :p
              AND a.JENIS_PELAYANAN = 'lk'
            GROUP BY COALESCE(NULLIF(TRIM(a.kerusakan), ''), 'LAIN-LAIN')
            ORDER BY total_pelayanan DESC
        ";
        $stmt = $pdo->prepare($sqlKerusakan);
        $stmt->execute([':p' => "$currentPeriode%"]);
        $rawKerusakan = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $lkTotalPelayanan = 0;
        $lkSudahDikerjakan = 0;
        $lkBelumDikerjakan = 0;
        $laporanKerusakan = [];

        foreach ($rawKerusakan as $row) {
            $sudah = (int)$row['sudah_dikerjakan'];
            $belum = (int)$row['belum_dikerjakan'];
            $total = (int)$row['total_pelayanan'];
            $lkSudahDikerjakan += $sudah;
            $lkBelumDikerjakan += $belum;
            $lkTotalPelayanan += $total;
            $persenSelesai = $total > 0 ? round(($sudah / $total) * 100, 1) : 0;

            $laporanKerusakan[] = [
                'kode_kerusakan'   => $row['kerusakan'],
                'kerusakan'        => formatKerusakanLabel($row['kerusakan']),
                'sudah_dikerjakan' => $sudah,
                'belum_dikerjakan' => $belum,
                'total_pelayanan'  => $total,
                'persen_selesai'   => $persenSelesai
            ];
        }

        $lkPersenSelesai = $lkTotalPelayanan > 0 ? round(($lkSudahDikerjakan / $lkTotalPelayanan) * 100, 1) : 0;

        // 3. Trend Data Permohonan Laporan Kerusakan
        if ($isYearMode) {
            // Mode Tahun: group by Month (01 s.d. 12)
            $sqlTrend = "
                SELECT
                    SUBSTRING(a.TANGGAL, 6, 2) AS BULAN,
                    SUM(CASE
                        WHEN EXISTS (SELECT 1 FROM spd_realperbaikan b WHERE b.lgmohon_id = a.id)
                          OR EXISTS (SELECT 1 FROM spd_megsegel c WHERE c.idreg = a.no_permohonan)
                        THEN 1 ELSE 0
                    END) AS SUDAH_DIKERJAKAN,
                    SUM(CASE
                        WHEN NOT EXISTS (SELECT 1 FROM spd_realperbaikan b WHERE b.lgmohon_id = a.id)
                         AND NOT EXISTS (SELECT 1 FROM spd_megsegel c WHERE c.idreg = a.no_permohonan)
                        THEN 1 ELSE 0
                    END) AS BELUM_DIKERJAKAN,
                    COUNT(*) AS TOTAL_PELAYANAN
                FROM spd_lgmohon a
                WHERE a.TANGGAL LIKE :p
                  AND a.JENIS_PELAYANAN = 'lk'
                GROUP BY SUBSTRING(a.TANGGAL, 6, 2)
                ORDER BY BULAN ASC
            ";
            $stmt = $pdo->prepare($sqlTrend);
            $stmt->execute([':p' => "$currentPeriode%"]);
            $trendRowsRaw = $stmt->fetchAll(PDO::FETCH_ASSOC);
            $trendMap = [];
            foreach ($trendRowsRaw as $tr) {
                $trendMap[$tr['BULAN']] = $tr;
            }

            $trendLabels = [];
            $trendData = [];
            $trendSudah = [];
            $trendBelum = [];
            for ($m = 1; $m <= 12; $m++) {
                $key = str_pad($m, 2, '0', STR_PAD_LEFT);
                $trendLabels[] = substr($bulanIndo[$key] ?? $key, 0, 3);
                $trendData[] = isset($trendMap[$key]) ? (int)$trendMap[$key]['TOTAL_PELAYANAN'] : 0;
                $trendSudah[] = isset($trendMap[$key]) ? (int)$trendMap[$key]['SUDAH_DIKERJAKAN'] : 0;
                $trendBelum[] = isset($trendMap[$key]) ? (int)$trendMap[$key]['BELUM_DIKERJAKAN'] : 0;
            }
        } else {
            // Mode Bulan: group by Day (Tanggal 01 s.d. 31)
            $sqlTrend = "
                SELECT
                    a.TANGGAL,
                    SUM(CASE
                        WHEN EXISTS (SELECT 1 FROM spd_realperbaikan b WHERE b.lgmohon_id = a.id)
                          OR EXISTS (SELECT 1 FROM spd_megsegel c WHERE c.idreg = a.no_permohonan)
                        THEN 1 ELSE 0
                    END) AS SUDAH_DIKERJAKAN,
                    SUM(CASE
                        WHEN NOT EXISTS (SELECT 1 FROM spd_realperbaikan b WHERE b.lgmohon_id = a.id)
                         AND NOT EXISTS (SELECT 1 FROM spd_megsegel c WHERE c.idreg = a.no_permohonan)
                        THEN 1 ELSE 0
                    END) AS BELUM_DIKERJAKAN,
                    COUNT(*) AS TOTAL_PELAYANAN
                FROM spd_lgmohon a
                WHERE a.TANGGAL LIKE :p
                  AND a.JENIS_PELAYANAN = 'lk'
                GROUP BY a.TANGGAL
                ORDER BY a.TANGGAL ASC
            ";
            $stmt = $pdo->prepare($sqlTrend);
            $stmt->execute([':p' => "$currentPeriode%"]);
            $trendRows = $stmt->fetchAll(PDO::FETCH_ASSOC);

            $trendLabels = [];
            $trendData = [];
            $trendSudah = [];
            $trendBelum = [];
            foreach ($trendRows as $tr) {
                // Tampilkan format tgl pendek: dd/mm
                $dt = $tr['TANGGAL'];
                $d = substr($dt, 8, 2);
                $m = substr($dt, 5, 2);
                $trendLabels[] = "$d/$m";
                $trendData[] = (int)$tr['TOTAL_PELAYANAN'];
                $trendSudah[] = (int)$tr['SUDAH_DIKERJAKAN'];
                $trendBelum[] = (int)$tr['BELUM_DIKERJAKAN'];
            }
        }

        // 4. Kelurahan Breakdown (Top 10)
        $sqlKel = "
            SELECT 
                LEFT(r.NO_PDAM, 2) as KEL_ID,
                COALESCE(MAX(k.NAMA), 'WILAYAH LAIN') as NAMA_KELURAHAN,
                COUNT(*) as JUMLAH
            FROM spd_realmohon r
            LEFT JOIN spd_kelurahan k ON k.ID = LEFT(r.NO_PDAM, 2)
            WHERE r.TANGGAL LIKE :p AND r.NO_PDAM IS NOT NULL AND r.NO_PDAM != ''
            GROUP BY LEFT(r.NO_PDAM, 2)
            ORDER BY JUMLAH DESC
            LIMIT 10
        ";
        $stmt = $pdo->prepare($sqlKel);
        $stmt->execute([':p' => "$currentPeriode%"]);
        $kelurahanBreakdown = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // 5. Detail Daftar Permohonan Laporan Kerusakan (100 terbaru)
        $sqlLkDetail = "
            SELECT
                a.ID,
                a.NO_PERMOHONAN,
                a.TANGGAL,
                COALESCE(a.NO_PDAM, '-') AS NO_PDAM,
                COALESCE(NULLIF(TRIM(a.KERUSAKAN), ''), 'LAIN-LAIN') AS KERUSAKAN,
                COALESCE(NULLIF(TRIM(a.NAMA_PEMOHON), ''), c.NAMA, '-') AS NAMA_PELANGGAN,
                COALESCE(k.NAMA, '-') AS NAMA_KELURAHAN,
                COALESCE(a.KETERANGAN, '-') AS KETERANGAN,
                CASE
                    WHEN EXISTS (SELECT 1 FROM spd_realperbaikan b WHERE b.lgmohon_id = a.id)
                      OR EXISTS (SELECT 1 FROM spd_megsegel s WHERE s.idreg = a.no_permohonan)
                    THEN 1 ELSE 0
                END AS SUDAH_DIKERJAKAN
            FROM spd_lgmohon a
            LEFT JOIN spd_stlgn c ON c.ID = a.STLGN_ID
            LEFT JOIN spd_kelurahan k ON k.ID = LEFT(a.NO_PDAM, 2)
            WHERE a.TANGGAL LIKE :p
              AND a.JENIS_PELAYANAN = 'lk'
            ORDER BY a.TANGGAL DESC, a.ID DESC
            LIMIT 100
        ";
        $stmt = $pdo->prepare($sqlLkDetail);
        $stmt->execute([':p' => "$currentPeriode%"]);
        $laporanKerusakanDetail = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($laporanKerusakanDetail as &$detRow) {
            $detRow['KODE_KERUSAKAN'] = $detRow['KERUSAKAN'];
            $detRow['KERUSAKAN'] = formatKerusakanLabel($detRow['KERUSAKAN']);
        }
        unset($detRow);

        $executionTime = round((microtime(true) - $startTime) * 1000, 2);

        echo json_encode([
            'status' => 'success',
            'source' => 'live_mysql',
            'db_status' => $dbStatus,
            'periode' => $currentPeriode,
            'periode_label' => $activeLabel,
            'is_year_mode' => $isYearMode,
            'available_periods' => array_merge($yearOptions, $availablePeriods),
            'summary' => [
                'total_realisasi'     => $totalRealisasi,
                'balik_nama'          => $cntBalikNama,
                'tutup_sementara'     => $cntTutupSementara,
                'tutup_total'         => $cntTutupTotal,
                'total_penutupan'     => ($cntTutupSementara + $cntTutupTotal),
                'buka_kembali'        => $cntBukaKembali,
                'pindah_golongan'     => $cntPindahGolongan,
                'ganti_meter'         => $cntGantiMeter,
                'lainnya'             => $cntLainnya,
            ],
            'services_breakdown' => $servicesBreakdown,
            'laporan_kerusakan_summary' => [
                'total_pelayanan'  => $lkTotalPelayanan,
                'sudah_dikerjakan' => $lkSudahDikerjakan,
                'belum_dikerjakan' => $lkBelumDikerjakan,
                'persen_selesai'   => $lkPersenSelesai,
                'jumlah_jenis'     => count($laporanKerusakan),
            ],
            'laporan_kerusakan' => $laporanKerusakan,
            'trend' => [
                'labels'           => $trendLabels,
                'data'             => $trendData,
                'total'            => $trendData,
                'sudah_dikerjakan' => $trendSudah,
                'belum_dikerjakan' => $trendBelum,
            ],
            'kelurahan_breakdown' => $kelurahanBreakdown,
            'laporan_kerusakan_detail' => $laporanKerusakanDetail,
            'transactions' => $laporanKerusakanDetail,
            'execution_time_ms' => $executionTime
        ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;

    } catch (Exception $e) {
        error_log("Database error in get_rekapitulasi_layanan.php: " . $e->getMessage());
    }
}

// ========================================================
// FALLBACK DATA (Jika DB offline / tidak terkoneksi)
// ========================================================
$requested = isset($_GET['periode']) ? trim($_GET['periode']) : '2025-05';
$activeLabel = formatPeriodLabel($requested, $bulanIndo);

echo json_encode([
    'status' => 'success',
    'source' => 'mock_fallback',
    'db_status' => ['connected' => false, 'message' => 'Menggunakan data fallback simulasi'],
    'periode' => $requested,
    'periode_label' => $activeLabel,
    'is_year_mode' => false,
    'available_periods' => [
        ['value' => '2025-05', 'label' => 'Mei 2025', 'type' => 'month'],
        ['value' => '2025-04', 'label' => 'April 2025', 'type' => 'month'],
        ['value' => '2025-03', 'label' => 'Maret 2025', 'type' => 'month'],
        ['value' => '2025', 'label' => 'Tahun 2025 (Semua Bulan)', 'type' => 'year'],
        ['value' => '2024', 'label' => 'Tahun 2024 (Semua Bulan)', 'type' => 'year']
    ],
    'summary' => [
        'total_realisasi' => 81,
        'balik_nama' => 10,
        'tutup_sementara' => 33,
        'tutup_total' => 26,
        'total_penutupan' => 59,
        'buka_kembali' => 7,
        'pindah_golongan' => 5,
        'ganti_meter' => 0,
        'lainnya' => 0
    ],
    'services_breakdown' => [
        ['kode' => 'TST', 'nama' => 'TTS TEAM', 'jumlah' => 33, 'persen' => 40.7, 'warna' => '#f59e0b'],
        ['kode' => 'TTT', 'nama' => 'TTL TEAM', 'jumlah' => 21, 'persen' => 25.9, 'warna' => '#ef4444'],
        ['kode' => 'BN', 'nama' => 'BALIK NAMA', 'jumlah' => 10, 'persen' => 12.3, 'warna' => '#10b981']
    ],
    'laporan_kerusakan_summary' => [
        'total_pelayanan' => 699,
        'sudah_dikerjakan' => 692,
        'belum_dikerjakan' => 7,
        'persen_selesai' => 99.0,
        'jumlah_jenis' => 8
    ],
    'laporan_kerusakan' => [
        ['kode_kerusakan' => 'GM', 'kerusakan' => 'Ganti Meter', 'sudah_dikerjakan' => 253, 'belum_dikerjakan' => 6, 'total_pelayanan' => 259, 'persen_selesai' => 97.7],
        ['kode_kerusakan' => 'PDB', 'kerusakan' => 'Pipa Dinas Bocor', 'sudah_dikerjakan' => 148, 'belum_dikerjakan' => 0, 'total_pelayanan' => 148, 'persen_selesai' => 100.0],
        ['kode_kerusakan' => 'PPB', 'kerusakan' => 'Pipa Persil Bocor', 'sudah_dikerjakan' => 57, 'belum_dikerjakan' => 0, 'total_pelayanan' => 57, 'persen_selesai' => 100.0],
        ['kode_kerusakan' => 'ATL', 'kerusakan' => 'Air Tidak Lancar', 'sudah_dikerjakan' => 53, 'belum_dikerjakan' => 0, 'total_pelayanan' => 53, 'persen_selesai' => 100.0],
        ['kode_kerusakan' => 'TIDAK NORMAL', 'kerusakan' => 'Meter Tidak Normal', 'sudah_dikerjakan' => 50, 'belum_dikerjakan' => 1, 'total_pelayanan' => 51, 'persen_selesai' => 98.0],
        ['kode_kerusakan' => 'ATM', 'kerusakan' => 'Air Tidak Mengalir', 'sudah_dikerjakan' => 48, 'belum_dikerjakan' => 0, 'total_pelayanan' => 48, 'persen_selesai' => 100.0],
        ['kode_kerusakan' => 'METER MACET', 'kerusakan' => 'Meter Macet', 'sudah_dikerjakan' => 39, 'belum_dikerjakan' => 0, 'total_pelayanan' => 39, 'persen_selesai' => 100.0],
        ['kode_kerusakan' => 'KRAN', 'kerusakan' => 'Ganti Stopkran', 'sudah_dikerjakan' => 26, 'belum_dikerjakan' => 0, 'total_pelayanan' => 26, 'persen_selesai' => 100.0]
    ],
    'trend' => [
        'labels' => ['02/05', '05/05', '06/05', '08/05', '12/05', '14/05', '19/05', '20/05'],
        'data' => [24, 32, 28, 19, 25, 17, 15, 14],
        'total' => [24, 32, 28, 19, 25, 17, 15, 14],
        'sudah_dikerjakan' => [24, 31, 28, 19, 24, 17, 14, 13],
        'belum_dikerjakan' => [0, 1, 0, 0, 1, 0, 1, 1]
    ],
    'kelurahan_breakdown' => [
        ['KEL_ID' => '24', 'NAMA_KELURAHAN' => 'GELANGAN', 'JUMLAH' => 11],
        ['KEL_ID' => '26', 'NAMA_KELURAHAN' => 'REJOWINANGUN UTARA', 'JUMLAH' => 9],
        ['KEL_ID' => '33', 'NAMA_KELURAHAN' => 'REJOWINANGUN SELATAN', 'JUMLAH' => 8]
    ],
    'laporan_kerusakan_detail' => [
        [
            'ID' => 74867,
            'NO_PERMOHONAN' => 'LK25050081',
            'TANGGAL' => '2025-05-20',
            'NO_PDAM' => '33072454',
            'KODE_KERUSAKAN' => 'GM',
            'KERUSAKAN' => 'Ganti Meter',
            'NAMA_PELANGGAN' => 'NY. BUDIYANA',
            'NAMA_KELURAHAN' => 'REJOWINANGUN SELATAN',
            'KETERANGAN' => 'Ganti meter air pelanggan',
            'SUDAH_DIKERJAKAN' => 1
        ]
    ],
    'transactions' => [
        [
            'ID' => 74867,
            'NO_PERMOHONAN' => 'LK25050081',
            'TANGGAL' => '2025-05-20',
            'NO_PDAM' => '33072454',
            'KODE_KERUSAKAN' => 'GM',
            'KERUSAKAN' => 'Ganti Meter',
            'NAMA_PELANGGAN' => 'NY. BUDIYANA',
            'NAMA_KELURAHAN' => 'REJOWINANGUN SELATAN',
            'KETERANGAN' => 'Ganti meter air pelanggan',
            'SUDAH_DIKERJAKAN' => 1
        ]
    ],
    'execution_time_ms' => 0.5
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

