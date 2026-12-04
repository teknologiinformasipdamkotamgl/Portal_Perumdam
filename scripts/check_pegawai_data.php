<?php
$remoteHost = '36.95.152.234';
$remotePort = 6011;
$remoteUser = 'root';
$remotePass = 'xyz123';
$remoteDb   = 'presensi';

$localHost  = '127.0.0.1';
$localPort  = 3306;
$localUser  = 'root';
$localPass  = '';

$remote = @mysqli_connect($remoteHost, $remoteUser, $remotePass, $remoteDb, $remotePort);
if (!$remote) {
    echo "Remote conn error: " . mysqli_connect_error() . "\n";
} else {
    echo "=== REMOTE PEGAWAI FOR NIK 9302257 ===\n";
    $res = mysqli_query($remote, "SELECT p.*, u.username, u.role as user_role, u.status as user_status FROM pegawai p LEFT JOIN users u ON u.id_pegawai = p.id WHERE p.nik = '9302257'");
    if ($row = mysqli_fetch_assoc($res)) {
        print_r($row);
    } else {
        echo "Not found in remote by NIK 9302257\n";
    }

    echo "\n=== TOTAL PEGAWAI IN REMOTE ===\n";
    $c = mysqli_query($remote, "SELECT count(*) as cnt FROM pegawai");
    $cnt = mysqli_fetch_assoc($c);
    echo "Total pegawai: " . $cnt['cnt'] . "\n";
}

$local = @mysqli_connect($localHost, $localUser, $localPass, 'kepegawaian', $localPort);
if ($local) {
    echo "\n=== LOCAL KEPEGAWAIAN FOR NIK 9302257 ===\n";
    $res = mysqli_query($local, "SELECT * FROM pegawai WHERE nik = '9302257'");
    if ($row = mysqli_fetch_assoc($res)) {
        print_r($row);
    }
}

