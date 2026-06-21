/**
 * Coloured pill showing a submission status, with an optional overdue marker.
 */

import { statusClass } from '../utils/status';

/**
 * Renders a status badge.
 *
 * @param {{ status: string, overdue?: boolean }} props Status and overdue flag.
 * @returns {JSX.Element} Badge element.
 */
export default function StatusBadge({ status, overdue = false }) {
  return (
    <span className="badge-group">
      <span className={`badge ${statusClass(status)}`}>{status}</span>
      {overdue && <span className="badge badge--overdue">OVERDUE</span>}
    </span>
  );
}
