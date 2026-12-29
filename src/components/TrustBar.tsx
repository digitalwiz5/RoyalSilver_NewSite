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
    <section aria-label="למה לקנות אצלנו" className="border-y border-border">
      <ul className="container mx-auto grid grid-cols-2 md:grid-cols-4">
        {items.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className={`flex flex-col items-center gap-1.5 px-3 py-6 text-center ${i % 2 ? "" : "border-e border-border md:border-e"} ${i < 2 ? "border-b md:border-b-0 border-border" : ""} ${i === 1 ? "md:border-e" : ""}`}>
            <Icon className="h-5 w-5 mb-1" strokeWidth={1.3} aria-hidden="true" />
            <p className="text-sm font-medium">{title}</p>
            <p className="text-xs text-muted-foreground"><bdi>{text}</bdi></p>
          </li>
        ))}
      </ul>
    </section>
  );
}
