import { useState } from 'react';
import { Package, Truck, Wallet, Users, AlertTriangle } from 'lucide-react';
import { useFetch } from '../lib/useFetch';
import { api } from '../lib/api';
import { money, dateTime, ORDER_STATUS, NEXT_STATUS } from '../lib/format';
import { Alert, Spinner, StatusBadge } from '../components/ui';

const FILTERS = [['', 'Все'], ...Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label])];

export default function Admin() {
  const [status, setStatus] = useState('');
  const stats = useFetch('/admin/stats');
  const orders = useFetch('/admin/orders', { query: { status } });
  const [error, setError] = useState('');

  const change = async (id, next) => {
    setError('');
    try {
      await api(`/admin/orders/${id}/status`, { method: 'PATCH', body: { status: next } });
      orders.reload();
      stats.reload();
    } catch (e) { setError(e.message); }
  };

  const s = stats.data;
  return (
    <div className="container page">
      <h1>Панель администратора</h1>
      {s && (
        <div className="stats">
          <div className="stat"><Package /><span>Всего заказов</span><b>{s.orders_total}</b></div>
          <div className="stat"><Truck /><span>В работе</span><b>{s.orders_active}</b></div>
          <div className="stat"><Wallet /><span>Выручка (получено)</span><b>{money(s.revenue)}</b></div>
          <div className="stat"><Users /><span>Покупателей</span><b>{s.customers}</b></div>
        </div>
      )}
      {s?.low_stock.length > 0 && (
        <div className="alert alert--warn"><AlertTriangle size={18} /> Заканчиваются: {s.low_stock.map((p) => `${p.name} (${p.stock})`).join(', ')}</div>
      )}

      <div className="panel">
        <div className="toolbar">
          <h3>Заказы</h3>
          <div className="chips">
            {FILTERS.map(([v, l]) => <button key={v} className={'chip' + (status === v ? ' is-active' : '')} onClick={() => setStatus(v)}>{l}</button>)}
          </div>
        </div>
        <Alert>{error}</Alert>
        {orders.loading ? <Spinner /> : (
          <table className="table">
            <thead><tr><th>Номер</th><th>Дата</th><th>Покупатель</th><th>Доставка</th><th className="right">Сумма</th><th>Статус</th><th>Действия</th></tr></thead>
            <tbody>
              {orders.data.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.number}</b></td>
                  <td>{dateTime(o.created_at)}</td>
                  <td>{o.recipient_name}<br /><span className="muted small">{o.customer_email}</span></td>
                  <td>{o.delivery_name}</td>
                  <td className="right">{money(o.total)}</td>
                  <td><StatusBadge status={o.status} map={ORDER_STATUS} /></td>
                  <td className="actions">
                    {NEXT_STATUS[o.status] && <button className="btn btn--dark btn--sm" onClick={() => change(o.id, NEXT_STATUS[o.status])}>→ {ORDER_STATUS[NEXT_STATUS[o.status]].label}</button>}
                    {!['delivered', 'cancelled'].includes(o.status) && <button className="btn btn--outline btn--sm" onClick={() => change(o.id, 'cancelled')}>Отменить</button>}
                  </td>
                </tr>
              ))}
              {!orders.data.length && <tr><td colSpan="7" className="muted center">Заказов нет</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
