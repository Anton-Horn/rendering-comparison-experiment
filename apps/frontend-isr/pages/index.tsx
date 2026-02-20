import type { GetStaticProps } from "next";
import ProductCard from "@/components/ProductCard";
import { getProducts } from "@/lib/api";
import { withBasePath } from "@/lib/utils";
import type { Product } from "@/lib/types";

interface HomeProps {
  products: Product[];
}

export default function Home({ products }: HomeProps) {
  return (
    <main>
      <section className="hero">
        <img src={withBasePath("/assets/hero.jpg")} alt="Hero" />
        <h1>Welcome to Our Store</h1>
        <p>Discover amazing products at great prices</p>
        <a href={withBasePath("/products")} className="cta-button">
          Browse Products
        </a>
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

export const getStaticProps: GetStaticProps<HomeProps> = async () => {
  let products: Product[] = [];

  try {
    products = await getProducts(5);
  } catch {
    console.warn("API unavailable during build, page will generate on-demand");
    products = [];
  }

  return {
    props: {
      products,
    },
  };
};
