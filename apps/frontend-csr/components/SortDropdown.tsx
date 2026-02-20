import { useRouter } from "next/router";
import { BASE_PATH } from "@/lib/utils";

export default function SortDropdown() {
  const router = useRouter();
  const value = typeof router.query.sort === "string" ? router.query.sort : "";

  const handleChange = (nextValue: string) => {
    const query = { ...router.query };

    if (nextValue) {
      query.sort = nextValue;
    } else {
      delete query.sort;
    }

    query.page = "1";
    router.push(
      { pathname: `${BASE_PATH}/products`, query },
      undefined,
      { shallow: true }
    );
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
