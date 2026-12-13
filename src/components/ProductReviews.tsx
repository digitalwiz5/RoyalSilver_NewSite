import { useQuery } from "@tanstack/react-query";
import { fetchReviews, reviewsForProduct } from "@/lib/reviews";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-sm tracking-wider" aria-label={`דירוג ${rating} מתוך 5`}>
      {"★".repeat(rating)}
      <span className="text-muted-foreground/40">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

/** Real customer reviews; renders nothing until the store has at least one active review. */
export function ProductReviews({ handle }: { handle: string }) {
  const { data: all = [] } = useQuery({ queryKey: ["customer-reviews"], queryFn: fetchReviews, staleTime: 10 * 60_000 });
  if (!all.length) return null;
  const { reviews, ownProduct } = reviewsForProduct(all, handle);
  const average = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;

  return (
    <section className="mt-10 md:mt-14 border-t border-border pt-8 md:pt-12" dir="rtl" aria-labelledby="reviews-title">
      <div className="max-w-3xl mx-auto">
        <h2 id="reviews-title" className="font-serif text-2xl mb-2">
          {ownProduct ? "מה הלקוחות אומרות" : "מה הלקוחות שלנו אומרות"}
        </h2>
        {ownProduct && (
          <p className="text-sm text-muted-foreground mb-6">
            <Stars rating={Math.round(average)} /> · {reviews.length} {reviews.length === 1 ? "ביקורת" : "ביקורות"}
          </p>
        )}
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
              <p className="text-[11px] text-muted-foreground mt-2">✓ קנתה באתר</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
