import { useEffect, useState } from 'react';
import { stockApi, productsApi, warehousesApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { DataState, Badge, fmtDate, fmtNum, Spinner } from '../components/ui.jsx';

const REASONS = ['damaged', 'lost', 'found', 'correction'];
const TYPE_TONE = { IN: 'low', OUT: 'high', ADJUST: 'medium', TRANSFER: 'manager' };

export default function StockAdjustments() {
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [tab, setTab] = useState('adjust');

  // Adjust form
  const [adj, setAdj] = useState({ productId: '', warehouseId: '', mode: 'delta', qty: '', reason: 'correction' });
  // Count form
  const [count, setCount] = useState({ productId: '', warehouseId: '', countedQty: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  // Movement ledger
  const [movements, setMovements] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [ledgerError, setLedgerError] = useState('');
  const [filters, setFilters] = useState({ productId: '', warehouseId: '', type: '' });

  useEffect(() => {
    productsApi.list({ limit: 200 }).then((r) => setProducts(r.data)).catch(() => {});
    warehousesApi.list().then(setWarehouses).catch(() => {});
  }, []);

  const loadLedger = () => {
    setLedgerLoading(true);
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    stockApi.movements({ ...params, limit: 100 })
      .then(setMovements).catch((e) => setLedgerError(errorMessage(e))).finally(() => setLedgerLoading(false));
  };
  useEffect(loadLedger, [filters]);

  async function submitAdjust(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await stockApi.adjust({ ...adj, qty: Number(adj.qty) });
      setMsg({ ok: true, text: `Adjusted — new quantity: ${res.quantity}` });
      setAdj({ ...adj, qty: '' });
      loadLedger();
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function submitCount(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await stockApi.count({ ...count, countedQty: Number(count.countedQty) });
      setMsg({ ok: true, text: `Count recorded — system ${res.systemQty}, counted ${res.countedQty}, variance ${res.variance}` });
      setCount({ ...count, countedQty: '' });
      loadLedger();
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-slate-800">Stock &amp; Adjustments</h1>
      <p className="mb-5 text-sm text-slate-500">Manual adjustments, stock-take counts, and the full movement audit ledger.</p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Forms */}
        <div className="card p-5 lg:col-span-1">
          <div className="mb-4 flex gap-2">
            <button className={`btn ${tab === 'adjust' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('adjust')}>Adjust</button>
            <button className={`btn ${tab === 'count' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('count')}>Stock Take</button>
          </div>

          {msg && (
            <div className={`mb-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>
          )}

          {tab === 'adjust' ? (
            <form onSubmit={submitAdjust} className="space-y-3">
              <div>
                <label className="label">Product</label>
                <select className="input" required value={adj.productId} onChange={(e) => setAdj({ ...adj, productId: e.target.value })}>
                  <option value="">Select…</option>
                  {products.map((p) => <option key={p._id} value={p._id}>{p.sku} — {p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Warehouse</label>
                <select className="input" required value={adj.warehouseId} onChange={(e) => setAdj({ ...adj, warehouseId: e.target.value })}>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Mode</label>
                  <select className="input" value={adj.mode} onChange={(e) => setAdj({ ...adj, mode: e.target.value })}>
                    <option value="delta">Add / Remove (±)</option>
                    <option value="set">Set to value</option>
                  </select>
                </div>
                <div><label className="label">{adj.mode === 'set' ? 'New qty' : 'Change (±)'}</label><input type="number" className="input" required value={adj.qty} onChange={(e) => setAdj({ ...adj, qty: e.target.value })} /></div>
              </div>
              <div>
                <label className="label">Reason</label>
                <select className="input" value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })}>
                  {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <button className="btn-primary w-full" disabled={busy}>{busy ? <Spinner /> : 'Apply Adjustment'}</button>
            </form>
          ) : (
            <form onSubmit={submitCount} className="space-y-3">
              <div>
                <label className="label">Product</label>
                <select className="input" required value={count.productId} onChange={(e) => setCount({ ...count, productId: e.target.value })}>
                  <option value="">Select…</option>
                  {products.map((p) => <option key={p._id} value={p._id}>{p.sku} — {p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Warehouse</label>
                <select className="input" required value={count.warehouseId} onChange={(e) => setCount({ ...count, warehouseId: e.target.value })}>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
                </select>
              </div>
              <div><label className="label">Counted Quantity</label><input type="number" min="0" className="input" required value={count.countedQty} onChange={(e) => setCount({ ...count, countedQty: e.target.value })} /></div>
              <p className="text-xs text-slate-400">The system reconciles the on-hand quantity to your count and logs the variance.</p>
              <button className="btn-primary w-full" disabled={busy}>{busy ? <Spinner /> : 'Record Count'}</button>
            </form>
          )}
        </div>

        {/* Ledger */}
        <div className="card overflow-hidden lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-4">
            <h3 className="mr-auto font-semibold text-slate-700">Movement Ledger</h3>
            <select className="input max-w-[10rem]" value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
              <option value="">All types</option>
              {['IN', 'OUT', 'ADJUST', 'TRANSFER'].map((t) => <option key={t}>{t}</option>)}
            </select>
            <select className="input max-w-[12rem]" value={filters.warehouseId} onChange={(e) => setFilters({ ...filters, warehouseId: e.target.value })}>
              <option value="">All warehouses</option>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
          </div>
          <DataState loading={ledgerLoading} error={ledgerError} empty={!ledgerLoading && movements.length === 0}>
            <div className="max-h-[32rem] overflow-y-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="sticky top-0 bg-slate-50"><tr>
                  <th className="th">Date</th><th className="th">Product</th><th className="th">Warehouse</th><th className="th">Type</th><th className="th">Qty</th><th className="th">Reason</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((m) => (
                    <tr key={m._id}>
                      <td className="td text-xs text-slate-500">{fmtDate(m.createdAt)}</td>
                      <td className="td">{m.productId?.name || '—'}</td>
                      <td className="td text-xs">{m.warehouseId?.name || '—'}</td>
                      <td className="td"><Badge tone={TYPE_TONE[m.type]}>{m.type}</Badge></td>
                      <td className={`td font-semibold ${m.qty < 0 ? 'text-red-600' : 'text-green-600'}`}>{m.qty > 0 ? '+' : ''}{fmtNum(m.qty)}</td>
                      <td className="td text-xs text-slate-500">{m.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DataState>
        </div>
      </div>
    </div>
  );
}
