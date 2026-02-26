import { query } from '../../database/query.js';
import { Product } from '../../database/models/index.js';


export async function createProduct({ name, price, stock }) {
    return await Product.create({ name, price, stock });
}

export async function getProductById(id) {
    const sql = `
    SELECT id, name, price, stock, created_at
    FROM products
    WHERE id = :id`;

    const rows = await query(sql, { replacements: { id }, plain: true }, 'getProductById');
    return rows ?? null;
}

export async function listProducts({ limit, offset }) {
    const sql = `
    SELECT id, name, price, stock, created_at
    FROM products
    ORDER BY created_at DESC
    LIMIT :limit OFFSET :offset
    `;

    const rows = await query(sql, { replacements: { limit, offset } }, 'listProducts');
    return rows;
}

export async function updateProduct(id, payload) {
    const data = {};
    if(payload.name !== undefined) data.name = payload.name;
    if(payload.price !== undefined) data.price = payload.price;
    if(payload.stock !== undefined) data.stock = payload.stock;

    if(Object.keys(data).length === 0) return null;

    const [affected] = await Product.update(data, {
        where: { id },
    });

    if (affected === 0) return null;

    const updated = await Product.findByPk(id, {
        attributes: ['id', 'name', 'price', 'stock', 'created_at']
    });

    return updated ? updated.get({ plain: true }) : null;
}

export async function deleteProduct(id) {
    const deleted = await Product.destroy({
        where: { id },
    });

    if (deleted === 0) return null;

    return { id };
}