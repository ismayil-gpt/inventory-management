import { useEffect, useState } from 'react';
import { salesOrdersApi, warehousesApi, productsApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { DataState, Modal, Badge, fmtMoney, fmtDate, Spinner } from '../components/ui.jsx';

export default function SalesOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);

  const [creating, setCreating] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [shortages, setShortages] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = () => {
    setLoading(true);
    salesOrdersApi.list(statusFilter ? { status: statusFilter } : {})
      .then(setOrders).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, [statusFilter]);
  useEffect(() => {
    warehousesApi.list().then(setWarehouses).catch(() => {});
    productsApi.list({ limit: 200 }).then((r) => setProducts(r.data)).catch(() => {});
  }, []);

  function newSO() {
    setFormError('');
    setCreating({ customerName: '', warehouseId: '', items: [{ productId: '', qty: 1, unitPrice: 0 }] });
  }
  const setItem = (i, patch) => setCreating((c) => ({ ...c, items: c.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)) }));
  const addItem = () => setCreating((c) => ({ ...c, items: [...c.items, { productId: '', qty: 1, unitPrice: 0 }] }));
  const removeItem = (i) => setCreating((c) => ({ ...c, items: c.items.filter((_, idx) => idx !== i) }));
  function onProductPick(i, productId) {
    const p = products.find((x) => x._id === productId);
    setItem(i, { productId, unitPrice: p ? p.sellingPrice : 0 });
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        customerName: creating.customerName,
        warehouseId: creating.warehouseId,
        items: creating.items.filter((it) => it.productId).map((it) => ({ productId: it.productId, qty: Number(it.qty), unitPrice: Number(it.unitPrice) })),
        status: 'Confirmed',
      };
      if (!payload.items.length) throw new Error('Add at least one product.');
      await salesOrdersApi.create(payload);
      setCreating(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function fulfill(so) {
    setShortages(null);
    try {
      await salesOrdersApi.setStatus(so._id, 'Fulfilled');
      load();
    } catch (err) {
      const data = err?.response?.data;
      if (data?.shortages) setShortages({ so, ...data });
      else alert(errorMessage(err));
    }
  }
  async function setStatus(so, status) {
    try { await salesOrdersApi.setStatus(so._id, status); load(); } catch (err) { alert(errorMessage(err)); }
  }
  async function openDetail(id) {
    setDetail({ loading: true });
    try { setDetail({ loading: false, so: await salesOrdersApi.get(id) }); }
    catch (err) { setDetail({ loading: false, error: errorMessage(err) }); }
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Sales Orders</h1>
          <p className="text-sm text-slate-500">Fulfilling an order deducts stock from the warehouse</p>
        </div>
        <button className="btn-primary" onClick={newSO}>+ New Sales Order</button>
      </div>

      <div className="card mb-4 flex items-center gap-3 p-4">
        <select className="input max-w-[14rem]" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {['Draft', 'Confirmed', 'Fulfilled', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        <DataState loading={loading} error={error} empty={!loading && orders.length === 0}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr>
                <th className="th">SO #</th><th className="th">Customer</th><th className="th">Warehouse</th><th className="th">Items</th><th className="th">Total</th><th className="th">Status</th><th className="th">Created</th><th className="th text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((so) => (
                  <tr key={so._id} className="hover:bg-slate-50">
                    <td className="td font-mono text-xs"><button className="text-brand-600 hover:underline" onClick={() => openDetail(so._id)}>{so.soNumber}</button></td>
                    <td className="td">{so.customerName}</td>
                    <td className="td">{so.warehouseId?.name || '—'}</td>
                    <td className="td">{so.items?.length}</td>
                    <td className="td">{fmtMoney(so.total)}</td>
                    <td className="td"><Badge tone={so.status}>{so.status}</Badge></td>
                    <td className="td text-xs text-slate-500">{fmtDate(so.createdAt)}</td>
                    <td className="td text-right">
                      {['Draft', 'Confirmed'].includes(so.status) && (
                        <>
                          <button className="text-xs font-medium text-green-600 hover:underline" onClick={() => fulfill(so)}>Fulfill</button>
                          <button className="ml-3 text-xs text-red-500 hover:underline" onClick={() => setStatus(so, 'Cancelled')}>Cancel</button>
                        </>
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
      <Modal open={!!creating} onClose={() => setCreating(null)} title="New Sales Order" wide
        footer={<><button className="btn-secondary" onClick={() => setCreating(null)}>Cancel</button><button className="btn-primary" form="so-form" disabled={saving}>{saving ? <Spinner /> : 'Create SO'}</button></>}>
        {creating && (
          <form id="so-form" onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Customer</label><input className="input" required value={creating.customerName} onChange={(e) => setCreating({ ...creating, customerName: e.target.value })} /></div>
              <div>
                <label className="label">Warehouse</label>
                <select className="input" required value={creating.warehouseId} onChange={(e) => setCreating({ ...creating, warehouseId: e.target.value })}>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
                </select>
              </div>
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
                    <input type="number" min="0" step="0.01" className="input col-span-3" placeholder="Unit price" value={it.unitPrice} onChange={(e) => setItem(i, { unitPrice: e.target.value })} />
                    <button type="button" className="col-span-1 text-red-400 hover:text-red-600" onClick={() => removeItem(i)}>✕</button>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-right text-sm text-slate-500">
                Total: <span className="font-semibold text-slate-700">{fmtMoney(creating.items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0))}</span>
              </div>
            </div>
            {formError && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          </form>
        )}
      </Modal>

      {/* Shortage / reorder prompt */}
      <Modal open={!!shortages} onClose={() => setShortages(null)} title="Insufficient Stock"
        footer={<button className="btn-secondary" onClick={() => setShortages(null)}>Close</button>}>
        {shortages && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">{shortages.message}</p>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr><th className="th">Product</th><th className="th">Need</th><th className="th">Available</th><th className="th">Suggest Reorder</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {shortages.shortages.map((s) => (
                  <tr key={s.productId}>
                    <td className="td">{s.name}</td>
                    <td className="td">{s.required}</td>
                    <td className="td text-red-600">{s.available}</td>
                    <td className="td font-semibold text-brand-600">{s.suggestReorderQty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-slate-400">Tip: create a Purchase Order to replenish, then fulfill again.</p>
          </div>
        )}
      </Modal>

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.so?.soNumber || 'Sales Order'} wide>
        {detail?.loading ? (
          <div className="flex justify-center py-8"><Spinner className="text-brand-500" /></div>
        ) : detail?.so ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-6">
              <div><div className="text-slate-400">Customer</div><div className="font-medium">{detail.so.customerName}</div></div>
              <div><div className="text-slate-400">Warehouse</div><div className="font-medium">{detail.so.warehouseId?.name}</div></div>
              <div><div className="text-slate-400">Status</div><Badge tone={detail.so.status}>{detail.so.status}</Badge></div>
            </div>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr><th className="th">Product</th><th className="th">Qty</th><th className="th">Unit Price</th><th className="th">Line Total</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {detail.so.items.map((it, i) => (
                  <tr key={i}>
                    <td className="td">{it.productId?.name || it.productId}</td>
                    <td className="td">{it.qty}</td>
                    <td className="td">{fmtMoney(it.unitPrice)}</td>
                    <td className="td">{fmtMoney(it.qty * it.unitPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : detail?.error ? (
          <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{detail.error}</div>
        ) : null}
      </Modal>
    </div>
  );
}
