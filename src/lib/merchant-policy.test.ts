import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { merchantReturnPolicy, offerShippingDetails } from "./merchant-policy";
import { SHIPPING_OPTIONS } from "../stores/cartStore";

describe("merchant listing policies", () => {
  it("states the same home-delivery price the cart charges, for Israel", () => {
    const s = offerShippingDetails();
    assert.equal(s.shippingRate.value, SHIPPING_OPTIONS.home.price.toFixed(2));
    assert.equal(s.shippingRate.currency, "ILS");
    assert.equal(s.shippingDestination.addressCountry, "IL");
  });

  it("states the 14-day return window and links to the returns page", () => {
    const r = merchantReturnPolicy();
    assert.equal(r.returnPolicyCategory, "https://schema.org/MerchantReturnFiniteReturnWindow");
    assert.equal(r.merchantReturnDays, 14);
    assert.equal(r.applicableCountry, "IL");
    assert.match(r.merchantReturnLink, /\/returns$/);
  });
});
