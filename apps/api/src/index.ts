import { CheckoutHandler } from "./handlers/checkout";
import { HealthHandler } from "./handlers/health";
import { ProductHandlers } from "./handlers/products";
import { errorResponse } from "./utils/response";

const port = Number.parseInt(process.env.PORT ?? "3001", 10);

Bun.serve({
  port: Number.isFinite(port) ? port : 3001,
  routes: {
    "/healthz": {
      GET: HealthHandler.check,
    },
    "/products": {
      GET: ProductHandlers.list,
    },
    "/products/:id": {
      GET: ProductHandlers.getById,
    },
    "/products/:id/related": {
      GET: ProductHandlers.getRelated,
    },
    "/checkout": {
      POST: CheckoutHandler.submit,
      OPTIONS: CheckoutHandler.submit,
    },
  },
  fetch() {
    return errorResponse("Not Found", 404);
  },
});
