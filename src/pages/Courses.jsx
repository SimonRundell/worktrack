/**
 * Courses overview across all the teacher's classes. Each course links to its
 * detail page where assessments are managed and set.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import Modal from '../components/Modal';

/**
 * Renders the courses page.
 *
 * @returns {JSX.Element} Courses element.
 */
export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ class_id: '', name: '' });

  /** Reloads the course list. */
  function reload() {
    api.get('/courses').then((r) => setCourses(r.data));
  }
  useEffect(() => {
    reload();
    api.get('/classes').then((r) => setClasses(r.data));
  }, []);

  /** Creates a course. */
  async function save(e) {
    e.preventDefault();
    await api.post('/courses', { class_id: Number(form.class_id), name: form.name });
    setOpen(false);
    setForm({ class_id: '', name: '' });
    reload();
  }

  return (
    <div>
      <div className="page-head">
        <h1>Courses</h1>
        <button className="btn btn--primary" onClick={() => setOpen(true)}>New course</button>
      </div>

      {courses.length === 0 && <div className="empty">No courses yet.</div>}

      <div className="card-grid">
        {courses.map((co) => (
          <div key={co.id} className="tile">
            <div className="tile__title">
              <Link to={`/courses/${co.id}`}>{co.name}</Link>
            </div>
            <div className="muted">{co.class_name} - Year {co.class_year}</div>
          </div>
        ))}
      </div>

      <Modal open={open} title="New course" onClose={() => setOpen(false)}>
        <form onSubmit={save}>
          <label>
            Class
            <select value={form.class_id} required
                    onChange={(e) => setForm({ ...form, class_id: e.target.value })}>
              <option value="">Select a class...</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name} (Yr {c.year})</option>
              ))}
            </select>
          </label>
          <label>
            Course name
            <input value={form.name} placeholder="e.g. BTec Unit 7 Mobile Apps Development"
                   onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
          <button className="btn btn--primary" disabled={!form.class_id}>Create</button>
        </form>
      </Modal>
    </div>
  );
}
