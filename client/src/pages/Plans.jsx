import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import Alert from '../components/Alert';

export default function Plans() {
  const navigate = useNavigate();
  const [slots, setSlots] = useState([]);
  const [halls, setHalls] = useState([]);
  const [picking, setPicking] = useState(null); // slot being generated
  const [chosen, setChosen] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/exams/slots').then((r) => setSlots(r.data));
  useEffect(() => {
    load();
    api.get('/halls').then((r) => setHalls(r.data.filter((h) => h.isActive)));
  }, []);

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/plans/generate', { date: picking.date, startTime: picking.startTime, hallIds: chosen });
      navigate(`/staff/plans/${data.planId}`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const chosenSeats = halls.filter((h) => chosen.includes(h._id)).reduce((s, h) => s + h.rows * h.cols, 0);

  return (
    <>
      <h1>Seating plans</h1>
      <p className="muted">One plan per exam slot. Every exam that starts at the same date and time shares the selected halls.</p>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <section className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Exams</th>
                <th>Students</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => (
                <tr key={s.date + s.startTime}>
                  <td>{s.date}</td>
                  <td>
                    {s.startTime}–{s.endTime}
                  </td>
                  <td>
                    {s.exams.map((e) => (
                      <span key={e._id} className="chip">
                        {e.code} · {e.branch}
                      </span>
                    ))}
                  </td>
                  <td>{s.students}</td>
                  <td>{s.plan ? <span className={`badge ${s.plan.status}`}>{s.plan.status}</span> : <span className="muted">—</span>}</td>
                  <td className="row-actions">
                    {s.plan && (
                      <Link className="btn small ghost" to={`/staff/plans/${s.plan._id}`}>
                        Open
                      </Link>
                    )}
                    {s.plan?.status !== 'published' && (
                      <button
                        className="btn small"
                        onClick={() => {
                          setPicking(s);
                          setChosen([]);
                        }}
                      >
                        {s.plan ? 'Regenerate' : 'Generate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!slots.length && (
                <tr>
                  <td colSpan={6} className="muted">
                    Schedule exams first.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {picking && (
        <section className="card">
          <h2>
            Generate plan · {picking.date} {picking.startTime} · {picking.students} students
          </h2>
          <p className="muted">
            Pick halls, or leave all unticked to let SeatWise use every free active hall in building / floor order. Separation rules can leave
            some seats empty, so pick more seats than students.
          </p>
          <div className="hall-picks">
            {halls.map((h) => (
              <label key={h._id} className="check">
                <input
                  type="checkbox"
                  checked={chosen.includes(h._id)}
                  onChange={(e) => setChosen(e.target.checked ? [...chosen, h._id] : chosen.filter((id) => id !== h._id))}
                />
                <span>
                  {h.name} ({h.building?.code}) · {h.rows * h.cols} seats
                </span>
              </label>
            ))}
          </div>
          {chosen.length > 0 && (
            <p className={chosenSeats < picking.students ? 'warn-text' : 'muted'}>
              Selected capacity: {chosenSeats} seats for {picking.students} students
            </p>
          )}
          <div className="form-actions">
            <button className="btn" onClick={generate} disabled={busy}>
              {busy ? 'Allocating…' : 'Run allocation'}
            </button>
            <button className="btn ghost" onClick={() => setPicking(null)}>
              Cancel
            </button>
          </div>
        </section>
      )}
    </>
  );
}
