import { Router } from 'express';
import activityRouter from './activity.routes.js';
import approvalsRouter from './approvals.routes.js';
import chatRouter from './chat.routes.js';
import healthRouter from './health.routes.js';
import memoryRouter from './memory.routes.js';
import notesRouter from './notes.routes.js';
import tasksRouter from './tasks.routes.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/chat', chatRouter);
router.use('/tasks', tasksRouter);
router.use('/notes', notesRouter);
router.use('/memory', memoryRouter);
router.use('/activity', activityRouter);
router.use('/approvals', approvalsRouter);

export default router;
