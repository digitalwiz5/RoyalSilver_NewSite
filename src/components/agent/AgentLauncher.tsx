import { lazy, Suspense, useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AGENT_UI, isAgentOpen, rememberViewed, setAgentOpen } from "@/lib/agent/session";

/**
 * Floating entry point for the AI assistant. Only this small button ships with every page;
 * the chat itself is loaded on first open, so page speed is unchanged.
 */
const AgentChat = lazy(() => import("./AgentChat"));

export function AgentLauncher() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (isAgentOpen()) { setLoaded(true); setOpen(true); }
  }, []);

  useEffect(() => {
    const m = pathname.match(/^\/products?\/([^/?#]+)/);
    if (m) rememberViewed(decodeURIComponent(m[1]));
  }, [pathname]);

  if (!AGENT_UI || !mounted) return null;

  const toggle = (next: boolean) => {
    setLoaded(true);
    setOpen(next);
    setAgentOpen(next);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => toggle(true)}
          aria-label="עזרה בבחירת תכשיט — עוזרת AI"
          className="rs-float fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-[#d9cfc0] bg-[#fbf8f3]/95 py-2.5 pl-4 pr-3 text-[#2b2622] shadow-[0_6px_24px_-8px_rgba(60,45,30,0.35)] backdrop-blur transition hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-8px_rgba(60,45,30,0.45)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b89b72]"
          dir="rtl"
        >
          <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#e9e4dc] via-[#c9c3ba] to-[#f4f1ec] ring-1 ring-[#b8afa3]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#5b5147" strokeWidth="1.4">
              <path d="M6 3h12l3 5-9 13L3 8l3-5Z" />
              <path d="M3 8h18M9 3l3 18M15 3l-3 18" strokeOpacity=".55" />
            </svg>
          </span>
          <span className="text-sm font-medium">עזרה בבחירה</span>
        </button>
      )}
      {loaded && (
        <Suspense fallback={null}>
          <AgentChat open={open} onClose={() => toggle(false)} />
        </Suspense>
      )}
    </>
  );
}
