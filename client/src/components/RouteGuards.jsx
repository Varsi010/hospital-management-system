import { Navigate, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { EmptyState, PageLoader } from './ui';

/** Requires a signed-in user; forces a password change when required. */
export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <PageLoader label="Checking your session..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.mustChangePassword && location.pathname !== '/change-password') return <Navigate to="/change-password" replace />;
  return children;
}

export function Forbidden() {
  return (
    <div className="card">
      <EmptyState icon={ShieldCheck} title="You do not have access to this page" message="Your role does not include permission for this module. Contact an administrator if you need access." />
    </div>
  );
}

/** Renders children only if the user has `perm` (or any of `anyPerm`). */
export function RequirePermission({ perm, anyPerm, children }) {
  const { can, canAny } = useAuth();
  const allowed = perm ? can(perm) : anyPerm ? canAny(anyPerm) : true;
  return allowed ? children : <Forbidden />;
}
