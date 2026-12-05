/**
 * Расчёт стоимости заказа. Те же правила продублированы в функции БД order_create,
 * которая является окончательным источником истины при оформлении.
 */
export const BONUS_MAX_SHARE = 0.3; // бонусами можно оплатить не более 30% заказа

export function loyaltyLevel(totalSpent) {
  if (totalSpent >= 50000) return { code: 'gold', name: 'Золотой', percent: 7, next_at: null };
  if (totalSpent >= 15000) return { code: 'silver', name: 'Серебряный', percent: 5, next_at: 50000 };
  return { code: 'base', name: 'Базовый', percent: 3, next_at: 15000 };
}

/**
 * @param {object} p
 * @param {{price:number, quantity:number}[]} p.items
 * @param {{price:number, free_from:number|null}} p.delivery
 * @param {number} [p.promoPercent]
 * @param {number} [p.bonusRequested]
 * @param {number} [p.bonusBalance]
 * @param {number} [p.totalSpent]
 */
export function calcOrder({ items, delivery, promoPercent = 0, bonusRequested = 0, bonusBalance = 0, totalSpent = 0 }) {
  const subtotal = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
  const promoDiscount = Math.round((subtotal * promoPercent) / 100);
  const afterPromo = subtotal - promoDiscount;
  const bonusMax = Math.min(bonusBalance, Math.floor(afterPromo * BONUS_MAX_SHARE));
  const bonusUsed = Math.max(0, Math.min(Math.floor(bonusRequested), bonusMax));
  const deliveryCost = delivery
    ? delivery.free_from != null && afterPromo >= Number(delivery.free_from) ? 0 : Number(delivery.price)
    : 0;
  const total = afterPromo - bonusUsed + deliveryCost;
  const bonusEarned = Math.floor(((afterPromo - bonusUsed) * loyaltyLevel(totalSpent).percent) / 100);
  return { subtotal, promoDiscount, bonusMax, bonusUsed, deliveryCost, total, bonusEarned };
}
