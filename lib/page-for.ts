// Every page says at its top who it is for, in one line:
//
//   const viewer = await pageFor("team")       // the team only: outside people get 403
//   const viewer = await pageFor("customer")   // the team and portal people; the page must
//                                              // still call requireCustomer(key) before it
//                                              // reads a customer's data
//
// With sharing off only the team reaches the app, so both kinds behave the same; with
// sharing on, "customer" pages are the ones outside people can open.
import "server-only"

import { getViewer, requireTeam, type Viewer } from "@/lib/viewer"

export type PageAudience = "team" | "customer"

export async function pageFor(audience: PageAudience): Promise<Viewer> {
  return audience === "team" ? requireTeam() : getViewer()
}
