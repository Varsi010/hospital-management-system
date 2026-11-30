import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { Button, Card, FormError, FormGrid, Modal, RemoteTable, TextAreaField, TextField } from '../../components/ui';
import { formatDateTime, toInputDateTime } from '../../utils/format';

const EMPTY = { temperature: '', pulse: '', bpSystolic: '', bpDiastolic: '', respiratoryRate: '', spo2: '', notes: '', recordedAt: '' };

/** Nursing observations (vital signs + notes) for a patient or an admission. */
export default function NursingNotesPanel({ patientId, admissionId }) {
  const { can } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const form = useForm(EMPTY);

  const openForm = () => {
    form.reset({ ...EMPTY, recordedAt: toInputDateTime(new Date()) });
    setOpen(true);
  };

  const onSubmit = form.submit(
    async (values) => {
      await api.post('/nursing-notes', { ...values, patientId, admissionId: admissionId || null });
      toast.success('Observation recorded.');
      setOpen(false);
      setReloadKey((k) => k + 1);
    },
    { validate: (v) => (v.notes.trim() ? {} : { notes: 'Observation notes are required' }) }
  );

  const vitals = (n) =>
    [
      n.temperature != null && `T ${n.temperature}°C`,
      n.pulse != null && `P ${n.pulse}`,
      n.bpSystolic != null && `BP ${n.bpSystolic}/${n.bpDiastolic ?? '?'}`,
      n.respiratoryRate != null && `RR ${n.respiratoryRate}`,
      n.spo2 != null && `SpO₂ ${n.spo2}%`,
    ]
      .filter(Boolean)
      .join(' · ') || '—';

  return (
    <Card
      title="Nursing observations"
      bodyClassName="p-0"
      actions={can('nursing_notes.create') ? <Button size="sm" icon={Plus} onClick={openForm}>Record observation</Button> : null}
    >
      <RemoteTable
        path="/nursing-notes"
        filters={admissionId ? { admissionId } : { patientId }}
        reloadKey={reloadKey}
        pageSize={10}
        emptyTitle="No observations recorded"
        columns={[
          { key: 'recordedAt', header: 'Recorded', sortKey: 'recordedAt', render: (n) => formatDateTime(n.recordedAt) },
          { key: 'vitals', header: 'Vital signs', render: vitals },
          { key: 'notes', header: 'Notes', render: (n) => <span className="whitespace-pre-line">{n.notes}</span> },
          { key: 'by', header: 'By', render: (n) => n.recordedByName || '—' },
        ]}
      />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Record nursing observation"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" form="nursing-form" loading={form.submitting}>Save observation</Button>
          </>
        }
      >
        <form id="nursing-form" onSubmit={onSubmit} noValidate>
          <FormError message={form.formError} />
          <FormGrid cols={3}>
            <TextField label="Temperature (°C)" type="number" step="0.1" min="30" max="45" {...form.bind('temperature')} />
            <TextField label="Pulse (bpm)" type="number" min="20" max="250" {...form.bind('pulse')} />
            <TextField label="SpO₂ (%)" type="number" min="50" max="100" {...form.bind('spo2')} />
            <TextField label="BP systolic" type="number" min="50" max="260" {...form.bind('bpSystolic')} />
            <TextField label="BP diastolic" type="number" min="30" max="160" {...form.bind('bpDiastolic')} />
            <TextField label="Respiratory rate" type="number" min="5" max="80" {...form.bind('respiratoryRate')} />
            <TextField label="Recorded at" type="datetime-local" {...form.bind('recordedAt')} />
            <TextAreaField label="Observation notes" required rows={3} className="sm:col-span-2 lg:col-span-3" maxLength={5000} {...form.bind('notes')} />
          </FormGrid>
        </form>
      </Modal>
    </Card>
  );
}
