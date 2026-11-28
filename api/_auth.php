<?php
// Helper: session login and role checks. Never called directly.
declare(strict_types=1);

require_once __DIR__ . '/_db.php';

session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'path' => '/']);
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

// 401 if nobody is logged in.
function require_login(): array
{
    $user = current_user();
    if ($user === null) {
        fail(401, 'Please log in first.');
    }
    return $user;
}

// 403 if the logged-in user does not have one of the allowed roles.
// Roles are checked HERE on the server. Hiding a button in React is never enough.
function require_role(string ...$roles): array
{
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) {
        fail(403, 'Your role is not allowed to do this.', ['your_role' => $user['role']]);
    }
    return $user;
}
