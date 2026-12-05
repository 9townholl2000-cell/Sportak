import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Truck, Zap, Store } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { money } from '../lib/format';

export default function Info() {
  const { hash } = useLocation();
  const { data: stores } = useFetch('/stores');
  useEffect(() => { if (hash) document.querySelector(hash)?.scrollIntoView(); }, [hash]);

  return (
    <div className="container page info">
      <h1>Покупателям</h1>
      <section className="panel" id="delivery">
        <h2>Доставка</h2>
        <div className="info-cards">
          <div><Truck /><b>Курьером</b><p>1–3 дня. {money(390)}, бесплатно при заказе от {money(5000)}.</p></div>
          <div><Zap /><b>Экспресс за 3 часа</b><p>Доставка в день заказа. {money(790)}.</p></div>
          <div><Store /><b>Самовывоз</b><p>Бесплатно из любого магазина Sportak, сегодня или завтра.</p></div>
        </div>
        <h3>Наши магазины</h3>
        <ul className="stores">{stores?.map((s) => <li key={s.id}><b>{s.city}</b> {s.address} <span className="muted">{s.hours}</span></li>)}</ul>
      </section>
      <section className="panel" id="payment">
        <h2>Оплата</h2>
        <p>Картой онлайн при оформлении, картой или наличными при получении. Часть заказа (до 30%) можно оплатить бонусами.</p>
      </section>
      <section className="panel" id="bonus">
        <h2>Бонусная программа</h2>
        <p>За регистрацию начисляем 500 приветственных бонусов. 1 бонус = 1 рубль. Бонусы за заказ начисляются после его получения.</p>
        <div className="levels levels--row">
          <div className="level level--base"><b>3%</b>Базовый<small>сумма покупок до 15 000 ₽</small></div>
          <div className="level level--silver"><b>5%</b>Серебряный<small>от 15 000 ₽</small></div>
          <div className="level level--gold"><b>7%</b>Золотой<small>от 50 000 ₽</small></div>
        </div>
        <h3>Действующие промокоды</h3>
        <ul className="promo-list">
          <li><code>SPORT10</code> — скидка 10% на заказ от 3 000 ₽</li>
          <li><code>FIT15</code> — скидка 15% на заказ от 10 000 ₽</li>
          <li><code>WINTER20</code> — скидка 20% на заказ от 25 000 ₽</li>
        </ul>
      </section>
      <section className="panel" id="return">
        <h2>Возврат</h2>
        <p>Товар надлежащего качества можно вернуть в течение 30 дней, если он не был в использовании. Новый заказ можно отменить в личном кабинете до начала сборки — бонусы вернутся на счёт.</p>
      </section>
    </div>
  );
}
