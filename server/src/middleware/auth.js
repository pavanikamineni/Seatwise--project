import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { httpError } from '../utils/httpError.js';

export const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });

/** Verifies the Bearer token and attaches req.user */
export async function protect(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw httpError(401, 'Not logged in');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw httpError(401, 'Session expired or invalid token');
  }
  const user = await User.findById(payload.id);
  if (!user || !user.isActive) throw httpError(401, 'Account not found or disabled');
  req.user = user;
  next();
}

/** Role guard: authorize('admin', 'officer') */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw httpError(403, 'You do not have access to this resource');
    next();
  };

export const STAFF = ['admin', 'officer'];
