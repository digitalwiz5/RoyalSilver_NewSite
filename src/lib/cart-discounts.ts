export const IRIS_CODE = "iris27";
export const IRIS_MESSAGE = "ההטבה של איריס הופעלה — 10% הנחה על כל התכשיטים";

export function singleDiscountCode(code: string): string[] {
  const normalized = code.trim().slice(0, 40);
  return normalized ? [normalized] : [];
}

type Money = { amount: string };
/** targetType: LINE_ITEM (items) or SHIPPING_LINE (delivery, e.g. the automatic free-shipping discount). */
type Allocation = { discountedAmount: Money; targetType?: string };
export interface DiscountCart {
  discountCodes: Array<{ code: string; applicable: boolean }>;
  discountAllocations: Allocation[];
  cost: { subtotalAmount: Money };
  lines: { edges: Array<{ node: { cost: { subtotalAmount: Money; totalAmount: Money }; discountAllocations: Allocation[] } }> };
}

/** Shopify subtotal includes line discounts, but excludes cart-level allocations.
 * Never calculate a percentage in the browser or discount the delivery estimate. */
export function readDiscountCost(cart: DiscountCart) {
  // Once the cart has a delivery address (e.g. after a visit to checkout), Shopify also lists the free-shipping
  // discount here as a SHIPPING_LINE allocation. It lowers delivery, not the items: counting it took 29.90 off
  // the items as well as showing free shipping (338 + WELCOME10 showed 274.30 instead of Shopify's 304.20).
  const onItems = (a: Allocation) => !a.targetType || a.targetType === "LINE_ITEM";
  const sum = (list: Allocation[]) => list.filter(onItems).reduce((n, a) => n + Number(a.discountedAmount.amount), 0);
  const cartDiscount = sum(cart.discountAllocations);
  const lineDiscount = cart.lines.edges.reduce((total, { node }) => total + sum(node.discountAllocations), 0);
  const subtotal = Number(cart.cost.subtotalAmount.amount);
  const round = (n: number) => Math.round(n * 100) / 100;
  return { discountAmount: round(cartDiscount + lineDiscount), merchandiseSubtotal: round(subtotal + lineDiscount), merchandiseTotal: round(Math.max(0, subtotal - cartDiscount)) };
}