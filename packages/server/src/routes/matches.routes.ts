import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import * as ctrl from '../controllers/matches.controller.js';

const router: Router = Router();

router.use(requireUser);

router.get('/', ctrl.listMatches);
router.post('/save', ctrl.saveMatch);
router.delete('/:id', ctrl.deleteMatch);

export default router;
