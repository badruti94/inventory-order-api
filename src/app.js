import express from 'express';
import notFound from './middlewares/notFound.js';
import errorHandler from './middlewares/errorHandler.js';
import requestId from './middlewares/requestId.js';
import { logInfo } from './utils/log.js';
import authRouter from '../src/modules/auth/auth.route.js';
import productRouter from '../src/modules/product/product.route.js';
import orderRouter from '../src/modules/order/order.route.js';
import docsRouter from '../src/routes/docs.js';
import userRouter from '../src/modules/users/user.route.js';

const app = express();

app.use(express.json());
app.use(requestId);

app.use((req, res, next) => {
    const start = Date.now();

    res.on('finish', () => {
        const durationMs = Date.now() - start;
        logInfo(req, 'HTTP Request', {
            statusCode: res.statusCode,
            durationMs,
        });
    });

    next();
});

app.get('/health', (req, res) => {
    res.json({ status: 'success', count: 5});
});

app.use('/auth', authRouter);
app.use('/products', productRouter);
app.use('/orders', orderRouter);
app.use('/users', userRouter);
app.use('/docs', docsRouter);

app.use(notFound);
app.use(errorHandler);

export default app;