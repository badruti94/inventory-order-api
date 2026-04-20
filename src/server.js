import app from "./app.js";
import env from "./config/env.js";
import logger from "./config/logger.js";
import { initRabbit } from "./config/rabbitmq.js";
import redis from "./config/redis.js";
import sequelize from "./database/sequelize.js";

function shutdown(signal, server) {
    logger.warn('Shutting down...', { signal });

    server.close(async () => {
        try {
            await sequelize.close();
            logger.info('DB closed');
            process.exit(0);
        } catch (error) {
            logger.error('Error closing DB', { message: error.message });
            process.exit(1);
        }
    });

    setTimeout(() => {
        logger.error('Force shutdown (timeout)');
        process.exit(1);
    }, 10_000).unref();
}

async function start() {
    try {
        await sequelize.authenticate();
        logger.info('Database connected');

        await redis.ping();

        await initRabbit();

        const server = app.listen(env.port, () => {
            logger.info(`Server running on port ${env.port}`);
        });

        process.on('SIGINT', () => shutdown('SIGINT', server));
        process.on('SIGTERM', () => shutdown('SIGTERM', server));
    } catch (error) {
        logger.error('Failed to connect to database', {
            message: error.message,
            stack: error.stack,
        });
        process.exit(1);
    }
}

start();