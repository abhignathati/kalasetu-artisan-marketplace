import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export default function RoleBasedRoute({ children, allowedRoles = [] }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return null; // Handled by outer ProtectedRoute
  }

  if (!user || !allowedRoles.includes(role)) {
    // Redirect to respective dashboard if user is logged in with different role
    if (role === 'artisan') {
      return <Navigate to="/artisan/dashboard" replace />;
    }
    if (role === 'admin') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    if (role === 'buyer') {
      return <Navigate to="/buyer/dashboard" replace />;
    }
    return <Navigate to="/" replace />;
  }

  return children;
}
