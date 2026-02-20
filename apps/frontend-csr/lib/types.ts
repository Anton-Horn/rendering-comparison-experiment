export interface Product {
  id: number;
  name: string;
  price: number;
  rating: number;
  thumbnailUrl: string;
}

export interface ProductDetail extends Product {
  description: string;
  categoryId: number;
}

export interface CheckoutRequest {
  name: string;
  email: string;
  address: string;
  postalCode: string;
}
