import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { CartItem } from '../types';

/* ---------- Toasts (bottom-right, never over the navbar) ---------- */

export interface Toast { id: number; kind: 'success' | 'error' | 'info'; message: string }
interface ToastCtx { toasts: Toast[]; push: (kind: Toast['kind'], message: string) => void; dismiss: (id: number) => void }
const ToastContext = createContext<ToastCtx | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((kind: Toast['kind'], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
    window.setTimeout(() => dismiss(id), 4200);
  }, [dismiss]);
  const value = useMemo(() => ({ toasts, push, dismiss }), [toasts, push, dismiss]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            <span className="toast-icon">{t.kind === 'success' ? '✓' : t.kind === 'error' ? '!' : 'i'}</span>
            <span className="toast-msg">{t.message}</span>
            <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastCtx {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

/* ---------- Cart ---------- */

interface CartCtx {
  items: CartItem[];
  count: number;
  total: number;
  add: (item: Omit<CartItem, 'qty'>, qty?: number) => void;
  remove: (bookId: number) => void;
  setQty: (bookId: number, qty: number) => void;
  clear: () => void;
}
const CartContext = createContext<CartCtx | null>(null);

function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem('smartbook_cart');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadCart);

  const persist = useCallback((next: CartItem[]) => {
    setItems(next);
    try { localStorage.setItem('smartbook_cart', JSON.stringify(next)); } catch { /* ignore */ }
  }, []);

  const add = useCallback((item: Omit<CartItem, 'qty'>, qty = 1) => {
    setItems((prev) => {
      const found = prev.find((i) => i.bookId === item.bookId);
      const next = found
        ? prev.map((i) => (i.bookId === item.bookId ? { ...i, qty: i.qty + qty } : i))
        : [...prev, { ...item, qty }];
      try { localStorage.setItem('smartbook_cart', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const remove = useCallback((bookId: number) => {
    persist(items.filter((i) => i.bookId !== bookId));
  }, [items, persist]);

  const setQty = useCallback((bookId: number, qty: number) => {
    if (qty < 1) { remove(bookId); return; }
    persist(items.map((i) => (i.bookId === bookId ? { ...i, qty } : i)));
  }, [items, persist, remove]);

  const clear = useCallback(() => persist([]), [persist]);

  const value = useMemo<CartCtx>(() => ({
    items,
    count: items.reduce((s, i) => s + i.qty, 0),
    total: items.reduce((s, i) => s + i.price * i.qty, 0),
    add, remove, setQty, clear,
  }), [items, add, remove, setQty, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartCtx {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
