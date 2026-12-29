import { useQuery } from "@tanstack/react-query";
import { storefrontApiRequest, PRODUCTS_QUERY, isHiddenHandle, type ShopifyProduct } from "@/lib/shopify";
import { ProductCard } from "@/components/ProductCard";
import { isPurchasable } from "@/lib/gifts";

// Newest first by Shopify creation date (same ordering rule as the categories), so new items appear without code changes.
const NEWEST_QUERY = PRODUCTS_QUERY.replace(
  "products(first: $first, query: $query)",
  "products(first: $first, query: $query, sortKey: CREATED_AT, reverse: true)",
);

export function NewArrivals() {
  const { data, isLoading } = useQuery({
    queryKey: ["products", "newest"],
    queryFn: async () => {
      const res = await storefrontApiRequest(NEWEST_QUERY, { first: 24 });
      return (res?.data?.products?.edges || []) as ShopifyProduct[];
    },
  });
  const items = (data ?? []).filter((p) => !isHiddenHandle(p.node.handle) && isPurchasable(p)).slice(0, 8);

  return (
    <section aria-labelledby="new-title" className="container mx-auto px-4 md:px-6 py-14 md:py-20">
      <div className="flex items-end justify-between gap-4 mb-8 md:mb-10">
        <h2 id="new-title" className="font-serif text-3xl md:text-5xl italic">חדש באתר</h2>
        <p className="text-sm text-muted-foreground shrink-0">הדגמים האחרונים שהגיעו</p>
      </div>
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-6">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[3/4] bg-secondary animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-6">
          {items.map((p) => <ProductCard key={p.node.id} product={p} showAction />)}
        </div>
      )}
    </section>
  );
}
