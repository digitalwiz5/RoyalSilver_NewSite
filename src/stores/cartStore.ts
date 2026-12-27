import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  storefrontApiRequest,
  SHOPIFY_CHECKOUT_DOMAIN,
  type ShopifyProduct,
} from "@/lib/shopify";
import { HOME_ONLY_HANDLES } from "@/lib/handles";
import { trackCommerce } from "@/lib/meta-pixel";
import { SAFE_MODE } from "@/lib/safe-mode";
import { toast } from "sonner";
import { clarityEvent } from "@/lib/clarity";
import { OPEN_CART_EVENT, WELCOME_CODE, isPromoActive } from "@/lib/promo";

/** The first-order code is applied automatically once per browser, so a shopper who removes it
 * is never forced back into it. Shopify still decides at checkout whether it is her first order. */
const WELCOME_AUTO_KEY = "rs-welcome-auto";
function shouldAutoApplyWelcome(): boolean {
  if (isPromoActive()) return false;
  try { return !localStorage.getItem(WELCOME_AUTO_KEY); } catch { return false; }
}
function markWelcomeAutoApplied() {
  try { localStorage.setItem(WELCOME_AUTO_KEY, String(Date.now())); } catch { /* storage may be unavailable */ }
}
import { IRIS_CODE, readDiscountCost, singleDiscountCode } from "@/lib/cart-discounts";


export interface CartItem {
  lineId: string | null;
  product: ShopifyProduct;
  variantId: string;
  variantTitle: string;
  price: { amount: string; currencyCode: string };
  quantity: number;
  selectedOptions: Array<{ name: string; value: string }>;
  /** Lead image of the selected variant at add time, so the cart shows the chosen colour. */
  imageUrl?: string;
}

export type ShippingMethod = "home";

// Digital items with requires_shipping=false in Shopify (no shipping charged at checkout).
export const NO_SHIPPING_HANDLES: string[] = ["מוצר-בדיקה", "test-product"];

export const SHIPPING_OPTIONS: Record<
  ShippingMethod,
  { label: string; price: number; note: string }
> = {
  home: {
    label: "משלוח עד הבית",
    price: 29.9,
    note: "השליח יתאם את המסירה באמצעות מספר הטלפון שהוזן בהזמנה. חשוב להיות זמינים לשיחת השליח כדי למנוע עיכוב או החזרת החבילה.",
  },
};

interface CartStore {
  items: CartItem[];
  cartId: string | null;
  checkoutUrl: string | null;
  isLoading: boolean;
  isSyncing: boolean;
  checkoutInitiated: boolean;
  shippingMethod: ShippingMethod;
  discountCode: string | null;
  discountApplicable: boolean;
  discountError: string | null;
  isApplyingDiscount: boolean;
  discountAmount: number | null;
  merchandiseSubtotal: number | null;
  merchandiseTotal: number | null;
  prepareCheckout: () => Promise<string | null>;
  refreshCartCost: () => Promise<void>;
  applyDiscountCode: (code: string) => Promise<void>;
  removeDiscountCode: () => Promise<void>;
  setShippingMethod: (method: ShippingMethod) => Promise<void>;
  /** Resolves true when Shopify accepted the line. */
  addItem: (item: Omit<CartItem, "lineId">) => Promise<boolean>;
  updateQuantity: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clearCart: () => void;
  syncCart: () => Promise<void>;
  getCheckoutUrl: () => string | null;
  markCheckoutStarted: () => void;
  /** Attaches the shopper's email to the Shopify cart, so checkout opens with it filled in. */
  setBuyerEmail: (email: string) => Promise<void>;
}

const CART_QUERY = `query cart($id: ID!) { cart(id: $id) { id totalQuantity } }`;
const CART_CHECKOUT_URL_QUERY = `query cartCheckoutUrl($id: ID!) { cart(id: $id) { id checkoutUrl } }`;

const CART_COST_QUERY = `
  query cartCost($id: ID!) {
    cart(id: $id) {
      id
      discountCodes { code applicable }
      cost { subtotalAmount { amount currencyCode } }
      discountAllocations { discountedAmount { amount currencyCode } targetType }
      lines(first: 100) {
        edges { node { cost { subtotalAmount { amount } totalAmount { amount } } discountAllocations { discountedAmount { amount currencyCode } targetType } } }
      }
    }
  }`;

