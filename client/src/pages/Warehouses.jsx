import { useEffect, useState } from 'react';
import { warehousesApi, stockApi, productsApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DataState, Modal, Badge, fmtNum, Spinner } from '../components/ui.jsx';

const EMPTY = { name: '', address: '', contactPerson: '', contactPhone: '' };

export default function Warehouses() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin', 'manager');

  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [stockView, setStockView] = useState(null); // { warehouse, rows, loading }
  const [transfer, setTransfer] = useState(null);
  const [products, setProducts] = useState([]);

  const load = () => {
    setLoading(true);
    warehousesApi.list().then(setWarehouses).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editing._id) await warehousesApi.update(editing._id, editing);
      else await warehousesApi.create(editing);
      setEditing(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(w) {
    if (!confirm(`Delete "${w.name}" and its stock records?`)) return;
    try { await warehousesApi.remove(w._id); load(); } catch (err) { alert(errorMessage(err)); }
  }

  async function viewStock(w) {
    setStockView({ warehouse: w, loading: true, rows: [] });
    try {
      const rows = await stockApi.byWarehouse(w._id);
      setStockView({ warehouse: w, loading: false, rows });
    } catch (err) {
      setStockView({ warehouse: w, loading: false, rows: [], error: errorMessage(err) });
    }
  }

  async function openTransfer() {
    if (!products.length) {
      const res = await productsApi.list({ limit: 200 });
      setProducts(res.data);
    }
    setTransfer({ productId: '', fromWarehouseId: '', toWarehouseId: '', qty: '' });
  }

  async function doTransfer(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await warehousesApi.transfer({ ...transfer, qty: Number(transfer.qty) });
      setTransfer(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Warehouses</h1>
          <p className="text-sm text-slate-500">{warehouses.length} locations</p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={openTransfer}>⇄ Transfer Stock</button>
            <button className="btn-primary" onClick={() => { setEditing({ ...EMPTY }); setFormError(''); }}>+ Add Warehouse</button>
          </div>
        )}
      </div>

      <DataState loading={loading} error={error} empty={!loading && warehouses.length === 0}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {warehouses.map((w) => (
            <div key={w._id} className="card p-5">
              <div className="mb-2 flex items-start justify-between">
                <h3 className="font-semibold text-slate-800">🏬 {w.name}</h3>
              </div>
              <p className="text-sm text-slate-500">{w.address || 'No address'}</p>
              <p className="mt-1 text-xs text-slate-400">{w.contactPerson} · {w.contactPhone}</p>
              <div className="mt-4 flex gap-4 text-sm">
                <div><span className="font-bold text-slate-700">{fmtNum(w.skuCount)}</span> <span className="text-slate-400">SKUs</span></div>
                <div><span className="font-bold text-slate-700">{fmtNum(w.totalUnits)}</span> <span className="text-slate-400">units</span></div>
              </div>
              <div className="mt-4 flex gap-2">
                <button className="btn-secondary !py-1.5 text-xs" onClick={() => viewStock(w)}>View Stock</button>
                {canEdit && (
                  <>
                    <button className="btn-secondary !py-1.5 text-xs" onClick={() => { setEditing({ ...w }); setFormError(''); }}>Edit</button>
                    <button className="text-xs text-red-500 hover:underline" onClick={() => remove(w)}>Delete</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </DataState>

      {/* Edit modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? 'Edit Warehouse' : 'Add Warehouse'}
        footer={<><button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" form="wh-form" disabled={saving}>{saving ? <Spinner /> : 'Save'}</button></>}>
        {editing && (
          <form id="wh-form" onSubmit={save} className="space-y-3">
            <div><label className="label">Name</label><input className="input" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div><label className="label">Address</label><input className="input" value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} /></div>
            <div><label className="label">Contact Person</label><input className="input" value={editing.contactPerson} onChange={(e) => setEditing({ ...editing, contactPerson: e.target.value })} /></div>
            <div><label className="label">Contact Phone</label><input className="input" value={editing.contactPhone} onChange={(e) => setEditing({ ...editing, contactPhone: e.target.value })} /></div>
            {formError && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          </form>
        )}
      </Modal>

      {/* Stock view modal */}
      <Modal open={!!stockView} onClose={() => setStockView(null)} title={`Stock · ${stockView?.warehouse?.name || ''}`} wide>
        {stockView?.loading ? (
          <div className="flex justify-center py-8"><Spinner className="text-brand-500" /></div>
        ) : stockView?.rows?.length ? (
          <div className="max-h-[26rem] overflow-y-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="sticky top-0 bg-slate-50"><tr><th className="th">SKU</th><th className="th">Product</th><th className="th">Qty</th><th className="th">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {stockView.rows.map((r) => (
                  <tr key={r._id}>
                    <td className="td font-mono text-xs">{r.product?.sku}</td>
                    <td className="td">{r.product?.name}</td>
                    <td className="td font-semibold">{fmtNum(r.quantity)}</td>
                    <td className="td">{r.lowStock ? <Badge tone="high">Low</Badge> : <Badge tone="low">OK</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">No stock recorded in this warehouse.</p>
        )}
      </Modal>

      {/* Transfer modal */}
      <Modal open={!!transfer} onClose={() => setTransfer(null)} title="Transfer Stock"
        footer={<><button className="btn-secondary" onClick={() => setTransfer(null)}>Cancel</button><button className="btn-primary" form="transfer-form" disabled={saving}>{saving ? <Spinner /> : 'Transfer'}</button></>}>
        {transfer && (
          <form id="transfer-form" onSubmit={doTransfer} className="space-y-3">
            <div>
              <label className="label">Product</label>
              <select className="input" required value={transfer.productId} onChange={(e) => setTransfer({ ...transfer, productId: e.target.value })}>
                <option value="">Select product…</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.sku} — {p.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">From</label>
                <select className="input" required value={transfer.fromWarehouseId} onChange={(e) => setTransfer({ ...transfer, fromWarehouseId: e.target.value })}>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">To</label>
                <select className="input" required value={transfer.toWarehouseId} onChange={(e) => setTransfer({ ...transfer, toWarehouseId: e.target.value })}>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
                </select>
              </div>
            </div>
            <div><label className="label">Quantity</label><input type="number" min="1" className="input" required value={transfer.qty} onChange={(e) => setTransfer({ ...transfer, qty: e.target.value })} /></div>
            {formError && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          </form>
        )}
      </Modal>
    </div>
  );
}
