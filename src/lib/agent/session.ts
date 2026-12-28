/**
 * Browser-side state for the AI assistant: the conversation (sessionStorage, so it follows the shopper
 * between pages and ends with the tab), whether the panel is open, and products viewed this visit.
 */
import type { ProductCard } from "./catalog";
import type { AgentReply } from "./protocol";

/** Shown only in builds that opt in (staging: VITE_RS_AGENT=1). Live builds stay unchanged until approved. */
export const AGENT_UI: boolean = import.meta.env?.VITE_RS_AGENT === "1";

export interface StoredMessage {
  role: "user" | "assistant";
  text: string;
  cards?: ProductCard[];
  handoff?: AgentReply["handoff"];
  error?: boolean;
}

export interface Conversation {
  id: string;
  messages: StoredMessage[];
}

const KEY = "rs-agent-chat";
const OPEN_KEY = "rs-agent-open";
const VIEWED_KEY = "rs-agent-viewed";

const store = () => (typeof window === "undefined" ? null : window.sessionStorage);

export function loadConversation(): Conversation {
  try {
    const raw = store()?.getItem(KEY);
    if (raw) {
      const c = JSON.parse(raw) as Conversation;
      if (c && typeof c.id === "string" && Array.isArray(c.messages)) return c;
    }
  } catch { /* corrupt or blocked storage: start fresh */ }
  return { id: crypto.randomUUID(), messages: [] };
}

export function saveConversation(c: Conversation) {
  try { store()?.setItem(KEY, JSON.stringify({ id: c.id, messages: c.messages.slice(-40) })); } catch { /* quota */ }
}

export function newConversation(): Conversation {
  const c = { id: crypto.randomUUID(), messages: [] };
  saveConversation(c);
  return c;
}

export const isAgentOpen = () => store()?.getItem(OPEN_KEY) === "1";
export function setAgentOpen(open: boolean) {
  try { store()?.setItem(OPEN_KEY, open ? "1" : "0"); } catch { /* ignore */ }
}

export function rememberViewed(handle: string) {
  try {
    const list = recentlyViewed().filter((h) => h !== handle);
    list.unshift(handle);
    store()?.setItem(VIEWED_KEY, JSON.stringify(list.slice(0, 8)));
  } catch { /* ignore */ }
}

export function recentlyViewed(): string[] {
  try {
    const v = JSON.parse(store()?.getItem(VIEWED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
