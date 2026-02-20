import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { BASE_PATH } from "@/lib/utils";

export default function SearchBar() {
  const router = useRouter();
  const [search, setSearch] = useState(
    typeof router.query.search === "string" ? router.query.search : ""
  );

  useEffect(() => {
    setSearch(
      typeof router.query.search === "string" ? router.query.search : ""
    );
  }, [router.query.search]);

  const handleSearch = (value: string) => {
    setSearch(value);
    const query = { ...router.query };

    if (value) {
      query.search = value;
    } else {
      delete query.search;
    }

    query.page = "1";
    router.push(
      { pathname: `${BASE_PATH}/products`, query },
      undefined,
      { shallow: true }
    );
  };

  return (
    <input
      type="text"
      placeholder="Search products..."
      value={search}
      onChange={(event) => handleSearch(event.target.value)}
      className="search-input"
    />
  );
}
