import { jsonResponse, responseHeaders } from "../utils/response";
import { validateCheckout } from "../utils/validation";

type RouteRequest = Request;

export const CheckoutHandler = {
  submit: async (req: RouteRequest) => {
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: responseHeaders(),
      });
    }

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return jsonResponse({ errors: ["Invalid JSON body"] }, 400);
    }

    const result = validateCheckout(payload);
    if (!result.valid) {
      return jsonResponse({ errors: result.errors ?? ["Invalid request"] }, 400);
    }

    return jsonResponse({ ok: true }, 200);
  },
};
