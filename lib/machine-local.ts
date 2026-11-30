// Whether a request came from this machine itself rather than through Partix OS's gate.
//
// Why it cannot be faked from outside:
//  - The app listens on 127.0.0.1 only (`scripts/start.sh`, `next start -H 127.0.0.1`), so
//    the only callers are programs on this machine: the gate, Partix OS's checks (they curl
//    `http://127.0.0.1:<port>/`), an agent's own curl.
//  - The gate sets `x-forwarded-proto: https` on every request it passes to the app,
//    overwriting whatever the visitor sent (`upstreamHeaders` in the gate). A visitor cannot
//    take it off.
//  - A direct call has no such header, or `http` (Next.js fills `x-forwarded-proto` with
//    `http` when it is missing).
// So "not https" means "not through the gate". A program on the machine could pretend to be
// the gate, but it is already inside: the machine is the trust boundary.

export function isMachineLocal(headers: Headers) {
  const proto = headers.get("x-forwarded-proto")
  return proto === null || proto.trim().toLowerCase() === "http"
}

/** The health check's path (`app/api/health/route.ts`). */
export const HEALTH_PATH = "/api/health"
