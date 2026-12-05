import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, Truck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { money, plural } from '../lib/format';
import { Empty } from '../components/ui';

const FREE_FROM = 5000;

export default function Cart() {
  const { items, setQuantity, remove, clear, count, total, saved } = useCart();
  const navigate = useNavigate();

  if (!items.length) {
    return <div className="container page"><Empty icon={ShoppingBag} title="Корзина пуста" text="Загляните в каталог — там много полезного для тренировок" action={{ to: '/catalog', label: 'Перейти в каталог' }} /></div>;
  }
  const left = FREE_FROM - total;

  return (
    <div className="container page">
      <div className="page-head">
        <h1>Корзина</h1>
        <span className="muted">{count} {plural(count, ['товар', 'товара', 'товаров'])}</span>
        <button className="btn btn--link" onClick={clear}>Очистить</button>
      </div>
      <div className="checkout-layout">
        <div className="cart-list">
          {items.map((i) => (
            <div key={i.id} className="cart-item">
              <Link to={`/product/${i.slug}`}><img src={i.image} alt={i.name} width="96" height="96" /></Link>
              <div className="cart-item__info">
                <Link to={`/product/${i.slug}`}>{i.name}</Link>
                <span className="muted">{money(i.price)} / шт.</span>
              </div>
              <div className="qty">
                <button onClick={() => setQuantity(i.id, i.quantity - 1)} aria-label="Меньше"><Minus size={16} /></button>
                <span>{i.quantity}</span>
                <button onClick={() => setQuantity(i.id, i.quantity + 1)} aria-label="Больше"><Plus size={16} /></button>
              </div>
              <div className="cart-item__sum">
                <b>{money(i.price * i.quantity)}</b>
                {i.old_price && <s>{money(i.old_price * i.quantity)}</s>}
              </div>
              <button className="icon-btn" onClick={() => remove(i.id)} aria-label="Удалить"><Trash2 size={18} /></button>
            </div>
          ))}
        </div>

        <aside className="summary">
          <h3>Ваш заказ</h3>
          <div className="summary__row"><span>Товары ({count})</span><span>{money(total + saved)}</span></div>
          {saved > 0 && <div className="summary__row summary__row--green"><span>Скидка</span><span>−{money(saved)}</span></div>}
          <div className="summary__total"><span>Итого</span><b>{money(total)}</b></div>
          <div className="free-delivery">
            <Truck size={18} />
            {left > 0 ? <span>Добавьте товаров на <b>{money(left)}</b> для бесплатной доставки</span> : <span>Доставка курьером — <b>бесплатно</b></span>}
            <div className="progress"><i style={{ width: `${Math.min(100, (total / FREE_FROM) * 100)}%` }} /></div>
          </div>
          <button className="btn btn--accent btn--block btn--lg" onClick={() => navigate('/checkout')}>Перейти к оформлению</button>
          <p className="muted small">Промокод и бонусы можно применить на следующем шаге</p>
        </aside>
      </div>
    </div>
  );
}
