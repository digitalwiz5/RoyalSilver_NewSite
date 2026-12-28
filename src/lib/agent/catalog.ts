/**
 * AI shopping assistant: catalog normalisation, natural-language filters and product cards.
 * Browser-safe and pure, so the ranking can be unit tested. Shopify stays the only source of
 * products, prices and stock: cards are built from catalog data, never from model text.
 */
import { HIDDEN_HANDLES, REAL_TO_PRETTY_HANDLE } from "../handles";

export interface RawVariant {
  id: string;
  title: string;
  availableForSale: boolean;
  price: { amount: string };
  compareAtPrice?: { amount: string } | null;
  selectedOptions: Array<{ name: string; value: string }>;
  image?: { url: string } | null;
}

export interface RawProduct {
  id: string;
  handle: string;
  title: string;
  description: string;
  productType?: string;
  tags?: string[];
  createdAt?: string;
  availableForSale: boolean;
  featuredImage?: { url: string } | null;
  collections?: { edges: Array<{ node: { title: string } }> };
  options: Array<{ name: string; values: string[] }>;
  variants: { edges: Array<{ node: RawVariant }> };
  materials?: { value: string } | null;
}

export type Category = "ring" | "necklace" | "bracelet" | "earrings" | "set";
export type Audience = "women" | "men";

export interface AgentProduct {
  id: string;
  handle: string;
  url: string;
  title: string;
  description: string;
  categories: Category[];
  audience: Audience[];
  labels: string[];
  minPrice: number;
  compareAt: number | null;
  available: boolean;
  image: string | null;
  createdAt: string;
  options: Array<{ name: string; values: string[] }>;
  variants: Array<{
    id: string;
    title: string;
    available: boolean;
    price: number;
    compareAt: number | null;
    options: Array<{ name: string; value: string }>;
    image: string | null;
  }>;
  materials: string[];
  text: string;
}

/** Internal tags that must never reach customers (supplier names, sync markers). */
const PRIVATE_TAG = /^(ספק|supplier|vendor|sync|import)[-_: ]/i;

const CATEGORY_WORDS: Record<Category, RegExp> = {
  ring: /טבע(ת|ות)|ring/i,
  necklace: /שרשר(ת|אות)|תליון|necklace|pendant/i,
  bracelet: /צמיד|bracelet/i,
  earrings: /עגיל|earring/i,
  set: /(^|\s)סט(ים)?(\s|$)|set/i,
};

const MEN = /גבר|גברים|לגבר|men\b/i;
const WOMEN = /נשים|לאישה|אישה|women/i;

export function publicTags(tags: string[] = []): string[] {
  return tags.filter((t) => !PRIVATE_TAG.test(t.trim()));
}

const num = (amount: string | undefined | null) => (amount == null ? NaN : Number(amount));

