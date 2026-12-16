import { storefrontApiRequest } from "@/lib/shopify";

/** Shared newsletter signup used by the popup and the cart email box. */

// Hebrew context: the site's other requests ask for English content (see SHOPIFY_CONTENT_LANGUAGE), and
// Shopify would otherwise send a returning customer's account email in English.
const CUSTOMER_CREATE = `
  mutation SignUp($input: CustomerCreateInput!) @inContext(language: HE) {
    customerCreate(input: $input) { customer { id } customerUserErrors { code field message } }
  }
`;

const STORAGE_KEY = "rs-signup-popup";

export function readSignupState(): { done?: boolean; snoozedAt?: number } {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { return {}; }
}
export function writeSignupState(value: { done?: boolean; snoozedAt?: number }) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* storage may be unavailable */ }
}

export function isValidEmail(email: string): boolean {
  return /^\S+@\S+\.\S+$/.test(email.trim());
}

/** A random password is required by the Storefront API; the subscriber never uses it. */
function randomPassword() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("") + "Aa1!";
}

/** Subscribes the email with marketing consent. Returns false only on a real failure:
 * TAKEN / CUSTOMER_DISABLED just mean the email is already a customer of the store. */
export async function subscribeEmail(email: string): Promise<boolean> {
  const data = await storefrontApiRequest(CUSTOMER_CREATE, {
    input: { email: email.trim(), password: randomPassword(), acceptsMarketing: true },
  });
  const errors = data?.data?.customerCreate?.customerUserErrors ?? [];
  if (errors.length && !errors.every((x: { code: string }) => x.code === "TAKEN" || x.code === "CUSTOMER_DISABLED")) {
    return false;
  }
  writeSignupState({ done: true });
  return true;
}
