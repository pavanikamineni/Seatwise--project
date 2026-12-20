import Building from '../models/Building.js';
import Floor from '../models/Floor.js';
import Hall from '../models/Hall.js';
import Subject from '../models/Subject.js';
import Exam from '../models/Exam.js';
import Student from '../models/Student.js';
import SeatingPlan from '../models/SeatingPlan.js';
import { crudRouter } from './crudFactory.js';
import { httpError } from '../utils/httpError.js';

export const buildingRouter = crudRouter(Building, {
  sort: { code: 1 },
  beforeDelete: async (b) => {
    if (await Floor.exists({ building: b._id })) throw httpError(409, 'Delete the floors of this building first');
  },
});

export const floorRouter = crudRouter(Floor, {
  populate: 'building',
  sort: { building: 1, number: 1 },
  filters: ['building'],
  beforeDelete: async (f) => {
    if (await Hall.exists({ floor: f._id })) throw httpError(409, 'Delete the halls on this floor first');
  },
});

export const hallRouter = crudRouter(Hall, {
  populate: 'building floor',
  sort: { building: 1, name: 1 },
  filters: ['building', 'floor'],
  // keep hall.building in sync with its floor
  beforeWrite: async (req) => {
    if (req.body?.floor) {
      const floor = await Floor.findById(req.body.floor);
      if (!floor) throw httpError(400, 'Floor not found');
      req.body.building = floor.building;
    }
  },
  beforeDelete: async (h) => {
    if (await SeatingPlan.exists({ halls: h._id }))
      throw httpError(409, 'This hall is used in a seating plan. Deactivate it instead.');
  },
});

export const subjectRouter = crudRouter(Subject, {
  sort: { semester: 1, code: 1 },
  filters: ['branch', 'semester'],
  beforeDelete: async (s) => {
    if (await Exam.exists({ subject: s._id })) throw httpError(409, 'Subject has exams scheduled');
    await Student.updateMany({ subjects: s._id }, { $pull: { subjects: s._id } });
  },
});
