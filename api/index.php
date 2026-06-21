<?php
/**
 * WorkTrack REST API - front controller.
 *
 * All /worktrack/api/* requests route here (see .htaccess). The path after
 * ".../api/" is split into segments and dispatched to a resource handler.
 *
 * Route shape: /{resource}/{id?}/{sub?}/{subId?}
 */

require_once __DIR__ . '/helpers.php';

wt_cors();

/**
 * Extracts the path segments after the "api/" portion of the request URI.
 *
 * @return string[] Ordered, non-empty path segments.
 */
function wt_segments(): array
{
    $uri  = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
    $pos  = stripos($uri, '/api/');
    $tail = $pos !== false ? substr($uri, $pos + 5) : ltrim($uri, '/');
    $tail = trim($tail, '/');
    if ($tail === '') {
        return [];
    }
    return array_map('rawurldecode', explode('/', $tail));
}

$segments = wt_segments();
$method   = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$resource = $segments[0] ?? '';

// Map resource names to handler files. Each file defines wt_handle_<name>().
$handlers = [
    'auth'                => 'auth.php',
    'classes'             => 'classes.php',
    'students'            => 'students.php',
    'courses'             => 'courses.php',
    'assessments'         => 'assessments.php',
    'assignments'         => 'assignments.php',
    'student-assignments' => 'student_assignments.php',
    'notes'               => 'notes.php',
    'dashboard'           => 'dashboard.php',
];

if ($resource === '' ) {
    wt_json(['name' => 'WorkTrack API', 'status' => 'ok']);
}

if (!isset($handlers[$resource])) {
    wt_error('Unknown resource: ' . $resource, 404);
}

require_once __DIR__ . '/' . $handlers[$resource];

$fn = 'wt_handle_' . str_replace('-', '_', $resource);
if (!function_exists($fn)) {
    wt_error('Handler not implemented', 500);
}

$fn($method, $segments);
