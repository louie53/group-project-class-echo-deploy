import { Router } from 'express';

import { listMockUsers, mockLogin } from '../controllers/devAuthController';

const router = Router();

router.get('/users', listMockUsers);
router.post('/login', mockLogin);

export default router;
