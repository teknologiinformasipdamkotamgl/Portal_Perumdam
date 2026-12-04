<?php
$pdo = new PDO('mysql:host=127.0.0.1;port=3306;charset=utf8mb4', 'root', '');
$stmt = $pdo->query("SELECT id, nik, nama, bagian, jabatan FROM kepegawaian.pegawai WHERE (bagian LIKE '%Teknologi Informasi%' OR bagian LIKE '%IT%') AND is_deleted = 0");
$itMembers = $stmt->fetchAll(PDO::FETCH_ASSOC);
echo "IT Members (" . count($itMembers) . "):\n";
foreach ($itMembers as $m) {
    echo "- ID: {$m['id']}, NIK: {$m['nik']}, Nama: {$m['nama']}, Jabatan: {$m['jabatan']}, Bagian: {$m['bagian']}\n";
}

