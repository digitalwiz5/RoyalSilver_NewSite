import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ShoppingBag, Minus, Plus, Trash2, Loader2, RefreshCw, Shield } from "lucide-react";
import { useCartStore, SHIPPING_OPTIONS, NO_SHIPPING_HANDLES, type ShippingMethod } from "@/stores/cartStore";
import { formatPrice, formatSizeValue } from "@/lib/shopify";
import { IRIS_CODE, IRIS_MESSAGE } from "@/lib/cart-discounts";
import { PROMO_CODE, PROMO_CART_LABEL, WELCOME_CODE, OPEN_CART_EVENT, freeShippingStatus, isPromoActive } from "@/lib/promo";
import { CartEmailCapture } from "@/components/CartEmailCapture";
import { CartAddOns } from "@/components/CartAddOns";
import { clarityEvent } from "@/lib/clarity";

export function CartDrawer() {
  const [open, setOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const {
    items,
    isLoading,
    isSyncing,
    updateQuantity,
    removeItem,
    prepareCheckout,
    syncCart,
    markCheckoutStarted,
    shippingMethod,
    setShippingMethod,
    discountCode,
    discountApplicable,
    discountError,
    isApplyingDiscount,
    applyDiscountCode,
    removeDiscountCode,
    discountAmount,
    merchandiseSubtotal,
    merchandiseTotal,
    refreshCartCost,
  } = useCartStore();
  const totalItems = items.reduce((s, i) => s + i.quantity, 0);
  const totalPrice = items.reduce((s, i) => s + parseFloat(i.price.amount) * i.quantity, 0);
  const currency = items[0]?.price.currencyCode || "ILS";
  const requiresHomeDelivery = false;
  const effectiveShippingMethod: ShippingMethod = "home";
  const allNoShipping = items.length > 0 && items.every((i) => NO_SHIPPING_HANDLES.includes(i.product.node.handle));
  // Free shipping is judged only on Shopify's returned amounts; while they update, nothing is promised.
  const costKnown = merchandiseTotal !== null;
  const shippingState = costKnown ? freeShippingStatus(merchandiseSubtotal ?? totalPrice, merchandiseTotal) : null;
  const freeShipping = Boolean(shippingState?.free);
  const shippingCost = allNoShipping || freeShipping ? 0 : SHIPPING_OPTIONS[effectiveShippingMethod].price;
  const missingForFreeShipping = !allNoShipping && shippingState && !shippingState.free ? shippingState.missing : 0;
  const grandTotal = costKnown ? merchandiseTotal + shippingCost : null;
  const symbol = currency === "ILS" ? "₪" : currency;
  const fmt = (n: number) =>
    `${n.toLocaleString("he-IL", { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}${symbol}`;


  useEffect(() => {
    const openCart = () => setOpen(true);
    window.addEventListener(OPEN_CART_EVENT, openCart);
    return () => window.removeEventListener(OPEN_CART_EVENT, openCart);
  }, []);

  useEffect(() => {
    if (!open) return;
    clarityEvent("cart_open");
    setCheckoutError(null);
    syncCart();
  }, [open, syncCart]);

  useEffect(() => {
    // A cart change in progress refreshes the cost itself when Shopify answers.
    if (items.length && !useCartStore.getState().isLoading) refreshCartCost();
  }, [items, discountApplicable, refreshCartCost]);

  useEffect(() => {
    if (shippingMethod !== "home") void setShippingMethod("home");
  }, [requiresHomeDelivery, shippingMethod, setShippingMethod]);

  // Checkout opens in the same tab: a background tab looked like the button did nothing.
  const handleCheckout = async () => {
    if (checkingOut) return;
    setCheckingOut(true);
    setCheckoutError(null);
    clarityEvent("checkout_click");
    try {
      const url = await prepareCheckout();
      if (!url) {
        clarityEvent("checkout_no_url");
        if (useCartStore.getState().items.length) setCheckoutError("לא הצלחנו לפתוח את דף התשלום. נסו שוב בעוד רגע.");
        return;
      }
      markCheckoutStarted();
      clarityEvent("checkout_redirect");
      // Give Clarity a moment to upload the checkout events: leaving the page at once dropped them.
      await new Promise((resolve) => window.setTimeout(resolve, 300));
      window.location.assign(url);
    } catch {
      clarityEvent("checkout_error");
      setCheckoutError("לא הצלחנו לפתוח את דף התשלום. נסו שוב בעוד רגע.");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          className="relative p-2 hover:opacity-70 transition-opacity"
          aria-label="עגלת קניות"
        >
          <ShoppingBag className="h-5 w-5" strokeWidth={1.25} />
          {totalItems > 0 && (
            <span className="absolute -top-1 -left-1 h-4 w-4 rounded-full bg-foreground text-background text-[10px] flex items-center justify-center">
              {totalItems}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="left" className="w-full sm:max-w-md flex flex-col" dir="rtl">
        <SheetHeader>
          <SheetTitle className="font-serif text-2xl tracking-wide">העגלה שלי</SheetTitle>
          <SheetDescription>
            {totalItems === 0
              ? "העגלה ריקה"
              : totalItems === 1
                ? "פריט אחד בעגלה"
                : `${totalItems} פריטים בעגלה`}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col flex-1 pt-6 min-h-0 overflow-y-auto overflow-x-hidden">
          {items.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <ShoppingBag className="h-10 w-10 mx-auto mb-3 opacity-40" strokeWidth={1} />
                <p className="text-sm">העגלה ריקה</p>
              </div>
            </div>
          ) : (
            <>
              <div className="pr-1 space-y-5">
                {items.map((item) => (
                  <div key={item.variantId} className="flex gap-4 pb-5 border-b border-border">
                    <div className="w-20 h-24 bg-secondary overflow-hidden flex-shrink-0">
                      {(item.imageUrl || item.product.node.images?.edges?.[0]?.node) && (
                        <img
                          src={item.imageUrl ?? item.product.node.images.edges[0].node.url}
                          alt={item.product.node.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-serif text-base">{item.product.node.title}</h4>
                      {(() => {
                        const options = item.selectedOptions.filter(
                          (o) =>
                            o.value !== "Default Title" &&
                            o.name.toLowerCase() !== "title" &&
                            o.value.trim() !== "",
                        );
                        return options.length > 0 ? (
                          <p className="text-xs text-muted-foreground mt-1" dir="rtl">
                            {options.map((o) => formatSizeValue(o.value)).join(" • ")}
                          </p>
                        ) : null;
                      })()}
                      <p className="mt-2 text-sm">{formatPrice(item.price.amount, item.price.currencyCode)}</p>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center border border-border">
                          <button
                            className="h-9 w-9 flex items-center justify-center hover:bg-secondary"
                            aria-label={item.quantity === 1 ? "הסרת הפריט" : "הפחתת כמות"}
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2 text-sm tabular-nums" aria-live="polite">{item.quantity}</span>
                          <button
                            className="h-9 w-9 flex items-center justify-center hover:bg-secondary"
                            aria-label="הוספת יחידה"
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          className="h-9 w-9 flex items-center justify-center text-muted-foreground hover:text-foreground"
                          aria-label="הסרת הפריט מהעגלה"
                          onClick={() => removeItem(item.variantId)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                <CartAddOns onNavigate={() => setOpen(false)} missingForFreeShipping={missingForFreeShipping} />
              </div>

              <div className="mt-5 pt-4 border-t border-border space-y-4">
                <div className="space-y-2">
                  {discountApplicable && discountCode ? (
                    <div className="flex items-center justify-between border border-foreground p-3 text-sm">
                      <span className="min-w-0 leading-relaxed">
                        {discountCode.toLowerCase() === IRIS_CODE
                          ? IRIS_MESSAGE
                          : discountCode.toUpperCase() === WELCOME_CODE
                            ? <><b>✓ 10% הנחה על ההזמנה הראשונה הופעלה</b><br /><span className="text-[11px] text-muted-foreground">ההנחה תקפה להזמנה ראשונה בלבד ותיבדק בקופה</span></>
                            : `הקוד ${discountCode} הוחל בהצלחה`}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isApplyingDiscount}
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => removeDiscountCode()}
                      >
                        הסרה
                      </Button>
                    </div>
                  ) : !showCodeInput && isPromoActive() ? (
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full border-foreground"
                        disabled={isApplyingDiscount}
                        onClick={() => applyDiscountCode(PROMO_CODE)}
                      >
                        {isApplyingDiscount ? <Loader2 className="h-4 w-4 animate-spin" /> : PROMO_CART_LABEL}
                      </Button>
                      <button
                        type="button"
                        className="text-[11px] text-muted-foreground underline"
                        onClick={() => setShowCodeInput(true)}
                      >
                        יש לי קוד אחר
                      </button>
                    </div>
                  ) : !showCodeInput ? (
                    <button
                      type="button"
                      className="text-[11px] text-muted-foreground underline"
                      onClick={() => setShowCodeInput(true)}
                    >
                      יש לי קוד קופון
                    </button>
                  ) : (
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        applyDiscountCode(codeInput);
                      }}
                    >
                      <input
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        placeholder="הזינו קוד קופון"
                        maxLength={40}
                        aria-label="קוד קופון"
                        className="min-w-0 flex-1 border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground"
                      />
                      <Button type="submit" variant="outline" disabled={isApplyingDiscount || !codeInput.trim()}>
                        {isApplyingDiscount ? <Loader2 className="h-4 w-4 animate-spin" /> : "החלה"}
                      </Button>
                    </form>
                  )}
                  {discountError && <p className="text-[11px] text-destructive">{discountError}</p>}
                </div>

                <div className="space-y-2 text-sm">

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">סכום ביניים</span>
                    <span>{fmt(merchandiseSubtotal ?? totalPrice)}</span>
                  </div>
                  {discountApplicable && discountAmount !== null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">הנחה{discountCode ? ` (${discountCode})` : ""}</span>
                      <span className="font-medium">−{fmt(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{SHIPPING_OPTIONS[effectiveShippingMethod].label}</span>
                    <span className={shippingCost === 0 && costKnown ? "text-muted-foreground" : "font-medium"}>
                      {!costKnown && !allNoShipping ? "…" : shippingCost === 0 ? "חינם" : fmt(shippingCost)}
                    </span>
                  </div>
                </div>
                <CartEmailCapture />
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          // Always visible at the bottom of the drawer, outside the scrolling list,
          // so shoppers on phones see the checkout button without scrolling.
          <div className="shrink-0 border-t border-border bg-background pt-3 pb-1 space-y-2">
            {!allNoShipping && (
              // Fixed height: the bar and its line keep their place while the amounts update (no layout shift).
              <div className="h-9" aria-live="polite">
                <p className="text-xs text-center">
                  {!shippingState
                    ? <span className="text-muted-foreground">בודקים משלוח חינם…</span>
                    : freeShipping
                      ? <span className="font-medium">✓ ההזמנה הזו נשלחת בחינם</span>
                      : <span className="text-muted-foreground">עוד {fmt(missingForFreeShipping)} ומשלוח חינם (במקום {fmt(SHIPPING_OPTIONS.home.price)})</span>}
                </p>
                <div className="mt-1.5 h-1 w-full bg-secondary overflow-hidden" role="progressbar" aria-label="התקדמות למשלוח חינם" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((shippingState?.progress ?? 0) * 100)}>
                  <div className="h-full bg-foreground transition-[width] duration-500" style={{ width: `${Math.round((shippingState?.progress ?? 0) * 100)}%` }} />
                </div>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="font-serif">סה"כ לתשלום{shippingCost > 0 ? " (כולל משלוח)" : ""}</span>
              <span className="font-medium tabular-nums">
                {grandTotal === null ? "מעדכנים…" : fmt(grandTotal)}
              </span>
            </div>
            <Button
              variant="hero"
              size="lg"
              className="w-full"
              disabled={isLoading || isSyncing || isApplyingDiscount || checkingOut}
              onClick={handleCheckout}
            >
              {checkingOut ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> מעבירים לתשלום מאובטח…</>
              ) : isLoading || isSyncing || isApplyingDiscount ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> מעדכנים את העגלה…</>
              ) : grandTotal !== null ? `מעבר לתשלום • ${fmt(grandTotal)}` : "מעבר לתשלום"}
            </Button>
            {checkoutError && <p role="alert" className="text-xs text-center text-destructive">{checkoutError}</p>}
            <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><RefreshCw className="h-3 w-3" />14 יום להחזרה</span>
              <span className="flex items-center gap-1"><Shield className="h-3 w-3" />תשלום מאובטח באשראי או bit</span>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
