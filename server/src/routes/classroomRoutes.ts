import { Router } from 'express';

import { getClassroomById } from '../controllers/classroomController';

const router = Router();

router.get('/:id', getClassroomById);

export default router;
