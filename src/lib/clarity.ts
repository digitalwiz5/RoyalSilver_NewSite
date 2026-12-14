/**
 * Microsoft Clarity (session recordings and heatmaps). Loaded only after the visitor accepts cookies,
 * through the same consent point as the Meta Pixel and GA4 (meta-pixel.ts). Never loaded in dev,
 * preview or staging builds (NO_TRACKING). Text typed into inputs is masked by Clarity by default.
 * Checkout runs on Shopify's domain, so it is not recorded.
 * Set CLARITY_PROJECT_ID to the project ID from clarity.microsoft.com (Settings → Overview); empty disables it.
 */
import { NO_TRACKING } from "./safe-mode";

export const CLARITY_PROJECT_ID = "zpsm06so0g";

declare global {
  interface Window {
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

let loaded = false;

export function clarityGrant() {
  if (NO_TRACKING || !CLARITY_PROJECT_ID) return;
  if (!loaded) {
    if (document.querySelector('script[src*="clarity.ms/tag"]')) return;
    const queue: unknown[] = [];
    const stub = Object.assign((...args: unknown[]) => { queue.push(args); }, { q: queue });
    window.clarity = window.clarity || stub;
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`;
    document.head.appendChild(script);
    loaded = true;
  }
  window.clarity?.("consent");
}

export function clarityRevoke() {
  if (!loaded) return;
  window.clarity?.("consent", false);
}

/** Custom event in Clarity (filterable in Recordings → Custom events). No-op until Clarity is allowed. */
export function clarityEvent(name: string) {
  try { if (loaded) window.clarity?.("event", name); } catch { /* measurement must never break the shop */ }
}
