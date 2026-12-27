/**
 * Server copy of the storefront's Meta commerce events (Conversions API), browser side.
 *
 * Only ViewContent and AddToCart, and only after the Pixel itself was allowed to fire them
 * (same consent check, called from trackCommerce). Each server event carries the Pixel event's
 * own eventID, so Meta deduplicates the pair instead of counting it twice.
 * InitiateCheckout and Purchase are never sent from this site: Shopify reports them.
 */
export const SERVER_EVENTS = ["ViewContent", "AddToCart"] as const;
export type ServerEvent = (typeof SERVER_EVENTS)[number];

export interface ServerEventBody {
  event: ServerEvent;
  eventId: string;
  url: string;
  fbp: string | null;
  fbc: string | null;
  custom: {
    content_type: "product";
    content_ids: string[];
    contents: Array<{ id: string; quantity: number; item_price: number }>;
    num_items: number;
    value: number;
    currency: string;
  };
}

function cookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/** Fire-and-forget: never delays the shopper and never throws. */
export function sendServerEvent(event: ServerEvent, eventId: string, custom: ServerEventBody["custom"]) {
  try {
    const body: ServerEventBody = {
      event,
      eventId,
      url: window.location.href.split("#")[0],
      fbp: cookie("_fbp"),
      fbc: cookie("_fbc"),
      custom,
    };
    const json = JSON.stringify(body);
    if (navigator.sendBeacon?.(`/api/meta-events`, new Blob([json], { type: "application/json" }))) return;
    void fetch("/api/meta-events", { method: "POST", body: json, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  } catch { /* measurement must never break the shop */ }
}

const ID = /^[A-Za-z0-9-]{8,64}$/;

/** Validates a body from the browser and builds the Conversions API event. Returns null if anything is off. */
export function buildConversionEvent(
  raw: unknown,
  request: { ip: string | null; userAgent: string | null; now: number },
  allowedHosts: Set<string>,
) {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Partial<ServerEventBody>;
  if (!SERVER_EVENTS.includes(b.event as ServerEvent)) return null;
  if (typeof b.eventId !== "string" || !ID.test(b.eventId)) return null;
  let url: URL;
  try { url = new URL(String(b.url)); } catch { return null; }
  if (!allowedHosts.has(url.host)) return null;
  const c = b.custom;
  if (!c || !Array.isArray(c.contents) || c.contents.length === 0 || c.contents.length > 20) return null;
  const contents = c.contents
    .map((item) => ({ id: String(item?.id ?? "").slice(0, 64), quantity: Math.max(1, Math.min(99, Math.floor(Number(item?.quantity) || 1))), item_price: Number(item?.item_price) }))
    .filter((item) => /^\d+$/.test(item.id) && Number.isFinite(item.item_price) && item.item_price >= 0);
  if (contents.length !== c.contents.length) return null;
  const value = contents.reduce((sum, item) => sum + item.item_price * item.quantity, 0);
  const currency = typeof c.currency === "string" && /^[A-Z]{3}$/.test(c.currency) ? c.currency : "ILS";
  const userData: Record<string, string> = {};
  if (request.ip) userData.client_ip_address = request.ip;
  if (request.userAgent) userData.client_user_agent = request.userAgent.slice(0, 512);
  if (typeof b.fbp === "string" && /^fb\.\d\.\d+\.\d+$/.test(b.fbp)) userData.fbp = b.fbp;
  if (typeof b.fbc === "string" && /^fb\.\d\.\d+\..{1,500}$/.test(b.fbc)) userData.fbc = b.fbc;
  if (!userData.client_ip_address || !userData.client_user_agent) return null; // Meta needs both for website events
  return {
    event_name: b.event as ServerEvent,
    event_time: Math.floor(request.now / 1000),
    event_id: b.eventId,
    action_source: "website" as const,
    event_source_url: `${url.origin}${url.pathname}`,
    user_data: userData,
    custom_data: {
      content_type: "product" as const,
      content_ids: contents.map((item) => item.id),
      contents,
      num_items: contents.reduce((sum, item) => sum + item.quantity, 0),
      value: Math.round(value * 100) / 100,
      currency,
    },
  };
}
