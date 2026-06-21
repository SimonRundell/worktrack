/**
 * Dashboard. For each course, shows every set assessment with a count of
 * students in each status and how many are overdue. Filterable by class.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { toUk } from '../utils/date';

/**
 * Renders the progress dashboard.
 *
 * @returns {JSX.Element} Dashboard element.
 */
export default function Dashboard() {
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [loading, setLoading] = useState(true);

  // Load class list once (for the filter).
  useEffect(() => {
    api.get('/classes').then((res) => setClasses(res.data)).catch(() => {});
  }, []);

  // Load (and reload) the dashboard whenever the class filter changes.
  useEffect(() => {
    setLoading(true);
    const url = classId ? `/dashboard?class_id=${classId}` : '/dashboard';
    api.get(url)
      .then((res) => setCourses(res.data))
      .finally(() => setLoading(false));
  }, [classId]);

  return (
    <div>
      <div className="page-head">
        <h1>Dashboard</h1>
        <select value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name} (Yr {c.year})</option>
          ))}
        </select>
      </div>

      {loading && <p>Loading...</p>}

      {!loading && courses.length === 0 && (
        <div className="empty">
          <p>No assessments have been set yet.</p>
          <p>Create a class, add students, then set an assessment to start tracking.</p>
        </div>
      )}

      {courses.map((course) => (
        <section key={course.course_id} className="card">
          <div className="card__head">
            <h2>{course.course_name}</h2>
            <span className="muted">{course.class_name} - Year {course.class_year}</span>
          </div>

          <table className="table">
            <thead>
              <tr>
                <th>Assessment</th>
                <th>Set</th>
                <th>Deadline</th>
                <th>Set</th>
                <th>Handed in 1</th>
                <th>Resub</th>
                <th>Handed in 2</th>
                <th>Complete</th>
                <th>Incomplete</th>
                <th>Overdue</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {course.assignments.map((a) => (
                <tr key={a.assignment_id}>
                  <td>{a.assessment_name}</td>
                  <td>{toUk(a.date_set)}</td>
                  <td>{toUk(a.base_deadline)}</td>
                  <td className="num">{a.counts['SET']}</td>
                  <td className="num">{a.counts['HANDED IN 1']}</td>
                  <td className="num">{a.counts['RETURNED FOR RESUB']}</td>
                  <td className="num">{a.counts['HANDED IN 2']}</td>
                  <td className="num num--good">{a.counts['COMPLETE']}</td>
                  <td className="num">{a.counts['INCOMPLETE']}</td>
                  <td className={`num ${a.overdue > 0 ? 'num--bad' : ''}`}>{a.overdue}</td>
                  <td>
                    <Link className="btn btn--small" to={`/tracking/${a.assignment_id}`}>
                      Track
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
