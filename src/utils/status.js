/**
 * Submission status values and the CSS class used to colour each badge.
 * Values mirror the database ENUM on student_assignments.status.
 */

/** Ordered list of valid statuses. */
export const STATUSES = [
  'SET',
  'HANDED IN 1',
  'RETURNED FOR RESUB',
  'HANDED IN 2',
  'COMPLETE',
  'INCOMPLETE',
];

/**
 * Maps a status to a CSS modifier class (see index.css .badge--*).
 *
 * @param {string} status A status value.
 * @returns {string} Modifier class name.
 */
export function statusClass(status) {
  switch (status) {
    case 'SET':                return 'badge--set';
    case 'HANDED IN 1':        return 'badge--handed1';
    case 'RETURNED FOR RESUB': return 'badge--returned';
    case 'HANDED IN 2':        return 'badge--handed2';
    case 'COMPLETE':           return 'badge--complete';
    case 'INCOMPLETE':         return 'badge--incomplete';
    default:                   return 'badge--set';
  }
}
