import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { viewerToken } from "../scripts/viewer-header.mjs"
import { proxy } from "../proxy"

const KEY = "q3Jx0b7mR2kV9wY4tZ1nL8pC6sD5fG0hJ2kM4nB7vX9"

// What the gate adds to every request it passes on (`upstreamHeaders`).
const THROUGH_GATE = {
  "x-forwarded-proto": "https",
  "x-forwarded-host": "app.boxd.sh",
}

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(new URL(path, "http://127.0.0.1:3000"), { headers })

/** NextResponse.next() carries this header; a refusal is a plain 401. */
const passed = (response: Response) =>
  response.headers.get("x-middleware-next") === "1"

describe("the guard (proxy.ts)", () => {
  const saved = { ...process.env }
  beforeEach(() => {
    delete process.env.PARTIX_VIEWER_DEV
    process.env.PARTIX_VIEWER_KEY = KEY
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  it("refuses a page without a viewer", () => {
    const response = proxy(request("/customers/crm%3Aacme", THROUGH_GATE))
    expect(response.status).toBe(401)
    expect(passed(response)).toBe(false)
  })

  it("refuses a forged viewer", () => {
    const forged = viewerToken("not-the-key-not-the-key-not-the-key-000", {
      kind: "team",
    })
    const response = proxy(
      request("/", { ...THROUGH_GATE, "x-partix-viewer": forged })
    )
    expect(response.status).toBe(401)
  })

  it("passes a valid viewer", () => {
    const response = proxy(
      request("/", {
        ...THROUGH_GATE,
        "x-partix-viewer": viewerToken(KEY, { kind: "team" }),
      })
    )
    expect(passed(response)).toBe(true)
  })

  it("passes the health check from the machine itself, with or without Next's http stamp", () => {
    expect(passed(proxy(request("/api/health")))).toBe(true)
    expect(
      passed(proxy(request("/api/health", { "x-forwarded-proto": "http" })))
    ).toBe(true)
  })

  it("refuses the health check through the gate without a viewer", () => {
    const response = proxy(request("/api/health", THROUGH_GATE))
    expect(response.status).toBe(401)
    // A visitor's own "http" is overwritten by the gate, so it arrives as https.
  })

  it("never lets the health exception cover another path", () => {
    expect(proxy(request("/api/health/../customers")).status).toBe(401)
    expect(proxy(request("/api/healthz")).status).toBe(401)
    expect(proxy(request("/api/health-check")).status).toBe(401)
  })

  it("never answers 502 or 503 (Partix OS would restart the app)", () => {
    expect(proxy(request("/")).status).toBe(401)
  })

  it("passes everyone as the team when no key is set and no header comes", () => {
    delete process.env.PARTIX_VIEWER_KEY
    expect(passed(proxy(request("/", THROUGH_GATE)))).toBe(true)
  })

  it("without a key: the team's header passes, a person's header is refused", () => {
    delete process.env.PARTIX_VIEWER_KEY
    const team = proxy(
      request("/", {
        ...THROUGH_GATE,
        "x-partix-viewer": viewerToken(KEY, { kind: "team" }),
      })
    )
    expect(passed(team)).toBe(true)
    const person = proxy(
      request("/", {
        ...THROUGH_GATE,
        "x-partix-viewer": viewerToken(KEY, {
          kind: "person",
          personId: "p1",
          name: "Dana",
          customers: ["crm:acme"],
          sessionId: "s1",
        }),
      })
    )
    expect(person.status).toBe(401)
  })
})
