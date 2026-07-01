import { useEffect, useState, useCallback } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { productsApi, categoriesApi, aiApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DataState, Modal, Badge, fmtMoney, fmtNum, Spinner } from '../components/ui.jsx';

const EMPTY = { sku: '', name: '', category: '', unit: 'pcs', costPrice: '', sellingPrice: '', reorderPoint: '', reorderQty: '', imageUrl: '', isActive: true };

export default function Products() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin', 'manager');

  const [state, setState] = useState({ data: [], total: 0, page: 1, pages: 1 });
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({ search: '', category: '', status: '', page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(null); // form object or null
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [detail, setDetail] = useState(null); // product detail + forecast

  const load = useCallback(() => {
    setLoading(true);
    productsApi
      .list({ ...filters, limit: 10 })
      .then(setState)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    categoriesApi.list().then(setCategories).catch(() => {});
  }, []);

  const setFilter = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  async function save(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    const payload = {
      ...editing,
      costPrice: Number(editing.costPrice),
      sellingPrice: Number(editing.sellingPrice),
      reorderPoint: Number(editing.reorderPoint) || 0,
      reorderQty: Number(editing.reorderQty) || 0,
    };
    try {
      if (editing._id) await productsApi.update(editing._id, payload);
      else await productsApi.create(payload);
      setEditing(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(p) {
    if (!confirm(`Delete "${p.name}"? This also removes its stock records.`)) return;
    try {
      await productsApi.remove(p._id);
      load();
    } catch (err) {
      alert(errorMessage(err));
    }
  }

  async function openDetail(p) {
    setDetail({ loading: true, product: p });
    try {
      const [full, forecast] = await Promise.all([productsApi.get(p._id), aiApi.forecast(p._id)]);
      setDetail({ loading: false, product: full, forecast });
    } catch (err) {
      setDetail({ loading: false, product: p, error: errorMessage(err) });
    }
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Products</h1>
          <p className="text-sm text-slate-500">{fmtNum(state.total)} products in catalog</p>
        </div>
        {canEdit && (
          <button className="btn-primary" onClick={() => { setEditing({ ...EMPTY }); setFormError(''); }}>
            + Add Product
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
        <input
          className="input max-w-xs"
          placeholder="Search by name, SKU or category…"
          value={filters.search}
          onChange={(e) => setFilter({ search: e.target.value })}
        />
        <select className="input max-w-[12rem]" value={filters.category} onChange={(e) => setFilter({ category: e.target.value })}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c.name}>{c.name}</option>
          ))}
        </select>
        <select className="input max-w-[10rem]" value={filters.status} onChange={(e) => setFilter({ status: e.target.value })}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <DataState loading={loading} error={error} empty={!loading && state.data.length === 0}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">SKU</th>
                  <th className="th">Name</th>
                  <th className="th">Category</th>
                  <th className="th">Cost</th>
                  <th className="th">Selling</th>
                  <th className="th">Reorder Pt</th>
                  <th className="th">In Stock</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.data.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="td font-mono text-xs">{p.sku}</td>
                    <td className="td">
                      <button className="font-medium text-brand-600 hover:underline" onClick={() => openDetail(p)}>
                        {p.name}
                      </button>
                    </td>
                    <td className="td">{p.category}</td>
                    <td className="td">{fmtMoney(p.costPrice)}</td>
                    <td className="td">{fmtMoney(p.sellingPrice)}</td>
                    <td className="td">{p.reorderPoint}</td>
                    <td className="td">
                      <span className={p.totalStock <= p.reorderPoint ? 'font-semibold text-red-600' : ''}>
                        {fmtNum(p.totalStock)}
                      </span>
                    </td>
                    <td className="td text-right">
                      <button className="text-xs text-brand-500 hover:underline" onClick={() => openDetail(p)}>
                        View
                      </button>
                      {canEdit && (
                        <>
                          <button className="ml-3 text-xs text-slate-500 hover:underline" onClick={() => { setEditing({ ...p }); setFormError(''); }}>
                            Edit
                          </button>
                          <button className="ml-3 text-xs text-red-500 hover:underline" onClick={() => remove(p)}>
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>

        {/* Pagination */}
        {state.pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
            <span className="text-slate-500">Page {state.page} of {state.pages}</span>
            <div className="flex gap-2">
              <button className="btn-secondary !py-1" disabled={state.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
                Previous
              </button>
              <button className="btn-secondary !py-1" disabled={state.page >= state.pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit modal */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?._id ? 'Edit Product' : 'Add Product'}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn-primary" form="product-form" disabled={saving}>
              {saving ? <Spinner /> : 'Save'}
            </button>
          </>
        }
      >
        {editing && (
          <form id="product-form" onSubmit={save} className="grid grid-cols-2 gap-3">
            <div><label className="label">SKU</label><input className="input" required value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} /></div>
            <div><label className="label">Name</label><input className="input" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div>
              <label className="label">Category</label>
              <input className="input" list="cat-list" required value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} />
              <datalist id="cat-list">{categories.map((c) => <option key={c._id} value={c.name} />)}</datalist>
            </div>
            <div><label className="label">Unit</label><input className="input" value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} /></div>
            <div><label className="label">Cost Price</label><input type="number" step="0.01" className="input" required value={editing.costPrice} onChange={(e) => setEditing({ ...editing, costPrice: e.target.value })} /></div>
            <div><label className="label">Selling Price</label><input type="number" step="0.01" className="input" required value={editing.sellingPrice} onChange={(e) => setEditing({ ...editing, sellingPrice: e.target.value })} /></div>
            <div><label className="label">Reorder Point</label><input type="number" className="input" value={editing.reorderPoint} onChange={(e) => setEditing({ ...editing, reorderPoint: e.target.value })} /></div>
            <div><label className="label">Reorder Qty</label><input type="number" className="input" value={editing.reorderQty} onChange={(e) => setEditing({ ...editing, reorderQty: e.target.value })} /></div>
            <div className="col-span-2 flex items-center gap-2">
              <input id="active" type="checkbox" checked={editing.isActive} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} />
              <label htmlFor="active" className="text-sm text-slate-600">Active</label>
            </div>
            {formError && <div className="col-span-2 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          </form>
        )}
      </Modal>

      {/* Detail + forecast modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.product?.name || 'Product'} wide>
        {detail?.loading ? (
          <div className="flex justify-center py-10"><Spinner className="text-brand-500" /></div>
        ) : detail ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><div className="text-slate-400">SKU</div><div className="font-medium">{detail.product.sku}</div></div>
              <div><div className="text-slate-400">Category</div><div className="font-medium">{detail.product.category}</div></div>
              <div><div className="text-slate-400">Cost / Selling</div><div className="font-medium">{fmtMoney(detail.product.costPrice)} / {fmtMoney(detail.product.sellingPrice)}</div></div>
              <div><div className="text-slate-400">Reorder Point</div><div className="font-medium">{detail.product.reorderPoint}</div></div>
            </div>

            {detail.product.stock && (
              <div>
                <h4 className="mb-2 text-sm font-semibold text-slate-600">Stock by Warehouse</h4>
                <div className="flex flex-wrap gap-2">
                  {detail.product.stock.map((s) => (
                    <div key={s._id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span className="text-slate-500">{s.warehouseId?.name}: </span>
                      <span className="font-semibold">{fmtNum(s.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail.forecast && (
              <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <span>🧠</span>
                  <h4 className="text-sm font-semibold text-slate-700">AI Demand Forecast</h4>
                </div>
                <div className="mb-3 grid grid-cols-3 gap-3 text-center">
                  {['next7', 'next14', 'next30'].map((k) => (
                    <div key={k} className="rounded-lg bg-white p-2 shadow-sm">
                      <div className="text-lg font-bold text-brand-600">{detail.forecast.forecast[k]}</div>
                      <div className="text-xs text-slate-400">next {k.replace('next', '')} days</div>
                    </div>
                  ))}
                </div>
                <p className="mb-2 text-xs text-slate-500">
                  Avg daily demand ~{detail.forecast.avgDailyDemand} units · trend {detail.forecast.trendPerDay >= 0 ? '▲' : '▼'} {Math.abs(detail.forecast.trendPerDay)}/day
                </p>
                <ResponsiveContainer width="100%" height={140}>
                  <LineChart data={detail.forecast.series}>
                    <XAxis dataKey="date" hide />
                    <YAxis hide />
                    <Tooltip labelFormatter={(l) => l} />
                    <Line type="monotone" dataKey="qty" name="Daily sales" stroke="#2e5395" strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            {detail.error && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{detail.error}</div>}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
