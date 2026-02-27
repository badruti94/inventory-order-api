import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import env from '../../config/env.js';
import AppError, { NotFoundError, UnauthorizedError } from '../../utils/AppError.js';
import * as rtRepo from './refreshToken.repository.js';
import * as userRepo from './user.repository.js';
import sequelize from '../../database/sequelize.js';

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(payload) {
    return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}
function signRefreshToken(payload) {
    return jwt.sign(payload, env.refreshTokenSecret, { expiresIn: env.refreshTokenExpiresIn });
}

function computeExpiresAt(daysFromNow = 7) {
    const d = new Date();
    d.setDate(d.getDate() + daysFromNow);
    return d.toISOString();
}

export async function refresh({ refreshToken }) {
    //verify signature
    let payload;
    try {
        payload = jwt.verify(refreshToken, env.refreshTokenSecret);
    } catch (error) {
        throw new UnauthorizedError('Invalid refresh token');
    }

    if (payload.type !== 'refresh') {
        throw new UnauthorizedError('Invalid refresh token');
    }

    return await sequelize.transaction(async (t) => {
        // verify exists in DB (not revoked & not expired)
        const tokenHash = hashToken(refreshToken);
        const stored = await rtRepo.findValidRefreshTokenByHash(t, tokenHash);
        if (!stored) throw new UnauthorizedError('Refresh token revoked/expired');

        // ROTATION: revoke old, issue new
        await rtRepo.revokeRefreshToken(t, stored.id);

        const newRefreshToken = signRefreshToken({ sub: stored.user_id, type: 'refresh' });
        const newHash = hashToken(newRefreshToken);
        const expiresAt = computeExpiresAt(7);

        await rtRepo.insertRefreshToken({
            userId: stored.user_id,
            tokenHash: newHash,
            expiresAt,
        }, { transaction: t });

        const user = await userRepo.getUserById(t, stored.user_id);
        if (!user) throw new NotFoundError('User not found');
        const accessToken = signAccessToken({ sub: user.id, role: user.role });

        return { accessToken, refreshToken: newRefreshToken };
    });
}

export async function logout({ refreshToken }) {
    // we don't need verify() strictly, but good to filter garbage input
    try {
        jwt.verify(refreshToken, env.refreshTokenSecret);
    } catch (error) {
        // logout should still be safe; treat as already logged out
        return { loggedOut: true };
    }

    return await sequelize.transaction(async (t) => {
        const tokenHash = hashToken(refreshToken);
        const stored = await rtRepo.findValidRefreshTokenByHash(t, tokenHash);
        if (!stored) return { loggedOut: true };

        await rtRepo.revokeRefreshToken(t, stored.id);
        return { loggedOut: true };
    });
}