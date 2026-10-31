import { httpStatus } from '../../constants/httpStatus.js';
import { ok } from '../../utils/httpResponse.js';
import * as service from './auth.service.js';


export async function requestRegister(req, res){
    const result = await service.requestRegister(req.validatedBody);
    res.json(ok(result));
}

export async function verifyRegister(req, res){
    const result = await service.verifyRegister(req.validatedBody);
    return res.status(httpStatus.CREATED).json(ok(result));
}

export async function login(req, res) {
    const result = await service.login(req.validatedBody);
    res.json(ok(result));
}

export async function refresh(req, res){
    const result = await service.refresh(req.validatedBody);
    res.json(ok(result));
}

export async function requestForgotPassword(req, res){
    const result = await service.requestForgotPassword(req.validatedBody);
    res.json(ok(result));
}

export async function resetPassword(req, res) {
    const result =  await service.resetPassword(req.validatedBody);
    res.json(ok(result));
}

export async function logout(req, res) {
    const result = await service.logout(req.validatedBody);
    res.json(ok(result));
}