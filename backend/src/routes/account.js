import { Router } from 'express';
import { db, rpc, HttpError } from '../db.js';
import { ah, requireAuth } from '../middleware.js';
import { calcOrder } from '../pricing.js';
import { cache } from './catalog.js';

const r = Router();
r.use(requireAuth);

r.patch('/profile', ah(async (req, res) => {
  res.json(await rpc('profile_update', { p_token: req.token, p_full_name: req.body.full_name, p_phone: req.body.phone }));
}));

r.get('/bonus', ah(async (req, res) => res.json(await rpc('bonus_history', { p_token: req.token }))));

r.get('/favorites', ah(async (req, res) => res.json(await rpc('favorites_list', { p_token: req.token }))));
r.post('/favorites/:productId', ah(async (req, res) => {
  const added = await rpc('favorites_toggle', { p_token: req.token, p_product_id: Number(req.params.productId) });
  res.json({ added });
}));

/** Предварительный расчёт заказа: актуальные цены, доставка, промокод и бонусы */
r.post('/checkout/quote', ah(async (req, res) => {
  const { items = [], delivery_code, promo_code, bonus_to_use = 0 } = req.body;
  const user = await rpc('auth_me', { p_token: req.token });
  const ids = items.map((i) => Number(i.product_id));
  const { data: products, error } = await db.from('products').select('id, price, stock, name').in('id', ids);
  if (error) throw new HttpError(500, error.message);
  const lines = items
    .map((i) => ({ ...products.find((p) => p.id === Number(i.product_id)), quantity: Number(i.quantity) }))
    .filter((l) => l.id);
  const { data: delivery } = await db.from('delivery_methods').select('*').eq('code', delivery_code || 'courier').maybeSingle();
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  let promo = null;
  if (promo_code) promo = await rpc('promo_check', { p_code: promo_code, p_subtotal: subtotal });
  const calc = calcOrder({
    items: lines,
    delivery,
    promoPercent: promo?.valid ? promo.percent : 0,
    bonusRequested: bonus_to_use,
    bonusBalance: user.bonus_balance,
    totalSpent: Number(user.total_spent),
  });
  res.json({ ...calc, promo, bonusBalance: user.bonus_balance, level: user.level,
    outOfStock: lines.filter((l) => l.stock < l.quantity).map((l) => ({ id: l.id, name: l.name, stock: l.stock })) });
}));

r.post('/orders', ah(async (req, res) => {
  const order = await rpc('order_create', { p_token: req.token, p_payload: req.body });
  cache.clear(); // остатки изменились — сбрасываем кэш каталога
  res.status(201).json(order);
}));

r.get('/orders', ah(async (req, res) => res.json(await rpc('orders_list', { p_token: req.token }))));
r.get('/orders/:id', ah(async (req, res) =>
  res.json(await rpc('order_get', { p_token: req.token, p_id: Number(req.params.id) }))));
r.post('/orders/:id/cancel', ah(async (req, res) => {
  const order = await rpc('order_cancel', { p_token: req.token, p_id: Number(req.params.id) });
  cache.clear();
  res.json(order);
}));

r.post('/products/:id/reviews', ah(async (req, res) => {
  const list = await rpc('review_add', {
    p_token: req.token, p_product_id: Number(req.params.id), p_rating: Number(req.body.rating), p_text: req.body.text,
  });
  cache.clear();
  res.status(201).json(list);
}));

export default r;
