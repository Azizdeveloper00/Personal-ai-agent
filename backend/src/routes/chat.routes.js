import { Router } from 'express';
import {
  getConversation,
  getConversations,
  notImplemented,
  patchConversation,
  postChatMessage,
  removeConversation,
} from '../controllers/chat.controller.js';
import validateRequest, {
  objectSchema,
  optionalString,
  requiredString,
} from '../middleware/validate.js';
import { updateConversationSchema } from '../services/chat.service.js';

const router = Router();

const trimmedMessageLimit = (value) => (
  typeof value === 'string' && value.trim().length > 4000
    ? 'must be no longer than 4000 characters after trimming'
    : null
);

const optionalConversationId = (value) => {
  const typeError = optionalString({ maxLength: 100 })(value);
  if (typeError) return typeError;
  if (typeof value === 'string' && !value.trim()) {
    return 'must not be empty when provided';
  }

  return null;
};

const conversationIdSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});

const messageSchema = objectSchema({
  conversationId: optionalConversationId,
  message: [requiredString(), trimmedMessageLimit],
});

const conversationUpdateBodySchema = (value) => {
  const issues = updateConversationSchema(value);
  if (issues.length || value === null || typeof value !== 'object' || Array.isArray(value)) {
    return issues;
  }
  if (Object.keys(value).length === 0) {
    return [{ field: '', message: 'must include at least one field' }];
  }
  return issues;
};

router.get('/conversations', getConversations);
router.get(
  '/conversations/:id',
  validateRequest({ params: conversationIdSchema }),
  getConversation,
);
router.patch(
  '/conversations/:id',
  validateRequest({
    params: conversationIdSchema,
    body: conversationUpdateBodySchema,
  }),
  patchConversation,
);
router.delete(
  '/conversations/:id',
  validateRequest({ params: conversationIdSchema }),
  removeConversation,
);
router.post(
  '/messages',
  validateRequest({ body: messageSchema }),
  postChatMessage,
);

router.all('/', notImplemented);
router.all('/:id', notImplemented);
router.all('/conversations/:id', notImplemented);
router.all('/messages', notImplemented);

export default router;
