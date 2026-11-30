// The one way a page, route handler or server action learns who is asking.
//
//   const viewer = await getViewer()          // 401 when no valid viewer
//   await requireCustomer(key)                // 403 unless the team or one of their customers
//
// Never take a customer from the URL alone: a URL is typed by the visitor. Read it, then
// check it here before reading any data. The rules and the reasons: CLAUDE.md, "The rule".
import "server-only"

import { headers } from "next/headers"
import { forbidden, unauthorized } from "next/navigation"
import { cache } from "react"

import {
  mayViewCustomer,
  resolveViewer,
  VIEWER_HEADER,
  ViewerError,
  type Viewer,
} from "@/lib/viewer-core"

export type { Viewer } from "@/lib/viewer-core"

/**
 * The viewer of this request, or null. Only for what may show without one (the site's
 * header, which also renders on the 401 page). Pages and data calls use `getViewer()`.
 * Read once per request (React's `cache`), however many components ask.
 */
export const findViewer = cache(async (): Promise<Viewer | null> => {
  const all = await headers()
  try {
    return resolveViewer(all.get(VIEWER_HEADER))
  } catch (error) {
    if (error instanceof ViewerError) return null
    throw error
  }
})

/**
 * The viewer of this request (server components, route handlers, server actions).
 * Refuses with 401 when the request carries no valid viewer.
 */
export async function getViewer(): Promise<Viewer> {
  const viewer = await findViewer()
  if (viewer === null) unauthorized()
  return viewer
}

/**
 * The viewer, when they may see this customer: the team sees every customer, a person only
 * their own. Anyone else is refused with 403. Call it before reading the customer's data.
 */
export async function requireCustomer(customerKey: string): Promise<Viewer> {
  const viewer = await getViewer()
  if (!mayViewCustomer(viewer, customerKey)) forbidden()
  return viewer
}

/** The viewer, when it is the team; a person (an outside customer) is refused with 403. */
export async function requireTeam(): Promise<Viewer> {
  const viewer = await getViewer()
  if (viewer.kind !== "team") forbidden()
  return viewer
}
