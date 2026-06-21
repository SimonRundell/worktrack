<?php
/**
 * Shared HTTP helpers: CORS, JSON I/O and Bearer-token authentication.
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

/**
 * Emits CORS headers for allowed origins and short-circuits OPTIONS preflight.
 *
 * @return void
 */
function wt_cors(): void
{
    $allowed = wt_config()['cors']['allowed_origins'] ?? [];
    $origin  = $_SERVER['HTTP_ORIGIN'] ?? '';

    if ($origin !== '' && in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Credentials: true');
    }
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');

    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

/**
 * Sends a JSON response and ends the request.
 *
 * @param mixed $data   Payload to encode.
 * @param int   $status HTTP status code.
 * @return void
 */
function wt_json($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

/**
 * Sends a JSON error and ends the request.
 *
 * @param string $message Human-readable error.
 * @param int    $status  HTTP status code.
 * @return void
 */
function wt_error(string $message, int $status = 400): void
{
    wt_json(['error' => $message], $status);
}

/**
 * Reads and decodes the JSON request body.
 *
 * @return array Decoded body (empty array if none).
 */
function wt_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

/**
 * Resolves the Bearer token from the Authorization header.
 *
 * @return string|null Token or null when absent.
 */
function wt_bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $header  = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (preg_match('/Bearer\s+(\S+)/i', $header, $m)) {
        return $m[1];
    }
    return null;
}

/**
 * Requires a valid session and returns the authenticated teacher's id.
 *
 * Ends the request with 401 if the token is missing, unknown or expired.
 *
 * @return int Authenticated teacher id.
 */
function wt_require_teacher(): int
{
    $token = wt_bearer_token();
    if ($token === null) {
        wt_error('Authentication required', 401);
    }

    $stmt = wt_db()->prepare(
        'SELECT teacher_id FROM sessions WHERE token = ? AND expires_at > NOW()'
    );
    $stmt->execute([$token]);
    $row = $stmt->fetch();

    if (!$row) {
        wt_error('Invalid or expired session', 401);
    }
    return (int) $row['teacher_id'];
}

/**
 * Confirms a class belongs to the given teacher, else ends with 403/404.
 *
 * @param int $classId   Class id to check.
 * @param int $teacherId Owner teacher id.
 * @return void
 */
function wt_assert_owns_class(int $classId, int $teacherId): void
{
    $stmt = wt_db()->prepare('SELECT teacher_id FROM classes WHERE id = ?');
    $stmt->execute([$classId]);
    $row = $stmt->fetch();
    if (!$row) {
        wt_error('Class not found', 404);
    }
    if ((int) $row['teacher_id'] !== $teacherId) {
        wt_error('Not your class', 403);
    }
}
