import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useWishlist } from "@/stores/wishlistStore";
import { formatPrice } from "@/lib/shopify";

export function WishlistDrawer() {
  const items = useWishlist((s) => s.items);
  const remove = useWishlist((s) => s.remove);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []); // stored list exists only in the browser
  const count = mounted ? items.length : 0;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button" className="relative grid h-11 w-11 place-items-center hover:opacity-70" aria-label={count ? `השמורים שלי (${count})` : "השמורים שלי"}>
          <Heart className="h-[22px] w-[22px]" strokeWidth={1.4} />
          {count > 0 && (
            <span className="absolute top-1 end-0.5 min-w-[17px] h-[17px] rounded-full bg-black px-1 text-[10.5px] font-bold leading-[17px] text-white text-center">{count}</span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(420px,92%)] flex flex-col p-0" dir="rtl">
        <SheetHeader className="h-[58px] justify-center border-b border-border ps-5 pe-5 pr-14">
          <SheetTitle className="font-sans text-[17px] font-bold text-right">השמורים שלי</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 pb-6">
          {items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-bold mb-2">עוד לא שמרת תכשיטים</p>
              <p className="text-sm text-muted-foreground mb-5">לחיצה על הלב בכרטיס מוצר שומרת אותו כאן.</p>
              <button type="button" onClick={() => setOpen(false)} className="rs-btn-solid">להמשך גלישה</button>
            </div>
          ) : (
            <ul>
              {items.map((i) => (
                <li key={i.handle} className="grid grid-cols-[72px_1fr] gap-3 border-b border-border py-3.5">
                  <Link to="/product/$handle" params={{ handle: i.handle }} onClick={() => setOpen(false)} className="block h-[72px] w-[72px] bg-secondary">
                    {i.image && <img src={i.image} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </Link>
                  <div>
                    <Link to="/product/$handle" params={{ handle: i.handle }} onClick={() => setOpen(false)} className="text-sm font-semibold leading-snug hover:underline">{i.title}</Link>
                    <p className="text-[12.5px] text-muted-foreground">{formatPrice(i.price, i.currency)}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <Link to="/product/$handle" params={{ handle: i.handle }} onClick={() => setOpen(false)} className="text-sm font-bold underline underline-offset-4">לבחירה והוספה לסל</Link>
                      <button type="button" onClick={() => remove(i.handle)} className="text-xs text-muted-foreground underline">הסרה</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
