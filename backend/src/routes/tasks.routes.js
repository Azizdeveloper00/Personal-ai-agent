import { Router } from 'express';
import validateRequest from '../middleware/validate.js';
import {
  createTaskSchema,
  taskIdSchema,
  taskListQuerySchema,
  updateTaskSchema,
} from '../services/tasks.service.js';
import {
  getTasks,
  patchTask,
  postTask,
  removeTask,
} from '../controllers/tasks.controller.js';
import AppError from '../utils/AppError.js';

const router = Router();

router.get('/', validateRequest({ query: taskListQuerySchema }), getTasks);
router.post('/', validateRequest({ body: createTaskSchema }), postTask);
router.patch(
  '/:id',
  validateRequest({ params: taskIdSchema, body: updateTaskSchema }),
  patchTask,
);
router.delete('/:id', validateRequest({ params: taskIdSchema }), removeTask);

function notImplemented(_request, _response, next) {
  return next(new AppError({
    statusCode: 501,
    code: 'NOT_IMPLEMENTED',
    message: 'This tasks endpoint is not implemented.',
  }));
}

router.all('/', notImplemented);
router.all('/:id', notImplemented);

export default router;
