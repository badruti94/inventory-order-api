import { ok } from '../../utils/httpResponse.js';
import * as service from './user.service.js';

export async function list(req, res) {
    const result = await service.listUsers(req.validatedQuery);
    res.json(ok(result));
}

export async function changeRole(req, res) {
    const result = await service.changeUserRole({
        actorId: req.user.id,
        targetId: req.validatedParams.id,
        role: req.validatedBody.role,
    });
    res.json(ok(result));
}
