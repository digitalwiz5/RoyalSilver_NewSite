import { OPEN_CONSENT_EVENT } from "@/components/AdvertisingConsent";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { socialLinks } from "@/components/SocialLinks";
import { BRAND_IDENTITY } from "@/lib/brand-identity";
import { isValidEmail, subscribeEmail } from "@/lib/subscribe";

const shop = [
  ["necklaces", "שרשראות"], ["earrings", "עגילים"], ["bracelets", "צמידים"], ["rings", "טבעות"],
  ["sets", "סטים"], ["men-necklaces", "שרשראות גברים"], ["men-bracelets", "צמידים גברים"],
] as const;

function Newsletter() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "consent" | "invalid">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) return setState("invalid");
    if (!consent) return setState("consent");
    setState("sending");
    try {
      setState((await subscribeEmail(email)) ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  if (state === "done") return <p className="text-[13.5px]" role="status">תודה! נעדכן אותך על קולקציות חדשות.</p>;
  return (
    <form onSubmit={submit} className="grid max-w-[420px] gap-2.5" noValidate>
      <p className="text-sm">נרשמים לעדכונים על קולקציות חדשות ומבצעים.</p>
      <div className="flex">
        <input
          type="email" dir="ltr" autoComplete="email" inputMode="email" required
          aria-label="כתובת מייל" placeholder="כתובת אימייל"
          value={email} onChange={(e) => setEmail(e.target.value)}
          className="min-h-12 flex-1 border border-[#555] bg-transparent px-3.5 text-right text-[15px] text-white placeholder:text-[#999]"
        />
        <button type="submit" disabled={state === "sending"} className="rs-btn-white min-h-12">{state === "sending" ? "שולחים…" : "הרשמה"}</button>
      </div>
      <label className={`flex cursor-pointer items-start gap-2.5 text-[12.5px] ${state === "consent" ? "text-red-300" : "text-[#bbb]"}`}>
        <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); if (state === "consent") setState("idle"); }} className="mt-[3px] h-4 w-4 accent-white" />
        <span>אני מסכימ/ה לקבל מ־Royal Silver מיילים שיווקיים. אפשר להסיר את ההרשמה בכל מייל. <Link to="/privacy" className="underline">מדיניות פרטיות</Link></span>
      </label>
      {state === "invalid" && <p role="alert" className="text-xs text-red-300">כתובת המייל לא נראית תקינה.</p>}
      {state === "consent" && <p role="alert" className="text-xs text-red-300">כדי להירשם צריך לסמן את ההסכמה.</p>}
      {state === "error" && <p role="alert" className="text-xs text-red-300">משהו השתבש. אפשר לנסות שוב.</p>}
    </form>
  );
}

export function SiteFooter() {
  const linkCls = "inline-block py-[5px] text-sm text-[#ddd] hover:text-white hover:underline";
  return (
    <footer className="bg-black pb-6 pt-[52px] text-white" dir="rtl">
      <div className="mx-auto grid max-w-[1360px] gap-[34px] px-[clamp(14px,3.4vw,40px)] lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" className="rs-wordmark mb-5 w-max !items-start" aria-label="Royal Silver — דף הבית">
            <span className="!text-[22px]">ROYAL SILVER</span>
            <i aria-hidden="true" />
          </Link>
          <Newsletter />
        </div>
        <nav aria-label="חנות">
          <h3 className="mb-3 font-sans text-sm font-bold">חנות</h3>
          <ul className="grid gap-0.5">
            {shop.map(([slug, label]) => (
              <li key={slug}><Link to="/category/$slug" params={{ slug }} className={linkCls}>{label}</Link></li>
            ))}
            <li><Link to="/gifts" className={linkCls}>מתנות</Link></li>
          </ul>
        </nav>
        <nav aria-label="שירות לקוחות">
          <h3 className="mb-3 font-sans text-sm font-bold">שירות לקוחות</h3>
          <ul className="grid gap-0.5">
            <li><a href="https://wa.me/972502426661" target="_blank" rel="noopener noreferrer" className={linkCls}>וואטסאפ <bdi>{BRAND_IDENTITY.displayTelephone}</bdi></a></li>
            <li><a href="mailto:info@royalsilver.net" className={linkCls}>info@royalsilver.net</a></li>
            <li><Link to="/shipping" className={linkCls}>משלוחים</Link></li>
            <li><Link to="/returns" className={linkCls}>החזרות והחלפות</Link></li>
            <li><Link to="/faq" className={linkCls}>שאלות נפוצות</Link></li>
          </ul>
        </nav>
        <nav aria-label="מידע">
          <h3 className="mb-3 font-sans text-sm font-bold">עקבו אחרינו</h3>
          <ul className="grid gap-0.5">
            {socialLinks.map((s) => (
              <li key={s.label}><a href={s.href} target="_blank" rel="noopener noreferrer" className={linkCls}>{s.label}</a></li>
            ))}
          </ul>
          <h3 className="mb-3 mt-6 font-sans text-sm font-bold">מידע</h3>
          <ul className="grid gap-0.5">
            <li><Link to="/terms" className={linkCls}>תקנון ותנאי שימוש</Link></li>
            <li><Link to="/privacy" className={linkCls}>מדיניות פרטיות</Link></li>
            <li><Link to="/accessibility" className={linkCls}>הצהרת נגישות</Link></li>
            <li><button type="button" className={`${linkCls} text-start`} onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}>הגדרות עוגיות</button></li>
          </ul>
        </nav>
      </div>
      <div className="mx-auto mt-9 flex max-w-[1360px] flex-wrap justify-between gap-2.5 border-t border-[#333] px-[clamp(14px,3.4vw,40px)] pt-[18px] text-xs text-[#999]">
        <span>© {new Date().getFullYear()} Royal Silver. המחירים כוללים מע״מ.</span>
        <span>נבנה ופורסם באמצעות <a href="https://www.digitalwiz.digital" target="_blank" rel="noopener noreferrer" className="underline">DigitalWiz</a></span>
      </div>
    </footer>
  );
}
