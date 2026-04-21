import nodemailer from 'nodemailer';
import env from './env.js';

const transport = nodemailer.createTransport({
    host: env.mailHost,
    port: env.mailPort,
    auth: {
        user: env.mailUser,
        pass: env.mailPassword,
    },
});

export default transport;