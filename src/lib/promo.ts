/** Seasonal promotion. The code itself lives in Shopify (discount "חנוכה 10% - HANUKAH10");
 * the site only announces it and applies it — Shopify computes the actual discount. */
export const PROMO_CODE = "HANUKAH10";
export const PROMO_ENDS_AT = Date.parse("2026-12-13T21:59:59Z");
/** Free home delivery from this order amount (after discounts) while the promo runs.
 * Must match the Shopify automatic discount "חנוכה - משלוח חינם מעל 199₪". */
export const FREE_SHIPPING_MIN = 199;
export const PROMO_BANNER = `חנוכה: 10% הנחה עם הקוד ${PROMO_CODE} + משלוח חינם מעל ${FREE_SHIPPING_MIN} ₪`;

/** Banner text with urgency in the last two days of the promo. */
export function promoBannerText(now: number = Date.now()): string {
  const day = (t: number) =>
    Math.floor(Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" })) / 86_400_000);
  const daysLeft = day(PROMO_ENDS_AT) - day(now);
  if (daysLeft <= 0) return `יום אחרון! 10% הנחה עם הקוד ${PROMO_CODE} + משלוח חינם מעל ${FREE_SHIPPING_MIN} ₪ — עד הלילה`;
  if (daysLeft === 1) return `נשארו יומיים: 10% הנחה עם הקוד ${PROMO_CODE} + משלוח חינם מעל ${FREE_SHIPPING_MIN} ₪`;
  return PROMO_BANNER;
}

/** Shipping line for a product page, by the product's price. */
export function productShippingText(price: number, homeOnly: boolean, now: number = Date.now()): string {
  // The free-shipping threshold counts after discounts, so promise it outright only
  // when the item still qualifies with the 10% code applied.
  if (qualifiesForFreeShipping(price * 0.9, now)) {
    return homeOnly ? "משלוח חינם עד הבית בחנוכה • 2–5 ימי עסקים" : "משלוח חינם עד הבית בחנוכה";
  }
  const base = homeOnly ? "משלוח עד הבית ב־29.90 ₪ • 2–5 ימי עסקים" : "משלוח עד הבית ב־29.90 ₪";
  return isPromoActive(now) ? `${base} • חינם מעל ${FREE_SHIPPING_MIN} ₪` : base;
}

/** Event the cart drawer listens to, so adding a product opens the cart. */
export const OPEN_CART_EVENT = "rs:open-cart";
export const PROMO_CART_LABEL = "הפעלת 10% הנחה לחנוכה";

export function isPromoActive(now: number = Date.now()): boolean {
  return now <= PROMO_ENDS_AT;
}

/** True when this order total (after discounts) ships free under the promo. */
export function qualifiesForFreeShipping(orderTotal: number, now: number = Date.now()): boolean {
  return isPromoActive(now) && orderTotal >= FREE_SHIPPING_MIN;
}
