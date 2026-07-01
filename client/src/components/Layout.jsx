import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Badge } from './ui.jsx';
import AssistantWidget from './AssistantWidget.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '📊', end: true },
  { to: '/products', label: 'Products', icon: '📦' },
  { to: '/warehouses', label: 'Warehouses', icon: '🏬' },
  { to: '/suppliers', label: 'Suppliers', icon: '🚚' },
  { to: '/purchase-orders', label: 'Purchase Orders', icon: '🧾' },
  { to: '/sales-orders', label: 'Sales Orders', icon: '🛒' },
  { to: '/stock', label: 'Stock & Adjustments', icon: '🔧' },
  { to: '/reports', label: 'Reports', icon: '📈' },
  { to: '/users', label: 'Users', icon: '👥', roles: ['admin'] },
];

export default function Layout() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const items = NAV.filter((n) => !n.roles || hasRole(...n.roles));

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } fixed inset-y-0 left-0 z-40 w-64 transform bg-brand-800 text-brand-50 transition-transform md:static md:translate-x-0`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-brand-700 px-5">
          <span className="text-2xl">🧠</span>
          <div>
            <div className="text-lg font-bold leading-none">StockIQ</div>
            <div className="text-[11px] text-brand-200">AI Inventory</div>
          </div>
        </div>
        <nav className="space-y-1 p-3">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-brand-500 text-white' : 'text-brand-100 hover:bg-brand-700'
                }`
              }
            >
              <span className="text-base">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6">
          <button className="text-slate-500 md:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu">
            ☰
          </button>
          <div className="hidden text-sm text-slate-400 md:block">Inventory Management System</div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm font-medium text-slate-700">{user?.name}</div>
              <div className="text-xs text-slate-400">{user?.email}</div>
            </div>
            <Badge tone={user?.role}>{user?.role}</Badge>
            <button onClick={handleLogout} className="btn-secondary !px-3 !py-1.5 text-xs">
              Log out
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      <AssistantWidget />
    </div>
  );
}
