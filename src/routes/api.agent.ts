import { createFileRoute } from "@tanstack/react-router";
import { agentConfigured, overBudget, rateLimited, runAgent } from "@/lib/agent/agent.server";
import { LIMITS, parseAgentRequest, type AgentReply } from "@/lib/agent/protocol";

/**
 * AI shopping assistant endpoint. Inactive (404) until the ANTHROPIC_API_KEY secret is set on the worker,
 * so removing that secret is an instant kill switch. Read-only: it never mutates carts, orders or Shopify.
 */
const ALLOWED_HOSTS = new Set([
  "royalsilver.net",
  "www.royalsilver.net",
  "royalsilver-staging.royalsilver-site.workers.dev",
  "localhost:8788",
  "127.0.0.1:8788",
  "localhost:5173",
]);

const json = (body: AgentReply, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const fail = (error: NonNullable<AgentReply["error"]>, text: string, status: number) =>
  json({ text, cards: [], handoff: null, error }, status);

export const Route = createFileRoute("/api/agent")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!agentConfigured()) return new Response(null, { status: 404 });
        const origin = request.headers.get("origin");
        let host = "";
        try { host = origin ? new URL(origin).host : ""; } catch { /* invalid origin */ }
        if (!ALLOWED_HOSTS.has(host)) return new Response(null, { status: 403 });
        if (Number(request.headers.get("content-length") ?? 0) > LIMITS.bodyBytes) return fail("invalid", "ההודעה ארוכה מדי.", 413);
        let raw: unknown;
        try { raw = JSON.parse(await request.text()); } catch { return fail("invalid", "משהו השתבש, נסי שוב.", 400); }
        const req = parseAgentRequest(raw);
        if (!req) return fail("invalid", "השיחה ארוכה מדי או לא תקינה. אפשר להתחיל שיחה חדשה, או לפנות לצוות בוואטסאפ.", 400);
        const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
        if (rateLimited(`ip:${ip}`) || rateLimited(`c:${req.conversationId}`, Date.now(), 12, 60_000))
          return fail("rate_limited", "רגע, קיבלתי הרבה הודעות ברצף. נסי שוב בעוד דקה, או כתבי לנו בוואטסאפ.", 429);
        if (overBudget())
          return fail("budget", "העוזרת לא זמינה כרגע. הצוות שלנו ישמח לעזור בוואטסאפ.", 503);
        try {
          const { reply, log } = await runAgent(req);
          console.log("agent", JSON.stringify({ c: req.conversationId.slice(0, 8), ...log, cards: reply.cards.length, handoff: Boolean(reply.handoff) }));
          return json(reply);
        } catch (error) {
          console.warn("agent failed", String(error).slice(0, 300));
          return fail("unavailable", "העוזרת לא זמינה כרגע. הצוות שלנו ישמח לעזור בוואטסאפ.", 502);
        }
      },
    },
  },
});
