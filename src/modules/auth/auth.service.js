import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../utils/AppError.js';
import * as repo from './auth.repository.js';
import * as userRepo from './user.repository.js';
import redis from '../../config/redis.js';
import transport from '../../config/mail.js';
import logger from '../../config/logger.js';


function signAccessToken(payload) {
    return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function signRefreshToken(payload) {
    return jwt.sign(payload, env.refreshTokenSecret, { expiresIn: env.refreshTokenExpiresIn });
}

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function durationToMs(value, fallbackMs = 7 * 24 * 60 * 60 * 1000) {
    const match = /^(\d+)\s*([smhd])$/i.exec(String(value ?? '').trim());
    if (!match) return fallbackMs;

    const amount = Number(match[1]);
    const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

    return amount * multipliers[match[2].toLowerCase()];
}

async function issueTokenPair(user) {
    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const refreshToken = signRefreshToken({ sub: user.id, type: 'refresh' });

    await repo.createRefreshToken({
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + durationToMs(env.refreshTokenExpiresIn)),
    });

    return { accessToken, refreshToken };
}

async function sendEmailOTP(email, otp) {
    try {
        await transport.sendMail({
            from: 'inventory-order@badru.cloud',
            to: email,
            subject: 'OTP',
            text: `Hello from inventory order. This is your OTP : ${otp}`,
        });
    } catch (error) {
        logger.error('Sending OTP Error', { email, message: error.message });
    }
}

function generateOtp() {
    return crypto.randomInt(100000, 999999).toString();
}

export async function requestRegister({ name, email, password }) {
    const existing = await repo.findUserByEmail(email);
    if (existing) {
        throw new ConflictError('Email already registered');
    }

    const otp = generateOtp();
    const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);

    await redis.set(
        `otp:register:${email}`,
        JSON.stringify({ otp, name, passwordHash }),
        'EX',
        300
    );

    sendEmailOTP(email, otp);

    return {
        message: 'OTP sent',
    };
}

export async function verifyRegister({ email, otp }) {
    const data = await redis.get(`otp:register:${email}`);

    if (!data) {
        throw new NotFoundError('Email not found');
    }

    const { name, passwordHash, otp: redisOtp } = JSON.parse(data);

    if (redisOtp !== otp) {
        throw new UnauthorizedError('Invalid OTP');
    }

    await redis.del(`otp:register:${email}`);

    const user = await repo.createUser({
        name,
        email,
        passwordHash,
        role: 'customer',
    });

    const { accessToken, refreshToken } = await issueTokenPair(user);

    const safeUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
    };

    return { user: safeUser, accessToken, refreshToken };
}

export async function login({ email, password }) {
    const user = await repo.findUserByEmail(email);
    if (!user) {
        throw new UnauthorizedError('Invalid credentials');
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
        throw new UnauthorizedError('Invalid credentials');
    }

    const { accessToken, refreshToken } = await issueTokenPair(user);

    const safeUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
    };

    return { user: safeUser, accessToken, refreshToken };
}

export async function refresh({ refreshToken }) {
    let payload;
    try {
        payload = jwt.verify(refreshToken, env.refreshTokenSecret);
    } catch (error) {
        throw new UnauthorizedError('Invalid refresh token');
    }

    if (payload.type !== 'refresh') {
        throw new UnauthorizedError('Invalid refresh token');
    }

    const tokenHash = hashToken(refreshToken);
    const stored = await repo.findRefreshTokenByHash(tokenHash);

    if (!stored || stored.revoked_at || new Date(stored.expires_at).getTime() <= Date.now()) {
        throw new UnauthorizedError('Refresh token is revoked or expired');
    }

    const user = await userRepo.getUserById(payload.sub);
    if (!user) throw new NotFoundError('User not found');

    await repo.revokeRefreshTokenByHash(tokenHash);

    const { accessToken, refreshToken: newRefreshToken } = await issueTokenPair(user);

    return { accessToken, refreshToken: newRefreshToken };
}

export async function logout({ refreshToken }) {
    try {
        jwt.verify(refreshToken, env.refreshTokenSecret);
    } catch (error) {
        throw new UnauthorizedError('Invalid refresh token');
    }

    const revokedTokens = await repo.revokeRefreshTokenByHash(hashToken(refreshToken));

    return { loggedOut: true, revokedTokens };
}

export async function requestForgotPassword({ email }) {
    const user = await repo.findUserByEmail(email);
    if (!user) {
        throw new NotFoundError('Email not found');
    }

    const otp = generateOtp();
    await redis.set(
        `otp:forgot:${email}`,
        JSON.stringify({ otp }),
        'EX',
        300,
    );

    sendEmailOTP(email, otp);

    return {
        message: 'OTP sent',
    };
}

export async function resetPassword({email, otp, newPassword}){
    const data = await redis.get(`otp:forgot:${email}`);

    if(!data){
        throw new UnauthorizedError('OTP expired or invalid');
    }

    const parsed = JSON.parse(data);
    if(parsed.otp !== otp){
        throw new UnauthorizedError('Invalid OTP');
    }

    const passwordHash = await bcrypt.hash(newPassword, env.bcryptSaltRounds);
    await userRepo.updatePasswordByEmail(email, passwordHash);
    await redis.del(`otp:forgot:${email}`);

    return { message: 'Password updated successfully' };
}
