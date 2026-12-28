import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collectPrices, normalizeProduct, normalizeText, publicTags, queryTerms, scrubUnknownPrices, searchCatalog, toCard, type RawProduct } from "./catalog";
import { parseAgentRequest } from "./protocol";
import { primeCatalog, rateLimited, runAgent, TOOLS } from "./agent.server";

let seq = 0;
function raw(p: Partial<RawProduct> & { title: string; price: number; tags?: string[] }): RawProduct {
  seq++;
  return {
    id: `gid://shopify/Product/${seq}`,
    handle: p.handle ?? `p-${seq}`,
    title: p.title,
    description: p.description ?? "",
    productType: p.productType ?? "",
    tags: p.tags ?? [],
    createdAt: p.createdAt ?? `2026-01-${String(seq).padStart(2, "0")}T00:00:00Z`,
    availableForSale: p.availableForSale ?? true,
    featuredImage: { url: `https://cdn.shopify.com/${seq}.jpg` },
    collections: { edges: [] },
    options: p.options ?? [{ name: "Title", values: ["Default Title"] }],
    variants: p.variants ?? {
      edges: [{ node: { id: `gid://shopify/ProductVariant/${seq}`, title: "Default Title", availableForSale: p.availableForSale ?? true, price: { amount: String(p.price) }, selectedOptions: [{ name: "Title", value: "Default Title" }] } }],
    },
  };
}

const catalog = [
  raw({ handle: "ring-zircon", title: "טבעת סוליטר זירקון עדינה", price: 189, tags: ["טבעות", "נשים", "זירקון", "ספק-jetem"] }),
  raw({ handle: "ring-big", title: "טבעת כסף רחבה", price: 420, tags: ["טבעות", "נשים"] }),
  raw({ handle: "men-bracelet", title: "צמיד חוליות לגבר", price: 260, tags: ["צמידי גבר", "גברים"] }),
  raw({ handle: "heart-necklace", title: "שרשרת לב כסף 925", price: 229, tags: ["שרשראות נשים", "מתנה לאישה"], description: "שרשרת עדינה ליום יום" }),
  raw({ handle: "sold-out", title: "טבעת זירקון אזלה", price: 150, tags: ["טבעות"], availableForSale: false }),
].map((p) => normalizeProduct(p)!);

describe("catalog normalisation", () => {
  it("drops supplier tags so they never reach the model or the shopper", () => {
    assert.deepEqual(publicTags(["טבעות", "ספק-jetem", "supplier:x"]), ["טבעות"]);
    assert.ok(!catalog[0].labels.some((l) => l.includes("ספק")));
    assert.ok(!catalog[0].text.includes("jetem"));
  });

  it("classifies category and audience from tags and title", () => {
    assert.deepEqual(catalog[0].categories, ["ring"]);
    assert.deepEqual(catalog[2].audience, ["men"]);
    assert.ok(catalog[3].categories.includes("necklace"));
  });
});

describe("natural-language search", () => {
  it("strips Hebrew prefixes and plural endings", () => {
    const t = queryTerms("טבעות עדינות לאשתי");
    assert.ok(t.includes("טבע"));
    assert.ok(t.includes("עדינ"));
  });

  it("treats common spellings of moissanite and zircon as the same word", () => {
    assert.equal(normalizeText("מואיסנייט"), normalizeText("מואסנייט"));
    assert.equal(normalizeText("זירקוניה"), normalizeText("זרקון"));
  });

  it("applies budget, category and stock filters", () => {
    const hits = searchCatalog(catalog, { query: "זירקון", category: "ring", max_price: 350 });
    assert.deepEqual(hits.map((p) => p.handle), ["ring-zircon"]);
  });

  it("returns only men's items for a men's request", () => {
    const hits = searchCatalog(catalog, { category: "bracelet", audience: "men" });
    assert.deepEqual(hits.map((p) => p.handle), ["men-bracelet"]);
    assert.equal(searchCatalog(catalog, { category: "ring", audience: "men" }).length, 0);
  });

  it("finds by description words (everyday necklace)", () => {
    assert.equal(searchCatalog(catalog, { query: "שרשרת ליום יום" })[0].handle, "heart-necklace");
  });

  it("hides sold-out items unless asked", () => {
    assert.ok(!searchCatalog(catalog, { query: "טבעת" }).some((p) => p.handle === "sold-out"));
    assert.ok(searchCatalog(catalog, { query: "טבעת", include_sold_out: true }).some((p) => p.handle === "sold-out"));
  });
});

describe("cards and price guard", () => {
  it("builds cards from Shopify data and ignores unavailable preselected variants", () => {
    const card = toCard(catalog[0], "עדינה ומבריקה", "gid://shopify/ProductVariant/none");
    assert.equal(card.price, 189);
    assert.equal(card.preselect, null);
    assert.equal(card.url, "/product/ring-zircon");
  });

  it("replaces shekel amounts no tool returned", () => {
    const known = collectPrices([catalog[0]]);
    const ok = scrubUnknownPrices("הטבעת עולה 189 ₪ בלבד", known);
    assert.equal(ok.removed, 0);
    const bad = scrubUnknownPrices("ועכשיו רק 99 ש\"ח במקום ₪250!", known);
    assert.equal(bad.removed, 2);
    assert.ok(!bad.text.includes("99"));
    assert.ok(!bad.text.includes("250"));
  });
});

