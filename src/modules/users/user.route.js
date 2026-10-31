import { Router } from 'express';
import * as controller from './user.controller.js';
import { auth, requireRoles } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { listUsersQuery, updateRoleBody, userIdParams } from './user.validation.js';

const router = Router();

router.get('/', auth, requireRoles('admin'), validate({ query: listUsersQuery }), controller.list);

router.patch(
    '/:id/role',
    auth,
    requireRoles('admin'),
    validate({ params: userIdParams, body: updateRoleBody }),
    controller.changeRole
);

export default router;
