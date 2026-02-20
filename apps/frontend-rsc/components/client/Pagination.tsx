"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { BASE_PATH } from "@/lib/utils";

interface PaginationProps {
  total: number;
  perPage: number;
  currentPage: number;
}

export default function Pagination({ total, perPage, currentPage }: PaginationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const handlePage = (page: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(page));
    router.push(`${BASE_PATH}/products?${params.toString()}`);
  };

  return (
    <div className="pagination">
      {Array.from({ length: totalPages }, (_, index) => {
        const page = index + 1;
        const isActive = page === currentPage;

        return (
          <button
            key={page}
            type="button"
            onClick={() => handlePage(page)}
            className={isActive ? "active" : undefined}
          >
            {page}
          </button>
        );
      })}
    </div>
  );
}
