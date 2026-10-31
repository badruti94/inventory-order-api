import { z } from 'zod';

export const createOrderBody = z.object({
    items: z
        .array(
            z.object({
                productId: z.string('productId is required').uuid('productId must be uuid'),
                quantity: z.coerce.number('quantity is required and must be number').int().min(1, 'quantity must be >= 1'),
            })
        )
        .min(1, 'items must be a non-empty array'),
});

export const listOrdersQuery = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const orderIdParams = z.object({
    id: z.string('id is required').uuid('id must be uuid'),
});