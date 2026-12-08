# Agents

Each agent is defined in `.claude/agents/<name>.md`. All are project-agnostic: they inspect the codebase they are
pointed at instead of assuming a layout. Read the agent file before delegating so you know its working method.

| Agent                  | Does                                     | Writes to                                         | Runs after                                  |
| ---------------------- | ---------------------------------------- | ------------------------------------------------- | ------------------------------------------- |
| `dba`                  | schema, migrations, seeds                | migrations, `docs/database-schema.md`             | requirements frozen or CR approved          |
| `backend`              | API                                      | `app/api`                                         | `dba`                                       |
| `frontend`             | web client                               | `app/client`                                      | `backend`, and the screen's mockup exists   |
| `angular-dev`          | web client, when it is Angular           | `app/client`                                      | `backend`, and the screen's mockup exists   |
| `nextjs-dev`           | web client, when it is Next.js           | `app/client`                                      | `backend`, and the screen's mockup exists   |
| `react-dev`            | web client, when it is plain React       | `app/client`                                      | `backend`, and the screen's mockup exists   |
| `mobile`               | mobile app                               | `app/mobile`                                      | `backend`, and the screen's mockup exists   |
| `researcher`           | research for a decision                  | `docs/research/<topic>.md`                        | nothing; run it before the decision         |
| `code-reviewer`        | reviews a diff (read-only)               | its report only                                   | the code it reviews                         |
| `qa-engineer`          | end-to-end verification                  | `app/__tests__/e2e`, its report                   | the review loop of the chunk it verifies    |
| `security-penetration` | security assessment                      | `docs/security/<YYYY-MM-DD>-report.md`            | the build chunks it assesses                |
| `seo-specialist`       | SEO audit, fixes when the brief asks     | `docs/seo/<YYYY-MM-DD>-report.md`, `app/client`   | on demand, e.g. before a launch             |
| `production-readiness` | go / no-go before a launch               | `docs/production-readiness/<YYYY-MM-DD>-report.md` | on demand, e.g. before a launch            |

- `angular-dev`, `nextjs-dev`, and `react-dev` (React without Next.js) replace `frontend` when the web client uses
  their framework, and follow its file in `.claude/rules/`. `frontend` is for any other web stack. Wherever this file
  or a chunk file says `frontend`, use the agent for the client's stack.
- Unit tests, once allowed (see "Unit Test Rules"), go in `app/__tests__/api`, `app/__tests__/client`, and
  `app/__tests__/mobile`.
- `docs/design-system/<name>/` holds the UI mockups I provide: the visual source of truth for `frontend` and `mobile`.
- `seo-specialist` and `production-readiness` are not part of the build flow or the chunk numbering.

## How agents work

- The main session orchestrates: it plans, writes the briefs, delegates, checks the reports, and closes the chunk.
  Work in the `dba`, `backend`, `frontend`, and `mobile` scope goes to that agent; the main session may make small
  edits itself (one-liners, code-review fixes).
- Agents see only their agent file and the brief, not this file. Every brief names: the task or chunk file, the
  functionality IDs and CR it implements, the `Outcome` of earlier chunks it builds on, where the output goes, and the
  rules here that apply (Code Comments Rule, Unit Test Rules).
- **Parallel**: agents with no dependency between them start in the same message. The "Runs after" column is the
  dependency graph: for example `frontend` and `mobile` together, `code-reviewer` and `security-penetration`
  together, `researcher` alongside anything. Two agents that write never work on the same files at the same time.
- Dependent agents run in order, and each brief carries what the previous agent reported (schema, endpoint list,
  payload shapes).
- Check every report before moving on: the verification output must be pasted and deviations explained. A claim
  without evidence is re-run, not trusted.
