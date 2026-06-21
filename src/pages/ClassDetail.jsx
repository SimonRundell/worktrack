/**
 * Class detail. Manage class membership (add/remove students) and the courses
 * that belong to this class.
 */

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import Modal from '../components/Modal';

/**
 * Renders the class detail page.
 *
 * @returns {JSX.Element} Class detail element.
 */
export default function ClassDetail() {
  const { id } = useParams();
  const [cls, setCls] = useState(null);
  const [members, setMembers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [pick, setPick] = useState('');
  const [courseOpen, setCourseOpen] = useState(false);
  const [courseName, setCourseName] = useState('');

  /** Reloads class, members and courses. */
  function reload() {
    api.get(`/classes/${id}`).then((r) => setCls(r.data));
    api.get(`/classes/${id}/students`).then((r) => setMembers(r.data));
    api.get(`/classes/${id}/courses`).then((r) => setCourses(r.data));
  }
  useEffect(reload, [id]);

  // Load the full student list for the "add existing" picker.
  useEffect(() => {
    api.get('/students').then((r) => setAllStudents(r.data));
  }, [id]);

  /** Adds the picked student to the class. */
  async function addMember(e) {
    e.preventDefault();
    if (!pick) {
      return;
    }
    await api.post(`/classes/${id}/students`, { student_id: Number(pick) });
    setAddOpen(false);
    setPick('');
    reload();
  }

  /**
   * Removes a student from the class (membership only).
   *
   * @param {object} s Student to remove.
   */
  async function removeMember(s) {
    if (!window.confirm(`Remove ${s.firstname} ${s.lastname} from this class?`)) {
      return;
    }
    await api.delete(`/classes/${id}/students/${s.id}`);
    reload();
  }

  /** Creates a course tied to this class. */
  async function addCourse(e) {
    e.preventDefault();
    await api.post('/courses', { class_id: Number(id), name: courseName });
    setCourseOpen(false);
    setCourseName('');
    reload();
  }

  // Students that are visible but not yet members of this class.
  const memberIds = new Set(members.map((m) => m.id));
  const candidates = allStudents.filter((s) => !memberIds.has(s.id));

  if (!cls) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <Link to="/classes" className="back">&larr; Classes</Link>
          <h1>{cls.name}</h1>
          <span className="muted">Year {cls.year}</span>
        </div>
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card__head">
            <h2>Students ({members.length})</h2>
            <button className="btn btn--small btn--primary" onClick={() => setAddOpen(true)}>
              Add student
            </button>
          </div>
          <table className="table">
            <thead>
              <tr><th>Name</th><th>CIS</th><th>Offset</th><th></th></tr>
            </thead>
            <tbody>
              {members.map((s) => (
                <tr key={s.id}>
                  <td>{s.lastname}, {s.firstname}</td>
                  <td className="mono">{s.cis_number}</td>
                  <td className="num">{s.deadline_offset_days > 0 ? `+${s.deadline_offset_days}d` : '-'}</td>
                  <td>
                    <button className="btn btn--small btn--danger" onClick={() => removeMember(s)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              {members.length === 0 && (
                <tr><td colSpan={4} className="muted">No students in this class.</td></tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="card">
          <div className="card__head">
            <h2>Courses ({courses.length})</h2>
            <button className="btn btn--small btn--primary" onClick={() => setCourseOpen(true)}>
              New course
            </button>
          </div>
          <ul className="list">
            {courses.map((co) => (
              <li key={co.id}>
                <Link to={`/courses/${co.id}`}>{co.name}</Link>
              </li>
            ))}
            {courses.length === 0 && <li className="muted">No courses yet.</li>}
          </ul>
        </section>
      </div>

      <Modal open={addOpen} title="Add a student" onClose={() => setAddOpen(false)}>
        <form onSubmit={addMember}>
          <label>
            Choose an existing student
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Select...</option>
              {candidates.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.lastname}, {s.firstname} ({s.cis_number})
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn--primary" disabled={!pick}>Add to class</button>
          <p className="muted small">
            Need a brand new student? Add them on the{' '}
            <Link to="/students">Students</Link> page, then enrol here.
          </p>
        </form>
      </Modal>

      <Modal open={courseOpen} title="New course" onClose={() => setCourseOpen(false)}>
        <form onSubmit={addCourse}>
          <label>
            Course name
            <input value={courseName} placeholder="e.g. L2 Coding Unit 1"
                   onChange={(e) => setCourseName(e.target.value)} required />
          </label>
          <button className="btn btn--primary">Create</button>
        </form>
      </Modal>
    </div>
  );
}
