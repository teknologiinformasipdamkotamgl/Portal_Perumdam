<?php
/**
 * Database Connection & Health Handler
 * SIMPADU MySQL Connection via PDO with Error Protection
 */

// Hindari eksekusi error yang merusak output JSON atau membocorkan info internal
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);
ini_set('display_errors', '0');

class Database {
    private static $instance = null;
    private static $isConnected = false;
    private static $connectionError = null;
    private static $config = [];

    private static function loadEnv() {
        if (!empty(self::$config)) {
            return;
        }

        // Default credentials
        self::$config = [
            'host' => '127.0.0.1',
            'port' => '3306',
            'name' => 'simpadu',
            'user' => 'root',
            'pass' => ''
        ];

        $envFile = __DIR__ . '/.env';
        if (file_exists($envFile)) {
            $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            foreach ($lines as $line) {
                $line = trim($line);
                if (empty($line) || strpos($line, '#') === 0) continue;
                if (strpos($line, '=') !== false) {
                    list($key, $val) = explode('=', $line, 2);
                    $key = trim($key);
                    $val = trim($val);
                    if ($key === 'DB_HOST') self::$config['host'] = $val;
                    if ($key === 'DB_PORT') self::$config['port'] = $val;
                    if ($key === 'DB_NAME') self::$config['name'] = $val;
                    if ($key === 'DB_USER') self::$config['user'] = $val;
                    if ($key === 'DB_PASS') self::$config['pass'] = $val;
                }
            }
        }

        // Prioritaskan environment variable dari container/OS (Docker Compose) jika tersedia
        if (($v = getenv('DB_HOST')) !== false && $v !== '') self::$config['host'] = $v;
        if (($v = getenv('DB_PORT')) !== false && $v !== '') self::$config['port'] = $v;
        if (($v = getenv('DB_NAME')) !== false && $v !== '') self::$config['name'] = $v;
        if (($v = getenv('DB_USER')) !== false && $v !== '') self::$config['user'] = $v;
        if (($v = getenv('DB_PASS')) !== false) self::$config['pass'] = $v;
    }

    public static function getConnection() {
        if (self::$instance !== null) {
            return self::$instance;
        }

        self::loadEnv();

        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            self::$config['host'],
            self::$config['port'],
            self::$config['name']
        );

        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_TIMEOUT            => 3,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4"
        ];

        try {
            self::$instance = new PDO($dsn, self::$config['user'], self::$config['pass'], $options);
            self::$isConnected = true;
            self::$connectionError = null;
        } catch (PDOException $e) {
            self::$instance = null;
            self::$isConnected = false;
            self::$connectionError = 'Koneksi database gagal.';
            error_log('Database connection error: ' . $e->getMessage());
        }

        return self::$instance;
    }

    public static function isConnected() {
        if (self::$instance === null && self::$connectionError === null) {
            self::getConnection();
        }
        return self::$isConnected;
    }

    public static function getStatus() {
        return [
            'connected' => self::isConnected(),
            'database'  => self::$config['name'] ?? 'simpadu',
            'host'      => self::$config['host'] ?? '127.0.0.1',
            'error'     => self::$connectionError
        ];
    }
}

