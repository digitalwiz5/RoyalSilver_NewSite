/**
 * Server-only access to the Shopify Admin API for the review form.
 * Uses a Dev Dashboard app with the client credentials grant: the worker exchanges
 * SHOPIFY_ADMIN_CLIENT_ID / SHOPIFY_ADMIN_CLIENT_SECRET (Cloudflare secrets) for a 24-hour token.
 * Never import this from browser code.
 */
import { SHOPIFY_STORE_PERMANENT_DOMAIN } from "@/lib/shopify";

const ADMIN_API_VERSION = "2025-07";
let cached: { token: string; expiresAt: number } | undefined;

// Pasted secrets can carry stray spaces or line breaks.
const clientId = () => (process.env.SHOPIFY_ADMIN_CLIENT_ID ?? "").trim();
const clientSecret = () => (process.env.SHOPIFY_ADMIN_CLIENT_SECRET ?? "").trim();

export function adminConfigured(): boolean {
  return Boolean(clientId() && clientSecret());
}

async function adminToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const res = await fetch(`https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId(),
      client_secret: clientSecret(),
    }),
  });
  if (!res.ok) {
    // Shopify's reason (e.g. shop_not_permitted, invalid_client); it never contains the secret.
    const reason = (await res.text().catch(() => "")).slice(0, 300);
    throw new Error(`Admin token request failed: ${res.status} ${reason} (client id ${clientId().slice(0, 6)}…, length ${clientId().length}/${clientSecret().length})`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

export async function adminGraphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/admin/api/${ADMIN_API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": await adminToken() },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Admin API failed: ${res.status}`);
  return (await res.json()) as T;
}
