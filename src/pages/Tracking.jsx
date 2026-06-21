/**
 * Tracking grid for one assignment (an assessment set to a class). Lists every
 * student with their status and deadline, and opens a per-student editor for
 * the submission dates, status and notes.
 */

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { STATUSES } from '../utils/status';
import { toUk, toInput, fromInput } from '../utils/date';

/** Date stages shown in the editor, in submission order. */
const DATE_FIELDS = [
  ['deadline', 'Deadline'],
  ['date_handed_in_1', 'Handed in (1)'],
  ['date_returned', 'Returned for resubmission'],
  ['date_resubmitted', 'Resubmitted (handed in 2)'],
  ['date_final_submitted', 'Final submission'],
  ['date_completed', 'Marked completed'],
];

/**
 * Renders the tracking page for one assignment.
 *
 * @returns {JSX.Element} Tracking element.
 */
export default function Tracking() {
  const { id } = useParams();
  const [header, setHeader] = useState(null);
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);

  /** Reloads the header and per-student rows. */
  function reload() {
    api.get(`/assignments/${id}`).then((r) => setHeader(r.data));
    api.get(`/assignments/${id}/students`).then((r) => setRows(r.data));
  }
  useEffect(reload, [id]);

  if (!header) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <Link to={`/courses/${header.course_id}`} className="back">&larr; {header.course_name}</Link>
          <h1>{header.assessment_name}</h1>
          <span className="muted">
            {header.class_name} - set {toUk(header.date_set)}, base deadline {toUk(header.base_deadline)}
          </span>
        </div>
      </div>

      <table className="table card">
        <thead>
          <tr>
            <th>Student</th><th>CIS</th><th>Deadline</th><th>Status</th>
            <th>Handed in</th><th>Completed</th><th>Notes</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={Number(r.overdue) === 1 ? 'row--overdue' : ''}>
              <td>{r.lastname}, {r.firstname}</td>
              <td className="mono">{r.cis_number}</td>
              <td>{toUk(r.deadline)}</td>
              <td><StatusBadge status={r.status} overdue={Number(r.overdue) === 1} /></td>
              <td>{toUk(r.date_handed_in_1)}</td>
              <td>{toUk(r.date_completed)}</td>
              <td className="num">{r.note_count > 0 ? r.note_count : '-'}</td>
              <td>
                <button className="btn btn--small btn--primary" onClick={() => setEditing(r)}>
                  Update
                </button>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td colSpan={8} className="muted">No students enrolled when this was set.</td></tr>
          )}
        </tbody>
      </table>

      {editing && (
        <StudentEditor
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}
    </div>
  );
}

/**
 * Modal editor for a single student's tracking row: dates, status and notes.
 *
 * @param {{ row: object, onClose: Function, onSaved: Function }} props Editor props.
 * @returns {JSX.Element} Editor element.
 */
function StudentEditor({ row, onClose, onSaved }) {
  const [form, setForm] = useState(() => buildForm(row));
  const [notes, setNotes] = useState([]);
  const [noteBody, setNoteBody] = useState('');
  const [saving, setSaving] = useState(false);

  // Load notes for this tracking row.
  useEffect(() => {
    api.get(`/student-assignments/${row.id}/notes`).then((r) => setNotes(r.data));
  }, [row.id]);

  /**
   * Builds the editable form state from a row.
   *
   * @param {object} r Tracking row.
   * @returns {object} Form values (datetime-local strings + status).
   */
  function buildForm(r) {
    const f = { status: r.status };
    DATE_FIELDS.forEach(([key]) => { f[key] = toInput(r[key]); });
    return f;
  }

  /** Saves date/status changes. */
  async function save() {
    setSaving(true);
    const payload = { status: form.status };
    DATE_FIELDS.forEach(([key]) => { payload[key] = fromInput(form[key]); });
    try {
      await api.put(`/student-assignments/${row.id}`, payload);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  /** Adds a note. */
  async function addNote(e) {
    e.preventDefault();
    if (!noteBody.trim()) {
      return;
    }
    await api.post(`/student-assignments/${row.id}/notes`, { body: noteBody });
    setNoteBody('');
    const r = await api.get(`/student-assignments/${row.id}/notes`);
    setNotes(r.data);
  }

  /**
   * Deletes a note.
   *
   * @param {object} n Note to delete.
   */
  async function deleteNote(n) {
    await api.delete(`/notes/${n.id}`);
    setNotes(notes.filter((x) => x.id !== n.id));
  }

  return (
    <Modal open title={`${row.firstname} ${row.lastname}`} onClose={onClose} wide>
      {row.considerations && (
        <p className="callout">Considerations: {row.considerations}</p>
      )}

      <div className="editor-grid">
        <div>
          <h3>Status</h3>
          <select value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>

          <h3>Key dates</h3>
          {DATE_FIELDS.map(([key, label]) => (
            <label key={key}>
              {label}
              <input type="datetime-local" value={form[key]}
                     onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}

          <button className="btn btn--primary" onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>

        <div>
          <h3>Notes</h3>
          <form onSubmit={addNote} className="note-form">
            <textarea rows={3} value={noteBody} placeholder="e.g. Agreed extension to Friday"
                      onChange={(e) => setNoteBody(e.target.value)} />
            <button className="btn btn--small btn--primary">Add note</button>
          </form>
          <ul className="notes">
            {notes.map((n) => (
              <li key={n.id}>
                <div className="notes__meta">
                  {toUk(n.created_at)} - {n.firstname} {n.lastname}
                  <button className="link-btn link-btn--danger" onClick={() => deleteNote(n)}>
                    delete
                  </button>
                </div>
                <div>{n.body}</div>
              </li>
            ))}
            {notes.length === 0 && <li className="muted">No notes yet.</li>}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
