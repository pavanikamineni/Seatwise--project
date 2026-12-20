import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import Alert from '../components/Alert';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'officer' });
  const [msg, setMsg] = useState({});

  const load = () => api.get('/auth/users').then((r) => setUsers(r.data));
  useEffect(() => {
    load();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/users', form);
      setForm({ name: '', username: '', password: '', role: 'officer' });
      setMsg({ ok: 'Account created' });
      load();
    } catch (err) {
      setMsg({ error: errMsg(err) });
    }
  };

  const toggle = async (u) => {
    try {
      await api.patch(`/auth/users/${u._id}`, { isActive: !u.isActive });
      load();
    } catch (err) {
      setMsg({ error: errMsg(err) });
    }
  };

  return (
    <>
      <h1>Staff accounts</h1>
      <section className="card">
        <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
        <Alert type="success" onClose={() => setMsg({})}>
          {msg.ok}
        </Alert>
        <form className="form-row" onSubmit={submit}>
          {[
            ['name', 'Name', 'text'],
            ['username', 'Email', 'email'],
            ['password', 'Password', 'password'],
          ].map(([k, l, t]) => (
            <label key={k}>
              <span>{l}</span>
              <input type={t} required minLength={k === 'password' ? 6 : undefined} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            </label>
          ))}
          <label>
            <span>Role</span>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="officer">Exam officer</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <div className="form-actions">
            <button className="btn">Create</button>
          </div>
        </form>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.username}</td>
                  <td>{u.role}</td>
                  <td>{u.isActive ? 'Active' : 'Disabled'}</td>
                  <td className="row-actions">
                    <button className="btn small ghost" onClick={() => toggle(u)}>
                      {u.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
