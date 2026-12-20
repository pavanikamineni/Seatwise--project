import { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../auth';
import Alert from '../components/Alert';

const PALETTE = ['#2a6fdb', '#e0702b', '#1f9d6b', '#b8437a', '#7a5af5', '#c49a1a', '#2b9bb4', '#8c5a3c'];
const seatName = (r, c) => {
  let s = '';
  let x = r;
  do {
    s = String.fromCharCode(65 + (x % 26)) + s;
    x = Math.floor(x / 26) - 1;
  } while (x >= 0);
  return `${s}${c + 1}`;
};

export default function PlanDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [hallIdx, setHallIdx] = useState(0);
  const [selected, setSelected] = useState(null); // {hall,row,col}
  const [pickStudent, setPickStudent] = useState(null); // unallocated student id
  const [search, setSearch] = useState('');
  const [highlight, setHighlight] = useState(null);
  const [msg, setMsg] = useState({});

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/plans/${id}`);
      setData(data);
    } catch (err) {
      setMsg({ error: errMsg(err) });
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  const seatMap = useMemo(() => {
    const m = new Map();
    data?.allocations.forEach((a) => m.set(`${a.hall}|${a.row}|${a.col}`, a));
    return m;
  }, [data]);

  const colours = useMemo(() => {
    const branches = [...new Set(data?.allocations.map((a) => a.branch) || [])].sort();
    return Object.fromEntries(branches.map((b, i) => [b, PALETTE[i % PALETTE.length]]));
  }, [data]);

  if (!data) return <Alert>{msg.error}</Alert>;
  const { plan } = data;
  const locked = plan.status === 'published';
  const hall = plan.halls[hallIdx];
  const countIn = (h) => data.allocations.filter((a) => a.hall === h._id).length;

  const act = async (fn, okText) => {
    setMsg({});
    try {
      await fn();
      setMsg({ ok: okText });
      await load();
    } catch (err) {
      setMsg({ error: errMsg(err) });
    }
  };

  const swap = async (from, to, force = false) => {
    try {
      const { data: r } = await api.post(`/plans/${id}/swap`, { from, to, force });
      setMsg({ ok: r.message });
      await load();
    } catch (err) {
      const d = err.response?.data;
      if (err.response?.status === 409 && !force && confirm(`${d.message}:\n${(d.details || []).join('\n')}\n\nDo it anyway?`)) return swap(from, to, true);
      setMsg({ error: errMsg(err) });
    }
  };

  const assign = async (seat, force = false) => {
    try {
      await api.post(`/plans/${id}/assign`, { studentId: pickStudent, hall: seat.hall, row: seat.row, col: seat.col, force });
      setPickStudent(null);
      setMsg({ ok: 'Student seated' });
      await load();
    } catch (err) {
      if (err.response?.status === 409 && !force && err.response.data.message.includes('neighbouring') && confirm(`${err.response.data.message}. Seat anyway?`))
        return assign(seat, true);
      setMsg({ error: errMsg(err) });
    }
  };

  const clickSeat = (row, col) => {
    if (locked) return;
    const seat = { hall: hall._id, row, col };
    const occupied = seatMap.get(`${hall._id}|${row}|${col}`);
    if (pickStudent) {
      if (occupied) return setMsg({ error: 'Pick an empty seat for the unallocated student.' });
      return assign(seat);
    }
    if (!selected) {
      if (occupied) setSelected(seat);
      return;
    }
    if (selected.hall === seat.hall && selected.row === row && selected.col === col) return setSelected(null);
    setSelected(null);
    swap(selected, seat);
  };

  const doSearch = (e) => {
    e.preventDefault();
    const q = search.trim().toUpperCase();
    const a = data.allocations.find((x) => x.student.rollNo === q);
    if (!a) return setMsg({ error: `${q} is not seated in this plan` });
    setHallIdx(plan.halls.findIndex((h) => h._id === a.hall));
    setHighlight(a._id);
    setMsg({ ok: `${a.student.rollNo} – ${a.student.name}: ${plan.halls.find((h) => h._id === a.hall).name}, seat ${a.seatLabel}` });
  };

  return (
    <>
      <Link to="/staff/plans" className="muted">
        ← All plans
      </Link>
      <div className="plan-head">
        <div>
          <h1>
            {plan.date} · {plan.startTime}–{plan.endTime} <span className={`badge ${plan.status}`}>{plan.status}</span>
          </h1>
          <div className="muted">
            {plan.exams.map((e) => `${e.subject.code} (${e.subject.branch})`).join(' · ')} — {data.allocations.length}/{plan.totalStudents} seated in{' '}
            {plan.halls.length} hall(s)
            {locked && plan.publishedAt && ` · published ${new Date(plan.publishedAt).toLocaleString('en-IN')} by ${plan.publishedBy?.name || '—'}`}
          </div>
        </div>
        <div className="form-actions">
          {!locked && (
            <>
              <button className="btn" disabled={plan.unallocated.length > 0} onClick={() => confirm('Publish and lock this plan? Students will see their seats.') && act(() => api.post(`/plans/${id}/publish`), 'Plan published and locked')}>
                Publish
              </button>
              <button className="btn danger" onClick={() => confirm('Delete this draft plan?') && api.delete(`/plans/${id}`).then(() => navigate('/staff/plans'))}>
                Delete draft
              </button>
            </>
          )}
          {locked && user.role === 'admin' && (
            <button className="btn ghost" onClick={() => confirm('Unlock this published plan?') && act(() => api.post(`/plans/${id}/unpublish`), 'Plan moved back to draft')}>
              Unpublish
            </button>
          )}
        </div>
      </div>

      <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
      <Alert type="success" onClose={() => setMsg({})}>
        {msg.ok}
      </Alert>
      {plan.warnings.map((w) => (
        <Alert key={w} type="warn">
          {w}
        </Alert>
      ))}
      {data.violations > 0 && <Alert type="warn">{data.violations} pair(s) of same-branch students sit next to each other (forced manual changes).</Alert>}

      {plan.unallocated.length > 0 && (
        <section className="card">
          <h3>Not seated ({plan.unallocated.length})</h3>
          <p className="muted">Click a student, then an empty seat. Or add halls and regenerate from the Seating plans page.</p>
          <div className="chips">
            {plan.unallocated.map((s) => (
              <button key={s._id} className={`chip ${pickStudent === s._id ? 'active' : ''}`} onClick={() => setPickStudent(pickStudent === s._id ? null : s._id)}>
                {s.rollNo} · {s.branch}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="planner-bar">
        <div className="tabs">
          {plan.halls.map((h, i) => (
            <button key={h._id} className={`tab ${i === hallIdx ? 'active' : ''}`} onClick={() => setHallIdx(i)}>
              {h.name} <small>({countIn(h)}/{h.rows * h.cols})</small>
            </button>
          ))}
        </div>
        <form onSubmit={doSearch} className="lookup small">
          <input placeholder="Find roll no" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn small">Find</button>
        </form>
      </div>

      <div className="legend">
        {Object.entries(colours).map(([b, c]) => (
          <span key={b}>
            <i style={{ background: c }} /> {b}
          </span>
        ))}
        <span>
          <i className="empty" /> empty
        </span>
        {!locked && <span className="muted">Click a seat, then another seat to swap (or an empty seat to move).</span>}
        {locked && <span className="muted">🔒 Published plans are read-only.</span>}
      </div>

      {hall && (
        <section className="card hall">
          <div className="hall-title">
            {hall.building?.name} · {hall.floor?.name || `Floor ${hall.floor?.number}`} · {hall.name}
          </div>
          <div className="board">FRONT · INVIGILATOR DESK</div>
          <div className="seat-grid" style={{ gridTemplateColumns: `repeat(${hall.cols}, minmax(64px, 1fr))` }}>
            {Array.from({ length: hall.rows }).flatMap((_, r) =>
              Array.from({ length: hall.cols }).map((__, c) => {
                const a = seatMap.get(`${hall._id}|${r}|${c}`);
                const isSel = selected && selected.hall === hall._id && selected.row === r && selected.col === c;
                return (
                  <button
                    key={`${r}-${c}`}
                    className={`seat ${a ? '' : 'empty'} ${isSel ? 'selected' : ''} ${a && a._id === highlight ? 'found' : ''}`}
                    style={a ? { background: colours[a.branch] } : undefined}
                    title={a ? `${a.student.rollNo} · ${a.student.name} · ${a.exam?.subject?.code}` : 'Empty'}
                    onClick={() => clickSeat(r, c)}
                    disabled={locked}
                  >
                    <small>{seatName(r, c)}</small>
                    <span>{a ? a.student.rollNo : ''}</span>
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}
    </>
  );
}
