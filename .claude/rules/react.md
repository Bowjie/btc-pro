---
paths:
  - "app/client/**"
  - "app/__tests__/client/**"
---

# React rules

Applies only when `app/client/package.json` depends on `react` and not on `next` (a Next.js client follows
`nextjs.md`); otherwise ignore this file. Distilled from the official React docs (react.dev: Rules of React, Learn,
and the `eslint-plugin-react-hooks` lints) and the Vercel React skills. For depth, read the matching react.dev page
(the index is `https://react.dev/llms.txt`; every page has a `.md` version) or the matching rule file in the
`vercel-react-best-practices` and `vercel-composition-patterns` skills. Don't guess an API from memory.

## Project rules take precedence

- **Folders**: if `docs/react-folder-structure.md` exists, follow it exactly, including its import boundaries.
  Otherwise match the existing layout.
- **Stack**: use only the libraries in §8 of `docs/project-requirements.md` and `package.json`. Don't add a state,
  data-fetching, router, form or UI library, or tooling such as the React Compiler, unless the brief or a change
  request says so.
- **Unit tests** go in `app/__tests__/client`, not beside the code, and only once WORKFLOW.md's Unit Test Rules allow
  them.

## Version first

Read `react` in `app/client/package.json` before writing code. Items marked **19+** or **19.2+** apply only from that
version. On older versions, use what the installed version supports (check `node_modules/@types/react` when unsure),
and don't upgrade without being asked.

## Rules of React

- Components and hooks are pure: the same props, state and context give the same output. No side effects, network
  calls, subscriptions, `Math.random()` or `Date.now()` during render.
- Never mutate props, state, context values, or anything already passed to JSX or a hook. Update immutably (spread,
  `map`, `filter`, `toSorted`, `with`).
- Call hooks only at the top level of a component or custom hook: never in a condition, loop, callback, or after an
  early return. Only a function that calls hooks gets a `use` name.
- Let React call components: render `<Item />`, never call `Item()`. Never define a component inside another component
  (`static-components`) or pass a hook around as a value.
- Keep `<StrictMode>` on. Code must survive the double render and the extra effect setup and cleanup it runs in
  development.

## Components

- Function components only; error boundaries are the one exception and stay classes.
- A component file exports only components, so Fast Refresh works (`react-refresh/only-export-components`). Constants,
  hooks and helpers go in their own files.
- Type props with a named type (`ChartHeaderProps`). **19+**: `ref` is a normal prop, so don't use `forwardRef`; render
  `<SomeContext value={…}>` instead of `<SomeContext.Provider>`.
- Keep components small and single-purpose. Move data logic into custom hooks, and calculations into pure functions
  that don't import React.
- Compose with `children` and slots instead of piling on boolean props. Give variants their own components or a
  `variant` union (`vercel-composition-patterns`).
- List `key`s are stable IDs from the data: never an array index for a list that can reorder, insert or delete, and
  never a random value. Change a `key` to reset a subtree's state.
- Prefer a ternary over `&&` for conditional JSX. Never put a number on the left of `&&`: it renders `0`.

## State

- Keep the minimum state and derive everything else during render. Never copy props into state, or keep state that
  other state already implies (`rerender-derived-state-no-effect`).
- Colocate state with the component that uses it. Lift it to the closest common parent only when siblings share it.
- Replace related booleans with one status union (`'idle' | 'loading' | 'error' | 'success'`), or a discriminated
  union that carries the data or the error. Use `useReducer` when updates follow several rules.
- Use the updater form (`setCount(c => c + 1)`) when the next state depends on the previous one, and a lazy
  initialiser (`useState(() => load())`) for an expensive initial value.
- Context is for values that many components read and that change rarely (settings, a store handle). Split contexts by
  how often they change, and expose each through a typed `useX()` hook that throws outside its provider. A value that
  changes often and is read widely lives in an external store, read with `useSyncExternalStore` and a selector.

## Effects

- An effect synchronises with something outside React: a subscription, a timer, a browser API, or an imperative
  library. Before writing one, check "You Might Not Need an Effect":
  - data for rendering → compute it during render (`useMemo` if it is expensive)
  - a reaction to a user action → the event handler
  - resetting state when a prop changes → a `key`
  - notifying a parent, or chaining state updates → the same event handler
