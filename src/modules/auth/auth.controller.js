import * as service from './auth.service.js';

export async function register(req, res, next) {
    try {
        const result = await service.register(req.validatedBody);
        res.status(201).json({ success: true, data: result });
    } catch (error) {
        next(error);
    }
}

export async function login(req, res, next) {
    try {
        const result = await service.login(req.validatedBody);
        res.json({ success: true, data: result });  
    } catch (error) {
        next(error);
    }
}