const CART_DISCOUNT_CODES_UPDATE_MUTATION = `
  mutation cartDiscountCodesUpdate($cartId: ID!, $discountCodes: [String!]!) {
    cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {
      cart {
        id
        discountCodes { code applicable }
        cost { subtotalAmount { amount currencyCode } }
        discountAllocations { discountedAmount { amount currencyCode } targetType }
        lines(first: 100) {
          edges { node { cost { subtotalAmount { amount } totalAmount { amount } } discountAllocations { discountedAmount { amount currencyCode } targetType } } }
        }
      }
      userErrors { field message }
    }
  }`;


const CART_BUYER_IDENTITY_UPDATE_MUTATION = `
  mutation cartBuyerIdentityUpdate($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
    cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
      cart { id }
      userErrors { field message }
    }
  }
`;

const CART_ATTRIBUTES_UPDATE_MUTATION = `
  mutation cartAttributesUpdate($cartId: ID!, $attributes: [AttributeInput!]!) {
    cartAttributesUpdate(cartId: $cartId, attributes: $attributes) {
      cart { id }
      userErrors { field message }
    }
  }`;

const CART_NOTE_UPDATE_MUTATION = `
  mutation cartNoteUpdate($cartId: ID!, $note: String!) {
    cartNoteUpdate(cartId: $cartId, note: $note) { cart { id } userErrors { field message } }
  }`;

async function pushShippingMethodToShopify(cartId: string, method: ShippingMethod) {
  const { attributes, note } = shippingAttributes(method);
  try {
    await storefrontApiRequest(CART_ATTRIBUTES_UPDATE_MUTATION, { cartId, attributes });
    await storefrontApiRequest(CART_NOTE_UPDATE_MUTATION, { cartId, note });
  } catch {
    /* non-blocking */
  }
}


const CART_CREATE_MUTATION = `
  mutation cartCreate($input: CartInput!) {
    cartCreate(input: $input) {
      cart {
        id checkoutUrl
        lines(first: 100) { edges { node { id merchandise { ... on ProductVariant { id } } } } }
      }
      userErrors { field message }
    }
  }`;

const CART_LINES_ADD_MUTATION = `
  mutation cartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
    cartLinesAdd(cartId: $cartId, lines: $lines) {
      cart { id lines(first: 100) { edges { node { id merchandise { ... on ProductVariant { id } } } } } }
      userErrors { field message }
    }
  }`;

const CART_LINES_UPDATE_MUTATION = `
  mutation cartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { id } userErrors { field message } }
  }`;

const CART_LINES_REMOVE_MUTATION = `
  mutation cartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
    cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { id } userErrors { field message } }
  }`;

/**
 * Hebrew is the shop's only (primary) language, so its checkout pages have no language folder:
 * checkout.royalsilver.net/he/cart/c/... is a Shopify 404 that bounces the customer to the home page.
 * Drop any language folder in front of /cart/ or /checkouts/; Shopify still shows checkout in Hebrew.
 */
export function formatCheckoutUrl(checkoutUrl: string): string {
  try {
    const url = new URL(checkoutUrl);
    url.pathname = url.pathname.replace(/^\/[a-z]{2}(?:-[a-z]{2,4})?(?=\/(?:cart|checkouts)\/)/i, "");
    // royalsilver.net/www point to this storefront, not to Shopify, so checkout runs on the
    // Shopify-connected subdomain checkout.royalsilver.net (Shopify primary domain since 2026-11-24).
    url.host = SHOPIFY_CHECKOUT_DOMAIN;
    url.protocol = "https:";
    url.searchParams.set("channel", "online_store");
    return url.toString();
  } catch {
    return checkoutUrl;
  }
}


function isCartNotFoundError(userErrors: Array<{ field: string[] | null; message: string }>) {
  return userErrors.some(
    (e) => e.message.toLowerCase().includes("cart not found") || e.message.toLowerCase().includes("does not exist"),
  );
}

