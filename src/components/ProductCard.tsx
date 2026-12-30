import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useCartStore } from "@/stores/cartStore";
import { prettyHandle, formatPrice, discountPercent, type ShopifyProduct } from "@/lib/shopify";
import { useWishlist } from "@/stores/wishlistStore";

import { subtitleForHandle } from "@/lib/subtitles";
import { productSubtitle } from "@/lib/product-content";
import { Heart, Loader2 } from "lucide-react";
import { MAAYAN_HANDLE, MAAYAN_IMAGES } from "@/lib/maayan";
import { MATAR_HANDLE } from "@/lib/matar";
import { OMER_HANDLE, guyImages } from "@/lib/omer";
import { mensBraceletCardCopy } from "@/lib/mens-bracelet-cards";
import { IDAN_HANDLE, IDAN_IMAGES } from "@/lib/idan";
import { SHAY_HANDLE, SHAY_SUBTITLE } from "@/lib/shay";
import { Button } from "@/components/ui/button";
import { choiceLabel, requiresProductSelection } from "@/lib/product-presentation";
import { RatingLine, useProductRating } from "@/components/ProductReviews";
import { EITAN_HANDLE, eitanImages } from "@/lib/eitan";

const EFRAT_HANDLE = "שרשרת-כסף-925-עניבה-עם-טיפה-משובצת-באבני-זרקון";
// סט נוי — קולאז' מאושר, מוצג בשלמותו ללא חיתוך
const NOY_HANDLE = "סט-תכשיטים-זרקונים-4-חלקים";

// Card and gallery lead images always follow the Shopify media order —
// the store owner manages image order in Shopify, with no per-product code overrides.


function isInfographicImage(img: { node: { altText: string | null } }) {
  return /מדריך|טבלת|מידות|infographic|קולאז|collage|grid|6 תמונות|שישה/i.test(img.node.altText || "");
}

