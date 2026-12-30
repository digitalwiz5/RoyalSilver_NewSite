import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/Header";
import { useCartSync } from "@/hooks/useCartSync";
import { Toaster } from "@/components/ui/sonner";
import { BestSellers } from "@/components/BestSellers";
import { NewArrivals, CategoryRail } from "@/components/NewArrivals";
import { TrustBar } from "@/components/TrustBar";
import { socialLinks } from "@/components/SocialLinks";
import { storefrontApiRequest, formatPrice, prettyHandle } from "@/lib/shopify";
import { pageMeta, canonical } from "@/lib/seo";
import { brandStructuredData } from "@/lib/brand-identity";
import { FREE_SHIPPING_MIN } from "@/lib/promo";

import { StudioImage } from "@/components/StudioImage";
import type { StudioPhotoName } from "@/lib/studio-media";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      ...pageMeta({
        title: "Royal Silver | רויאל סילבר — חנות תכשיטים",
        description:
          "Royal Silver | רויאל סילבר — חנות התכשיטים הרשמית ב־www.royalsilver.net. גלי טבעות, עגילים, שרשראות וצמידים לנשים ולגברים. ליצירת קשר: 050-242-6661.",
        path: "/",
        imageAlt: "Royal Silver — קולקציית תכשיטים",
      }),
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
    ],
    links: canonical("/"),
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(brandStructuredData(socialLinks.map((s) => s.href))),
      },
    ],
  }),

  component: Home,
});

const NOY_HANDLE = "סט-תכשיטים-זרקונים-4-חלקים";

/** Live Noy price from Shopify, so the banner never shows a stale amount. */
function useNoyPrice() {
  return useQuery({
    queryKey: ["product-price", NOY_HANDLE],
    queryFn: async () => {
      const res = await storefrontApiRequest(
        `query($handle: String!) { product(handle: $handle) { availableForSale priceRange { minVariantPrice { amount currencyCode } } } }`,
        { handle: NOY_HANDLE },
      );
      const p = res?.data?.product;
      return p?.availableForSale ? (p.priceRange.minVariantPrice as { amount: string; currencyCode: string }) : null;
    },
  });
}

const tilesBig = [
  { photo: "tile-necklaces", title: "שרשראות", slug: "necklaces" },
  { photo: "tile-earrings", title: "עגילים", slug: "earrings" },
] as const;
const tilesSmall = [
  { photo: "tile-bracelets", title: "צמידים", slug: "bracelets" },
  { photo: "tile-rings", title: "טבעות", slug: "rings" },
  { photo: "tile-sets", title: "סטים", slug: "sets" },
  { photo: "tile-men", title: "לגבר", slug: "men-necklaces" },
] as const;

function Tile({ photo, title, slug, big }: { photo: StudioPhotoName; title: string; slug: string; big?: boolean }) {
  return (
    <Link to="/category/$slug" params={{ slug }} className={`group relative block overflow-hidden bg-[#ece9e6] text-white ${big ? "aspect-square lg:aspect-[5/6]" : "aspect-[4/5]"}`}>
      <StudioImage name={photo} alt="" className="h-full w-full object-cover transition-transform duration-[800ms] group-hover:scale-[1.04]" />
      <span className="absolute inset-0 bg-gradient-to-b from-transparent from-45% to-black/55" />
      <span className="absolute inset-x-0 bottom-0 z-[2] flex flex-col items-center px-2.5 pb-[18px] text-center">
        <span className={`font-serif leading-[1.1] ${big ? "text-[clamp(24px,6vw,40px)]" : "text-[clamp(20px,5vw,30px)]"}`}>{title}</span>
        <span className="rs-btn-white rs-btn-white--sm mt-2.5">לקטגוריה</span>
      </span>
    </Link>
  );
}

