import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/cartStore";
import { readSignupState, subscribeEmail, isValidEmail } from "@/lib/subscribe";
import { clarityEvent } from "@/lib/clarity";

/** Optional email box in the cart: subscribes with consent and pre-fills the email at checkout.
 * Hidden for shoppers who already subscribed (popup or here). */
export function CartEmailCapture({ discountApplied = false }: { discountApplied?: boolean }) {
  const setBuyerEmail = useCartStore((s) => s.setBuyerEmail);
  const [hidden, setHidden] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");

  useEffect(() => {
    setHidden(Boolean(readSignupState().done));
  }, []);

  if (hidden && status !== "done") return null;

  if (status === "done") {
    return <p className="text-xs text-center text-muted-foreground">✓ נרשמת בהצלחה. המייל שלך יתמלא אוטומטית בקופה.</p>;
  }

  if (!expanded) {
    return (
      <button
        type="button"
        className="w-full border border-dashed border-border p-3 text-xs text-right leading-relaxed hover:border-foreground"
        onClick={() => { setExpanded(true); clarityEvent("cart_email_open"); }}
      >
        {discountApplied ? (
          <>
            <span className="font-medium">ההנחה כבר בסל, אין צורך לעשות דבר.</span>{" "}
            <span className="text-muted-foreground">רוצה גם עדכונים על קולקציות? אפשר להשאיר מייל (לא חובה).</span>
          </>
        ) : (
          <>
            <span className="font-medium">רוצה הטבות לפני כולן?</span>{" "}
            <span className="text-muted-foreground">השאירי מייל, והוא גם יתמלא בשבילך בקופה.</span>
          </>
        )}
      </button>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent || !isValidEmail(email)) return;
    setStatus("sending");
    try {
      if (!(await subscribeEmail(email))) { setStatus("error"); return; }
      await setBuyerEmail(email);
      clarityEvent("cart_email_saved");
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  return (
    <form onSubmit={submit} className="border border-border p-3 space-y-2">
      <input
        type="email"
        required
        dir="ltr"
        autoComplete="email"
        inputMode="email"
        placeholder="המייל שלך"
        aria-label="כתובת מייל"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full border border-border px-3 py-2 text-sm bg-background text-right"
      />
      <label className="flex items-start gap-2 text-[11px] text-right text-muted-foreground">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" required />
        <span>
          אני מסכימה לקבל מ-Royal Silver דיוור שיווקי במייל. אפשר להסיר בכל עת.{" "}
          <a href="/privacy" className="underline">מדיניות פרטיות</a>
        </span>
      </label>
      {status === "error" && <p className="text-[11px] text-destructive">משהו השתבש. אפשר לנסות שוב.</p>}
      <Button type="submit" variant="outline" size="sm" className="w-full" disabled={status === "sending" || !consent}>
        {status === "sending" ? "שומרים…" : "שמירה"}
      </Button>
    </form>
  );
}
