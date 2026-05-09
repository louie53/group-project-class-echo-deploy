import { Router } from 'express';

import {
  getMockupPresenceStatus,
  regenerateMockupPresence,
  toggleMockupPresence,
} from '../controllers/mockupPresenceController';

const router = Router();

// Demo-only routes; no auth on purpose so a presenter can curl them
// mid-demo. See docs/mockup-convention.md.
router.get('/', getMockupPresenceStatus);
router.post('/toggle', toggleMockupPresence);
router.post('/regenerate', regenerateMockupPresence);

export default router;
