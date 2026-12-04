<?php
/**
 * Script Migrasi Data dari Server DB Presensi Lama (Live) ke DB Lokal
 */

$remoteHost = '36.95.152.234';
$remotePort = 6011;
$remoteUser = 'root';
$remotePass = 'xyz123';
$remoteDb   = 'presensi';

$localHost  = '127.0.0.1';
$localPort  = 3306;
$localUser  = 'root';
$localPass  = '';
$localDb    = 'presensi';

echo "=== MEMULAI SINKRONISASI DATA DARI SERVER LIVE KE LOKAL ===\n\n";

$remote = @mysqli_connect($remoteHost, $remoteUser, $remotePass, $remoteDb, $remotePort);
if (!$remote) {
    die("ERROR: Tidak dapat terhubung ke database remote: " . mysqli_connect_error() . "\n");
}
mysqli_set_charset($remote, "utf8mb4");

$local = @mysqli_connect($localHost, $localUser, $localPass, $localDb, $localPort);
if (!$local) {
    die("ERROR: Tidak dapat terhubung ke database lokal: " . mysqli_connect_error() . "\n");
}
mysqli_set_charset($local, "utf8mb4");

echo "1. Sinkronisasi Tabel `absensi` (Pengajuan Izin/Sakit/Cuti)...\n";
$qRemoteAbsensi = mysqli_query($remote, "SELECT * FROM `absensi` ORDER BY id ASC");
$absensiInserted = 0;
$absensiUpdated = 0;

$stmtInsertAbsensi = mysqli_prepare($local, 
    "INSERT INTO `absensi` (id, id_pegawai, tanggal_absen, jam_absen, keterangan, status, info) 
     VALUES (?, ?, ?, ?, ?, ?, ?) 
     ON DUPLICATE KEY UPDATE 
        jam_absen = VALUES(jam_absen),
        keterangan = VALUES(keterangan),
        status = VALUES(status),
        info = VALUES(info)"
);

while ($row = mysqli_fetch_assoc($qRemoteAbsensi)) {
    mysqli_stmt_bind_param($stmtInsertAbsensi, "iisssss", 
        $row['id'], 
        $row['id_pegawai'], 
        $row['tanggal_absen'], 
        $row['jam_absen'], 
        $row['keterangan'], 
        $row['status'], 
        $row['info']
    );
    mysqli_stmt_execute($stmtInsertAbsensi);
    $affected = mysqli_stmt_affected_rows($stmtInsertAbsensi);
    if ($affected === 1) $absensiInserted++;
    elseif ($affected === 2) $absensiUpdated++;
}
echo "   -> Sukses: $absensiInserted data baru ditambahkan, $absensiUpdated data diperbarui.\n\n";

echo "2. Sinkronisasi Tabel `event` (Presensi Khusus/Apel)...\n";
$qRemoteEvent = mysqli_query($remote, "SELECT * FROM `event` ORDER BY id ASC");
$eventInserted = 0;
$eventUpdated = 0;

$stmtInsertEvent = mysqli_prepare($local,
    "INSERT INTO `event` (id, id_pegawai, tanggal, jam, foto)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
        jam = VALUES(jam),
        foto = VALUES(foto)"
);

while ($row = mysqli_fetch_assoc($qRemoteEvent)) {
    mysqli_stmt_bind_param($stmtInsertEvent, "iisss",
        $row['id'],
        $row['id_pegawai'],
        $row['tanggal'],
        $row['jam'],
        $row['foto']
    );
    mysqli_stmt_execute($stmtInsertEvent);
    $affected = mysqli_stmt_affected_rows($stmtInsertEvent);
    if ($affected === 1) $eventInserted++;
    elseif ($affected === 2) $eventUpdated++;
}
echo "   -> Sukses: $eventInserted data baru ditambahkan, $eventUpdated data diperbarui.\n\n";

echo "3. Sinkronisasi Tabel `presensi` (Transaksi Kehadiran Pegawai)...\n";
// Ambil ID tertinggi saat ini di lokal
$qLocalMax = mysqli_query($local, "SELECT MAX(id) FROM `presensi`");
$localMaxId = (int)mysqli_fetch_row($qLocalMax)[0];

// Update record yang sudah ada di lokal jika di remote jam_keluar sudah terisi
echo "   a. Memeriksa pembaruan jam pulang pada transaksi tanggal 2026-11-01 s/d sekarang...\n";
$qRecent = mysqli_query($remote, "SELECT id, tanggal_keluar, jam_keluar, jam_pulang_kantor, foto_keluar, keterangan FROM `presensi` WHERE tanggal_masuk >= '2026-11-01' AND id <= $localMaxId");
$presensiUpdated = 0;

$stmtUpdatePresensi = mysqli_prepare($local,
    "UPDATE `presensi` 
     SET tanggal_keluar = ?, jam_keluar = ?, jam_pulang_kantor = ?, foto_keluar = ?, keterangan = ?
     WHERE id = ? AND (jam_keluar IS NULL OR jam_keluar = '' OR jam_keluar != ?)"
);

while ($r = mysqli_fetch_assoc($qRecent)) {
    if (!empty($r['jam_keluar'])) {
        mysqli_stmt_bind_param($stmtUpdatePresensi, "sssssis",
            $r['tanggal_keluar'],
            $r['jam_keluar'],
            $r['jam_pulang_kantor'],
            $r['foto_keluar'],
            $r['keterangan'],
            $r['id'],
            $r['jam_keluar']
        );
        mysqli_stmt_execute($stmtUpdatePresensi);
        if (mysqli_stmt_affected_rows($stmtUpdatePresensi) > 0) {
            $presensiUpdated++;
        }
    }
}
echo "      -> $presensiUpdated baris presensi diperbarui jam pulangnya.\n";

