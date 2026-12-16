import { Router } from 'express';
import validateRequest from '../middleware/validate.js';
import {
  createMemorySchema,
  memoryIdSchema,
  memoryListQuerySchema,
  updateMemorySchema,
} from '../services/memory.service.js';
import {
  getMemories,
  patchMemory,
  postMemory,
  removeMemory,
} from '../controllers/memory.controller.js';
import AppError from '../utils/AppError.js';

const router = Router();

router.get('/', validateRequest({ query: memoryListQuerySchema }), getMemories);
router.post('/', validateRequest({ body: createMemorySchema }), postMemory);
router.patch(
  '/:id',
  validateRequest({ params: memoryIdSchema, body: updateMemorySchema }),
  patchMemory,
);
router.delete('/:id', validateRequest({ params: memoryIdSchema }), removeMemory);

function notImplemented(_request, _response, next) {
  return next(new AppError({
    statusCode: 501,
    code: 'NOT_IMPLEMENTED',
    message: 'This memory endpoint is not implemented.',
  }));
}

router.all('/', notImplemented);
router.all('/:id', notImplemented);

export default router;
