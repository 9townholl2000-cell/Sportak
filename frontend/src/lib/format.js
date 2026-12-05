const rub = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
export const money = (v) => `${rub.format(Math.round(Number(v) || 0))} ₽`;
export const discount = (p) => (p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0);
export const date = (d) =>
  new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
export const dateTime = (d) =>
  new Date(d).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function plural(n, [one, few, many]) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export const ORDER_STATUS = {
  new: { label: 'Принят', tone: 'blue' },
  assembling: { label: 'Собирается', tone: 'amber' },
  shipping: { label: 'В пути', tone: 'violet' },
  delivered: { label: 'Получен', tone: 'green' },
  cancelled: { label: 'Отменён', tone: 'grey' },
};
export const NEXT_STATUS = { new: 'assembling', assembling: 'shipping', shipping: 'delivered' };

export const PAYMENT = {
  card_online: 'Картой онлайн',
  card_on_delivery: 'Картой при получении',
  cash: 'Наличными при получении',
};
