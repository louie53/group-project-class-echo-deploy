import { Router } from 'express';
import { getChatModerationSummaryHandler } from '../controllers/chatAdminController';

const router = Router();

router.get('/', getChatModerationSummaryHandler);

export default router;
