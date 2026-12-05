import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { money, dateTime, ORDER_STATUS, PAYMENT } from '../lib/format';
import { Alert, Breadcrumbs, Spinner, StatusBadge, Empty } from '../components/ui';

const FLOW = ['new', 'assembling', 'shipping', 'delivered'];

export default function Order() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { refresh } = useAuth();
  const { data: o, loading, error, reload } = useFetch(`/me/orders/${id}`);
  const [err, setErr] = useState('');

  if (loading) return <div className="container page"><Spinner /></div>;
  if (error) return <div className="container page"><Empty title="Заказ не найден" action={{ to: '/account/orders', label: 'Мои заказы' }} /></div>;

  const cancel = async () => {
    try {
      await api(`/me/orders/${o.id}/cancel`, { method: 'POST' });
      reload();
      refresh();
    } catch (e) { setErr(e.message); }
  };
  const step = FLOW.indexOf(o.status);

  return (
    <div className="container page">
      <Breadcrumbs items={[{ label: 'Личный кабинет', to: '/account' }, { label: 'Заказы', to: '/account/orders' }, { label: o.number }]} />
      {params.get('new') && (
        <div className="success-banner">
          <CheckCircle2 size={32} />
          <div><h2>Спасибо! Заказ {o.number} оформлен</h2><p>Мы уже начали его собирать. Статус можно отслеживать на этой странице.</p></div>
        </div>
      )}
      <div className="page-head">
        <h1>Заказ {o.number}</h1>
        <StatusBadge status={o.status} map={ORDER_STATUS} />
        <span className="muted">от {dateTime(o.created_at)}</span>
      </div>

      {o.status !== 'cancelled' && (
        <ol className="tracker">
          {FLOW.map((s, i) => <li key={s} className={i <= step ? 'done' : ''}><i />{ORDER_STATUS[s].label}</li>)}
        </ol>
      )}

      <div className="checkout-layout">
        <div className="panel">
          <h3>Состав заказа</h3>
          <ul className="mini-list mini-list--big">
            {o.items.map((i) => (
              <li key={i.product_id}>
                <img src={i.image} alt="" width="64" height="64" />
                <Link to={`/product/${i.slug}`}>{i.name}</Link>
                <span className="muted">{i.quantity} × {money(i.price)}</span>
                <b>{money(i.price * i.quantity)}</b>
              </li>
            ))}
          </ul>
          <h3>Получение</h3>
          <dl className="dl">
            <dt>Способ</dt><dd>{o.delivery_name}</dd>
            <dt>{o.store ? 'Магазин' : 'Адрес'}</dt><dd>{o.store ? `${o.store.city}, ${o.store.address}` : o.address}</dd>
            <dt>Получатель</dt><dd>{o.recipient_name}, {o.recipient_phone}</dd>
            <dt>Оплата</dt><dd>{PAYMENT[o.payment_method]}</dd>
            {o.comment && <><dt>Комментарий</dt><dd>{o.comment}</dd></>}
          </dl>
        </div>
        <aside className="summary">
          <h3>Сумма</h3>
          <div className="summary__row"><span>Товары</span><span>{money(o.subtotal)}</span></div>
          {Number(o.promo_discount) > 0 && <div className="summary__row summary__row--green"><span>Промокод {o.promo_code}</span><span>−{money(o.promo_discount)}</span></div>}
          {o.bonus_used > 0 && <div className="summary__row summary__row--green"><span>Оплачено бонусами</span><span>−{money(o.bonus_used)}</span></div>}
          <div className="summary__row"><span>Доставка</span><span>{Number(o.delivery_cost) ? money(o.delivery_cost) : 'бесплатно'}</span></div>
          <div className="summary__total"><span>Итого</span><b>{money(o.total)}</b></div>
          <div className="earn">{o.status === 'delivered' ? `Начислено ${o.bonus_earned} бонусов` : `${o.bonus_earned} бонусов будет начислено после получения`}</div>
          <Alert>{err}</Alert>
          {o.status === 'new' && <button className="btn btn--outline btn--block" onClick={cancel}>Отменить заказ</button>}
        </aside>
      </div>
    </div>
  );
}
