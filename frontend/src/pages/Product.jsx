import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, Minus, Plus, Star, Truck, Store, Gift, Check } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../lib/api';
import { money, discount, date, plural } from '../lib/format';
import ProductCard from '../components/ProductCard';
import { Alert, Breadcrumbs, Spinner, Empty } from '../components/ui';

function Stars({ value, onChange, size = 18 }) {
  return (
    <span className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} fill={n <= value ? 'currentColor' : 'none'}
          className={n <= value ? 'on' : ''} onClick={onChange ? () => onChange(n) : undefined}
          style={onChange ? { cursor: 'pointer' } : undefined} />
      ))}
    </span>
  );
}

function Reviews({ productId }) {
  const { user } = useAuth();
  const { data: reviews, reload } = useFetch(`/products/${productId}/reviews`);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api(`/me/products/${productId}/reviews`, { method: 'POST', body: { rating, text } });
      setText('');
      reload();
    } catch (err) { setError(err.message); }
  };

  return (
    <section className="section">
      <h2>Отзывы</h2>
      {user ? (
        <form className="review-form" onSubmit={submit}>
          <div className="review-form__row"><span>Ваша оценка:</span><Stars value={rating} onChange={setRating} size={22} /></div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Расскажите о товаре: что понравилось, что нет" rows={3} required />
          <Alert>{error}</Alert>
          <button className="btn btn--dark">Оставить отзыв</button>
        </form>
      ) : (
        <p className="muted"><Link to="/login">Войдите</Link>, чтобы оставить отзыв.</p>
      )}
      <div className="reviews">
        {reviews?.length === 0 && <p className="muted">Отзывов пока нет — будьте первым.</p>}
        {reviews?.map((r) => (
          <div key={r.id} className="review">
            <div className="review__head"><b>{r.author}</b><Stars value={r.rating} size={14} /><span className="muted">{date(r.created_at)}</span></div>
            <p>{r.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Product() {
  const { slug } = useParams();
  const { data: p, loading, error } = useFetch(`/products/${slug}`);
  const { user, favorites, toggleFavorite } = useAuth();
  const { items, add } = useCart();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);

  if (loading) return <div className="container page"><Spinner /></div>;
  if (error) return <div className="container page"><Empty title="Товар не найден" action={{ to: '/catalog', label: 'В каталог' }} /></div>;

  const d = discount(p);
  const fav = favorites.includes(p.id);
  const inCart = items.find((i) => i.id === p.id);
  const bonus = Math.floor(p.price * (user?.level?.percent || 3) / 100);

  return (
    <div className="container page">
      <Breadcrumbs items={[{ label: 'Каталог', to: '/catalog' }, { label: p.category.name, to: `/catalog/${p.category.slug}` }, { label: p.name }]} />
      <div className="product">
        <div className="product__media">
          <img src={p.image} alt={p.name} width="400" height="400" />
          <div className="card__badges">
            {d > 0 && <span className="badge badge--sale">−{d}%</span>}
            {p.is_new && <span className="badge badge--new">Новинка</span>}
            {p.is_hit && <span className="badge badge--hit">Хит</span>}
          </div>
        </div>

        <div className="product__info">
          <span className="muted">{p.brand.name} · Артикул {p.sku}</span>
          <h1>{p.name}</h1>
          <div className="card__meta">
            <Stars value={Math.round(p.rating)} />
            <b>{Number(p.rating).toFixed(1)}</b>
            <span className="muted">{p.reviews_count} {plural(p.reviews_count, ['отзыв', 'отзыва', 'отзывов'])}</span>
          </div>
          <p className="product__desc">{p.description}</p>
          <table className="specs">
            <tbody>
              {Object.entries(p.specs).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}
            </tbody>
          </table>
        </div>

        <aside className="buybox">
          <div className="buybox__price">
            <b>{money(p.price)}</b>
            {p.old_price && <><s>{money(p.old_price)}</s><span className="badge badge--sale">−{d}%</span></>}
          </div>
          <div className="buybox__bonus"><Gift size={16} /> +{bonus} {plural(bonus, ['бонус', 'бонуса', 'бонусов'])} за покупку</div>
          <div className={'stock ' + (p.stock > 5 ? 'stock--ok' : p.stock > 0 ? 'stock--low' : 'stock--none')}>
            {p.stock > 5 ? 'В наличии' : p.stock > 0 ? `Осталось ${p.stock} шт.` : 'Нет в наличии'}
          </div>
          {p.stock > 0 && (
            <div className="buybox__row">
              <div className="qty">
                <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Меньше"><Minus size={16} /></button>
                <span>{qty}</span>
                <button onClick={() => setQty(Math.min(p.stock, qty + 1))} aria-label="Больше"><Plus size={16} /></button>
              </div>
              <button className="btn btn--accent btn--grow" onClick={() => add(p, qty)}>Добавить в корзину</button>
            </div>
          )}
          {inCart && <Link to="/cart" className="btn btn--outline btn--block"><Check size={16} /> В корзине: {inCart.quantity} шт. — оформить</Link>}
          <button className={'btn btn--ghost btn--block' + (fav ? ' is-fav' : '')} onClick={() => (user ? toggleFavorite(p.id) : navigate('/login'))}>
            <Heart size={16} fill={fav ? 'currentColor' : 'none'} /> {fav ? 'В избранном' : 'В избранное'}
          </button>
          <ul className="buybox__delivery">
            <li><Truck size={18} /><div><b>Курьером — 1–3 дня</b><span>390 ₽, бесплатно от 5 000 ₽</span></div></li>
            <li><Store size={18} /><div><b>Самовывоз из магазина</b><span>Бесплатно, сегодня или завтра</span></div></li>
          </ul>
        </aside>
      </div>

      <Reviews productId={p.id} />

      {p.related.length > 0 && (
        <section className="section">
          <h2>Похожие товары</h2>
          <div className="grid">{p.related.map((r) => <ProductCard key={r.id} product={r} />)}</div>
        </section>
      )}
    </div>
  );
}