describe("request validation", () => {
  const base = { conversationId: "abcdef12-3456", messages: [{ role: "user", text: "שלום" }] };
  it("accepts a clean request and truncates long text", () => {
    const r = parseAgentRequest({ ...base, messages: [{ role: "user", text: "א".repeat(5000) }] })!;
    assert.equal(r.messages[0].text.length, 600);
  });
  it("rejects bad ids, roles and requests that do not end with the shopper", () => {
    assert.equal(parseAgentRequest({ ...base, conversationId: "x" }), null);
    assert.equal(parseAgentRequest({ ...base, messages: [{ role: "system", text: "hi" }] }), null);
    assert.equal(parseAgentRequest({ ...base, messages: [{ role: "user", text: "a" }, { role: "assistant", text: "b" }] }), null);
  });
  it("caps conversation length", () => {
    const messages = Array.from({ length: 42 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: "x" }));
    messages.push({ role: "user", text: "y" });
    assert.equal(parseAgentRequest({ ...base, messages }), null);
  });
  it("drops cart numbers that are not plain amounts", () => {
    const r = parseAgentRequest({ ...base, cart: { subtotal: "999", total: -5, items: ["טבעת"] } })!;
    assert.deepEqual(r.cart, { subtotal: null, total: null, items: ["טבעת"] });
  });
});

describe("agent loop (scripted model)", () => {
  it("exposes no tool that writes to carts, orders or discounts", () => {
    const names = TOOLS.map((t) => t.name).sort();
    assert.deepEqual(names, ["cart_status", "get_product", "request_human", "search_products", "show_products"]);
  });

  it("runs tools, shows cards with live prices and scrubs an invented price", async () => {
    primeCatalog(catalog);
    const script = [
      { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "search_products", input: { category: "ring", max_price: 350 } }] },
      { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t2", name: "show_products", input: { items: [{ handle: "ring-zircon", reason: "עדינה" }, { handle: "made-up", reason: "x" }] } }] },
      { stop_reason: "end_turn", content: [{ type: "text", text: "מצאתי טבעת יפה ב־189 ₪, ויש גם מבצע ב־49 ₪." }] },
    ];
    const sent: unknown[] = [];
    const fake = {
      messages: {
        create: async (body: unknown) => {
          sent.push(structuredClone(body));
          const next = script.shift()!;
          return { ...next, usage: { input_tokens: 1000, output_tokens: 100 } };
        },
      },
    };
    const req = parseAgentRequest({ conversationId: "abcdef12-3456", messages: [{ role: "user", text: "טבעת עד 350" }], page: "/" })!;
    const { reply, log } = await runAgent(req, fake as never);
    assert.deepEqual(reply.cards.map((c) => c.handle), ["ring-zircon"]);
    assert.equal(reply.cards[0].price, 189);
    assert.ok(reply.text.includes("189"));
    assert.ok(!reply.text.includes("49"));
    assert.equal(log.scrubbed, 1);
    assert.equal(log.rounds, 3);
    const first = sent[0] as { model: string; thinking: { type: string } };
    assert.equal(first.model, "claude-haiku-5-5");
    assert.equal(first.thinking.type, "disabled");
  });

  it("turns a refund request into a WhatsApp handoff with a summary", async () => {
    primeCatalog(catalog);
    const script = [
      { stop_reason: "tool_use", content: [{ type: "tool_use", id: "h1", name: "request_human", input: { summary: "מבקשת החזר על הזמנה 1234", topic: "return" } }] },
      { stop_reason: "end_turn", content: [{ type: "text", text: "העברתי את הפנייה לצוות." }] },
    ];
    const fake = { messages: { create: async () => ({ ...script.shift()!, usage: { input_tokens: 10, output_tokens: 10 } }) } };
    const req = parseAgentRequest({ conversationId: "abcdef12-9999", messages: [{ role: "user", text: "תחזירו לי כסף" }] })!;
    const { reply } = await runAgent(req, fake as never);
    assert.ok(reply.handoff);
    assert.ok(reply.handoff!.whatsapp.startsWith("https://wa.me/972502426661?text="));
    assert.ok(decodeURIComponent(reply.handoff!.whatsapp).includes("הזמנה 1234"));
  });
});

describe("rate limit", () => {
  it("blocks after the limit within the window", () => {
    const now = 1_000_000;
    for (let i = 0; i < 3; i++) assert.equal(rateLimited("test-key", now + i, 3, 60_000), false);
    assert.equal(rateLimited("test-key", now + 10, 3, 60_000), true);
    assert.equal(rateLimited("test-key", now + 70_000, 3, 60_000), false);
  });
});
