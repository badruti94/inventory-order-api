import { httpStatus } from '../../constants/httpStatus.js';
import { ok } from '../../utils/httpResponse.js';
import * as service from './order.service.js';

export async function create(req, res) {
    const result = await service.createOrder({
        userId: req.user.id,
        items: req.validatedBody.items,
        idempotencyKey: req.headers['idempotency-key'],
    });
    res.status(httpStatus.CREATED).json(ok(result));
}

export async function list(req, res) {
    const result = await service.listOrders({ user: req.user, ...req.validatedQuery });
    res.json(ok(result));
}

export async function getById(req, res) {
    const result = await service.getOrderDetail({
        user: req.user,
        orderId: req.validatedParams.id,
    });
    res.json(ok(result));
}