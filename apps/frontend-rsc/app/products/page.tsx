import SearchBar from "@/components/client/SearchBar";
import SortDropdown from "@/components/client/SortDropdown";
import PriceFilter from "@/components/client/PriceFilter";
import ProductList from "@/components/client/ProductList";
import { getProducts } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const allProducts = await getProducts(200);

  return (
    <main>
      <h1>Products</h1>

      <div className="filters">
        <SearchBar />
        <SortDropdown />
        <PriceFilter />
      </div>

      <ProductList products={allProducts} />
    </main>
  );
}
