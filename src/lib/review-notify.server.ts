/**
 * Emails the owner when a customer sends a review (server-only).
 * Uses Resend (RESEND_API_KEY) and sends to REVIEW_NOTIFY_EMAIL; both are Cloudflare secrets.
 * Without a verified domain Resend only delivers to the Resend account's own address, which is the owner.
 * A failed email never fails the review: the review is already saved as a draft in Shopify.
 */
import { reviewEmail } from "@/lib/review-submission";
import type { ReviewSubmission } from "@/lib/review-submission";
import { storefrontApiRequest } from "@/lib/shopify";

const env = (key: string) => (process.env[key] ?? "").trim();

async function productTitle(productId: string): Promise<string> {
  try {
    const data = await storefrontApiRequest(`query T($id: ID!) { product(id: $id) { title } }`, { id: productId });
    return data?.data?.product?.title ?? "";
  } catch {
    return "";
  }
}

export async function notifyNewReview(review: ReviewSubmission, metaobjectId: string): Promise<void> {
  const apiKey = env("RESEND_API_KEY");
  const to = env("REVIEW_NOTIFY_EMAIL");
  if (!apiKey || !to) return;
  try {
    const { subject, html } = reviewEmail(review, metaobjectId, await productTitle(review.productId));
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env("REVIEW_NOTIFY_FROM") || "Royal Silver <onboarding@resend.dev>",
        to: to.split(",").map((s) => s.trim()).filter(Boolean),
        subject,
        html,
      }),
    });
    if (!res.ok) console.error("review email failed", res.status, (await res.text().catch(() => "")).slice(0, 300));
  } catch (error) {
    console.error("review email error", error);
  }
}
