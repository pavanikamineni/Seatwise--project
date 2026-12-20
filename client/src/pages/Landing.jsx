import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import Alert from '../components/Alert';

export default function Landing() {
  const [roll, setRoll] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const lookup = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    try {
      const { data } = await api.get(`/public/seat/${encodeURIComponent(roll.trim())}`);
      setResult(data);
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <div className="landing">
      <header className="topbar">
        <span className="brand">SeatWise</span>
        <Link to="/login" className="btn">
          Log in
        </Link>
      </header>

      <section className="hero">
        <h1>Find your exam seat</h1>
        <p className="muted">Enter your roll number to see your published hall and seat.</p>
        <form className="lookup" onSubmit={lookup}>
          <input value={roll} onChange={(e) => setRoll(e.target.value)} placeholder="e.g. 23EC001" required />
          <button className="btn">Search</button>
        </form>
        <Alert onClose={() => setError('')}>{error}</Alert>

        {result && (
          <div className="card result">
            <h3>
              {result.rollNo} · {result.name} <span className="badge">{result.branch}</span>
            </h3>
            {result.exams.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Subject</th>
                      <th>Building</th>
                      <th>Hall</th>
                      <th>Seat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.exams.map((x) => (
                      <tr key={x.examId}>
                        <td>{x.date}</td>
                        <td>
                          {x.startTime}–{x.endTime}
                        </td>
                        <td>
                          {x.subjectCode} {x.subjectName}
                        </td>
                        <td>
                          {x.seat.building}, {x.seat.floor}
                        </td>
                        <td>{x.seat.hall}</td>
                        <td>
                          <b>{x.seat.seat}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No seating plan has been published for you yet.</p>
            )}
          </div>
        )}
      </section>

      <section className="features">
        {[
          ['Automatic allocation', 'Seats are assigned so that students of the same branch never sit side by side or one behind another.'],
          ['Clash detection', 'Exams that overlap for any student are blocked before they are created.'],
          ['Visual planner', 'Officers review every hall as a seat grid, swap seats and publish the final plan.'],
          ['Hall tickets', 'Students log in to see their timetable and download a hall ticket.'],
        ].map(([t, d]) => (
          <div className="card" key={t}>
            <h3>{t}</h3>
            <p className="muted">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