/** showAction: a visible add/choose button under the price (homepage grids), not only on hover. */
export function ProductCard({ product, categorySlug, showAction = true }: { product: ShopifyProduct; categorySlug?: string; showAction?: boolean }) {
  const node = product.node;
  const variant = node.handle === "שרשרת-מגן-דוד-ה-לבן"
    ? node.variants.edges.find((edge) => edge.node.sku === "JNM1118-1")?.node
    : node.handle === EFRAT_HANDLE
      ? node.variants.edges.find((edge) => edge.node.sku === "JNW1022-3")?.node
      : node.handle === "עגיל-כסף-חישוק-משובץ-דגם-לוטוס-לבן"
        ? node.variants.edges.find((edge) => edge.node.sku === "JEW1001-1")?.node
        : node.variants.edges[0]?.node;
  const allImages = node.handle === EITAN_HANDLE ? eitanImages(node) : node.handle === IDAN_HANDLE ? IDAN_IMAGES : node.handle === MAAYAN_HANDLE ? MAAYAN_IMAGES : node.handle === OMER_HANDLE ? guyImages(node) : node.images.edges;
  const images = allImages;
  const subtitle = productSubtitle(node, node.handle === SHAY_HANDLE ? SHAY_SUBTITLE : subtitleForHandle(node.handle));
  const isMensBraceletCard = categorySlug === "men-bracelets";
  const cardCopy = isMensBraceletCard
    ? mensBraceletCardCopy(node.title, node.variants.edges.map(({ node: item }) => item.sku), subtitle || node.description)
    : { title: node.handle === SHAY_HANDLE ? "עגילי שי" : node.title, description: subtitle };
  const hasPriceRange = new Set(node.variants.edges.map((v) => v.node.price.amount)).size > 1;
  const needsSelection = requiresProductSelection(node) && node.handle !== "שרשרת-מגן-דוד-ה-לבן";

  const rating = useProductRating(node.handle, node.id);
  const [hover, setHover] = useState(false);
  const addItem = useCartStore((s) => s.addItem);
  const isLoading = useCartStore((s) => s.isLoading);

  const onAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (needsSelection) return;
    if (!variant?.availableForSale) return;
    await addItem({
      product,
      variantId: variant.id,
      variantTitle: variant.title,
      price: variant.price,
      quantity: 1,
      selectedOptions: variant.selectedOptions || [],
    });
  };

  const leadIsInfographic = node.handle === SHAY_HANDLE || node.handle === "טבעת-כסף-זרקון-ריבוע" || node.handle === NOY_HANDLE || node.handle === IDAN_HANDLE || node.handle === MAAYAN_HANDLE || node.handle === MATAR_HANDLE || (images[0] ? isInfographicImage(images[0]) : false);
  const hoverIsInfographic = node.handle === SHAY_HANDLE || node.handle === "טבעת-כסף-זרקון-ריבוע" || node.handle === NOY_HANDLE || node.handle === IDAN_HANDLE || node.handle === MAAYAN_HANDLE || node.handle === MATAR_HANDLE || (images[1] ? isInfographicImage(images[1]) : false);

  const percent = discountPercent(node.priceRange.minVariantPrice.amount, node.compareAtPriceRange?.minVariantPrice.amount);
  const fav = useWishlist((st) => st.items.some((i) => i.handle === prettyHandle(node.handle)));
  const toggleFav = useWishlist((st) => st.toggle);
  const onFav = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFav({
      handle: prettyHandle(node.handle),
      title: cardCopy.title,
      image: images[0]?.node.url,
      price: node.priceRange.minVariantPrice.amount,
      currency: node.priceRange.minVariantPrice.currencyCode,
    });
  };
  const soldOut = !needsSelection && !variant?.availableForSale;

  return (
    <Link
      to="/product/$handle"
      params={{ handle: prettyHandle(node.handle) }}
      className="group relative block text-center"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="relative aspect-square overflow-hidden bg-[var(--soft)]">
        {images[0] && (
          <img
            src={images[0].node.url}
            alt={images[0].node.altText || node.title}
            loading="lazy"
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${leadIsInfographic ? "object-contain" : "object-cover"}`}
            style={{ opacity: hover && images[1] ? 0 : 1 }}
          />
        )}
        {images[1] && (
          <img
            src={images[1].node.url}
            alt=""
            loading="lazy"
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${hoverIsInfographic ? "object-contain" : "object-cover"}`}
            style={{ opacity: hover ? 1 : 0 }}
          />
        )}
        {percent !== null && (
          <span className="absolute start-2.5 top-2.5 z-[2] grid h-[46px] w-[46px] place-items-center rounded-full bg-black text-[11.5px] font-bold leading-tight text-white" aria-label={`${percent}% הנחה`}>
            <bdi>-{percent}%</bdi>
          </span>
        )}
        <button
          type="button"
          onClick={onFav}
          aria-pressed={fav}
          aria-label={fav ? `הסרה מהשמורים: ${cardCopy.title}` : `שמירה: ${cardCopy.title}`}
          className="absolute end-1.5 top-1.5 z-[3] grid h-10 w-10 place-items-center"
        >
          <Heart className="h-[21px] w-[21px]" strokeWidth={1.6} fill={fav ? "currentColor" : "none"} />
        </button>
        {!showAction && !needsSelection && (
          <Button
            variant="ghost"
            onClick={onAdd}
            disabled={isLoading || !variant?.availableForSale}
            className="absolute bottom-3 left-3 right-3 bg-white text-black text-xs py-3 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black hover:text-white disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="h-3 w-3 animate-spin mx-auto" /> : variant?.availableForSale ? "הוספה לסל" : "אזל מהמלאי"}
          </Button>
        )}
      </div>
      <h3 className="mt-2.5 px-1 font-sans text-sm leading-[1.35] line-clamp-2">{cardCopy.title}</h3>
      {rating && <RatingLine average={rating.average} count={rating.count} className="mt-1 px-1 text-[11.5px] text-muted-foreground" />}
      {isMensBraceletCard && (
        <p className="mt-1.5 px-1 text-[12.5px] text-muted-foreground leading-5 line-clamp-2 h-10">{cardCopy.description}</p>
      )}
      <p className="mt-1 text-[15px] font-bold">
        {hasPriceRange && <span className="font-normal text-[13px]">החל מ־</span>}
        {formatPrice(node.priceRange.minVariantPrice.amount, node.priceRange.minVariantPrice.currencyCode)}
        {percent !== null && node.compareAtPriceRange && (
          <s className="ms-2.5 inline-block text-[13px] font-normal text-[#888]">
            <span className="sr-only">במקום </span>{formatPrice(node.compareAtPriceRange.minVariantPrice.amount, node.compareAtPriceRange.minVariantPrice.currencyCode)}
          </s>
        )}
      </p>
      {showAction && (
        needsSelection || soldOut ? (
          <span className="mt-3 flex min-h-[42px] items-center justify-center px-2 text-[13px] font-bold shadow-[inset_0_0_0_1px_#000] transition-colors group-hover:bg-black group-hover:text-white">
            {soldOut ? "אזל מהמלאי" : node.handle === SHAY_HANDLE ? "בחירת גודל וצבע" : choiceLabel(node)}
          </span>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            disabled={isLoading}
            className="mt-3 flex min-h-[42px] w-full items-center justify-center px-2 text-[13px] font-bold shadow-[inset_0_0_0_1px_#000] transition-colors hover:bg-black hover:text-white disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : "הוספה לסל"}
          </button>
        )
      )}
    </Link>
  );
}
