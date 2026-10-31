import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../utils/AppError.js';
import sequelize from "../../database/sequelize.js";
import * as repo from './order.repository.js';
import { getChannel } from '../../config/rabbitmq.js';
import { ORDER_EXCHANGE, ORDER_ROUTING_PROCESS_PAYMENT } from '../../constants/messaging.js';
import redis from '../../config/redis.js';
import logger from '../../config/logger.js';

const PRIVILEGED_ROLES = ['admin', 'staff'];

export async function createOrder({ userId, items, idempotencyKey }) {
    if (!idempotencyKey) {
        throw new ValidationError('Header Idempotency-Key is required');
    }
    const resultKey = `idempotency:result:${idempotencyKey}`;
    const lockKey = `idempotency:lock:${idempotencyKey}`;

    try {
        const cachedResult = await redis.get(resultKey);
        if (cachedResult) {
            logger.info('[Bypass] Transaksi ini sudah pernah sukses sebelumnya.');
            return JSON.parse(cachedResult);
        }

        const isLockAcquired = await redis.set(lockKey, 'processing', 'EX', 15, 'NX');
        if (!isLockAcquired) {
            logger.info('[Ditolak] Race condition dicegat! Request lain sedang diproses.');
            throw new ConflictError(`Transaction is processing. Please wait. Don't push button again.`);
        }

        let totalPrice = 0;
        const enriched = [];
        let order;

        await sequelize.transaction(async (t) => {
            for (const it of items) {
                const product = await repo.getProductForUpdate(t, it.productId);
                if (!product) throw new NotFoundError('Product Not Found', { productId: it.productId });

                if (product.stock < it.quantity) {
                    throw new ValidationError('Insufficient stock', {
                        productId: it.productId,
                        available: product.stock,
                        requested: it.quantity,
                    });
                }

                const lineTotal = Number(product.price) * it.quantity;
                totalPrice += lineTotal;

                enriched.push({
                    productId: it.productId,
                    quantity: it.quantity,
                    price: product.price,
                });
            }

            order = await repo.createOrder(t, { userId, totalPrice });

            for (const it of enriched) {
                await repo.insertOrderItem(t, {
                    orderId: order.id,
                    productId: it.productId,
                    quantity: it.quantity,
                    price: it.price,
                });

                const updated = await repo.decrementStock(t, it.productId, it.quantity);
                if (!updated) {
                    throw new ValidationError('Insufficient stock', {
                        productId: it.productId,
                        requested: it.quantity,
                    });
                }
            }
        });

        const channel = getChannel();
        channel.publish(
            ORDER_EXCHANGE,
            ORDER_ROUTING_PROCESS_PAYMENT,
            Buffer.from(JSON.stringify({
                orderId: order.id,
                userId,
                totalPrice,
            })),
            { persistent: true }
        );

        const responsePayload = { order, items: enriched, paymentStatus: 'PENDING_PAYMENT' };
        await redis.set(resultKey, JSON.stringify(responsePayload), 'EX', 86400);
        await redis.del(lockKey);

        return responsePayload;
    } catch (error) {
        await redis.del(lockKey);
        throw error;
    }
}

export async function listOrders({ user, page, limit }) {
    const isPrivileged = PRIVILEGED_ROLES.includes(user.role);

    const { orders, totalItems } = await repo.listOrders({
        userId: isPrivileged ? null : user.id,
        page,
        limit,
    });

    return {
        orders,
        meta: {
            page,
            limit,
            totalItems,
            totalPages: Math.max(1, Math.ceil(totalItems / limit)),
            scope: isPrivileged ? 'all' : 'own',
        },
    };
}

export async function getOrderDetail({ user, orderId }) {
    const order = await repo.getOrderById(orderId);

    if (!order) throw new NotFoundError('Order not found');

    const isPrivileged = PRIVILEGED_ROLES.includes(user.role);
    if (!isPrivileged && order.user_id !== user.id) {
        throw new ForbiddenError('Forbidden');
    }

    return { order };
}
