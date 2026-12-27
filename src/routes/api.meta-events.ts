import { createFileRoute } from "@tanstack/react-router";
import { buildConversionEvent } from "@/lib/meta-capi";
import { META_PIXEL_ID } from "@/lib/meta-pixel";

/**
 * Receives the browser's ViewContent / AddToCart (already consent-checked, see meta-capi.ts) and
 * forwards it to the Meta Conversions API with the Pixel's eventID for deduplication.
 * Inactive until the Cloudflare secret META_CAPI_TOKEN is set on the live worker.
 * Optional META_TEST_EVENT_CODE routes events to Events Manager → Test events.
 */
const GRAPH_VERSION = "v21.0";
const ALLOWED_HOSTS = new Set(["royalsilver.net", "www.royalsilver.net"]);
const env = (key: string) => (process.env[key] ?? "").trim();
const done = (status = 204) => new Response(null, { status, headers: { "cache-control": "no-store" } });

export const Route = createFileRoute("/api/meta-events")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = env("META_CAPI_TOKEN");
        if (!token) return done();
        const origin = request.headers.get("origin");
        if (origin && !ALLOWED_HOSTS.has(new URL(origin).host)) return done(403);
        const length = Number(request.headers.get("content-length") ?? 0);
        if (length > 8_000) return done(413);
        let raw: unknown;
        try { raw = JSON.parse(await request.text()); } catch { return done(400); }
        const event = buildConversionEvent(
          raw,
          { ip: request.headers.get("cf-connecting-ip"), userAgent: request.headers.get("user-agent"), now: Date.now() },
          ALLOWED_HOSTS,
        );
        if (!event) return done(400);
        const testCode = env("META_TEST_EVENT_CODE");
        // Test mode only: answer with Meta's verdict so the rollout can be verified from a browser.
        // Never includes the token; the event goes to Events Manager → Test events, not to live counts.
        const verdict = (body: Record<string, unknown>) =>
          new Response(JSON.stringify({ test: true, event: event.event_name, event_id: event.event_id, ...body }), {
            status: 200,
            headers: { "content-type": "application/json", "cache-control": "no-store" },
          });
        try {
          const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ data: [event], ...(testCode ? { test_event_code: testCode } : {}) }),
          });
          const text = (await res.text()).slice(0, 500);
          if (!res.ok) console.warn("meta-capi", res.status, text.slice(0, 300));
          if (testCode) {
            let parsed: { events_received?: number; fbtrace_id?: string; error?: { message?: string; code?: number } } = {};
            try { parsed = JSON.parse(text); } catch { /* keep empty */ }
            return verdict({ status: res.status, events_received: parsed.events_received ?? 0, error: parsed.error ? `${parsed.error.code ?? ""} ${parsed.error.message ?? ""}`.trim() : null });
          }
        } catch (error) {
          console.warn("meta-capi failed", String(error).slice(0, 200));
          if (testCode) return verdict({ status: 0, events_received: 0, error: "network" });
        }
        return done();
      },
    },
  },
});
