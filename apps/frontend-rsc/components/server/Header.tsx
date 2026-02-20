import { BASE_PATH } from "@/lib/utils";

export default function Header() {
  return (
    <header>
      <nav>
        <a href={`${BASE_PATH}/`}>Home</a>
        <a href={`${BASE_PATH}/products`}>Products</a>
        <a href={`${BASE_PATH}/checkout`}>Checkout</a>
      </nav>
    </header>
  );
}
