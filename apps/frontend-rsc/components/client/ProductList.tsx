"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import type { Product } from "@/lib/types";
import Pagination from "@/components/client/Pagination";
import ProductCard from "@/components/client/ProductCard";

export default function ProductList({ products }: { products: Product[] }) {
  const searchParams = useSearchParams();
  const filtered = useMemo(() => {
    let result = [...products];
    const search = searchParams.get("search");

    if (search) {
      const lower = search.toLowerCase();
      result = result.filter((product) =>
        product.name.toLowerCase().includes(lower)
      );
    }

    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");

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

    const sort = searchParams.get("sort");
    if (sort === "price-asc") {
      result.sort((a, b) => a.price - b.price);
    }

    if (sort === "price-desc") {
      result.sort((a, b) => b.price - a.price);
    }

    return result;
  }, [products, searchParams]);

  const perPage = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const page = Number(searchParams.get("page") || "1");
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
