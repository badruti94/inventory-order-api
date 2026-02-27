import { httpStatus } from '../../constants/httpStatus.js';
import { ok } from '../../utils/httpResponse.js';
import * as service from './products.service.js';

export async function create(req, res, next) {
    try {
        const product = await service.createProduct(req.validatedBody);
        res.status(httpStatus.CREATED).json(ok(product));
    } catch (error) {
        next(error);
    }
}

export async function getById(req, res, next) {
    try {
        const product = await service.getProduct(req.validatedParams.id);
        res.json(ok(product));
    } catch (error) {
        next(error);
    }
}

export async function list(req, res, next) {
    try {
        const products = await service.listProducts(req.validatedQuery);
        res.json(ok(products));
    } catch (error) {
        next(error);
    }
}

export async function update(req, res, next) {
    try {
        const product = await service.updateProduct(req.validatedParams.id, req.validatedBody);
        res.json(ok(product));
    } catch (error) {
        next(error);
    }
}

export async function remove(req, res, next) {
    try {
        const result = await service.deleteProduct(req.validatedParams.id);
        res.json(ok(result));
    } catch (error) {
        next(error);
    }
}