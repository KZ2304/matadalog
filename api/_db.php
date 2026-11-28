<?php
// Helper: database connection and JSON output. Never called directly.
declare(strict_types=1);

date_default_timezone_set('Asia/Manila');   // PHP and MySQL use the same clock (UTC+8)

header('Content-Type: application/json; charset=utf-8');

// Database settings come from ONE of these (first one found):
//   1. ../../config.php     -> created for you on the server (staging and production)
//   2. config.local.php     -> YOUR laptop (copy config.local.example.php; it is ignored by git)
//   3. XAMPP defaults       -> database "matadalog", user root, empty password
function load_config(): array
{
    $server = __DIR__ . '/../../config.php';
    if (is_file($server)) {
        return require $server;
    }
    $local = __DIR__ . '/config.local.php';
    if (is_file($local)) {
        return require $local;
    }
    return ['db_host' => '127.0.0.1', 'db_name' => 'matadalog', 'db_user' => 'root', 'db_pass' => ''];
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = load_config();
        $pdo = new PDO(
            "mysql:host={$c['db_host']};dbname={$c['db_name']};charset=utf8mb4",
            $c['db_user'],
            $c['db_pass'],
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
        $pdo->exec("SET time_zone = '+08:00'");   // NOW() and CURDATE() match PHP's date()
    }
    return $pdo;
}

function json_out($data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(int $code, string $message, array $extra = []): void
{
    json_out(array_merge(['error' => $message], $extra), $code);
}

function body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        fail(400, 'Request body must be valid JSON.');
    }
    return $data;
}

function method(): string
{
    return $_SERVER['REQUEST_METHOD'] ?? 'GET';
}

// Turn rule violations from the database (duplicates, linked records) into 409.
// Anything else becomes a plain 500; the details go to the PHP error log, not the browser.
set_exception_handler(function (Throwable $e) {
    if ($e instanceof PDOException) {
        $state = (string) $e->getCode();
        if ($state === '45000') {
            fail(409, $e->errorInfo[2] ?? 'Rule violation.');
        }
        if ($state === '23000') {
            fail(409, 'Conflict: duplicate value or linked records exist.');
        }
    }
    error_log($e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    fail(500, 'Server error.');
});
