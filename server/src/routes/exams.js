import { Router } from 'express';
import Exam from '../models/Exam.js';
import Subject from '../models/Subject.js';
import Student from '../models/Student.js';
import SeatingPlan from '../models/SeatingPlan.js';
import Allocation from '../models/Allocation.js';
import { protect, authorize, STAFF } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';
import { findTimetableConflicts, toMinutes } from '../services/conflicts.js';

const router = Router();
router.use(protect, authorize(...STAFF));

const FIELDS = ['subject', 'title', 'date', 'startTime', 'endTime'];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));

/** Map(subjectId -> Set(rollNo)) for the given subjects */
async function studentsBySubject(subjectIds) {
  const students = await Student.find({ subjects: { $in: subjectIds } }, 'rollNo subjects');
  const map = new Map(subjectIds.map((id) => [String(id), new Set()]));
  for (const s of students)
    for (const sub of s.subjects) if (map.has(String(sub))) map.get(String(sub)).add(s.rollNo);
  return map;
}

/** Throws 409 if any student of the candidate exam already has an overlapping exam */
async function assertNoConflicts(candidate) {
  if (toMinutes(candidate.endTime) <= toMinutes(candidate.startTime))
    throw httpError(400, 'End time must be after start time');
  const subject = await Subject.findById(candidate.subject);
  if (!subject) throw httpError(400, 'Subject not found');

  const sameDay = await Exam.find({ date: candidate.date }).populate('subject', 'code name');
  const others = sameDay.map((e) => ({
    _id: e._id,
    date: e.date,
    startTime: e.startTime,
    endTime: e.endTime,
    subjectId: e.subject._id,
    label: `${e.subject.code} – ${e.subject.name} (${e.startTime}-${e.endTime})`,
  }));
  const map = await studentsBySubject([subject._id, ...others.map((o) => o.subjectId)]);
  const conflicts = findTimetableConflicts({ ...candidate, subjectId: subject._id }, others, map);
  if (conflicts.length) {
    const total = new Set(conflicts.flatMap((c) => c.students)).size;
    throw httpError(409, `Timetable conflict: ${total} student(s) already have an overlapping exam`, conflicts);
  }
}

/** Published plans are locked; draft plans that include a changed exam are discarded (they are stale). */
async function guardPlans(examId) {
  const plans = await SeatingPlan.find({ exams: examId });
  if (plans.some((p) => p.status === 'published'))
    throw httpError(423, 'This exam belongs to a published seating plan and is locked');
  for (const p of plans) {
    await Allocation.deleteMany({ plan: p._id });
    await p.deleteOne();
  }
  return plans.length;
}

router.get('/', async (req, res) => {
  const q = {};
  if (req.query.date) q.date = req.query.date;
  res.json(await Exam.find(q).populate('subject').sort({ date: 1, startTime: 1 }));
});

// GET /api/exams/slots – exams grouped by (date, startTime) with student counts (aggregation pipeline)
router.get('/slots', async (_req, res) => {
  const slots = await Exam.aggregate([
    { $lookup: { from: 'subjects', localField: 'subject', foreignField: '_id', as: 'subject' } },
    { $unwind: '$subject' },
    { $lookup: { from: 'students', localField: 'subject._id', foreignField: 'subjects', as: 'students' } },
    {
      $group: {
        _id: { date: '$date', startTime: '$startTime' },
        endTime: { $max: '$endTime' },
        students: { $sum: { $size: '$students' } },
        exams: { $push: { _id: '$_id', code: '$subject.code', name: '$subject.name', branch: '$subject.branch' } },
      },
    },
    { $sort: { '_id.date': 1, '_id.startTime': 1 } },
    { $project: { _id: 0, date: '$_id.date', startTime: '$_id.startTime', endTime: 1, students: 1, exams: 1 } },
  ]);
  const plans = await SeatingPlan.find({}, 'date startTime status');
  const planOf = new Map(plans.map((p) => [`${p.date}|${p.startTime}`, p]));
  res.json(
    slots.map((s) => {
      const p = planOf.get(`${s.date}|${s.startTime}`);
      return { ...s, plan: p ? { _id: p._id, status: p.status } : null };
    })
  );
});

// POST /api/exams/check – dry-run conflict check used by the form
router.post('/check', async (req, res) => {
  try {
    await assertNoConflicts({ ...pick(req.body), _id: req.body?._id });
    res.json({ ok: true, conflicts: [] });
  } catch (err) {
    if (err.status === 409) return res.json({ ok: false, message: err.message, conflicts: err.details });
    throw err;
  }
});

router.post('/', async (req, res) => {
  const data = pick(req.body);
  await assertNoConflicts(data);
  const exam = await Exam.create(data);
  res.status(201).json(await exam.populate('subject'));
});

router.patch('/:id', async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  if (!exam) throw httpError(404, 'Exam not found');
  const data = { ...exam.toObject(), ...pick(req.body) };
  await assertNoConflicts({ ...data, _id: exam._id });
  const discarded = await guardPlans(exam._id);
  Object.assign(exam, pick(req.body));
  await exam.save();
  res.json({ exam: await exam.populate('subject'), discardedDraftPlans: discarded });
});

router.delete('/:id', async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  if (!exam) throw httpError(404, 'Exam not found');
  await guardPlans(exam._id);
  await exam.deleteOne();
  res.json({ message: 'Exam deleted' });
});

export default router;
