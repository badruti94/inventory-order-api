import { ok } from '../../utils/httpResponse.js';
import * as tokenService from './auth.token.service.js';

export async function refresh(req, res, next) {
    try {
        const result = await tokenService.refresh(req.validatedBody);
        res.json(ok(result));
    } catch (error) {
        next(error);
    }
}

export async function logout(req, res, next) {
    try {
        const result = await tokenService.logout(req.validatedBody);
        res.json(ok(result));
    } catch (error) {
        next(error);
    }
}