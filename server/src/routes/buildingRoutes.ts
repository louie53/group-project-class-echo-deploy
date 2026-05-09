import { Router } from 'express';

import {
  getBuildings,
  getBuildingsOverview,
  getClassroomsByBuilding,
  searchGlobalClassrooms,
  createClassroom,
} from '../controllers/buildingController';

const router = Router();

router.get('/', getBuildings);
// Static segment routes must come before any '/:id/...' route so they
// aren't matched as a building id.
router.get('/overview', getBuildingsOverview);
router.get('/search/classrooms', searchGlobalClassrooms);
router.get('/:id/classrooms', getClassroomsByBuilding);
router.post('/:id/classrooms', createClassroom);

export default router;
