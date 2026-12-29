import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Saved items live only in this browser. Prices are a snapshot for display; product pages always show live Shopify data. */
export type WishItem = { handle: string; title: string; image?: string; price: string; currency: string };

type WishlistState = {
  items: WishItem[];
  has: (handle: string) => boolean;
  toggle: (item: WishItem) => void;
  remove: (handle: string) => void;
};

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],
      has: (handle) => get().items.some((i) => i.handle === handle),
      toggle: (item) =>
        set((s) => ({
          items: s.items.some((i) => i.handle === item.handle)
            ? s.items.filter((i) => i.handle !== item.handle)
            : [item, ...s.items].slice(0, 60),
        })),
      remove: (handle) => set((s) => ({ items: s.items.filter((i) => i.handle !== handle) })),
    }),
    { name: "rs-favorites", version: 1 },
  ),
);
