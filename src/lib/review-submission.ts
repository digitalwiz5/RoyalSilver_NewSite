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

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Owner notification for a new review, with a link straight to the draft in Shopify admin. */
export function reviewEmail(review: ReviewSubmission, metaobjectId: string, productTitle: string) {
  const id = metaobjectId.split("/").pop() ?? "";
  const adminUrl = `https://admin.shopify.com/store/hc2k41-jj/content/metaobjects/entries/customer_review/${id}`;
  const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
  const subject = `ביקורת חדשה ממתינה לאישור: ${review.name} (${review.rating}/5)`;
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222">
<p><b>התקבלה ביקורת חדשה באתר.</b> היא שמורה בשופיפיי כטיוטה ולא מופיעה באתר עד שתאשרו אותה.</p>
<p><b>מוצר:</b> ${escapeHtml(productTitle || "לא זוהה")}<br>
<b>שם:</b> ${escapeHtml(review.name)}<br>
<b>דירוג:</b> <span style="color:#b8860b">${stars}</span></p>
<blockquote style="margin:0;padding:8px 12px;border-right:3px solid #ccc;background:#f7f7f7;white-space:pre-line">${escapeHtml(review.text)}</blockquote>
<p><a href="${adminUrl}">לפתיחת הביקורת בשופיפיי</a> · כדי לפרסם: לשנות סטטוס ל"פעיל" ולשמור.</p>
</div>`;
  return { subject, html };
}
