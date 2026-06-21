<?php
/**
 * Dashboard - per-course progress summary for the authenticated teacher.
 *
 * Returns one block per course, each listing its set assessments with a count
 * of students in every status plus how many are overdue (deadline passed and
 * not yet complete). Optional filter: ?class_id=.
 */

/**
 * Dispatches /dashboard requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_dashboard(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();
    if ($method !== 'GET') {
        wt_error('Method not allowed', 405);
    }

    $sql = 'SELECT co.id   AS course_id,   co.name AS course_name,
                   c.id    AS class_id,    c.name  AS class_name, c.year AS class_year,
                   asg.id  AS assignment_id, a.name AS assessment_name,
                   asg.date_set, asg.base_deadline,
                   sa.status,
                   (sa.status <> \'COMPLETE\' AND sa.deadline < NOW()) AS overdue
            FROM student_assignments sa
            JOIN assignments asg ON asg.id = sa.assignment_id
            JOIN assessments a   ON a.id = asg.assessment_id
            JOIN courses co      ON co.id = a.course_id
            JOIN classes c       ON c.id = co.class_id
            WHERE c.teacher_id = ?';
    $params = [$teacherId];
    if (isset($_GET['class_id'])) {
        $sql .= ' AND c.id = ?';
        $params[] = (int) $_GET['class_id'];
    }

    $stmt = wt_db()->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    // Aggregate into courses -> assignments -> status tallies.
    $courses = [];
    foreach ($rows as $r) {
        $cid = $r['course_id'];
        if (!isset($courses[$cid])) {
            $courses[$cid] = [
                'course_id'   => (int) $r['course_id'],
                'course_name' => $r['course_name'],
                'class_id'    => (int) $r['class_id'],
                'class_name'  => $r['class_name'],
                'class_year'  => (int) $r['class_year'],
                'assignments' => [],
            ];
        }
        $aid = $r['assignment_id'];
        if (!isset($courses[$cid]['assignments'][$aid])) {
            $courses[$cid]['assignments'][$aid] = [
                'assignment_id'   => (int) $r['assignment_id'],
                'assessment_name' => $r['assessment_name'],
                'date_set'        => $r['date_set'],
                'base_deadline'   => $r['base_deadline'],
                'total'           => 0,
                'overdue'         => 0,
                'counts'          => [
                    'SET' => 0, 'HANDED IN 1' => 0, 'RETURNED FOR RESUB' => 0,
                    'HANDED IN 2' => 0, 'COMPLETE' => 0, 'INCOMPLETE' => 0,
                ],
            ];
        }
        $slot = &$courses[$cid]['assignments'][$aid];
        $slot['total']++;
        if (isset($slot['counts'][$r['status']])) {
            $slot['counts'][$r['status']]++;
        }
        if ((int) $r['overdue'] === 1) {
            $slot['overdue']++;
        }
        unset($slot);
    }

    // Re-index nested assignment maps to plain arrays for clean JSON.
    $out = [];
    foreach ($courses as $course) {
        $course['assignments'] = array_values($course['assignments']);
        $out[] = $course;
    }

    wt_json($out);
}
