<?php
/**
 * Assessments resource. Assessments belong to a course. The /assessments/{id}/assign
 * action sets the assessment to the whole class, creating one tracking row per
 * enrolled student with a deadline shifted by each student's offset.
 */

require_once __DIR__ . '/courses.php';

/**
 * Confirms an assessment belongs to the teacher and returns it with course/class.
 *
 * @param int $assessmentId Assessment id.
 * @param int $teacherId    Teacher id.
 * @return array Joined assessment/course/class row.
 */
function wt_assert_owns_assessment(int $assessmentId, int $teacherId): array
{
    $stmt = wt_db()->prepare(
        'SELECT a.*, co.class_id, c.name AS class_name
         FROM assessments a
         JOIN courses co ON co.id = a.course_id
         JOIN classes c  ON c.id = co.class_id
         WHERE a.id = ? AND c.teacher_id = ?'
    );
    $stmt->execute([$assessmentId, $teacherId]);
    $row = $stmt->fetch();
    if (!$row) {
        wt_error('Assessment not found', 404);
    }
    return $row;
}

/**
 * Dispatches /assessments/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_assessments(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();
    $id        = isset($segments[1]) ? (int) $segments[1] : null;
    $sub       = $segments[2] ?? null;

    if ($id === null) {
        if ($method === 'POST') {
            $b = wt_body();
            if (empty($b['course_id']) || empty($b['name'])) {
                wt_error('course_id and name are required');
            }
            wt_assert_owns_course((int) $b['course_id'], $teacherId);
            $stmt = wt_db()->prepare(
                'INSERT INTO assessments (course_id, name, sequence) VALUES (?, ?, ?)'
            );
            $stmt->execute([(int) $b['course_id'], $b['name'], (int) ($b['sequence'] ?? 0)]);
            wt_json(['id' => (int) wt_db()->lastInsertId()], 201);
        }
        wt_error('Method not allowed', 405);
    }

    $assessment = wt_assert_owns_assessment($id, $teacherId);

    // Set the assessment to a chosen class (defaults to the course's own class).
    if ($sub === 'assign' && $method === 'POST') {
        $b = wt_body();
        if (empty($b['date_set']) || empty($b['base_deadline'])) {
            wt_error('date_set and base_deadline are required (ISO datetime)');
        }

        // Resolve target class — caller must supply one; default to course's class.
        $classId = !empty($b['class_id']) ? (int) $b['class_id'] : (int) $assessment['class_id'];
        wt_assert_owns_class($classId, $teacherId);

        // Duplicate check: has this assessment already been set for any student in this class?
        $dupCheck = wt_db()->prepare(
            'SELECT 1
             FROM student_assignments sa
             JOIN assignments asg ON asg.id = sa.assignment_id
             JOIN class_students cs ON cs.student_id = sa.student_id
             WHERE asg.assessment_id = ? AND cs.class_id = ?
             LIMIT 1'
        );
        $dupCheck->execute([$id, $classId]);
        if ($dupCheck->fetch()) {
            wt_error('This assessment has already been set for that class', 409);
        }

        $db = wt_db();
        $db->beginTransaction();
        try {
            $stmt = $db->prepare(
                'INSERT INTO assignments (assessment_id, date_set, base_deadline)
                 VALUES (?, ?, ?)'
            );
            $stmt->execute([$id, $b['date_set'], $b['base_deadline']]);
            $assignmentId = (int) $db->lastInsertId();

            // One tracking row per enrolled student in the chosen class.
            $students = $db->prepare(
                'SELECT s.id, s.deadline_offset_days
                 FROM students s
                 JOIN class_students cs ON cs.student_id = s.id
                 WHERE cs.class_id = ?'
            );
            $students->execute([$classId]);

            $insert = $db->prepare(
                'INSERT INTO student_assignments (assignment_id, student_id, deadline, status)
                 VALUES (?, ?, DATE_ADD(?, INTERVAL ? DAY), \'SET\')'
            );
            $count = 0;
            foreach ($students->fetchAll() as $s) {
                $insert->execute([
                    $assignmentId,
                    (int) $s['id'],
                    $b['base_deadline'],
                    (int) $s['deadline_offset_days'],
                ]);
                $count++;
            }
            $db->commit();
            wt_json(['assignment_id' => $assignmentId, 'students' => $count], 201);
        } catch (Throwable $e) {
            $db->rollBack();
            wt_error('Failed to set assessment: ' . $e->getMessage(), 500);
        }
    }

    if ($sub === null) {
        if ($method === 'GET') {
            wt_json($assessment);
        }
        if ($method === 'PUT') {
            $b = wt_body();
            $stmt = wt_db()->prepare(
                'UPDATE assessments SET name = ?, sequence = ? WHERE id = ?'
            );
            $stmt->execute([$b['name'] ?? '', (int) ($b['sequence'] ?? 0), $id]);
            wt_json(['ok' => true]);
        }
        if ($method === 'DELETE') {
            $stmt = wt_db()->prepare('DELETE FROM assessments WHERE id = ?');
            $stmt->execute([$id]);
            wt_json(['ok' => true]);
        }
    }

    wt_error('Method not allowed', 405);
}
