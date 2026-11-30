// The machine's health check: answers that the app is up, and nothing else (no data, no
// viewer). The guard (`proxy.ts`) lets it through without a viewer only for calls from the
// machine itself; through the gate it needs a viewer like every route.
export const dynamic = "force-dynamic"

export function GET() {
  return Response.json(
    { ok: true },
    { headers: { "cache-control": "no-store" } }
  )
}
