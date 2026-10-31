import { NotFoundError, ValidationError } from '../../utils/AppError.js';
import * as repo from './user.repository.js';

export async function listUsers({ page, limit, role }) {
    const { users, totalItems } = await repo.listUsers({ page, limit, role });

    return {
        users,
        meta: {
            page,
            limit,
            totalItems,
            totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
    };
}

export async function changeUserRole({ actorId, targetId, role }) {
    if (actorId === targetId) {
        throw new ValidationError('You cannot change your own role');
    }

    const updated = await repo.updateUserRole(targetId, role);

    if (!updated) throw new NotFoundError('User not found');

    return { user: updated };
}
