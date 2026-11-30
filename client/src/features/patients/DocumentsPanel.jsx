import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { Button, Card, ConfirmDialog, DataTable, FormError, Modal, TextField } from '../../components/ui';
import { fileSize, formatDateTime } from '../../utils/format';

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png'];

/** Private patient documents: upload (PDF/JPG/PNG), download and delete. */
export default function DocumentsPanel({ patientId }) {
  const { can } = useAuth();
  const config = useConfig();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(`/patients/${patientId}/documents`);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const inputRef = useRef(null);

  const resetUpload = () => {
    setFile(null);
    setDescription('');
    setUploadError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const upload = async (e) => {
    e.preventDefault();
    setUploadError(null);
    if (!file) return setUploadError('Please choose a file.');
    if (!ALLOWED.includes(file.type)) return setUploadError('Only PDF, JPG and PNG files are allowed.');
    if (file.size > config.maxUploadMb * 1024 * 1024) return setUploadError(`File is too large (max ${config.maxUploadMb} MB).`);
    const body = new FormData();
    body.append('file', file);
    if (description) body.append('description', description);
    setUploading(true);
    try {
      await api.post(`/patients/${patientId}/documents`, body);
      toast.success('Document uploaded.');
      setOpen(false);
      resetUpload();
      reload();
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
    }
    return undefined;
  };

  const download = async (doc) => {
    try {
      await api.download(`/patients/${patientId}/documents/${doc.id}/download`, doc.originalName);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const remove = async () => {
    await api.delete(`/patients/${patientId}/documents/${toDelete.id}`);
    toast.success('Document deleted.');
    reload();
  };

  return (
    <Card
      title="Documents"
      bodyClassName="p-0"
      actions={can('patient_documents.manage') ? <Button size="sm" icon={Upload} onClick={() => setOpen(true)}>Upload</Button> : null}
    >
      <DataTable
        rows={data || []}
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No documents uploaded"
        emptyMessage={`Upload PDF, JPG or PNG files up to ${config.maxUploadMb} MB.`}
        columns={[
          { key: 'originalName', header: 'File', render: (d) => <span className="font-medium text-slate-900">{d.originalName}</span> },
          { key: 'description', header: 'Description', render: (d) => d.description || '—' },
          { key: 'size', header: 'Size', render: (d) => fileSize(d.sizeBytes) },
          { key: 'createdAt', header: 'Uploaded', render: (d) => `${formatDateTime(d.createdAt)}${d.uploadedByName ? ` · ${d.uploadedByName}` : ''}` },
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            render: (d) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" icon={Download} onClick={() => download(d)} aria-label={`Download ${d.originalName}`}>
                  Download
                </Button>
                {can('patient_documents.manage') ? (
                  <Button size="sm" variant="ghost" icon={Trash2} className="text-red-600" onClick={() => setToDelete(d)} aria-label={`Delete ${d.originalName}`} />
                ) : null}
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          resetUpload();
        }}
        title="Upload document"
        description={`PDF, JPG or PNG, maximum ${config.maxUploadMb} MB. Files are stored privately.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setOpen(false); resetUpload(); }}>
              Cancel
            </Button>
            <Button type="submit" form="upload-form" loading={uploading} icon={Upload}>
              Upload
            </Button>
          </>
        }
      >
        <form id="upload-form" onSubmit={upload} className="space-y-4" noValidate>
          <FormError message={uploadError} />
          <div>
            <label htmlFor="document-file" className="label">
              File <span className="text-red-600">*</span>
            </label>
            <input
              ref={inputRef}
              id="document-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-primary-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary-700 hover:file:bg-primary-100"
            />
          </div>
          <TextField label="Description" name="doc-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} placeholder="e.g. Previous discharge summary" />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        title="Delete document?"
        message={`"${toDelete?.originalName}" will be permanently deleted.`}
        confirmLabel="Delete"
      />
    </Card>
  );
}
