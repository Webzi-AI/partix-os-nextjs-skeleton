// The guard in front of every route: a request without a valid viewer gets 401 before any
// page, route handler or server action runs, so a page that forgets to check still gets
// nothing. Pages check again (`getViewer`, `requireCustomer`): this guard only knows that
// someone valid is asking, not which customer a page is about.
//
// Let through without a viewer:
//  - Next.js's static assets (the matcher below: `/_next/static/…`, `/_next/image`, the
//    icon). Files in `public/` still go through the guard: put nothing there that a visitor
//    without a viewer may not have, and nothing secret at all;
//  - `/api/health` when the call comes from the machine itself (`isMachineLocal`), for
//    Partix OS's checks. Through the gate it needs a viewer like everything else.
//
// Never answer 502 or 503 here: Partix OS reads those as "the app is down" and restarts it.

import { NextResponse, type NextRequest } from "next/server"

import { HEALTH_PATH, isMachineLocal } from "@/lib/machine-local"
import { resolveViewer, VIEWER_HEADER, ViewerError } from "@/lib/viewer-core"

const refused = () =>
  new NextResponse("Unauthorized\n", {
    status: 401,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  })

export function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname === HEALTH_PATH &&
    isMachineLocal(request.headers)
  ) {
    return NextResponse.next()
  }
  try {
    resolveViewer(request.headers.get(VIEWER_HEADER))
  } catch (error) {
    if (error instanceof ViewerError) return refused()
    throw error
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    // Everything except Next.js's built files, its image optimizer and the icon. Not by
    // file extension: a page like /customers/[key] must never skip the guard because its
    // key ends in ".png".
    "/((?!_next/static/|_next/image|favicon\\.ico$).*)",
  ],
}
