export const BASE_PATH = "/csr";

export function withBasePath(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  if (path.startsWith(BASE_PATH)) {
    return path;
  }

  if (!path.startsWith("/")) {
    return `${BASE_PATH}/${path}`;
  }

  return `${BASE_PATH}${path}`;
}

export function formatPrice(value: number) {
  return `$${value.toFixed(2)}`;
}
