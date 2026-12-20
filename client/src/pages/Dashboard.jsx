import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import Alert from '../components/Alert';

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [slots, setSlots] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/stats'), api.get('/exams/slots')])
      .then(([a, b]) => {
        setS(a.data);
        setSlots(b.data);
      })
      .catch((e) => setError(errMsg(e)));
  }, []);

  const tiles = s
    ? [
        ['Buildings', s.buildings],
        ['Active halls', s.halls],
        ['Total seats', s.seats],
        ['Students', s.students],
        ['Exams', s.exams],
        ['Plans published', `${s.plans.published} / ${s.plans.draft + s.plans.published}`],
      ]
    : [];

  return (
    <>
      <h1>Dashboard</h1>
      <Alert>{error}</Alert>
      <div className="tiles">
        {tiles.map(([k, v]) => (
          <div className="tile" key={k}>
            <div className="tile-v">{v}</div>
            <div className="muted">{k}</div>
          </div>
        ))}
      </div>
      <section className="card">
        <h2>Upcoming exam slots</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Exams</th>
                <th>Students</th>
                <th>Plan</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((sl) => (
                <tr key={sl.date + sl.startTime}>
                  <td>{sl.date}</td>
                  <td>
                    {sl.startTime}–{sl.endTime}
                  </td>
                  <td>{sl.exams.map((e) => e.code).join(', ')}</td>
                  <td>{sl.students}</td>
                  <td>
                    {sl.plan ? (
                      <Link to={`/staff/plans/${sl.plan._id}`} className={`badge ${sl.plan.status}`}>
                        {sl.plan.status}
                      </Link>
                    ) : (
                      <Link to="/staff/plans" className="badge">
                        not generated
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
              {!slots.length && (
                <tr>
                  <td colSpan={5} className="muted">
                    No exams scheduled.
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
