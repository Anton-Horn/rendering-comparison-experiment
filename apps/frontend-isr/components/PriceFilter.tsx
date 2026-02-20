import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { BASE_PATH } from "@/lib/utils";

export default function PriceFilter() {
  const router = useRouter();
  const [minPrice, setMinPrice] = useState(
    typeof router.query.minPrice === "string" ? router.query.minPrice : ""
  );
  const [maxPrice, setMaxPrice] = useState(
    typeof router.query.maxPrice === "string" ? router.query.maxPrice : ""
  );

  useEffect(() => {
    setMinPrice(
      typeof router.query.minPrice === "string" ? router.query.minPrice : ""
    );
    setMaxPrice(
      typeof router.query.maxPrice === "string" ? router.query.maxPrice : ""
    );
  }, [router.query.maxPrice, router.query.minPrice]);

  const updateParams = (nextMin: string, nextMax: string) => {
    const query = { ...router.query };

    if (nextMin) {
      query.minPrice = nextMin;
    } else {
      delete query.minPrice;
    }

    if (nextMax) {
      query.maxPrice = nextMax;
    } else {
      delete query.maxPrice;
    }

    query.page = "1";
    router.push(
      { pathname: `${BASE_PATH}/products`, query },
      undefined,
      { shallow: true }
    );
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
