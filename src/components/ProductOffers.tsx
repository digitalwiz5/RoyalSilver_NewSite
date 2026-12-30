import { useEffect, useState } from "react";
import { BadgePercent, Truck } from "lucide-react";
import { useCartStore } from "@/stores/cartStore";
import { WELCOME_CODE, freeShippingMin, isPromoActive } from "@/lib/promo";
import { formatPrice } from "@/lib/shopify";

/**
 * Benefits shown next to the product price, from the same rules the cart applies:
 * the first-order code the cart adds by itself, and how much is left to free shipping
 * once this piece joins what is already in the cart (live cart prices, before discounts).
 */
export function ProductOffers({ price, handle }: { price: number; handle: string }) {
  const items = useCartStore((s) => s.items);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const threshold = freeShippingMin();
  // The cart is only known in the browser; on the server count this piece alone.
  const inCart = mounted
    ? items.filter((i) => i.product.node.handle !== handle).reduce((sum, i) => sum + parseFloat(i.price.amount) * i.quantity, 0)
    : 0;
  const missing = Math.max(0, Math.ceil((threshold - inCart - price) * 100) / 100);
  const fmt = (n: number) => formatPrice(String(n), "ILS");

  if (!(price > 0)) return null;
  return (
    <ul className="mb-5 space-y-1.5 text-[13px]" aria-label="הטבות">
      {!isPromoActive() && (
        <li className="flex items-center gap-2">
          <BadgePercent aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.6} />
          <span><b>10% הנחה להזמנה ראשונה</b>, אוטומטית בסל ({WELCOME_CODE})</span>
        </li>
      )}
      <li className="flex items-center gap-2">
        <Truck aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.6} />
        <span aria-live="polite">
          {missing > 0
            ? <>עוד <b>{fmt(missing)}</b> למשלוח חינם (מעל {fmt(threshold)})</>
            : <>עם התכשיט הזה <b>המשלוח חינם</b></>}
        </span>
      </li>
    </ul>
  );
}
