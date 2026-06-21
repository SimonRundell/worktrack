<?php
/**
 * Students resource. Students are globally unique by CIS number and may belong
 * to several classes. A teacher sees students they created or who are members
 * of one of their own classes.
 */

/**
 * Dispatches /students/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_students(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();

    // --- Bulk import ----------------------------------------------------------
    if (($segments[1] ?? '') === 'import' && $method === 'POST') {
        $b = wt_body();

        if (empty($b['class_id']) || !is_numeric($b['class_id'])) {
            wt_error('class_id is required');
        }
        if (empty($b['rows']) || !is_array($b['rows'])) {
            wt_error('rows array is required');
        }

        $classId = (int) $b['class_id'];
        wt_assert_owns_class($classId, $teacherId);

        $results = [];

        foreach ($b['rows'] as $row) {
            $cis       = trim((string) ($row['cis_number'] ?? ''));
            $firstname = trim((string) ($row['firstname']  ?? ''));
            $lastname  = trim((string) ($row['lastname']   ?? ''));

            if ($cis === '' || $firstname === '' || $lastname === '') {
                $results[] = [
                    'cis_number' => $cis ?: '(blank)',
                    'name'       => "$firstname $lastname",
                    'status'     => 'error',
                    'message'    => 'Missing required field(s)',
                ];
                continue;
            }

            try {
                // Find or create the student by CIS number.
                $stmt = wt_db()->prepare('SELECT id FROM students WHERE cis_number = ?');
                $stmt->execute([$cis]);
                $existing = $stmt->fetch();

                if ($existing) {
                    $studentId = (int) $existing['id'];
                    $action    = 'enrolled';
                } else {
                    $stmt = wt_db()->prepare(
                        'INSERT INTO students
                           (firstname, lastname, cis_number, deadline_offset_days, created_by)
                         VALUES (?, ?, ?, 0, ?)'
                    );
                    $stmt->execute([$firstname, $lastname, $cis, $teacherId]);
                    $studentId = (int) wt_db()->lastInsertId();
                    $action    = 'created';
                }

                // Enrol in the target class (silent if already a member).
                $stmt = wt_db()->prepare(
                    'INSERT IGNORE INTO class_students (class_id, student_id) VALUES (?, ?)'
                );
                $stmt->execute([$classId, $studentId]);

                $results[] = [
                    'cis_number' => $cis,
                    'name'       => "$firstname $lastname",
                    'status'     => $action,
                ];
            } catch (PDOException $e) {
                $results[] = [
                    'cis_number' => $cis,
                    'name'       => "$firstname $lastname",
                    'status'     => 'error',
                    'message'    => $e->getMessage(),
                ];
            }
        }

        wt_json(['results' => $results], 200);
    }

    $id = isset($segments[1]) ? (int) $segments[1] : null;

    if ($id === null) {
        if ($method === 'GET') {
            // Visible = created by me OR member of one of my classes.
            $stmt = wt_db()->prepare(
                'SELECT DISTINCT s.* FROM students s
                 LEFT JOIN class_students cs ON cs.student_id = s.id
                 LEFT JOIN classes c ON c.id = cs.class_id AND c.teacher_id = ?
                 WHERE s.created_by = ? OR c.id IS NOT NULL
                 ORDER BY s.lastname, s.firstname'
            );
            $stmt->execute([$teacherId, $teacherId]);
            wt_json($stmt->fetchAll());
        }
        if ($method === 'POST') {
            $b = wt_body();
            foreach (['firstname', 'lastname', 'cis_number'] as $f) {
                if (empty($b[$f])) {
                    wt_error("Missing field: $f");
                }
            }
            $stmt = wt_db()->prepare('SELECT id FROM students WHERE cis_number = ?');
            $stmt->execute([$b['cis_number']]);
            if ($stmt->fetch()) {
                wt_error('A student with that CIS number already exists', 409);
            }

            $stmt = wt_db()->prepare(
                'INSERT INTO students
                   (firstname, lastname, cis_number, deadline_offset_days, considerations, created_by)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $b['firstname'],
                $b['lastname'],
                $b['cis_number'],
                (int) ($b['deadline_offset_days'] ?? 0),
                $b['considerations'] ?? null,
                $teacherId,
            ]);
            $newId = (int) wt_db()->lastInsertId();

            // Optionally enrol immediately into a class on creation.
            if (!empty($b['class_id'])) {
                wt_assert_owns_class((int) $b['class_id'], $teacherId);
                $cs = wt_db()->prepare(
                    'INSERT IGNORE INTO class_students (class_id, student_id) VALUES (?, ?)'
                );
                $cs->execute([(int) $b['class_id'], $newId]);
            }
            wt_json(['id' => $newId], 201);
        }
        wt_error('Method not allowed', 405);
    }

    // Item operations.
    if ($method === 'GET') {
        $stmt = wt_db()->prepare('SELECT * FROM students WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) {
            wt_error('Student not found', 404);
        }
        wt_json($row);
    }
    if ($method === 'PUT') {
        $b = wt_body();
        $stmt = wt_db()->prepare(
            'UPDATE students
                SET firstname = ?, lastname = ?, cis_number = ?,
                    deadline_offset_days = ?, considerations = ?
              WHERE id = ?'
        );
        $stmt->execute([
            $b['firstname'] ?? '',
            $b['lastname'] ?? '',
            $b['cis_number'] ?? '',
            (int) ($b['deadline_offset_days'] ?? 0),
            $b['considerations'] ?? null,
            $id,
        ]);
        wt_json(['ok' => true]);
    }
    if ($method === 'DELETE') {
        $stmt = wt_db()->prepare('DELETE FROM students WHERE id = ?');
        $stmt->execute([$id]);
        wt_json(['ok' => true]);
    }

    wt_error('Method not allowed', 405);
}
