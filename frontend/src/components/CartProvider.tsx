"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { loadCatalog } from "@/lib/catalog";
import { product } from "@/lib/content";
import { trackCart, type CartEventLine } from "@/lib/cart-tracking";
import { trackAddToCart } from "@/lib/tracking";

export type CartItem = {
  id: string;
  title: string;
  price: number;
  quantity: number;
  image: string;
};

const STORAGE_KEY = "rosi-cart-v1";

type CartContextValue = {
  items: CartItem[];
  count: number;
  total: number;
  isOpen: boolean;
  ready: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (quantity?: number) => void;
  setQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  restore: (lines: { productId: number; quantity: number }[]) => void;
  clear: () => void;
};

export function cartLines(items: CartItem[]): CartEventLine[] {
  return items.map((item) => ({
    productId: item.id === product.id ? 1 : 0,
    title: item.title,
    price: item.price,
    quantity: item.quantity,
  }));
}

function cartKey(items: CartItem[]) {
  return items.map((item) => `${item.id}:${item.quantity}`).join(",");
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const livePrice = useRef(product.price);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) {
          setItems(
            parsed.map((item) => ({
              ...item,
              image: product.imagePackage,
              price: item.id === product.id ? livePrice.current : item.price,
            })),
          );
        }
      }
    } catch {
      /* ignore a broken cart */
    }
    setReady(true);
    let live = true;
    loadCatalog().then((catalog) => {
      if (!live || !catalog) return;
      livePrice.current = catalog.price;
      setItems((prev) =>
        prev.map((item) => (item.id === product.id ? { ...item, price: catalog.price } : item)),
      );
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);

  const trackedKey = useRef<string | null>(null);
  const trackedCount = useRef(0);
  useEffect(() => {
    if (!ready) return;
    const key = cartKey(items);
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const previous = trackedKey.current;
    const previousCount = trackedCount.current;
    trackedKey.current = key;
    trackedCount.current = count;
    if (previous === null || previous === key) return;
    trackCart(count > previousCount ? "add" : "update", { items: cartLines(items) });
  }, [items, ready]);

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => {
    if (!isOpen) return;
    trackCart("open", { items: cartLines(itemsRef.current) });
  }, [isOpen]);

  const addItem = useCallback((quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + quantity, image: product.imagePackage, price: livePrice.current }
            : item,
        );
      }
      return [
        {
          id: product.id,
          title: product.title,
          price: livePrice.current,
          quantity,
          image: product.imagePackage,
        },
      ];
    });
    setIsOpen(true);
    trackAddToCart({
      id: product.id,
      name: product.title,
      price: livePrice.current,
      quantity,
    });
  }, []);

  const setQuantity = useCallback((id: string, quantity: number) => {
    setItems((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, quantity } : item))
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const restore = useCallback((lines: { productId: number; quantity: number }[]) => {
    const quantity = lines.reduce((sum, line) => sum + Math.max(0, line.quantity), 0);
    if (quantity <= 0) return;
    setItems([
      {
        id: product.id,
        title: product.title,
        price: livePrice.current,
        quantity: Math.min(quantity, 99),
        image: product.imagePackage,
      },
    ]);
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const total = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    return {
      items,
      count,
      total,
      isOpen,
      ready,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem,
      setQuantity,
      removeItem,
      restore,
      clear,
    };
  }, [items, isOpen, ready, addItem, setQuantity, removeItem, restore, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
