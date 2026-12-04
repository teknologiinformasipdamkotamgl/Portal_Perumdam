<?php
$pdo = new PDO("mysql:host=127.0.0.1;port=3306;dbname=presensi", "root", "");
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// 1. Buat tabel pengajuan_lembur
$sql1 = "
CREATE TABLE IF NOT EXISTS `pengajuan_lembur` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nomor_surat` VARCHAR(100) NOT NULL,
  `id_atasan` INT NOT NULL,
  `periode_bulan` VARCHAR(7) NOT NULL,
  `tanggal_pengajuan` DATE NOT NULL,
  `catatan` TEXT NULL,
  `total_sesi` INT NOT NULL DEFAULT 0,
  `total_menit` INT NOT NULL DEFAULT 0,
  `status` VARCHAR(30) NOT NULL DEFAULT 'diajukan',
  `tte_document_id` VARCHAR(100) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (`id_atasan`),
  INDEX (`periode_bulan`),
  INDEX (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";
$pdo->exec($sql1);
echo "Tabel pengajuan_lembur siap.\n";

// 2. Buat tabel pengajuan_lembur_item
$sql2 = "
CREATE TABLE IF NOT EXISTS `pengajuan_lembur_item` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `id_pengajuan` INT NOT NULL,
  `id_lembur` INT NOT NULL,
  `id_pegawai` INT NOT NULL,
  `durasi_menit` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (`id_pengajuan`),
  INDEX (`id_lembur`),
  INDEX (`id_pegawai`),
  CONSTRAINT `fk_pengajuan_item` FOREIGN KEY (`id_pengajuan`) REFERENCES `pengajuan_lembur` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
";
$pdo->exec($sql2);
echo "Tabel pengajuan_lembur_item siap.\n";

// 3. Tambahkan kolom id_pengajuan di tabel lembur jika belum ada
$cols = $pdo->query("SHOW COLUMNS FROM `lembur` LIKE 'id_pengajuan'")->fetchAll();
if (empty($cols)) {
    $pdo->exec("ALTER TABLE `lembur` ADD COLUMN `id_pengajuan` INT NULL AFTER `petugas_scan`, ADD INDEX (`id_pengajuan`);");
    echo "Kolom id_pengajuan berhasil ditambahkan ke tabel lembur.\n";
} else {
    echo "Kolom id_pengajuan sudah ada di tabel lembur.\n";
}

