import { useEffect, useState } from "react";
import { PROMO_LABEL, isPromoActive, promoCountdownText } from "@/lib/promo";

/**
 * Top bar during the promo: the offer plus a live countdown to its real end in Shopify.
 * The clock starts after mount so the server render and the first client render match.
 * Renders nothing before the promo starts or after it ends.
 */
export function PromoBanner({ fallback }: { fallback: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) return <>{isPromoActive() ? PROMO_LABEL : fallback}</>;
  if (!isPromoActive(now)) return <>{fallback}</>;
  return (
    <>
      {PROMO_LABEL}
      <span className="mx-2" aria-hidden="true">
        ·
      </span>
      <span>
        נגמר בעוד{" "}
        <span className="tabular-nums font-semibold" dir="ltr">
          {promoCountdownText(now)}
        </span>
      </span>
    </>
  );
}
