import { MessageCircle, RotateCcw, Sparkles, Truck } from "lucide-react";
import { FREE_SHIPPING_MIN, SHIPPING_PRICE } from "@/lib/promo";
import { BRAND_IDENTITY } from "@/lib/brand-identity";

/** Only terms already published on /shipping, /returns and the cart: no delivery-time or material promises. */
export function TrustBar() {
  const items = [
    { icon: Truck, title: "משלוח עד הבית", text: `${SHIPPING_PRICE.toFixed(2)} ₪, חינם מעל ${FREE_SHIPPING_MIN} ₪` },
    { icon: RotateCcw, title: "14 יום להחזרה", text: "בהתאם למדיניות ההחזרות" },
    { icon: Sparkles, title: "10% הנחה", text: "על ההזמנה הראשונה, אוטומטית בסל" },
    { icon: MessageCircle, title: "מענה בוואטסאפ", text: BRAND_IDENTITY.displayTelephone },
  ];
  return (
    <section aria-label="למה לקנות אצלנו">
      <ul className="grid grid-cols-2 border-y border-border lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className={`px-2.5 py-[22px] text-center ${i % 2 ? "border-s border-border" : ""} ${i >= 2 ? "border-t border-border lg:border-t-0" : ""} ${i === 2 ? "lg:border-s" : ""}`}>
            <Icon className="mx-auto mb-2.5 h-7 w-7" strokeWidth={1.4} aria-hidden="true" />
            <p className="text-sm font-bold">{title}</p>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground"><bdi>{text}</bdi></p>
          </li>
        ))}
      </ul>
    </section>
  );
}
