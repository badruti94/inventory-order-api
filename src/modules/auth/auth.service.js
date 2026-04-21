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

export async function requestRegister({ name, email, password }) {
    const existing = await repo.findUserByEmail(email);
    if (existing) {
        throw new ConflictError('Email already registered');
    }

    const otp = crypto.randomInt(100000, 999999).toString();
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

    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const refreshToken = signRefreshToken({ sub: user.id, type: 'refresh' });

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

    const accessToken = signAccessToken({ sub: user.id, role: user.role });
    const refreshToken = signRefreshToken({ sub: user.id, type: 'refresh' });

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

    const newRefreshToken = signRefreshToken({ sub: payload.sub, type: 'refresh' });

    const user = await userRepo.getUserById(payload.sub);
    if (!user) throw new NotFoundError('User not found');
    const accessToken = signAccessToken({ sub: payload.sub, role: user.role });

    return { accessToken, refreshToken: newRefreshToken };
}