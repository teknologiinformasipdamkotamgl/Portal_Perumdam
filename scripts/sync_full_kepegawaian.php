<?php
/**
 * Script Sinkronisasi Penuh Data Kepegawaian & Aset Foto dari Server Live ke Lokal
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

echo "=== MEMULAI SINKRONISASI DATA KEPEGAWAIAN DARI SERVER LIVE ===\n";

$remote = @mysqli_connect($remoteHost, $remoteUser, $remotePass, $remoteDb, $remotePort);
if (!$remote) {
    die("ERROR: Gagal terhubung ke remote server: " . mysqli_connect_error() . "\n");
}
mysqli_set_charset($remote, "utf8mb4");

$localK = @mysqli_connect($localHost, $localUser, $localPass, 'kepegawaian', $localPort);
if (!$localK) {
    die("ERROR: Gagal terhubung ke local kepegawaian: " . mysqli_connect_error() . "\n");
}
mysqli_set_charset($localK, "utf8mb4");

$localP = @mysqli_connect($localHost, $localUser, $localPass, 'presensi', $localPort);
if (!$localP) {
    die("ERROR: Gagal terhubung ke local presensi: " . mysqli_connect_error() . "\n");
}
mysqli_set_charset($localP, "utf8mb4");

echo "1. Backup data `kepegawaian.pegawai` lokal ke /tmp...\n";
$backupFile = "/tmp/kepegawaian_pegawai_backup_" . date("Ymd_His") . ".sql";
exec("mysqldump -h 127.0.0.1 -u root kepegawaian pegawai > " . escapeshellarg($backupFile));
echo "   Backup tersimpan di: $backupFile\n\n";

echo "2. Memperbarui `kepegawaian.pegawai` dari remote server dengan mapping kolom presisi...\n";
$qRemote = mysqli_query($remote, "SELECT * FROM pegawai ORDER BY id ASC");
$total = 0;
$updated = 0;

$stmt = mysqli_prepare($localK, "
    INSERT INTO pegawai (
        id, nik, nama, alamat, jabatan, id_bagian, id_jabatan,
        lokasi_presensi, foto, ttl, lahir, mulai_kerja,
        agama, pendidikan, golongan, pensiun, gol_dar,
        bagian, lokasi_event, ruang, is_deleted,
        tipe_jadwal, id_lokasi, id_tipe_jadwal
    ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?
    ) ON DUPLICATE KEY UPDATE
        nik = VALUES(nik),
        nama = VALUES(nama),
        alamat = VALUES(alamat),
        jabatan = VALUES(jabatan),
        id_bagian = VALUES(id_bagian),
        id_jabatan = VALUES(id_jabatan),
        lokasi_presensi = VALUES(lokasi_presensi),
        foto = VALUES(foto),
        ttl = VALUES(ttl),
        lahir = VALUES(lahir),
        mulai_kerja = VALUES(mulai_kerja),
        agama = VALUES(agama),
        pendidikan = VALUES(pendidikan),
        golongan = VALUES(golongan),
        pensiun = VALUES(pensiun),
        gol_dar = VALUES(gol_dar),
        bagian = VALUES(bagian),
        lokasi_event = VALUES(lokasi_event),
        ruang = VALUES(ruang),
        is_deleted = VALUES(is_deleted),
        tipe_jadwal = VALUES(tipe_jadwal),
        id_lokasi = VALUES(id_lokasi),
        id_tipe_jadwal = VALUES(id_tipe_jadwal)
");

if (!$stmt) {
    die("ERROR Prepare statement: " . mysqli_error($localK) . "\n");
}

$photosToDownload = [];

while ($row = mysqli_fetch_assoc($qRemote)) {
    $total++;
    
    // Convert 0000-00-00 dates to null if necessary
    $lahir = ($row['lahir'] === '0000-00-00' || empty($row['lahir'])) ? null : $row['lahir'];
    $mulai_kerja = ($row['mulai_kerja'] === '0000-00-00' || empty($row['mulai_kerja'])) ? null : $row['mulai_kerja'];
    $pensiun = ($row['pensiun'] === '0000-00-00' || empty($row['pensiun'])) ? null : $row['pensiun'];

    $id_bagian = is_numeric($row['id_bagian']) ? (int)$row['id_bagian'] : null;
    $id_jabatan = is_numeric($row['id_jabatan']) ? (int)$row['id_jabatan'] : null;
    $id_lokasi = is_numeric($row['id_lokasi']) ? (int)$row['id_lokasi'] : null;
    $id_tipe_jadwal = is_numeric($row['id_tipe_jadwal']) ? (int)$row['id_tipe_jadwal'] : null;
    $is_deleted = (int)($row['is_deleted'] ?? 0);

    if (!empty($row['foto']) && $row['foto'] !== '0') {
        $photosToDownload[] = $row['foto'];
    }

    mysqli_stmt_bind_param($stmt, "issssiissssssssssssisiii",
        $row['id'],
        $row['nik'],
        $row['nama'],
        $row['alamat'],
        $row['jabatan'],
        $id_bagian,
        $id_jabatan,
        $row['lokasi_presensi'],
        $row['foto'],
        $row['ttl'],
        $lahir,
        $mulai_kerja,
        $row['agama'],
        $row['pendidikan'],
        $row['golongan'],
        $pensiun,
        $row['gol_dar'],
        $row['bagian'],
        $row['lokasi_event'],
        $row['ruang'],
        $is_deleted,
        $row['tipe_jadwal'],
        $id_lokasi,
        $id_tipe_jadwal
    );

    if (mysqli_stmt_execute($stmt)) {
        $updated++;
    } else {
        echo "   Error baris id {$row['id']} ({$row['nama']}): " . mysqli_stmt_error($stmt) . "\n";
    }
}

echo "   Selesai sinkronisasi pegawai: $updated dari $total data pegawai diperbarui dengan benar!\n\n";

echo "3. Sinkronisasi master `lokasi_presensi` dan `tipe_jadwal`...\n";
$qLokasi = mysqli_query($remote, "SELECT * FROM lokasi_presensi");
while ($lok = mysqli_fetch_assoc($qLokasi)) {
    $stmtLok = mysqli_prepare($localP, "
        INSERT INTO lokasi_presensi (id, nama_lokasi, alamat_lokasi, tipe_lokasi, latitude, longitude, radius, zona_waktu, is_deleted)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            nama_lokasi = VALUES(nama_lokasi),
            alamat_lokasi = VALUES(alamat_lokasi),
            tipe_lokasi = VALUES(tipe_lokasi),
            latitude = VALUES(latitude),
            longitude = VALUES(longitude),
            radius = VALUES(radius),
            zona_waktu = VALUES(zona_waktu),
            is_deleted = VALUES(is_deleted)
    ");
    $is_del = (int)($lok['is_deleted'] ?? 0);
    $rad = (int)($lok['radius'] ?? 100);
    mysqli_stmt_bind_param($stmtLok, "isssssisi",
        $lok['id'], $lok['nama_lokasi'], $lok['alamat_lokasi'], $lok['tipe_lokasi'],
        $lok['latitude'], $lok['longitude'], $rad, $lok['zona_waktu'], $is_del
    );
    mysqli_stmt_execute($stmtLok);
}
echo "   Master lokasi presensi sinkron!\n\n";

echo "4. Mengunduh foto profil pegawai dari server live...\n";
$targetDirs = [
    __DIR__ . "/../kepegawaian-nextjs/public/foto_pegawai",
    __DIR__ . "/../presensi-nextjs/public/foto_pegawai",
    __DIR__ . "/../absensi/assets/img/foto_pegawai",
];

foreach ($targetDirs as $d) {
    if (!is_dir($d)) mkdir($d, 0755, true);
}

$uniquePhotos = array_unique($photosToDownload);
echo "   Total " . count($uniquePhotos) . " foto yang perlu diunduh...\n";

$downloaded = 0;
$skipped = 0;
$failed = 0;

$mh = curl_multi_init();
$running = 0;
$batchSize = 20;
$batches = array_chunk($uniquePhotos, $batchSize);

foreach ($batches as $batchIndex => $batch) {
    $handles = [];
    $filePointers = [];

    foreach ($batch as $photoName) {
        $encodedName = rawurlencode($photoName);
        $url = "http://36.95.152.234/absensi/assets/img/foto_pegawai/" . $encodedName;
        
        $destFile = $targetDirs[0] . "/" . $photoName;
        if (file_exists($destFile) && filesize($destFile) > 0) {
            $skipped++;
            continue;
        }

        $fp = fopen($destFile, 'w+');
        if (!$fp) {
            $failed++;
            continue;
        }

        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_FILE, $fp);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 15);
        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 5);
        
        curl_multi_add_handle($mh, $ch);
        $handles[(int)$ch] = ['ch' => $ch, 'fp' => $fp, 'name' => $photoName, 'dest' => $destFile];
    }

    if (count($handles) > 0) {
        do {
            $status = curl_multi_exec($mh, $running);
            if ($running) {
                curl_multi_select($mh, 0.5);
            }
        } while ($running > 0 && $status == CURLM_OK);

        foreach ($handles as $item) {
            curl_multi_remove_handle($mh, $item['ch']);
            curl_close($item['ch']);
            fclose($item['fp']);

            if (file_exists($item['dest']) && filesize($item['dest']) > 0) {
                $downloaded++;
                // Copy to other dirs
                foreach (array_slice($targetDirs, 1) as $otherDir) {
                    copy($item['dest'], $otherDir . "/" . $item['name']);
                }
            } else {
                @unlink($item['dest']);
                $failed++;
            }
        }
    }
}

curl_multi_close($mh);

echo "   Selesai unduh foto: $downloaded berhasil diunduh, $skipped sudah ada sebelumnya, $failed gagal/tidak ada di remote.\n\n";

echo "=== SINKRONISASI LENGKAP SELESAI ===\n";

