import { Badge } from "@/components/ui/badge"
import type { PageAudience } from "@/lib/page-for"

const AUDIENCE: Record<PageAudience, string> = {
  team: "צוות בלבד",
  customer: "פתוח ללקוחות",
}

/** A page's title, with who the page is for (the same word as its `pageFor(…)` line). */
export function PageHeader({
  title,
  description,
  audience,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  audience: PageAudience
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <Badge variant={audience === "team" ? "secondary" : "outline"}>
        {AUDIENCE[audience]}
      </Badge>
    </div>
  )
}
