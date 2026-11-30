import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { Badge, Button, Card, DataTable, ErrorState, FilterBar, PageHeader, PageLoader, RemoteTable, SearchInput, SelectField, Tabs, TextField } from '../../components/ui';
import { formatDate, formatDateTime, formatMoney, humanize } from '../../utils/format';
import MedicineFormModal, { FORMS } from './MedicineFormModal';

function stockBadge(m) {
  if (Number(m.stockQuantity) === 0) return <Badge tone="red">Out of stock</Badge>;
  if (Number(m.stockQuantity) <= Number(m.reorderLevel)) return <Badge tone="yellow">Low stock</Badge>;
  return <Badge tone="green">In stock</Badge>;
}

const MOVEMENT_TYPES = ['STOCK_IN', 'DISPENSE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'EXPIRED_REMOVAL'].map((t) => ({ value: t, label: humanize(t) }));

function Alerts() {
  const { data, loading, error, reload } = useFetch('/pharmacy/alerts');
  if (loading && !data) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  const batchColumns = [
    { key: 'medicine', header: 'Medicine', render: (b) => <Link className="link" to={`/pharmacy/medicines/${b.medicineId}`}>{b.name} {b.strength}</Link> },
    { key: 'batchNo', header: 'Batch', render: (b) => <span className="font-mono text-xs">{b.batchNo}</span> },
    { key: 'expiry', header: 'Expiry', render: (b) => formatDate(b.expiryDate) },
    { key: 'qty', header: 'Quantity', render: (b) => `${b.quantityAvailable} ${b.unit}` },
  ];
  return (
    <div className="space-y-6">
      <Card title={`Low stock (${data.lowStock.length})`} bodyClassName="p-0">
        <DataTable
          rows={data.lowStock}
          emptyTitle="No low-stock medicines"
          columns={[
            { key: 'name', header: 'Medicine', render: (m) => <Link className="link" to={`/pharmacy/medicines/${m.id}`}>{m.name} {m.strength}</Link> },
            { key: 'stock', header: 'Available', render: (m) => `${m.stockQuantity} ${m.unit}` },
            { key: 'reorder', header: 'Reorder level', render: (m) => m.reorderLevel },
            { key: 'status', header: 'Status', render: stockBadge },
          ]}
        />
      </Card>
      <Card title={`Expiring within ${data.nearExpiryDays} days (${data.nearExpiry.length})`} bodyClassName="p-0">
        <DataTable rows={data.nearExpiry} columns={batchColumns} emptyTitle="No batches nearing expiry" />
      </Card>
      <Card title={`Expired batches still in stock (${data.expired.length})`} bodyClassName="p-0">
        <DataTable rows={data.expired} columns={batchColumns} emptyTitle="No expired stock" emptyMessage="Expired batches are excluded from dispensing automatically." />
      </Card>
    </div>
  );
}

export default function PharmacyPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = ['inventory', 'alerts', 'movements'].includes(params.get('tab')) ? params.get('tab') : 'inventory';
  const [filters, setFilters] = useState({ search: '', form: '', stock: params.get('stock') || '', status: 'active' });
  const [moveFilters, setMoveFilters] = useState({ search: '', movementType: '', dateFrom: '', dateTo: '' });
  const [adding, setAdding] = useState(false);
  const set = (setter) => (key) => (e) => setter((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));

  return (
    <div>
      <PageHeader
        title="Pharmacy"
        subtitle="Medicine inventory, batches, expiry and stock movements"
        actions={can('pharmacy.manage') ? <Button icon={Plus} onClick={() => setAdding(true)}>Add medicine</Button> : null}
      />
      <Tabs
        tabs={[{ key: 'inventory', label: 'Inventory' }, { key: 'alerts', label: 'Stock alerts' }, { key: 'movements', label: 'Stock movements' }]}
        active={tab}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
      />

      {tab === 'inventory' ? (
        <>
          <FilterBar>
            <SearchInput label="Search medicines" placeholder="Name, generic name or code" value={filters.search} onChange={set(setFilters)('search')} />
            <SelectField label="Form" name="form" placeholder="All forms" options={FORMS} value={filters.form} onChange={set(setFilters)('form')} />
            <SelectField label="Stock" name="stock" placeholder="All stock levels" options={[{ value: 'low', label: 'Low stock' }, { value: 'out', label: 'Out of stock' }, { value: 'ok', label: 'Sufficient' }]} value={filters.stock} onChange={set(setFilters)('stock')} />
            <SelectField label="Status" name="status" placeholder="All" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} value={filters.status} onChange={set(setFilters)('status')} />
          </FilterBar>
          <RemoteTable
            path="/pharmacy/medicines"
            filters={filters}
            rowLink={(m) => `/pharmacy/medicines/${m.id}`}
            defaultSort={{ sortBy: 'name', sortDir: 'asc' }}
            emptyTitle="No medicines found"
            columns={[
              { key: 'code', header: 'Code', sortKey: 'code', render: (m) => <span className="font-mono text-xs">{m.code}</span> },
              { key: 'name', header: 'Medicine', sortKey: 'name', render: (m) => <Link className="link" to={`/pharmacy/medicines/${m.id}`}>{m.name} {m.strength}</Link> },
              { key: 'form', header: 'Form', render: (m) => humanize(m.form) },
              { key: 'stock', header: 'Available', sortKey: 'stock', render: (m) => `${m.stockQuantity} ${m.unit}` },
              { key: 'expired', header: 'Expired qty', render: (m) => (Number(m.expiredQuantity) > 0 ? <span className="text-red-600">{m.expiredQuantity}</span> : '0') },
              { key: 'nearest', header: 'Next expiry', sortKey: 'nearestExpiry', render: (m) => formatDate(m.nearestExpiry) },
              { key: 'price', header: 'Unit price', sortKey: 'unitPrice', render: (m) => formatMoney(m.unitPrice) },
              { key: 'status', header: 'Stock status', render: stockBadge },
            ]}
          />
        </>
      ) : null}

      {tab === 'alerts' ? <Alerts /> : null}

      {tab === 'movements' ? (
        <>
          <FilterBar>
            <SearchInput label="Search movements" placeholder="Medicine or batch" value={moveFilters.search} onChange={set(setMoveFilters)('search')} />
            <SelectField label="Type" name="movementType" placeholder="All types" options={MOVEMENT_TYPES} value={moveFilters.movementType} onChange={set(setMoveFilters)('movementType')} />
            <TextField label="From" type="date" name="mFrom" value={moveFilters.dateFrom} onChange={set(setMoveFilters)('dateFrom')} />
            <TextField label="To" type="date" name="mTo" value={moveFilters.dateTo} onChange={set(setMoveFilters)('dateTo')} />
          </FilterBar>
          <RemoteTable
            path="/pharmacy/movements"
            filters={moveFilters}
            defaultSort={{ sortBy: 'createdAt', sortDir: 'desc' }}
            emptyTitle="No stock movements"
            columns={[
              { key: 'createdAt', header: 'Date', sortKey: 'createdAt', render: (s) => formatDateTime(s.createdAt) },
              { key: 'medicine', header: 'Medicine', sortKey: 'medicine', render: (s) => <Link className="link" to={`/pharmacy/medicines/${s.medicineId}`}>{s.medicineName} {s.strength}</Link> },
              { key: 'batch', header: 'Batch', render: (s) => <span className="font-mono text-xs">{s.batchNo || '—'}</span> },
              { key: 'type', header: 'Type', sortKey: 'type', render: (s) => humanize(s.movementType) },
              { key: 'qty', header: 'Quantity', render: (s) => <span className={s.quantity < 0 ? 'text-red-600' : 'text-emerald-700'}>{s.quantity > 0 ? `+${s.quantity}` : s.quantity}</span> },
              { key: 'balance', header: 'Batch balance', render: (s) => s.balanceAfter },
              { key: 'notes', header: 'Notes', render: (s) => s.notes || '—' },
              { key: 'by', header: 'By', render: (s) => s.performedByName || '—' },
            ]}
          />
        </>
      ) : null}

      <MedicineFormModal open={adding} onClose={() => setAdding(false)} onSaved={(m) => { setAdding(false); navigate(`/pharmacy/medicines/${m.id}`); }} />
    </div>
  );
}
