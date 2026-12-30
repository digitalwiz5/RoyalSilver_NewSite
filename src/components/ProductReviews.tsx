import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchReviews, reviewsForProduct } from "@/lib/reviews";
import { REVIEW_LIMITS, validateReview } from "@/lib/review-submission";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-sm tracking-wider" aria-label={`דירוג ${rating} מתוך 5`}>
      {"★".repeat(rating)}
      <span className="text-muted-foreground/40">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

/** Average and count of this product's own approved reviews (none: null). Same cached query as the reviews section. */
export function useProductRating(handle: string, productId?: string) {
  const { data: all = [] } = useQuery({ queryKey: ["customer-reviews"], queryFn: fetchReviews, staleTime: 10 * 60_000 });
  const own = all.filter((r) => r.productHandle === handle || (productId && r.productId === productId));
  if (!own.length) return null;
  return { average: own.reduce((sum, r) => sum + r.rating, 0) / own.length, count: own.length };
}

export function RatingLine({ average, count, className = "" }: { average: number; count: number; className?: string }) {
  const rounded = Math.round(average);
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${className}`}>
      <span aria-hidden="true" className="tracking-wider">{"★".repeat(rounded)}<span className="text-muted-foreground/40">{"★".repeat(5 - rounded)}</span></span>
      <span className="sr-only">דירוג {average.toFixed(1)} מתוך 5,</span>
      <span>{average.toFixed(1)} · {count} {count === 1 ? "ביקורת" : "ביקורות"}</span>
    </span>
  );
}

/** Rating next to the product title: only this product's real, approved reviews; nothing when there are none. */
export function ProductRatingSummary({ handle, productId }: { handle: string; productId: string }) {
  const rating = useProductRating(handle, productId);
  if (!rating) return null;
  return (
    <a href="#reviews" className="mb-3 inline-block underline-offset-4 hover:underline">
      <RatingLine average={rating.average} count={rating.count} />
    </a>
  );
}

/** Customer review form. Sent reviews are saved in Shopify as drafts and wait for the owner's approval. */
function ReviewForm({ productId, productTitle, open, onOpenChange }: {
  productId: string; productTitle: string; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [rating, setRating] = useState(0);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name, text, rating, productId, website };
    const check = validateReview(payload);
    if (!check.ok && check.error !== "spam") return setError(check.error);
    setError("");
    setStatus("sending");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "לא הצלחנו לשלוח. נסי שוב.");
        setStatus("idle");
        return;
      }
      setStatus("done");
    } catch {
      setError("לא הצלחנו לשלוח. בדקי את החיבור ונסי שוב.");
      setStatus("idle");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-w-md text-right">
        {status === "done" ? (
          <>
            <DialogTitle className="font-serif text-2xl text-center">תודה על הביקורת!</DialogTitle>
            <DialogDescription className="text-foreground/80 text-center">
              קיבלנו אותה. היא תופיע באתר אחרי שנעבור עליה.
            </DialogDescription>
            <Button variant="hero" className="w-full mt-2" onClick={() => onOpenChange(false)}>סגירה</Button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <DialogTitle className="font-serif text-2xl">כתבי ביקורת</DialogTitle>
            <DialogDescription className="text-foreground/80">{productTitle}</DialogDescription>
            <fieldset>
              <legend className="text-sm mb-1">הדירוג שלך</legend>
              <div className="flex gap-1 text-3xl leading-none" role="radiogroup" aria-label="דירוג">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} כוכבים`}
                    onClick={() => setRating(n)}
                    className={n <= rating ? "text-foreground" : "text-muted-foreground/30"}
                  >
                    ★
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block text-sm">
              שם (שם פרטי ואות ראשונה של שם המשפחה)
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={REVIEW_LIMITS.nameMax}
                autoComplete="given-name"
                placeholder="למשל: מיכל כ."
                className="mt-1 w-full border border-border px-3 py-2 text-sm bg-background"
              />
            </label>
            <label className="block text-sm">
              הביקורת
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={REVIEW_LIMITS.textMax}
                rows={5}
                placeholder="איך התכשיט? איך המשלוח? למי קנית?"
                className="mt-1 w-full border border-border px-3 py-2 text-sm bg-background"
              />
            </label>
            {/* Honeypot for bots; hidden from people and screen readers. */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
              name="website"
            />
            {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
            <Button type="submit" variant="hero" className="w-full" disabled={status === "sending"}>
              {status === "sending" ? "שולחת…" : "שליחת הביקורת"}
            </Button>
            <p className="text-[11px] text-muted-foreground">הביקורת תופיע באתר אחרי אישור. לא נפרסם מייל או טלפון.</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Real customer reviews plus a form to write one. Opens the form directly with ?review=1 (for post-purchase links). */
export function ProductReviews({ handle, productId, productTitle }: { handle: string; productId: string; productTitle: string }) {
  const { data: all = [] } = useQuery({ queryKey: ["customer-reviews"], queryFn: fetchReviews, staleTime: 10 * 60_000 });
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("review") === "1") setFormOpen(true);
  }, []);

  const { reviews, ownProduct } = reviewsForProduct(all, handle, 6, productId);
  const average = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const writeButton = (
    <Button variant="outline" onClick={() => setFormOpen(true)} className="mt-2">
      כתבי ביקורת
    </Button>
  );

  return (
    <section id="reviews" className="mt-10 md:mt-14 border-t border-border pt-8 md:pt-12 scroll-mt-24" dir="rtl" aria-labelledby="reviews-title">
      <div className="max-w-3xl mx-auto">
        {reviews.length === 0 ? (
          <div className="text-center">
            <h2 id="reviews-title" className="font-serif text-2xl mb-2">ביקורות</h2>
            <p className="text-sm text-muted-foreground">קנית את התכשיט? נשמח לשמוע מה דעתך.</p>
            {writeButton}
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
              <div>
                <h2 id="reviews-title" className="font-serif text-2xl mb-2">
                  {ownProduct ? "מה הלקוחות אומרות" : "מה הלקוחות שלנו אומרות"}
                </h2>
                {ownProduct && (
                  <p className="text-sm text-muted-foreground">
                    <Stars rating={Math.round(average)} /> · {reviews.length} {reviews.length === 1 ? "ביקורת" : "ביקורות"}
                  </p>
                )}
              </div>
              {writeButton}
            </div>
            <ul className="grid gap-4 md:grid-cols-2">
              {reviews.map((r) => (
                <li key={r.id} className="border border-border p-4 bg-background">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm">{r.name}</span>
                    <Stars rating={r.rating} />
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/85 whitespace-pre-line">{r.text}</p>
                  {r.photoUrl && (
                    <img src={r.photoUrl} alt={`תמונה של ${r.name}`} loading="lazy" className="mt-3 w-28 h-28 object-cover" />
                  )}
                  {!ownProduct && r.productTitle && (
                    <p className="text-xs text-muted-foreground mt-2">על {r.productTitle}</p>
                  )}
                  {r.verified && <p className="text-[11px] text-muted-foreground mt-2">✓ קנתה באתר</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <ReviewForm productId={productId} productTitle={productTitle} open={formOpen} onOpenChange={setFormOpen} />
    </section>
  );
}
