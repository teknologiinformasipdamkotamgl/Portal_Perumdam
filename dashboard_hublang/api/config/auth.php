<?php
/**
 * Portal SSO Session Verification Helper for Dashboard Hublang
 */

function sendHublangCorsHeaders(string $methods = 'GET, OPTIONS'): void {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowedOrigin = getenv('ALLOWED_ORIGIN') ?: '';
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $hostOrigin = !empty($_SERVER['HTTP_HOST']) ? "{$scheme}://{$_SERVER['HTTP_HOST']}" : '';

    if ($origin !== '' && ($origin === $allowedOrigin || $origin === $hostOrigin)) {
        header("Access-Control-Allow-Origin: {$origin}");
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
    }

    header("Access-Control-Allow-Methods: {$methods}");
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
}

function requireHublangAuth(bool $requireAdmin = false): array {
    $cookie = $_SERVER['HTTP_COOKIE'] ?? '';
    if ($cookie === '') {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Autentikasi Portal SSO diperlukan.']);
        exit;
    }

    $verifyUrl = getenv('PORTAL_VERIFY_URL') ?: 'http://portal-sso:3000/api/auth/verify?module=hublang';
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'header' => "Cookie: {$cookie}\r\nAccept: application/json\r\n",
            'timeout' => 3,
            'ignore_errors' => true,
        ],
    ]);

    $raw = @file_get_contents($verifyUrl, false, $ctx);
    $statusCode = 0;
    if (!empty($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
        $statusCode = (int)$m[1];
    }

    if ($raw === false || $statusCode === 0) {
        http_response_code(503);
        echo json_encode(['success' => false, 'error' => 'Layanan autentikasi Portal SSO tidak terjangkau.']);
        exit;
    }

    $data = json_decode($raw, true);
    if ($statusCode === 401 || empty($data['authenticated'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Sesi tidak valid atau telah berakhir. Silakan login ulang.']);
        exit;
    }

    if ($statusCode === 403 || empty($data['authorized'])) {
        http_response_code(403);
        echo json_encode(['success' => false, 'error' => 'Anda tidak memiliki izin mengakses modul Hublang.']);
        exit;
    }

    $user = $data['user'] ?? [];
    $role = strtolower((string)($user['role'] ?? ''));

    if ($requireAdmin && !in_array($role, ['admin', 'superadmin'], true)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'error' => 'Hanya Admin/Superadmin yang diizinkan mengubah anggaran.']);
        exit;
    }

    return $user;
}
