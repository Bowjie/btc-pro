# Tasks

`tasks/todo/<feature-name>/` holds pending work and `tasks/done/<feature-name>/` holds completed work. When to make a
folder, how chunks are numbered, and how a chunk is closed are in "How to handle a task" and "Closing a chunk" of
`WORKFLOW.md`. This file only holds the templates.

## `TASKS.md` template

```markdown
# Feature: <feature name>

<one or two lines: what this feature delivers>

Run **one chunk per fresh session**, starting with `.claude/prompts/how-to-start-a-task.md`. When a chunk is
finished, close it as described in "Closing a chunk" of `WORKFLOW.md`. This file stays in `tasks/todo` until every
box is ticked.

## Locked decisions

Full text: `docs/project-requirements.md` §n.n, CR `<file>` (if any).

- **<topic>**: <the decision, exactly as the code must follow it>

## Shared inputs (every chunk)

- `WORKFLOW.md` rules that apply to the agents (Code Comments Rule, Unit Test Rules)
- `docs/functionality/<area>.md` (<PREFIX>-n … <PREFIX>-m)
- `docs/change-request/<file>` (if any)

## Progress

- [ ] 00 — <title> (`00-<name>.md`) — <agent>
- [ ] 01 — <title> (`01-<name>.md`) — <agent>

## Dependencies

- 01 needs 00 · … (one line per non-obvious ordering, with the reason)
- Parallel: <agents within a chunk that don't depend on each other, e.g. 04 `frontend` + `mobile`>
```

## Chunk template

````markdown
# nn — <title>

**Agent(s)**: `<agent>` (several when the chunk needs them, e.g. `frontend` + `mobile`). **Output**: <the folders or files this chunk writes>.

## Inputs

- `docs/functionality/<area>.md` <PREFIX>-n, <PREFIX>-m: the behaviour this chunk implements
- `docs/change-request/<file>`: if this chunk implements part of one; it wins over the entries where they differ
- Chunk <nn> hand-off: `tasks/done/<feature-name>/<nn-name>.md` › Outcome
- Other docs this chunk needs, and only those (`docs/database-schema.md`, `docs/design-system/<name>/` mockups, …)

## Steps

A chunk is a whole phase of the feature (2 to 4 per feature), so it holds several steps; group them by agent, and mark which groups can run in parallel.

1. <step>

## Acceptance criteria

- <PREFIX>-n: <observable outcome, checkable on the running app or the build>

## Verification

```bash
<build, typecheck, lint, or manual run command>
```

## Outcome (<YYYY-MM-DD>)

Filled in when the chunk closes: what was built, deviations from the steps and why, owner decisions made in the
session, and notes for later chunks (contracts, file names, known issues that are not defects). Also: the rounds used
per loop of the Build loop, open findings moved to `nnb-fix-<name>.md` (if any), and the decisions made while away.
````
