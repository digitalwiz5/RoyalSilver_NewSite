import { useEffect, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { storefrontApiRequest } from "@/lib/shopify";
import { useCartStore } from "@/stores/cartStore";
import { isPromoActive } from "@/lib/promo";
import { SAFE_MODE } from "@/lib/safe-mode";

/** Shopify discount "הרשמה לניוזלטר - 10% להזמנה ראשונה": 10% off, once per customer. */
export const WELCOME_CODE = "WELCOME10";
const STORAGE_KEY = "rs-signup-popup";
const SNOOZE_DAYS = 7;
const DELAY_MS = 20_000;

// Hebrew context: the site's other requests ask for English content (see SHOPIFY_CONTENT_LANGUAGE), and
// Shopify would otherwise send a returning customer's account email in English.
const CUSTOMER_CREATE = `
  mutation SignUp($input: CustomerCreateInput!) @inContext(language: HE) {
    customerCreate(input: $input) { customer { id } customerUserErrors { code field message } }
  }
`;

function readState(): { done?: boolean; snoozedAt?: number } {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { return {}; }
}
function writeState(value: { done?: boolean; snoozedAt?: number }) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* storage may be unavailable */ }
}

/** A random password is required by the Storefront API; the subscriber never uses it. */
function randomPassword() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("") + "Aa1!";
}

export function SignupPopup() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [consentMissing, setConsentMissing] = useState(false);

  useEffect(() => {
    if (SAFE_MODE || isPromoActive()) return; // the sale code gives the same 10% to everyone; start after the promo ends
    if (pathname.startsWith("/discount")) return;
    const state = readState();
    if (state.done) return;
    if (state.snoozedAt && Date.now() - state.snoozedAt < SNOOZE_DAYS * 86_400_000) return;
    const timer = window.setTimeout(() => {
      // Never interrupt someone who is already buying or still choosing cookie settings.
      const cartOpen = document.querySelector('[role="dialog"]');
      if (useCartStore.getState().items.length > 0 || cartOpen) return;
      setOpen(true);
    }, DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const close = (next: boolean) => {
    if (!next && status !== "done") writeState({ snoozedAt: Date.now() });
    setOpen(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // The button stays enabled: a locked button gave no feedback and visitors tapped it again and again.
    if (!consent) {
      setConsentMissing(true);
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) return;
    setStatus("sending");
    try {
      const data = await storefrontApiRequest(CUSTOMER_CREATE, {
        input: { email: email.trim(), password: randomPassword(), acceptsMarketing: true },
      });
      const errors = data?.data?.customerCreate?.customerUserErrors ?? [];
      // An existing customer gets the code too: TAKEN only means the email is already in the store.
      if (errors.length && !errors.every((x: { code: string }) => x.code === "TAKEN" || x.code === "CUSTOMER_DISABLED")) {
        setStatus("error");
        return;
      }
      await useCartStore.getState().applyDiscountCode(WELCOME_CODE);
      writeState({ done: true });
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent dir="rtl" className="max-w-sm text-center">
        {status === "done" ? (
          <>
            <DialogTitle className="font-serif text-2xl">ההטבה שלך מחכה בעגלה</DialogTitle>
            <DialogDescription className="text-foreground/80">
              קוד <b>{WELCOME_CODE}</b> נשמר ויופעל אוטומטית בעגלה: 10% הנחה על ההזמנה הראשונה.
            </DialogDescription>
            <Button variant="hero" className="w-full mt-2" onClick={() => setOpen(false)}>להמשיך לקנות</Button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <DialogTitle className="font-serif text-2xl">10% הנחה להזמנה הראשונה</DialogTitle>
            <DialogDescription className="text-foreground/80">
              השאירי מייל וקבלי קוד הנחה מיידי, ועדכונים על קולקציות חדשות ומבצעים.
            </DialogDescription>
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
            <label
              className={`flex items-start gap-3 py-1 text-xs text-right cursor-pointer ${consentMissing ? "text-destructive" : "text-muted-foreground"}`}
            >
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (e.target.checked) setConsentMissing(false);
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-foreground"
              />
              <span>
                אני מסכימה לקבל מ-Royal Silver דיוור שיווקי במייל. אפשר להסיר בכל עת.{" "}
                <a href="/privacy" className="underline">מדיניות פרטיות</a>
              </span>
            </label>
            {consentMissing && (
              <p className="text-xs text-destructive" role="alert">
                כדי לקבל את הקוד צריך לסמן את ההסכמה לקבלת דיוור.
              </p>
            )}
            {status === "error" && <p className="text-xs text-destructive">משהו השתבש. אפשר לנסות שוב.</p>}
            <Button type="submit" variant="hero" className="w-full" disabled={status === "sending"}>
              {status === "sending" ? "שולחים…" : "לקבלת הקוד"}
            </Button>
            <button type="button" onClick={() => close(false)} className="text-xs text-muted-foreground underline">
              לא תודה
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
