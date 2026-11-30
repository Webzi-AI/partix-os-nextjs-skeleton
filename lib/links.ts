/** The address of a customer's page. Keys may hold ":" or "/", so they are encoded. */
export function customerHref(key: string) {
  return `/customers/${encodeURIComponent(key)}`
}
