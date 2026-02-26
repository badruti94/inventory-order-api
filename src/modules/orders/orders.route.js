import { Router } from 'express';
import * as controller from './orders.controller.js';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createOrderBody } from './orders.validation.js';


const router = Router();
router.post('/', auth, validate({ body: createOrderBody }), controller.create);

export default router;