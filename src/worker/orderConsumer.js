import amqp from 'amqplib';
import env from '../config/env.js';
import logger from '../config/logger.js';
import {
    ORDER_EXCHANGE,
    ORDER_EXCHANGE_TYPE,
    ORDER_PAYMENT_QUEUE,
    ORDER_ROUTING_PROCESS_PAYMENT,
} from '../constants/messaging.js';

const PROCESSING_DELAY_MS = 1000;

let connection;
let channel;

async function startConsumer() {
    connection = await amqp.connect(`amqp://${env.rabbitmqHost}`);

    connection.on('error', (error) => {
        logger.error('RabbitMQ connection error', { message: error.message });
    });

    connection.on('close', () => {
        logger.warn('RabbitMQ connection closed');
    });

    channel = await connection.createChannel();
    await channel.prefetch(1);

    await channel.assertExchange(ORDER_EXCHANGE, ORDER_EXCHANGE_TYPE, { durable: true });
    const q = await channel.assertQueue(ORDER_PAYMENT_QUEUE, { durable: true });
    await channel.bindQueue(q.queue, ORDER_EXCHANGE, ORDER_ROUTING_PROCESS_PAYMENT);

    logger.info('Order payment worker listening', {
        host: env.rabbitmqHost,
        exchange: ORDER_EXCHANGE,
        queue: q.queue,
        routingKey: ORDER_ROUTING_PROCESS_PAYMENT,
    });

    channel.consume(q.queue, async (msg) => {
        if (!msg) return;

        let data;
        try {
            data = JSON.parse(msg.content.toString());
        } catch (error) {
            logger.error('Invalid message payload, dropping message', { message: error.message });
            channel.nack(msg, false, false);
            return;
        }

        try {
            logger.info('Processing payment for order', {
                orderId: data.orderId,
                userId: data.userId,
                totalPrice: data.totalPrice,
            });

            await new Promise((resolve) => setTimeout(resolve, PROCESSING_DELAY_MS));

            channel.ack(msg);
            logger.info('Payment message acked', { orderId: data.orderId });
        } catch (error) {
            logger.error('Failed to process payment message', {
                orderId: data.orderId,
                message: error.message,
            });
            channel.nack(msg, false, false);
        }
    });
}

async function shutdown(signal) {
    logger.warn('Worker shutting down...', { signal });

    try {
        await channel?.close();
        await connection?.close();
        process.exit(0);
    } catch (error) {
        logger.error('Error closing RabbitMQ connection', { message: error.message });
        process.exit(1);
    }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startConsumer().catch((error) => {
    logger.error('Worker failed to start', { message: error.message, stack: error.stack });
    process.exit(1);
});
