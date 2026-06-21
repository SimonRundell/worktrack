/**
 * Date helpers. The API stores and returns MySQL datetimes ("YYYY-MM-DD HH:MM:SS").
 * The UI displays UK format (dd/MM/yyyy HH:MM) and edits via <input type="datetime-local">.
 */

/**
 * Formats a MySQL datetime string as UK display text.
 *
 * @param {string|null|undefined} value MySQL datetime or null.
 * @returns {string} dd/MM/yyyy HH:MM, or an em-free dash when empty.
 */
export function toUk(value) {
  if (!value) {
    return '-';
  }
  const d = parseMysql(value);
  if (!d) {
    return '-';
  }
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ` +
         `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Converts a MySQL datetime string to a value for an <input type="datetime-local">.
 *
 * @param {string|null|undefined} value MySQL datetime or null.
 * @returns {string} "YYYY-MM-DDTHH:MM" or empty string.
 */
export function toInput(value) {
  const d = parseMysql(value);
  if (!d) {
    return '';
  }
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
         `T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Converts an <input type="datetime-local"> value back to a MySQL datetime.
 *
 * @param {string} value "YYYY-MM-DDTHH:MM" (may be empty).
 * @returns {string|null} "YYYY-MM-DD HH:MM:00" or null when empty.
 */
export function fromInput(value) {
  if (!value) {
    return null;
  }
  return value.replace('T', ' ') + ':00';
}

/**
 * Parses a MySQL datetime string into a local Date.
 *
 * @param {string} value MySQL datetime.
 * @returns {Date|null} Parsed date or null when unparseable.
 */
function parseMysql(value) {
  if (!value) {
    return null;
  }
  // Treat the stored value as local time (matches the server's timezone).
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!m) {
    const fallback = new Date(value);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  return new Date(
    Number(m[1]), Number(m[2]) - 1, Number(m[3]),
    Number(m[4]), Number(m[5]), Number(m[6] || 0),
  );
}
