import { useEffect, useState } from 'react';
import { suppliersApi, productsApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DataState, Modal, Badge, Spinner } from '../components/ui.jsx';

const EMPTY = { name: '', contactEmail: '', contactPhone: '', leadTimeDays: 7, productsSupplied: [] };

export default function Suppliers() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin', 'manager');

  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [detail, setDetail] = useState(null);

  const load = () => {
    setLoading(true);
    suppliersApi.list().then(setSuppliers).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
    productsApi.list({ limit: 200 }).then((r) => setProducts(r.data)).catch(() => {});
  }, []);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = { ...editing, leadTimeDays: Number(editing.leadTimeDays) };
      if (editing._id) await suppliersApi.update(editing._id, payload);
      else await suppliersApi.create(payload);
      setEditing(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(s) {
    if (!confirm(`Delete supplier "${s.name}"?`)) return;
    try { await suppliersApi.remove(s._id); load(); } catch (err) { alert(errorMessage(err)); }
  }

  async function openDetail(s) {
    setDetail({ loading: true });
    try { setDetail({ loading: false, supplier: await suppliersApi.get(s._id) }); }
    catch (err) { setDetail({ loading: false, error: errorMessage(err) }); }
  }

  const toggleProduct = (id) => {
    const set = new Set(editing.productsSupplied.map(String));
    set.has(id) ? set.delete(id) : set.add(id);
    setEditing({ ...editing, productsSupplied: [...set] });
  };

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Suppliers</h1>
          <p className="text-sm text-slate-500">{suppliers.length} suppliers</p>
        </div>
        {canEdit && <button className="btn-primary" onClick={() => { setEditing({ ...EMPTY }); setFormError(''); }}>+ Add Supplier</button>}
      </div>

      <div className="card overflow-hidden">
        <DataState loading={loading} error={error} empty={!loading && suppliers.length === 0}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr>
                <th className="th">Name</th><th className="th">Contact</th><th className="th">Lead Time</th><th className="th">Products</th><th className="th text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="td">
                      <button className="font-medium text-brand-600 hover:underline" onClick={() => openDetail(s)}>{s.name}</button>
                    </td>
                    <td className="td text-xs text-slate-500">{s.contactEmail}<br />{s.contactPhone}</td>
                    <td className="td">{s.leadTimeDays} days</td>
                    <td className="td">{s.productsSupplied?.length || 0}</td>
                    <td className="td text-right">
                      <button className="text-xs text-brand-500 hover:underline" onClick={() => openDetail(s)}>View</button>
                      {canEdit && (
                        <>
                          <button className="ml-3 text-xs text-slate-500 hover:underline" onClick={() => { setEditing({ ...s, productsSupplied: (s.productsSupplied || []).map((p) => p._id || p) }); setFormError(''); }}>Edit</button>
                          <button className="ml-3 text-xs text-red-500 hover:underline" onClick={() => remove(s)}>Delete</button>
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

      {/* Edit modal */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? 'Edit Supplier' : 'Add Supplier'} wide
        footer={<><button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" form="sup-form" disabled={saving}>{saving ? <Spinner /> : 'Save'}</button></>}>
        {editing && (
          <form id="sup-form" onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Name</label><input className="input" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
              <div><label className="label">Lead Time (days)</label><input type="number" min="0" className="input" required value={editing.leadTimeDays} onChange={(e) => setEditing({ ...editing, leadTimeDays: e.target.value })} /></div>
              <div><label className="label">Contact Email</label><input type="email" className="input" value={editing.contactEmail} onChange={(e) => setEditing({ ...editing, contactEmail: e.target.value })} /></div>
              <div><label className="label">Contact Phone</label><input className="input" value={editing.contactPhone} onChange={(e) => setEditing({ ...editing, contactPhone: e.target.value })} /></div>
            </div>
            <div>
              <label className="label">Products Supplied</label>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {products.map((p) => (
                  <label key={p._id} className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50">
                    <input type="checkbox" checked={editing.productsSupplied.map(String).includes(String(p._id))} onChange={() => toggleProduct(p._id)} />
                    <span className="font-mono text-xs text-slate-400">{p.sku}</span> {p.name}
                  </label>
                ))}
              </div>
            </div>
            {formError && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          </form>
        )}
      </Modal>

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.supplier?.name || 'Supplier'}>
        {detail?.loading ? (
          <div className="flex justify-center py-8"><Spinner className="text-brand-500" /></div>
        ) : detail?.supplier ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div><div className="text-slate-400">Email</div><div>{detail.supplier.contactEmail || '—'}</div></div>
              <div><div className="text-slate-400">Phone</div><div>{detail.supplier.contactPhone || '—'}</div></div>
              <div><div className="text-slate-400">Lead Time</div><div>{detail.supplier.leadTimeDays} days</div></div>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <h4 className="mb-2 font-semibold text-slate-600">On-Time Delivery Performance</h4>
              {detail.supplier.performance?.onTimeRate != null ? (
                <div className="flex items-center gap-3">
                  <div className="text-3xl font-bold text-green-600">{detail.supplier.performance.onTimeRate}%</div>
                  <div className="text-xs text-slate-400">based on {detail.supplier.performance.evaluated} received POs</div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Not enough received-PO history to evaluate yet.</p>
              )}
            </div>
            <div>
              <h4 className="mb-2 font-semibold text-slate-600">Products Supplied ({detail.supplier.productsSupplied?.length || 0})</h4>
              <div className="flex flex-wrap gap-1.5">
                {(detail.supplier.productsSupplied || []).map((p) => (
                  <span key={p._id} className="rounded bg-brand-50 px-2 py-1 text-xs text-brand-700">{p.name}</span>
                ))}
              </div>
            </div>
          </div>
        ) : detail?.error ? (
          <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{detail.error}</div>
        ) : null}
      </Modal>
    </div>
  );
}
