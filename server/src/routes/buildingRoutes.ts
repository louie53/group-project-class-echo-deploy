import { Router } from 'express';

import {
  getBuildings,
  getClassroomsByBuilding,
  searchGlobalClassrooms,
} from '../controllers/buildingController';

const router = Router();

router.get('/', getBuildings);
router.get('/search/classrooms', searchGlobalClassrooms);
router.get('/:id/classrooms', getClassroomsByBuilding);

export default router;
