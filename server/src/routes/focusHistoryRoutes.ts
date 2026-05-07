import { Router } from 'express';

import {
  closeFocusHistory,
  createFocusHistory,
} from '../controllers/focusHistoryController';
import { protect } from '../middleware/authMiddleware';

const router = Router();

// All routes require auth — userId always derived server-side from JWT.
router.post('/', protect, createFocusHistory);
router.patch('/:id/close', protect, closeFocusHistory);

export default router;
