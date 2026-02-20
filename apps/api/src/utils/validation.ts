import type { CheckoutRequest } from "../types/index";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCheckout(input: unknown): {
  valid: boolean;
  errors?: string[];
  data?: CheckoutRequest;
} {
  const errors: string[] = [];

  if (!input || typeof input !== "object") {
    return { valid: false, errors: ["Invalid payload"] };
  }

  const payload = input as Partial<CheckoutRequest>;
  const name = (payload.name ?? "").trim();
  const email = (payload.email ?? "").trim();
  const address = (payload.address ?? "").trim();
  const postalCode = (payload.postalCode ?? "").trim();

  if (name.length < 2) {
    errors.push("Name must be at least 2 characters");
  }

  if (!emailRegex.test(email)) {
    errors.push("Email must be a valid email address");
  }

  if (address.length < 5) {
    errors.push("Address must be at least 5 characters");
  }

  if (!/^\d{5}$/.test(postalCode)) {
    errors.push("Postal code must be exactly 5 digits");
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      name,
      email,
      address,
      postalCode,
    },
  };
}
