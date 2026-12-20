export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Two exams overlap when they are on the same date and their time ranges intersect. */
export function examsOverlap(a, b) {
  if (a.date !== b.date) return false;
  return toMinutes(a.startTime) < toMinutes(b.endTime) && toMinutes(b.startTime) < toMinutes(a.endTime);
}

/**
 * Pure conflict finder.
 * @param candidate        {date,startTime,endTime,subjectId}
 * @param otherExams       [{_id,date,startTime,endTime,subjectId,label}]
 * @param studentsBySubject Map(subjectId -> Set(rollNo))
 * @returns [{examId,label,students:[rollNo]}]
 */
export function findTimetableConflicts(candidate, otherExams, studentsBySubject) {
  const mine = studentsBySubject.get(String(candidate.subjectId)) || new Set();
  const conflicts = [];
  for (const other of otherExams) {
    if (String(other._id) === String(candidate._id)) continue;
    if (!examsOverlap(candidate, other)) continue;
    const theirs = studentsBySubject.get(String(other.subjectId)) || new Set();
    const clash = [...mine].filter((r) => theirs.has(r));
    if (clash.length) conflicts.push({ examId: other._id, label: other.label, students: clash.sort() });
  }
  return conflicts;
}
