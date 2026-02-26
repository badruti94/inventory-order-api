import { Router } from 'express';
import * as controller from './auth.controller.js';
import * as tokenController from './auth.token.controller.js';
import { loginLimiter, refreshLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { loginSchema, logoutSchema, refreshSchema, registerSchema } from './auth.validation.js';

const router = Router();

router.post('/register', validate({ body: registerSchema }), controller.register);
router.post('/login', loginLimiter, validate({ body: loginSchema }), controller.login);
router.post('/refresh', refreshLimiter, validate({ body: refreshSchema }), tokenController.refresh);
router.post('/logout', validate({ body: logoutSchema }), tokenController.logout);

export default router;