- Don't call `setState` synchronously in an effect body (`set-state-in-effect`).
- Clean up every subscription, listener, timer, observer and pending request in the effect's cleanup.
- List every reactive value as a dependency and never silence `exhaustive-deps`. To drop a dependency, change the code:
  move the function into the effect, depend on primitives, use the updater form, or (**19.2+**) read non-reactive
  values through `useEffectEvent`, whose result never goes in a dependency list.
- When an effect fetches: ignore stale responses (an `ignore` flag or `AbortController` in the cleanup), start
  independent requests together with `Promise.all`, and set loading, error and data from one place.
- Subscribe to external stores and browser state (`matchMedia`, `online`, `storage` events) with
  `useSyncExternalStore`, not an effect plus state.
- Use `useLayoutEffect` only to measure layout before paint.

## Refs and imperative libraries

- Refs hold values that don't affect the output: DOM nodes, timer IDs, library instances. Don't read or write
  `ref.current` during render, except to initialise it lazily (`refs`).
- Wrap an imperative widget (chart, map, editor) in one component: create the instance once in an effect on a
  container ref, keep it in a ref, apply data and option changes in separate effects, and destroy it in the cleanup.
  Don't recreate it when the data changes. Subscribe to its events in effects and unsubscribe in the cleanup.

## Performance

- Check whether the React Compiler is on (`babel-plugin-react-compiler` in `package.json` and the Vite config). If it
  is, don't add `useMemo`, `useCallback` or `memo` by hand. If it isn't, memoise only where it pays: an expensive
  calculation, a prop passed to a `memo` child, an effect dependency, or a context value.
- Keep hot values out of React state: a value that changes many times a second and doesn't need a re-render goes in a
  ref or an external store (`rerender-use-ref-transient-values`).
- Use `useTransition` or `useDeferredValue` to keep input responsive during an expensive re-render.
- Lazy-load heavy, rarely used parts with `lazy()` and `<Suspense>`. Import modules directly rather than through barrel
  files, except where the folder rules make a feature's `index.ts` its public API.
- For any performance question, read the matching rule in `vercel-react-best-practices`. In a client-only app, skip
  its `server-*` and hydration rules, and read `next/dynamic` as `lazy()`.

## Data, loading and errors

- Components never call the network or storage directly. They go through the service and storage layers, via hooks.
- Every async view renders its loading, empty and error states, with a retry where the requirements ask for one.
- Wrap each feature area in an error boundary so one failure doesn't blank the screen. Boundaries don't catch errors
  in event handlers, effects or async code: catch those and put them in state.
- Validate external payloads at the service boundary. A TypeScript type is not a runtime check.
- **19+**: pass `use()` only a promise created outside render (cached, or handed down by a parent). A promise created
  during render is a new request on every render.

## Forms

- Every input has a label. Use a controlled input when the UI reacts to the value as it is typed; otherwise read the
  value on submit.
- **19+**: for submissions, `<form action>` with `useActionState` and `useFormStatus` handles the pending and error
  state.

## TypeScript

- Strict TypeScript. No `any`; use `unknown` and narrow it. No non-null `!` on a value that can really be missing.
- Type event handlers with React's event types (`React.ChangeEvent<HTMLInputElement>`), and type-only imports with
  `import type`.
- Prefer string-literal unions and `as const` objects over `enum`, which `erasableSyntaxOnly` forbids.

## Styling and accessibility

- Use the styling method §8 of the requirements names. Take colours, spacing and type from the design tokens, never
  hard-coded values. Use an inline `style` only for values computed at runtime.
- Meet WCAG AA: semantic elements first (a `<button>`, not a clickable `<div>`), labels, visible keyboard focus, focus
  management for dialogs and popovers, colour contrast, and `prefers-reduced-motion`. Use `useId` for label and ARIA
  ids.

## Security

- Never pass untrusted data to `dangerouslySetInnerHTML`, or to an `href` or `src` without checking its scheme.
- Client code is public: no secrets in it, and every `VITE_*` env var ships to the browser.

## Testing (once allowed)

- Use the project's runner (Vitest for a Vite app) with React Testing Library: query by role and label, interact
  through `user-event`, and assert what the user sees, not implementation details.

## Verify

- Run the typecheck, lint and build scripts, and fix every error and every `react-hooks` warning. Fix `react-hooks`
  findings in the code; never disable the rule.
- If a dev server script exists, start it, load the changed screens, check the browser console for errors and React
  warnings, then stop the server.
