/** Seasonal promotion. The code itself lives in Shopify (discount "חנוכה 10% - HANUKAH10");
 * the site only announces it and applies it — Shopify computes the actual discount. */
export const PROMO_CODE = "HANUKAH10";
export const PROMO_ENDS_AT = Date.parse("2026-12-13T21:59:59Z");
/** Free home delivery from this order amount (after discounts) while the promo runs.
 * Must match the Shopify automatic discount "חנוכה - משלוח חינם מעל 250₪". */
export const FREE_SHIPPING_MIN = 250;
export const PROMO_BANNER = `חנוכה: 10% הנחה עם הקוד ${PROMO_CODE} + משלוח חינם מעל ${FREE_SHIPPING_MIN} ₪`;
export const PROMO_CART_LABEL = "הפעלת 10% הנחה לחנוכה";

export function isPromoActive(now: number = Date.now()): boolean {
  return now <= PROMO_ENDS_AT;
}

/** True when this order total (after discounts) ships free under the promo. */
export function qualifiesForFreeShipping(orderTotal: number, now: number = Date.now()): boolean {
  return isPromoActive(now) && orderTotal >= FREE_SHIPPING_MIN;
}
