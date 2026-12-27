import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FREE_SHIPPING_MIN, freeShippingStatus, productShippingText, qualifiesForFreeShipping } from "./promo";

const AFTER_PROMO = Date.parse("2026-12-17T10:00:00Z");

describe("free shipping with the first-order code", () => {
  it("keeps free shipping for a 249 ILS order with 10% off", () => {
    assert.equal(qualifiesForFreeShipping(224.1, AFTER_PROMO), true);
    assert.equal(qualifiesForFreeShipping(242.1, AFTER_PROMO), true);
  });

  it("never makes an advertised free-shipping order cost more with the code", () => {
    const pay = (total: number) => total + (qualifiesForFreeShipping(total, AFTER_PROMO) ? 0 : 29.9);
    for (let price = FREE_SHIPPING_MIN; price <= 400; price++) {
      assert.ok(pay(price * 0.9) < pay(price), `price ${price}`);
    }
  });

  it("still charges delivery on smaller orders", () => {
    assert.equal(qualifiesForFreeShipping(170.1, AFTER_PROMO), false);
    assert.equal(qualifiesForFreeShipping(189, AFTER_PROMO), false);
  });

  it("promises free delivery on a 249 ILS product page", () => {
    assert.equal(productShippingText(249, false, AFTER_PROMO), "משלוח חינם עד הבית");
    assert.match(productShippingText(189, false, AFTER_PROMO), /חינם מעל 249/);
  });
});

describe("cart free-shipping status", () => {
  const status = (subtotal: number, total: number) => freeShippingStatus(subtotal, total, AFTER_PROMO);
  const ships = (subtotal: number, total: number) => qualifiesForFreeShipping(total, AFTER_PROMO);

  it("149 ILS with 10% off: charges 29.90 and asks for the shelf-price amount that really qualifies", () => {
    const s = status(149, 134.1);
    assert.equal(s.free, false);
    assert.equal(s.shipping, 29.9);
    assert.equal(s.missing, 99.89);
    // Adding exactly that much (also discounted 10%) reaches the threshold; one agora less does not.
    assert.equal(ships(149 + s.missing, (149 + s.missing) * 0.9), true);
    assert.equal(ships(149 + s.missing - 0.01, (149 + s.missing - 0.01) * 0.9), false);
  });

  it("149 ILS without a discount", () => {
    const s = status(149, 149);
    assert.equal(s.free, false);
    assert.equal(s.missing, 75);
    assert.equal(ships(224, 224), true);
  });

  it("exactly 249 ILS ships free with and without 10%", () => {
    assert.deepEqual(status(249, 224.1), { free: true, missing: 0, progress: 1, shipping: 0 });
    assert.equal(status(249, 249).free, true);
  });

  it("above the threshold ships free with and without 10%", () => {
    assert.equal(status(269, 242.1).free, true);
    assert.equal(status(498, 448.2).free, true);
  });

  it("just below 249 with 10% shows a small gap, never zero or negative", () => {
    const s = status(248, 223.2);
    assert.equal(s.free, false);
    assert.ok(s.missing > 0 && s.missing < 1, String(s.missing));
    assert.ok(s.progress > 0.99 && s.progress < 1);
  });
});
