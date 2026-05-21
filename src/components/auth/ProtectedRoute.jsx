// src/components/auth/ProtectedRoute.jsx
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export function CustomerRoute({ children }) {
  const { user, userType, loading, accountData, registrationData } = useAuth();
  if (loading) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}><div className="spinner" /></div>;
  if (!user) return <Navigate to="/" replace />;
  if (userType === 'staff') return <Navigate to="/staff/dashboard" replace />;
  return children;
}

export function StaffRoute({ children, requiredRole }) {
  const { user, userType, staffData, loading, isAdmin, isManager } = useAuth();
  if (loading) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}><div className="spinner" /></div>;
  if (!user) return <Navigate to="/" replace />;
  if (userType !== 'staff') return <Navigate to="/dashboard" replace />;
  if (requiredRole === 'admin' && !isAdmin) return <Navigate to="/staff/dashboard" replace />;
  if (requiredRole === 'manager' && !isManager) return <Navigate to="/staff/dashboard" replace />;
  return children;
}

export function PublicRoute({ children }) {
  const { user, userType, loading } = useAuth();
  if (loading) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)' }}><div className="spinner" /></div>;
  if (user) {
    if (userType === 'staff') return <Navigate to="/staff/dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
