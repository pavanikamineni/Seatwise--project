import { Router } from 'express';
import Student from '../models/Student.js';
import { protect, authorize } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';
import { studentSchedule } from '../services/schedule.js';
import { writeHallTicket } from '../utils/hallTicket.js';

const router = Router();
router.use(protect, authorize('student'));

async function myStudent(req) {
  const s = await Student.findById(req.user.student);
  if (!s) throw httpError(404, 'Student profile not found');
  return s;
}

router.get('/exams', async (req, res) => {
  const student = await myStudent(req);
  res.json({
    student: { rollNo: student.rollNo, name: student.name, branch: student.branch, semester: student.semester },
    exams: await studentSchedule(student),
  });
});

router.get('/hall-ticket', async (req, res) => {
  const student = await myStudent(req);
  const schedule = await studentSchedule(student);
  if (!schedule.some((s) => s.seat)) throw httpError(404, 'No published seat allocation yet');
  writeHallTicket(res, student, schedule);
});

export default router;
