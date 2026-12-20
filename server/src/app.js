import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import examRoutes from './routes/exams.js';
import planRoutes from './routes/plans.js';
import meRoutes from './routes/me.js';
import publicRoutes from './routes/public.js';
import { buildingRouter, floorRouter, hallRouter, subjectRouter } from './routes/campus.js';
import { protect, authorize, STAFF } from './middleware/auth.js';
import { notFound, errorHandler } from './middleware/error.js';
import Building from './models/Building.js';
import Hall from './models/Hall.js';
import Student from './models/Student.js';
import Exam from './models/Exam.js';
import SeatingPlan from './models/SeatingPlan.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/me', meRoutes);
app.use('/api/buildings', buildingRouter);
app.use('/api/floors', floorRouter);
app.use('/api/halls', hallRouter);
app.use('/api/subjects', subjectRouter);
app.use('/api/students', studentRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/plans', planRoutes);

app.get('/api/stats', protect, authorize(...STAFF), async (_req, res) => {
  const halls = await Hall.find({ isActive: true }, 'rows cols');
  const [buildings, students, exams, drafts, published] = await Promise.all([
    Building.countDocuments(),
    Student.countDocuments(),
    Exam.countDocuments(),
    SeatingPlan.countDocuments({ status: 'draft' }),
    SeatingPlan.countDocuments({ status: 'published' }),
  ]);
  res.json({
    buildings,
    halls: halls.length,
    seats: halls.reduce((s, h) => s + h.rows * h.cols, 0),
    students,
    exams,
    plans: { draft: drafts, published },
  });
});

// In production, serve the built React app from the same origin
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use('/api', notFound);
app.use(errorHandler);

export default app;
