"use client";

import type { Product } from "@/lib/types";
import { formatPrice, withBasePath } from "@/lib/utils";

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product-card">
      <img src={withBasePath(product.thumbnailUrl)} alt={product.name} />
      <h3>{product.name}</h3>
      <p className="price">{formatPrice(product.price)}</p>
      <p className="rating">Rating: {product.rating}/5</p>
      <a href={withBasePath(`/product/${product.id}`)}>Details</a>
    </article>
  );
}
