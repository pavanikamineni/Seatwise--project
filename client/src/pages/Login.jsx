import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { errMsg } from '../api';
import Alert from '../components/Alert';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(username, password);
      navigate(user.role === 'student' ? '/student' : '/staff');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center-page">
      <form className="card login" onSubmit={submit}>
        <Link to="/" className="brand">
          SeatWise
        </Link>
        <h2>Log in</h2>
        <Alert>{error}</Alert>
        <label>
          <span>Email (staff) or roll number (student)</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
        </label>
        <label>
          <span>Password</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button className="btn" disabled={busy}>
          {busy ? 'Signing in…' : 'Log in'}
        </button>
        <small className="muted">Students: your first password is your roll number.</small>
      </form>
    </div>
  );
}