/**
 * Email the visitor gave herself (signup popup or cart email box), kept in this browser so a cart
 * created later also carries it: checkout opens prefilled and an abandoned checkout has an owner.
 */
const BUYER_EMAIL_KEY = "rs-buyer-email";

function readBuyerEmail(): string | null {
  try {
    const value = localStorage.getItem(BUYER_EMAIL_KEY);
    return value && /^\S+@\S+\.\S+$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

function saveBuyerEmail(email: string) {
  try {
    localStorage.setItem(BUYER_EMAIL_KEY, email.trim());
  } catch { /* storage may be unavailable */ }
}

function shippingAttributes(method: ShippingMethod) {
  const opt = SHIPPING_OPTIONS[method];
  const value = `${opt.label}${opt.price > 0 ? ` (${opt.price.toFixed(2)} ₪)` : " (חינם)"}`;
  return {
    attributes: [
      { key: "שיטת משלוח", value },
      { key: "shipping_method", value: "home_delivery" },
    ],
    note: `שיטת משלוח: ${value}`,
  };
}

async function createShopifyCart(item: CartItem) {
  const email = readBuyerEmail();
  const data = await storefrontApiRequest(CART_CREATE_MUTATION, {
    input: {
      lines: [{ quantity: item.quantity, merchandiseId: item.variantId }],
      ...shippingAttributes("home"),
      ...(email ? { buyerIdentity: { email, countryCode: "IL" } } : {}),
    },
  });
  if (data?.data?.cartCreate?.userErrors?.length > 0) return null;
  const cart = data?.data?.cartCreate?.cart;
  if (!cart?.checkoutUrl) return null;
  const lineId = cart.lines.edges[0]?.node?.id;
  if (!lineId) return null;
  return { cartId: cart.id as string, checkoutUrl: formatCheckoutUrl(cart.checkoutUrl), lineId: lineId as string };
}

async function addLineToShopifyCart(cartId: string, item: CartItem) {
  const data = await storefrontApiRequest(CART_LINES_ADD_MUTATION, {
    cartId,
    lines: [{ quantity: item.quantity, merchandiseId: item.variantId }],
  });
  const userErrors = data?.data?.cartLinesAdd?.userErrors || [];
  if (isCartNotFoundError(userErrors)) return { success: false, cartNotFound: true };
  if (userErrors.length > 0) return { success: false };
  const lines = data?.data?.cartLinesAdd?.cart?.lines?.edges || [];
  const newLine = lines.find(
    (l: { node: { id: string; merchandise: { id: string } } }) => l.node.merchandise.id === item.variantId,
  );
  return { success: true, lineId: newLine?.node?.id as string | undefined };
}

async function updateShopifyCartLine(cartId: string, lineId: string, quantity: number) {
  const data = await storefrontApiRequest(CART_LINES_UPDATE_MUTATION, {
    cartId,
    lines: [{ id: lineId, quantity }],
  });
  const userErrors = data?.data?.cartLinesUpdate?.userErrors || [];
  if (isCartNotFoundError(userErrors)) return { success: false, cartNotFound: true };
  if (userErrors.length > 0) return { success: false };
  return { success: true };
}

async function removeLineFromShopifyCart(cartId: string, lineId: string) {
  const data = await storefrontApiRequest(CART_LINES_REMOVE_MUTATION, { cartId, lineIds: [lineId] });
  const userErrors = data?.data?.cartLinesRemove?.userErrors || [];
  if (isCartNotFoundError(userErrors)) return { success: false, cartNotFound: true };
  if (userErrors.length > 0) return { success: false };
  return { success: true };
}

let addInFlight = false;
let costInFlight: Promise<void> | null = null;
let lastMutationAt = 0;
const markMutation = () => { lastMutationAt = Date.now(); };

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      cartId: null,
      checkoutUrl: null,
      isLoading: false,
      isSyncing: false,
      checkoutInitiated: false,
      shippingMethod: "home",
      discountCode: null,
      discountApplicable: false,
      discountError: null,
      isApplyingDiscount: false,
      discountAmount: null,
      merchandiseSubtotal: null,
      merchandiseTotal: null,

      refreshCartCost: async () => {
        const { cartId } = get();
        if (!cartId) {
          set({ discountAmount: null, merchandiseSubtotal: null, merchandiseTotal: null });
          return;
        }
        if (costInFlight) return costInFlight;
        costInFlight = (async () => { try {
          const data = await storefrontApiRequest(CART_COST_QUERY, { id: cartId });
          const cart = data?.data?.cart;
          if (!cart) throw new Error("Cart unavailable");
          const selected = get().discountCode;
          const applicable = cart.discountCodes.some((d: { code: string; applicable: boolean }) => d.applicable && d.code.toLowerCase() === selected?.toLowerCase());
          set({ ...readDiscountCost(cart), discountApplicable: applicable });
        } catch {
          set({ discountAmount: null, merchandiseSubtotal: null, merchandiseTotal: null });
        } finally {
          costInFlight = null;
        } })();
        return costInFlight;
      },

      applyDiscountCode: async (code) => {
        const trimmed = singleDiscountCode(code)[0];
        if (!trimmed) return;
        const { cartId } = get();
        if (!cartId) {
          set({ discountCode: trimmed, discountApplicable: false, discountAmount: null, discountError: null });
          return;
        }
        set({ isApplyingDiscount: true, discountError: null });
        try {
          const data = await storefrontApiRequest(CART_DISCOUNT_CODES_UPDATE_MUTATION, {
            cartId,
            discountCodes: singleDiscountCode(trimmed),
          });
          const result = data?.data?.cartDiscountCodesUpdate;
          if (result?.userErrors?.length > 0) {
            set({ discountError: "לא ניתן להחיל את הקוד הזה", discountApplicable: false, discountAmount: null });
            return;
          }
          if (!result?.cart) throw new Error("Discount verification unavailable");
          const applied = (result?.cart?.discountCodes || []).find(
            (d: { code: string; applicable: boolean }) => d.code.toLowerCase() === trimmed.toLowerCase(),
          );
          if (applied?.applicable) {
            set({ discountCode: applied.code, discountApplicable: true, discountError: null });
            // The mutation already returns the new cost; only ask again if it did not.
            if (result.cart.cost && result.cart.lines) set(readDiscountCost(result.cart));
            else await get().refreshCartCost();
          } else {
            set({
              discountCode: null,
              discountApplicable: false,
              discountAmount: null,
              discountError: "קוד הקופון אינו תקף או שאינו מתאים לפריטים שבעגלה",
            });
          }
        } catch {
          set({ discountError: "אירעה שגיאה, נסו שוב", discountApplicable: false, discountAmount: null });
        } finally {
          set({ isApplyingDiscount: false });
        }
      },

      removeDiscountCode: async () => {
        const { cartId } = get();
        if (!cartId) {
          set({ discountCode: null, discountApplicable: false, discountError: null, discountAmount: null });
          return;
        }
        set({ isApplyingDiscount: true });
        try {
          const data = await storefrontApiRequest(CART_DISCOUNT_CODES_UPDATE_MUTATION, { cartId, discountCodes: [] });
          if (!data?.data?.cartDiscountCodesUpdate?.cart || data.data.cartDiscountCodesUpdate.userErrors.length) throw new Error("Removal failed");
          set({ discountCode: null, discountApplicable: false, discountError: null, discountAmount: null });
          await get().refreshCartCost();
        } catch {
          set({ discountError: "לא ניתן להסיר את הקופון כרגע, נסו שוב" });
        } finally {
          set({ isApplyingDiscount: false });
        }
      },



      setBuyerEmail: async (email) => {
        saveBuyerEmail(email);
        const { cartId } = get();
        if (!cartId) return;
        try {
          await storefrontApiRequest(CART_BUYER_IDENTITY_UPDATE_MUTATION, {
            cartId,
            buyerIdentity: { email: email.trim(), countryCode: "IL" },
          });
        } catch { /* prefill is a convenience; checkout still asks for the email */ }
      },

      setShippingMethod: async (method) => {
        set({ shippingMethod: method });
        const { cartId } = get();
        if (cartId) await pushShippingMethodToShopify(cartId, method);
      },

      addItem: async (item) => {
        // A double tap (or the main and sticky buttons together) must not add the item twice
        // or report AddToCart twice: one add at a time, the rest are ignored until it finishes.
        if (addInFlight) return false;
        addInFlight = true;
        const { items, cartId, clearCart } = get();
        const existing = items.find((i) => i.variantId === item.variantId);
        set({ shippingMethod: "home" });
        set({ isLoading: true });
        let added = false;
        const opened = () => {
          // Show the cart right away; the total says "updating" until Shopify returns the new cost.
          set({ merchandiseTotal: null, discountAmount: null, merchandiseSubtotal: null });
          markMutation();
          window.dispatchEvent(new Event(OPEN_CART_EVENT));
        };
        try {
          if (!cartId) {
            const result = await createShopifyCart({ ...item, lineId: null });
            if (result) {
              set({
                cartId: result.cartId,
                checkoutUrl: result.checkoutUrl,
                items: [{ ...item, lineId: result.lineId }],
              });
              trackCommerce("AddToCart", [item]);
              added = true;
              opened();
            }
          } else if (existing) {
            const newQty = existing.quantity + item.quantity;
            if (!existing.lineId) return false;
            const result = await updateShopifyCartLine(cartId, existing.lineId, newQty);
            if (result.success) {
              const cur = get().items;
              set({ items: cur.map((i) => (i.variantId === item.variantId ? { ...i, quantity: newQty } : i)) });
              trackCommerce("AddToCart", [item]);
              added = true;
              opened();
            } else if (result.cartNotFound) clearCart();
          } else {
            const result = await addLineToShopifyCart(cartId, { ...item, lineId: null });
            if (result.success) {
              const cur = get().items;
              // The cart already carries the shipping attributes from when it was created.
              set({ items: [...cur, { ...item, lineId: result.lineId ?? null }] });
              trackCommerce("AddToCart", [item]);
              added = true;
              opened();
            } else if (result.cartNotFound) clearCart();
          }
        } catch {
          /* network failure: reported below */
        } finally {
          if (get().items.length > 0) {
            const code = get().discountCode;
            if (code) await get().applyDiscountCode(code);
            else if (added && shouldAutoApplyWelcome()) {
              markWelcomeAutoApplied();
              await get().applyDiscountCode(WELCOME_CODE);
              // A silent offer: if Shopify refuses it, show the normal cart without an error.
              if (!get().discountApplicable) {
                set({ discountError: null });
                await get().refreshCartCost();
              }
            } else await get().refreshCartCost();
            // A refused or failed code leaves no total behind; read the cart's own.
            if (get().merchandiseTotal === null) await get().refreshCartCost();
          }
          set({ isLoading: false });
          markMutation();
          addInFlight = false;
          if (!added) toast.error("לא הצלחנו להוסיף לסל. בדקו את החיבור ונסו שוב.");
        }
        return added;
      },

      updateQuantity: async (variantId, quantity) => {
        if (quantity <= 0) return get().removeItem(variantId);
        const { items, cartId, clearCart } = get();
        const item = items.find((i) => i.variantId === variantId);
        if (!item?.lineId || !cartId) return;
        const previous = item.quantity;
        const setQty = (q: number) => set({ items: get().items.map((i) => (i.variantId === variantId ? { ...i, quantity: q } : i)) });
        setQty(quantity);
        set({ isLoading: true, merchandiseTotal: null });
        try {
          const result = await updateShopifyCartLine(cartId, item.lineId, quantity);
          if (result.success) {
            const code = get().discountCode;
            if (code) await get().applyDiscountCode(code);
            if (!code || get().merchandiseTotal === null) await get().refreshCartCost();
          } else if (result.cartNotFound) clearCart();
          else { setQty(previous); toast.error("לא הצלחנו לעדכן את הכמות. ייתכן שאין מספיק במלאי."); await get().refreshCartCost(); }
        } catch {
          setQty(previous);
          toast.error("לא הצלחנו לעדכן את הכמות. נסו שוב.");
          await get().refreshCartCost();
        } finally {
          markMutation();
          set({ isLoading: false });
        }
      },

      removeItem: async (variantId) => {
        const { items, cartId, clearCart } = get();
        const item = items.find((i) => i.variantId === variantId);
        if (!item?.lineId || !cartId) return;
        const before = get().items;
        const remaining = before.filter((i) => i.variantId !== variantId);
        if (remaining.length > 0) set({ items: remaining, merchandiseTotal: null });
        set({ isLoading: true });
        try {
          const result = await removeLineFromShopifyCart(cartId, item.lineId);
          if (result.success) {
            if (remaining.length === 0) clearCart();
            else await get().refreshCartCost();
          } else if (result.cartNotFound) clearCart();
          else { set({ items: before }); toast.error("לא הצלחנו להסיר את הפריט. נסו שוב."); await get().refreshCartCost(); }
        } catch {
          set({ items: before });
          toast.error("לא הצלחנו להסיר את הפריט. נסו שוב.");
          await get().refreshCartCost();
        } finally {
          markMutation();
          set({ isLoading: false });
        }
      },

      clearCart: () =>
        set({
          items: [],
          cartId: null,
          checkoutUrl: null,
          discountCode: get().discountCode?.toLowerCase() === IRIS_CODE ? IRIS_CODE : null,
          discountApplicable: false,
          discountError: null,
          discountAmount: null,
          merchandiseSubtotal: null,
          merchandiseTotal: null,
        }),

      prepareCheckout: async () => {
        if (SAFE_MODE) {
          set({ discountError: "מצב פיתוח: התשלום מנוטרל ולא נוצרת הזמנה." });
          return null;
        }
        // Never stop a shopper at the cart: Shopify checkout recalculates every price and discount itself.
        // A saved code that has expired (e.g. HANUKAH10 after the promo) is dropped, and a failed price
        // refresh (flaky in-app browsers) no longer blocks the way to checkout.
        const code = get().discountCode;
        // The fresh checkout link is read alongside the price check, not after it.
        const freshLink = storefrontApiRequest(CART_CHECKOUT_URL_QUERY, { id: get().cartId }).catch(() => undefined);
        try {
          if (code) await get().applyDiscountCode(code);
          if (!code || get().merchandiseTotal === null) await get().refreshCartCost();
        } catch { /* checkout shows the real total */ }
        if (code && !get().discountApplicable) {
          clarityEvent("checkout_code_dropped");
          set({ discountCode: null, discountApplicable: false, discountAmount: null, discountError: null });
        }
        if (get().merchandiseTotal === null) clarityEvent("checkout_total_unverified");
        // Use the checkout link Shopify gives for this cart now, not one saved days ago in the browser.
        try {
          const fresh = await freshLink;
          const latest = fresh?.data?.cart?.checkoutUrl;
          if (latest) set({ checkoutUrl: latest });
          else if (fresh?.data && !fresh.data.cart) { clarityEvent("checkout_cart_missing"); get().clearCart(); return null; }
        } catch { /* fall back to the saved link */ }
        return get().getCheckoutUrl();
      },

      markCheckoutStarted: () => set({ checkoutInitiated: true }),
      getCheckoutUrl: () => {
        const url = get().checkoutUrl;
        return url ? formatCheckoutUrl(url) : null;
      },


      syncCart: async () => {
        const { cartId, isSyncing, isLoading, clearCart } = get();
        if (!cartId || isSyncing || isLoading || Date.now() - lastMutationAt < 15_000) return;
        set({ isSyncing: true });
        try {
          const data = await storefrontApiRequest(CART_QUERY, { id: cartId });
          if (!data) return;
          const cart = data?.data?.cart;
          if (!cart || cart.totalQuantity === 0) clearCart();
          else {
            const code = get().discountCode;
            if (code) await get().applyDiscountCode(code);
            else await get().refreshCartCost();
          }
        } finally {
          set({ isSyncing: false });
        }
      },
    }),
    {
      name: "royalsilver-cart",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        items: s.items,
        cartId: s.cartId,
        checkoutUrl: s.checkoutUrl,
        shippingMethod: s.shippingMethod,
        discountCode: s.discountCode,
        discountApplicable: s.discountApplicable,
      }),

    },
  ),
);
