import { jsonResponse } from "../utils/response";

export const HealthHandler = {
  check: () => jsonResponse({ status: "OK" }, 200),
};
