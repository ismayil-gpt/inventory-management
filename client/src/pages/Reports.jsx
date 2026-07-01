import { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { reportsApi, warehousesApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { DataState, fmtMoney, fmtNum } from '../components/ui.jsx';

function CsvButton({ path, params, children }) {
  const download = () => {
    const token = localStorage.getItem('token');
    fetch(reportsApi.csvUrl(path, params), { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${path}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      });
  };
  return <button className="btn-secondary !py-1.5 text-xs" onClick={download}>⬇ {children}</button>;
}

export default function Reports() {
  const [valuation, setValuation] = useState(null);
  const [pvs, setPvs] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([reportsApi.stockValuation(), reportsApi.purchaseVsSales({ days: 90 }), warehousesApi.list()])
      .then(([v, p, w]) => { setValuation(v); setPvs(p); setWarehouses(w); })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  // Downsample purchase-vs-sales to weekly buckets for a cleaner chart.
  const weekly = [];
  for (let i = 0; i < pvs.length; i += 7) {
    const slice = pvs.slice(i, i + 7);
    weekly.push({
      date: slice[0]?.date?.slice(5) || '',
      purchased: slice.reduce((s, d) => s + d.purchased, 0),
      sold: slice.reduce((s, d) => s + d.sold, 0),
    });
  }

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-slate-800">Reports</h1>
      <p className="mb-5 text-sm text-slate-500">Stock valuation, movement history and purchase-vs-sales trends. Exportable as CSV.</p>

      <DataState loading={loading} error={error}>
        {valuation && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Stock valuation */}
              <div className="card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-700">Stock Valuation by Category</h3>
                  <CsvButton path="stock-valuation">Export</CsvButton>
                </div>
                <div className="mb-4 rounded-lg bg-brand-50 p-3 text-center">
                  <div className="text-2xl font-bold text-brand-700">{fmtMoney(valuation.totals.value)}</div>
                  <div className="text-xs text-slate-500">{fmtNum(valuation.totals.units)} units in stock</div>
                </div>
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50"><tr><th className="th">Category</th><th className="th">Units</th><th className="th">Value</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {valuation.byCategory.map((c) => (
                      <tr key={c.category}>
                        <td className="td">{c.category}</td>
                        <td className="td">{fmtNum(c.units)}</td>
                        <td className="td font-medium">{fmtMoney(c.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Purchase vs sales */}
              <div className="card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-semibold text-slate-700">Purchases vs Sales (weekly, 90 days)</h3>
                  <CsvButton path="purchase-vs-sales" params={{ days: 90 }}>Export</CsvButton>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={weekly}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="purchased" name="Purchased (IN)" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="sold" name="Sold (OUT)" fill="#2e5395" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Movement history export */}
            <div className="card p-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-semibold text-slate-700">Stock Movement History</h3>
                <CsvButton path="stock-movements">Export full ledger</CsvButton>
              </div>
              <p className="text-sm text-slate-500">
                Download the complete, filterable movement ledger as CSV. Per-warehouse and per-product
                exports are available via the API query parameters.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {warehouses.map((w) => (
                  <CsvButton key={w._id} path="stock-movements" params={{ warehouseId: w._id }}>{w.name}</CsvButton>
                ))}
              </div>
            </div>
          </div>
        )}
      </DataState>
    </div>
  );
}
