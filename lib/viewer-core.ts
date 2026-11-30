// Who is asking: the viewer, read from the header Partix OS's gate signs.
//
// This file is pure (no Next.js imports), so the guard (`proxy.ts`), the server helper
// (`lib/viewer.ts`) and the tests share one implementation. Pages and data calls use
// `getViewer()` / `requireCustomer()` from `lib/viewer.ts`, never this file directly.
//
// The header (Partix OS, `docs/features/customer-portal.md`, "The viewer header"; signed by the
// gate's `viewerToken` in `packages/runner/src/gate/portal.ts`):
//
//   x-partix-viewer: <JWT, HS256>
//   head   {"alg":"HS256","typ":"JWT"}
//   claims {"kind":"person","personId":"…","name":"…","customers":["crm:acme"],
//           "sessionId":"…","iss":"partix-gate","iat":…,"exp":iat+300}
//          or, for the team's link, {"kind":"team","personId":null,"name":null,
//           "customers":[],"sessionId":null,…}  (the team sees every customer)
//   signed HMAC-SHA-256 over "<head>.<claims>", keyed with PARTIX_VIEWER_KEY used as text
//   (its UTF-8 bytes, not decoded), base64url without padding.
//
// The gate removes any `x-partix-viewer` a visitor sends and adds its own: a person's for a
// portal visitor, and the team's for the team's link on every machine of a project that has a
// viewer key (Partix OS writes PARTIX_VIEWER_KEY to all of them). How a request is read:
//
//   PARTIX_VIEWER_KEY set  → the header must be there and valid, else 401.
//   no key, team header    → the team (the app started before the key was written; the
//                            same as no header).
//   no key, other header   → 401 (a person's header while the app has no key: fail closed
//                            rather than let a customer in as the team).
//   no key, no header      → PARTIX_VIEWER_DEV=<customer key>: a test person of that one
//                            customer (a local copy without a key); otherwise the team
//                            (a project that never had a key: only the team's link passes).

import { createHmac, timingSafeEqual } from "node:crypto"

/** The header the gate sets (lower case, as Node and Next.js give header names). */
export const VIEWER_HEADER = "x-partix-viewer"
/** The issuer the gate writes. */
export const VIEWER_ISSUER = "partix-gate"
/** How far ahead `iat` may be (gate and app share one clock; this only absorbs rounding). */
export const CLOCK_SKEW_SECONDS = 30
/** The longest a header may live (the gate's is 5 minutes). */
export const MAX_LIFETIME_SECONDS = 5 * 60

export type Viewer = {
  kind: "person" | "team"
  /** A person's id in Partix OS (portal people only). */
  personId?: string
  /** A person's name, as the team wrote it in Partix OS. */
  name?: string
  /** A person's customers' keys. Empty for the team, which sees every customer. */
  customers: string[]
  /** The portal session's row id (portal people only). */
  sessionId?: string
  /** Where this viewer came from: the gate's header, the dev override, or no sharing. */
  via: "gate" | "dev" | "no-sharing"
}

export type ViewerFailure =
  | "missing"
  | "malformed"
  | "bad_signature"
  | "expired"
  | "not_yet_valid"
  | "bad_claims"
  | "no_key"

/** A refused request: always answered 401, with no detail for the visitor. */
export class ViewerError extends Error {
  readonly status = 401
  constructor(readonly reason: ViewerFailure) {
    super(`viewer refused: ${reason}`)
    this.name = "ViewerError"
  }
}

export type ViewerEnv = {
  PARTIX_VIEWER_KEY?: string
  PARTIX_VIEWER_DEV?: string
  [name: string]: string | undefined
}

const BASE64URL = /^[A-Za-z0-9_-]+$/
/** The gate's own limit for a customer key (Partix OS's `portalCustomers.key`). */
const CUSTOMER_KEY = /^[A-Za-z0-9._:@/-]{1,100}$/

function decodePart(part: string): unknown {
  if (!BASE64URL.test(part)) throw new ViewerError("malformed")
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"))
  } catch {
    throw new ViewerError("malformed")
  }
}

function signatureOf(key: string, text: string): Buffer {
  return createHmac("sha256", key).update(text).digest()
}

function sameBytes(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b)
}

const isString = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0

/**
 * Verifies one header value with the project's viewer key and returns its viewer.
 * Throws `ViewerError` for anything not signed by the gate, expired, or not shaped as the
 * gate shapes it.
 */
