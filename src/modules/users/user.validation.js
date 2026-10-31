import { z } from 'zod';

export const listUsersQuery = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    role: z.enum(['admin', 'staff', 'customer'], 'role must be admin, staff, or customer').optional(),
});

export const userIdParams = z.object({
    id: z.string('id is required').uuid('id must be uuid'),
});

export const updateRoleBody = z.object({
    role: z.enum(['admin', 'staff', 'customer'], 'role must be admin, staff, or customer'),
});
