import { createHmac } from "node:crypto"
import { describe, expect, it } from "vitest"

import { viewerToken } from "../scripts/viewer-header.mjs"
import {
  mayViewCustomer,
  resolveViewer,
  verifyViewerToken,
  ViewerError,
  type ViewerFailure,
} from "@/lib/viewer-core"

// A key shaped like Partix OS's (base64url of 32 bytes, 43 characters).
const KEY = "q3Jx0b7mR2kV9wY4tZ1nL8pC6sD5fG0hJ2kM4nB7vX9"
const OTHER_KEY = "Zz9Yy8Xx7Ww6Vv5Uu4Tt3Ss2Rr1Qq0Pp9Oo8Nn7Mm6L"
const NOW = Date.UTC(2026, 10, 30, 12, 0, 0)

const dana = {
  kind: "person" as const,
  personId: "jd7a1x2y3z",
  name: "דנה כהן",
  customers: ["crm:acme"],
  sessionId: "k57b9c0d1e",
}

function refused(run: () => unknown): ViewerFailure {
  try {
    run()
  } catch (error) {
    expect(error).toBeInstanceOf(ViewerError)
    expect((error as ViewerError).status).toBe(401)
    return (error as ViewerError).reason
  }
  throw new Error("expected a refusal")
}

const b64 = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url")
const sign = (key: string, text: string) =>
  createHmac("sha256", key).update(text).digest("base64url")

describe("the gate's header (key set)", () => {
  const env = { PARTIX_VIEWER_KEY: KEY }

  it("reads a valid person's header", () => {
    const viewer = resolveViewer(viewerToken(KEY, dana, NOW), env, NOW + 1000)
    expect(viewer).toEqual({ ...dana, via: "gate" })
  })

  it("reads the team's header as every customer", () => {
    const viewer = resolveViewer(
      viewerToken(KEY, { kind: "team" }, NOW),
      env,
      NOW
    )
    expect(viewer).toEqual({ kind: "team", customers: [], via: "gate" })
    expect(mayViewCustomer(viewer, "crm:acme")).toBe(true)
    expect(mayViewCustomer(viewer, "crm:anyone")).toBe(true)
  })

  it("refuses a header signed with another key (forged)", () => {
    expect(
      refused(() => resolveViewer(viewerToken(OTHER_KEY, dana, NOW), env, NOW))
    ).toBe("bad_signature")
  })

  it("refuses claims changed after signing", () => {
    const [head, , signature] = viewerToken(KEY, dana, NOW).split(".")
    const iat = Math.floor(NOW / 1000)
    const widened = b64({
      ...dana,
      customers: ["crm:acme", "crm:globex"],
      iss: "partix-gate",
      iat,
      exp: iat + 300,
    })
    expect(
      refused(() => resolveViewer(`${head}.${widened}.${signature}`, env, NOW))
    ).toBe("bad_signature")
  })

  it('refuses alg "none" and an empty signature', () => {
    const iat = Math.floor(NOW / 1000)
    const body = b64({ ...dana, iss: "partix-gate", iat, exp: iat + 300 })
    expect(
      refused(() =>
        resolveViewer(`${b64({ alg: "none", typ: "JWT" })}.${body}.`, env, NOW)
      )
    ).toBe("malformed")
  })

  it("refuses an expired header", () => {
    const token = viewerToken(KEY, dana, NOW)
    expect(resolveViewer(token, env, NOW + 299_000).kind).toBe("person")
    expect(refused(() => resolveViewer(token, env, NOW + 300_000))).toBe(
      "expired"
    )
    expect(refused(() => resolveViewer(token, env, NOW + 3_600_000))).toBe(
      "expired"
    )
  })

  it("refuses a header from the future", () => {
    expect(
      refused(() =>
        resolveViewer(viewerToken(KEY, dana, NOW + 120_000), env, NOW)
      )
    ).toBe("not_yet_valid")
  })

  it("refuses a signed header that lives longer than the gate's 5 minutes", () => {
    const iat = Math.floor(NOW / 1000)
    const head = b64({ alg: "HS256", typ: "JWT" })
    const body = b64({ ...dana, iss: "partix-gate", iat, exp: iat + 86_400 })
    const token = `${head}.${body}.${sign(KEY, `${head}.${body}`)}`
    expect(refused(() => resolveViewer(token, env, NOW))).toBe("bad_claims")
  })

  it("refuses a signed header of another issuer or kind", () => {
    const iat = Math.floor(NOW / 1000)
    const head = b64({ alg: "HS256", typ: "JWT" })
    for (const claims of [
      { ...dana, iss: "someone-else", iat, exp: iat + 300 },
      { ...dana, kind: "admin", iss: "partix-gate", iat, exp: iat + 300 },
      {
        ...dana,
        customers: "crm:acme",
        iss: "partix-gate",
        iat,
        exp: iat + 300,
      },
    ]) {
      const body = b64(claims)
      const token = `${head}.${body}.${sign(KEY, `${head}.${body}`)}`
      expect(refused(() => resolveViewer(token, env, NOW))).toBe("bad_claims")
    }
  })

  it("refuses a missing header", () => {
    expect(refused(() => resolveViewer(null, env, NOW))).toBe("missing")
    expect(refused(() => resolveViewer("", env, NOW))).toBe("missing")
  })

  it("refuses garbage", () => {
    for (const value of ["x", "a.b", "a.b.c", "....", "a b.c.d"]) {
      expect(["malformed", "bad_signature"]).toContain(
        refused(() => resolveViewer(value, env, NOW))
      )
    }
  })

  it("ignores PARTIX_VIEWER_DEV when a key is set", () => {
    const both = { PARTIX_VIEWER_KEY: KEY, PARTIX_VIEWER_DEV: "crm:acme" }
    expect(refused(() => resolveViewer(null, both, NOW))).toBe("missing")
    const viewer = resolveViewer(
      viewerToken(KEY, { kind: "team" }, NOW),
      both,
      NOW
    )
    expect(viewer.via).toBe("gate")
  })
})

