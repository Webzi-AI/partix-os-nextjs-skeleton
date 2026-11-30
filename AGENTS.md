# This project

A Next.js app made from **Partix OS's Next.js skeleton** (`Webzi-AI/partix-os-nextjs-skeleton`):
internal tools and dashboards for the team, some of whose pages are shared with customers
outside the company through Partix OS's customer portal. Next.js 16 (App Router), React 19,
shadcn/ui (Base UI, the `base-nova` style), Tailwind 4, Bun, Vitest. Hebrew first, right to
left.

`CLAUDE.md` and `AGENTS.md` hold the same text (a test checks it): change both together.

## The rule: every page and data call goes through `getViewer()`

Some pages are open to people from outside the company. Partix OS's gate signs who is asking
into a header (`x-partix-viewer`); the app reads it with one helper and nothing else.

- **Every page, route handler and server action starts with who it is for**, in one line:
  `const viewer = await pageFor("team")` (team only: outside people get 403) or
  `const viewer = await pageFor("customer")` (the team and portal people). `lib/page-for.ts`.
- **A customer page never trusts the URL alone.** The key in `/customers/[key]` is what the
  visitor typed. Check it before reading anything: `await requireCustomer(key)`, then read
  the data. `app/customers/[key]/page.tsx` is the example to copy.
- **Lists come from the viewer**, not from a query string: a person sees
  `viewer.customers`; the team (`viewer.kind === "team"`) sees every customer.
- **Server actions** check again inside the action (`await requireCustomer(key)`): an action
  is a POST anyone can send with any arguments.
- **The CRM adapter (`lib/crm.ts`) does not check anything**: its callers do. Never call it
  from a client component or before the check.
- **The guard (`proxy.ts`)** refuses every request without a valid viewer (401) before any
  page runs. It is the safety net, not the check: it knows *someone* valid is asking, not
  which customer a page is about. Do not widen its exceptions (static files, and
  `/api/health` from the machine itself).
- Never read `x-partix-viewer` yourself, never log it, never send it to the browser.
- Files in `public/` go through the guard too, but put nothing private there.
- Reviewers check at Verify: **one customer cannot reach another's data** (try another key in
  the URL, in an action's arguments, in a route handler's query).

`getViewer()` returns `{ kind: "person" | "team", personId?, name?, customers, sessionId?, via }`
and refuses with 401. How it decides (`lib/viewer-core.ts`):

| `PARTIX_VIEWER_KEY` | header        | viewer                                                           |
| ------------------- | ------------- | ---------------------------------------------------------------- |
| set                 | valid         | the gate's viewer (a person, or the team)                        |
| set                 | missing/bad   | **401**                                                          |
| not set             | team's        | the team (an app started before Partix OS wrote the key)         |
| not set             | a person's    | **401** (the portal is on but the app has no key: fail closed)   |
| not set             | none          | `PARTIX_VIEWER_DEV`'s test customer if set, else the team        |

