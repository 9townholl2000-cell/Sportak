import { Link, useNavigate } from 'react-router-dom';
import { Heart, Star, ShoppingBag, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { money, discount } from '../lib/format';

export default function ProductCard({ product: p }) {
  const { user, favorites, toggleFavorite } = useAuth();
  const { items, add } = useCart();
  const navigate = useNavigate();
  const inCart = items.some((i) => i.id === p.id);
  const fav = favorites.includes(p.id);
  const d = discount(p);

  const onFav = () => (user ? toggleFavorite(p.id) : navigate('/login'));

  return (
    <article className="card">
      <div className="card__media">
        <Link to={`/product/${p.slug}`}><img src={p.image} alt={p.name} loading="lazy" width="400" height="400" /></Link>
        <div className="card__badges">
          {d > 0 && <span className="badge badge--sale">−{d}%</span>}
          {p.is_new && <span className="badge badge--new">Новинка</span>}
          {p.is_hit && <span className="badge badge--hit">Хит</span>}
        </div>
        <button className={'card__fav' + (fav ? ' is-active' : '')} onClick={onFav} aria-label="В избранное">
          <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="card__body">
        <div className="card__price">
          <b>{money(p.price)}</b>
          {p.old_price && <s>{money(p.old_price)}</s>}
        </div>
        <Link to={`/product/${p.slug}`} className="card__title">{p.name}</Link>
        <div className="card__meta">
          <span className="rating"><Star size={14} fill="currentColor" /> {Number(p.rating).toFixed(1)}</span>
          <span className="muted">{p.reviews_count} отзывов</span>
        </div>
        {p.stock > 0 ? (
          inCart ? (
            <Link to="/cart" className="btn btn--outline btn--block"><Check size={16} /> В корзине</Link>
          ) : (
            <button className="btn btn--dark btn--block" onClick={() => add(p)}><ShoppingBag size={16} /> В корзину</button>
          )
        ) : (
          <button className="btn btn--block" disabled>Нет в наличии</button>
        )}
      </div>
    </article>
  );
}
