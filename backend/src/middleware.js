import { HttpError } from './db.js';

/** Достаёт токен сессии из заголовка Authorization: Bearer <token> */
export function token(req) {
  const h = req.get('authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7) : '';
}

export function requireAuth(req, _res, next) {
  req.token = token(req);
  if (!req.token) return next(new HttpError(401, 'Требуется вход в аккаунт'));
  next();
}

/** Оборачивает async-обработчик, чтобы ошибки попадали в errorHandler */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function errorHandler(err, _req, res, _next) {
  const status = err.status || 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ error: status >= 500 ? 'Внутренняя ошибка сервера' : err.message });
}
