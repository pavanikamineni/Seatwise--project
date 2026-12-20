import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import User from '../models/User.js';
import { protect, authorize, signToken } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';

const router = Router();

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { message: 'Too many login attempts, try again later' } });

const publicUser = (u) => ({ id: u._id, name: u.name, username: u.username, role: u.role, student: u.student });

// POST /api/auth/login  { username, password }  (username = email for staff, roll number for students)
router.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) throw httpError(400, 'Username and password are required');
  const user = await User.findOne({ username: String(username).toLowerCase().trim() }).select('+password');
  if (!user || !user.isActive || !(await user.matchPassword(password))) throw httpError(401, 'Invalid credentials');
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', protect, (req, res) => res.json(publicUser(req.user)));

router.post('/change-password', protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) throw httpError(400, 'New password must be at least 6 characters');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(currentPassword || ''))) throw httpError(401, 'Current password is wrong');
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated' });
});

/* ---------- staff account management (admin only) ---------- */
router.get('/users', protect, authorize('admin'), async (_req, res) => {
  res.json(await User.find({ role: { $in: ['admin', 'officer'] } }).sort({ role: 1, name: 1 }));
});

router.post('/users', protect, authorize('admin'), async (req, res) => {
  const { name, username, password, role } = req.body || {};
  if (!['admin', 'officer'].includes(role)) throw httpError(400, 'Role must be admin or officer');
  const user = await User.create({ name, username, password, role });
  res.status(201).json(publicUser(user));
});

router.patch('/users/:id', protect, authorize('admin'), async (req, res) => {
  const user = await User.findById(req.params.id).select('+password');
  if (!user || user.role === 'student') throw httpError(404, 'User not found');
  if (String(user._id) === String(req.user._id) && req.body.isActive === false)
    throw httpError(400, 'You cannot disable your own account');
  for (const k of ['name', 'isActive', 'password']) if (req.body[k] !== undefined) user[k] = req.body[k];
  await user.save();
  res.json(publicUser(user));
});

export default router;
