import { Router } from 'express';
import { db, rpc, HttpError } from '../db.js';
import { ah } from '../middleware.js';
import { TtlCache } from '../cache.js';
import { config } from '../config.js';

export const cache = new TtlCache(config.cacheTtl);
const r = Router();

async function q(builder) {
  const { data, error, count } = await builder;
  if (error) throw new HttpError(500, error.message);
  return count != null ? { data, count } : data;
}

const PRODUCT_FIELDS =
  'id, sku, slug, name, price, old_price, stock, rating, reviews_count, image, is_new, is_hit, category:categories(slug, name), brand:brands(id, name)';

/** Отдаёт значение из кэша и помечает ответ заголовком X-Cache */
function send(res, { value, hit }) {
  res.set('X-Cache', hit ? 'HIT' : 'MISS');
  res.json(value);
}

export const getCategories = () =>
  cache.wrap('categories', () => q(db.from('categories').select('*').order('sort_order')));

r.get('/categories', ah(async (_req, res) => send(res, await getCategories())));

r.get('/brands', ah(async (_req, res) =>
  send(res, await cache.wrap('brands', () => q(db.from('brands').select('*').order('name'))))));

r.get('/delivery-methods', ah(async (_req, res) =>
  send(res, await cache.wrap('delivery', () => q(db.from('delivery_methods').select('*').order('price'))))));

r.get('/stores', ah(async (_req, res) =>
  send(res, await cache.wrap('stores', () => q(db.from('stores').select('*').order('city'))))));

const SORTS = {
  popular: ['reviews_count', false],
  rating: ['rating', false],
  price_asc: ['price', true],
  price_desc: ['price', false],
  new: ['created_at', false],
};

r.get('/products', ah(async (req, res) => {
  const { category, brand, q: search, min, max, sale, hit, isNew, ids, sort = 'popular' } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));
  const key = 'products:' + JSON.stringify(req.query);

  const result = await cache.wrap(key, async () => {
    let query = db.from('products').select(PRODUCT_FIELDS, { count: 'exact' });
    if (category) {
      const cats = (await getCategories()).value;
      const cat = cats.find((c) => c.slug === category);
      if (!cat) return { items: [], total: 0, page, pages: 0 };
      query = query.eq('category_id', cat.id);
    }
    if (brand) query = query.in('brand_id', String(brand).split(',').map(Number).filter(Boolean));
    if (ids) query = query.in('id', String(ids).split(',').map(Number).filter(Boolean));
    if (search) query = query.ilike('name', `%${String(search).replace(/[%_,()]/g, ' ').trim()}%`);
    if (min) query = query.gte('price', Number(min));
    if (max) query = query.lte('price', Number(max));
    if (sale === '1') query = query.not('old_price', 'is', null);
    if (hit === '1') query = query.eq('is_hit', true);
    if (isNew === '1') query = query.eq('is_new', true);
    const [col, asc] = SORTS[sort] || SORTS.popular;
    query = query.order(col, { ascending: asc }).order('id').range((page - 1) * limit, page * limit - 1);
    const { data, count } = await q(query);
    return { items: data, total: count, page, pages: Math.ceil(count / limit) };
  });
  send(res, result);
}));

r.get('/products/:slug', ah(async (req, res) => {
  const result = await cache.wrap('product:' + req.params.slug, async () => {
    const { data, error } = await db
      .from('products')
      .select(PRODUCT_FIELDS + ', description, specs, category_id')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (error) throw new HttpError(500, error.message);
    if (!data) throw new HttpError(404, 'Товар не найден');
    const { data: related } = await db
      .from('products')
      .select(PRODUCT_FIELDS)
      .eq('category_id', data.category_id)
      .neq('id', data.id)
      .order('reviews_count', { ascending: false })
      .limit(4);
    return { ...data, related: related || [] };
  });
  send(res, result);
}));

// Отзывы не кэшируем: они должны появляться сразу
r.get('/products/:id/reviews', ah(async (req, res) => {
  res.json(await rpc('reviews_list', { p_product_id: Number(req.params.id) }));
}));

r.post('/promo/check', ah(async (req, res) => {
  res.json(await rpc('promo_check', { p_code: String(req.body.code || ''), p_subtotal: Number(req.body.subtotal) || 0 }));
}));

export default r;
