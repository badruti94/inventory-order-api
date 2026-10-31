import { Router } from 'express';
import * as controller from './auth.controller.js';
import { validate } from '../../middlewares/validate.js';
import { forgotPasswordSchema, loginSchema, otpSchema, refreshSchema, registerSchema, resetPasswordSchema } from './auth.validation.js';
import { loginLimiter, refreshLimiter } from '../../middlewares/rateLimit.js';

const router = Router();

router.post('/register/request', validate({ body: registerSchema }), controller.requestRegister);
router.post('/register/verify', validate({ body: otpSchema }), controller.verifyRegister);
router.post('/login', loginLimiter, validate({ body: loginSchema }), controller.login);
router.post('/refresh', refreshLimiter, validate({ body: refreshSchema }), controller.refresh);
router.post('/logout', validate({ body: refreshSchema }), controller.logout);
router.post('/forgot-password/request', validate({ body: forgotPasswordSchema }), controller.requestForgotPassword);
router.post('/forgot-password/reset', validate({ body: resetPasswordSchema }), controller.resetPassword);

export default router;