import { Router } from 'express';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import User from '../models/User.js';
import Allocation from '../models/Allocation.js';
import SeatingPlan from '../models/SeatingPlan.js';
import { protect, authorize, STAFF } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';

const router = Router();
router.use(protect, authorize(...STAFF));

const FIELDS = ['rollNo', 'name', 'branch', 'semester', 'email', 'subjects'];
const pick = (body) => Object.fromEntries(FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

async function resolveSubjects(body) {
  if (Array.isArray(body.subjectCodes)) {
    const codes = body.subjectCodes.map((c) => String(c).toUpperCase().trim()).filter(Boolean);
    const subjects = await Subject.find({ code: { $in: codes } });
    const missing = codes.filter((c) => !subjects.some((s) => s.code === c));
    if (missing.length) throw httpError(400, `Unknown subject code(s): ${missing.join(', ')}`);
    body.subjects = subjects.map((s) => s._id);
  }
  return body;
}

/** every student gets a login: username = roll number, initial password = roll number */
async function ensureLogin(student) {
  const username = student.rollNo.toLowerCase();
  const existing = await User.findOne({ username });
  if (existing) {
    if (String(existing.student) !== String(student._id)) {
      existing.student = student._id;
      existing.name = student.name;
      await existing.save();
    }
    return;
  }
  await User.create({ name: student.name, username, password: student.rollNo, role: 'student', student: student._id });
}

router.get('/', async (req, res) => {
  const q = {};
  if (req.query.branch) q.branch = String(req.query.branch).toUpperCase();
  if (req.query.semester) q.semester = Number(req.query.semester);
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    q.$or = [{ rollNo: rx }, { name: rx }];
  }
  res.json(await Student.find(q).populate('subjects', 'code name').sort({ rollNo: 1 }));
});

router.post('/', async (req, res) => {
  const body = await resolveSubjects({ ...req.body });
  const student = await Student.create(pick(body));
  await ensureLogin(student);
  res.status(201).json(await student.populate('subjects', 'code name'));
});

// POST /api/students/bulk  { students: [{rollNo,name,branch,semester,email,subjectCodes:[...]}] }
router.post('/bulk', async (req, res) => {
  const rows = req.body?.students;
  if (!Array.isArray(rows) || !rows.length) throw httpError(400, 'Send { students: [...] }');
  const result = { created: 0, updated: 0, errors: [] };
  for (const [i, row] of rows.entries()) {
    try {
      const body = pick(await resolveSubjects({ ...row }));
      body.rollNo = String(body.rollNo || '').toUpperCase().trim();
      const existed = await Student.exists({ rollNo: body.rollNo });
      const student = await Student.findOneAndUpdate({ rollNo: body.rollNo }, body, {
        upsert: true,
        returnDocument: 'after',
        runValidators: true,
        setDefaultsOnInsert: true,
      });
      await ensureLogin(student);
      existed ? result.updated++ : result.created++;
    } catch (err) {
      result.errors.push({ row: i + 1, rollNo: row.rollNo, message: err.message });
    }
  }
  res.status(result.errors.length && !result.created && !result.updated ? 400 : 200).json(result);
});

router.patch('/:id', async (req, res) => {
  const body = pick(await resolveSubjects({ ...req.body }));
  delete body.rollNo; // roll number is the login id – keep it stable
  const student = await Student.findByIdAndUpdate(req.params.id, body, { returnDocument: 'after', runValidators: true }).populate(
    'subjects',
    'code name'
  );
  if (!student) throw httpError(404, 'Student not found');
  await User.updateOne({ student: student._id }, { name: student.name });
  res.json(student);
});

router.delete('/:id', async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw httpError(404, 'Student not found');
  const planIds = await Allocation.distinct('plan', { student: student._id });
  if (await SeatingPlan.exists({ _id: { $in: planIds }, status: 'published' }))
    throw httpError(423, 'Student is seated in a published plan and cannot be deleted');
  await Allocation.deleteMany({ student: student._id });
  await User.deleteOne({ student: student._id });
  await student.deleteOne();
  res.json({ message: 'Student deleted' });
});

export default router;
