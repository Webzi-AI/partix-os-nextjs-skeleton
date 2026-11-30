#!/usr/bin/env node
// Makes an `x-partix-viewer` header exactly as Partix OS's gate makes it, for tests and for
// trying the app as someone when PARTIX_VIEWER_KEY is set (a machine where sharing is on).
//
//   node scripts/viewer-header.mjs team
//   node scripts/viewer-header.mjs person crm:acme [crm:globex …]
//   curl -H "x-partix-viewer: $(node scripts/viewer-header.mjs person crm:acme)" \
//        http://127.0.0.1:3000/customers/crm%3Aacme
//
// It signs with PARTIX_VIEWER_KEY (from the environment, else from ~/.partix-secrets/env, which
// Partix OS writes to every machine of the project) and prints only the header's value.
//
// `viewerToken` below is a copy of the gate's (Partix OS, packages/runner/src/gate/portal.ts,
// main afe52638, 2026-11-30), kept byte for byte: change it only when the gate changes.

import { createHmac } from "node:crypto"
import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

/** The viewer header's life (the gate's `VIEWER_SECONDS`). */
const VIEWER_SECONDS = 5 * 60

/** @param {string | Buffer} data */
const b64 = (data) => Buffer.from(data).toString("base64url")

/** @param {string} key @param {string} text */
function mac(key, text) {
  return createHmac("sha256", key).update(text).digest("base64url")
}

/**
 * @typedef {{ kind: "team" } | { kind: "person", personId: string, name: string,
 *   customers: string[], sessionId: string }} GateViewer
 */

/**
 * The signed header the app reads: a JWT (HS256) valid 5 minutes.
 * @param {string} key
 * @param {GateViewer} viewer
 * @param {number} [now]
 */
export function viewerToken(key, viewer, now = Date.now()) {
  const iat = Math.floor(now / 1000)
  const claims =
    viewer.kind === "team"
      ? {
          kind: "team",
          personId: null,
          name: null,
          customers: [],
          sessionId: null,
        }
      : viewer
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const body = b64(
    JSON.stringify({
      ...claims,
      iss: "partix-gate",
      iat,
      exp: iat + VIEWER_SECONDS,
    })
  )
  return `${head}.${body}.${mac(key, `${head}.${body}`)}`
}

/** PARTIX_VIEWER_KEY from Partix OS's secrets file (`export NAME='value'` lines), or "". */
function secretsFileKey() {
  try {
    const text = readFileSync(join(homedir(), ".partix-secrets", "env"), "utf8")
    const line = text.match(/^export PARTIX_VIEWER_KEY='([^']*)'$/m)
    return line ? line[1] : ""
  } catch {
    return ""
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const key = (process.env.PARTIX_VIEWER_KEY ?? secretsFileKey()).trim()
  const [kind, ...customers] = process.argv.slice(2)
  if (key === "") {
    console.error(
      "PARTIX_VIEWER_KEY is not set and ~/.partix-secrets/env has none: this project's sharing has never been set up."
    )
    process.exit(1)
  }
  if (kind === "team") {
    console.log(viewerToken(key, { kind: "team" }))
  } else if (kind === "person" && customers.length > 0) {
    console.log(
      viewerToken(key, {
        kind: "person",
        personId: "test-person",
        name: "בדיקה",
        customers,
        sessionId: "test-session",
      })
    )
  } else {
    console.error(
      "Usage: node scripts/viewer-header.mjs team | person <customer key>…"
    )
    process.exit(1)
  }
}
