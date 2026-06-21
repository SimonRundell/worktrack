<?php
/**
 * Notes resource. Notes are created via /student-assignments/{id}/notes; this
 * handler covers deleting an individual note the teacher authored.
 */

/**
 * Dispatches /notes/* requests.
 *
 * @param string   $method   HTTP method.
 * @param string[] $segments Path segments.
 * @return void
 */
function wt_handle_notes(string $method, array $segments): void
{
    $teacherId = wt_require_teacher();
    $id        = isset($segments[1]) ? (int) $segments[1] : null;

    if ($id === null) {
        wt_error('A note id is required', 400);
    }

    if ($method === 'DELETE') {
        // Only the authoring teacher may delete their note.
        $stmt = wt_db()->prepare('SELECT teacher_id FROM notes WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) {
            wt_error('Note not found', 404);
        }
        if ((int) $row['teacher_id'] !== $teacherId) {
            wt_error('Not your note', 403);
        }
        $del = wt_db()->prepare('DELETE FROM notes WHERE id = ?');
        $del->execute([$id]);
        wt_json(['ok' => true]);
    }

    wt_error('Method not allowed', 405);
}
