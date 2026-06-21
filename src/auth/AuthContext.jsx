/**
 * Authentication context. Holds the current teacher and exposes login,
 * register and logout. The session token lives in localStorage (see client.js).
 */

import { createContext, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from '../api/client';

/** @type {React.Context<any>} */
const AuthContext = createContext(null);

/**
 * Provides authentication state to the component tree.
 *
 * @param {{ children: React.ReactNode }} props Component children.
 * @returns {JSX.Element} Provider element.
 */
export function AuthProvider({ children }) {
  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount, if a token exists, confirm it and load the profile.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then((res) => setTeacher(res.data.teacher))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  }, []);

  /**
   * Logs in and stores the session token.
   *
   * @param {string} email    Teacher email.
   * @param {string} password Teacher password.
   * @returns {Promise<void>}
   */
  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setTeacher(res.data.teacher);
  }

  /**
   * Registers a new teacher and logs them in.
   *
   * @param {object} payload firstname, lastname, email, password.
   * @returns {Promise<void>}
   */
  async function register(payload) {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setTeacher(res.data.teacher);
  }

  /**
   * Changes the signed-in teacher's email. Requires current password for verification.
   *
   * @param {string} currentPassword The teacher's existing password.
   * @param {string} newEmail        The desired new email address.
   * @returns {Promise<void>}
   */
  async function updateEmail(currentPassword, newEmail) {
    const res = await api.post('/auth/update-email', {
      current_password: currentPassword,
      new_email: newEmail,
    });
    setTeacher(res.data.teacher);
  }

  /**
   * Changes the signed-in teacher's password. Requires current password for verification.
   * All other active sessions are revoked after a successful change.
   *
   * @param {string} currentPassword The teacher's existing password.
   * @param {string} newPassword     The desired new password (min 6 chars).
   * @returns {Promise<void>}
   */
  async function updatePassword(currentPassword, newPassword) {
    await api.post('/auth/update-password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
  }

  /**
   * Logs out, clearing the server session and local token.
   *
   * @returns {Promise<void>}
   */
  async function logout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout.
    }
    localStorage.removeItem(TOKEN_KEY);
    setTeacher(null);
  }

  return (
    <AuthContext.Provider value={{ teacher, loading, login, register, logout, updateEmail, updatePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook for consuming the auth context.
 *
 * @returns {{ teacher: object|null, loading: boolean, login: Function, register: Function, logout: Function, updateEmail: Function, updatePassword: Function }}
 */
export function useAuth() {
  return useContext(AuthContext);
}
