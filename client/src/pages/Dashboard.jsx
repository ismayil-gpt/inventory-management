import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts';
import { reportsApi, aiApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { DataState, Badge, fmtMoney, fmtNum } from '../components/ui.jsx';

const PIE_COLORS = ['#2e5395', '#4d80c4', '#7ba3d8', '#adc7e9', '#f59e0b', '#10b981', '#ef4444'];

function Kpi({ label, value, icon, accent }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <div className={`flex h-12 w-12 items-center justify-center rounded-lg text-2xl ${accent}`}>{icon}</div>
      <div>
        <div className="text-2xl font-bold text-slate-800">{value}</div>
        <div className="text-sm text-slate-500">{label}</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [reorders, setReorders] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([reportsApi.dashboard(), aiApi.reorderSuggestions(), aiApi.anomalies()])
      .then(([d, r, a]) => {
        setData(d);
        setReorders(r);
        setAnomalies(a);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-slate-800">Dashboard</h1>
      <p className="mb-5 text-sm text-slate-500">Real-time overview of stock, movements and AI insights.</p>

      <DataState loading={loading} error={error}>
        {data && (
          <div className="space-y-6">
            {/* KPI cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi label="Total SKUs" value={fmtNum(data.kpis.totalSkus)} icon="📦" accent="bg-brand-50 text-brand-600" />
              <Kpi label="Total Stock Value" value={fmtMoney(data.kpis.totalStockValue)} icon="💰" accent="bg-green-50 text-green-600" />
              <Kpi label="Low-Stock Items" value={fmtNum(data.kpis.lowStockCount)} icon="⚠️" accent="bg-amber-50 text-amber-600" />
              <Kpi label="Pending POs" value={fmtNum(data.kpis.pendingPurchaseOrders)} icon="🧾" accent="bg-purple-50 text-purple-600" />
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="card p-5 lg:col-span-2">
                <h3 className="mb-4 font-semibold text-slate-700">Stock Movement Trend (last 30 days)</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={data.movementTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(5)} interval={4} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="in" name="Stock In" stroke="#10b981" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="out" name="Stock Out" stroke="#2e5395" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="card p-5">
                <h3 className="mb-4 font-semibold text-slate-700">Stock Value by Category</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={data.stockValueByCategory}
                      dataKey="value"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      label={(e) => e.category}
                      labelLine={false}
                      fontSize={10}
                    >
                      {data.stockValueByCategory.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => fmtMoney(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="card p-5">
                <h3 className="mb-4 font-semibold text-slate-700">Top 5 Fast Movers</h3>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={data.topMovers} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={110} />
                    <Tooltip />
                    <Bar dataKey="units" name="Units sold" fill="#4d80c4" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* AI insight panel */}
              <div className="card p-5 lg:col-span-2">
                <div className="mb-4 flex items-center gap-2">
                  <span className="text-lg">🧠</span>
                  <h3 className="font-semibold text-slate-700">AI Insights</h3>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-600">Reorder Suggestions</h4>
                      <Link to="/purchase-orders" className="text-xs text-brand-500 hover:underline">
                        Create PO →
                      </Link>
                    </div>
                    {reorders.length === 0 ? (
                      <p className="text-xs text-slate-400">Everything is well-stocked. 🎉</p>
                    ) : (
                      <ul className="space-y-2">
                        {reorders.slice(0, 5).map((r) => (
                          <li key={r.productId} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                            <div>
                              <div className="text-sm font-medium text-slate-700">{r.name}</div>
                              <div className="text-xs text-slate-400">
                                {r.onHand} on hand · order {r.suggestedQty}
                              </div>
                            </div>
                            <Badge tone={r.urgency}>{r.urgency}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h4 className="mb-2 text-sm font-semibold text-slate-600">Anomaly Flags</h4>
                    {anomalies.length === 0 ? (
                      <p className="text-xs text-slate-400">No unusual stock movements detected.</p>
                    ) : (
                      <ul className="space-y-2">
                        {anomalies.slice(0, 5).map((a) => (
                          <li key={a.movementId} className="rounded-lg bg-red-50 px-3 py-2">
                            <div className="text-sm font-medium text-slate-700">{a.name}</div>
                            <div className="text-xs text-red-600">{a.note} (z={a.zScore})</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </DataState>
    </div>
  );
}
