<?php
/**
 * Loads backend configuration from .config.json.
 *
 * Kept out of source-controlled defaults so database credentials and allowed
 * CORS origins can be changed without touching code.
 *
 * @return array{db: array, cors: array, auth: array} Parsed configuration.
 */
function wt_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }

    $path = __DIR__ . '/.config.json';
    if (!is_readable($path)) {
        http_response_code(500);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Missing api/.config.json']);
        exit;
    }

    $config = json_decode(file_get_contents($path), true);
    if (!is_array($config)) {
        http_response_code(500);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Invalid api/.config.json']);
        exit;
    }

    return $config;
}
