import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FREE_SHIPPING_MIN, productShippingText, qualifiesForFreeShipping } from "./promo";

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
