import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CART_KEY = 'sportak_cart';
const CartContext = createContext(null);

const load = () => {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [toast, setToast] = useState(null);

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(items)); }, [items]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const add = (product, quantity = 1) => {
    setItems((list) => {
      const found = list.find((i) => i.id === product.id);
      if (found) return list.map((i) => (i.id === product.id ? { ...i, quantity: Math.min(i.quantity + quantity, product.stock) } : i));
      const { id, slug, name, price, old_price, image, stock } = product;
      return [...list, { id, slug, name, price, old_price, image, stock, quantity }];
    });
    setToast(product.name);
  };
  const setQuantity = (id, quantity) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock)) } : i)));
  const remove = (id) => setItems((list) => list.filter((i) => i.id !== id));
  const clear = () => setItems([]);

  const summary = useMemo(() => {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const full = items.reduce((s, i) => s + (i.old_price || i.price) * i.quantity, 0);
    return { count, total, saved: full - total };
  }, [items]);

  return (
    <CartContext.Provider value={{ items, add, setQuantity, remove, clear, ...summary, toast }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
