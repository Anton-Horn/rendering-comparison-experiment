import { useEffect, useState } from "react";
import Head from "next/head";
import Loading from "@/components/Loading";
import ProductList from "@/components/ProductList";
import SearchBar from "@/components/SearchBar";
import SortDropdown from "@/components/SortDropdown";
import PriceFilter from "@/components/PriceFilter";
import { getProducts } from "@/lib/api";
import type { ProductDetail } from "@/lib/types";

export default function Products() {
  const [products, setProducts] = useState<ProductDetail[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProducts(200)
      .then(setProducts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <>
        <Head>
          <title>Storefront Benchmark</title>
          <meta name="description" content="CSR rendering variant" />
        </Head>
        <Loading />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Storefront Benchmark</title>
        <meta name="description" content="CSR rendering variant" />
      </Head>
      <main>
        <h1>Products</h1>

        <div className="filters">
          <SearchBar />
          <SortDropdown />
          <PriceFilter />
        </div>

        <ProductList products={products} />
      </main>
    </>
  );
}
