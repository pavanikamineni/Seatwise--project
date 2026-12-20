/**
 * Demo data: 1 admin, 1 officer, 2 buildings, 5 halls, 4 branches, 160 students, 6 exams.
 * Run:  npm run seed     (WARNING: wipes the seatwise database)
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Building from './models/Building.js';
import Floor from './models/Floor.js';
import Hall from './models/Hall.js';
import Subject from './models/Subject.js';
import Student from './models/Student.js';
import Exam from './models/Exam.js';
import SeatingPlan from './models/SeatingPlan.js';
import Allocation from './models/Allocation.js';

await connectDB(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/seatwise');
await Promise.all(
  [User, Building, Floor, Hall, Subject, Student, Exam, SeatingPlan, Allocation].map((m) => m.deleteMany({}))
);

await User.create([
  { name: 'Admin', username: 'admin@seatwise.edu', password: 'admin123', role: 'admin' },
  { name: 'Exam Officer', username: 'officer@seatwise.edu', password: 'officer123', role: 'officer' },
]);

const [alb, nab] = await Building.create([
  { name: 'Academic Lecture Block', code: 'ALB' },
  { name: 'New Academic Block', code: 'NAB' },
]);
const [albG, alb1, nab1] = await Floor.create([
  { building: alb._id, number: 0, name: 'Ground Floor' },
  { building: alb._id, number: 1, name: 'First Floor' },
  { building: nab._id, number: 1, name: 'First Floor' },
]);
await Hall.create([
  { floor: albG._id, building: alb._id, name: 'ALB-001', rows: 6, cols: 8 },
  { floor: albG._id, building: alb._id, name: 'ALB-002', rows: 6, cols: 8 },
  { floor: alb1._id, building: alb._id, name: 'ALB-101', rows: 5, cols: 6 },
  { floor: nab1._id, building: nab._id, name: 'NAB-101', rows: 8, cols: 10 },
  { floor: nab1._id, building: nab._id, name: 'NAB-102', rows: 8, cols: 10 },
]);

const subjects = await Subject.create([
  { code: 'EC301', name: 'Digital Signal Processing', branch: 'ECE', semester: 5 },
  { code: 'CS301', name: 'Operating Systems', branch: 'CSE', semester: 5 },
  { code: 'EE301', name: 'Power Systems', branch: 'EEE', semester: 5 },
  { code: 'ME301', name: 'Heat Transfer', branch: 'MECH', semester: 5 },
  { code: 'EC302', name: 'Microcontrollers', branch: 'ECE', semester: 5 },
  { code: 'CS302', name: 'Computer Networks', branch: 'CSE', semester: 5 },
]);
const sub = Object.fromEntries(subjects.map((s) => [s.code, s._id]));

const branches = [
  { branch: 'ECE', prefix: '23EC', count: 50, subjects: ['EC301', 'EC302'] },
  { branch: 'CSE', prefix: '23CS', count: 50, subjects: ['CS301', 'CS302'] },
  { branch: 'EEE', prefix: '23EE', count: 30, subjects: ['EE301'] },
  { branch: 'MECH', prefix: '23ME', count: 30, subjects: ['ME301'] },
];
const first = ['Aarav', 'Diya', 'Rohan', 'Sneha', 'Karthik', 'Ananya', 'Vikram', 'Meera', 'Arjun', 'Priya', 'Rahul', 'Lakshmi', 'Siddharth', 'Kavya', 'Nikhil'];
const last = ['Reddy', 'Sharma', 'Rao', 'Iyer', 'Naidu', 'Gupta', 'Varma', 'Patel', 'Kumar', 'Das'];

const students = [];
for (const b of branches) {
  for (let i = 1; i <= b.count; i++) {
    const n = students.length;
    students.push({
      rollNo: `${b.prefix}${String(i).padStart(3, '0')}`,
      name: `${first[n % first.length]} ${last[(n * 7) % last.length]}`,
      branch: b.branch,
      semester: 5,
      subjects: b.subjects.map((c) => sub[c]),
    });
  }
}
const created = await Student.insertMany(students);
// student logins: username = roll number, password = roll number
for (const s of created) {
  await User.create({ name: s.name, username: s.rollNo.toLowerCase(), password: s.rollNo, role: 'student', student: s._id });
}

const d1 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
const d2 = new Date(Date.now() + 8 * 864e5).toISOString().slice(0, 10);
await Exam.create([
  // slot 1: four branches share the halls
  { subject: sub.EC301, title: 'End Semester', date: d1, startTime: '09:30', endTime: '12:30' },
  { subject: sub.CS301, title: 'End Semester', date: d1, startTime: '09:30', endTime: '12:30' },
  { subject: sub.EE301, title: 'End Semester', date: d1, startTime: '09:30', endTime: '12:30' },
  { subject: sub.ME301, title: 'End Semester', date: d1, startTime: '09:30', endTime: '12:30' },
  // slot 2: only two branches
  { subject: sub.EC302, title: 'End Semester', date: d2, startTime: '14:00', endTime: '17:00' },
  { subject: sub.CS302, title: 'End Semester', date: d2, startTime: '14:00', endTime: '17:00' },
]);

console.log(`Seeded. Exams on ${d1} 09:30 and ${d2} 14:00.
  admin   -> admin@seatwise.edu / admin123
  officer -> officer@seatwise.edu / officer123
  student -> 23EC001 / 23EC001`);
await mongoose.disconnect();