export function normalizeProduct(p: RawProduct): AgentProduct | null {
  if (HIDDEN_HANDLES.has(p.handle) || HIDDEN_HANDLES.has(REAL_TO_PRETTY_HANDLE[p.handle])) return null;
  const tags = publicTags(p.tags);
  const collections = (p.collections?.edges ?? []).map((e) => e.node.title);
  const labels = [...new Set([p.productType ?? "", ...tags, ...collections].map((s) => s.trim()).filter(Boolean))];
  const classifyText = [p.title, ...labels].join(" ");
  const categories = (Object.keys(CATEGORY_WORDS) as Category[]).filter((c) => CATEGORY_WORDS[c].test(classifyText));
  const audience: Audience[] = [];
  if (MEN.test(classifyText)) audience.push("men");
  if (WOMEN.test(classifyText)) audience.push("women");
  const variants = p.variants.edges.map(({ node: v }) => ({
    id: v.id,
    title: v.title,
    available: v.availableForSale,
    price: num(v.price.amount),
    compareAt: v.compareAtPrice ? num(v.compareAtPrice.amount) : null,
    options: v.selectedOptions,
    image: v.image?.url ?? null,
  }));
  const priced = variants.filter((v) => Number.isFinite(v.price));
  if (!priced.length) return null;
  const pool = priced.some((v) => v.available) ? priced.filter((v) => v.available) : priced;
  const cheapest = pool.reduce((a, b) => (b.price < a.price ? b : a));
  let materials: string[] = [];
  try {
    const parsed: unknown = p.materials?.value ? JSON.parse(p.materials.value) : [];
    if (Array.isArray(parsed)) materials = parsed.filter((x): x is string => typeof x === "string");
  } catch { /* malformed metafield: ignore */ }
  const handle = REAL_TO_PRETTY_HANDLE[p.handle] ?? p.handle;
  const description = p.description.replace(/\s+/g, " ").trim();
  return {
    id: p.id,
    handle,
    url: `/product/${handle}`,
    title: p.title,
    description,
    categories,
    audience,
    labels,
    minPrice: cheapest.price,
    compareAt: cheapest.compareAt && cheapest.compareAt > cheapest.price ? cheapest.compareAt : null,
    available: p.availableForSale && variants.some((v) => v.available),
    image: p.featuredImage?.url ?? variants.find((v) => v.image)?.image ?? null,
    createdAt: p.createdAt ?? "",
    options: p.options.filter((o) => !(o.name === "Title" && o.values.length === 1)),
    variants,
    materials,
    text: normalizeText([p.title, ...labels, description, ...materials].join(" ")),
  };
}

