import { Router } from 'express';
import validateRequest from '../middleware/validate.js';
import {
  approvalQuerySchema,
  approvalIdSchema,
} from '../services/approvals.service.js';
import {
  getApprovals,
  notImplemented,
  postApprovalDecision,
  postApprovalRejection,
} from '../controllers/approvals.controller.js';

const router = Router();

router.get('/', validateRequest({ query: approvalQuerySchema }), getApprovals);
router.post('/:id/approve', validateRequest({ params: approvalIdSchema }), postApprovalDecision);
router.post('/:id/reject', validateRequest({ params: approvalIdSchema }), postApprovalRejection);

router.all('/', notImplemented);
router.all('/:id/approve', notImplemented);
router.all('/:id/reject', notImplemented);
router.all('/:id', notImplemented);

export default router;
