import { User } from '../../database/models/index.js';
import { query } from '../../database/query.js';

export async function listUsers({ page, limit, role }) {
    const offset = (page - 1) * limit;
    const where = role ? 'WHERE role = :role' : '';
    const replacements = { limit, offset, ...(role ? { role } : {}) };

    const itemsSql = `
        SELECT id, name, email, role, created_at
        FROM users
        ${where}
        ORDER BY created_at DESC, id ASC
        LIMIT :limit OFFSET :offset
    `;

    const countSql = `
        SELECT COUNT(*)::int AS count
        FROM users
        ${where}
    `;

    const users = await query(itemsSql, { replacements }, 'listUsers');
    const countRow = await query(countSql, { replacements, plain: true }, 'countUsers');

    return { users, totalItems: countRow?.count ?? 0 };
}

export async function getUserById(id) {
    const sql = `
        SELECT id, name, email, role, created_at
        FROM users
        WHERE id = :id
    `;

    const row = await query(sql, { replacements: { id }, plain: true }, 'getUserById');

    return row ?? null;
}

export async function updateUserRole(id, role) {
    const [affected] = await User.update({ role }, { where: { id } });

    if (affected === 0) return null;

    return getUserById(id);
}
