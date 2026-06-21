<?php
/**
 * Assignments resource - the header rows created when an assessment is set to a
 * class. Lists by assessment and exposes per-student tracking rows.
 */

require_once __DIR__ . '/assessments.php';

/**
 * Confirms an assignment belongs to the teacher and returns it with context.
 *
 * @param int $assignmentId Assignment id.
 * @param int $teacherId    Teacher id.
 * @return array Joined assignment/assessment/course/class row.
 */
function wt_assert_owns_assignment(int $assignmentId, int $teacherId): array
{
    $stmt = wt_db()->prepare(
        'SELECT asg.*, a.name AS assessment_name, a.course_id,
                co.name AS course_name, co.class_id, c.name AS class_name
         FROM assignments asg
         JOIN assessments a ON a.id = asg.assessment_id
         JOIN courses co    ON co.id = a.course_id
         JOIN classes c     ON c.id = co.class_id
         WHERE asg.id = ? AND c.teacher_id = ?'
    );
    $stmt->execute([$assignmentId, $teacherId]);
    $row = $stmt->fetch();
    if (!$row) {
        wt_error('Assignment not found', 404);
    }
    return $row;
}

/**
 * Dispatches /assignments/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_assignments(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();
    $id        = isset($segments[1]) ? (int) $segments[1] : null;
    $sub       = $segments[2] ?? null;

    if ($id === null) {
        if ($method === 'GET') {
            // Optionally filter by ?assessment_id= or ?course_id=.
            $sql = 'SELECT asg.*, a.name AS assessment_name, a.course_id,
                           co.name AS course_name, co.class_id, c.name AS class_name,
                           (SELECT COUNT(*) FROM student_assignments sa WHERE sa.assignment_id = asg.id) AS student_count
                    FROM assignments asg
                    JOIN assessments a ON a.id = asg.assessment_id
                    JOIN courses co    ON co.id = a.course_id
                    JOIN classes c     ON c.id = co.class_id
                    WHERE c.teacher_id = ?';
            $params = [$teacherId];
            if (isset($_GET['assessment_id'])) {
                $sql .= ' AND asg.assessment_id = ?';
                $params[] = (int) $_GET['assessment_id'];
            }
            if (isset($_GET['course_id'])) {
                $sql .= ' AND a.course_id = ?';
                $params[] = (int) $_GET['course_id'];
            }
            $sql .= ' ORDER BY asg.date_set DESC';
            $stmt = wt_db()->prepare($sql);
            $stmt->execute($params);
            wt_json($stmt->fetchAll());
        }
        wt_error('Method not allowed', 405);
    }

    wt_assert_owns_assignment($id, $teacherId);

    // /assignments/{id}/students - per-student tracking rows with note counts.
    if ($sub === 'students' && $method === 'GET') {
        $stmt = wt_db()->prepare(
            'SELECT sa.*, s.firstname, s.lastname, s.cis_number,
                    s.deadline_offset_days, s.considerations,
                    (SELECT COUNT(*) FROM notes n WHERE n.student_assignment_id = sa.id) AS note_count,
                    (sa.status <> \'COMPLETE\' AND sa.deadline < NOW()) AS overdue
             FROM student_assignments sa
             JOIN students s ON s.id = sa.student_id
             WHERE sa.assignment_id = ?
             ORDER BY s.lastname, s.firstname'
        );
        $stmt->execute([$id]);
        wt_json($stmt->fetchAll());
    }

    if ($sub === null) {
        if ($method === 'GET') {
            wt_json(wt_assert_owns_assignment($id, $teacherId));
        }
        if ($method === 'PUT') {
            $b = wt_body();
            $stmt = wt_db()->prepare(
                'UPDATE assignments SET date_set = ?, base_deadline = ? WHERE id = ?'
            );
            $stmt->execute([
                $b['date_set'] ?? null,
                $b['base_deadline'] ?? null,
                $id,
            ]);
            wt_json(['ok' => true]);
        }
        if ($method === 'DELETE') {
            $stmt = wt_db()->prepare('DELETE FROM assignments WHERE id = ?');
            $stmt->execute([$id]);
            wt_json(['ok' => true]);
        }
    }

    wt_error('Method not allowed', 405);
}
