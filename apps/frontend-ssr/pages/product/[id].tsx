import type { GetServerSideProps } from "next";
import RelatedProducts from "@/components/RelatedProducts";
import { getProductById, getRelatedProducts } from "@/lib/api";
import { formatPrice, withBasePath } from "@/lib/utils";
import type { Product, ProductDetail } from "@/lib/types";

interface ProductDetailProps {
  product: ProductDetail;
  relatedProducts: Product[];
}

export default function ProductDetailPage({
  product,
  relatedProducts,
}: ProductDetailProps) {
  return (
    <main>
      <div className="product-detail">
        <img src={withBasePath(product.thumbnailUrl)} alt={product.name} />
        <div className="product-info">
          <h1>{product.name}</h1>
          <p className="price">{formatPrice(product.price)}</p>
          <p className="rating">Rating: {product.rating}/5</p>
          <p className="description">{product.description}</p>
          <button type="button">Add to cart</button>
        </div>
      </div>

      <RelatedProducts products={relatedProducts} />
    </main>
  );
}

export const getServerSideProps: GetServerSideProps<ProductDetailProps> = async (
  { params, res }
) => {
  res.setHeader("Cache-Control", "no-store");
  const id = params?.id as string;

  const [product, relatedProducts] = await Promise.all([
    getProductById(id),
    getRelatedProducts(id, 4),
  ]);

  return {
    props: {
      product,
      relatedProducts,
    },
  };
};
