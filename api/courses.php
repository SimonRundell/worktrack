<?php
/**
 * Courses resource. Each course is tied to one class and inherits that class's
 * ownership. Includes /courses/{id}/assessments for convenience.
 */

/**
 * Confirms a course belongs to one of the teacher's classes, else ends request.
 *
 * @param int $courseId  Course id.
 * @param int $teacherId Teacher id.
 * @return array The course row.
 */
function wt_assert_owns_course(int $courseId, int $teacherId): array
{
    $stmt = wt_db()->prepare(
        'SELECT co.* FROM courses co
         JOIN classes c ON c.id = co.class_id
         WHERE co.id = ? AND c.teacher_id = ?'
    );
    $stmt->execute([$courseId, $teacherId]);
    $row = $stmt->fetch();
    if (!$row) {
        wt_error('Course not found', 404);
    }
    return $row;
}

/**
 * Dispatches /courses/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_courses(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();
    $id        = isset($segments[1]) ? (int) $segments[1] : null;
    $sub       = $segments[2] ?? null;

    if ($id === null) {
        if ($method === 'GET') {
            // All courses across the teacher's classes (optionally ?class_id=).
            $classId = isset($_GET['class_id']) ? (int) $_GET['class_id'] : null;
            $sql = 'SELECT co.*, c.name AS class_name, c.year AS class_year
                    FROM courses co
                    JOIN classes c ON c.id = co.class_id
                    WHERE c.teacher_id = ?';
            $params = [$teacherId];
            if ($classId !== null) {
                $sql .= ' AND co.class_id = ?';
                $params[] = $classId;
            }
            $sql .= ' ORDER BY c.name, co.name';
            $stmt = wt_db()->prepare($sql);
            $stmt->execute($params);
            wt_json($stmt->fetchAll());
        }
        if ($method === 'POST') {
            $b = wt_body();
            if (empty($b['class_id']) || empty($b['name'])) {
                wt_error('class_id and name are required');
            }
            wt_assert_owns_class((int) $b['class_id'], $teacherId);
            $stmt = wt_db()->prepare(
                'INSERT INTO courses (class_id, name) VALUES (?, ?)'
            );
            $stmt->execute([(int) $b['class_id'], $b['name']]);
            wt_json(['id' => (int) wt_db()->lastInsertId()], 201);
        }
        wt_error('Method not allowed', 405);
    }

    wt_assert_owns_course($id, $teacherId);

    if ($sub === 'assessments' && $method === 'GET') {
        $stmt = wt_db()->prepare(
            'SELECT * FROM assessments WHERE course_id = ? ORDER BY sequence, id'
        );
        $stmt->execute([$id]);
        wt_json($stmt->fetchAll());
    }

    if ($sub === null) {
        if ($method === 'GET') {
            wt_json(wt_assert_owns_course($id, $teacherId));
        }
        if ($method === 'PUT') {
            $b = wt_body();
            $stmt = wt_db()->prepare('UPDATE courses SET name = ? WHERE id = ?');
            $stmt->execute([$b['name'] ?? '', $id]);
            wt_json(['ok' => true]);
        }
        if ($method === 'DELETE') {
            $stmt = wt_db()->prepare('DELETE FROM courses WHERE id = ?');
            $stmt->execute([$id]);
            wt_json(['ok' => true]);
        }
    }

    wt_error('Method not allowed', 405);
}
