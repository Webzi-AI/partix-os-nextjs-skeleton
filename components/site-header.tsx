import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { findViewer } from "@/lib/viewer"

/** The bar at the top: the app's name and who is looking. */
export async function SiteHeader() {
  const viewer = await findViewer()
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="font-heading font-semibold">
          Partix
        </Link>
        {viewer === null ? null : (
          <div className="flex min-w-0 items-center gap-3 text-sm">
            {viewer.via === "dev" ? (
              <Badge variant="destructive">מצב בדיקה</Badge>
            ) : null}
            {viewer.kind === "team" ? (
              <Badge variant="secondary">צוות</Badge>
            ) : (
              <span className="truncate text-muted-foreground">
                <bdi>{viewer.name}</bdi>
              </span>
            )}
            {viewer.kind === "person" && viewer.via === "gate" ? (
              // The gate's own sign-out page (Partix OS's customer portal).
              <a
                href="/_partix/sign-out"
                className="text-muted-foreground underline-offset-4 hover:underline"
              >
                יציאה
              </a>
            ) : null}
          </div>
        )}
      </div>
    </header>
  )
}
