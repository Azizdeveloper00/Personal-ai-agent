import { Router } from 'express';
import validateRequest from '../middleware/validate.js';
import {
  createNoteSchema,
  noteIdSchema,
  noteListQuerySchema,
  updateNoteSchema,
} from '../services/notes.service.js';
import {
  getNotes,
  patchNote,
  postNote,
  removeNote,
} from '../controllers/notes.controller.js';
import AppError from '../utils/AppError.js';

const router = Router();

router.get('/', validateRequest({ query: noteListQuerySchema }), getNotes);
router.post('/', validateRequest({ body: createNoteSchema }), postNote);
router.patch(
  '/:id',
  validateRequest({ params: noteIdSchema, body: updateNoteSchema }),
  patchNote,
);
router.delete('/:id', validateRequest({ params: noteIdSchema }), removeNote);

function notImplemented(_request, _response, next) {
  return next(new AppError({
    statusCode: 501,
    code: 'NOT_IMPLEMENTED',
    message: 'This notes endpoint is not implemented.',
  }));
}

router.all('/', notImplemented);
router.all('/:id', notImplemented);

export default router;
