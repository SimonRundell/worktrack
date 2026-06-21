/**
 * Route guard. Redirects to the login page when no teacher is authenticated.
 */

import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

/**
 * Renders children only when a teacher is logged in.
 *
 * @param {{ children: React.ReactNode }} props Protected content.
 * @returns {JSX.Element} The children or a redirect.
 */
export default function ProtectedRoute({ children }) {
  const { teacher, loading } = useAuth();

  if (loading) {
    return <div className="centered">Loading...</div>;
  }
  if (!teacher) {
    return <Navigate to="/login" replace />;
  }
  return children;
}
