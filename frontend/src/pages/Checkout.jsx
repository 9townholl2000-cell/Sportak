import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Truck, Zap, Store, CreditCard, Wallet, Banknote, Ticket, Gift } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useFetch } from '../lib/useFetch';
import { api } from '../lib/api';
import { money } from '../lib/format';
import { Alert } from '../components/ui';

const DELIVERY_ICONS = { courier: Truck, express: Zap, pickup: Store };
const PAYMENTS = [
  ['card_online', 'Картой онлайн', CreditCard],
  ['card_on_delivery', 'Картой при получении', Wallet],
  ['cash', 'Наличными', Banknote],
];

export default function Checkout() {
  const { user, refresh } = useAuth();
  const { items, clear } = useCart();
  const navigate = useNavigate();
  const { data: methods } = useFetch('/delivery-methods');
  const { data: stores } = useFetch('/stores');

  const [form, setForm] = useState({
    recipient_name: user.full_name, recipient_phone: user.phone || '', delivery_code: 'courier',
    address: '', store_id: '', payment_method: 'card_online', comment: '',
  });
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState('');
  const [bonus, setBonus] = useState(0);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const payloadItems = items.map((i) => ({ product_id: i.id, quantity: i.quantity }));

  useEffect(() => {
    if (!items.length) return;
    const t = setTimeout(() => {
      api('/me/checkout/quote', { method: 'POST', body: { items: payloadItems, delivery_code: form.delivery_code, promo_code: promo, bonus_to_use: bonus } })
        .then(setQuote).catch((e) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, form.delivery_code, promo, bonus]);

  if (!items.length) return <div className="container page"><p>Корзина пуста. <Link to="/catalog">В каталог</Link></p></div>;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const order = await api('/me/orders', {
        method: 'POST',
        body: { ...form, store_id: form.store_id || null, items: payloadItems, promo_code: promo, bonus_to_use: quote?.bonusUsed || 0 },
      });
      clear();
      refresh();
      navigate(`/order/${order.id}?new=1`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="container page">
      <h1>Оформление заказа</h1>
      <form className="checkout-layout" onSubmit={submit}>
        <div className="steps">
          <section className="step">
            <h3><span>1</span> Получатель</h3>
            <div className="form-grid">
              <label className="field">Имя и фамилия<input value={form.recipient_name} onChange={set('recipient_name')} required /></label>
              <label className="field">Телефон<input value={form.recipient_phone} onChange={set('recipient_phone')} placeholder="+7 900 000-00-00" required /></label>
            </div>
          </section>

          <section className="step">
            <h3><span>2</span> Способ получения</h3>
            <div className="options">
              {methods?.map((m) => {
                const Icon = DELIVERY_ICONS[m.code];
                return (
                  <label key={m.code} className={'option' + (form.delivery_code === m.code ? ' is-active' : '')}>
                    <input type="radio" name="delivery" value={m.code} checked={form.delivery_code === m.code} onChange={set('delivery_code')} />
                    <Icon size={22} />
                    <b>{m.name}</b>
                    <span className="muted">
                      {Number(m.price) === 0 ? 'Бесплатно' : money(m.price)}
                      {m.free_from && `, бесплатно от ${money(m.free_from)}`}
                    </span>
                  </label>
                );
              })}
            </div>
            {form.delivery_code === 'pickup' ? (
              <label className="field">Магазин
                <select value={form.store_id} onChange={set('store_id')} required>
                  <option value="">Выберите магазин</option>
                  {stores?.map((s) => <option key={s.id} value={s.id}>{s.city}, {s.address} ({s.hours})</option>)}
                </select>
              </label>
            ) : (
              <label className="field">Адрес доставки<input value={form.address} onChange={set('address')} placeholder="Город, улица, дом, квартира" required /></label>
            )}
            <label className="field">Комментарий курьеру<input value={form.comment} onChange={set('comment')} placeholder="Необязательно" /></label>
          </section>

          <section className="step">
            <h3><span>3</span> Оплата</h3>
            <div className="options">
              {PAYMENTS.map(([v, l, Icon]) => (
                <label key={v} className={'option' + (form.payment_method === v ? ' is-active' : '')}>
                  <input type="radio" name="payment" value={v} checked={form.payment_method === v} onChange={set('payment_method')} />
                  <Icon size={22} /><b>{l}</b>
                </label>
              ))}
            </div>
          </section>
        </div>

        <aside className="summary">
          <h3>Ваш заказ</h3>
          <ul className="mini-list">
            {items.map((i) => <li key={i.id}><img src={i.image} alt="" width="44" height="44" /><span>{i.name} × {i.quantity}</span><b>{money(i.price * i.quantity)}</b></li>)}
          </ul>

          <div className="promo">
            <Ticket size={18} />
            <input value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} placeholder="Промокод" />
            <button type="button" className="btn btn--outline btn--sm" onClick={() => setPromo(promoInput.trim())}>Применить</button>
          </div>
          {quote?.promo && <div className={'promo-msg ' + (quote.promo.valid ? 'ok' : 'bad')}>{quote.promo.message}</div>}

          {quote && quote.bonusBalance > 0 && (
            <div className="bonus-box">
              <div className="bonus-box__head"><Gift size={18} /> Списать бонусы <span className="muted">доступно {quote.bonusMax} из {quote.bonusBalance}</span></div>
              <input type="range" min="0" max={quote.bonusMax} step="1" value={Math.min(bonus, quote.bonusMax)} onChange={(e) => setBonus(Number(e.target.value))} />
              <div className="bonus-box__val">−{money(quote.bonusUsed)}</div>
            </div>
          )}

          {quote && (
            <>
              <div className="summary__row"><span>Товары</span><span>{money(quote.subtotal)}</span></div>
              {quote.promoDiscount > 0 && <div className="summary__row summary__row--green"><span>Промокод</span><span>−{money(quote.promoDiscount)}</span></div>}
              {quote.bonusUsed > 0 && <div className="summary__row summary__row--green"><span>Бонусы</span><span>−{money(quote.bonusUsed)}</span></div>}
              <div className="summary__row"><span>Доставка</span><span>{quote.deliveryCost ? money(quote.deliveryCost) : 'бесплатно'}</span></div>
              <div className="summary__total"><span>К оплате</span><b>{money(quote.total)}</b></div>
              <div className="earn"><Gift size={16} /> Начислим <b>{quote.bonusEarned}</b> бонусов после получения ({quote.level.name} уровень, {quote.level.percent}%)</div>
              {quote.outOfStock.length > 0 && <Alert>Недостаточно на складе: {quote.outOfStock.map((o) => `${o.name} (есть ${o.stock})`).join(', ')}</Alert>}
            </>
          )}
          <Alert>{error}</Alert>
          <button className="btn btn--accent btn--block btn--lg" disabled={sending || !quote || quote.outOfStock.length > 0}>
            {sending ? 'Оформляем…' : 'Подтвердить заказ'}
          </button>
        </aside>
      </form>
    </div>
  );
}
