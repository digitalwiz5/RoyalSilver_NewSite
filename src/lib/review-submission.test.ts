import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewFields, validateReview, israelDate } from "./review-submission";

const good = { name: "מיכל כ.", text: "עגילים מהממים, הגיעו מהר ונראים בדיוק כמו בתמונה", rating: 5, productId: "gid://shopify/Product/123" };

test("accepts a valid review and cleans whitespace and markup", () => {
  const r = validateReview({ ...good, name: "  מיכל   כ. ", text: "<b>מעולה</b>   ממש\r\n\r\n\r\n\r\nשווה" });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.value.name, "מיכל כ.");
    assert.equal(r.value.text, "bמעולה/b ממש\n\nשווה");
  }
});

test("rejects honeypot, short text, bad rating and unknown product", () => {
  assert.equal(validateReview({ ...good, website: "http://spam" }).ok, false);
  assert.equal(validateReview({ ...good, text: "קצר" }).ok, false);
  assert.equal(validateReview({ ...good, rating: 6 }).ok, false);
  assert.equal(validateReview({ ...good, rating: 2.5 }).ok, false);
  assert.equal(validateReview({ ...good, productId: "123" }).ok, false);
  assert.equal(validateReview({ ...good, name: "א" }).ok, false);
});

test("builds unverified metaobject fields dated in Israel time", () => {
  const now = Date.parse("2026-12-13T23:30:00Z"); // already the 14th in Israel
  assert.equal(israelDate(now), "2026-12-14");
  const fields = Object.fromEntries(reviewFields(good, now).map((f) => [f.key, f.value]));
  assert.deepEqual(fields, {
    customer_name: "מיכל כ.", text: good.text, rating: "5", product: good.productId,
    review_date: "2026-12-14", verified_purchase: "false",
  });
});

import { reviewEmail } from "./review-submission";

test("owner email escapes customer text and links to the draft in Shopify admin", () => {
  const { subject, html } = reviewEmail({ ...good, name: "דנה <x>", rating: 4 }, "gid://shopify/Metaobject/691014205661", "עגילי לירן");
  assert.match(subject, /דנה <x> \(4\/5\)/);
  assert.ok(html.includes("דנה &lt;x&gt;"));
  assert.ok(!html.includes("<x>"));
  assert.ok(html.includes("★★★★☆"));
  assert.ok(html.includes("/content/metaobjects/entries/customer_review/691014205661"));
});
