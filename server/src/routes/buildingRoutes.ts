import { Router } from 'express';

import { getBuildings, getClassroomsByBuilding } from '../controllers/buildingController';

const router = Router();

router.get('/', getBuildings);
router.get('/:id/classrooms', getClassroomsByBuilding);

export default router;