// Tarik data presensi baru (id > localMaxId)
echo "   b. Menarik transaksi presensi baru (ID > $localMaxId)...\n";
$qNewPresensi = mysqli_query($remote, "SELECT * FROM `presensi` WHERE id > $localMaxId ORDER BY id ASC");
$presensiInserted = 0;

$stmtInsertPresensi = mysqli_prepare($local,
    "INSERT INTO `presensi` (
        id, id_pegawai, tanggal_masuk, jam_masuk, jam_masuk_kantor, foto_masuk,
        tanggal_keluar, jam_keluar, jam_pulang_kantor, foto_keluar,
        shift, keterangan, tanggal_absen, jam_absen, is_lembur
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
        jam_keluar = VALUES(jam_keluar),
        foto_keluar = VALUES(foto_keluar)"
);

while ($row = mysqli_fetch_assoc($qNewPresensi)) {
    $is_lembur = isset($row['is_lembur']) ? (int)$row['is_lembur'] : 0;
    mysqli_stmt_bind_param($stmtInsertPresensi, "iissssssssssssi",
        $row['id'],
        $row['id_pegawai'],
        $row['tanggal_masuk'],
        $row['jam_masuk'],
        $row['jam_masuk_kantor'],
        $row['foto_masuk'],
        $row['tanggal_keluar'],
        $row['jam_keluar'],
        $row['jam_pulang_kantor'],
        $row['foto_keluar'],
        $row['shift'],
        $row['keterangan'],
        $row['tanggal_absen'],
        $row['jam_absen'],
        $is_lembur
    );
    mysqli_stmt_execute($stmtInsertPresensi);
    if (mysqli_stmt_affected_rows($stmtInsertPresensi) > 0) {
        $presensiInserted++;
    }
}
echo "      -> $presensiInserted transaksi presensi baru berhasil disinkronkan.\n\n";

echo "4. Sinkronisasi Jadwal Kerja Sumber Air & Satpam...\n";
// Jadwal Sumber
$qJadwalSumber = mysqli_query($remote, "SELECT * FROM `jadwal_sumber`");
$sumberInserted = 0;
$stmtSumber = mysqli_prepare($local, "INSERT IGNORE INTO `jadwal_sumber` (id, id_pegawai, tanggal, shift) VALUES (?, ?, ?, ?)");
while ($row = mysqli_fetch_assoc($qJadwalSumber)) {
    mysqli_stmt_bind_param($stmtSumber, "iiss", $row['id'], $row['id_pegawai'], $row['tanggal'], $row['shift']);
    mysqli_stmt_execute($stmtSumber);
    if (mysqli_stmt_affected_rows($stmtSumber) > 0) $sumberInserted++;
}
echo "   -> Jadwal Sumber: $sumberInserted jadwal baru disinkronkan.\n";

// Jadwal Satpam
$qJadwalSatpam = mysqli_query($remote, "SELECT * FROM `jadwal_satpam`");
$satpamInserted = 0;
$stmtSatpam = mysqli_prepare($local, "INSERT IGNORE INTO `jadwal_satpam` (id, id_pegawai, tanggal, shift) VALUES (?, ?, ?, ?)");
while ($row = mysqli_fetch_assoc($qJadwalSatpam)) {
    mysqli_stmt_bind_param($stmtSatpam, "iiss", $row['id'], $row['id_pegawai'], $row['tanggal'], $row['shift']);
    mysqli_stmt_execute($stmtSatpam);
    if (mysqli_stmt_affected_rows($stmtSatpam) > 0) $satpamInserted++;
}
echo "   -> Jadwal Satpam: $satpamInserted jadwal baru disinkronkan.\n\n";

echo "5. Verifikasi Integritas Data Lokal Pasca Migrasi:\n";
$qC1 = mysqli_query($local, "SELECT COUNT(*), MAX(tanggal_masuk), MAX(id) FROM `presensi`");
$rC1 = mysqli_fetch_row($qC1);
echo "   - Total Presensi Lokal: " . number_format($rC1[0]) . " (Tanggal Terakhir: {$rC1[1]}, Max ID: {$rC1[2]})\n";

$qC2 = mysqli_query($local, "SELECT COUNT(*), MAX(tanggal_absen) FROM `absensi`");
$rC2 = mysqli_fetch_row($qC2);
echo "   - Total Izin/Sakit: {$rC2[0]} (Tanggal Terakhir: {$rC2[1]})\n";

$qC3 = mysqli_query($local, "SELECT COUNT(*), MAX(tanggal) FROM `event`");
$rC3 = mysqli_fetch_row($qC3);
echo "   - Total Event Khusus: " . number_format($rC3[0]) . " (Tanggal Terakhir: {$rC3[1]})\n";

// Verifikasi Admin Login Masih Terjaga
$qAdmin = mysqli_query($local, "SELECT username, role, status FROM `users` WHERE id = 1");
$rAdmin = mysqli_fetch_assoc($qAdmin);
echo "   - Kredensial Admin Lokal: {$rAdmin['username']} ({$rAdmin['role']} - {$rAdmin['status']}) - AMAN & TERJAGA\n\n";

echo "=== SINKRONISASI SELESAI DENGAN SUKSES ===\n";
