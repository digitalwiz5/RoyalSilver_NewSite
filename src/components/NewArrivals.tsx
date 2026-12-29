import { useQuery } from "@tanstack/react-query";
import { storefrontApiRequest, PRODUCTS_QUERY, isHiddenHandle, type ShopifyProduct } from "@/lib/shopify";
import { isPurchasable } from "@/lib/gifts";
import { ProductRail } from "@/components/ProductRail";
import { fetchCategoryProducts } from "@/lib/shopify-catalog";
import { CATEGORIES, categoryQuery } from "@/lib/categories";
import { compareCategoryProducts } from "@/lib/category-order";

// Newest first by Shopify creation date (same ordering rule as the categories), so new items appear without code changes.
const NEWEST_QUERY = PRODUCTS_QUERY.replace(
  "products(first: $first, query: $query)",
  "products(first: $first, query: $query, sortKey: CREATED_AT, reverse: true)",
);

const visible = (list: ShopifyProduct[]) => list.filter((p) => !isHiddenHandle(p.node.handle) && isPurchasable(p));

export function NewArrivals() {
  const { data, isLoading } = useQuery({
    queryKey: ["products", "newest"],
    queryFn: async () => {
      const res = await storefrontApiRequest(NEWEST_QUERY, { first: 24 });
      return (res?.data?.products?.edges || []) as ShopifyProduct[];
    },
  });
  return <ProductRail id="new-title" title="חדש באתר" products={visible(data ?? []).slice(0, 8)} loading={isLoading} />;
}

/** Newest items of one category, read through the same paginated helper and ordering as the category page. */
export function CategoryRail({ slug, title, linkLabel, count = 4 }: { slug: string; title: string; linkLabel: string; count?: number }) {
  const cat = CATEGORIES[slug];
  const { data, isLoading } = useQuery({
    queryKey: ["products", "category-rail", slug],
    queryFn: () => fetchCategoryProducts(categoryQuery(cat)),
  });
  const list = visible([...(data ?? [])].sort((a, b) => compareCategoryProducts(a.node, b.node))).slice(0, count);
  return (
    <ProductRail
      id={`rail-${slug}`}
      title={title}
      link={{ label: linkLabel, slug }}
      products={list}
      loading={isLoading}
      layout="grid"
    />
  );
}
