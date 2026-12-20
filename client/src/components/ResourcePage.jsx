import { useEffect, useState, useCallback } from 'react';
import api, { errMsg } from '../api';
import Alert from './Alert';

/**
 * Generic list + add/edit form for simple master data.
 * fields: [{ name, label, type: 'text'|'number'|'select'|'checkbox', options:[{value,label}], required, toForm(row), fromForm(value) }]
 * columns: [{ label, render(row) }]
 */
export default function ResourcePage({ title, endpoint, fields, columns, params, emptyRow = {}, children, onChanged }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyRow);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(endpoint, { params });
      setRows(data);
    } catch (e) {
      setError(errMsg(e));
    }
  }, [endpoint, JSON.stringify(params)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = { ...form };
      for (const f of fields) {
        if (f.type === 'number' && body[f.name] !== '') body[f.name] = Number(body[f.name]);
        if (f.fromForm) body[f.name] = f.fromForm(body[f.name]);
      }
      if (editing) await api.patch(`${endpoint}/${editing}`, body);
      else await api.post(endpoint, body);
      setForm(emptyRow);
      setEditing(null);
      await load();
      onChanged?.();
    } catch (e2) {
      setError(errMsg(e2));
    } finally {
      setBusy(false);
    }
  };

  const edit = (row) => {
    const next = {};
    for (const f of fields) next[f.name] = f.toForm ? f.toForm(row) : row[f.name] ?? '';
    setForm(next);
    setEditing(row._id);
  };

  const remove = async (row) => {
    if (!confirm('Delete this record?')) return;
    try {
      await api.delete(`${endpoint}/${row._id}`);
      await load();
      onChanged?.();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <section className="card">
      <h2>{title}</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <form className="form-row" onSubmit={submit}>
        {fields.map((f) => (
          <label key={f.name} className={f.type === 'checkbox' ? 'check' : ''}>
            <span>{f.label}</span>
            {f.type === 'select' ? (
              <select value={form[f.name] ?? ''} required={f.required} onChange={(e) => set(f.name, e.target.value)}>
                <option value="">Select…</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === 'checkbox' ? (
              <input type="checkbox" checked={!!form[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
            ) : (
              <input
                type={f.type || 'text'}
                value={form[f.name] ?? ''}
                required={f.required}
                min={f.min}
                placeholder={f.placeholder}
                onChange={(e) => set(f.name, e.target.value)}
              />
            )}
          </label>
        ))}
        <div className="form-actions">
          <button className="btn" disabled={busy}>
            {editing ? 'Save' : 'Add'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setEditing(null);
                setForm(emptyRow);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
      {children}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.label}>{c.label}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id}>
                {columns.map((c) => (
                  <td key={c.label}>{c.render(r)}</td>
                ))}
                <td className="row-actions">
                  <button className="btn small ghost" onClick={() => edit(r)}>
                    Edit
                  </button>
                  <button className="btn small danger" onClick={() => remove(r)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={columns.length + 1} className="muted">
                  Nothing here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
