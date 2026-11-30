import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { api } from '../../services/api';
import { Alert, Button, FormError, TextField } from '../../components/ui';

export default function ChangePasswordPage() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const form = useForm({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const validate = (v) => {
    const e = {};
    if (!v.currentPassword) e.currentPassword = 'Current password is required';
    if (v.newPassword.length < 8) e.newPassword = 'Password must be at least 8 characters';
    else if (!/[A-Za-z]/.test(v.newPassword) || !/[0-9]/.test(v.newPassword)) e.newPassword = 'Use at least one letter and one number';
    if (v.newPassword !== v.confirmPassword) e.confirmPassword = 'Passwords do not match';
    return e;
  };

  const onSubmit = form.submit(
    async (values) => {
      const res = await api.post('/auth/change-password', values);
      setUser(res.data.user);
      toast.success('Your password has been changed.');
      navigate('/', { replace: true });
    },
    { validate }
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <h1 className="text-xl font-semibold">Change password</h1>
        <p className="mb-5 mt-1 text-sm text-slate-500">Signed in as {user?.fullName}</p>
        {user?.mustChangePassword ? (
          <Alert variant="warning" className="mb-4">
            You are using a temporary password. Please choose a new password to continue.
          </Alert>
        ) : null}
        <FormError message={form.formError} />
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <TextField label="Current password" type="password" autoComplete="current-password" required {...form.bind('currentPassword')} />
          <TextField label="New password" type="password" autoComplete="new-password" required hint="At least 8 characters with a letter and a number." {...form.bind('newPassword')} />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" required {...form.bind('confirmPassword')} />
          <Button type="submit" className="w-full" loading={form.submitting}>
            Update password
          </Button>
        </form>
        <div className="mt-5 flex justify-between text-sm">
          {user?.mustChangePassword ? (
            <button type="button" className="link" onClick={() => logout().then(() => navigate('/login'))}>
              Sign out
            </button>
          ) : (
            <Link to="/" className="link">
              Back to dashboard
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
