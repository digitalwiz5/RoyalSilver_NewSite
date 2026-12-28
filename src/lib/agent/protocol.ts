/** Wire format between the chat widget and /api/agent, with strict validation of what the browser sends. */
import type { ProductCard } from "./catalog";

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface CartSummary {
  subtotal: number | null;
  total: number | null;
  items: string[];
}

export interface AgentRequest {
  conversationId: string;
  messages: ChatTurn[];
  page?: string;
  viewed?: string[];
  cart?: CartSummary;
}

export interface AgentReply {
  text: string;
  cards: ProductCard[];
  handoff: { summary: string; whatsapp: string } | null;
  error?: "disabled" | "rate_limited" | "budget" | "unavailable" | "invalid";
}

export const LIMITS = {
  userChars: 600,
  assistantChars: 1500,
  turns: 16,
  userTurnsPerConversation: 20,
  bodyBytes: 32_000,
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Returns a clean request, or null when the body is malformed. Unknown fields are dropped. */
export function parseAgentRequest(raw: unknown): AgentRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const conversationId = str(r.conversationId, 64);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(conversationId)) return null;
  if (!Array.isArray(r.messages) || r.messages.length === 0) return null;
  const messages: ChatTurn[] = [];
  for (const m of r.messages.slice(-LIMITS.turns)) {
    if (!m || typeof m !== "object") return null;
    const role = (m as ChatTurn).role;
    if (role !== "user" && role !== "assistant") return null;
    const text = str((m as ChatTurn).text, role === "user" ? LIMITS.userChars : LIMITS.assistantChars).trim();
    if (!text) continue;
    messages.push({ role, text });
  }
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return null;
  const userTurns = (r.messages as ChatTurn[]).filter((m) => m?.role === "user").length;
  if (userTurns > LIMITS.userTurnsPerConversation) return null;
  const viewed = Array.isArray(r.viewed) ? r.viewed.map((v) => str(v, 120)).filter(Boolean).slice(0, 8) : [];
  let cart: CartSummary | undefined;
  if (r.cart && typeof r.cart === "object") {
    const c = r.cart as Record<string, unknown>;
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 100_000 ? v : null);
    cart = {
      subtotal: n(c.subtotal),
      total: n(c.total),
      items: Array.isArray(c.items) ? c.items.map((i) => str(i, 120)).filter(Boolean).slice(0, 20) : [],
    };
  }
  return { conversationId, messages, page: str(r.page, 200) || undefined, viewed, cart };
}
