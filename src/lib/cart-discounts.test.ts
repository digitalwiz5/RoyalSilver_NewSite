import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { readDiscountCost, singleDiscountCode, type DiscountCart } from "./cart-discounts";

const cart: DiscountCart = {
  discountCodes: [{ code: "iris27", applicable: true }],
  cost: { subtotalAmount: { amount: "249.00" } },
  discountAllocations: [{ discountedAmount: { amount: "24.90" } }],
  lines: { edges: [{ node: { cost: { subtotalAmount: { amount: "249.00" }, totalAmount: { amount: "249.00" } }, discountAllocations: [] } }] },
};
describe("Iris coupon cart rules", () => {
  it("uses Shopify's 10% allocation for a 249 ILS jewelry item", () => {
    assert.deepEqual(readDiscountCost(cart), { discountAmount: 24.9, merchandiseSubtotal: 249, merchandiseTotal: 224.1 });
  });
  it("does not discount 29.90 ILS delivery", () => {
    assert.equal(Math.round((readDiscountCost(cart).merchandiseTotal + 29.9) * 100) / 100, 254);
  });
  it("replaces rather than appends a coupon", () => {
    assert.deepEqual(singleDiscountCode(" iris27 "), ["iris27"]);
    assert.deepEqual(singleDiscountCode("GIFT10"), ["GIFT10"]);
    assert.deepEqual(singleDiscountCode(""), []);
  });
  it("does not infer a discount if Shopify returns none", () => {
    assert.equal(readDiscountCost({ ...cart, discountAllocations: [] }).merchandiseTotal, 249);
  });
  it("does not count a line-level allocation twice", () => {
    const lineCart: DiscountCart = { ...cart, cost: { subtotalAmount: { amount: "224.10" } }, discountAllocations: [], lines: { edges: [{ node: { cost: { subtotalAmount: { amount: "249" }, totalAmount: { amount: "224.10" } }, discountAllocations: [{ discountedAmount: { amount: "24.90" } }] } }] } };
    assert.deepEqual(readDiscountCost(lineCart), { discountAmount: 24.9, merchandiseSubtotal: 249, merchandiseTotal: 224.1 });
  });
});
describe("cart totals match Shopify checkout", () => {
  // Shapes as returned by the Storefront API (verified 27.12.2026 on a real cart).
  const line = (amount: number) => ({ node: { cost: { subtotalAmount: { amount: String(amount) }, totalAmount: { amount: String(amount) } }, discountAllocations: [] } });
  const code = (amount: number) => ({ discountedAmount: { amount: String(amount) }, targetType: "LINE_ITEM" });
  const freeShip = { discountedAmount: { amount: "29.9" }, targetType: "SHIPPING_LINE" };
  const make = (prices: number[], allocations: Array<{ discountedAmount: { amount: string }; targetType: string }>): DiscountCart => ({
    discountCodes: [], cost: { subtotalAmount: { amount: String(prices.reduce((a, b) => a + b, 0)) } }, discountAllocations: allocations, lines: { edges: prices.map(line) },
  });

  it("338 with WELCOME10 and a delivery address: 304.20, the free-shipping allocation is not an item discount", () => {
    const r = readDiscountCost(make([189, 149], [code(18.9), code(14.9), freeShip]));
    assert.deepEqual(r, { discountAmount: 33.8, merchandiseSubtotal: 338, merchandiseTotal: 304.2 });
  });
  it("below the threshold without a code: 149", () => {
    assert.equal(readDiscountCost(make([149], [])).merchandiseTotal, 149);
  });
  it("below the threshold with a code: 134.10", () => {
    assert.equal(readDiscountCost(make([149], [code(14.9)])).merchandiseTotal, 134.1);
  });
  it("above the threshold without a code, address known: 338", () => {
    assert.equal(readDiscountCost(make([189, 149], [freeShip])).merchandiseTotal, 338);
  });
  it("exactly 249 with a code and free shipping: 224.10", () => {
    assert.equal(readDiscountCost(make([249], [code(24.9), freeShip])).merchandiseTotal, 224.1);
  });
  it("exactly 249 without a code: 249", () => {
    assert.equal(readDiscountCost(make([249], [freeShip])).merchandiseTotal, 249);
  });
});
