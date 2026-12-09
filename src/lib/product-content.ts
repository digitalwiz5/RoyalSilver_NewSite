/**
 * Product copy the store team edits in Shopify (Products → product → Metafields), so a text change needs
 * no site upload. Browser-safe. Each field is a product metafield in the "custom" namespace with
 * Storefront read access:
 *   custom.subtitle   – one line under the title (product page and category card)
 *   custom.highlights – short lines under the price (list)
 *   custom.faq        – questions and answers: question on the first line, answer below it,
 *                        a blank line between pairs
 *   custom.materials  – lines under "חומרים ואיכות" (list)
 * Shopify's own SEO title / meta description fields drive the page title and Google snippet.
 * Older code-side copy is only a fallback for a product whose Shopify field is empty.
 */
type Field = { value?: string | null } | null | undefined;

export function metafieldText(field: Field): string {
  return (field?.value ?? "").trim();
}

export function metafieldList(field: Field): string[] {
  const raw = field?.value;
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim())
      : [];
  } catch {
    return [];
  }
}

/** "שאלה\nתשובה\n\nשאלה\nתשובה" → pairs. A block without an answer line is ignored. */
export function parseFaq(text: string | null | undefined): { q: string; a: string }[] {
  if (!text) return [];
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.length >= 2)
    .map(([q, ...rest]) => ({ q, a: rest.join(" ") }));
}

export function formatFaq(items: { q: string; a: string }[]): string {
  return items.map(({ q, a }) => `${q}\n${a}`).join("\n\n");
}

/** Shopify subtitle first, then the legacy code table. */
export function productSubtitle(product: { subtitle?: Field } | null | undefined, fallback: string): string {
  return metafieldText(product?.subtitle) || fallback;
}
