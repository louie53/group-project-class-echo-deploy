import { Router } from 'express';

import { getProfileDashboard } from '../controllers/profileController';
import { protect } from '../middleware/authMiddleware';

const router = Router();

router.get('/dashboard', protect, getProfileDashboard);

export default router;
