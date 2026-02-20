import type { GetStaticPaths, GetStaticProps } from "next";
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

export const getStaticPaths: GetStaticPaths = async () => {
  return {
    paths: [],
    fallback: "blocking",
  };
};

export const getStaticProps: GetStaticProps<ProductDetailProps> = async ({
  params,
}) => {
  const id = params?.id as string;

  try {
    const [product, relatedProducts] = await Promise.all([
      getProductById(id),
      getRelatedProducts(id, 4),
    ]);

    if (!product) {
      return {
        notFound: true,
        revalidate: 60,
      };
    }

    return {
      props: {
        product,
        relatedProducts,
      },
      revalidate: 60,
    };
  } catch {
    return {
      notFound: true,
      revalidate: 60,
    };
  }
};
