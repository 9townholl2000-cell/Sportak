import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';

export const db = createClient(config.supabaseUrl, config.supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Ошибка, которая уходит клиенту с нужным HTTP-статусом */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Вызов функции PostgreSQL (RPC) с переводом ошибок БД в HTTP-ошибки */
export async function rpc(fn, args = {}) {
  const { data, error } = await db.rpc(fn, args);
  if (error) {
    if (error.message === 'UNAUTHORIZED') throw new HttpError(401, 'Требуется вход в аккаунт');
    if (error.message === 'FORBIDDEN') throw new HttpError(403, 'Недостаточно прав');
    throw new HttpError(400, error.message);
  }
  return data;
}
