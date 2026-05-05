import { Router } from 'express';
import { createUser, deleteUser, getUsers, getUsersByIds } from '../controllers/userController';

const router = Router();

router.get('/', getUsers);
// Must come before any '/:id' route to avoid being matched as an id.
router.get('/by-ids', getUsersByIds);
router.post('/', createUser);
router.delete('/:id', deleteUser);

export default router;
