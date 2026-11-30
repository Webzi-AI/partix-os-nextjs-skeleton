# Partix OS · Next.js skeleton

The starting point for Next.js projects in Partix OS: internal tools and dashboards, with
pages that can be shared with customers through Partix OS's customer portal. A person adds
it in Partix OS under Settings → Projects → Skeletons; a new project is a fresh copy of it.

- Next.js 16, React 19, shadcn/ui (made with
  `bunx --bun shadcn@latest init --preset b6YWkyP8i --template next --rtl --pointer`),
  Tailwind 4, Bun, Vitest. Hebrew first, right to left.
- **Who is asking** comes from Partix OS's gate as a signed header; `getViewer()`
  (`lib/viewer.ts`) verifies it with `PARTIX_VIEWER_KEY`, and a guard (`proxy.ts`) refuses
  every request without a valid viewer. A customer page checks the customer with
  `requireCustomer(key)` before it reads data.
- `lib/crm.ts` is a stub of the company's CRM with sample data.

```sh
bun install
bun run dev                 # http://127.0.0.1:3000
bun run check && bun run build
bash scripts/start.sh       # production: install, build, start on 127.0.0.1:3000
```

Rules for people and agents working on it: [`AGENTS.md`](AGENTS.md) (the same as `CLAUDE.md`).
Variables: [`.env.example`](.env.example).