function Home() {
  useCartSync();
  const { data: noyPrice } = useNoyPrice();
  const wrap = "mx-auto max-w-[1360px] px-[clamp(14px,3.4vw,40px)]";

  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <Header />
      <main id="main-content">
        {/* HERO: photo + black panel on desktop, photo with caption on phones */}
        <section className="relative overflow-hidden bg-[#ece9e6] text-white lg:grid lg:grid-cols-2 lg:bg-black">
          <div className="rs-hero-h">
            <StudioImage name="hero-chen" priority alt="חן לב עונדת שרשרת פרפר" className="h-full w-full object-cover object-[50%_20%]" />
          </div>
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-40% to-black/60 lg:hidden" />
          <div className="absolute inset-x-0 bottom-0 z-[2] px-[clamp(14px,3.4vw,40px)] pb-11 text-center lg:static lg:self-center lg:px-12 lg:pb-0">
            <p className="text-[13px] font-semibold">Royal Silver</p>
            <h1 className="my-2.5 font-serif text-[clamp(46px,12.5vw,104px)] leading-none">תכשיט שלא מורידים</h1>
            <p className="mx-auto mb-5 max-w-[44ch] text-[14.5px]">10% הנחה על ההזמנה הראשונה · משלוח חינם מעל {FREE_SHIPPING_MIN} ₪</p>
            <a href="#new-title" className="rs-btn-white">לקנייה</a>
          </div>
        </section>

        <NewArrivals />

        {/* NOY SET BANNER */}
        <Link to="/product/$handle" params={{ handle: prettyHandle(NOY_HANDLE) }} className="group relative block h-[min(78svh,680px)] overflow-hidden bg-[#ece9e6] text-white lg:grid lg:h-[min(82vh,720px)] lg:grid-cols-2 lg:bg-black">
          <StudioImage name="feature-noy" alt="חן עונדת את סט נוי" className="h-full w-full object-cover object-[50%_12%]" />
          <span className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-black/65 lg:hidden" />
          <span className="absolute inset-0 z-[2] flex flex-col items-center justify-end px-5 pb-9 text-center lg:static lg:justify-center lg:pb-0">
            <span className="font-serif text-[clamp(42px,11vw,92px)] leading-none">סט נוי</span>
            <span className="mb-[18px] mt-2.5 max-w-[36ch] text-[14.5px]">
              שרשרת, עגילים וצמיד תואמים{noyPrice ? `, ב־${formatPrice(noyPrice.amount, noyPrice.currencyCode)}` : ""}
            </span>
            <span className="rs-btn-white">לסט</span>
          </span>
        </Link>

        {/* CATEGORY TILES */}
        <section aria-label="קטגוריות" className={`${wrap} pt-2.5`}>
          <div className="grid gap-2.5 lg:grid-cols-2">
            {tilesBig.map((t) => <Tile key={t.slug} {...t} big />)}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {tilesSmall.map((t) => <Tile key={t.slug} {...t} />)}
          </div>
        </section>

        <CategoryRail slug="bracelets" title="צמידים" linkLabel="לכל הצמידים" />

        {/* MEN BANNER */}
        <Link to="/category/$slug" params={{ slug: "men-necklaces" }} className="group relative block h-[min(60svh,560px)] overflow-hidden bg-[#ece9e6] text-white">
          <StudioImage name="feature-men" alt="גבר עונד שרשרת מצפן" className="h-full w-full object-cover object-[50%_30%]" />
          <span className="absolute inset-0 bg-black/30" />
          <span className="absolute inset-0 z-[2] flex flex-col items-center justify-center p-5 text-center">
            <span className="font-serif text-[clamp(42px,11vw,92px)] leading-none">תכשיטי גברים</span>
            <span className="mb-[18px] mt-2.5 max-w-[36ch] text-[14.5px]">שרשראות וצמידים לגבר</span>
            <span className="rs-btn-white">לקולקציית הגברים</span>
          </span>
        </Link>

        <CategoryRail slug="men-bracelets" title="לגבר" linkLabel="לכל צמידי הגברים" />

        <BestSellers />

        {/* STRIP */}
        <p className="bg-black px-[clamp(14px,3.4vw,40px)] py-[22px] text-center font-serif text-[clamp(18px,4.4vw,26px)] text-white">
          תכשיטים לכל יום<span className="mx-3 opacity-50 max-[700px]:block max-[700px]:h-1.5 max-[700px]:text-[0px]" aria-hidden="true">·</span> יפה גם לבת 16, וגם לאמא שלה
        </p>

        {/* FOUNDERS */}
        <section aria-labelledby="founders-title" className={`${wrap} py-[clamp(44px,6vw,72px)]`}>
          <div className="grid items-center gap-7 lg:grid-cols-2 lg:gap-[72px]">
            <StudioImage name="founders-chen" alt="חן לב, מהבעלים של Royal Silver, עונדת שרשרת מהחנות" className="aspect-[4/5] w-full object-cover" />
            <div>
              <h2 id="founders-title" className="mb-3.5 font-serif text-[clamp(30px,6.4vw,46px)] leading-[1.1]">חן וליאור</h2>
              <p className="max-w-[52ch] text-[#333]">
                Royal Silver הוא העסק של חן לב ובן הזוג שלה, ליאור. חן בוחרת תכשיטים שמתאימים גם לנערה וגם לאמא שלה, ומצלמת איתם בעצמה.
              </p>
              <a href="https://wa.me/972502426661" target="_blank" rel="noopener noreferrer" className="rs-btn-ghost mt-6">לשאלות בוואטסאפ</a>
            </div>
          </div>
        </section>

        <div className={`${wrap} pb-[clamp(44px,6vw,72px)]`}><TrustBar /></div>
      </main>
      <Toaster position="top-center" />
    </div>
  );
}
