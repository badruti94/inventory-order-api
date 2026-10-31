import amqp from 'amqplib';
import env from './env.js';
import logger from './logger.js';
import { ORDER_EXCHANGE, ORDER_EXCHANGE_TYPE } from '../constants/messaging.js';

let channel;

export async function initRabbit() {
    const connection = await amqp.connect(`amqp://${env.rabbitmqHost}`);
    channel = await connection.createChannel();
    await channel.assertExchange(ORDER_EXCHANGE, ORDER_EXCHANGE_TYPE, { durable: true });

    logger.info('RabbitMQ connected', { exchange: ORDER_EXCHANGE });
}

export function getChannel() {
    if (!channel) throw new Error('RabbitMQ not initialized');
    return channel;
}