describe("a customer's page", () => {
  it("lets a person see only their own customers", () => {
    const viewer = verifyViewerToken(viewerToken(KEY, dana, NOW), KEY, NOW)
    expect(mayViewCustomer(viewer, "crm:acme")).toBe(true)
    expect(mayViewCustomer(viewer, "crm:globex")).toBe(false)
    expect(mayViewCustomer(viewer, "crm:acm")).toBe(false)
    expect(mayViewCustomer(viewer, "")).toBe(false)
  })

  it("lets a person with no customers see none", () => {
    const viewer = verifyViewerToken(
      viewerToken(KEY, { ...dana, customers: [] }, NOW),
      KEY,
      NOW
    )
    expect(mayViewCustomer(viewer, "crm:acme")).toBe(false)
  })
})

describe("without a key (sharing off, or a builder's machine)", () => {
  it("is the team when no header and no dev override", () => {
    expect(resolveViewer(null, {}, NOW)).toEqual({
      kind: "team",
      customers: [],
      via: "no-sharing",
    })
  })

  it("is one test customer with PARTIX_VIEWER_DEV", () => {
    const viewer = resolveViewer(null, { PARTIX_VIEWER_DEV: "crm:acme" }, NOW)
    expect(viewer.kind).toBe("person")
    expect(viewer.via).toBe("dev")
    expect(viewer.customers).toEqual(["crm:acme"])
    expect(mayViewCustomer(viewer, "crm:acme")).toBe(true)
    expect(mayViewCustomer(viewer, "crm:globex")).toBe(false)
  })

  it("without a key: the gate's team header is the team, a person's header is refused", () => {
    const team = resolveViewer(viewerToken(KEY, { kind: "team" }, NOW), {}, NOW)
    expect(team.kind).toBe("team")
    expect(team.via).toBe("no-sharing")
    expect(
      refused(() => resolveViewer(viewerToken(KEY, dana, NOW), {}, NOW))
    ).toBe("no_key")
    expect(refused(() => resolveViewer("not.a.jwt", {}, NOW))).toBe("no_key")
    expect(refused(() => resolveViewer("garbage", {}, NOW))).toBe("no_key")
    expect(
      refused(() =>
        resolveViewer(
          viewerToken(KEY, dana, NOW),
          { PARTIX_VIEWER_DEV: "crm:acme" },
          NOW
        )
      )
    ).toBe("no_key")
  })

  it("refuses a dev override that is not a customer key", () => {
    expect(
      refused(() => resolveViewer(null, { PARTIX_VIEWER_DEV: "a b" }, NOW))
    ).toBe("bad_claims")
  })
})
