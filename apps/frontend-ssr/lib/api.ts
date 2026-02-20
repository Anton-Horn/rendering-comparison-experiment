import type { CheckoutRequest, Product, ProductDetail } from "./types";
import { withBasePath } from "./utils";

const API_URL = process.env.API_URL || "http://localhost:3001";

export async function getProducts(limit: number = 200): Promise<ProductDetail[]> {
  const res = await fetch(`${API_URL}/products?limit=${limit}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Failed to fetch products");
  }

  return res.json();
}

export async function getProductById(id: string): Promise<ProductDetail> {
  const res = await fetch(`${API_URL}/products/${id}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Failed to fetch product");
  }

  return res.json();
}

export async function getRelatedProducts(
  id: string,
  limit: number = 4
): Promise<Product[]> {
  const res = await fetch(`${API_URL}/products/${id}/related?limit=${limit}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Failed to fetch related products");
  }

  return res.json();
}

export async function submitCheckout(data: CheckoutRequest) {
  const res = await fetch(withBasePath("/api/checkout"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
  });

  const json = await res.json();

  if (!res.ok) {
    return { ok: false, errors: json.errors || ["Checkout failed"] };
  }

  return { ok: true };
}
