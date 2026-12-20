import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import Student from '../models/Student.js';
import { httpError } from '../utils/httpError.js';
import { studentSchedule } from '../services/schedule.js';

const router = Router();
router.use(rateLimit({ windowMs: 60 * 1000, limit: 60 }));

// GET /api/public/seat/:rollNo – published seats only, no personal contact data
router.get('/seat/:rollNo', async (req, res) => {
  const student = await Student.findOne({ rollNo: String(req.params.rollNo).toUpperCase().trim() });
  if (!student) throw httpError(404, 'No student with that roll number');
  const schedule = (await studentSchedule(student)).filter((s) => s.seat);
  res.json({ rollNo: student.rollNo, name: student.name, branch: student.branch, exams: schedule });
});

export default router;
