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
        // 1. Ambil daftar periode bulan yang tersedia dari database
        $stmtPeriods = $pdo->query("
            SELECT DISTINCT LEFT(TANGGAL, 7) as PERIODE_BLN 
            FROM spd_realmohon 
            WHERE TANGGAL IS NOT NULL AND TANGGAL != ''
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

        // 3. Trend Data
        if ($isYearMode) {
            // Mode Tahun: group by Month (01 s.d. 12)
            $sqlTrend = "
                SELECT 
                    SUBSTRING(r.TANGGAL, 6, 2) as BULAN,
                    COUNT(*) as JUMLAH
                FROM spd_realmohon r
                WHERE r.TANGGAL LIKE :p
                GROUP BY SUBSTRING(r.TANGGAL, 6, 2)
                ORDER BY BULAN ASC
            ";
            $stmt = $pdo->prepare($sqlTrend);
            $stmt->execute([':p' => "$currentPeriode%"]);
            $trendRows = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);

            $trendLabels = [];
            $trendData = [];
            for ($m = 1; $m <= 12; $m++) {
                $key = str_pad($m, 2, '0', STR_PAD_LEFT);
                $trendLabels[] = substr($bulanIndo[$key] ?? $key, 0, 3);
                $trendData[] = isset($trendRows[$key]) ? (int)$trendRows[$key] : 0;
            }
        } else {
            // Mode Bulan: group by Day (Tanggal 01 s.d. 31)
            $sqlTrend = "
                SELECT 
                    r.TANGGAL,
                    COUNT(*) as JUMLAH
                FROM spd_realmohon r
                WHERE r.TANGGAL LIKE :p
                GROUP BY r.TANGGAL
                ORDER BY r.TANGGAL ASC
            ";
            $stmt = $pdo->prepare($sqlTrend);
            $stmt->execute([':p' => "$currentPeriode%"]);
            $trendRows = $stmt->fetchAll(PDO::FETCH_ASSOC);

            $trendLabels = [];
            $trendData = [];
            foreach ($trendRows as $tr) {
                // Tampilkan format tgl pendek: dd/mm
                $dt = $tr['TANGGAL'];
                $d = substr($dt, 8, 2);
                $m = substr($dt, 5, 2);
                $trendLabels[] = "$d/$m";
                $trendData[] = (int)$tr['JUMLAH'];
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

        // 5. Recent Transaction Logs (Daftar Rinci Transaksi)
        $sqlTx = "
            SELECT 
                r.ID,
                r.NOREAL,
                r.TANGGAL,
                r.NO_PDAM,
                r.STPLYN_ID,
                COALESCE(l.KETERANGAN, r.STPLYN_ID) as NAMA_LAYANAN,
                COALESCE(c.NAMA, '-') as NAMA_PELANGGAN,
                COALESCE(k.NAMA, '-') as NAMA_KELURAHAN,
                COALESCE(r.KETERANGAN, '-') as KETERANGAN
            FROM spd_realmohon r
            LEFT JOIN spd_stplyn l ON l.ID = r.STPLYN_ID
            LEFT JOIN spd_stlgn c ON c.ID = r.STLGN_ID
            LEFT JOIN spd_kelurahan k ON k.ID = LEFT(r.NO_PDAM, 2)
            WHERE r.TANGGAL LIKE :p
            ORDER BY r.TANGGAL DESC, r.ID DESC
            LIMIT 50
        ";
        $stmt = $pdo->prepare($sqlTx);
        $stmt->execute([':p' => "$currentPeriode%"]);
        $transactions = $stmt->fetchAll(PDO::FETCH_ASSOC);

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
            'trend' => [
                'labels' => $trendLabels,
                'data' => $trendData
            ],
            'kelurahan_breakdown' => $kelurahanBreakdown,
            'transactions' => $transactions,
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
        ['kode' => 'BN', 'nama' => 'BALIK NAMA', 'jumlah' => 10, 'persen' => 12.3, 'warna' => '#10b981'],
        ['kode' => 'TTL', 'nama' => 'TUTUP TOTAL', 'jumlah' => 5, 'persen' => 6.2, 'warna' => '#dc2626'],
        ['kode' => 'PG', 'nama' => 'PINDAH GOLONGAN', 'jumlah' => 5, 'persen' => 6.2, 'warna' => '#8b5cf6'],
        ['kode' => 'BKN', 'nama' => 'BUKA KEMBALI (NON BPPI)', 'jumlah' => 3, 'persen' => 3.7, 'warna' => '#06b6d4'],
        ['kode' => 'PK', 'nama' => 'PASANG KEMBALI', 'jumlah' => 3, 'persen' => 3.7, 'warna' => '#3b82f6'],
        ['kode' => 'PKN', 'nama' => 'PASANG KEMBALI (NON BPPI)', 'jumlah' => 1, 'persen' => 1.2, 'warna' => '#2563eb']
    ],
    'trend' => [
        'labels' => ['02/05', '05/05', '06/05', '08/05', '12/05', '14/05', '19/05', '20/05'],
        'data' => [12, 18, 14, 9, 11, 7, 5, 5]
    ],
    'kelurahan_breakdown' => [
        ['KEL_ID' => '24', 'NAMA_KELURAHAN' => 'GELANGAN', 'JUMLAH' => 11],
        ['KEL_ID' => '26', 'NAMA_KELURAHAN' => 'REJOWINANGUN UTARA', 'JUMLAH' => 9],
        ['KEL_ID' => '33', 'NAMA_KELURAHAN' => 'REJOWINANGUN SELATAN', 'JUMLAH' => 8]
    ],
    'transactions' => [
        [
            'ID' => 74867,
            'NOREAL' => 'RM25050081',
            'TANGGAL' => '2025-05-20',
            'NO_PDAM' => '33072454',
            'STPLYN_ID' => 'PG',
            'NAMA_LAYANAN' => 'PINDAH GOLONGAN',
            'NAMA_PELANGGAN' => 'NY. BUDIYANA',
            'NAMA_KELURAHAN' => 'REJOWINANGUN SELATAN',
            'KETERANGAN' => 'PG DARI GOLONGAN IIA3 MENJADI IIA2'
        ]
    ],
    'execution_time_ms' => 0.5
], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

