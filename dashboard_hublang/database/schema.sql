-- Skema tabel tambahan untuk fitur Target Anggaran DRD vs Realisasi
-- Jalankan pada database SIMPADU sebelum deploy produksi.

CREATE TABLE IF NOT EXISTS `hublang_anggaran_drd` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tahun` SMALLINT UNSIGNED NOT NULL,
    `bulan` TINYINT UNSIGNED NOT NULL,
    `anggaran_m3` DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    `anggaran_rp` DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    `keterangan` VARCHAR(255) NOT NULL DEFAULT '',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_hublang_anggaran_tahun_bulan` (`tahun`, `bulan`),
    KEY `idx_hublang_anggaran_tahun` (`tahun`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
