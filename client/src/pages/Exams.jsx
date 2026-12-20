import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import Alert from '../components/Alert';

const EMPTY = { subject: '', title: 'End Semester', date: '', startTime: '09:30', endTime: '12:30' };

export default function Exams() {
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [check, setCheck] = useState(null);
  const [msg, setMsg] = useState({});

  const load = () => api.get('/exams').then((r) => setExams(r.data));
  useEffect(() => {
    load();
    api.get('/subjects').then((r) => setSubjects(r.data));
  }, []);

  // live timetable-conflict check while the officer fills the form
  useEffect(() => {
    const { subject, date, startTime, endTime } = form;
    if (!subject || !date || !startTime || !endTime) return setCheck(null);
    const t = setTimeout(async () => {
      try {
        const { data } = await api.post('/exams/check', { ...form, _id: editing });
        setCheck(data);
      } catch (err) {
        setCheck({ ok: false, message: errMsg(err), conflicts: [] });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [form, editing]);

  const submit = async (e) => {
    e.preventDefault();
    setMsg({});
    try {
      if (editing) {
        const { data } = await api.patch(`/exams/${editing}`, form);
        setMsg({ ok: data.discardedDraftPlans ? 'Exam updated. The draft seating plan for its slot was discarded; regenerate it.' : 'Exam updated.' });
      } else {
        await api.post('/exams', form);
        setMsg({ ok: 'Exam scheduled.' });
      }
      setForm(EMPTY);
      setEditing(null);
      load();
    } catch (err) {
      setMsg({ error: errMsg(err) });
    }
  };

  const remove = async (x) => {
    if (!confirm(`Delete the ${x.subject.code} exam?`)) return;
    try {
      await api.delete(`/exams/${x._id}`);
      load();
    } catch (err) {
      setMsg({ error: errMsg(err) });
    }
  };

  return (
    <>
      <h1>Exams</h1>
      <section className="card">
        <h2>{editing ? 'Edit exam' : 'Schedule an exam'}</h2>
        <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
        <Alert type="success" onClose={() => setMsg({})}>
          {msg.ok}
        </Alert>
        <form className="form-row" onSubmit={submit}>
          <label>
            <span>Subject</span>
            <select required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
              <option value="">Select…</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.code} – {s.name} ({s.branch})
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Title</span>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </label>
          <label>
            <span>Date</span>
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <label>
            <span>Start</span>
            <input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          </label>
          <label>
            <span>End</span>
            <input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          </label>
          <div className="form-actions">
            <button className="btn" disabled={check && !check.ok}>
              {editing ? 'Save' : 'Schedule'}
            </button>
            {editing && (
              <button type="button" className="btn ghost" onClick={() => { setEditing(null); setForm(EMPTY); }}>
                Cancel
              </button>
            )}
          </div>
        </form>
        {check?.ok && <Alert type="success">No timetable conflicts.</Alert>}
        {check && !check.ok && (
          <Alert>
            {check.message}
            <ul>
              {(check.conflicts || []).map((c) => (
                <li key={c.examId}>
                  {c.label}: {c.students.slice(0, 8).join(', ')}
                  {c.students.length > 8 && ` +${c.students.length - 8} more`}
                </li>
              ))}
            </ul>
          </Alert>
        )}
      </section>

      <section className="card">
        <h2>Scheduled exams</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Subject</th>
                <th>Branch</th>
                <th>Title</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {exams.map((x) => (
                <tr key={x._id}>
                  <td>{x.date}</td>
                  <td>
                    {x.startTime}–{x.endTime}
                  </td>
                  <td>
                    {x.subject.code} {x.subject.name}
                  </td>
                  <td>{x.subject.branch}</td>
                  <td>{x.title}</td>
                  <td className="row-actions">
                    <button
                      className="btn small ghost"
                      onClick={() => {
                        setEditing(x._id);
                        setForm({ subject: x.subject._id, title: x.title || '', date: x.date, startTime: x.startTime, endTime: x.endTime });
                      }}
                    >
                      Edit
                    </button>
                    <button className="btn small danger" onClick={() => remove(x)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!exams.length && (
                <tr>
                  <td colSpan={6} className="muted">
                    No exams yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
