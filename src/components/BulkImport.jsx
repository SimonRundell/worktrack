/**
 * BulkImport modal. Parses a CSV file (CIS number, Firstname, Lastname) and
 * bulk-enrols the students into a selected class.
 */

import { useRef, useState } from 'react';
import Modal from './Modal';
import api from '../api/client';

/**
 * Parses a CSV text string into student row objects.
 * Skips blank lines and any row whose first cell looks like a column header
 * (i.e. contains no digit at all).
 *
 * @param {string} text Raw CSV text.
 * @returns {{ cis_number: string, firstname: string, lastname: string }[]}
 */
function parseCSV(text) {
  const rows = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    // Basic CSV split — handle optional double-quoting per field.
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, '').trim());
    const [cis = '', firstname = '', lastname = ''] = cols;

    // Skip if the first cell is clearly a text header (no digits at all).
    if (!/\d/.test(cis) && /^[a-z\s_#-]+$/i.test(cis)) continue;

    rows.push({ cis_number: cis, firstname, lastname });
  }
  return rows;
}

/**
 * Bulk-import modal component.
 *
 * @param {{ open: boolean, onClose: Function, classes: object[], onDone: Function }} props
 * @returns {JSX.Element}
 */
export default function BulkImport({ open, onClose, classes, onDone }) {
  const fileRef  = useRef(null);

  const [classId,  setClassId]  = useState('');
  const [preview,  setPreview]  = useState(null);   // parsed rows before submit
  const [results,  setResults]  = useState(null);   // per-row results after submit
  const [parseErr, setParseErr] = useState('');
  const [submitErr, setSubmitErr] = useState('');
  const [busy,     setBusy]     = useState(false);

  /** Full reset when the modal closes. */
  function handleClose() {
    setClassId('');
    setPreview(null);
    setResults(null);
    setParseErr('');
    setSubmitErr('');
    if (fileRef.current) fileRef.current.value = '';
    onClose();
  }

  /** Parse the chosen CSV file and show a preview. */
  function handleFile(e) {
    const file = e.target.files[0];
    setPreview(null);
    setParseErr('');
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const rows = parseCSV(ev.target.result);
      if (rows.length === 0) {
        setParseErr('No valid data rows found. Check the file has CIS, Firstname, Lastname columns.');
      } else {
        setPreview(rows);
      }
    };
    reader.readAsText(file);
  }

  /** Send parsed rows to the API. */
  async function handleImport() {
    setSubmitErr('');
    if (!classId) { setSubmitErr('Please select a class first.'); return; }
    if (!preview?.length) { setSubmitErr('No rows to import.'); return; }

    setBusy(true);
    try {
      const res = await api.post('/students/import', {
        class_id: Number(classId),
        rows: preview,
      });
      setResults(res.data.results);
      setPreview(null);
      onDone();
    } catch (err) {
      setSubmitErr(err?.response?.data?.error ?? 'Import failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  /** Summary counts for the results screen. */
  function counts(res) {
    return res.reduce(
      (acc, r) => {
        acc[r.status] = (acc[r.status] ?? 0) + 1;
        return acc;
      },
      {},
    );
  }

  return (
    <Modal open={open} title="Bulk import students" onClose={handleClose} wide>

      {/* ---- Results screen ---- */}
      {results && (() => {
        const c = counts(results);
        return (
          <>
            <div className="import-summary">
              {c.created  ? <span className="import-pill import-pill--ok">{c.created} created</span>  : null}
              {c.enrolled ? <span className="import-pill import-pill--info">{c.enrolled} already existed, enrolled</span> : null}
              {c.error    ? <span className="import-pill import-pill--err">{c.error} error{c.error > 1 ? 's' : ''}</span> : null}
            </div>
            <table className="table import-results">
              <thead>
                <tr><th>CIS</th><th>Name</th><th>Result</th></tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i} className={r.status === 'error' ? 'row--overdue' : ''}>
                    <td className="mono">{r.cis_number}</td>
                    <td>{r.name}</td>
                    <td>
                      {r.status === 'created'  && <span className="import-pill import-pill--ok">Created</span>}
                      {r.status === 'enrolled' && <span className="import-pill import-pill--info">Enrolled</span>}
                      {r.status === 'error'    && <span className="import-pill import-pill--err">{r.message ?? 'Error'}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: '1rem', textAlign: 'right' }}>
              <button className="btn btn--primary" onClick={handleClose}>Done</button>
            </div>
          </>
        );
      })()}

      {/* ---- Upload form ---- */}
      {!results && (
        <>
          <div className="grid-2" style={{ marginBottom: '1rem' }}>
            <label style={{ margin: 0 }}>
              Target class
              <select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">-- select class --</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>

            <label style={{ margin: 0 }}>
              CSV file <span className="muted small">(CIS, Firstname, Lastname)</span>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv,text/plain"
                onChange={handleFile}
                style={{ paddingTop: '0.4rem' }}
              />
            </label>
          </div>

          {parseErr && <p className="form-error">{parseErr}</p>}

          {/* ---- Preview table ---- */}
          {preview && (
            <>
              <p className="muted small" style={{ margin: '0 0 0.5rem' }}>
                {preview.length} row{preview.length !== 1 ? 's' : ''} ready to import
              </p>
              <div className="import-scroll">
                <table className="table">
                  <thead>
                    <tr><th>CIS number</th><th>Firstname</th><th>Lastname</th></tr>
                  </thead>
                  <tbody>
                    {preview.map((r, i) => (
                      <tr key={i}>
                        <td className="mono">{r.cis_number}</td>
                        <td>{r.firstname}</td>
                        <td>{r.lastname}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {submitErr && <p className="form-error" style={{ marginTop: '0.75rem' }}>{submitErr}</p>}

          <div style={{ marginTop: '1.1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button className="btn" onClick={handleClose} type="button">Cancel</button>
            <button
              className="btn btn--primary"
              onClick={handleImport}
              disabled={busy || !preview?.length}
              type="button"
            >
              {busy ? 'Importing...' : `Import${preview ? ` ${preview.length} students` : ''}`}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
