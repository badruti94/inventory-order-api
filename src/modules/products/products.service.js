import AppError from '../../utils/AppError.js';
import * as repo from './products.repository.js';
import redis from '../../config/redis.js';
const CACHE_TTL = 60;

async function flushRedis() {
    const keys = await redis.keys('products:*');
    if (keys.length) {
        await redis.del(keys);
    }
}

export async function createProduct(payload) {
    await flushRedis();

    return repo.createProduct(payload);
}

export async function getProduct(id) {
    const product = await repo.getProductById(id);
    if (!product) throw new AppError('Product not found', 404, 'NOT_FOUND');
    return product;
}

export async function listProducts(validatedQuery) {
    const { page, limit, sort, search, searchField, minPrice, maxPrice } = validatedQuery;
    const cacheKey = `products:${page}:${limit}:${sort}:${search}:${searchField}:${minPrice}:${maxPrice}`;

    const cached = await redis.get(cacheKey);
    if (cached) {
        return JSON.parse(cached);
    }

    const products = await repo.listProducts(validatedQuery);

    await redis.set(cacheKey, JSON.stringify(products), 'EX', CACHE_TTL);

    return products;
}

export async function updateProduct(id, payload) {
    const updated = await repo.updateProduct(id, payload);
    if (!updated) throw new AppError('Product not found', 404, 'NOT_FOUND');

    await flushRedis();

    return updated;
}

export async function deleteProduct(id) {
    const deleted = await repo.deleteProduct(id);
    if (!deleted) throw new AppError('Product not found', 404, 'NOT_FOUND');

    await flushRedis();

    return { deletedId: deleted.id };
}