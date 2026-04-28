import { Router } from 'express';

import { updateMyMockupProfile } from '../controllers/mockupProfileController';
import { protect } from '../middleware/authMiddleware';

const router = Router();

router.patch('/', protect, updateMyMockupProfile);

export default router;
