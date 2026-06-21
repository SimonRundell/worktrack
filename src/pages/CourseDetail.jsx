/**
 * Course detail. Manage the course's assessments and "set" an assessment to the
 * whole class, which creates a tracking row for every enrolled student.
 */

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import Modal from '../components/Modal';
import { toUk, fromInput } from '../utils/date';

/**
 * Renders the course detail page.
 *
 * @returns {JSX.Element} Course detail element.
 */
export default function CourseDetail() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [classes, setClasses] = useState([]);

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');

  const [setOpen, setSetOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const [setForm, setSetForm] = useState({ class_id: '', date_set: '', base_deadline: '' });
  const [setError, setSetError] = useState('');

  /** Reloads course, assessments and existing sets. */
  function reload() {
    api.get(`/courses/${id}`).then((r) => setCourse(r.data));
    api.get(`/courses/${id}/assessments`).then((r) => setAssessments(r.data));
    api.get(`/assignments?course_id=${id}`).then((r) => setAssignments(r.data));
  }
  useEffect(() => {
    reload();
    api.get('/classes').then((r) => setClasses(Array.isArray(r.data) ? r.data : []));
  }, [id]);

  /** Creates a new assessment in this course. */
  async function addAssessment(e) {
    e.preventDefault();
    await api.post('/assessments', {
      course_id: Number(id), name, sequence: assessments.length,
    });
    setAddOpen(false);
    setName('');
    reload();
  }

  /**
   * Opens the "set assessment" dialog with sensible default dates.
   *
   * @param {object} a Assessment to set.
   */
  function openSet(a) {
    setTarget(a);
    setSetError('');
    const now = new Date();
    const due = new Date();
    due.setDate(due.getDate() + 14);
    const local = (d) => d.toISOString().slice(0, 16);
    setSetForm({
      class_id: course?.class_id ? String(course.class_id) : '',
      date_set: local(now),
      base_deadline: local(due),
    });
    setSetOpen(true);
  }

  /** Sets the assessment to the selected class. */
  async function doSet(e) {
    e.preventDefault();
    setSetError('');
    try {
      await api.post(`/assessments/${target.id}/assign`, {
        class_id: Number(setForm.class_id),
        date_set: fromInput(setForm.date_set),
        base_deadline: fromInput(setForm.base_deadline),
      });
      setSetOpen(false);
      reload();
    } catch (err) {
      setSetError(err.response?.data?.error || 'Could not set assessment');
    }
  }

  /**
   * Deletes an assessment after confirmation.
   *
   * @param {object} a Assessment to delete.
   */
  async function removeAssessment(a) {
    if (!window.confirm(`Delete assessment "${a.name}" and all its tracking?`)) {
      return;
    }
    await api.delete(`/assessments/${a.id}`);
    reload();
  }

  if (!course) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <Link to="/courses" className="back">&larr; Courses</Link>
          <h1>{course.name}</h1>
          <span className="muted">{course.class_name}</span>
        </div>
        <button className="btn btn--primary" onClick={() => setAddOpen(true)}>New assessment</button>
      </div>

      {assessments.length === 0 && <div className="empty">No assessments yet.</div>}

      {assessments.map((a) => {
        const sets = assignments.filter((s) => s.assessment_id === a.id);
        return (
          <section key={a.id} className="card">
            <div className="card__head">
              <h2>{a.name}</h2>
              <div className="row-actions">
                <button className="btn btn--small btn--primary" onClick={() => openSet(a)}>
                  Set to class
                </button>
                <button className="btn btn--small btn--danger" onClick={() => removeAssessment(a)}>
                  Delete
                </button>
              </div>
            </div>
            {sets.length === 0 ? (
              <p className="muted">Not set yet.</p>
            ) : (
              <table className="table">
                <thead>
                  <tr><th>Date set</th><th>Base deadline</th><th>Students</th><th></th></tr>
                </thead>
                <tbody>
                  {sets.map((s) => (
                    <tr key={s.id}>
                      <td>{toUk(s.date_set)}</td>
                      <td>{toUk(s.base_deadline)}</td>
                      <td className="num">{s.student_count}</td>
                      <td>
                        <Link className="btn btn--small" to={`/tracking/${s.id}`}>Track</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        );
      })}

      <Modal open={addOpen} title="New assessment" onClose={() => setAddOpen(false)}>
        <form onSubmit={addAssessment}>
          <label>
            Assessment name
            <input value={name} placeholder="e.g. Part A"
                   onChange={(e) => setName(e.target.value)} required />
          </label>
          <button className="btn btn--primary">Create</button>
        </form>
      </Modal>

      <Modal open={setOpen} title={`Set: ${target?.name || ''}`} onClose={() => setSetOpen(false)}>
        <form onSubmit={doSet}>
          <label>
            Class
            <select
              required
              value={setForm.class_id}
              onChange={(e) => setSetForm({ ...setForm, class_id: e.target.value })}
            >
              <option value="">Select a class...</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Yr {c.year}){c.id === course?.class_id ? ' — course default' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date set
            <input type="datetime-local" value={setForm.date_set}
                   onChange={(e) => setSetForm({ ...setForm, date_set: e.target.value })} required />
          </label>
          <label>
            Base deadline <span className="muted small">(per-student offsets applied automatically)</span>
            <input type="datetime-local" value={setForm.base_deadline}
                   onChange={(e) => setSetForm({ ...setForm, base_deadline: e.target.value })} required />
          </label>
          {setError && <p className="form-error">{setError}</p>}
          <button className="btn btn--primary" disabled={!setForm.class_id}>Set for class</button>
        </form>
      </Modal>
    </div>
  );
}
