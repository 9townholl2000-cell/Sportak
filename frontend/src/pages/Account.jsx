import { useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { Package, Gift, Heart, User, LogOut, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFetch } from '../lib/useFetch';
import { api } from '../lib/api';
import { money, date, dateTime, plural, ORDER_STATUS } from '../lib/format';
import ProductCard from '../components/ProductCard';
import { Alert, Empty, Spinner, StatusBadge, SkeletonGrid } from '../components/ui';

function LevelCard({ user }) {
  const lvl = user.level;
  const spent = Number(user.total_spent);
  const pct = lvl.next_at ? Math.min(100, (spent / lvl.next_at) * 100) : 100;
  return (
    <div className={`level-card level-card--${lvl.code}`}>
      <div className="level-card__top">
        <div><span>Бонусный баланс</span><b>{user.bonus_balance}</b></div>
        <div className="level-card__lvl">{lvl.name} · {lvl.percent}%</div>
      </div>
      <div className="progress progress--light"><i style={{ width: `${pct}%` }} /></div>
      <small>{lvl.next_at ? `До следующего уровня: ${money(lvl.next_at - spent)} покупок` : 'Максимальный уровень'}</small>
    </div>
  );
}

function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ full_name: user.full_name, phone: user.phone || '' });
  const [msg, setMsg] = useState({});
  const save = async (e) => {
    e.preventDefault();
    try {
      setUser(await api('/me/profile', { method: 'PATCH', body: form }));
      setMsg({ ok: 'Данные сохранены' });
    } catch (err) { setMsg({ error: err.message }); }
  };
  return (
    <>
      <LevelCard user={user} />
      <form className="panel form" onSubmit={save}>
        <h3>Личные данные</h3>
        <div className="form-grid">
          <label className="field">Имя и фамилия<input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></label>
          <label className="field">Телефон<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label className="field">Email<input value={user.email} disabled /></label>
          <label className="field">С нами с<input value={date(user.created_at)} disabled /></label>
        </div>
        <Alert>{msg.error}</Alert>
        <Alert tone="success">{msg.ok}</Alert>
        <button className="btn btn--dark">Сохранить</button>
      </form>
    </>
  );
}

function Orders() {
  const { data, loading } = useFetch('/me/orders');
  if (loading) return <Spinner />;
  if (!data.length) return <Empty icon={Package} title="Заказов пока нет" text="Самое время выбрать что-нибудь для тренировок" action={{ to: '/catalog', label: 'В каталог' }} />;
  return (
    <div className="orders">
      {data.map((o) => (
        <Link key={o.id} to={`/order/${o.id}`} className="order-row">
          <div>
            <b>Заказ {o.number}</b>
            <span className="muted">от {dateTime(o.created_at)} · {o.items.length} {plural(o.items.length, ['товар', 'товара', 'товаров'])}</span>
          </div>
          <div className="order-row__imgs">{o.items.slice(0, 4).map((i) => <img key={i.product_id} src={i.image} alt="" width="44" height="44" />)}</div>
          <StatusBadge status={o.status} map={ORDER_STATUS} />
          <b>{money(o.total)}</b>
          <ChevronRight size={18} />
        </Link>
      ))}
    </div>
  );
}

const TX = { welcome: 'Приветственные', earn: 'Начисление', spend: 'Списание', refund: 'Возврат' };

function Bonus() {
  const { user } = useAuth();
  const { data, loading } = useFetch('/me/bonus');
  if (loading) return <Spinner />;
  return (
    <>
      <LevelCard user={{ ...user, bonus_balance: data.balance, level: data.level, total_spent: data.total_spent }} />
      <div className="levels levels--row">
        <div className={'level level--base' + (data.level.code === 'base' ? ' is-current' : '')}><b>3%</b>Базовый<small>до 15 000 ₽</small></div>
        <div className={'level level--silver' + (data.level.code === 'silver' ? ' is-current' : '')}><b>5%</b>Серебряный<small>от 15 000 ₽</small></div>
        <div className={'level level--gold' + (data.level.code === 'gold' ? ' is-current' : '')}><b>7%</b>Золотой<small>от 50 000 ₽</small></div>
      </div>
      <div className="panel">
        <h3>История операций</h3>
        <table className="table">
          <thead><tr><th>Дата</th><th>Операция</th><th>Комментарий</th><th className="right">Бонусы</th></tr></thead>
          <tbody>
            {data.history.map((t) => (
              <tr key={t.id}>
                <td>{dateTime(t.created_at)}</td><td>{TX[t.kind]}</td><td className="muted">{t.comment}</td>
                <td className={'right ' + (t.amount > 0 ? 'plus' : 'minus')}>{t.amount > 0 ? '+' : ''}{t.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Favorites() {
  const { favorites } = useAuth();
  const { data, loading } = useFetch(favorites.length ? '/products' : null, { query: { ids: favorites.join(','), limit: 48 } });
  if (!favorites.length) return <Empty icon={Heart} title="В избранном пусто" text="Нажмите на сердечко у товара, чтобы сохранить его" action={{ to: '/catalog', label: 'В каталог' }} />;
  if (loading) return <SkeletonGrid count={3} />;
  return <div className="grid grid--3">{data?.items.map((p) => <ProductCard key={p.id} product={p} />)}</div>;
}

export default function Account() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="container page">
      <h1>Личный кабинет</h1>
      <div className="account">
        <aside className="account__nav">
          <div className="account__user"><div className="avatar">{user.full_name[0]}</div><div><b>{user.full_name}</b><span className="muted">{user.email}</span></div></div>
          <NavLink end to="/account"><User size={18} /> Профиль</NavLink>
          <NavLink to="/account/orders"><Package size={18} /> Мои заказы</NavLink>
          <NavLink to="/account/bonus"><Gift size={18} /> Бонусы</NavLink>
          <NavLink to="/account/favorites"><Heart size={18} /> Избранное</NavLink>
          <button onClick={async () => { await logout(); navigate('/'); }}><LogOut size={18} /> Выйти</button>
        </aside>
        <div className="account__content">
          <Routes>
            <Route index element={<Profile />} />
            <Route path="orders" element={<Orders />} />
            <Route path="bonus" element={<Bonus />} />
            <Route path="favorites" element={<Favorites />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}
