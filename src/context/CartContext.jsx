import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'carrinho-v1';

/** Chave da linha na sacola: a mesma vela em tamanhos diferentes fica em linhas separadas. */
export const lineKey = (i) => (i.variant ? `${i.id}::${i.variant}` : i.id);

function load() {
  try {
    return (JSON.parse(localStorage.getItem(KEY)) || []).map((i) => ({ ...i, key: i.key || lineKey(i) }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* armazenamento indisponível */
    }
  }, [items]);

  const value = useMemo(() => {
    /** variant = { id, label, price } quando a vela tem tamanhos. */
    const add = (p, qty = 1, variant = null) => {
      const line = {
        id: p.id,
        variant: variant?.id || null,
        name: variant ? `${p.name} — ${variant.label}` : p.name,
        price: Number(variant ? variant.price : p.price),
        image: p.images?.[0]?.url || '',
        color: p.color || '',
        size: variant ? variant.label : p.size || '',
        qty,
      };
      line.key = lineKey(line);
      setItems((list) => {
        const found = list.find((i) => i.key === line.key);
        if (found) return list.map((i) => (i.key === line.key ? { ...i, qty: i.qty + qty, price: line.price } : i));
        return [...list, line];
      });
      setOpen(true);
    };
    const setQty = (key, qty) =>
      setItems((list) => (qty <= 0 ? list.filter((i) => i.key !== key) : list.map((i) => (i.key === key ? { ...i, qty } : i))));
    const remove = (key) => setItems((list) => list.filter((i) => i.key !== key));
    const clear = () => setItems([]);
    const count = items.reduce((s, i) => s + i.qty, 0);
    const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
    return { items, add, setQty, remove, clear, count, subtotal, open, setOpen };
  }, [items, open]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
