<?php
/**
 * Per-student tracking rows. Update the submission dates and status, and read
 * or add notes (/student-assignments/{id}/notes).
 */

require_once __DIR__ . '/assignments.php';

/** Allowed status values, mirroring the database ENUM. */
const WT_STATUSES = [
    'SET', 'HANDED IN 1', 'RETURNED FOR RESUB', 'HANDED IN 2', 'COMPLETE', 'INCOMPLETE',
];

/**
 * Confirms a tracking row belongs to the teacher and returns it.
 *
 * @param int $saId      student_assignments id.
 * @param int $teacherId Teacher id.
 * @return array The tracking row.
 */
function wt_assert_owns_student_assignment(int $saId, int $teacherId): array
{
    $stmt = wt_db()->prepare(
        'SELECT sa.* FROM student_assignments sa
         JOIN assignments asg ON asg.id = sa.assignment_id
         JOIN assessments a   ON a.id = asg.assessment_id
         JOIN courses co      ON co.id = a.course_id
         JOIN classes c       ON c.id = co.class_id
         WHERE sa.id = ? AND c.teacher_id = ?'
    );
    $stmt->execute([$saId, $teacherId]);
    $row = $stmt->fetch();
    if (!$row) {
        wt_error('Tracking row not found', 404);
    }
    return $row;
}

/**
 * Dispatches /student-assignments/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_student_assignments(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();
    $id        = isset($segments[1]) ? (int) $segments[1] : null;
    $sub       = $segments[2] ?? null;

    if ($id === null) {
        wt_error('A tracking row id is required', 400);
    }

    wt_assert_owns_student_assignment($id, $teacherId);

    // Nested notes.
    if ($sub === 'notes') {
        if ($method === 'GET') {
            $stmt = wt_db()->prepare(
                'SELECT n.*, t.firstname, t.lastname
                 FROM notes n JOIN teachers t ON t.id = n.teacher_id
                 WHERE n.student_assignment_id = ?
                 ORDER BY n.created_at DESC'
            );
            $stmt->execute([$id]);
            wt_json($stmt->fetchAll());
        }
        if ($method === 'POST') {
            $b = wt_body();
            if (empty(trim($b['body'] ?? ''))) {
                wt_error('Note body is required');
            }
            $stmt = wt_db()->prepare(
                'INSERT INTO notes (student_assignment_id, teacher_id, body)
                 VALUES (?, ?, ?)'
            );
            $stmt->execute([$id, $teacherId, trim($b['body'])]);
            wt_json(['id' => (int) wt_db()->lastInsertId()], 201);
        }
        wt_error('Method not allowed', 405);
    }

    if ($sub === null) {
        if ($method === 'GET') {
            wt_json(wt_assert_owns_student_assignment($id, $teacherId));
        }
        if ($method === 'PUT') {
            $b = wt_body();

            if (isset($b['status']) && !in_array($b['status'], WT_STATUSES, true)) {
                wt_error('Invalid status value');
            }

            // Only update the fields that were supplied; null clears a date.
            $fields = [
                'deadline', 'date_handed_in_1', 'date_returned',
                'date_resubmitted', 'date_final_submitted', 'date_completed', 'status',
            ];
            $set = [];
            $params = [];
            foreach ($fields as $f) {
                if (array_key_exists($f, $b)) {
                    $set[] = "$f = ?";
                    $params[] = ($b[$f] === '' ? null : $b[$f]);
                }
            }
            if (!$set) {
                wt_error('Nothing to update');
            }
            $params[] = $id;
            $stmt = wt_db()->prepare(
                'UPDATE student_assignments SET ' . implode(', ', $set) . ' WHERE id = ?'
            );
            $stmt->execute($params);
            wt_json(wt_assert_owns_student_assignment($id, $teacherId));
        }
    }

    wt_error('Method not allowed', 405);
}