**Partix OS writes `PARTIX_VIEWER_KEY` to every machine of the project** (in
`~/.partix-secrets/env`, with the project's other secrets), and the gate signs a team header for
the team's link on every machine, even while sharing is off. So in practice the first two rows
are the ones that happen; the others are for an app started before the key was written, or a
machine where the project never had a key.
**Always start the app through `bun run dev` / `bun run start` / `bash scripts/start.sh`**: they
load `~/.partix-secrets/env` (`scripts/with-secrets.sh`). An agent's own shell does not, and an
app started without the key answers 401 to the gate's header.

## Hebrew first, right to left

- `<html lang="he" dir="rtl">`. Every text people see is Hebrew (natural Hebrew, no gender
  slashes). Look at every screen in Hebrew at 1440×900 first, then at phone width (390) and in
  dark mode (`d` toggles it in a browser).
- Direction-neutral classes only: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`,
  `text-end`; never `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`.
- Text a person or the CRM typed is shown inside `<bdi>`. Codes, keys and numbers mixed with
  Latin get `dir="ltr"`.
- Dates and money: `lib/format.ts` (`he-IL`, Israel's time, shekels).

## Components: shadcn/ui

- Use shadcn's components (`components/ui/`, Base UI underneath). Add one with
  `bunx --bun shadcn@latest add <name>` (RTL is on in `components.json`, so they come right to
  left). Do not hand-write what shadcn has.
- Colours and radii come from the theme's tokens in `app/globals.css` (`bg-background`,
  `text-muted-foreground`, `border`, …), never hard-coded colours.
- An empty state, a loading state and an error state for every list.
- No button, link or panel connected to nothing. If it does not work yet, leave it out.

## Testing as a customer

The key is on every machine, so a call on the machine without a header answers **401 by
design** (Partix OS's app watchdog counts 401 as "up"). To act as someone, make a header the way
the gate does and call the app on the machine:

```sh
H="$(bun run --silent viewer-header person crm:acme)"     # a test person of customer crm:acme
curl -H "x-partix-viewer: $H" http://127.0.0.1:3000/customers/crm%3Aacme      # 200
curl -H "x-partix-viewer: $H" http://127.0.0.1:3000/customers/crm%3Aglobex    # 403
curl -H "x-partix-viewer: $(bun run --silent viewer-header team)" http://127.0.0.1:3000/customers
```

`scripts/viewer-header.mjs` reads the key from the environment or `~/.partix-secrets/env`, and
prints only the header (never print the key). A header lives 5 minutes: make a new one per try.
Through the team's link in a browser you are always the team; a customer's view is tried with
curl (a server action: POST with the same header).

- **At Verify** the reviewer makes a header for customer A and tries B's pages, route handlers
  and server actions (B's key in the URL, in the arguments, in a query). Any of B's data fails
  the item.
- `PARTIX_VIEWER_DEV=<customer key>` works only where no key is set (a local copy on a laptop).
- **Tests**: `tests/viewer.test.ts` (the header: valid, forged, expired, missing, wrong
  customer, the team, the dev override with and without a key) and `tests/proxy.test.ts` (the
  guard). A new kind of page or data call gets a test that another customer is refused.

## Commands

| What                     | Command                                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| Install                  | `bun install`                                                          |
| Dev server               | `bun run dev` (http://127.0.0.1:3000, live reload)                     |
| All checks               | `bun run check` (lint, type check, tests), then `bun run build`        |
| Lint / types / tests     | `bun run lint`, `bun run typecheck`, `bun run test`                    |
| Format                   | `bun run format`                                                       |
| Production, as Partix OS | `bash scripts/start.sh` (install, build, start or restart; ✓/✗ lines)  |
| Stop                     | `bash scripts/stop.sh`                                                 |

## Running in Partix OS

- **Port 3000**, on `127.0.0.1` only (`PORT` changes it). Partix OS's gate is in front and is
  the only way in from outside. Never bind `0.0.0.0` and never publish a port.
- **The start script** is `bash scripts/start.sh`: it installs (Bun 1.4.4, installed when
  missing; Node must be there), runs `next build` when the code changed, starts `next start`
  in the background (or restarts it), and waits until `/api/health` answers. Safe to run
  again. Logs in `.run/` (`app.log`, `build.log`, `install.log`).
- **For a snapshot's seal script**: `bash scripts/stop.sh` stops the app and removes the logs;
  the refresh script runs the start script again.
- **Health**: `GET /api/health` answers `{"ok":true}` (no data) to calls from the machine
  itself without a viewer; through the gate it needs a viewer. Partix OS's app watchdog curls
  `/` on the machine and reads 401 as "up"; the guard never answers 502 or 503 (those mean
  "down" and make Partix OS restart the app).
- **Secrets** (Settings → Projects → the project → Sandbox → Secrets, loaded into the start
  script's environment): `PARTIX_VIEWER_KEY` (sharing), `CRM_API_KEY` (the CRM). Names in
  `.env.example`; never a value in the repository or a log.

## Where things are

```
proxy.ts                    the guard in front of every route
lib/viewer-core.ts          the header's check (pure; shared by the guard, the helper, tests)
lib/viewer.ts               getViewer(), requireCustomer(key), requireTeam(), findViewer()
lib/page-for.ts             pageFor("team" | "customer")
lib/machine-local.ts        how /api/health tells the machine's own calls apart
lib/crm.ts                  the CRM adapter (a stub with sample data)
app/page.tsx                home (team: every customer; a person: theirs)
app/customers/page.tsx      every customer (team only)
app/customers/[key]/        one customer's page (the example to copy)
app/api/health/route.ts     the health check
app/unauthorized.tsx, forbidden.tsx, not-found.tsx   401, 403, 404 in Hebrew
components/ui/              shadcn components
scripts/start.sh, stop.sh   running it on a machine
scripts/viewer-header.mjs   a header made exactly as the gate makes it (tests, curl)
tests/                      Vitest
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
