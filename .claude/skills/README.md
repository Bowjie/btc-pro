# Project skills

All skills here are vendored verbatim from official sources. Don't edit them; project-specific rules go in
`.claude/rules/`.

| Skills                                                                                                                                                                                   | Source                                                                                                                                                              | Licence |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `angular-developer`, `angular-new-app`                                                                                                                                                   | [angular/skills](https://github.com/angular/skills) @ `a56658663d3577b56cf5380215a42cefc1a3991b` (built from angular/angular `20dd959f`, Angular 22.3-next)         | MIT     |
| `next-dev-loop`, `next-bundle-optimizer`, `next-cache-components-adoption`, `next-cache-components-optimizer`, `next-partial-prefetching-adoption`, `next-partial-prefetching-optimizer` | [vercel/next.js `skills/`](https://github.com/vercel/next.js/tree/canary/skills) @ `a0e2b5dc4c1a0075508e3d4b8bd4b86455397f0a`                                       | MIT     |
| `vercel-react-best-practices`, `vercel-composition-patterns`                                                                                                                             | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) @ `1a2c79d4e6c4a2283dc2c614b6538cbe1ed5ca62` (folders renamed to match each skill's `name`) | MIT     |

Next.js ships its reference docs inside the installed package (`node_modules/next/dist/docs/`, 16.2+) rather than as
a skill, so `.claude/rules/nextjs.md` points there. The Next.js skills above are workflows, not references.

To refresh a set, replace its folders with the latest from the source, update the commit above, and re-check the
matching file in `.claude/rules/`.
