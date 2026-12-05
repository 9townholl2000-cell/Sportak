import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Heart, Search, ShoppingBag, User, Truck, Gift, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useFetch } from '../lib/useFetch';
import Logo from './Logo';

export default function Header() {
  const { user, favorites } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const { data: categories } = useFetch('/categories');

  const submit = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/catalog?q=${encodeURIComponent(q.trim())}` : '/catalog');
  };

  return (
    <header className="header">
      <div className="topbar">
        <div className="container topbar__inner">
          <span><Truck size={15} /> Бесплатная доставка от 5 000 ₽</span>
          <span><Gift size={15} /> 500 бонусов за регистрацию</span>
          <Link to="/info">Доставка и оплата</Link>
          <Link to="/info#bonus">Бонусная программа</Link>
          <span className="topbar__phone">8 800 555-35-35</span>
        </div>
      </div>

      <div className="container header__main">
        <Link to="/" aria-label="Sportak — на главную"><Logo /></Link>
        <Link to="/catalog" className="btn btn--dark header__catalog">Каталог</Link>
        <form className="search" onSubmit={submit} role="search">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Гантели, скакалка, беговая дорожка…" aria-label="Поиск товаров" />
          <button className="btn btn--accent btn--sm">Найти</button>
        </form>
        <nav className="header__icons">
          {user?.role === 'admin' && (
            <Link to="/admin" className="icon-link"><Shield size={22} /><span>Админка</span></Link>
          )}
          <Link to={user ? '/account/favorites' : '/login'} className="icon-link">
            <Heart size={22} />{favorites.length > 0 && <b className="dot">{favorites.length}</b>}<span>Избранное</span>
          </Link>
          <Link to={user ? '/account' : '/login'} className="icon-link">
            <User size={22} /><span>{user ? user.full_name.split(' ')[0] : 'Войти'}</span>
          </Link>
          <Link to="/cart" className="icon-link">
            <ShoppingBag size={22} />{count > 0 && <b className="dot">{count}</b>}<span>Корзина</span>
          </Link>
        </nav>
      </div>

      <nav className="catnav">
        <div className="container catnav__inner">
          {categories?.map((c) => (
            <NavLink key={c.slug} to={`/catalog/${c.slug}`}>{c.name}</NavLink>
          ))}
          <NavLink to="/catalog?sale=1" className="catnav__sale">Скидки</NavLink>
        </div>
      </nav>
    </header>
  );
}
