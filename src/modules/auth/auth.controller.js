import { httpStatus } from '../../constants/httpStatus.js';
import { ok } from '../../utils/httpResponse.js'
import * as service from './auth.service.js';

export async function register(req, res, next) {
    try {
        const result = await service.register(req.validatedBody);
        res.status(httpStatus.CREATED).json(ok(result));
    } catch (error) {
        next(error);
    }
}

export async function login(req, res, next) {
    try {
        const result = await service.login(req.validatedBody);
        res.json(ok(result));
    } catch (error) {
        next(error);
    }
}