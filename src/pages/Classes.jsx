/**
 * Classes list. Create, edit and delete the teacher's own classes.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import Modal from '../components/Modal';

/**
 * Renders the classes page.
 *
 * @returns {JSX.Element} Classes element.
 */
export default function Classes() {
  const [classes, setClasses] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', year: 1 });

  /** Reloads the class list. */
  function reload() {
    api.get('/classes').then((res) => setClasses(res.data));
  }
  useEffect(reload, []);

  /**
   * Opens the create/edit dialog.
   *
   * @param {object|null} cls Class to edit, or null to create.
   */
  function openDialog(cls) {
    setEditing(cls);
    setForm(cls ? { name: cls.name, year: cls.year } : { name: '', year: 1 });
    setOpen(true);
  }

  /**
   * Saves the class (create or update).
   *
   * @param {React.FormEvent} e Submit event.
   */
  async function save(e) {
    e.preventDefault();
    if (editing) {
      await api.put(`/classes/${editing.id}`, form);
    } else {
      await api.post('/classes', form);
    }
    setOpen(false);
    reload();
  }

  /**
   * Deletes a class after confirmation.
   *
   * @param {object} cls Class to delete.
   */
  async function remove(cls) {
    if (!window.confirm(`Delete class "${cls.name}"? This removes its courses and tracking.`)) {
      return;
    }
    await api.delete(`/classes/${cls.id}`);
    reload();
  }

  return (
    <div>
      <div className="page-head">
        <h1>Classes</h1>
        <button className="btn btn--primary" onClick={() => openDialog(null)}>
          New class
        </button>
      </div>

      {classes.length === 0 && <div className="empty">No classes yet.</div>}

      <div className="card-grid">
        {classes.map((c) => (
          <div key={c.id} className="tile">
            <div className="tile__title">
              <Link to={`/classes/${c.id}`}>{c.name}</Link>
            </div>
            <div className="muted">Year {c.year}</div>
            <div className="tile__meta">{c.student_count} student(s)</div>
            <div className="tile__actions">
              <button className="btn btn--small" onClick={() => openDialog(c)}>Edit</button>
              <button className="btn btn--small btn--danger" onClick={() => remove(c)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} title={editing ? 'Edit class' : 'New class'} onClose={() => setOpen(false)}>
        <form onSubmit={save}>
          <label>
            Class name
            <input value={form.name} placeholder="e.g. U3FTDPD1/5/B"
                   onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
          <label>
            Year
            <select value={form.year}
                    onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}>
              <option value={1}>Year 1</option>
              <option value={2}>Year 2</option>
            </select>
          </label>
          <button className="btn btn--primary">Save</button>
        </form>
      </Modal>
    </div>
  );
}
