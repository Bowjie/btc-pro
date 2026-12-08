---
paths:
  - "app/client/**"
  - "app/__tests__/client/**"
---

# Next.js rules

Applies only when `app/client/package.json` depends on `next`; otherwise ignore this file. Sources: Next.js's
official guidance for AI agents (nextjs.org/docs/app/guides/ai-agents) and the Vercel React best practices.

## This is NOT the Next.js you know

Next.js changes between versions, and your training data may describe APIs that are gone or renamed. Before writing
code:

1. Read `next` in `app/client/package.json`.
2. **16.2+**: read the relevant guide in `app/client/node_modules/next/dist/docs/` (it mirrors nextjs.org/docs and
   matches the installed version) and heed deprecation notices. **16.1 and older**: use `app/client/.next-docs/` if
   it exists; otherwise find the page in the index at `https://nextjs.org/docs/llms.txt` and fetch its `.md` version
   (every docs URL has one). The index tracks the latest release, so check each page's version notes.
3. Never guess an API from memory. For an error, read its page under `nextjs.org/docs/messages/<id>`.

If `next dev` adds a managed `<!-- BEGIN:nextjs-agent-rules -->` block to `app/client/AGENTS.md`, commit it with your
work and don't remove it.

## Project rules take precedence

- **Folders**: if `docs/nextjs-folder-structure.md` exists, follow it exactly. Otherwise match the existing layout,
  using the App Router (`app/`), not the Pages Router, unless the project already uses Pages.
- **Unit tests** go in `app/__tests__/client` and only once WORKFLOW.md's Unit Test Rules allow them.
- The API lives in `app/api`. Call it; don't reimplement it as Route Handlers or Server Actions unless the brief says
  so.

## Server and client components

- Components are Server Components by default. Add `'use client'` only on the small leaf components that need state,
  effects, event handlers or browser APIs.
- Pass only serialisable, minimal props from server to client components.
- Fetch data on the server. Start independent requests together (`Promise.all`) and stream slow parts with
  `<Suspense>` rather than blocking the page.
- Request APIs (`params`, `searchParams`, `cookies()`, `headers()`) are async; `await` them.
- Server Actions are public endpoints: authenticate, authorise and validate input in every one.
- Never keep mutable per-request state at module level on the server.
- Keep secrets in server-only code. Only `NEXT_PUBLIC_*` env vars reach the browser.

## Routing and rendering

- Use the file conventions (`page`, `layout`, `loading`, `error`, `not-found`, `route`) for routes. Every data route
  has loading and error UI.
- **16+**: request interception lives in `proxy.ts` (`middleware.ts` is deprecated).
- Caching and prerendering differ by version and by config (`cacheComponents`, `'use cache'`). Check the bundled
  docs before choosing, and follow the fix options a build error prints.
- Use the Metadata API (`metadata` / `generateMetadata`) for titles and meta, not manual `<head>` tags.

## Built-ins and performance

- Use `next/link` for navigation, `next/image` for images, `next/font` for fonts and `next/script` for third-party
  scripts.
- Import modules directly instead of through barrel files. Load heavy, below-the-fold or interaction-only components
  with `next/dynamic`.
- Derive state during render instead of syncing it with effects. Don't define components inside components. Prefer a
  ternary over `&&` for conditional JSX.
- For any perf question, use the `vercel-react-best-practices` skill and read the matching file in its `rules/`.

## TypeScript and accessibility

- Strict TypeScript. No `any`; use `unknown` when the type is uncertain.
- Meet WCAG AA: semantic elements, labels, keyboard focus and colour contrast.

## Verify

- Never move or delete `.next` while `next dev` is running.
- **16.3+ with Turbopack**: check compilation via the dev server's MCP endpoint (`/_next/mcp`,
  `get_compilation_issues`) and verify runtime behaviour with the `next-dev-loop` skill.
- Before reporting done, run the lint script and `next build`, and fix every error.