export function verifyViewerToken(
  token: string,
  key: string,
  nowMs: number = Date.now()
): Viewer {
  if (token.length > 8192) throw new ViewerError("malformed")
  const parts = token.trim().split(".")
  if (parts.length !== 3) throw new ViewerError("malformed")
  const [head, body, signature] = parts as [string, string, string]

  // The signature first: nothing of an unsigned token is trusted, not even its head.
  if (!BASE64URL.test(signature)) throw new ViewerError("malformed")
  const expected = signatureOf(key, `${head}.${body}`)
  if (!sameBytes(Buffer.from(signature, "base64url"), expected)) {
    throw new ViewerError("bad_signature")
  }

  const header = decodePart(head) as { alg?: unknown; typ?: unknown } | null
  if (header === null || typeof header !== "object" || header.alg !== "HS256") {
    throw new ViewerError("malformed")
  }

  const claims = decodePart(body) as Record<string, unknown> | null
  if (claims === null || typeof claims !== "object")
    throw new ViewerError("malformed")

  const now = Math.floor(nowMs / 1000)
  const { iat, exp } = claims
  if (typeof iat !== "number" || typeof exp !== "number")
    throw new ViewerError("bad_claims")
  if (claims.iss !== VIEWER_ISSUER) throw new ViewerError("bad_claims")
  if (exp - iat > MAX_LIFETIME_SECONDS || exp <= iat)
    throw new ViewerError("bad_claims")
  if (iat > now + CLOCK_SKEW_SECONDS) throw new ViewerError("not_yet_valid")
  if (now >= exp) throw new ViewerError("expired")

  if (claims.kind === "team") {
    return { kind: "team", customers: [], via: "gate" }
  }
  if (claims.kind === "person") {
    const { personId, name, customers, sessionId } = claims
    if (
      !isString(personId) ||
      typeof name !== "string" ||
      !isString(sessionId) ||
      !Array.isArray(customers) ||
      !customers.every((c) => typeof c === "string" && CUSTOMER_KEY.test(c))
    ) {
      throw new ViewerError("bad_claims")
    }
    return {
      kind: "person",
      personId,
      name,
      customers: [...(customers as string[])],
      sessionId,
      via: "gate",
    }
  }
  throw new ViewerError("bad_claims")
}

/**
 * The viewer of one request, from its `x-partix-viewer` header and the environment.
 * See the table at the top of this file.
 */
export function resolveViewer(
  header: string | null | undefined,
  env: ViewerEnv = process.env,
  nowMs: number = Date.now()
): Viewer {
  const key = (env.PARTIX_VIEWER_KEY ?? "").trim()
  const present = header !== null && header !== undefined && header !== ""

  if (key !== "") {
    if (!present) throw new ViewerError("missing")
    return verifyViewerToken(header, key, nowMs)
  }

  // No key: this project never had sharing set up, a local copy, or an app started before
  // Partix OS wrote the key (it reaches a running app only at its next restart). The gate's
  // team header then means what no header means: the team. It cannot be checked without the
  // key, but it grants nothing more than no header does, and the gate removes any header a
  // visitor sends. Anything else (a person's header) is refused: never let a customer in.
  if (present) {
    if (unverifiedKind(header) === "team") {
      return { kind: "team", customers: [], via: "no-sharing" }
    }
    throw new ViewerError("no_key")
  }

  const dev = (env.PARTIX_VIEWER_DEV ?? "").trim()
  if (dev !== "") {
    if (!CUSTOMER_KEY.test(dev)) throw new ViewerError("bad_claims")
    return {
      kind: "person",
      personId: "dev",
      name: `בדיקה (${dev})`,
      customers: [dev],
      sessionId: "dev",
      via: "dev",
    }
  }
  return { kind: "team", customers: [], via: "no-sharing" }
}

/** The `kind` claim of a header read WITHOUT checking its signature (only for the no-key case). */
function unverifiedKind(header: string): unknown {
  const parts = header.split(".")
  if (parts.length !== 3) return undefined
  try {
    const claims: unknown = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    )
    if (claims === null || typeof claims !== "object") return undefined
    const { iss, kind } = claims as Record<string, unknown>
    return iss === VIEWER_ISSUER ? kind : undefined
  } catch {
    return undefined
  }
}

/** Whether this viewer may see this customer: the team sees all, a person only theirs. */
export function mayViewCustomer(viewer: Viewer, customerKey: string) {
  return viewer.kind === "team" || viewer.customers.includes(customerKey)
}
