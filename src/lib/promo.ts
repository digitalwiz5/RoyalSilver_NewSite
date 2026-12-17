/** Seasonal promotion. The code itself lives in Shopify (discount "חנוכה 10% - HANUKAH10");
 * the site only announces it and applies it — Shopify computes the actual discount. */
export const PROMO_CODE = "HANUKAH10";
export const PROMO_ENDS_AT = Date.parse("2026-12-13T21:59:59Z");
/** Hanukkah free-shipping threshold (ended with the promo). */
const PROMO_FREE_SHIPPING_MIN = 199;
/** Advertised standing free-delivery threshold, before the first-order discount. */
export const FREE_SHIPPING_MIN = 249;
/** The threshold actually checked, after discounts: 249 minus WELCOME10's 10% is 224.10.
 * Without this gap a 249 order cost more with the code (254) than without it (249).
 * Must match the minimum of the Shopify automatic discount "משלוח חינם מעל 249₪". */
export const FREE_SHIPPING_NET_MIN = 224;
/** Shopify discount "הרשמה לניוזלטר - 10% להזמנה ראשונה": 10% off, once per customer.
 * The cart applies it automatically; Shopify enforces "first order only" at checkout. */
export const WELCOME_CODE = "WELCOME10";
export const STANDING_BANNER = `משלוח חינם מעל ${FREE_SHIPPING_MIN} ₪ • 10% הנחה על ההזמנה הראשונה`;

export function freeShippingMin(now: number = Date.now()): number {
  return isPromoActive(now) ? PROMO_FREE_SHIPPING_MIN : FREE_SHIPPING_MIN;
}

/** Threshold to compare with an order total after discounts. */
export function freeShippingNetMin(now: number = Date.now()): number {
  return isPromoActive(now) ? PROMO_FREE_SHIPPING_MIN : FREE_SHIPPING_NET_MIN;
}
export const PROMO_BANNER = `חנוכה: 10% הנחה עם הקוד ${PROMO_CODE} + משלוח חינם מעל ${PROMO_FREE_SHIPPING_MIN} ₪`;

/** Banner text with urgency in the last two days of the promo. */
export function promoBannerText(now: number = Date.now()): string {
  const day = (t: number) =>
    Math.floor(Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" })) / 86_400_000);
  const daysLeft = day(PROMO_ENDS_AT) - day(now);
  if (daysLeft <= 0) return `יום אחרון! 10% הנחה עם הקוד ${PROMO_CODE} + משלוח חינם מעל ${PROMO_FREE_SHIPPING_MIN} ₪ — עד הלילה`;
  if (daysLeft === 1) return `נשארו יומיים: 10% הנחה עם הקוד ${PROMO_CODE} + משלוח חינם מעל ${PROMO_FREE_SHIPPING_MIN} ₪`;
  return PROMO_BANNER;
}

/** Shipping line for a product page, by the product's price. */
export function productShippingText(price: number, homeOnly: boolean, now: number = Date.now()): string {
  // The free-shipping threshold counts after discounts, so promise it outright only
  // when the item still qualifies with the 10% first-order code applied.
  const days = homeOnly ? " • 2–5 ימי עסקים" : "";
  if (qualifiesForFreeShipping(price * 0.9, now)) {
    return `${isPromoActive(now) ? "משלוח חינם עד הבית בחנוכה" : "משלוח חינם עד הבית"}${days}`;
  }
  return `משלוח עד הבית ב־29.90 ₪ • חינם מעל ${freeShippingMin(now)} ₪${days}`;
}

/** Event the cart drawer listens to, so adding a product opens the cart. */
export const OPEN_CART_EVENT = "rs:open-cart";
export const PROMO_CART_LABEL = "הפעלת 10% הנחה לחנוכה";

export function isPromoActive(now: number = Date.now()): boolean {
  return now <= PROMO_ENDS_AT;
}

/** True when this order total (after discounts) ships free. */
export function qualifiesForFreeShipping(orderTotal: number, now: number = Date.now()): boolean {
  return orderTotal >= freeShippingNetMin(now);
}
