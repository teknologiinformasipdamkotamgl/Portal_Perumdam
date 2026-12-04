<?php
/**
 * API Endpoint: CRUD Pengelolaan Target Anggaran DRD (hublang_anggaran_drd)
 * Mendukung simpan single bulan, simpan batch 12 bulan, dan fitur bagi rata tahunan.
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode([
        'success' => false,
        'message' => 'Metode request tidak diizinkan. Gunakan POST.'
    ]);
    exit;
}

require_once __DIR__ . '/config/database.php';

$db = Database::getConnection();

if (!$db) {
    echo json_encode([
        'success' => false,
        'message' => 'Gagal terhubung ke database SIMPADU.'
    ]);
    exit;
}

// Baca raw JSON input atau fallback ke $_POST
$rawInput = file_get_contents('php://input');
$data = json_decode($rawInput, true);
if (!$data || !is_array($data)) {
    $data = $_POST;
}

$action = isset($data['action']) ? trim($data['action']) : 'save_batch';
$tahun  = isset($data['tahun']) ? (int)$data['tahun'] : 0;

if ($tahun < 2000 || $tahun > 2100) {
    echo json_encode([
        'success' => false,
        'message' => 'Tahun tidak valid. Harap masukkan tahun antara 2000 - 2100.'
    ]);
    exit;
}

try {
    // Mode 1: Distribute Annual (Bagi Rata Anggaran 1 Tahun ke 12 Bulan)
    if ($action === 'distribute_annual') {
        $totalRp = isset($data['total_anggaran_rp']) ? (float)str_replace(['.', ',', ' '], '', $data['total_anggaran_rp']) : 0;
        $totalM3 = isset($data['total_anggaran_m3']) ? (float)str_replace(['.', ',', ' '], '', $data['total_anggaran_m3']) : 0;
        $keterangan = isset($data['keterangan']) ? trim($data['keterangan']) : "Alokasi Rata Tahun $tahun";

        if ($totalRp <= 0) {
            echo json_encode(['success' => false, 'message' => 'Total anggaran tahunan harus lebih dari 0.']);
            exit;
        }

        $rpPerBln = round($totalRp / 12, 2);
        $m3PerBln = $totalM3 > 0 ? round($totalM3 / 12, 2) : 0;

        $db->beginTransaction();
        $stmt = $db->prepare("
            INSERT INTO hublang_anggaran_drd (tahun, bulan, anggaran_m3, anggaran_rp, keterangan, updated_at)
            VALUES (:thn, :bln, :m3, :rp, :ket, NOW())
            ON DUPLICATE KEY UPDATE
                anggaran_m3 = VALUES(anggaran_m3),
                anggaran_rp = VALUES(anggaran_rp),
                keterangan  = VALUES(keterangan),
                updated_at  = NOW()
        ");

        for ($b = 1; $b <= 12; $b++) {
            $stmt->execute([
                ':thn' => $tahun,
                ':bln' => $b,
                ':m3'  => $m3PerBln,
                ':rp'  => $rpPerBln,
                ':ket' => $keterangan
            ]);
        }
        $db->commit();

        echo json_encode([
            'success' => true,
            'message' => "Anggaran tahun $tahun sebesar Rp " . number_format($totalRp, 0, ',', '.') . " berhasil dibagi rata ke 12 bulan.",
            'tahun'   => $tahun,
            'nominal_per_bulan' => $rpPerBln
        ]);
        exit;
    }

    // Mode 2: Save Single Month
    if ($action === 'save_single') {
        $bulan = isset($data['bulan']) ? (int)$data['bulan'] : 0;
        $anggaranRp = isset($data['anggaran_rp']) ? (float)str_replace(['.', ',', ' '], '', $data['anggaran_rp']) : 0;
        $anggaranM3 = isset($data['anggaran_m3']) ? (float)str_replace(['.', ',', ' '], '', $data['anggaran_m3']) : 0;
        $keterangan = isset($data['keterangan']) ? trim($data['keterangan']) : '';

        if ($bulan < 1 || $bulan > 12) {
            echo json_encode(['success' => false, 'message' => 'Bulan harus bernilai 1 sampai 12.']);
            exit;
        }

        $stmt = $db->prepare("
            INSERT INTO hublang_anggaran_drd (tahun, bulan, anggaran_m3, anggaran_rp, keterangan, updated_at)
            VALUES (:thn, :bln, :m3, :rp, :ket, NOW())
            ON DUPLICATE KEY UPDATE
                anggaran_m3 = VALUES(anggaran_m3),
                anggaran_rp = VALUES(anggaran_rp),
                keterangan  = VALUES(keterangan),
                updated_at  = NOW()
        ");
        $stmt->execute([
            ':thn' => $tahun,
            ':bln' => $bulan,
            ':m3'  => $anggaranM3,
            ':rp'  => $anggaranRp,
            ':ket' => $keterangan
        ]);

        echo json_encode([
            'success' => true,
            'message' => "Anggaran bulan $bulan tahun $tahun berhasil disimpan.",
            'tahun'   => $tahun,
            'bulan'   => $bulan
        ]);
        exit;
    }

    // Mode 3: Save Batch (12 Bulan Sekaligus)
    if ($action === 'save_batch') {
        $items = isset($data['items']) && is_array($data['items']) ? $data['items'] : [];

        if (empty($items)) {
            echo json_encode(['success' => false, 'message' => 'Daftar data anggaran bulan tidak boleh kosong.']);
            exit;
        }

        $db->beginTransaction();
        $stmt = $db->prepare("
            INSERT INTO hublang_anggaran_drd (tahun, bulan, anggaran_m3, anggaran_rp, keterangan, updated_at)
            VALUES (:thn, :bln, :m3, :rp, :ket, NOW())
            ON DUPLICATE KEY UPDATE
                anggaran_m3 = VALUES(anggaran_m3),
                anggaran_rp = VALUES(anggaran_rp),
                keterangan  = VALUES(keterangan),
                updated_at  = NOW()
        ");

        $count = 0;
        foreach ($items as $item) {
            $bulan = isset($item['bulan']) ? (int)$item['bulan'] : 0;
            if ($bulan < 1 || $bulan > 12) continue;

            $rp = isset($item['anggaran_rp']) ? (float)str_replace(['.', ',', ' '], '', $item['anggaran_rp']) : 0;
            $m3 = isset($item['anggaran_m3']) ? (float)str_replace(['.', ',', ' '], '', $item['anggaran_m3']) : 0;
            $ket = isset($item['keterangan']) ? trim($item['keterangan']) : '';

            $stmt->execute([
                ':thn' => $tahun,
                ':bln' => $bulan,
                ':m3'  => $m3,
                ':rp'  => $rp,
                ':ket' => $ket
            ]);
            $count++;
        }

        $db->commit();

        echo json_encode([
            'success' => true,
            'message' => "Berhasil memperbarui $count data anggaran untuk tahun $tahun.",
            'tahun'   => $tahun,
            'updated_months' => $count
        ]);
        exit;
    }

    // Mode 4: Reset / Delete Year
    if ($action === 'reset_year') {
        $stmt = $db->prepare("DELETE FROM hublang_anggaran_drd WHERE tahun = :thn");
        $stmt->execute([':thn' => $tahun]);

        echo json_encode([
            'success' => true,
            'message' => "Data anggaran untuk tahun $tahun berhasil direset.",
            'tahun'   => $tahun
        ]);
        exit;
    }

    echo json_encode([
        'success' => false,
        'message' => "Aksi '$action' tidak dikenali."
    ]);

} catch (Exception $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Database error in save_anggaran.php: ' . $e->getMessage());
    echo json_encode([
        'success' => false,
        'message' => 'Terjadi kesalahan sistem saat menyimpan data.'
    ]);
}
