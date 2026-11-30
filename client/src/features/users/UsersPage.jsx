import { useState } from 'react';
import { KeyRound, Pencil, UserPlus } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { ActiveBadge, Badge, Button, ConfirmDialog, FilterBar, FormError, FormGrid, Modal, PageHeader, RemoteTable, SearchInput, SelectField, TextField } from '../../components/ui';
import { formatDateTime, fullName, humanize } from '../../utils/format';

const PASSWORD_HINT = 'At least 8 characters with a letter and a number. The user must change it at first sign-in.';

export default function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const roles = useFetch('/roles');
  const [filters, setFilters] = useState({ search: '', roleId: '', status: '' });
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(null); // {} new or user
  const [resetting, setResetting] = useState(null);
  const [toggling, setToggling] = useState(null);
  const form = useForm({ username: '', fullName: '', email: '', roleId: '', employeeId: '', password: '' });
  const resetForm = useForm({ newPassword: '' });
  const employees = useFetch(editing ? '/users/employee-options' : null, editing?.employeeId ? { includeEmployeeId: editing.employeeId } : undefined);
  const refresh = () => setReloadKey((k) => k + 1);
  const roleOptions = (roles.data || []).map((r) => ({ value: r.id, label: r.name }));

  const openEdit = (u) => {
    form.reset(u ? { username: u.username, fullName: u.fullName, email: u.email || '', roleId: u.roleId, employeeId: u.employeeId || '', password: '' } : { username: '', fullName: '', email: '', roleId: '', employeeId: '', password: '' });
    setEditing(u || {});
  };

  const onSubmit = form.submit(
    async (values) => {
      if (editing.id) {
        const { username, password, ...rest } = values;
        await api.put(`/users/${editing.id}`, rest);
        toast.success('User updated.');
      } else {
        await api.post('/users', values);
        toast.success(`User ${values.username} created.`);
      }
      setEditing(null);
      refresh();
    },
    {
      validate: (v) => {
        const e = {};
        if (!editing.id && !/^[a-z0-9._-]{3,50}$/i.test(v.username)) e.username = 'Use 3-50 letters, numbers, dots, dashes or underscores';
        if (!v.fullName.trim()) e.fullName = 'Full name is required';
        if (!v.roleId) e.roleId = 'Select a role';
        if (!editing.id && (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/[0-9]/.test(v.password))) e.password = 'At least 8 characters with a letter and a number';
        return e;
      },
    }
  );

  const onReset = resetForm.submit(
    async (values) => {
      await api.post(`/users/${resetting.id}/reset-password`, values);
      toast.success(`Temporary password set for ${resetting.username}.`);
      setResetting(null);
    },
    { validate: (v) => (v.newPassword.length >= 8 && /[A-Za-z]/.test(v.newPassword) && /[0-9]/.test(v.newPassword) ? {} : { newPassword: 'At least 8 characters with a letter and a number' }) }
  );

  return (
    <div>
      <PageHeader title="Users" subtitle="User accounts, roles and access" actions={<Button icon={UserPlus} onClick={() => openEdit(null)}>Add user</Button>} />
      <FilterBar>
        <SearchInput label="Search users" placeholder="Username, name or email" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} />
        <SelectField label="Role" name="roleId" placeholder="All roles" options={roleOptions} value={filters.roleId} onChange={(e) => setFilters((f) => ({ ...f, roleId: e.target.value }))} />
        <SelectField label="Status" name="status" placeholder="All" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} />
      </FilterBar>
      <RemoteTable
        path="/users"
        filters={filters}
        reloadKey={reloadKey}
        defaultSort={{ sortBy: 'username', sortDir: 'asc' }}
        emptyTitle="No users found"
        columns={[
          { key: 'username', header: 'Username', sortKey: 'username', render: (u) => <span className="font-mono text-sm">{u.username}{u.id === me.id ? <Badge tone="teal" className="ml-2">You</Badge> : null}</span> },
          { key: 'fullName', header: 'Name', sortKey: 'fullName', render: (u) => <span>{u.fullName}<span className="block text-xs text-slate-500">{u.email || ''}</span></span> },
          { key: 'role', header: 'Role', sortKey: 'role', render: (u) => u.roleName },
          { key: 'employee', header: 'Linked employee', render: (u) => (u.employeeNo ? `${u.employeeName} (${u.employeeNo})` : '—') },
          { key: 'lastLogin', header: 'Last sign-in', sortKey: 'lastLoginAt', render: (u) => formatDateTime(u.lastLoginAt) },
          { key: 'status', header: 'Status', render: (u) => <span className="flex flex-col items-start gap-1"><ActiveBadge active={u.isActive} />{u.mustChangePassword ? <Badge tone="yellow">Temp password</Badge> : null}</span> },
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            render: (u) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => openEdit(u)}>Edit</Button>
                <Button size="sm" variant="ghost" icon={KeyRound} onClick={() => { resetForm.reset({ newPassword: '' }); setResetting(u); }}>Reset password</Button>
                {u.id !== me.id ? <Button size="sm" variant="ghost" onClick={() => setToggling(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</Button> : null}
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit user ${editing.username}` : 'Add user'}
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="user-form" loading={form.submitting}>Save</Button></>}
      >
        <form id="user-form" onSubmit={onSubmit} noValidate>
          <FormError message={form.formError} />
          <FormGrid>
            <TextField label="Username" required maxLength={50} disabled={Boolean(editing?.id)} autoComplete="off" {...form.bind('username')} />
            <TextField label="Full name" required maxLength={150} {...form.bind('fullName')} />
            <TextField label="Email" type="email" maxLength={150} {...form.bind('email')} />
            <SelectField label="Role" required placeholder="Select role" options={roleOptions} disabled={editing?.id === me.id} hint={editing?.id === me.id ? 'You cannot change your own role.' : undefined} {...form.bind('roleId')} />
            <SelectField
              label="Linked employee"
              placeholder="Not linked"
              className="sm:col-span-2"
              hint="Doctors must be linked to their doctor profile to write clinical records."
              options={(employees.data || []).map((e) => ({ value: e.id, label: `${fullName(e.firstName, e.lastName)} — ${humanize(e.employeeType)} (${e.employeeNo})` }))}
              {...form.bind('employeeId')}
            />
            {!editing?.id ? <TextField label="Temporary password" type="password" required autoComplete="new-password" className="sm:col-span-2" hint={PASSWORD_HINT} {...form.bind('password')} /> : null}
          </FormGrid>
        </form>
      </Modal>

      <Modal
        open={Boolean(resetting)}
        onClose={() => setResetting(null)}
        title={`Reset password for ${resetting?.username || ''}`}
        description="All of the user's sessions will be signed out."
        footer={<><Button variant="secondary" onClick={() => setResetting(null)}>Cancel</Button><Button type="submit" form="reset-form" loading={resetForm.submitting}>Set temporary password</Button></>}
      >
        <form id="reset-form" onSubmit={onReset} noValidate>
          <FormError message={resetForm.formError} />
          <TextField label="New temporary password" type="password" required autoComplete="new-password" hint={PASSWORD_HINT} {...resetForm.bind('newPassword')} />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggling)}
        onClose={() => setToggling(null)}
        onConfirm={async () => {
          await api.patch(`/users/${toggling.id}/status`, { isActive: !toggling.isActive });
          toast.success(toggling.isActive ? 'User deactivated.' : 'User activated.');
          refresh();
        }}
        title={toggling?.isActive ? `Deactivate ${toggling?.username}?` : `Activate ${toggling?.username}?`}
        message={toggling?.isActive ? 'The user will be signed out and will not be able to sign in.' : 'The user will be able to sign in again.'}
        confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggling?.isActive ? 'danger' : 'primary'}
      />
    </div>
  );
}
