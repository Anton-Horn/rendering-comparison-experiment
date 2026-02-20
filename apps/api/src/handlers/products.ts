import type { Product, ProductDetail } from "../types/index";
import {
  getAllProducts,
  getProductById,
  getRelatedProducts,
} from "../data/generator";
import { errorResponse, jsonResponse } from "../utils/response";

type RouteRequest = Request & { params?: Record<string, string> };

function parseLimit(searchParams: URLSearchParams, fallback: number, max: number): number {
  const raw = searchParams.get("limit");
  const parsed = raw ? Number.parseInt(raw, 10) : fallback;
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.min(parsed, max);
}

export const ProductHandlers = {
  list: (req: RouteRequest) => {
    const url = new URL(req.url);
    const allProducts = getAllProducts();
    const limit = parseLimit(url.searchParams, 200, allProducts.length);
    const response = allProducts.slice(0, limit);
    return jsonResponse<ProductDetail[]>(response);
  },

  getById: (req: RouteRequest) => {
    const idParam = req.params?.id ?? "";
    const id = Number.parseInt(idParam, 10);
    if (!Number.isFinite(id)) {
      return errorResponse("Invalid product id", 400);
    }

    const product = getProductById(id);
    if (!product) {
      return errorResponse("Product not found", 404);
    }

    return jsonResponse<ProductDetail>(product);
  },

  getRelated: (req: RouteRequest) => {
    const url = new URL(req.url);
    const idParam = req.params?.id ?? "";
    const id = Number.parseInt(idParam, 10);
    if (!Number.isFinite(id)) {
      return errorResponse("Invalid product id", 400);
    }

    const limit = parseLimit(url.searchParams, 4, 200);
    const related = getRelatedProducts(id, limit);

    if (related.length === 0) {
      return errorResponse("Product not found", 404);
    }

    return jsonResponse<Product[]>(related);
  },
};
