import type { Product } from "@/lib/types";
import ProductCard from "@/components/server/ProductCard";

export default function RelatedProducts({ products }: { products: Product[] }) {
  return (
    <section className="related-products">
      <h2>Related Products</h2>
      <div className="product-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
