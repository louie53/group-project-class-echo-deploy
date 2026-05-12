import { Router } from 'express';

import { preflightFocusRoom } from '../controllers/focusRoomController';
import { protect } from '../middleware/authMiddleware';

const router = Router();

router.get('/preflight', protect, preflightFocusRoom);

export default router;
