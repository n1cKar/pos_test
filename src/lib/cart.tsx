import { createContext, useContext, useState, type ReactNode } from "react";

export type CartLine = {
  key: string;
  menu_item_id: string;
  name_en: string;
  name_ru: string;
  variant_id: string | null;
  variant_en: string | null;
  variant_ru: string | null;
  unit_price: number;
  quantity: number;
};

type Ctx = {
  lines: CartLine[];
  add: (line: Omit<CartLine, "key" | "quantity"> & { quantity?: number }) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  subtotal: number;
};

const CartCtx = createContext<Ctx>({
  lines: [],
  add: () => {},
  remove: () => {},
  setQty: () => {},
  clear: () => {},
  subtotal: 0,
});

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);

  const add: Ctx["add"] = (l) => {
    const key = `${l.menu_item_id}:${l.variant_id ?? "_"}`;
    setLines((prev) => {
      const idx = prev.findIndex((x) => x.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + (l.quantity ?? 1) };
        return next;
      }
      return [...prev, { ...l, key, quantity: l.quantity ?? 1 }];
    });
  };

  const remove = (key: string) => setLines((p) => p.filter((l) => l.key !== key));
  const setQty = (key: string, qty: number) =>
    setLines((p) =>
      qty <= 0 ? p.filter((l) => l.key !== key) : p.map((l) => (l.key === key ? { ...l, quantity: qty } : l)),
    );
  const clear = () => setLines([]);
  const subtotal = lines.reduce((s, l) => s + l.unit_price * l.quantity, 0);

  return (
    <CartCtx.Provider value={{ lines, add, remove, setQty, clear, subtotal }}>{children}</CartCtx.Provider>
  );
}

export const useCart = () => useContext(CartCtx);