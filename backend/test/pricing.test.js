import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcOrder, loyaltyLevel } from '../src/pricing.js';

const courier = { price: 390, free_from: 5000 };

test('уровни лояльности', () => {
  assert.equal(loyaltyLevel(0).percent, 3);
  assert.equal(loyaltyLevel(15000).code, 'silver');
  assert.equal(loyaltyLevel(60000).code, 'gold');
});

test('платная доставка для небольшого заказа', () => {
  const r = calcOrder({ items: [{ price: 1000, quantity: 2 }], delivery: courier });
  assert.equal(r.deliveryCost, 390);
  assert.equal(r.total, 2390);
});

test('бесплатная доставка от порога', () => {
  const r = calcOrder({ items: [{ price: 5000, quantity: 1 }], delivery: courier });
  assert.equal(r.deliveryCost, 0);
});

test('промокод и бонусы не больше 30%', () => {
  const r = calcOrder({
    items: [{ price: 10000, quantity: 1 }], delivery: courier,
    promoPercent: 10, bonusRequested: 5000, bonusBalance: 5000,
  });
  assert.equal(r.promoDiscount, 1000);
  assert.equal(r.bonusUsed, 2700); // 30% от 9000
  assert.equal(r.total, 9000 - 2700);
  assert.equal(r.bonusEarned, Math.floor(6300 * 0.03));
});

test('нельзя списать больше баланса', () => {
  const r = calcOrder({ items: [{ price: 10000, quantity: 1 }], delivery: courier, bonusRequested: 2000, bonusBalance: 500 });
  assert.equal(r.bonusUsed, 500);
});
