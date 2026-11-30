import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import { Alert, Button, FormError, TextField } from '../../components/ui';

export default function LoginPage() {
  const { user, login, sessionMessage } = useAuth();
  const config = useConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={user.mustChangePassword ? '/change-password' : '/'} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Please enter your username and password.');
      return;
    }
    setSubmitting(true);
    try {
      const signedIn = await login(username.trim(), password);
      const from = location.state?.from?.pathname;
      navigate(signedIn.mustChangePassword ? '/change-password' : from && from !== '/login' ? from : '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-700 via-primary-800 to-slate-900 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-2xl font-bold" aria-hidden="true">
            +
          </span>
          <h1 className="text-2xl font-semibold text-white">{config.hospitalName}</h1>
          <p className="mt-1 text-sm text-primary-100">Hospital Management System</p>
        </div>
        <div className="card p-6 sm:p-8">
          <h2 className="mb-1 text-lg font-semibold">Sign in</h2>
          <p className="mb-5 text-sm text-slate-500">Use the account provided by your administrator.</p>
          {sessionMessage && !error ? (
            <Alert variant="warning" className="mb-4">
              {sessionMessage}
            </Alert>
          ) : null}
          <FormError message={error} />
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <TextField label="Username or email" name="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
            <TextField label="Password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <Button type="submit" className="w-full" loading={submitting}>
              Sign in
            </Button>
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-primary-100/80">Academic demonstration system. Use fictional data only — not for real patient care.</p>
      </div>
    </div>
  );
}
