import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/Header";
import { ProductCard } from "@/components/ProductCard";
import { storefrontApiRequest, PRODUCTS_QUERY, isHiddenHandle, type ShopifyProduct } from "@/lib/shopify";
import { useCartSync } from "@/hooks/useCartSync";
import { Toaster } from "@/components/ui/sonner";
import { pageMeta, canonical, breadcrumbLd } from "@/lib/seo";
import { compareCategoryProducts } from "@/lib/category-order";
import { fetchShayProduct, groupShayCards } from "@/lib/shay";
import { fetchCategoryProducts } from "@/lib/shopify-catalog";

import { CATEGORIES, categoryQuery } from "@/lib/categories";
export { CATEGORIES, categoryQuery, type CategoryDef } from "@/lib/categories";

export const Route = createFileRoute("/category/$slug")({
  beforeLoad: ({ params }) => {
    if (!CATEGORIES[params.slug]) throw notFound();
  },
  loader: async ({ params }) => {
    try {
      const cat = CATEGORIES[params.slug];
      if (!cat) return null;
      const res = await storefrontApiRequest(PRODUCTS_QUERY, {
        first: 1,
        query: categoryQuery(cat),
      });
      const image = res?.data?.products?.edges?.[0]?.node?.images?.edges?.[0]?.node?.url;
      return { image: (image as string | undefined) ?? null };
    } catch {
      return null;
    }
  },
  head: ({ params, loaderData }) => {
    const cat = CATEGORIES[params.slug];
    const title = cat ? `${cat.title} | Royal Silver` : "קולקציה | Royal Silver";
    const description = cat?.meta ?? "קולקציית התכשיטים של Royal Silver.";
    const path = `/category/${params.slug}`;
    return {
      meta: pageMeta({
        title,
        description,
        path,
        image: loaderData?.image ?? null,
        imageAlt: cat ? `${cat.title} — Royal Silver` : "Royal Silver",
      }),
      links: canonical(path),
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(
            breadcrumbLd([
              { name: "דף הבית", path: "/" },
              { name: cat?.title ?? "קולקציה", path },
            ]),
          ),
        },
      ],
    };
  },


  component: CategoryPage,
  notFoundComponent: () => (
    <div dir="rtl" className="min-h-screen flex items-center justify-center">
      <p className="font-serif text-2xl italic">הקטגוריה לא נמצאה</p>
    </div>
  ),
});

function CategoryPage() {
  useCartSync();
  const { slug } = Route.useParams();
  const cat = CATEGORIES[slug];

  const { data, isLoading } = useQuery({
    queryKey: ["products", "category", slug],
    queryFn: async () => {
      const products = await fetchCategoryProducts(categoryQuery(cat));
      if (slug === "earrings") {
        return groupShayCards(products, await fetchShayProduct());
      }
      return products;
    },
  });

  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <Header />

      <section className="mx-auto max-w-[1360px] px-[clamp(14px,3.4vw,40px)] pt-[30px] pb-[26px] text-center">
        <nav aria-label="פירורי לחם" className="mb-4 text-start text-[12.5px] text-muted-foreground">
          <Link to="/" className="hover:underline">דף הבית</Link> <span aria-hidden="true">/</span> <span>{cat.title}</span>
        </nav>
        <h1 className="font-serif text-[clamp(34px,8vw,56px)] leading-[1.1]">{cat.title}</h1>
        <p className="text-sm md:text-[15px] text-muted-foreground mt-2.5 max-w-xl mx-auto leading-relaxed">
          {cat.intro}
        </p>
      </section>


      <section className="mx-auto max-w-[1360px] px-[clamp(14px,3.4vw,40px)] pb-20">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 lg:grid-cols-4 lg:gap-x-[22px] lg:gap-y-10">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square bg-[var(--soft)] animate-pulse" />
            ))}
          </div>
        ) : data && data.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 lg:grid-cols-4 lg:gap-x-[22px] lg:gap-y-10">
            {data
              .filter((p) => !isHiddenHandle(p.node.handle))
              .sort((a, b) => compareCategoryProducts(a.node, b.node))
              .map((p) => (
                <ProductCard key={p.node.id} product={p} categorySlug={slug} />
              ))}
          </div>
        ) : (
          <div className="text-center py-20 border border-dashed border-border">
            <p className="font-serif text-2xl italic mb-3">אין מוצרים בקטגוריה זו</p>
            <Link to="/" className="text-sm border-b border-foreground pb-1 inline-block mt-3">
              חזרה לעמוד הראשי
            </Link>
          </div>
        )}
      </section>

      <Toaster position="top-center" />
    </div>
  );
}
