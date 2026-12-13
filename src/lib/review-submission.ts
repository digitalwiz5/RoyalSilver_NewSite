/**
 * Validation for reviews that customers send from the product page.
 * Browser-safe and pure, so the form and the server route apply the same rules.
 * A sent review is saved in Shopify as a draft and appears on the site only after the owner sets it to Active.
 */
export const REVIEW_LIMITS = { nameMin: 2, nameMax: 40, textMin: 10, textMax: 1000 } as const;

export interface ReviewSubmission {
  name: string;
  text: string;
  rating: number;
  productId: string;
}

export type ReviewValidation = { ok: true; value: ReviewSubmission } | { ok: false; error: string };

const PRODUCT_GID = /^gid:\/\/shopify\/Product\/\d+$/;

/** Collapses whitespace and strips control characters and angle brackets. */
function clean(value: unknown, multiline: boolean): string {
  if (typeof value !== "string") return "";
  let s = value.replace(/[<>]/g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  s = multiline ? s.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n") : s.replace(/\s+/g, " ");
  return s.trim();
}

export function validateReview(input: Record<string, unknown>): ReviewValidation {
  // Honeypot: a hidden field people never fill in.
  if (typeof input.website === "string" && input.website.trim()) return { ok: false, error: "spam" };
  const name = clean(input.name, false);
  const text = clean(input.text, true);
  const rating = Number(input.rating);
  const productId = typeof input.productId === "string" ? input.productId.trim() : "";
  const { nameMin, nameMax, textMin, textMax } = REVIEW_LIMITS;
  if (name.length < nameMin || name.length > nameMax) return { ok: false, error: `נא לכתוב שם (${nameMin}–${nameMax} תווים).` };
  if (text.length < textMin || text.length > textMax) return { ok: false, error: `נא לכתוב ביקורת של ${textMin}–${textMax} תווים.` };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: "נא לבחור דירוג מ־1 עד 5 כוכבים." };
  if (!PRODUCT_GID.test(productId)) return { ok: false, error: "המוצר לא זוהה. נסו לרענן את הדף." };
  return { ok: true, value: { name, text, rating, productId } };
}

/** Today's date in Israel as YYYY-MM-DD, for the review_date field. */
export function israelDate(now: number = Date.now()): string {
  return new Date(now).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
}

/** Metaobject fields for a customer-sent review. verified_purchase stays false until the owner checks it. */
export function reviewFields(review: ReviewSubmission, now: number = Date.now()) {
  return [
    { key: "customer_name", value: review.name },
    { key: "text", value: review.text },
    { key: "rating", value: String(review.rating) },
    { key: "product", value: review.productId },
    { key: "review_date", value: israelDate(now) },
    { key: "verified_purchase", value: "false" },
  ];
}
