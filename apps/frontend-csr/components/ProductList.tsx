import { useMemo } from "react";
import { useRouter } from "next/router";
import type { Product } from "@/lib/types";
import Pagination from "@/components/Pagination";
import ProductCard from "@/components/ProductCard";

export default function ProductList({ products }: { products: Product[] }) {
  const router = useRouter();
  const filtered = useMemo(() => {
    let result = [...products];
    const search =
      typeof router.query.search === "string" ? router.query.search : null;

    if (search) {
      const lower = search.toLowerCase();
      result = result.filter((product) =>
        product.name.toLowerCase().includes(lower)
      );
    }

    const minPrice =
      typeof router.query.minPrice === "string" ? router.query.minPrice : null;
    const maxPrice =
      typeof router.query.maxPrice === "string" ? router.query.maxPrice : null;

    if (minPrice) {
      const min = Number(minPrice);
      if (!Number.isNaN(min)) {
        result = result.filter((product) => product.price >= min);
      }
    }

    if (maxPrice) {
      const max = Number(maxPrice);
      if (!Number.isNaN(max)) {
        result = result.filter((product) => product.price <= max);
      }
    }

    const sort = typeof router.query.sort === "string" ? router.query.sort : "";
    if (sort === "price-asc") {
      result.sort((a, b) => a.price - b.price);
    }

    if (sort === "price-desc") {
      result.sort((a, b) => b.price - a.price);
    }

    return result;
  }, [products, router.query]);

  const perPage = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageValue =
    typeof router.query.page === "string" ? router.query.page : "1";
  const page = Number(pageValue || "1");
  const currentPage = Number.isNaN(page)
    ? 1
    : Math.min(Math.max(page, 1), totalPages);

  const paginated = filtered.slice(
    (currentPage - 1) * perPage,
    currentPage * perPage
  );

  return (
    <>
      {filtered.length === 0 ? (
        <p>No products match your filters.</p>
      ) : (
        <>
          <div className="product-grid">
            {paginated.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          <Pagination
            total={filtered.length}
            perPage={perPage}
            currentPage={currentPage}
          />
        </>
      )}
    </>
  );
}
