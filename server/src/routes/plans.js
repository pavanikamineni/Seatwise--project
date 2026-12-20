import { Router } from 'express';
import mongoose from 'mongoose';
import SeatingPlan from '../models/SeatingPlan.js';
import Allocation from '../models/Allocation.js';
import Exam from '../models/Exam.js';
import Hall from '../models/Hall.js';
import Student from '../models/Student.js';
import { protect, authorize, STAFF } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';
import { allocateSeats, findAdjacencyViolations, seatLabel } from '../services/allocator.js';
import { toMinutes } from '../services/conflicts.js';

const router = Router();
router.use(protect, authorize(...STAFF));

const hallOrder = (a, b) =>
  a.building.code.localeCompare(b.building.code) ||
  a.floor.number - b.floor.number ||
  a.name.localeCompare(b.name, undefined, { numeric: true });

async function loadPlan(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, 'Invalid plan id');
  const plan = await SeatingPlan.findById(id);
  if (!plan) throw httpError(404, 'Seating plan not found');
  return plan;
}

const assertDraft = (plan) => {
  if (plan.status === 'published') throw httpError(423, 'Plan is published and locked. Unpublish it to make changes.');
};

/** Halls already used by another plan whose time overlaps this slot */
async function busyHalls(date, startTime, endTime, excludePlanId) {
  const plans = await SeatingPlan.find({ date, _id: { $ne: excludePlanId } });
  const busy = new Set();
  for (const p of plans)
    if (toMinutes(p.startTime) < toMinutes(endTime) && toMinutes(startTime) < toMinutes(p.endTime))
      p.halls.forEach((h) => busy.add(String(h)));
  return busy;
}

router.get('/', async (_req, res) => {
  const plans = await SeatingPlan.find()
    .populate({ path: 'exams', populate: { path: 'subject', select: 'code name branch' } })
    .populate('halls', 'name rows cols')
    .sort({ date: 1, startTime: 1 });
  res.json(plans);
});

router.get('/:id', async (req, res) => {
  const plan = await loadPlan(req.params.id);
  await plan.populate([
    { path: 'exams', populate: { path: 'subject' } },
    { path: 'halls', populate: ['building', 'floor'] },
    { path: 'unallocated', select: 'rollNo name branch' },
    { path: 'generatedBy publishedBy', select: 'name' },
  ]);
  const allocations = await Allocation.find({ plan: plan._id })
    .populate('student', 'rollNo name branch')
    .populate({ path: 'exam', select: 'subject', populate: { path: 'subject', select: 'code name' } })
    .lean();
  res.json({ plan, allocations, violations: findAdjacencyViolations(allocations).length });
});

/**
 * POST /api/plans/generate  { date, startTime, hallIds?: [] }
 * Creates (or regenerates) the draft plan for every exam in that slot.
 */
router.post('/generate', async (req, res) => {
  const { date, startTime } = req.body || {};
  if (!date || !startTime) throw httpError(400, 'date and startTime are required');

  const exams = await Exam.find({ date, startTime }).populate('subject');
  if (!exams.length) throw httpError(404, 'No exams scheduled in this slot');
  const endTime = exams.map((e) => e.endTime).sort().at(-1);

  let plan = await SeatingPlan.findOne({ date, startTime });
  if (plan) assertDraft(plan);

  // students per exam
  const students = [];
  const seen = new Map();
  const warnings = [];
  for (const exam of exams) {
    const list = await Student.find({ subjects: exam.subject._id }, 'rollNo branch');
    for (const s of list) {
      if (seen.has(String(s._id))) {
        warnings.push(`${s.rollNo} is registered for two exams in this slot (${seen.get(String(s._id))}, ${exam.subject.code}); seated once.`);
        continue;
      }
      seen.set(String(s._id), exam.subject.code);
      students.push({ id: String(s._id), rollNo: s.rollNo, branch: s.branch, examId: String(exam._id) });
    }
  }
  if (!students.length) throw httpError(422, 'No students are registered for the exams in this slot');

  // halls
  const busy = await busyHalls(date, startTime, endTime, plan?._id);
  const hallQuery = { isActive: true };
  if (Array.isArray(req.body.hallIds) && req.body.hallIds.length) hallQuery._id = { $in: req.body.hallIds };
  let halls = (await Hall.find(hallQuery).populate('building floor')).sort(hallOrder);
  const clash = halls.filter((h) => busy.has(String(h._id)));
  if (clash.length && req.body.hallIds?.length)
    throw httpError(409, `Hall(s) already booked in an overlapping slot: ${clash.map((h) => h.name).join(', ')}`);
  halls = halls.filter((h) => !busy.has(String(h._id)));
  if (!halls.length) throw httpError(422, 'No free halls available for this slot');

  const result = allocateSeats({
    students,
    halls: halls.map((h) => ({ id: String(h._id), name: h.name, rows: h.rows, cols: h.cols })),
  });

  // only keep halls that actually received students
  const usedHallIds = new Set(result.allocations.map((a) => a.hallId));
  const planHalls = halls.filter((h) => usedHallIds.has(String(h._id)) || req.body.hallIds?.length);

  const data = {
    date,
    startTime,
    endTime,
    exams: exams.map((e) => e._id),
    halls: planHalls.map((h) => h._id),
    status: 'draft',
    totalStudents: students.length,
    unallocated: result.unallocated,
    warnings: [...warnings, ...result.warnings],
    generatedBy: req.user._id,
  };
  if (plan) Object.assign(plan, data);
  else plan = new SeatingPlan(data);
  await plan.save();

  await Allocation.deleteMany({ plan: plan._id });
  await Allocation.insertMany(
    result.allocations.map((a) => ({
      plan: plan._id,
      exam: a.examId,
      student: a.studentId,
      hall: a.hallId,
      row: a.row,
      col: a.col,
      seatLabel: a.seatLabel,
      branch: a.branch,
    }))
  );

  res.status(201).json({ planId: plan._id, stats: result.stats, warnings: plan.warnings, unallocated: result.unallocated.length });
});

