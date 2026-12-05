import { Router } from 'express';
import { rpc } from '../db.js';
import { ah, requireAuth } from '../middleware.js';
import { cache } from './catalog.js';

const r = Router();
r.use(requireAuth);

r.get('/stats', ah(async (req, res) => res.json(await rpc('admin_stats', { p_token: req.token }))));
r.get('/orders', ah(async (req, res) =>
  res.json(await rpc('admin_orders', { p_token: req.token, p_status: req.query.status || null }))));
r.patch('/orders/:id/status', ah(async (req, res) => {
  const order = await rpc('admin_set_status', { p_token: req.token, p_id: Number(req.params.id), p_status: req.body.status });
  cache.clear();
  res.json(order);
}));

export default r;
