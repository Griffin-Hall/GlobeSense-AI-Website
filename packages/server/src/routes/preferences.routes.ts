import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import * as ctrl from '../controllers/preferences.controller.js';

const router: Router = Router();

router.use(requireUser);

router.get('/', ctrl.getPreferences);
router.put('/', ctrl.updatePreferences);
router.get('/history', ctrl.getSearchHistory);

export default router;
