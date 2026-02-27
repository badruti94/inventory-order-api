import { ok } from '../../utils/httpResponse.js';
import * as tokenService from './auth.token.service.js';

export async function refresh(req, res, next) {
    const result = await tokenService.refresh(req.validatedBody);
    res.json(ok(result));
}

export async function logout(req, res, next) {
    const result = await tokenService.logout(req.validatedBody);
    res.json(ok(result));
}