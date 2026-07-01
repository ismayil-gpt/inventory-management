import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner } from './ui.jsx';

/** Gate a route behind auth and (optionally) specific roles. */
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading)
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        <Spinner className="text-brand-500" />
      </div>
    );

  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-24 text-center">
        <div className="text-4xl">🔒</div>
        <h2 className="mt-3 text-xl font-semibold text-slate-700">Access denied</h2>
        <p className="mt-1 text-sm text-slate-500">
          Your role ({user.role}) doesn’t have permission to view this page.
        </p>
      </div>
    );
  }

  return children;
}
