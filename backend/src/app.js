import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import catalog from './routes/catalog.js';
import auth from './routes/auth.js';
import account from './routes/account.js';
import admin from './routes/admin.js';
import { errorHandler } from './middleware.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  // HSTS выставляет nginx, CSP для JSON-API не нужен
  app.use(helmet({ hsts: false, contentSecurityPolicy: false }));
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));

  // Время обработки запроса — видно во вкладке Network
  app.use((req, res, next) => {
    const start = process.hrtime.bigint();
    const end = res.end;
    res.end = function (...args) {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      if (!res.headersSent) res.set('Server-Timing', `app;dur=${ms.toFixed(1)}`);
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
      return end.apply(this, args);
    };
    next();
  });

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'sportak-api', time: new Date().toISOString() }));
  app.use('/api', catalog);
  app.use('/api/auth', auth);
  app.use('/api/me', account);
  app.use('/api/admin', admin);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Не найдено' }));
  app.use(errorHandler);
  return app;
}
