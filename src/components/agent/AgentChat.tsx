import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useCartStore } from "@/stores/cartStore";
import { clarityEvent } from "@/lib/clarity";
import type { ProductCard } from "@/lib/agent/catalog";
import type { AgentReply } from "@/lib/agent/protocol";
import {
  loadConversation,
  newConversation,
  recentlyViewed,
  saveConversation,
  type Conversation,
  type StoredMessage,
} from "@/lib/agent/session";
import type { ShopifyProduct } from "@/lib/shopify";

const QUICK = ["מתנה לאישה", "טבעת עדינה עד 350 ₪", "צמיד לגבר בסגנון אלגנטי", "משלוחים והחזרות"];
const WHATSAPP = "https://wa.me/972502426661";
const shekel = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)} ₪`;
const sized = (url: string, w: number) => (url.includes("cdn.shopify.com") ? `${url}${url.includes("?") ? "&" : "?"}width=${w}` : url);

export default function AgentChat({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [conv, setConv] = useState<Conversation>(() => loadConversation());
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => saveConversation(conv), [conv]);
  useEffect(() => {
    if (!open) return;
    clarityEvent("agent_open");
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 150);
    // Escape closes only the top layer: if the cart drawer (or another dialog) is open over the chat, leave the chat open.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const others = [...document.querySelectorAll('[role="dialog"]')].filter((d) => !d.hasAttribute("data-rs-agent"));
      if (others.length) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [conv.messages.length, busy]);

  async function send(text: string) {
    const clean = text.trim().slice(0, 600);
    if (!clean || busy) return;
    const messages: StoredMessage[] = [...conv.messages, { role: "user", text: clean }];
    setConv({ ...conv, messages });
    setInput("");
    setBusy(true);
    clarityEvent("agent_message");
    const cart = useCartStore.getState();
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          conversationId: conv.id,
          // Cards are summarised as text so the model remembers what it showed.
          messages: messages
            .filter((m) => !m.error)
            .map((m) => ({
              role: m.role,
              text: m.cards?.length ? `${m.text}\n[הוצגו: ${m.cards.map((c) => `${c.title} (${c.handle})`).join("; ")}]` : m.text,
            })),
          page: window.location.pathname,
          viewed: recentlyViewed(),
          cart: {
            subtotal: cart.merchandiseSubtotal,
            total: cart.merchandiseTotal,
            items: cart.items.map((i) => `${i.product.node.title}${i.variantTitle && i.variantTitle !== "Default Title" ? ` (${i.variantTitle})` : ""} ×${i.quantity}`),
          },
        }),
      });
      const reply = (await res.json().catch(() => null)) as AgentReply | null;
      const msg: StoredMessage = reply
        ? { role: "assistant", text: reply.text, cards: reply.cards, handoff: reply.handoff, error: Boolean(reply.error) }
        : { role: "assistant", text: "העוזרת לא זמינה כרגע. הצוות שלנו ישמח לעזור בוואטסאפ.", error: true };
      if (reply?.handoff) clarityEvent("agent_handoff");
      if (reply?.cards?.length) clarityEvent("agent_recommendation");
      setConv((c) => ({ ...c, messages: [...c.messages, msg] }));
    } catch {
      setConv((c) => ({ ...c, messages: [...c.messages, { role: "assistant", text: "אין חיבור כרגע. נסי שוב בעוד רגע, או כתבי לנו בוואטסאפ.", error: true }] }));
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  const empty = conv.messages.length === 0;

  return (
    <section
      role="dialog"
      data-rs-agent=""
      aria-label="העוזרת של Royal Silver"
      dir="rtl"
      className="fixed inset-x-0 bottom-0 z-[55] flex h-[85dvh] flex-col overflow-hidden rounded-t-2xl border border-[#e3dbcf] bg-[#fbf8f3] text-[#2b2622] shadow-[0_-10px_40px_-12px_rgba(60,45,30,0.35)] animate-in slide-in-from-bottom-4 fade-in duration-300 md:inset-x-auto md:bottom-4 md:right-4 md:h-[min(620px,82vh)] md:w-[390px] md:rounded-2xl"
    >
      <header className="flex items-center gap-3 border-b border-[#e8e0d4] bg-gradient-to-l from-[#f3efe8] to-[#fbf8f3] px-4 py-3">
        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ece8e1] via-[#c9c3ba] to-[#f6f3ee] ring-1 ring-[#b8afa3]">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="#5b5147" strokeWidth="1.4"><path d="M6 3h12l3 5-9 13L3 8l3-5Z" /><path d="M3 8h18M9 3l3 18M15 3l-3 18" strokeOpacity=".55" /></svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-lg italic leading-tight">העוזרת של Royal Silver</p>
          <p className="text-[11px] text-[#7a6f63]">עוזרת AI · ממליצה מתוך הקטלוג החי</p>
        </div>
        {!empty && (
          <button type="button" onClick={() => setConv(newConversation())} className="rounded-full px-2.5 py-1 text-xs text-[#7a6f63] hover:bg-[#efe9e0]" aria-label="התחלת שיחה חדשה">
            שיחה חדשה
          </button>
        )}
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-[#5b5147] hover:bg-[#efe9e0]" aria-label="סגירת העוזרת">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {empty && (
          <div className="space-y-3">
            <Bubble role="assistant">
              היי, אני העוזרת הדיגיטלית של Royal Silver ✨ אשמח לעזור למצוא תכשיט — לך או למתנה — ולענות על שאלות על משלוחים, מידות והחזרות.
            </Bubble>
            <div className="flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button key={q} type="button" onClick={() => send(q)} className="rounded-full border border-[#d9cfc0] bg-white/70 px-3 py-1.5 text-xs text-[#4a4038] transition hover:border-[#b89b72] hover:bg-white">
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {conv.messages.map((m, i) => (
          <div key={i} className="space-y-2">
            <Bubble role={m.role}>{m.text}</Bubble>
            {m.cards && m.cards.length > 0 && (
              <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
                {m.cards.map((c) => <Card key={c.handle} card={c} />)}
              </div>
            )}
            {m.handoff && (
              <a href={m.handoff.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => clarityEvent("agent_handoff_click")} className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1ebe5d]">
                שליחת הסיכום לצוות בוואטסאפ
              </a>
            )}
            {m.error && !m.handoff && (
              <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-[#7a6f63] underline underline-offset-2">לשיחה עם הצוות בוואטסאפ</a>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex gap-1 px-2 py-2" aria-label="העוזרת כותבת">
            {[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#b8afa3]" style={{ animationDelay: `${d * 150}ms` }} />)}
          </div>
        )}
      </div>

      <form
        className="border-t border-[#e8e0d4] bg-white/60 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            rows={1}
            maxLength={600}
            placeholder="מה מחפשים היום?"
            aria-label="הודעה לעוזרת"
            className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-[#ddd4c7] bg-white px-3 py-2.5 text-[16px] leading-snug outline-none placeholder:text-[#a2978b] focus:border-[#b89b72] md:text-sm"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="שליחה" className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-[#2b2622] text-[#fbf8f3] transition disabled:opacity-40">
            <svg viewBox="0 0 24 24" className="h-5 w-5 -scale-x-100" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-[#9a8f83]">עוזרת AI עשויה לטעות. המחיר והמלאי הקובעים מופיעים בכרטיס המוצר ובקופה.</p>
      </form>
    </section>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div className={`flex ${role === "user" ? "justify-start" : "justify-end"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          role === "user" ? "rounded-tr-md bg-[#2b2622] text-[#fbf8f3]" : "rounded-tl-md border border-[#e8e0d4] bg-white text-[#2b2622]"
        }`}
      >
        {children}
      </p>
    </div>
  );
}

function Card({ card }: { card: ProductCard }) {
  const addItem = useCartStore((s) => s.addItem);
  const multi = card.options.filter((o) => o.values.length > 1);
  const initial = useMemo(() => {
    const pre = card.variants.find((v) => v.id === card.preselect) ?? (card.variants.length === 1 ? card.variants[0] : undefined);
    const sel: Record<string, string> = {};
    for (const o of card.options) {
      const fromPre = pre?.options.find((x) => x.name === o.name)?.value;
      if (fromPre) sel[o.name] = fromPre;
      else if (o.values.length === 1) sel[o.name] = o.values[0];
    }
    return sel;
  }, [card]);
  const [selected, setSelected] = useState<Record<string, string>>(initial);
  const [state, setState] = useState<"idle" | "adding" | "added" | "failed">("idle");

  // Only an exact, available combination may enter the cart (same rule as the product page).
  const variant = card.variants.find((v) => v.options.every((o) => o.name === "Title" || selected[o.name] === o.value));
  const complete = card.options.every((o) => selected[o.name]);
  const canAdd = complete && variant?.available && state !== "adding";
  const price = variant?.price ?? card.price;
  const compareAt = variant ? (variant.compareAt && variant.compareAt > variant.price ? variant.compareAt : null) : card.compareAt;
  const image = variant?.image ?? card.image;

  async function add() {
    if (!variant || !canAdd) return;
    setState("adding");
    const product: ShopifyProduct = {
      node: {
        id: card.productId,
        title: card.title,
        handle: card.handle,
        description: card.description,
        priceRange: { minVariantPrice: { amount: String(card.price), currencyCode: "ILS" } },
        images: { edges: card.image ? [{ node: { url: card.image, altText: card.title } }] : [] },
        variants: {
          edges: card.variants.map((v) => ({
            node: {
              id: v.id,
              title: v.title,
              price: { amount: String(v.price), currencyCode: "ILS" },
              compareAtPrice: v.compareAt ? { amount: String(v.compareAt), currencyCode: "ILS" } : null,
              availableForSale: v.available,
              selectedOptions: v.options,
              image: v.image ? { url: v.image, altText: card.title } : null,
            },
          })),
        },
        options: card.options,
      },
    };
    const ok = await addItem({
      product,
      variantId: variant.id,
      variantTitle: variant.title,
      price: { amount: String(variant.price), currencyCode: "ILS" },
      quantity: 1,
      selectedOptions: variant.options,
      imageUrl: variant.image ?? card.image ?? undefined,
    });
    setState(ok ? "added" : "failed");
    if (ok) clarityEvent("agent_add_to_cart");
  }

  return (
    <article className="w-[220px] shrink-0 snap-start overflow-hidden rounded-xl border border-[#e8e0d4] bg-white">
      <Link to="/product/$handle" params={{ handle: card.handle }} className="block aspect-square bg-[#f4f0ea]" onClick={() => clarityEvent("agent_card_click")}>
        {image && <img src={sized(image, 440)} alt={card.title} loading="lazy" className="h-full w-full object-cover" />}
      </Link>
      <div className="space-y-2 p-3">
        <Link to="/product/$handle" params={{ handle: card.handle }} className="line-clamp-2 text-sm font-medium leading-snug hover:underline">
          {card.title}
        </Link>
        <p className="text-sm">
          <span className="font-semibold">{shekel(price)}</span>
          {compareAt && <span className="mr-2 text-xs text-[#9a8f83] line-through">{shekel(compareAt)}</span>}
        </p>
        {card.reason && <p className="text-xs leading-relaxed text-[#6b6157]">{card.reason}</p>}
        {multi.map((o) => (
          <label key={o.name} className="block text-xs text-[#6b6157]">
            <span className="sr-only">{o.name}</span>
            <select
              value={selected[o.name] ?? ""}
              onChange={(e) => { setSelected({ ...selected, [o.name]: e.target.value }); setState("idle"); }}
              className="mt-0.5 w-full rounded-lg border border-[#ddd4c7] bg-white px-2 py-1.5 text-[16px] text-[#2b2622] md:text-xs"
            >
              <option value="" disabled>{`בחירת ${o.name}`}</option>
              {o.values.map((v) => {
                const avail = card.variants.some((x) => x.available && x.options.some((y) => y.name === o.name && y.value === v));
                return <option key={v} value={v} disabled={!avail}>{avail ? v : `${v} — אזל`}</option>;
              })}
            </select>
          </label>
        ))}
        {!card.available ? (
          <p className="text-xs text-[#9a8f83]">אזל מהמלאי</p>
        ) : state === "added" ? (
          <p className="rounded-lg bg-[#eef5ee] py-2 text-center text-xs font-medium text-[#2f6b3a]">✓ נוסף לעגלה</p>
        ) : (
          <button type="button" onClick={add} disabled={!canAdd} className="w-full rounded-lg bg-[#2b2622] py-2 text-xs font-medium text-[#fbf8f3] transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40">
            {state === "adding" ? "מוסיפים…" : !complete ? "בחרי אפשרות" : variant?.available ? "הוספה לעגלה" : "השילוב הזה אזל"}
          </button>
        )}
        {state === "failed" && <p className="text-xs text-red-700">לא הצלחנו להוסיף. נסי שוב או מעמוד המוצר.</p>}
      </div>
    </article>
  );
}
