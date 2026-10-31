import 'dotenv/config';

const env = {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    legLevel: process.env.LOG_LEVEL ?? 'info',

    dbHost: process.env.DB_HOST ?? 'localhost',
    dbPort: Number(process.env.DB_PORT ?? 5432),
    dbUser: process.env.DB_USER,
    dbPassword: process.env.DB_PASSWORD,
    dbName: process.env.DB_NAME,
    dbMaxPool: Number(process.env.DB_MAX_POOL ?? 10),

    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
    bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS ?? 10),

    refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET,
    refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN ?? '7d',

    redisHost: process.env.REDIS_HOST ?? 'redis',
    redisPort: Number(process.env.REDIS_PORT ?? 6379),

    rabbitmqHost: process.env.RABBITMQ_HOST ?? 'rabbitmq',

    mailHost: process.env.MAIL_HOST,
    mailPort: Number(process.env.MAIL_PORT ?? 2525),
    mailUser: process.env.MAIL_USER,
    mailPassword: process.env.MAIL_PASSWORD,
};

export default env;