/** Lower-case, no niqqud/punctuation, final letters unified, so "טבעות" and "טבעת" share a stem. */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[ךםןףץ]/g, (c) => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" })[c] ?? c)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/מו?א?י?סנייט/g, "מואסנייט")
    .replace(/זי?רקונ(יה)?/g, "זרקונ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP = new Set(["של", "עם", "עד", "או", "את", "על", "לי", "אני", "רוצה", "מחפש", "מחפשת", "משהו", "יפה", "בבקשה", "שקל", "שח", "ש", "ח"]);
const PREFIX = /^(וה|שה|בה|לה|מה|כש|ה|ו|ב|ל|מ|ש|כ)(?=\S{3,})/;

/** Search stems: each word, plus the word without a Hebrew prefix and without plural endings. */
export function queryTerms(query: string): string[] {
  const out = new Set<string>();
  for (const word of normalizeText(query).split(" ")) {
    if (word.length < 2 || STOP.has(word) || /^\d+$/.test(word)) continue;
    const base = word.replace(PREFIX, "");
    for (const w of [word, base]) {
      out.add(w);
      const stem = w.replace(/(ות|ים|ת)$/, "");
      if (stem.length >= 3) out.add(stem);
    }
  }
  return [...out];
}

export interface SearchInput {
  query?: string;
  category?: Category;
  audience?: Audience;
  max_price?: number;
  min_price?: number;
  include_sold_out?: boolean;
  limit?: number;
}

export function searchCatalog(products: AgentProduct[], input: SearchInput): AgentProduct[] {
  const terms = queryTerms(input.query ?? "");
  const limit = Math.min(Math.max(1, Math.floor(input.limit ?? 6)), 10);
  const scored: Array<{ p: AgentProduct; score: number }> = [];
  for (const p of products) {
    if (!input.include_sold_out && !p.available) continue;
    if (input.category && !p.categories.includes(input.category)) continue;
    if (input.audience === "men" && !p.audience.includes("men")) continue;
    if (input.audience === "women" && p.audience.includes("men") && !p.audience.includes("women")) continue;
    if (input.max_price != null && p.minPrice > input.max_price) continue;
    if (input.min_price != null && p.minPrice < input.min_price) continue;
    const title = normalizeText(p.title);
    const labels = normalizeText(p.labels.join(" "));
    let score = 0;
    for (const t of terms) {
      if (title.includes(t)) score += 5;
      else if (labels.includes(t)) score += 3;
      else if (p.text.includes(t)) score += 1;
    }
    if (terms.length && score === 0) continue;
    scored.push({ p, score });
  }
  scored.sort((a, b) => b.score - a.score || b.p.createdAt.localeCompare(a.p.createdAt));
  return scored.slice(0, limit).map((s) => s.p);
}

/** What the model sees per search hit: compact, no internal tags, prices as numbers from Shopify. */
export function summarize(p: AgentProduct) {
  return {
    handle: p.handle,
    title: p.title,
    price_ils: p.minPrice,
    ...(p.compareAt ? { regular_price_ils: p.compareAt } : {}),
    in_stock: p.available,
    categories: p.categories,
    labels: p.labels.slice(0, 8),
    options: p.options.map((o) => `${o.name}: ${o.values.join(" / ")}`),
    about: p.description.slice(0, 220),
  };
}

export function details(p: AgentProduct) {
  return {
    ...summarize(p),
    about: p.description.slice(0, 1500),
    materials: p.materials,
    variants: p.variants.map((v) => ({
      variant_id: v.id,
      name: v.title,
      in_stock: v.available,
      price_ils: v.price,
    })),
  };
}

export interface ProductCard {
  handle: string;
  url: string;
  title: string;
  image: string | null;
  price: number;
  compareAt: number | null;
  available: boolean;
  reason: string;
  options: Array<{ name: string; values: string[] }>;
  variants: AgentProduct["variants"];
  preselect: string | null;
  productId: string;
  description: string;
}

export function toCard(p: AgentProduct, reason: string, variantId?: string): ProductCard {
  const pre = p.variants.find((v) => v.id === variantId && v.available)?.id ?? null;
  return {
    handle: p.handle,
    url: p.url,
    title: p.title,
    image: p.image,
    price: p.minPrice,
    compareAt: p.compareAt,
    available: p.available,
    reason: reason.slice(0, 160),
    options: p.options,
    variants: p.variants,
    preselect: pre,
    productId: p.id,
    description: p.description.slice(0, 300),
  };
}

/** Prices the reply may mention: every catalog price the tools returned in this turn, plus cart figures. */
export function collectPrices(products: AgentProduct[], extra: number[] = []): Set<string> {
  const set = new Set<string>();
  const add = (n: number | null | undefined) => {
    if (n == null || !Number.isFinite(n)) return;
    set.add(String(Math.round(n * 100) / 100));
    set.add(String(Math.round(n)));
  };
  for (const p of products) {
    add(p.minPrice);
    add(p.compareAt);
    for (const v of p.variants) { add(v.price); add(v.compareAt); }
  }
  extra.forEach(add);
  return set;
}

const PRICE = /(₪\s*)?(\d{2,5}(?:[.,]\d{1,2})?)(\s*(?:₪|ש["״]?ח|שקל(?:ים)?))/g;
const PRICE_BEFORE = /₪\s*(\d{2,5}(?:[.,]\d{1,2})?)/g;

/**
 * Guard against invented prices: any amount in shekels that no tool returned is replaced by a pointer
 * to the product card, which always shows Shopify's live price.
 */
export function scrubUnknownPrices(text: string, known: Set<string>): { text: string; removed: number } {
  let removed = 0;
  const ok = (raw: string) => {
    const n = Number(raw.replace(",", "."));
    return known.has(String(Math.round(n * 100) / 100)) || known.has(String(Math.round(n)));
  };
  let out = text.replace(PRICE, (m, _pre, amount) => {
    if (ok(amount)) return m;
    removed++;
    return "(המחיר המעודכן מופיע בכרטיס המוצר)";
  });
  out = out.replace(PRICE_BEFORE, (m, amount) => {
    if (ok(amount)) return m;
    removed++;
    return "(המחיר המעודכן מופיע בכרטיס המוצר)";
  });
  return { text: out, removed };
}
