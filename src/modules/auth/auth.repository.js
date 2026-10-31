import { query } from '../../database/query.js';
import { User, RefreshToken } from '../../database/models/index.js';

export async function findUserByEmail(email) {
    const sql = `
    SELECT id, name, email, password, role, created_at
    FROM users
    WHERE email = :email
    `;

    const rows = await query(sql, {
        replacements: { email },
        plain: true,
    }, 'findUserByEmail');

    return rows ?? null;
}

export async function createUser({ name, email, passwordHash, role = 'customer' }) {
    return await User.create({ name, email, password: passwordHash, role });
}

export async function createRefreshToken({ userId, tokenHash, expiresAt }) {
    return await RefreshToken.create({
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
    });
}

export async function findRefreshTokenByHash(tokenHash) {
    const sql = `
    SELECT id, user_id, token_hash, revoked_at, expires_at, created_at
    FROM refresh_tokens
    WHERE token_hash = :tokenHash
    `;

    const row = await query(sql, {
        replacements: { tokenHash },
        plain: true,
    }, 'findRefreshTokenByHash');

    return row ?? null;
}

export async function revokeRefreshTokenByHash(tokenHash) {
    const [affected] = await RefreshToken.update(
        { revoked_at: new Date() },
        { where: { token_hash: tokenHash, revoked_at: null } },
    );

    return affected ?? 0;
}