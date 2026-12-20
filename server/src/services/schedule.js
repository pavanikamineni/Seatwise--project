import Exam from '../models/Exam.js';
import Allocation from '../models/Allocation.js';

/**
 * Timetable for one student. Seat details are included only for PUBLISHED plans.
 */
export async function studentSchedule(student) {
  const exams = await Exam.find({ subject: { $in: student.subjects } })
    .populate('subject', 'code name')
    .sort({ date: 1, startTime: 1 })
    .lean();

  const allocations = await Allocation.find({ student: student._id })
    .populate({ path: 'plan', select: 'status' })
    .populate({ path: 'hall', select: 'name building floor', populate: [{ path: 'building', select: 'name code' }, { path: 'floor', select: 'number name' }] })
    .lean();
  const seatByExam = new Map(
    allocations.filter((a) => a.plan?.status === 'published').map((a) => [String(a.exam), a])
  );

  return exams.map((e) => {
    const a = seatByExam.get(String(e._id));
    return {
      examId: e._id,
      subjectCode: e.subject.code,
      subjectName: e.subject.name,
      title: e.title,
      date: e.date,
      startTime: e.startTime,
      endTime: e.endTime,
      seat: a
        ? {
            building: a.hall.building.name,
            buildingCode: a.hall.building.code,
            floor: a.hall.floor.name || `Floor ${a.hall.floor.number}`,
            hall: a.hall.name,
            seat: a.seatLabel,
          }
        : null,
    };
  });
}