/**
 * POST /api/plans/:id/swap  { from:{hall,row,col}, to:{hall,row,col}, force?:bool }
 * Swaps two seats, or moves a student into an empty seat. Rejects the change if it
 * breaks branch separation unless force=true.
 */
router.post('/:id/swap', async (req, res) => {
  const plan = await loadPlan(req.params.id);
  assertDraft(plan);
  const { from, to, force } = req.body || {};
  if (!from || !to) throw httpError(400, 'from and to seats are required');

  const halls = await Hall.find({ _id: { $in: [from.hall, to.hall] } });
  for (const seat of [from, to]) {
    const hall = halls.find((h) => String(h._id) === String(seat.hall));
    if (!hall || !plan.halls.some((h) => String(h) === String(seat.hall))) throw httpError(400, 'Seat is not in this plan');
    if (seat.row < 0 || seat.col < 0 || seat.row >= hall.rows || seat.col >= hall.cols) throw httpError(400, 'Seat out of range');
  }

  const at = (s) => Allocation.findOne({ plan: plan._id, hall: s.hall, row: s.row, col: s.col });
  const [a, b] = await Promise.all([at(from), at(to)]);
  if (!a && !b) throw httpError(400, 'Both seats are empty');

  // simulate and check separation in the affected halls
  const affected = await Allocation.find({ plan: plan._id, hall: { $in: [from.hall, to.hall] } }).lean();
  const sim = affected.map((x) => {
    if (a && String(x._id) === String(a._id)) return { ...x, hall: to.hall, row: to.row, col: to.col, hallId: to.hall };
    if (b && String(x._id) === String(b._id)) return { ...x, hall: from.hall, row: from.row, col: from.col, hallId: from.hall };
    return { ...x, hallId: x.hall };
  });
  const violations = findAdjacencyViolations(sim);
  if (violations.length && !force) {
    throw httpError(
      409,
      'This change seats same-branch students next to each other',
      violations.map(([x, y]) => `${x.branch}: ${seatLabel(x.row, x.col)} & ${seatLabel(y.row, y.col)}`)
    );
  }

  // two-phase update to respect the unique (plan, hall, row, col) index
  if (a) await Allocation.updateOne({ _id: a._id }, { row: -1, col: -1 });
  if (b) await Allocation.updateOne({ _id: b._id }, { hall: from.hall, row: from.row, col: from.col, seatLabel: seatLabel(from.row, from.col) });
  if (a) await Allocation.updateOne({ _id: a._id }, { hall: to.hall, row: to.row, col: to.col, seatLabel: seatLabel(to.row, to.col) });

  res.json({ message: b && a ? 'Seats swapped' : 'Student moved', violations: violations.length });
});

/** Seat an unallocated student in a free seat */
router.post('/:id/assign', async (req, res) => {
  const plan = await loadPlan(req.params.id);
  assertDraft(plan);
  const { studentId, hall: hallId, row, col, force } = req.body || {};
  if (!plan.unallocated.some((s) => String(s) === String(studentId))) throw httpError(400, 'Student is not in the unallocated list');
  const hall = await Hall.findById(hallId);
  if (!hall || !plan.halls.some((h) => String(h) === String(hallId))) throw httpError(400, 'Hall is not in this plan');
  if (row < 0 || col < 0 || row >= hall.rows || col >= hall.cols) throw httpError(400, 'Seat out of range');
  if (await Allocation.exists({ plan: plan._id, hall: hallId, row, col })) throw httpError(409, 'Seat is taken');

  const student = await Student.findById(studentId);
  const exam = await Exam.findOne({ _id: { $in: plan.exams }, subject: { $in: student.subjects } });
  const neighbours = await Allocation.find({
    plan: plan._id,
    hall: hallId,
    branch: student.branch,
    $or: [
      { row, col: col - 1 },
      { row, col: col + 1 },
      { row: row - 1, col },
      { row: row + 1, col },
    ],
  });
  if (neighbours.length && !force) throw httpError(409, 'A neighbouring seat has the same branch');

  await Allocation.create({ plan: plan._id, exam: exam._id, student: student._id, hall: hallId, row, col, seatLabel: seatLabel(row, col), branch: student.branch });
  plan.unallocated = plan.unallocated.filter((s) => String(s) !== String(studentId));
  await plan.save();
  res.json({ message: 'Student seated' });
});

router.post('/:id/publish', async (req, res) => {
  const plan = await loadPlan(req.params.id);
  assertDraft(plan);
  if (plan.unallocated.length)
    throw httpError(422, `${plan.unallocated.length} student(s) are not seated yet. Add halls and regenerate first.`);
  plan.status = 'published';
  plan.publishedBy = req.user._id;
  plan.publishedAt = new Date();
  await plan.save();
  res.json({ message: 'Plan published and locked' });
});

// Unlocking a published plan is an admin-only action
router.post('/:id/unpublish', authorize('admin'), async (req, res) => {
  const plan = await loadPlan(req.params.id);
  plan.status = 'draft';
  plan.publishedAt = undefined;
  await plan.save();
  res.json({ message: 'Plan moved back to draft' });
});

router.delete('/:id', async (req, res) => {
  const plan = await loadPlan(req.params.id);
  assertDraft(plan);
  await Allocation.deleteMany({ plan: plan._id });
  await plan.deleteOne();
  res.json({ message: 'Plan deleted' });
});

export default router;
