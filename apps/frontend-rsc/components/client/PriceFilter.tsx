"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BASE_PATH } from "@/lib/utils";

export default function PriceFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");

  useEffect(() => {
    setMinPrice(searchParams.get("minPrice") || "");
    setMaxPrice(searchParams.get("maxPrice") || "");
  }, [searchParams]);

  const updateParams = (nextMin: string, nextMax: string) => {
    const params = new URLSearchParams(searchParams);

    if (nextMin) {
      params.set("minPrice", nextMin);
    } else {
      params.delete("minPrice");
    }

    if (nextMax) {
      params.set("maxPrice", nextMax);
    } else {
      params.delete("maxPrice");
    }

    params.set("page", "1");
    router.push(`${BASE_PATH}/products?${params.toString()}`);
  };

  return (
    <>
      <input
        type="number"
        placeholder="Min price"
        value={minPrice}
        onChange={(event) => {
          const value = event.target.value;
          setMinPrice(value);
          updateParams(value, maxPrice);
        }}
        className="price-input"
        min="0"
      />
      <input
        type="number"
        placeholder="Max price"
        value={maxPrice}
        onChange={(event) => {
          const value = event.target.value;
          setMaxPrice(value);
          updateParams(minPrice, value);
        }}
        className="price-input"
        min="0"
      />
    </>
  );
}
