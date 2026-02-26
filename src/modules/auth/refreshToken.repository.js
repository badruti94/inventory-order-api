import { fn, Op, where } from 'sequelize';
import { RefreshToken } from '../../database/models/index.js';
import { query } from '../../database/query.js';
import logger from '../../config/logger.js';

export async function insertRefreshToken({ userId, tokenHash, expiresAt }, { transaction } = {}) {
    return await RefreshToken.create(
        { user_id: userId, token_hash: tokenHash, expires_at: expiresAt },
        {
            transaction,
        }
    );
}

export async function findValidRefreshTokenByHash(t, tokenHash) {
    logger.info('tokenHash ============', tokenHash)
    const sql = `
    SELECT id, user_id, token_hash, revoked_at, expires_at, created_at
    FROM refresh_tokens
    WHERE token_hash = :tokenHash
        AND revoked_at IS NULL
        AND expires_at > now()
    LIMIT 1
    `;

    const rows = await query(sql,
        { replacements: { tokenHash }, transaction: t, plain: true },
        'findValidRefreshTokenByHash'
    );
    return rows ?? null;
}

export async function revokeRefreshToken(t, id) {
    const [count] = await RefreshToken.update(
        { revoked_at: fn('now') },
        {
            where: {
                id,
                revoked_at: { [Op.is]: null },
            },
            transaction: t,
        }
    );

    if (count === 0) return null;

    const updated = await RefreshToken.findByPk(id, {
        attributes: ['id', 'revoked_at'],
        transaction: t,
    });

    return updated ? updated.get({ plain: true }) : null;
}

export async function revokeAllUserRefreshTokens(t, userId) {
    const [count] = await RefreshToken.update(
        { revoked_at: fn('now') },
        {
            where: {
                user_id: userId,
                revoked_at: { [Op.is]: null },
            },
            transaction: t,
        }
    );

    if (count === 0) return null;

    const updated = await RefreshToken.findAll({
        attributes: ['id', 'revoked_at'],
        where: {
            user_id: userId,
        },
        transaction: t
    });

    return updated;
}

export async function cleanupRefreshTokens() {
    const deletedCount = await RefreshToken.destroy({
        where: {
            [Op.or]: [
                where(col('expires_at'), Op.lte, fn('now')),
                { revoked_at: { [Op.not]: null } },
            ],
        },
    });

    return deletedCount;
}