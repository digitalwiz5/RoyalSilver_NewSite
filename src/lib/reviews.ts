import { storefrontApiRequest } from "@/lib/shopify";

/**
 * Real customer reviews, kept in Shopify as "ביקורת לקוחה" entries (metaobject type customer_review).
 * Only entries whose status is Active are returned by the Storefront API, so a review goes live on the
 * site only after it is set to Active in Shopify admin (Content → Metaobjects → ביקורת לקוחה).
 */
export interface Review {
  id: string;
  name: string;
  text: string;
  rating: number;
  productId: string | null;
  productHandle: string | null;
  productTitle: string | null;
  photoUrl: string | null;
  date: string | null;
  /** Owner-checked purchase; only then the site says "קנתה באתר". */
  verified: boolean;
}

const REVIEWS_QUERY = `
  query Reviews {
    metaobjects(type: "customer_review", first: 100, reverse: true) {
      nodes {
        id
        fields {
          key
          value
          reference {
            ... on Product { id handle title }
            ... on MediaImage { image { url(transform: { maxWidth: 600 }) } }
          }
        }
      }
    }
  }
`;

type Field = {
  key: string;
  value: string | null;
  reference?: { id?: string; handle?: string; title?: string; image?: { url: string } } | null;
};

export function parseReviews(nodes: Array<{ id: string; fields: Field[] }>): Review[] {
  return nodes
    .map((node) => {
      const f = (key: string) => node.fields.find((x) => x.key === key);
      const rating = Math.min(5, Math.max(1, Number(f("rating")?.value) || 5));
      return {
        id: node.id,
        name: (f("customer_name")?.value || "").trim(),
        text: (f("text")?.value || "").trim(),
        rating,
        productId: f("product")?.reference?.id ?? null,
        productHandle: f("product")?.reference?.handle ?? null,
        productTitle: f("product")?.reference?.title ?? null,
        photoUrl: f("photo")?.reference?.image?.url ?? null,
        date: f("review_date")?.value ?? null,
        verified: f("verified_purchase")?.value === "true",
      };
    })
    .filter((r) => r.name && r.text)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

export async function fetchReviews(): Promise<Review[]> {
  try {
    const data = await storefrontApiRequest(REVIEWS_QUERY);
    return parseReviews(data?.data?.metaobjects?.nodes ?? []);
  } catch {
    return []; // Reviews are a nice-to-have: never break the product page over them.
  }
}

/** Reviews of this product first; when it has none, the store's latest reviews.
 * Matches by product ID too, so presentation products (Shay) find reviews of their source product. */
export function reviewsForProduct(all: Review[], handle: string, max = 6, productId?: string) {
  const own = all.filter((r) => r.productHandle === handle || (productId && r.productId === productId));
  if (own.length) return { reviews: own.slice(0, max), ownProduct: true };
  return { reviews: all.slice(0, 3), ownProduct: false };
}
