/**
 * AccountSettings modal. Lets the signed-in teacher change their email or
 * password. Both actions require the current password for verification.
 */

import { useState } from 'react';
import Modal from './Modal';
import { useAuth } from '../auth/AuthContext';

/**
 * Renders the account-settings modal.
 *
 * @param {{ open: boolean, onClose: Function }} props
 * @returns {JSX.Element}
 */
export default function AccountSettings({ open, onClose }) {
  const { teacher, updateEmail, updatePassword } = useAuth();

  // Which panel is active.
  const [tab, setTab] = useState('email');

  // Email-change form state.
  const [emailForm, setEmailForm] = useState({ currentPassword: '', newEmail: '' });
  const [emailError, setEmailError]   = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');
  const [emailBusy, setEmailBusy]     = useState(false);

  // Password-change form state.
  const [pwForm, setPwForm]       = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwError, setPwError]     = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwBusy, setPwBusy]       = useState(false);

  /** Resets all form state when the modal is closed. */
  function handleClose() {
    setTab('email');
    setEmailForm({ currentPassword: '', newEmail: '' });
    setEmailError('');
    setEmailSuccess('');
    setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
    setPwError('');
    setPwSuccess('');
    onClose();
  }

  /**
   * Submits the email-change request.
   *
   * @param {React.FormEvent} e
   */
  async function handleEmailSubmit(e) {
    e.preventDefault();
    setEmailError('');
    setEmailSuccess('');

    if (!emailForm.newEmail) {
      setEmailError('Please enter a new email address.');
      return;
    }
    if (emailForm.newEmail === teacher?.email) {
      setEmailError('The new email is the same as your current email.');
      return;
    }

    setEmailBusy(true);
    try {
      await updateEmail(emailForm.currentPassword, emailForm.newEmail);
      setEmailSuccess('Email updated successfully.');
      setEmailForm({ currentPassword: '', newEmail: '' });
    } catch (err) {
      setEmailError(err?.response?.data?.error ?? 'Something went wrong. Please try again.');
    } finally {
      setEmailBusy(false);
    }
  }

  /**
   * Submits the password-change request.
   *
   * @param {React.FormEvent} e
   */
  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (pwForm.newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirm) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwBusy(true);
    try {
      await updatePassword(pwForm.currentPassword, pwForm.newPassword);
      setPwSuccess('Password updated. Other sessions have been signed out.');
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setPwError(err?.response?.data?.error ?? 'Something went wrong. Please try again.');
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <Modal open={open} title="Account settings" onClose={handleClose}>
      <div className="acct-tabs">
        <button
          className={`acct-tab ${tab === 'email' ? 'acct-tab--active' : ''}`}
          onClick={() => setTab('email')}
          type="button"
        >
          Change email
        </button>
        <button
          className={`acct-tab ${tab === 'password' ? 'acct-tab--active' : ''}`}
          onClick={() => setTab('password')}
          type="button"
        >
          Change password
        </button>
      </div>

      {tab === 'email' && (
        <form onSubmit={handleEmailSubmit}>
          <p className="muted small" style={{ marginTop: 0 }}>
            Current email: <strong>{teacher?.email}</strong>
          </p>

          <label>
            New email address
            <input
              type="email"
              required
              value={emailForm.newEmail}
              onChange={(e) => setEmailForm((f) => ({ ...f, newEmail: e.target.value }))}
              autoComplete="email"
            />
          </label>

          <label>
            Current password
            <input
              type="password"
              required
              value={emailForm.currentPassword}
              onChange={(e) => setEmailForm((f) => ({ ...f, currentPassword: e.target.value }))}
              autoComplete="current-password"
            />
          </label>

          {emailError   && <p className="form-error">{emailError}</p>}
          {emailSuccess && <p style={{ color: 'var(--good)', fontSize: '0.9rem' }}>{emailSuccess}</p>}

          <button className="btn btn--primary btn--block" type="submit" disabled={emailBusy}>
            {emailBusy ? 'Saving...' : 'Update email'}
          </button>
        </form>
      )}

      {tab === 'password' && (
        <form onSubmit={handlePasswordSubmit}>
          <label>
            Current password
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
              autoComplete="current-password"
            />
          </label>

          <label>
            New password
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
              autoComplete="new-password"
            />
          </label>

          <label>
            Confirm new password
            <input
              type="password"
              required
              value={pwForm.confirm}
              onChange={(e) => setPwForm((f) => ({ ...f, confirm: e.target.value }))}
              autoComplete="new-password"
            />
          </label>

          {pwError   && <p className="form-error">{pwError}</p>}
          {pwSuccess && <p style={{ color: 'var(--good)', fontSize: '0.9rem' }}>{pwSuccess}</p>}

          <button className="btn btn--primary btn--block" type="submit" disabled={pwBusy}>
            {pwBusy ? 'Saving...' : 'Update password'}
          </button>
        </form>
      )}
    </Modal>
  );
}
