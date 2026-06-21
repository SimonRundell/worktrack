/**
 * Login and registration page. Toggles between signing in and creating a new
 * teacher account.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

/**
 * Renders the authentication screen.
 *
 * @returns {JSX.Element} Login page element.
 */
export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    firstname: '', lastname: '', email: '', password: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  /**
   * Updates a single form field.
   *
   * @param {string} key   Field name.
   * @param {string} value New value.
   */
  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  /**
   * Submits the login or registration request.
   *
   * @param {React.FormEvent} e Form submit event.
   */
  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register(form);
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <h1>WorkTrack</h1>
        <p className="auth__sub">Student assignment tracking</p>

        <form onSubmit={onSubmit}>
          {mode === 'register' && (
            <div className="grid-2">
              <label>
                First name
                <input value={form.firstname}
                       onChange={(e) => set('firstname', e.target.value)} required />
              </label>
              <label>
                Last name
                <input value={form.lastname}
                       onChange={(e) => set('lastname', e.target.value)} required />
              </label>
            </div>
          )}
          <label>
            Email
            <input type="email" value={form.email}
                   onChange={(e) => set('email', e.target.value)} required />
          </label>
          <label>
            Password
            <input type="password" value={form.password}
                   onChange={(e) => set('password', e.target.value)} required />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button className="btn btn--primary btn--block" disabled={busy}>
            {busy ? 'Please wait...' : (mode === 'login' ? 'Sign in' : 'Create account')}
          </button>
        </form>

        <p className="auth__toggle">
          {mode === 'login' ? 'No account yet?' : 'Already registered?'}{' '}
          <button className="link-btn"
                  onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'Register' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
