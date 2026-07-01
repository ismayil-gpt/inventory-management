import { useEffect, useState } from 'react';
import { purchaseOrdersApi, suppliersApi, warehousesApi, productsApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DataState, Modal, Badge, fmtMoney, fmtDate, Spinner } from '../components/ui.jsx';

export default function PurchaseOrders() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin', 'manager');

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);

  const [creating, setCreating] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [detail, setDetail] = useState(null);

  const load = () => {
    setLoading(true);
    purchaseOrdersApi.list(statusFilter ? { status: statusFilter } : {})
      .then(setOrders).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, [statusFilter]);
  useEffect(() => {
    suppliersApi.list().then(setSuppliers).catch(() => {});
    warehousesApi.list().then(setWarehouses).catch(() => {});
    productsApi.list({ limit: 200 }).then((r) => setProducts(r.data)).catch(() => {});
  }, []);

  function newPO() {
    setFormError('');
    setCreating({ supplierId: '', warehouseId: '', expectedDate: '', items: [{ productId: '', qty: 1, unitCost: 0 }] });
  }
  const setItem = (i, patch) => setCreating((c) => ({ ...c, items: c.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)) }));
  const addItem = () => setCreating((c) => ({ ...c, items: [...c.items, { productId: '', qty: 1, unitCost: 0 }] }));
  const removeItem = (i) => setCreating((c) => ({ ...c, items: c.items.filter((_, idx) => idx !== i) }));

  function onProductPick(i, productId) {
    const p = products.find((x) => x._id === productId);
    setItem(i, { productId, unitCost: p ? p.costPrice : 0 });
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        supplierId: creating.supplierId,
        warehouseId: creating.warehouseId,
        expectedDate: creating.expectedDate || null,
        items: creating.items.filter((it) => it.productId).map((it) => ({ productId: it.productId, qty: Number(it.qty), unitCost: Number(it.unitCost) })),
        status: 'Sent',
      };
      if (!payload.items.length) throw new Error('Add at least one product.');
      await purchaseOrdersApi.create(payload);
      setCreating(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function receive(po) {
    if (!confirm(`Receive all outstanding stock for ${po.poNumber}? This increases warehouse stock.`)) return;
    try { await purchaseOrdersApi.receive(po._id); load(); if (detail) openDetail(po._id); }
    catch (err) { alert(errorMessage(err)); }
  }
  async function setStatus(po, status) {
    try { await purchaseOrdersApi.setStatus(po._id, status); load(); } catch (err) { alert(errorMessage(err)); }
  }
  async function openDetail(id) {
    setDetail({ loading: true });
    try { setDetail({ loading: false, po: await purchaseOrdersApi.get(id) }); }
    catch (err) { setDetail({ loading: false, error: errorMessage(err) }); }
  }

  const supplierName = (s) => (typeof s === 'object' ? s?.name : suppliers.find((x) => x._id === s)?.name) || '—';

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Purchase Orders</h1>
          <p className="text-sm text-slate-500">Restock from suppliers · receiving increases stock</p>
        </div>
        {canEdit && <button className="btn-primary" onClick={newPO}>+ New Purchase Order</button>}
      </div>

      <div className="card mb-4 flex items-center gap-3 p-4">
        <select className="input max-w-[14rem]" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {['Draft', 'Sent', 'Partially Received', 'Received', 'Closed'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        <DataState loading={loading} error={error} empty={!loading && orders.length === 0}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr>
                <th className="th">PO #</th><th className="th">Supplier</th><th className="th">Warehouse</th><th className="th">Items</th><th className="th">Total</th><th className="th">Status</th><th className="th">Created</th><th className="th text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((po) => (
                  <tr key={po._id} className="hover:bg-slate-50">
                    <td className="td font-mono text-xs">
                      <button className="text-brand-600 hover:underline" onClick={() => openDetail(po._id)}>{po.poNumber}</button>
                    </td>
                    <td className="td">{supplierName(po.supplierId)}</td>
                    <td className="td">{po.warehouseId?.name || '—'}</td>
                    <td className="td">{po.items?.length}</td>
                    <td className="td">{fmtMoney(po.total)}</td>
                    <td className="td"><Badge tone={po.status}>{po.status}</Badge></td>
                    <td className="td text-xs text-slate-500">{fmtDate(po.createdAt)}</td>
                    <td className="td text-right">
                      {canEdit && !['Received', 'Closed'].includes(po.status) && (
                        <button className="text-xs font-medium text-green-600 hover:underline" onClick={() => receive(po)}>Receive</button>
                      )}
                      {canEdit && po.status === 'Received' && (
                        <button className="text-xs text-slate-500 hover:underline" onClick={() => setStatus(po, 'Closed')}>Close</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>
      </div>

      {/* Create modal */}
      <Modal open={!!creating} onClose={() => setCreating(null)} title="New Purchase Order" wide
        footer={<><button className="btn-secondary" onClick={() => setCreating(null)}>Cancel</button><button className="btn-primary" form="po-form" disabled={saving}>{saving ? <Spinner /> : 'Create PO'}</button></>}>
        {creating && (
          <form id="po-form" onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">Supplier</label>
                <select className="input" required value={creating.supplierId} onChange={(e) => setCreating({ ...creating, supplierId: e.target.value })}>
                  <option value="">Select…</option>
                  {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Warehouse</label>
                <select className="input" required value={creating.warehouseId} onChange={(e) => setCreating({ ...creating, warehouseId: e.target.value })}>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
                </select>
              </div>
              <div><label className="label">Expected Date</label><input type="date" className="input" value={creating.expectedDate} onChange={(e) => setCreating({ ...creating, expectedDate: e.target.value })} /></div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="label !mb-0">Line Items</label>
                <button type="button" className="text-xs text-brand-500 hover:underline" onClick={addItem}>+ Add line</button>
              </div>
              <div className="space-y-2">
                {creating.items.map((it, i) => (
                  <div key={i} className="grid grid-cols-12 items-center gap-2">
                    <select className="input col-span-6" value={it.productId} onChange={(e) => onProductPick(i, e.target.value)}>
                      <option value="">Select product…</option>
                      {products.map((p) => <option key={p._id} value={p._id}>{p.sku} — {p.name}</option>)}
                    </select>
                    <input type="number" min="1" className="input col-span-2" placeholder="Qty" value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} />
                    <input type="number" min="0" step="0.01" className="input col-span-3" placeholder="Unit cost" value={it.unitCost} onChange={(e) => setItem(i, { unitCost: e.target.value })} />
                    <button type="button" className="col-span-1 text-red-400 hover:text-red-600" onClick={() => removeItem(i)}>✕</button>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-right text-sm text-slate-500">
                Total: <span className="font-semibold text-slate-700">{fmtMoney(creating.items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitCost || 0), 0))}</span>
              </div>
            </div>
            {formError && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          </form>
        )}
      </Modal>

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.po?.poNumber || 'Purchase Order'} wide>
        {detail?.loading ? (
          <div className="flex justify-center py-8"><Spinner className="text-brand-500" /></div>
        ) : detail?.po ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-6">
              <div><div className="text-slate-400">Supplier</div><div className="font-medium">{detail.po.supplierId?.name}</div></div>
              <div><div className="text-slate-400">Warehouse</div><div className="font-medium">{detail.po.warehouseId?.name}</div></div>
              <div><div className="text-slate-400">Status</div><Badge tone={detail.po.status}>{detail.po.status}</Badge></div>
              <div><div className="text-slate-400">Expected</div><div className="font-medium">{fmtDate(detail.po.expectedDate)}</div></div>
            </div>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr><th className="th">Product</th><th className="th">Ordered</th><th className="th">Received</th><th className="th">Unit Cost</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {detail.po.items.map((it, i) => (
                  <tr key={i}>
                    <td className="td">{it.productId?.name || it.productId}</td>
                    <td className="td">{it.qty}</td>
                    <td className="td">{it.receivedQty}</td>
                    <td className="td">{fmtMoney(it.unitCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {canEdit && !['Received', 'Closed'].includes(detail.po.status) && (
              <button className="btn-primary" onClick={() => receive(detail.po)}>Receive Outstanding Stock</button>
            )}
          </div>
        ) : detail?.error ? (
          <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{detail.error}</div>
        ) : null}
      </Modal>
    </div>
  );
}
