import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { useCartStore } from "@/stores/cartStore";
import { fetchCategoryProducts } from "@/lib/shopify-catalog";
import { cartAddOns, oneClickVariant, pickCartAddOns, productMinPrice } from "@/lib/gifts";
import { formatPrice } from "@/lib/shopify";
import { clarityEvent } from "@/lib/clarity";

/**
 * "What else to add": live, in-stock pieces from other jewelry families, accessible one-tap pieces first
 * (see pickCartAddOns). When the cart is short of free shipping, pieces that close the gap come first. A piece without size/colour choices is added in one
 * tap through the normal cart (same Shopify variant, same AddToCart event); others open the product page.
 */
export function CartAddOns({ onNavigate, missingForFreeShipping = 0 }: { onNavigate: () => void; missingForFreeShipping?: number }) {
  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const isLoading = useCartStore((s) => s.isLoading);
  const [adding, setAdding] = useState<string | null>(null);
  const { data } = useQuery({ queryKey: ["products", "all-catalog"], queryFn: () => fetchCategoryProducts(""), staleTime: 5 * 60_000 });
  if (!data || !items.length) return null;
  const candidates = cartAddOns(
    data,
    items.map((i) => ({ productId: i.product.node.id, handle: i.product.node.handle, title: i.product.node.title, tags: i.product.node.tags })),
    Infinity,
  );
  const cartTopPrice = Math.max(0, ...items.map((i) => parseFloat(i.price.amount) || 0));
  const picks = pickCartAddOns(candidates, missingForFreeShipping, cartTopPrice, 2);
  if (!picks.length) return null;
  return (
    <section aria-label="מה עוד להוסיף" className="pt-2">
      <h3 className="text-xs tracking-[0.2em] uppercase text-muted-foreground mb-3">
        {missingForFreeShipping > 0 ? "להשלמת משלוח חינם" : "מה עוד להוסיף"}
      </h3>
      <ul className="grid grid-cols-2 gap-3">
        {picks.map((p) => {
          const variant = oneClickVariant(p);
          const price = productMinPrice(p);
          const image = p.node.images.edges[0]?.node;
          return (
            <li key={p.node.id} className="flex flex-col">
              <Link to="/product/$handle" params={{ handle: p.node.handle }} onClick={() => { clarityEvent("addon_view_product"); onNavigate(); }} className="block">
                <div className="aspect-square bg-secondary overflow-hidden">
                  {image && <img src={`${image.url}${image.url.includes("?") ? "&" : "?"}width=300`} alt={image.altText || p.node.title} loading="lazy" width={300} height={300} className="w-full h-full object-cover" />}
                </div>
                <p className="text-xs mt-2 line-clamp-2">{p.node.title}</p>
                <p className="text-xs text-muted-foreground">{formatPrice(String(price), p.node.priceRange.minVariantPrice.currencyCode)}</p>
              </Link>
              {variant ? (
                <button
                  type="button"
                  disabled={isLoading || adding !== null}
                  onClick={async () => {
                    setAdding(p.node.id);
                    clarityEvent("addon_add_click");
                    const ok = await addItem({
                      product: p,
                      variantId: variant.id,
                      variantTitle: variant.title,
                      price: variant.price,
                      quantity: 1,
                      selectedOptions: variant.selectedOptions || [],
                      imageUrl: image?.url,
                    });
                    clarityEvent(ok ? "addon_add_success" : "addon_add_fail");
                    setAdding(null);
                  }}
                  className="mt-2 flex h-9 items-center justify-center gap-1.5 border border-foreground text-xs disabled:opacity-50"
                >
                  {adding === p.node.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  {adding === p.node.id ? "מוסיפים…" : "הוספה לסל"}
                </button>
              ) : (
                <Link to="/product/$handle" params={{ handle: p.node.handle }} onClick={() => { clarityEvent("addon_view_product"); onNavigate(); }} className="mt-2 flex h-9 items-center justify-center border border-border text-xs">
                  לבחירת מידה / צבע
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
