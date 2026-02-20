import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Loading from "@/components/Loading";
import ProductCard from "@/components/ProductCard";
import { getProductById, getRelatedProducts } from "@/lib/api";
import { formatPrice, withBasePath } from "@/lib/utils";
import type { Product, ProductDetail } from "@/lib/types";

export default function ProductDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || typeof id !== "string") {
      return;
    }

    Promise.all([getProductById(id), getRelatedProducts(id, 4)])
      .then(([prod, related]) => {
        setProduct(prod);
        setRelatedProducts(related);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <Loading />;
  }

  if (!product) {
    return (
      <main>
        <p>Product not found</p>
      </main>
    );
  }

  return (
    <main>
      <div className="product-detail">
        <img src={withBasePath(product.thumbnailUrl)} alt={product.name} />
        <div className="product-info">
          <h1>{product.name}</h1>
          <p className="price">{formatPrice(product.price)}</p>
          <p className="rating">Rating: {product.rating}/5</p>
          <p className="description">{product.description}</p>
          <button type="button">Add to cart</button>
        </div>
      </div>

      <section className="related-products">
        <h2>Related Products</h2>
        <div className="product-grid">
          {relatedProducts.map((related) => (
            <ProductCard key={related.id} product={related} />
          ))}
        </div>
      </section>
    </main>
  );
}
