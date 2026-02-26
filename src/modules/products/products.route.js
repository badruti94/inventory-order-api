import { Router } from 'express';
import * as controller from './products.controller.js';
import { auth, requireRoles } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { createProductBody, listProductsQuery, productIdParams, updateProductBody } from './products.validation.js';

const router = Router();

router.get('/', validate({ query: listProductsQuery }), controller.list);
router.get('/:id', validate({ params: productIdParams }), controller.getById);

router.post(
    '/',
    auth,
    requireRoles('admin', 'staff'),
    validate({ body: createProductBody }),
    controller.create
);

router.patch(
    '/:id',
    auth,
    requireRoles('admin', 'staff'),
    validate({ params: productIdParams, body: updateProductBody }),
    controller.update
);
router.delete(
    '/:id',
    auth,
    requireRoles('admin', 'staff'),
    validate({ params: productIdParams }),
    controller.remove
);


export default router;