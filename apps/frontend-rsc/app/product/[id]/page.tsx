import RelatedProducts from "@/components/server/RelatedProducts";
import { getProductById, getRelatedProducts } from "@/lib/api";
import { formatPrice, withBasePath } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const [product, relatedProducts] = await Promise.all([
    getProductById(params.id),
    getRelatedProducts(params.id, 4),
  ]);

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
