import { useEffect, useState } from 'react';
import { usersApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DataState, Modal, Badge, fmtDate, Spinner } from '../components/ui.jsx';

const EMPTY = { name: '', email: '', password: '', role: 'staff' };

export default function Users() {
  const { user: current } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = () => {
    setLoading(true);
    usersApi.list().then(setUsers).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editing._id) {
        const payload = { name: editing.name, email: editing.email, role: editing.role };
        if (editing.password) payload.password = editing.password;
        await usersApi.update(editing._id, payload);
      } else {
        await usersApi.create(editing);
      }
      setEditing(null);
      load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(u) {
    if (!confirm(`Delete user "${u.name}"?`)) return;
    try { await usersApi.remove(u._id); load(); } catch (err) { alert(errorMessage(err)); }
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Users</h1>
          <p className="text-sm text-slate-500">Admin-only user management</p>
        </div>
        <button className="btn-primary" onClick={() => { setEditing({ ...EMPTY }); setFormError(''); }}>+ Add User</button>
      </div>

      <div className="card overflow-hidden">
        <DataState loading={loading} error={error} empty={!loading && users.length === 0}>
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50"><tr>
              <th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Created</th><th className="th text-right">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50">
                  <td className="td font-medium">{u.name} {u._id === current?._id && <span className="text-xs text-slate-400">(you)</span>}</td>
                  <td className="td">{u.email}</td>
                  <td className="td"><Badge tone={u.role}>{u.role}</Badge></td>
                  <td className="td text-xs text-slate-500">{fmtDate(u.createdAt)}</td>
                  <td className="td text-right">
                    <button className="text-xs text-slate-500 hover:underline" onClick={() => { setEditing({ ...u, password: '' }); setFormError(''); }}>Edit</button>
                    {u._id !== current?._id && (
                      <button className="ml-3 text-xs text-red-500 hover:underline" onClick={() => remove(u)}>Delete</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataState>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?._id ? 'Edit User' : 'Add User'}
        footer={<><button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" form="user-form" disabled={saving}>{saving ? <Spinner /> : 'Save'}</button></>}>
        {editing && (
          <form id="user-form" onSubmit={save} className="space-y-3">
            <div><label className="label">Name</label><input className="input" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div><label className="label">Email</label><input type="email" className="input" required value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></div>
            <div>
              <label className="label">Password {editing._id && <span className="text-xs text-slate-400">(leave blank to keep)</span>}</label>
              <input type="password" className="input" required={!editing._id} value={editing.password} onChange={(e) => setEditing({ ...editing, password: e.target.value })} />
            </div>
            <div>
              <label className="label">Role</label>
              <select className="input" value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="staff">Staff</option>
              </select>
            </div>
            {formError && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          </form>
        )}
      </Modal>
    </div>
  );
}
