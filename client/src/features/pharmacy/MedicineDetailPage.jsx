import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus as PackagePlus, Pencil, Settings as SlidersHorizontal } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { ActiveBadge, Alert, Badge, Button, Card, DataTable, DetailList, ErrorState, FormError, FormGrid, Modal, PageHeader, PageLoader, SelectField, TextField } from '../../components/ui';
import { addDays, formatDate, formatDateTime, formatMoney, humanize, todayStr } from '../../utils/format';
import MedicineFormModal from './MedicineFormModal';

export default function MedicineDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const { data: m, loading, error, reload, setData } = useFetch(`/pharmacy/medicines/${id}`);
  const [modal, setModal] = useState(null); // 'edit' | 'stockIn' | 'adjust'
  const stockIn = useForm({ batchNo: '', expiryDate: '', quantity: '', costPrice: '', supplier: '', notes: '' });
  const adjust = useForm({ batchId: '', adjustmentType: 'ADJUSTMENT_OUT', quantity: '', reason: '' });

  if (loading && !m) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!m) return null;

  const manage = can('pharmacy.manage');
  const today = todayStr();

  const submitStockIn = stockIn.submit(
    async (values) => {
      const res = await api.post(`/pharmacy/medicines/${id}/stock-in`, values);
      setData(res.data);
      setModal(null);
      toast.success('Stock received.');
    },
    { validate: (v) => ({ ...(!v.batchNo ? { batchNo: 'Batch number is required' } : {}), ...(!v.expiryDate || v.expiryDate <= today ? { expiryDate: 'Expiry must be a future date' } : {}), ...(!(Number(v.quantity) > 0) ? { quantity: 'Enter a quantity' } : {}) }) }
  );

  const submitAdjust = adjust.submit(
    async (values) => {
      const res = await api.post(`/pharmacy/medicines/${id}/adjust`, values);
      setData(res.data);
      setModal(null);
      toast.success('Stock adjusted.');
    },
    { validate: (v) => ({ ...(!v.batchId ? { batchId: 'Select a batch' } : {}), ...(!(Number(v.quantity) > 0) ? { quantity: 'Enter a quantity' } : {}), ...(!v.reason.trim() ? { reason: 'Reason is required' } : {}) }) }
  );

  const batchOptions = (m.batches || []).map((b) => ({ value: b.id, label: `${b.batchNo} — exp ${formatDate(b.expiryDate)} — ${b.quantityAvailable} available` }));

  return (
    <div>
      <PageHeader
        back="/pharmacy"
        title={`${m.name} ${m.strength || ''}`}
        subtitle={<span className="flex items-center gap-2"><span className="font-mono">{m.code}</span> · {humanize(m.form)} <ActiveBadge active={m.isActive} /></span>}
        actions={
          manage ? (
            <>
              <Button variant="secondary" icon={Pencil} onClick={() => setModal('edit')}>Edit</Button>
              <Button variant="secondary" icon={SlidersHorizontal} onClick={() => { adjust.reset(); setModal('adjust'); }} disabled={!m.batches?.length}>Adjust stock</Button>
              <Button icon={PackagePlus} onClick={() => { stockIn.reset({ batchNo: '', expiryDate: addDays(today, 365), quantity: '', costPrice: '', supplier: '', notes: '' }); setModal('stockIn'); }}>Receive stock</Button>
            </>
          ) : null
        }
      />

      {Number(m.stockQuantity) <= Number(m.reorderLevel) ? (
        <Alert variant={Number(m.stockQuantity) === 0 ? 'error' : 'warning'} className="mb-4">
          {Number(m.stockQuantity) === 0 ? 'Out of stock.' : 'Stock is at or below the reorder level.'} Available: {m.stockQuantity} {m.unit} (reorder level {m.reorderLevel}).
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Medicine details" className="lg:col-span-2">
          <DetailList
            items={[
              ['Generic name', m.genericName],
              ['Dosage form', humanize(m.form)],
              ['Strength', m.strength],
              ['Dispensing unit', m.unit],
              ['Unit price', formatMoney(m.unitPrice)],
              ['Reorder level', m.reorderLevel],
            ]}
          />
        </Card>
        <Card title="Stock">
          <DetailList
            cols={1}
            items={[
              ['Available (non-expired)', <span key="s" className="text-xl font-semibold">{m.stockQuantity} {m.unit}</span>],
              ['Expired quantity', m.expiredQuantity],
              ['Next expiry', formatDate(m.nearestExpiry)],
            ]}
          />
        </Card>
      </div>

      <Card title="Batches" className="mt-6" bodyClassName="p-0">
        <DataTable
          rows={m.batches || []}
          emptyTitle="No batches received yet"
          columns={[
            { key: 'batchNo', header: 'Batch', render: (b) => <span className="font-mono text-xs">{b.batchNo}</span> },
            { key: 'expiry', header: 'Expiry', render: (b) => (
              <span className="flex items-center gap-2">
                {formatDate(b.expiryDate)}
                {b.expiryDate < today ? <Badge tone="red">Expired</Badge> : null}
              </span>
            ) },
            { key: 'received', header: 'Received', render: (b) => `${b.quantityReceived} on ${formatDate(b.receivedAt)}` },
            { key: 'available', header: 'Available', render: (b) => b.quantityAvailable },
            { key: 'cost', header: 'Cost price', render: (b) => (b.costPrice ? formatMoney(b.costPrice) : '—') },
            { key: 'supplier', header: 'Supplier', render: (b) => b.supplier || '—' },
          ]}
        />
      </Card>

      <Card title="Recent stock movements" className="mt-6" bodyClassName="p-0">
        <DataTable
          rows={m.recentMovements || []}
          emptyTitle="No movements"
          columns={[
            { key: 'createdAt', header: 'Date', render: (s) => formatDateTime(s.createdAt) },
            { key: 'type', header: 'Type', render: (s) => humanize(s.movementType) },
            { key: 'batch', header: 'Batch', render: (s) => s.batchNo || '—' },
            { key: 'qty', header: 'Quantity', render: (s) => <span className={s.quantity < 0 ? 'text-red-600' : 'text-emerald-700'}>{s.quantity > 0 ? `+${s.quantity}` : s.quantity}</span> },
            { key: 'notes', header: 'Notes', render: (s) => s.notes || '—' },
            { key: 'by', header: 'By', render: (s) => s.performedByName || '—' },
          ]}
        />
      </Card>

      <MedicineFormModal open={modal === 'edit'} medicine={m} onClose={() => setModal(null)} onSaved={(updated) => { setData(updated); setModal(null); }} />

      <Modal
        open={modal === 'stockIn'}
        onClose={() => setModal(null)}
        title="Receive stock"
        description="Adds quantity to a new or existing batch."
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="stockin-form" loading={stockIn.submitting}>Receive</Button></>}
      >
        <form id="stockin-form" onSubmit={submitStockIn} noValidate>
          <FormError message={stockIn.formError} />
          <FormGrid>
            <TextField label="Batch number" required maxLength={50} {...stockIn.bind('batchNo')} />
            <TextField label="Expiry date" type="date" required min={addDays(today, 1)} {...stockIn.bind('expiryDate')} />
            <TextField label={`Quantity (${m.unit})`} type="number" min="1" required {...stockIn.bind('quantity')} />
            <TextField label="Cost price per unit" type="number" min="0" step="0.01" {...stockIn.bind('costPrice')} />
            <TextField label="Supplier" maxLength={120} {...stockIn.bind('supplier')} />
            <TextField label="Notes" maxLength={255} {...stockIn.bind('notes')} />
          </FormGrid>
        </form>
      </Modal>

      <Modal
        open={modal === 'adjust'}
        onClose={() => setModal(null)}
        title="Adjust stock"
        description="Use for count corrections, damaged items or removing expired stock. A reason is required."
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="adjust-form" loading={adjust.submitting}>Save adjustment</Button></>}
      >
        <form id="adjust-form" onSubmit={submitAdjust} noValidate>
          <FormError message={adjust.formError} />
          <FormGrid>
            <SelectField label="Batch" required placeholder="Select batch" options={batchOptions} className="sm:col-span-2" {...adjust.bind('batchId')} />
            <SelectField
              label="Adjustment type"
              options={[{ value: 'ADJUSTMENT_OUT', label: 'Reduce stock (damage/loss/count)' }, { value: 'ADJUSTMENT_IN', label: 'Increase stock (count correction)' }, { value: 'EXPIRED_REMOVAL', label: 'Remove expired stock' }]}
              {...adjust.bind('adjustmentType')}
            />
            <TextField label="Quantity" type="number" min="1" required {...adjust.bind('quantity')} />
            <TextField label="Reason" required maxLength={255} className="sm:col-span-2" {...adjust.bind('reason')} />
          </FormGrid>
        </form>
      </Modal>
    </div>
  );
}
