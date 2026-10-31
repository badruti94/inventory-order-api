import { Router } from "express";
import * as controller from './order.controller.js';
import { auth } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { createOrderBody, listOrdersQuery, orderIdParams } from "./order.validation.js";

const router = Router();

router.get('/', auth, validate({ query: listOrdersQuery }), controller.list);
router.get('/:id', auth, validate({ params: orderIdParams }), controller.getById);
router.post('/', auth, validate({ body: createOrderBody }), controller.create);

export default router;