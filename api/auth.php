<?php
/**
 * Authentication: register, login, logout and current-user lookup.
 */

/**
 * Creates a fresh session token for a teacher and returns it with expiry.
 *
 * @param int $teacherId Teacher to issue the token for.
 * @return array{token: string, expires_at: string}
 */
function wt_issue_session(int $teacherId): array
{
    $ttl   = (int) (wt_config()['auth']['token_ttl_hours'] ?? 168);
    $token = bin2hex(random_bytes(32));
    $exp   = (new DateTime("+{$ttl} hours"))->format('Y-m-d H:i:s');

    $stmt = wt_db()->prepare(
        'INSERT INTO sessions (teacher_id, token, expires_at) VALUES (?, ?, ?)'
    );
    $stmt->execute([$teacherId, $token, $exp]);

    return ['token' => $token, 'expires_at' => $exp];
}

/**
 * Loads a teacher's public profile.
 *
 * @param int $teacherId Teacher id.
 * @return array|null Profile without password hash.
 */
function wt_teacher_profile(int $teacherId): ?array
{
    $stmt = wt_db()->prepare(
        'SELECT id, firstname, lastname, email, created_at FROM teachers WHERE id = ?'
    );
    $stmt->execute([$teacherId]);
    return $stmt->fetch() ?: null;
}

/**
 * Dispatches /auth/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_auth(string $method, array $segments): void
{
    $action = $segments[1] ?? '';

    if ($action === 'register' && $method === 'POST') {
        $b = wt_body();
        foreach (['firstname', 'lastname', 'email', 'password'] as $f) {
            if (empty($b[$f])) {
                wt_error("Missing field: $f");
            }
        }
        if (strlen($b['password']) < 6) {
            wt_error('Password must be at least 6 characters');
        }

        $stmt = wt_db()->prepare('SELECT id FROM teachers WHERE email = ?');
        $stmt->execute([$b['email']]);
        if ($stmt->fetch()) {
            wt_error('Email already registered', 409);
        }

        $stmt = wt_db()->prepare(
            'INSERT INTO teachers (firstname, lastname, email, password_hash)
             VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([
            $b['firstname'],
            $b['lastname'],
            $b['email'],
            password_hash($b['password'], PASSWORD_DEFAULT),
        ]);
        $id = (int) wt_db()->lastInsertId();

        $session = wt_issue_session($id);
        wt_json(['teacher' => wt_teacher_profile($id)] + $session, 201);
    }

    if ($action === 'login' && $method === 'POST') {
        $b = wt_body();
        if (empty($b['email']) || empty($b['password'])) {
            wt_error('Email and password required');
        }
        $stmt = wt_db()->prepare('SELECT * FROM teachers WHERE email = ?');
        $stmt->execute([$b['email']]);
        $teacher = $stmt->fetch();

        if (!$teacher || !password_verify($b['password'], $teacher['password_hash'])) {
            wt_error('Invalid email or password', 401);
        }

        $session = wt_issue_session((int) $teacher['id']);
        wt_json(['teacher' => wt_teacher_profile((int) $teacher['id'])] + $session);
    }

    if ($action === 'logout' && $method === 'POST') {
        $token = wt_bearer_token();
        if ($token !== null) {
            $stmt = wt_db()->prepare('DELETE FROM sessions WHERE token = ?');
            $stmt->execute([$token]);
        }
        wt_json(['ok' => true]);
    }

    if ($action === 'me' && $method === 'GET') {
        $id = wt_require_teacher();
        wt_json(['teacher' => wt_teacher_profile($id)]);
    }

    if ($action === 'update-email' && $method === 'POST') {
        $id = wt_require_teacher();
        $b  = wt_body();
        foreach (['current_password', 'new_email'] as $f) {
            if (empty($b[$f])) {
                wt_error("Missing field: $f");
            }
        }

        // Verify current password.
        $stmt = wt_db()->prepare('SELECT password_hash FROM teachers WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($b['current_password'], $row['password_hash'])) {
            wt_error('Current password is incorrect', 401);
        }

        // Ensure new email is not already taken by another account.
        $stmt = wt_db()->prepare('SELECT id FROM teachers WHERE email = ? AND id != ?');
        $stmt->execute([$b['new_email'], $id]);
        if ($stmt->fetch()) {
            wt_error('Email is already in use', 409);
        }

        $stmt = wt_db()->prepare('UPDATE teachers SET email = ? WHERE id = ?');
        $stmt->execute([$b['new_email'], $id]);

        wt_json(['teacher' => wt_teacher_profile($id)]);
    }

    if ($action === 'update-password' && $method === 'POST') {
        $id = wt_require_teacher();
        $b  = wt_body();
        foreach (['current_password', 'new_password'] as $f) {
            if (empty($b[$f])) {
                wt_error("Missing field: $f");
            }
        }
        if (strlen($b['new_password']) < 6) {
            wt_error('New password must be at least 6 characters');
        }

        // Verify current password.
        $stmt = wt_db()->prepare('SELECT password_hash FROM teachers WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($b['current_password'], $row['password_hash'])) {
            wt_error('Current password is incorrect', 401);
        }

        $stmt = wt_db()->prepare('UPDATE teachers SET password_hash = ? WHERE id = ?');
        $stmt->execute([password_hash($b['new_password'], PASSWORD_DEFAULT), $id]);

        // Revoke all other sessions so old password cannot be reused elsewhere.
        $token = wt_bearer_token();
        $stmt  = wt_db()->prepare(
            'DELETE FROM sessions WHERE teacher_id = ? AND token != ?'
        );
        $stmt->execute([$id, $token]);

        wt_json(['ok' => true]);
    }

    wt_error('Unknown auth action', 404);
}
