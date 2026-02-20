import type { CheckoutRequest, Product, ProductDetail } from "./types";

const API_BASE = "/api"; // Relies on Nginx proxy

export async function getProducts(limit: number = 200): Promise<ProductDetail[]> {
  const res = await fetch(`${API_BASE}/products?limit=${limit}`);

  if (!res.ok) {
    throw new Error("Failed to fetch products");
  }

  return res.json();
}

export async function getProductById(id: string): Promise<ProductDetail> {
  const res = await fetch(`${API_BASE}/products/${id}`);

  if (!res.ok) {
    throw new Error("Failed to fetch product");
  }

  return res.json();
}

export async function getRelatedProducts(
  id: string,
  limit: number = 4
): Promise<Product[]> {
  const res = await fetch(`${API_BASE}/products/${id}/related?limit=${limit}`);

  if (!res.ok) {
    throw new Error("Failed to fetch related products");
  }

  return res.json();
}

export async function submitCheckout(data: CheckoutRequest) {
  const res = await fetch(`${API_BASE}/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const json = await res.json();

  if (!res.ok) {
    return { ok: false, errors: json.errors || ["Checkout failed"] };
  }

  return { ok: true };
}
