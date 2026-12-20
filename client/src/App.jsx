import { Routes, Route, Navigate } from 'react-router-dom';
import { RequireRole } from './auth';
import StaffLayout from './components/StaffLayout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Campus from './pages/Campus';
import Subjects from './pages/Subjects';
import Students from './pages/Students';
import Exams from './pages/Exams';
import Plans from './pages/Plans';
import PlanDetail from './pages/PlanDetail';
import Users from './pages/Users';
import StudentHome from './pages/StudentHome';

const STAFF = ['admin', 'officer'];

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/staff"
        element={
          <RequireRole roles={STAFF}>
            <StaffLayout />
          </RequireRole>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="campus" element={<Campus />} />
        <Route path="subjects" element={<Subjects />} />
        <Route path="students" element={<Students />} />
        <Route path="exams" element={<Exams />} />
        <Route path="plans" element={<Plans />} />
        <Route path="plans/:id" element={<PlanDetail />} />
        <Route
          path="users"
          element={
            <RequireRole roles={['admin']}>
              <Users />
            </RequireRole>
          }
        />
      </Route>
      <Route
        path="/student"
        element={
          <RequireRole roles={['student']}>
            <StudentHome />
          </RequireRole>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
