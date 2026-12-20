import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../auth';

const links = [
  { to: '/staff', label: 'Dashboard', end: true },
  { to: '/staff/campus', label: 'Buildings & Halls' },
  { to: '/staff/subjects', label: 'Subjects' },
  { to: '/staff/students', label: 'Students' },
  { to: '/staff/exams', label: 'Exams' },
  { to: '/staff/plans', label: 'Seating Plans' },
];

export default function StaffLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">SeatWise</div>
        <nav onClick={() => setOpen(false)}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              {l.label}
            </NavLink>
          ))}
          {user.role === 'admin' && <NavLink to="/staff/users">Staff accounts</NavLink>}
        </nav>
        <div className="sidebar-foot">
          <div>{user.name}</div>
          <small className="muted">{user.role}</small>
          <button
            className="btn ghost"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Log out
          </button>
        </div>
      </aside>
      <main className="content">
        <button className="btn ghost menu-btn" onClick={() => setOpen(!open)}>
          ☰ Menu
        </button>
        <Outlet />
      </main>
    </div>
  );
}
