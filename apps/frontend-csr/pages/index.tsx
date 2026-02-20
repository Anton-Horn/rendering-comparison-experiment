import { useEffect, useState } from "react";
import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import Loading from "@/components/Loading";
import { getProducts } from "@/lib/api";
import { withBasePath } from "@/lib/utils";
import type { Product } from "@/lib/types";

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProducts(5)
      .then(setProducts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Loading />;
  }

  return (
    <main>
      <section className="hero">
        <img src={withBasePath("/assets/hero.jpg")} alt="Hero" />
        <h1>Welcome to Our Store</h1>
        <p>Discover amazing products at great prices</p>
        <Link href="/products" className="cta-button">
          Browse Products
        </Link>
      </section>

      <section className="top-products">
        <h2>Top Products</h2>
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </main>
  );
}
