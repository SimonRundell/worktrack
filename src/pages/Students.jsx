/**
 * Students list. Create, edit and delete students. Includes the special-
 * consideration deadline offset and free-text considerations/adaptations.
 */

import { useEffect, useState } from 'react';
import api from '../api/client';
import Modal from '../components/Modal';
import BulkImport from '../components/BulkImport';

/** Blank student form. */
const EMPTY = {
  firstname: '', lastname: '', cis_number: '',
  deadline_offset_days: 0, considerations: '', class_id: '',
};

/**
 * Renders the students page.
 *
 * @returns {JSX.Element} Students element.
 */
export default function Students() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  /** Reloads the student list. */
  function reload() {
    api.get('/students').then((r) => setStudents(Array.isArray(r.data) ? r.data : []));
  }
  useEffect(() => {
    reload();
    api.get('/classes').then((r) => setClasses(Array.isArray(r.data) ? r.data : []));
  }, []);

  /**
   * Opens the create/edit dialog.
   *
   * @param {object|null} s Student to edit, or null to create.
   */
  function openDialog(s) {
    setError('');
    setEditing(s);
    setForm(s ? { ...s, class_id: '' } : EMPTY);
    setOpen(true);
  }

  /**
   * Saves the student (create or update).
   *
   * @param {React.FormEvent} e Submit event.
   */
  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await api.put(`/students/${editing.id}`, form);
      } else {
        await api.post('/students', form);
      }
      setOpen(false);
      reload();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save');
    }
  }

  /**
   * Deletes a student after confirmation.
   *
   * @param {object} s Student to delete.
   */
  async function remove(s) {
    if (!window.confirm(`Delete ${s.firstname} ${s.lastname}? This removes all their tracking.`)) {
      return;
    }
    await api.delete(`/students/${s.id}`);
    reload();
  }

  return (
    <div>
      <div className="page-head">
        <h1>Students</h1>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn" onClick={() => setImportOpen(true)}>Bulk import CSV</button>
          <button className="btn btn--primary" onClick={() => openDialog(null)}>New student</button>
        </div>
      </div>

      <table className="table card">
        <thead>
          <tr>
            <th>Name</th><th>CIS number</th><th>Deadline offset</th>
            <th>Considerations</th><th></th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id}>
              <td>{s.lastname}, {s.firstname}</td>
              <td className="mono">{s.cis_number}</td>
              <td className="num">{s.deadline_offset_days > 0 ? `+${s.deadline_offset_days} days` : '-'}</td>
              <td className="muted">{s.considerations || '-'}</td>
              <td className="row-actions">
                <button className="btn btn--small" onClick={() => openDialog(s)}>Edit</button>
                <button className="btn btn--small btn--danger" onClick={() => remove(s)}>Delete</button>
              </td>
            </tr>
          ))}
          {students.length === 0 && (
            <tr><td colSpan={5} className="muted">No students yet.</td></tr>
          )}
        </tbody>
      </table>

      <Modal open={open} title={editing ? 'Edit student' : 'New student'} onClose={() => setOpen(false)}>
        <form onSubmit={save}>
          <div className="grid-2">
            <label>
              First name
              <input value={form.firstname}
                     onChange={(e) => setForm({ ...form, firstname: e.target.value })} required />
            </label>
            <label>
              Last name
              <input value={form.lastname}
                     onChange={(e) => setForm({ ...form, lastname: e.target.value })} required />
            </label>
          </div>
          <label>
            CIS number
            <input value={form.cis_number} className="mono"
                   onChange={(e) => setForm({ ...form, cis_number: e.target.value })} required />
          </label>
          <label>
            Default deadline offset (days)
            <input type="number" min="0" value={form.deadline_offset_days}
                   onChange={(e) => setForm({ ...form, deadline_offset_days: Number(e.target.value) })} />
          </label>
          <label>
            Special considerations / adaptations
            <textarea rows={3} value={form.considerations || ''}
                      onChange={(e) => setForm({ ...form, considerations: e.target.value })} />
          </label>
          {!editing && (
            <label>
              Enrol into class (optional)
              <select value={form.class_id}
                      onChange={(e) => setForm({ ...form, class_id: e.target.value })}>
                <option value="">None for now</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} (Yr {c.year})</option>
                ))}
              </select>
            </label>
          )}
          {error && <p className="form-error">{error}</p>}
          <button className="btn btn--primary">Save</button>
        </form>
      </Modal>
      <BulkImport
        open={importOpen}
        onClose={() => setImportOpen(false)}
        classes={classes}
        onDone={reload}
      />
    </div>
  );
}
