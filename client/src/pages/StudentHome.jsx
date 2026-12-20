import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { download, errMsg } from '../api';
import { useAuth } from '../auth';
import Alert from '../components/Alert';

export default function StudentHome() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState({});

  useEffect(() => {
    api.get('/me/exams').then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  }, []);

  const changePw = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', pw);
      setPw({ currentPassword: '', newPassword: '' });
      setPwMsg({ ok: 'Password changed' });
    } catch (err) {
      setPwMsg({ error: errMsg(err) });
    }
  };

  const hasSeats = data?.exams.some((x) => x.seat);

  return (
    <div className="student-page">
      <header className="topbar">
        <span className="brand">SeatWise</span>
        <button className="btn ghost" onClick={() => { logout(); navigate('/'); }}>
          Log out
        </button>
      </header>
      <main className="narrow">
        <Alert>{error}</Alert>
        {data && (
          <>
            <section className="card">
              <h1>{data.student.name}</h1>
              <div className="muted">
                {data.student.rollNo} · {data.student.branch} · Semester {data.student.semester}
              </div>
              <div className="form-actions">
                <button
                  className="btn"
                  disabled={!hasSeats}
                  onClick={() => download('/me/hall-ticket', `hall-ticket-${data.student.rollNo}.pdf`).catch((e) => setError(errMsg(e)))}
                >
                  Download hall ticket (PDF)
                </button>
              </div>
              {!hasSeats && <small className="muted">Your hall ticket will be available once the seating plan is published.</small>}
            </section>

            <section className="card">
              <h2>Exam timetable</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Subject</th>
                      <th>Hall</th>
                      <th>Seat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.exams.map((x) => (
                      <tr key={x.examId}>
                        <td>{x.date}</td>
                        <td>
                          {x.startTime}–{x.endTime}
                        </td>
                        <td>
                          {x.subjectCode} {x.subjectName}
                        </td>
                        <td>{x.seat ? `${x.seat.hall} (${x.seat.buildingCode}, ${x.seat.floor})` : <span className="muted">Not published</span>}</td>
                        <td>{x.seat ? <b>{x.seat.seat}</b> : '—'}</td>
                      </tr>
                    ))}
                    {!data.exams.length && (
                      <tr>
                        <td colSpan={5} className="muted">
                          No exams scheduled for you.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card">
              <h2>Change password</h2>
              <Alert>{pwMsg.error}</Alert>
              <Alert type="success">{pwMsg.ok}</Alert>
              <form className="form-row" onSubmit={changePw}>
                <label>
                  <span>Current</span>
                  <input type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
                </label>
                <label>
                  <span>New (min 6)</span>
                  <input type="password" required minLength={6} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
                </label>
                <div className="form-actions">
                  <button className="btn">Update</button>
                </div>
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
