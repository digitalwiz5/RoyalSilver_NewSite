import { absoluteUrl } from "./seo";

/**
 * Shipping and return terms for product structured data (Google merchant listings).
 * Only what the public /shipping and /returns pages promise: home delivery across Israel for 29.90 ILS,
 * and returns within 14 days of receipt. Delivery times and return fees are not published there,
 * so they are left out rather than guessed. Keep in step with those pages and the Shopify shipping rate.
 */
export const SHIPPING_RATE_ILS = 29.9;
export const RETURN_DAYS = 14;

export function offerShippingDetails() {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: {
      "@type": "MonetaryAmount",
      value: SHIPPING_RATE_ILS.toFixed(2),
      currency: "ILS",
    },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "IL" },
  };
}

export function merchantReturnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "IL",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: RETURN_DAYS,
    merchantReturnLink: absoluteUrl("/returns"),
  };
}
