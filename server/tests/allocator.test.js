import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocateSeats, findAdjacencyViolations, seatLabel } from '../src/services/allocator.js';
import { examsOverlap, findTimetableConflicts } from '../src/services/conflicts.js';

const make = (branch, n, exam = branch) =>
  Array.from({ length: n }, (_, i) => ({ id: `${branch}${i}`, rollNo: `${branch}${String(i).padStart(3, '0')}`, branch, examId: exam }));

test('seat labels', () => {
  assert.equal(seatLabel(0, 0), 'A1');
  assert.equal(seatLabel(1, 3), 'B4');
  assert.equal(seatLabel(25, 0), 'Z1');
  assert.equal(seatLabel(26, 0), 'AA1');
});

test('two equal branches give a full checkerboard with no violations', () => {
  const r = allocateSeats({ students: [...make('ECE', 24), ...make('CSE', 24)], halls: [{ id: 'H1', rows: 6, cols: 8 }] });
  assert.equal(r.allocations.length, 48);
  assert.equal(r.unallocated.length, 0);
  assert.equal(findAdjacencyViolations(r.allocations).length, 0);
});

test('four branches across several halls – everyone seated, no violations', () => {
  const students = [...make('ECE', 50), ...make('CSE', 50), ...make('EEE', 30), ...make('MECH', 30)];
  const halls = [
    { id: 'A', rows: 6, cols: 8 },
    { id: 'B', rows: 6, cols: 8 },
    { id: 'C', rows: 5, cols: 6 },
    { id: 'D', rows: 8, cols: 10 },
  ];
  const r = allocateSeats({ students, halls });
  assert.equal(r.unallocated.length, 0);
  assert.equal(r.allocations.length, 160);
  assert.equal(findAdjacencyViolations(r.allocations).length, 0);
  // nobody shares a seat
  const keys = new Set(r.allocations.map((a) => `${a.hallId}${a.row}${a.col}`));
  assert.equal(keys.size, 160);
});

test('single branch uses at most a checkerboard and reports overflow', () => {
  const r = allocateSeats({ students: make('ECE', 30), halls: [{ id: 'H', rows: 6, cols: 8 }] });
  assert.equal(r.allocations.length, 24); // ceil(48/2)
  assert.equal(r.unallocated.length, 6);
  assert.equal(findAdjacencyViolations(r.allocations).length, 0);
  assert.ok(r.warnings.some((w) => w.includes('could not be seated')));
});

test('insufficient capacity is flagged', () => {
  const r = allocateSeats({ students: [...make('A', 20), ...make('B', 20)], halls: [{ id: 'H', rows: 5, cols: 6 }] });
  assert.equal(r.allocations.length, 30);
  assert.equal(r.unallocated.length, 10);
  assert.ok(r.warnings[0].startsWith('Insufficient capacity'));
});

test('violation detector catches a bad manual layout', () => {
  const v = findAdjacencyViolations([
    { hallId: 'H', row: 0, col: 0, branch: 'ECE' },
    { hallId: 'H', row: 0, col: 1, branch: 'ECE' },
    { hallId: 'H', row: 1, col: 1, branch: 'CSE' },
    { hallId: 'H2', row: 0, col: 2, branch: 'ECE' },
  ]);
  assert.equal(v.length, 1);
});

test('exam overlap rules', () => {
  const a = { date: '2026-12-20', startTime: '09:30', endTime: '12:30' };
  assert.ok(examsOverlap(a, { date: '2026-12-20', startTime: '11:00', endTime: '13:00' }));
  assert.ok(!examsOverlap(a, { date: '2026-12-20', startTime: '12:30', endTime: '14:00' })); // back to back is fine
  assert.ok(!examsOverlap(a, { date: '2026-12-21', startTime: '09:30', endTime: '12:30' }));
});

test('timetable conflicts list the clashing students', () => {
  const map = new Map([
    ['S1', new Set(['R1', 'R2', 'R3'])],
    ['S2', new Set(['R3', 'R4'])],
    ['S3', new Set(['R1'])],
  ]);
  const candidate = { date: 'd', startTime: '10:00', endTime: '12:00', subjectId: 'S1' };
  const others = [
    { _id: 'e2', date: 'd', startTime: '11:00', endTime: '13:00', subjectId: 'S2', label: 'S2' },
    { _id: 'e3', date: 'd', startTime: '14:00', endTime: '16:00', subjectId: 'S3', label: 'S3' },
  ];
  const c = findTimetableConflicts(candidate, others, map);
  assert.equal(c.length, 1);
  assert.deepEqual(c[0].students, ['R3']);
});
