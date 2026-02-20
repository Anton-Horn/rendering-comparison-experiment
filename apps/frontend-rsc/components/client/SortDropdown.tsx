"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { BASE_PATH } from "@/lib/utils";

export default function SortDropdown() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const value = searchParams.get("sort") || "";

  const handleChange = (nextValue: string) => {
    const params = new URLSearchParams(searchParams);

    if (nextValue) {
      params.set("sort", nextValue);
    } else {
      params.delete("sort");
    }

    params.set("page", "1");
    router.push(`${BASE_PATH}/products?${params.toString()}`);
  };

  return (
    <select
      value={value}
      onChange={(event) => handleChange(event.target.value)}
      className="sort-dropdown"
    >
      <option value="">Sort by</option>
      <option value="price-asc">Price: Low to High</option>
      <option value="price-desc">Price: High to Low</option>
    </select>
  );
}
