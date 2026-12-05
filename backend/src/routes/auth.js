import { Router } from 'express';
import { rpc } from '../db.js';
import { ah, requireAuth } from '../middleware.js';

const r = Router();

r.post('/register', ah(async (req, res) => {
  const { email, password, full_name, phone } = req.body;
  res.status(201).json(await rpc('auth_register', {
    p_email: email, p_password: password, p_full_name: full_name, p_phone: phone || null,
  }));
}));

r.post('/login', ah(async (req, res) => {
  res.json(await rpc('auth_login', { p_email: req.body.email, p_password: req.body.password }));
}));

r.post('/logout', requireAuth, ah(async (req, res) => {
  await rpc('auth_logout', { p_token: req.token });
  res.status(204).end();
}));

r.get('/me', requireAuth, ah(async (req, res) => {
  res.json(await rpc('auth_me', { p_token: req.token }));
}));

export default r;
