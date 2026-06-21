<?php
/**
 * Classes resource plus nested membership (/classes/{id}/students) and
 * a convenience listing of a class's courses (/classes/{id}/courses).
 *
 * All access is scoped to the authenticated teacher who owns the class.
 */

/**
 * Dispatches /classes/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_classes(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();
    $id        = isset($segments[1]) ? (int) $segments[1] : null;
    $sub       = $segments[2] ?? null;
    $subId     = isset($segments[3]) ? (int) $segments[3] : null;

    // Collection: /classes
    if ($id === null) {
        if ($method === 'GET') {
            $stmt = wt_db()->prepare(
                'SELECT c.*,
                        (SELECT COUNT(*) FROM class_students cs WHERE cs.class_id = c.id) AS student_count
                 FROM classes c
                 WHERE c.teacher_id = ?
                 ORDER BY c.year, c.name'
            );
            $stmt->execute([$teacherId]);
            wt_json($stmt->fetchAll());
        }
        if ($method === 'POST') {
            $b = wt_body();
            if (empty($b['name']) || empty($b['year'])) {
                wt_error('name and year are required');
            }
            $stmt = wt_db()->prepare(
                'INSERT INTO classes (teacher_id, name, year) VALUES (?, ?, ?)'
            );
            $stmt->execute([$teacherId, $b['name'], (int) $b['year']]);
            wt_json(['id' => (int) wt_db()->lastInsertId()], 201);
        }
        wt_error('Method not allowed', 405);
    }

    // Everything below operates on a specific class the teacher must own.
    wt_assert_owns_class($id, $teacherId);

    // Nested: /classes/{id}/students
    if ($sub === 'students') {
        if ($method === 'GET') {
            $stmt = wt_db()->prepare(
                'SELECT s.* FROM students s
                 JOIN class_students cs ON cs.student_id = s.id
                 WHERE cs.class_id = ?
                 ORDER BY s.lastname, s.firstname'
            );
            $stmt->execute([$id]);
            wt_json($stmt->fetchAll());
        }
        if ($method === 'POST') {
            $b = wt_body();
            if (empty($b['student_id'])) {
                wt_error('student_id is required');
            }
            $stmt = wt_db()->prepare(
                'INSERT IGNORE INTO class_students (class_id, student_id) VALUES (?, ?)'
            );
            $stmt->execute([$id, (int) $b['student_id']]);
            wt_json(['ok' => true], 201);
        }
        if ($method === 'DELETE' && $subId !== null) {
            $stmt = wt_db()->prepare(
                'DELETE FROM class_students WHERE class_id = ? AND student_id = ?'
            );
            $stmt->execute([$id, $subId]);
            wt_json(['ok' => true]);
        }
        wt_error('Method not allowed', 405);
    }

    // Nested: /classes/{id}/courses
    if ($sub === 'courses' && $method === 'GET') {
        $stmt = wt_db()->prepare(
            'SELECT * FROM courses WHERE class_id = ? ORDER BY name'
        );
        $stmt->execute([$id]);
        wt_json($stmt->fetchAll());
    }

    // Item: /classes/{id}
    if ($sub === null) {
        if ($method === 'GET') {
            $stmt = wt_db()->prepare('SELECT * FROM classes WHERE id = ?');
            $stmt->execute([$id]);
            wt_json($stmt->fetch());
        }
        if ($method === 'PUT') {
            $b = wt_body();
            $stmt = wt_db()->prepare(
                'UPDATE classes SET name = ?, year = ? WHERE id = ?'
            );
            $stmt->execute([$b['name'] ?? '', (int) ($b['year'] ?? 1), $id]);
            wt_json(['ok' => true]);
        }
        if ($method === 'DELETE') {
            $stmt = wt_db()->prepare('DELETE FROM classes WHERE id = ?');
            $stmt->execute([$id]);
            wt_json(['ok' => true]);
        }
    }

    wt_error('Method not allowed', 405);
}
