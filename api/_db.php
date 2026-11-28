<?php
// Helper: database connection, JSON output, CORS. Never called directly.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

// Allow the React dev server to call this API with the login cookie.
$origin  = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'];
if (in_array($origin, $allowed, true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=localhost;dbname=matadalog;charset=utf8mb4',
            'root',   // XAMPP default
            '',       // XAMPP default (empty password)
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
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

// Turn database rule violations (closed-day triggers, duplicates, FK) into 409.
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
    error_log((string) $e);
    fail(500, 'Server error.');
});
