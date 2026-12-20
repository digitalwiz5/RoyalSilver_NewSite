import { storefrontApiRequest } from "@/lib/shopify";

/**
 * Email a visitor gave in the signup popup, kept in this browser so every Shopify cart she opens
 * carries it. Shopify then knows whose cart it is: checkout opens with the email already filled in,
 * and an abandoned checkout can be followed up even if she never typed anything there.
 * Only an email the visitor entered herself (with marketing consent) is stored; nothing is inferred.
 */
const STORAGE_KEY = "rs-buyer-email";

const CART_BUYER_IDENTITY_UPDATE = `
  mutation cartBuyerIdentityUpdate($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
    cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
      cart { id }
      userErrors { field message }
    }
  }`;

export function readBuyerEmail(): string | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value && /^\S+@\S+\.\S+$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveBuyerEmail(email: string) {
  try {
    localStorage.setItem(STORAGE_KEY, email.trim());
  } catch {
    /* storage may be unavailable */
  }
}

/** Attach the email to an existing Shopify cart. Never blocks or breaks the cart if it fails. */
export async function attachBuyerEmail(cartId: string, email: string) {
  try {
    await storefrontApiRequest(CART_BUYER_IDENTITY_UPDATE, {
      cartId,
      buyerIdentity: { email: email.trim() },
    });
  } catch {
    /* non-blocking */
  }
}
