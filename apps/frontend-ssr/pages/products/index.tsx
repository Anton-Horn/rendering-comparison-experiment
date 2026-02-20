import type { GetServerSideProps } from "next";
import Head from "next/head";
import SearchBar from "@/components/SearchBar";
import SortDropdown from "@/components/SortDropdown";
import PriceFilter from "@/components/PriceFilter";
import ProductList from "@/components/ProductList";
import { getProducts } from "@/lib/api";
import type { Product } from "@/lib/types";

interface ProductsProps {
  products: Product[];
}

export default function ProductsPage({ products }: ProductsProps) {
  return (
    <>
      <Head>
        <title>Storefront Benchmark</title>
        <meta name="description" content="SSR rendering variant" />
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

export const getServerSideProps: GetServerSideProps<ProductsProps> = async ({
  res,
}) => {
  res.setHeader("Cache-Control", "no-store");
  const products = await getProducts(200);

  return {
    props: {
      products,
    },
  };
};
