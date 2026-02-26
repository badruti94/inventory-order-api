import { z } from 'zod';

export const productIdParams = z.object({
    id: z.string('id is required').uuid('id must be uuid'),
});

export const listProductsQuery = z.object({
    limit: z.coerce.number().int().min(1).max(100).default(10),
    offset: z.coerce.number().int().min(0).default(0),
});

export const createProductBody = z.object({
    name: z.string('name is required').min(2).max(200),
    price: z.coerce.number().nonnegative('price must be >= 0'),
    stock: z.coerce.number().int().nonnegative('stock must be >= 0'),
});

export const updateProductBody = z.object({
    name: z.string('name is required').min(2).max(200).optional(),
    price: z.coerce.number().nonnegative('price must be >= 0').optional(),
    stock: z.coerce.number().int().nonnegative('stock must be >= 0').optional(),
})
.refine((v) => Object.keys(v).length > 0, 'at least one field is required');