/** Seasonal promotion. The code itself lives in Shopify (discount "סייל סוף שנה 10% - YEAREND10",
 * 24.12.2026 00:00 – 31.12.2026 23:59 Israel time, does not combine with WELCOME10);
 * the site only announces it, counts down to its real end and applies it — Shopify computes the discount.
 * The countdown must always point at the real Shopify end date: never reset it per visitor or extend it silently. */
export const PROMO_CODE = "YEAREND10";
export const PROMO_STARTS_AT = Date.parse("2026-12-23T22:00:00Z");
export const PROMO_ENDS_AT = Date.parse("2026-12-31T21:59:59Z");
/** No free shipping in this promo (shipping stays 29.90 ₪). 0 disables every free-shipping message. */
export const FREE_SHIPPING_MIN = 0;
export const PROMO_LABEL = "סייל סוף שנה: 10% הנחה על כל האתר";

/** Static banner text (used where the live countdown can't run, e.g. server render). */
export function promoBannerText(): string {
  return PROMO_LABEL;
}

/** Time left until the promo ends, as "3 ימים 14:22:05" (days only when there is at least one). */
export function promoCountdownText(now: number = Date.now()): string {
  const total = Math.max(0, Math.floor((PROMO_ENDS_AT - now) / 1000));
  const days = Math.floor(total / 86_400);
  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(Math.floor((total % 86_400) / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  if (days === 0) return clock;
  return `${days === 1 ? "יום" : `${days} ימים`} ${clock}`;
}

/** Shipping line for a product page. */
export function productShippingText(_price: number, homeOnly: boolean): string {
  return homeOnly ? "משלוח עד הבית ב־29.90 ₪ • 2–5 ימי עסקים" : "משלוח עד הבית ב־29.90 ₪";
}

/** Event the cart drawer listens to, so adding a product opens the cart. */
export const OPEN_CART_EVENT = "rs:open-cart";
export const PROMO_CART_LABEL = "הפעלת 10% הנחה - סייל סוף שנה";

export function isPromoActive(now: number = Date.now()): boolean {
  return now >= PROMO_STARTS_AT && now <= PROMO_ENDS_AT;
}

/** True when this order total (after discounts) ships free under the promo. */
export function qualifiesForFreeShipping(orderTotal: number, now: number = Date.now()): boolean {
  return FREE_SHIPPING_MIN > 0 && isPromoActive(now) && orderTotal >= FREE_SHIPPING_MIN;
}
