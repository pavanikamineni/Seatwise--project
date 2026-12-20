import { Router } from 'express';
import { protect, authorize, STAFF } from '../middleware/auth.js';
import { httpError } from '../utils/httpError.js';

/**
 * Builds a standard staff-only CRUD router for simple master data
 * (buildings, floors, halls, subjects).
 */
export function crudRouter(Model, { populate, sort = { createdAt: 1 }, filters = [], beforeWrite, beforeDelete } = {}) {
  const router = Router();
  const pop = (q) => (populate ? q.populate(populate) : q);
  router.use(protect, authorize(...STAFF));

  router.get('/', async (req, res) => {
    const query = {};
    for (const f of filters) if (req.query[f]) query[f] = req.query[f];
    res.json(await pop(Model.find(query)).sort(sort));
  });

  router.get('/:id', async (req, res) => {
    const doc = await pop(Model.findById(req.params.id));
    if (!doc) throw httpError(404, `${Model.modelName} not found`);
    res.json(doc);
  });

  router.post('/', async (req, res) => {
    if (beforeWrite) await beforeWrite(req);
    const doc = await Model.create(req.body);
    res.status(201).json(populate ? await doc.populate(populate) : doc);
  });

  router.patch('/:id', async (req, res) => {
    if (beforeWrite) await beforeWrite(req);
    const doc = await pop(
      Model.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true })
    );
    if (!doc) throw httpError(404, `${Model.modelName} not found`);
    res.json(doc);
  });

  router.delete('/:id', async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw httpError(404, `${Model.modelName} not found`);
    if (beforeDelete) await beforeDelete(doc);
    await doc.deleteOne();
    res.json({ message: `${Model.modelName} deleted` });
  });

  return router;
}