- When an agent reports a blocker (missing mockup, unclear requirement), the main session decides it (see "Working
  while I'm away") and re-briefs the agent.

### Build loop

Every chunk that changes application code runs this loop. Each loop has a cap of **3 rounds**.

1. **Write**: the writer agents (`dba`, `backend`, `frontend`, `angular-dev`, `nextjs-dev`, `react-dev`, `mobile`)
   build the chunk. Each one ends with the chunk's verification command passing.
2. **Review loop**: `code-reviewer` reviews the chunk's diff against the chunk's functionality entries and CR.
   - PASS: no bug or security findings, and no critical or high findings. Medium and low smells or simplifications
     are fixed in the same round where cheap, or skipped with a reason. They never trigger another round on their
     own.
   - CHANGES REQUIRED: the findings go back to the writer agent that owns the file. Resume it with SendMessage so it
     keeps its context, or start a new agent if that isn't possible. Then review again. From round 2 on, the brief
     lists the earlier findings so the reviewer checks each one first.
3. **QA loop**: `qa-engineer` launches the app and checks the chunk's acceptance criteria: in a browser (Playwright)
   for the web client, on a simulator or emulator for mobile, and with HTTP requests against the running API for an
   API-only chunk. A `dba`-only chunk skips this loop.
   - PASS: every acceptance criterion passes and no defect is above low severity.
   - FAIL: the defects go back to the owning writer agent, which fixes them and reruns the verification command.
     Then QA retests the failed scenarios and smoke-tests the ones that passed.
4. **Cap reached**: after round 3 of either loop, stop that loop and record what is still open. If the review loop
   hit the cap, still run the QA loop. When the chunk closes, the open findings become a follow-up chunk (see
   "Closing a chunk").

The main session judges PASS and FAIL from the report, not from the agent's claim. A verdict with no pasted evidence
(test, lint, or Playwright output, screenshots) is re-run and does not count as a round. A one-liner the main session
fixes itself still goes through the next round.

# Workflows

## Unclear prompt or instructions

Always ask me if my prompt or instruction is unclear, before I approve the plan. After approval, see "Working while
I'm away".

## Working while I'm away

Questions are asked only before I approve, in plan mode. Once I approve a plan, `TASKS.md`, or a decision, I'm away
until the session stops, so:

- Don't ask me anything. For every question, yours or one an agent reports, take the option you would mark
  (Recommended). If none is clearly better, take the one that is smallest, easiest to undo, and closest to the
  locked decisions and the functionality docs.
- A screen with no mockup: build it from the nearest mockups in `docs/design-system/` and the existing components,
  and mark it "needs mockup review".
- Record every such decision in the chunk's Outcome under "Decisions made while away": the question, what you chose,
  the alternatives, and why. Without a task folder, list them in the final message.
- Still never, even unattended: commit or push, delete data or files outside the chunk's scope, edit the frozen
  `docs/project-requirements.md`, or use real third-party accounts or non-local environments. If the only way
  forward needs one of these, skip that part, record it as open, and carry on with the rest.

## New project

1. Always do the requirements gathering in plan mode. Fill in the numbered skeleton already in
   `docs/project-requirements.md` (it starts at `Status: draft`).
2. Its §8 (technology stack) and §9 (UI mockups) also cover:
   - the database or SQL technology (if needed)
   - the backend API technology and language (if needed)
   - the frontend technology, helper libraries, and UI libraries (web app only)
   - the mobile framework or technology (mobile app only)
   - the UI mockups: put the ones I provide (and any brand assets) in `docs/design-system/<name>/` and link them in §9
3. While gathering the requirements, also document the functionality of the app. This is the source of truth when
   doing the functional verification of the app. `docs/functionality-of-app.md` is only the index. Every `§4.n`
   feature area becomes one file under `docs/functionality/`, written from `docs/functionality/_template.md`, with
   the same prefix and area-prefixed entries (`AUTH-1`, `AUTH-2`, …) that each cite their `§` source in the
   requirements. List every area and entry in the index.
4. Gathering ends when every §11 open question is answered; then set `Status: frozen (<date>)`. From then on
   `project-requirements.md` is frozen, while the functionality docs stay living (see "Changing the requirements").

Each chunk is verified against its own acceptance criteria by the QA loop when it closes; there is no separate QA chunk per feature
area. The final `qa-engineer` chunk covers only app-wide scenarios (offline, backup and restore, accessibility,
performance).

## Existing project

Run this once, in plan mode, when the framework is copied into a repo that already has code.

1. Map the project's real code paths (api, client, mobile, tests) and write them into the "Writes to" column of the
   Agents table. Briefs pass these paths to the agents.
2. Write a short baseline of `docs/project-requirements.md` from the existing app: overview, platforms, roles, and the
   stack in §8. A §4 area that isn't documented yet gets `Not yet documented — added when first touched`. Then set
   `Status: frozen (<date>)`.
3. The functionality docs grow with the work: the first task that touches an undocumented area first documents that
   area as it behaves now (exploring agents run in parallel), then the change itself goes through a change request.
4. Existing screens are the visual reference for the screens they cover; a new screen still needs a mockup.
5. Existing tests are run during verification but not edited; the Unit Test Rules apply to new tests.

## Changing the requirements

`docs/project-requirements.md` is **frozen**: never edit it again, not for new features and not for corrections.
Every change request (new feature, changed behaviour, removed scope, contract change) gets its own file
`docs/change-request/YYYY-MM-DD-<slug>.md`, written in plan mode from the template in `docs/change-request/README.md`.
That README also holds the precedence rules and what the **docs-sync** step updates.

The functionality docs are **living**: they always describe what the app does now, and change only when a change
request is **implemented**: by the docs-sync step in "Closing a chunk", or, for a small change without a task folder,
in the same session.

`node scripts/check-docs.mjs` checks that every docs-sync is complete. The pre-commit hook in `.githooks/` runs it on
every commit; enable it once per clone with `./scripts/setup-hooks.sh`.

## How to handle a task

0. Triage first: find the functionality entries (`AUTH-1`, …) the task implements.
   - `docs/project-requirements.md` is still `Status: draft`: do "New project" first, or "Existing project" if the
     repo already has app code.
   - The area isn't documented yet (existing project): document it first (see "Existing project").
   - The behaviour is not covered by an active entry, or changes one: write a change request first (see "Changing
     the requirements").
   - Otherwise it is a task against existing entries.
1. If the task is a big effort (it won't fit one session, or needs more than one of the `dba`, `backend`,
   `frontend` and `mobile` agents), say so and **ask me first** whether to break it down into phases. Once I agree,
   create a **folder** named after the feature under `tasks/todo/<feature-name>/`, from the templates in
   `tasks/README.md`, containing
   - `TASKS.md` — the index: locked decisions, shared inputs, a progress checklist, and dependency notes
   - one numbered markdown file per phase (`00-…`, `01-…`); a phase is one chunk file

   Break the work into **2 to 4 phases**: every phase costs a fresh session, a close-out, and a review stop. Group by
   deliverable, not by screen, endpoint, or table; a typical split is data and API, then client and mobile, then
   verification. Phases are large, so spawn independent agents in parallel inside a phase (see "How agents work"),
   for example `frontend` and `mobile`, or two `backend` agents on separate modules. If the work really needs more
   than 4 phases, say why and ask me first.
2. Otherwise: no task folder; do it directly.

Write the task folder in plan mode, and wait for my approval of `TASKS.md` before chunk 00 starts. Each chunk runs in
a **fresh session** that starts in plan mode with `.claude/prompts/how-to-start-a-task.md`; the chunk file must be
self-contained (see the chunk template in `tasks/README.md`) so that session doesn't re-read the whole spec.

Chunk numbering in `TASKS.md`:

- A chunk that adds a screen with no mockup in `docs/design-system/` is flagged while writing `TASKS.md`, and I'm
  asked for the mockup then. During execution, "Working while I'm away" applies.
- If a feature area handles auth, payments, file upload, or personal data, the build chunks that finish it are
  followed by a security chunk: `nn-sec-<area>.md` (`security-penetration`). It counts toward the 4-phase cap; where
  possible make it the last phase covering all such areas instead of one per area.
- A change request, or defects from a QA or security chunk, that land mid-feature become a new chunk right after the
  chunk they amend, with a letter suffix (`09b-<name>.md`), so existing numbers never shift.

## Closing a chunk

Every chunk ends with these steps, in order:

1. Run the chunk's verification command; it must pass.
2. For chunks that change application code: run the "Build loop" (review loop, then QA loop).
3. If either loop hit the cap: create `nnb-fix-<name>.md` from the chunk template, with the open findings as its
   steps and acceptance criteria, and add it to `TASKS.md` Progress directly after this chunk.
4. If the chunk finishes a change request (it is the chunk named in the CR's _Implemented by_), do the docs-sync
   step. Then run `node scripts/check-docs.mjs`.
5. Fill in the chunk's `Outcome` section, move the chunk file to `tasks/done/<feature-name>/<nn-name>.md` (keep the
   feature folder name), and tick its box in `TASKS.md`.
6. If that was the last box: move `TASKS.md` to `tasks/done/<feature-name>/`, remove the empty
   `tasks/todo/<feature-name>/`, and update any CR _Implemented by_ that still points at the todo folder.
7. Stop so I can review and commit.

## Unit Test Rules

- Do not write unit test until app is fully developed.
- Until then, task files have no unit-test steps, and each chunk's verification command is a build, typecheck, lint,
  or manual run of the app.

## Code Comments Rule

- Do not add comments, except TODO comments.
- Keep existing comments unless they are wrong or outdated; then fix or remove them.
- Tool directives (`eslint-disable`, `@ts-expect-error`, `prettier-ignore`, …) and licence headers are not covered by
  this rule.
