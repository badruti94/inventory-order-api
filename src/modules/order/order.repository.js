import sequelize from '../../database/sequelize.js';
import { Op, QueryTypes } from 'sequelize';
import { Order, OrderItem, Product } from '../../database/models/index.js';
import { query } from '../../database/query.js';


export async function createOrder(t, { userId, totalPrice }) {
    const order = await Order.create(
        { user_id: userId, total_price: totalPrice },
        { transaction: t }
    );

    return order;
}

export async function insertOrderItem(t, { orderId, productId, quantity, price }) {
    const item = await OrderItem.create(
        { order_id: orderId, product_id: productId, quantity, price },
        { transaction: t }
    );

    return item;
}

export async function getProductForUpdate(t, productId) {
    const sql = `
    SELECT id, price, stock
    FROM products
    WHERE id = :productId
    FOR UPDATE
    `;

    const row = await sequelize.query(sql, {
        type: QueryTypes.SELECT,
        replacements: { productId },
        transaction: t,
        plain: true,
    });

    return row ?? null;
}

export async function decrementStock(t, productId, quantity) {
    const [affected] = await Product.update(
        { stock: sequelize.literal(`stock - ${Number(quantity)}`) },
        {
            where: {
                id: productId,
                stock: { [Op.gte]: quantity },
            },
            transaction: t,
        }
    );

    if (affected === 0) return null;

    const updated = await Product.findByPk(productId, {
        attributes: ['id', 'stock'],
        transaction: t,
        lock: t.LOCK.UPDATE,
    });

    return updated ? updated.get({ plain: true }) : { id: productId };
}

const ORDER_SELECT = `
    SELECT o.id, o.user_id, o.total_price, o.created_at,
           COALESCE(
               json_agg(
                   json_build_object(
                       'productId', oi.product_id,
                       'quantity', oi.quantity,
                       'price', oi.price
                   )
                   ORDER BY oi.id
               ) FILTER (WHERE oi.id IS NOT NULL),
               '[]'
           ) AS items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
`;

export async function listOrders({ userId, page, limit }) {
    const offset = (page - 1) * limit;
    const where = userId ? 'WHERE o.user_id = :userId' : '';
    const countWhere = userId ? 'WHERE user_id = :userId' : '';
    const replacements = { limit, offset, ...(userId ? { userId } : {}) };

    const itemsSql = `
        ${ORDER_SELECT}
        ${where}
        GROUP BY o.id
        ORDER BY o.created_at DESC, o.id ASC
        LIMIT :limit OFFSET :offset
    `;

    const countSql = `
        SELECT COUNT(*)::int AS count
        FROM orders
        ${countWhere}
    `;

    const orders = await query(itemsSql, { replacements }, 'listOrders');
    const countRow = await query(countSql, { replacements, plain: true }, 'countOrders');

    return { orders, totalItems: countRow?.count ?? 0 };
}

export async function getOrderById(orderId) {
    const sql = `
        ${ORDER_SELECT}
        WHERE o.id = :orderId
        GROUP BY o.id
    `;

    const row = await query(sql, {
        replacements: { orderId },
        plain: true,
    }, 'getOrderById');

    return row ?? null;
}