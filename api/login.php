<?php
// POST = log in, GET = who am I, DELETE = log out
declare(strict_types=1);

require_once __DIR__ . '/_auth.php';

switch (method()) {
    case 'POST':
        $in    = body();
        $email = isset($in['email']) && is_string($in['email']) ? trim($in['email']) : '';
        $pass  = isset($in['password']) && is_string($in['password']) ? $in['password'] : '';
        if ($email === '' || $pass === '') {
            fail(422, 'email and password are required.');
        }
        $st = db()->prepare('SELECT id, email, password_hash, role FROM users WHERE email = ?');
        $st->execute([$email]);
        $u = $st->fetch();
        if (!$u || !password_verify($pass, $u['password_hash'])) {
            fail(401, 'Wrong email or password.');
        }
        session_regenerate_id(true);
        $_SESSION['user'] = ['id' => (int) $u['id'], 'email' => $u['email'], 'role' => $u['role']];
        json_out(['user' => $_SESSION['user']]);

    case 'GET':
        json_out(['user' => require_login()]);

    case 'DELETE':
        $_SESSION = [];
        session_destroy();
        json_out(['message' => 'Logged out.']);

    default:
        header('Allow: GET, POST, DELETE');
        fail(405, 'Method not allowed.');
}
