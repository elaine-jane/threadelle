import { Navigate } from 'react-router-dom';
import { HOME_PATHS, useAuth } from '../context/AuthContext';

// Only lets the right kind of user into a dashboard.
// Not signed in -> login page. Wrong role -> that user's own dashboard.
export default function RequireRole({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={HOME_PATHS[user.role] || '/login'} replace />;
  return children;
}
