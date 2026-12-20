/**
 * SeatWise seat allocator (pure – no database access, easy to unit test).
 *
 * Rule: two students of the same branch may not sit next to each other
 * in the same row (left/right) or the same column (front/back).
 *
 * Strategy: walk every hall seat by seat in row-major order. For each seat,
 * look at the already-filled neighbour to the LEFT and the one IN FRONT
 * (the only neighbours filled so far). Among branches that still have
 * students waiting and differ from both neighbours, pick the one with the
 * MOST students remaining. Largest-first keeps big branches from being
 * stranded at the end, and with two branches it produces a perfect
 * checkerboard. If no branch fits, the seat is left empty.
 */

export function seatLabel(row, col) {
  // 0 -> A, 25 -> Z, 26 -> AA ...
  let r = row;
  let letters = '';
  do {
    letters = String.fromCharCode(65 + (r % 26)) + letters;
    r = Math.floor(r / 26) - 1;
  } while (r >= 0);
  return `${letters}${col + 1}`;
}

/**
 * @param {Object} input
 * @param {Array<{id:string, rollNo:string, branch:string, examId:string}>} input.students
 * @param {Array<{id:string, name?:string, rows:number, cols:number}>} input.halls  (in fill order)
 * @returns {{allocations:Array, unallocated:string[], warnings:string[], stats:Object}}
 */
export function allocateSeats({ students, halls }) {
  const warnings = [];

  // 1. group students by branch; inside a branch keep exam then roll-number order
  const groups = new Map();
  for (const s of students) {
    if (!groups.has(s.branch)) groups.set(s.branch, []);
    groups.get(s.branch).push(s);
  }
  for (const list of groups.values()) {
    list.sort((a, b) =>
      String(a.examId).localeCompare(String(b.examId)) || a.rollNo.localeCompare(b.rollNo)
    );
  }
  const cursor = new Map([...groups.keys()].map((b) => [b, 0]));
  const remaining = (b) => groups.get(b).length - cursor.get(b);

  const totalSeats = halls.reduce((sum, h) => sum + h.rows * h.cols, 0);

  // 2. quick feasibility hints before we start
  if (students.length > totalSeats) {
    warnings.push(
      `Insufficient capacity: ${students.length} students but only ${totalSeats} seats in the selected halls.`
    );
  }
  for (const [branch, list] of groups) {
    // in a grid, one branch can occupy at most ~half the seats (checkerboard)
    const maxForOneBranch = halls.reduce((sum, h) => sum + Math.ceil((h.rows * h.cols) / 2), 0);
    if (list.length > maxForOneBranch) {
      warnings.push(
        `Branch ${branch} has ${list.length} students but separation rules allow at most ${maxForOneBranch} of them in the selected halls.`
      );
    }
  }

  // 3. greedy fill
  const allocations = [];
  let left = students.length;

  for (const hall of halls) {
    if (left === 0) break;
    const grid = Array.from({ length: hall.rows }, () => Array(hall.cols).fill(null));

    for (let r = 0; r < hall.rows && left > 0; r++) {
      for (let c = 0; c < hall.cols && left > 0; c++) {
        const leftNb = c > 0 ? grid[r][c - 1] : null;
        const frontNb = r > 0 ? grid[r - 1][c] : null;

        let best = null;
        for (const branch of groups.keys()) {
          if (remaining(branch) === 0 || branch === leftNb || branch === frontNb) continue;
          if (
            best === null ||
            remaining(branch) > remaining(best) ||
            (remaining(branch) === remaining(best) && branch < best)
          ) {
            best = branch;
          }
        }
        if (best === null) continue; // leave seat empty

        const student = groups.get(best)[cursor.get(best)];
        cursor.set(best, cursor.get(best) + 1);
        left--;
        grid[r][c] = best;
        allocations.push({
          studentId: student.id,
          examId: student.examId,
          hallId: hall.id,
          row: r,
          col: c,
          seatLabel: seatLabel(r, c),
          branch: best,
        });
      }
    }
  }

  // 4. whoever is left could not be seated
  const unallocated = [];
  for (const [branch, list] of groups) {
    for (let i = cursor.get(branch); i < list.length; i++) unallocated.push(list[i].id);
  }
  if (unallocated.length) {
    warnings.push(
      `${unallocated.length} student(s) could not be seated. Add more halls to the plan and regenerate.`
    );
  }

  const hallsUsed = new Set(allocations.map((a) => a.hallId)).size;
  return {
    allocations,
    unallocated,
    warnings,
    stats: {
      totalStudents: students.length,
      seated: allocations.length,
      totalSeats,
      hallsUsed,
      branches: Object.fromEntries([...groups].map(([b, l]) => [b, l.length])),
    },
  };
}

/**
 * Returns every pair of horizontally / vertically adjacent seats in the same hall
 * that hold the same branch. Used after manual swaps.
 */
export function findAdjacencyViolations(allocations) {
  const key = (h, r, c) => `${h}|${r}|${c}`;
  const hallOf = (a) => String(a.hallId ?? a.hall);
  const map = new Map(allocations.map((a) => [key(hallOf(a), a.row, a.col), a]));
  const violations = [];
  for (const a of allocations) {
    const h = hallOf(a);
    for (const [dr, dc] of [
      [0, 1],
      [1, 0],
    ]) {
      const b = map.get(key(h, a.row + dr, a.col + dc));
      if (b && b.branch === a.branch) violations.push([a, b]);
    }
  }
  return violations;
}
