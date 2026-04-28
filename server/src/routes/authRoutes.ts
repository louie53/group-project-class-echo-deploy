import { Router } from 'express';

import {
  authenticateWithGoogle,
  getCurrentUser,
  startEmailAuth,
  verifyEmailAuth,
} from '../controllers/authController';
import { protect } from '../middleware/authMiddleware';

const router = Router();

router.post('/email/start', startEmailAuth);
router.post('/email/verify', verifyEmailAuth);
router.post('/google', authenticateWithGoogle);
router.get('/me', protect, getCurrentUser);

export default router;
