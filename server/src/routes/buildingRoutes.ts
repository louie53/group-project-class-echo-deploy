import { Router } from 'express';

import {
  getBuildings,
  getClassroomsByBuilding,
  searchGlobalClassrooms,
  createClassroom,
} from '../controllers/buildingController';

const router = Router();

router.get('/', getBuildings);
router.get('/search/classrooms', searchGlobalClassrooms);
router.get('/:id/classrooms', getClassroomsByBuilding);
router.post('/:id/classrooms', createClassroom);

export default router;
