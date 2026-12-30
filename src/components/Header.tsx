import { Link, useLocation } from "@tanstack/react-router";
import { HOME_ONLY_HANDLES, PRETTY_TO_REAL_HANDLE } from "@/lib/handles";
import { promoBannerText, isPromoActive, STANDING_BANNER } from "@/lib/promo";
import { Menu } from "lucide-react";
import { WishlistDrawer } from "@/components/WishlistDrawer";
import { StudioImage } from "@/components/StudioImage";
import { useState } from "react";
import { CartDrawer } from "@/components/CartDrawer";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type SiteLink = { label: string; slug?: string; to?: "/gifts" | "/" };
const catLinks: SiteLink[] = [
  { label: "חדש באתר", to: "/" },
  { label: "שרשראות", slug: "necklaces" },
  { label: "עגילים", slug: "earrings" },
  { label: "צמידים", slug: "bracelets" },
  { label: "טבעות", slug: "rings" },
  { label: "סטים", slug: "sets" },
  { label: "גברים", slug: "men-necklaces" },
  { label: "מתנות", to: "/gifts" },
];
const menuLinks: SiteLink[] = [
  ...catLinks.slice(1, 6),
  { label: "שרשראות גברים", slug: "men-necklaces" },
  { label: "צמידים גברים", slug: "men-bracelets" },
  { label: "מתנות", to: "/gifts" },
];
const menuFeatured = [
  { label: "שרשראות", slug: "necklaces", photo: "tile-necklaces" as const },
  { label: "עגילים", slug: "earrings", photo: "tile-earrings" as const },
];
function linkProps(item: SiteLink) {
  if (item.slug) return { to: "/category/$slug" as const, params: { slug: item.slug } };
  if (item.to === "/gifts") return { to: "/gifts" as const };
  return { to: "/" as const, hash: "new-title" };
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [catsAtEnd, setCatsAtEnd] = useState(false);
  const pathname = useLocation({ select: (l) => l.pathname });
  const productMatch = pathname.match(/^\/product\/(.+)$/);
  const productHandle = productMatch ? decodeURIComponent(productMatch[1]) : null;
  const isHomeOnlyProduct =
    productHandle !== null &&
    (HOME_ONLY_HANDLES.has(productHandle) ||
      HOME_ONLY_HANDLES.has(PRETTY_TO_REAL_HANDLE[productHandle] ?? ""));

  const isActive = (slug: string) => pathname === `/category/${slug}`;

  return (
    <header className="sticky top-0 z-40 bg-background border-b border-border">
      <div className="bg-black text-white text-center text-[13px] py-2 px-3">
        {isPromoActive()
          ? promoBannerText()
          : isHomeOnlyProduct
            ? `${STANDING_BANNER} • 2–5 ימי עסקים`
            : STANDING_BANNER}
      </div>
      <div className="mx-auto grid h-[62px] max-w-[1360px] grid-cols-[1fr_auto_1fr] items-center px-[clamp(14px,3.4vw,40px)] lg:h-[78px]" dir="rtl">
        <div className="flex items-center">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button type="button" className="grid h-11 w-11 place-items-center hover:opacity-70" aria-label="תפריט">
                <Menu className="h-6 w-6" strokeWidth={1.4} />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(420px,92%)] p-0 flex flex-col" dir="rtl">
              <SheetHeader className="h-[58px] justify-center border-b border-border ps-5 pe-5 pr-14">
                <SheetTitle className="font-sans text-[17px] font-bold text-right">תפריט</SheetTitle>
              </SheetHeader>
              <nav aria-label="תפריט ראשי" className="flex-1 overflow-y-auto px-5 pb-6">
                {[...menuLinks].map((item) => (
                  <Link
                    key={item.label}
                    {...linkProps(item)}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between border-b border-border py-[15px] text-[15.5px] font-semibold"
                  >
                    {item.label}
                    <span aria-hidden="true">‹</span>
                  </Link>
                ))}
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  {menuFeatured.map((f) => (
                    <Link key={f.slug} to="/category/$slug" params={{ slug: f.slug }} onClick={() => setOpen(false)} className="relative block aspect-square overflow-hidden text-white">
                      <StudioImage name={f.photo} alt="" className="h-full w-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-2 pb-2.5 pt-6 text-center font-bold">{f.label}</span>
                    </Link>
                  ))}
                </div>
                <p className="mt-5 text-[13.5px] text-muted-foreground">שאלה על מידה או מתנה? <a href="https://wa.me/972502426661" target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline">כתבו לנו בוואטסאפ</a></p>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
        <Link to="/" className="rs-wordmark" aria-label="Royal Silver — דף הבית">
          <span>ROYAL SILVER</span>
          <i aria-hidden="true" />
        </Link>
        <div className="flex items-center justify-end gap-0.5">
          <WishlistDrawer />
          <CartDrawer />
        </div>
      </div>
      <div className="rs-cats-wrap" data-end={catsAtEnd}>
      <nav
        aria-label="קטגוריות"
        className="rs-cats flex overflow-x-auto border-t border-border lg:justify-center"
        onScroll={(e) => {
          const el = e.currentTarget;
          setCatsAtEnd(Math.abs(el.scrollLeft) + el.clientWidth >= el.scrollWidth - 4);
        }}
      >
        {catLinks.map((item) => (
          <Link
            key={item.label}
            {...linkProps(item)}
            aria-current={"slug" in item && item.slug && isActive(item.slug) ? "page" : undefined}
            className={`relative flex-none whitespace-nowrap px-3.5 py-[11px] text-[13.5px] font-semibold lg:px-5 lg:py-[13px] lg:text-sm ${"slug" in item && item.slug && isActive(item.slug) ? "underline underline-offset-[6px]" : ""}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      </div>
    </header>
  );
}
