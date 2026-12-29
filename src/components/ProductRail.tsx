import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { ShopifyProduct } from "@/lib/shopify";

type Props = {
  id: string;
  title: string;
  link?: { label: string; slug: string };
  products: ShopifyProduct[];
  loading?: boolean;
  /** "rail": swipeable on phones, grid on desktop. "grid": two columns on phones. */
  layout?: "rail" | "grid";
  categorySlug?: string;
  children?: ReactNode;
};

export function ProductRail({ id, title, link, products, loading, layout = "rail", categorySlug }: Props) {
  const list = loading ? Array.from({ length: 4 }, () => null) : products;
  const wrap =
    layout === "rail"
      ? "rs-snap-rail grid grid-flow-col auto-cols-[calc((100%-12px)/2)] gap-3 overflow-x-auto lg:grid-flow-row lg:grid-cols-4 lg:auto-cols-auto lg:gap-x-[22px] lg:gap-y-10 lg:overflow-visible"
      : "grid grid-cols-2 gap-x-3 gap-y-7 lg:grid-cols-4 lg:gap-x-[22px] lg:gap-y-10";
  return (
    <section aria-labelledby={id} className="py-[clamp(44px,6vw,72px)]">
      <div className="mx-auto max-w-[1360px] px-[clamp(14px,3.4vw,40px)]">
        <div className="mb-[22px] flex items-baseline justify-between gap-3.5">
          <h2 id={id} className="font-serif text-[clamp(26px,5.6vw,38px)] leading-[1.1]">{title}</h2>
          {link && (
            <Link to="/category/$slug" params={{ slug: link.slug }} className="text-[13.5px] font-semibold underline underline-offset-4 shrink-0">
              {link.label}
            </Link>
          )}
        </div>
        <div className={wrap}>
          {list.map((p, i) =>
            p ? (
              <ProductCard key={p.node.id} product={p} categorySlug={categorySlug} />
            ) : (
              <div key={i}>
                <div className="aspect-square animate-pulse bg-[var(--soft)]" />
                <div className="mx-auto mt-3 h-4 w-2/3 animate-pulse bg-[var(--soft)]" />
              </div>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
