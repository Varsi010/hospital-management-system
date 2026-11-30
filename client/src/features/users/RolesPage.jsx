import { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { Alert, Button, Card, ErrorState, PageHeader, PageLoader } from '../../components/ui';

/** Role list + permission matrix editor. Permissions are enforced by the API. */
export default function RolesPage() {
  const toast = useToast();
  const roles = useFetch('/roles');
  const permissions = useFetch('/roles/permissions');
  const [selectedId, setSelectedId] = useState(null);
  const [checked, setChecked] = useState(new Set());
  const [saving, setSaving] = useState(false);

  const selected = (roles.data || []).find((r) => r.id === selectedId) || (roles.data || [])[0];

  useEffect(() => {
    if (selected) setChecked(new Set(selected.permissions));
  }, [selected?.id, roles.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const grouped = useMemo(() => {
    const out = {};
    (permissions.data || []).forEach((p) => {
      (out[p.module] = out[p.module] || []).push(p);
    });
    return out;
  }, [permissions.data]);

  if ((roles.loading && !roles.data) || (permissions.loading && !permissions.data)) return <PageLoader />;
  if (roles.error || permissions.error) return <div className="card"><ErrorState error={roles.error || permissions.error} onRetry={() => { roles.reload(); permissions.reload(); }} /></div>;
  if (!selected) return null;

  const dirty = selected.permissions.length !== checked.size || selected.permissions.some((p) => !checked.has(p));

  const toggle = (code) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/roles/${selected.id}/permissions`, { permissions: [...checked] });
      toast.success(`Permissions updated for ${selected.name}.`);
      roles.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Roles & permissions" subtitle="Role-based access control. Changes apply immediately to all users with the role." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Card title="Roles" bodyClassName="p-2">
          <ul className="space-y-1">
            {roles.data.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${selected.id === r.id ? 'bg-primary-50 font-medium text-primary-800' : 'text-slate-700 hover:bg-slate-50'}`}
                  aria-current={selected.id === r.id}
                >
                  <span className="flex items-center gap-2">{r.locked ? <Lock className="h-3.5 w-3.5" aria-label="Locked" /> : null}{r.name}</span>
                  <span className="text-xs text-slate-500">{r.userCount} user{r.userCount === 1 ? '' : 's'}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <div className="lg:col-span-3">
          <Card
            title={`${selected.name} — ${checked.size} permissions`}
            actions={!selected.locked ? <><Button variant="secondary" size="sm" disabled={!dirty} onClick={() => setChecked(new Set(selected.permissions))}>Undo changes</Button><Button size="sm" disabled={!dirty} loading={saving} onClick={save}>Save permissions</Button></> : null}
          >
            <p className="mb-4 text-sm text-slate-600">{selected.description}</p>
            {selected.locked ? <Alert variant="info" className="mb-4">The Administrator role is locked to prevent accidental lock-out. Its permissions are managed by the seed configuration.</Alert> : null}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {Object.entries(grouped).map(([module, list]) => (
                <fieldset key={module}>
                  <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{module}</legend>
                  <div className="space-y-2">
                    {list.map((p) => (
                      <label key={p.code} className="flex items-start gap-2 text-sm">
                        <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-600" checked={checked.has(p.code)} disabled={selected.locked} onChange={() => toggle(p.code)} />
                        <span>
                          <span className="text-slate-800">{p.description}</span>
                          <span className="block font-mono text-xs text-slate-400">{p.code}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
