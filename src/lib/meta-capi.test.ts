import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildConversionEvent } from "./meta-capi";

const hosts = new Set(["www.royalsilver.net", "royalsilver.net"]);
const req = { ip: "203.0.113.7", userAgent: "Mozilla/5.0 test", now: 1_767_000_000_000 };
const body = {
  event: "AddToCart",
  eventId: "8b3c1f0e-2a4d-4c55-9f00-1234567890ab",
  url: "https://www.royalsilver.net/product/liran?email=a@b.c#x",
  fbp: "fb.1.1700000000000.1234567890",
  fbc: null,
  custom: { content_type: "product", content_ids: ["51234567890"], contents: [{ id: "51234567890", quantity: 1, item_price: 269 }], num_items: 1, value: 269, currency: "ILS" },
};

describe("Meta Conversions API event", () => {
  it("keeps the Pixel eventID for deduplication and drops the query string", () => {
    const event = buildConversionEvent(body, req, hosts);
    assert.ok(event);
    assert.equal(event.event_id, body.eventId);
    assert.equal(event.event_name, "AddToCart");
    assert.equal(event.action_source, "website");
    assert.equal(event.event_source_url, "https://www.royalsilver.net/product/liran");
    assert.equal(event.event_time, 1_767_000_000);
    assert.equal(event.custom_data.value, 269);
    assert.equal(event.user_data.fbp, body.fbp);
    assert.equal(event.user_data.client_ip_address, req.ip);
  });

  it("never forwards checkout or purchase events", () => {
    for (const name of ["InitiateCheckout", "Purchase", "PageView", "Lead"]) {
      assert.equal(buildConversionEvent({ ...body, event: name }, req, hosts), null);
    }
  });

  it("rejects other hosts, bad IDs, bad prices and missing request data", () => {
    assert.equal(buildConversionEvent({ ...body, url: "https://evil.example/product/x" }, req, hosts), null);
    assert.equal(buildConversionEvent({ ...body, eventId: "<script>" }, req, hosts), null);
    assert.equal(buildConversionEvent({ ...body, custom: { ...body.custom, contents: [{ id: "abc", quantity: 1, item_price: 1 }] } }, req, hosts), null);
    assert.equal(buildConversionEvent(body, { ...req, ip: null }, hosts), null);
    assert.equal(buildConversionEvent("nope", req, hosts), null);
  });

  it("recomputes the value from the items instead of trusting the browser total", () => {
    const event = buildConversionEvent({ ...body, custom: { ...body.custom, value: 1, contents: [{ id: "1", quantity: 2, item_price: 149 }] } }, req, hosts);
    assert.equal(event?.custom_data.value, 298);
    assert.equal(event?.custom_data.num_items, 2);
  });
});
