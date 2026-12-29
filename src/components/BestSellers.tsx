import { useQuery } from "@tanstack/react-query";
import { storefrontApiRequest, PRODUCTS_QUERY, isHiddenHandle, type ShopifyProduct } from "@/lib/shopify";
import { ProductRail } from "@/components/ProductRail";
import { isPurchasable } from "@/lib/gifts";

// Real sales ranking from Shopify (sortKey BEST_SELLING), not a manual or default-order pick.
const BEST_SELLING_QUERY = PRODUCTS_QUERY.replace("products(first: $first, query: $query)", "products(first: $first, query: $query, sortKey: BEST_SELLING)");

export function BestSellers() {
  const { data, isLoading } = useQuery({
    queryKey: ["products", "bestsellers"],
    queryFn: async () => {
      const res = await storefrontApiRequest(BEST_SELLING_QUERY, { first: 16 });
      return (res?.data?.products?.edges || []) as ShopifyProduct[];
    },
  });
  const list = (data ?? []).filter((p) => !isHiddenHandle(p.node.handle) && isPurchasable(p)).slice(0, 4);
  return <ProductRail id="best-title" title="הנמכרים ביותר" products={list} loading={isLoading} layout="grid" />;
}
