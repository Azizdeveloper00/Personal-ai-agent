import { Router } from 'express';
import validateRequest from '../middleware/validate.js';
import { activityQuerySchema } from '../services/activity.service.js';
import { getActivity } from '../controllers/activity.controller.js';
import AppError from '../utils/AppError.js';

const router = Router();

router.get('/', validateRequest({ query: activityQuerySchema }), getActivity);

function notImplemented(_request, _response, next) {
  return next(new AppError({
    statusCode: 501,
    code: 'NOT_IMPLEMENTED',
    message: 'This activity endpoint is not implemented.',
  }));
}

router.all('/', notImplemented);
router.all('/:id', notImplemented);

export default router;
