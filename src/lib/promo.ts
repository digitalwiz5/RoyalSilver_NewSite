/** Seasonal promotion. The code itself lives in Shopify (discount "חנוכה 10% - HANUKAH10");
 * the site only announces it and applies it — Shopify computes the actual discount. */
export const PROMO_CODE = "HANUKAH10";
export const PROMO_ENDS_AT = Date.parse("2026-12-13T21:59:59Z");
export const PROMO_BANNER = `חנוכה: 10% הנחה על כל התכשיטים עם הקוד ${PROMO_CODE}`;
export const PROMO_CART_LABEL = "הפעלת 10% הנחה לחנוכה";

export function isPromoActive(now: number = Date.now()): boolean {
  return now <= PROMO_ENDS_AT;
}
