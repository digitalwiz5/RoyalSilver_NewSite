import { createFileRoute } from "@tanstack/react-router";
import { reviewFields, validateReview } from "@/lib/review-submission";
import { adminConfigured, adminGraphql } from "@/lib/shopify-admin.server";
import { notifyNewReview } from "@/lib/review-notify.server";

const CREATE_REVIEW = `
  mutation CreateReview($metaobject: MetaobjectCreateInput!) {
    metaobjectCreate(metaobject: $metaobject) { metaobject { id } userErrors { field message code } }
  }
`;

const ALLOWED_HOSTS = new Set(["royalsilver.net", "www.royalsilver.net", "new.royalsilver.net", "127.0.0.1:8787", "localhost:8787"]);

// Light per-isolate throttle; the owner approves every review anyway.
const recent = new Map<string, number[]>();
function throttled(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > 5;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export const Route = createFileRoute("/api/reviews")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (!origin || !ALLOWED_HOSTS.has(new URL(origin).host)) return json({ ok: false, error: "forbidden" }, 403);
        if (throttled(request.headers.get("cf-connecting-ip") ?? "unknown")) {
          return json({ ok: false, error: "שלחת כמה ביקורות ברצף. נסי שוב מאוחר יותר." }, 429);
        }
        let body: Record<string, unknown>;
        try {
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return json({ ok: false, error: "בקשה לא תקינה." }, 400);
        }
        const result = validateReview(body);
        if (!result.ok) {
          // Pretend success to bots so they don't retry.
          return result.error === "spam" ? json({ ok: true }) : json({ ok: false, error: result.error }, 400);
        }
        if (!adminConfigured()) return json({ ok: false, error: "אי אפשר לשלוח ביקורת כרגע." }, 503);
        try {
          const data = await adminGraphql<{
            data?: { metaobjectCreate?: { metaobject?: { id: string } | null; userErrors: { message: string }[] } };
          }>(CREATE_REVIEW, {
            metaobject: {
              type: "customer_review",
              fields: reviewFields(result.value),
              capabilities: { publishable: { status: "DRAFT" } },
            },
          });
          const payload = data.data?.metaobjectCreate;
          if (!payload?.metaobject) {
            console.error("review create failed", JSON.stringify(payload?.userErrors ?? data));
            return json({ ok: false, error: "לא הצלחנו לשמור את הביקורת. נסי שוב." }, 502);
          }
          await notifyNewReview(result.value, payload.metaobject.id);
          return json({ ok: true });
        } catch (error) {
          console.error("review create error", error);
          return json({ ok: false, error: "לא הצלחנו לשמור את הביקורת. נסי שוב." }, 502);
        }
      },
    },
  },
});
