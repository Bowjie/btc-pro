---
paths:
  - "app/client/**"
  - "app/__tests__/client/**"
---

# Angular rules

Applies only when `app/client/package.json` depends on `@angular/core`; otherwise ignore this file. Distilled from the official Angular AI guidance
(angular.dev `best-practices.md` and style guide, Angular 22). For depth on any topic, load the `angular-developer`
skill and read the matching file in `.claude/skills/angular-developer/references/`. Don't guess an API from memory.

## Project rules take precedence

Where these clash with the official guidance, the project wins:

- **Folders**: follow `docs/angular-folder-structure.md` exactly (`core/models`, `core/services`, `core/auth`,
  `shared/components|directives|pipes|environments`, `features/<domain>`). The official style guide discourages
  type-based folders, but this project uses them on purpose.
- **Unit tests** go in `app/__tests__/client`, not next to the code, and only once WORKFLOW.md's Unit Test Rules
  allow them.
- **File and class suffixes**: match the files already in the folder (`user-profile.component.ts` /
  `UserProfileComponent` versus `user-profile.ts` / `UserProfile`). Never mix the two styles in one feature. In a
  fresh app, keep whatever the CLI generates. Models keep `.model.ts`.

## Version first

Read `@angular/core` in `app/client/package.json` before writing code. Items marked **v22+** apply only to v22 and
later. On older versions, use what that version supports, and don't upgrade without being asked.

## TypeScript

- Strict type checking. No `any`; use `unknown` when the type is uncertain.
- Rely on inference when the type is obvious.

## Components

- Standalone only, no NgModules. Don't write `standalone: true`; it's the default since v20.
- **v22+**: don't set `changeDetection: ChangeDetectionStrategy.OnPush`; it's the default. Before v22, set it
  explicitly on every component.
- Use `input()`, `output()` and `model()` (for `[(x)]` two-way binding), never `@Input`/`@Output`. Mark them `readonly`.
- Use signal queries (`viewChild`, `viewChildren`, `contentChild`, `contentChildren`), not the decorators.
- Put host bindings and listeners in the decorator's `host: {}` object, never `@HostBinding`/`@HostListener`.
- Template-only members are `protected`. Put injected deps, inputs, outputs and queries at the top, before methods.
- Keep components small, single-purpose and presentational. Move validation and data transforms out of the class.
- Inline templates are fine for small components. External `templateUrl`/`styleUrl` paths are relative to the TS file.
- Don't import `CommonModule`; import only the directives and pipes the template uses.
- Use `NgOptimizedImage` (`ngSrc`) for static images (not for inline base64).
- Lifecycle hooks implement their interface (`implements OnInit`) and only call well-named methods.

## Templates

- Use native control flow (`@if`, `@for` with `track`, `@switch`), never `*ngIf`, `*ngFor` or `*ngSwitch`.
- Use `[class.x]`/`[class]` and `[style.x]`/`[style]` bindings, never `ngClass` or `ngStyle`.
- Keep templates simple. Move complex expressions into a `computed()`.
- Name handlers for what they do (`saveUser()`), not for the event (`handleClick()`).
- Use the `async` pipe for observables. Don't assume globals (`new Date()`, `window`, `document`) exist in templates.
- Use `@defer` for heavy, below-the-fold content.

## State and reactivity

- Signals for local state, `computed()` for derived state, and `linkedSignal()` for writable state that resets from
  a source.
- Update with `set()`/`update()`; never `mutate()`. Keep transformations pure.
- `effect()` is a last resort (logging, syncing to non-Angular APIs), never for propagating state. Use
  `afterRenderEffect` for DOM work.
- Use `resource()`/`httpResource()` for async data in signal state, and render its loading, error and value states.
- For RxJS interop, use `toSignal`/`toObservable` and `takeUntilDestroyed`.

## Services and DI

- Use `inject()`, not constructor injection.
- Singletons use `providedIn: 'root'`. **v22+**: prefer the `@Service` decorator for new singleton services.
- One responsibility per service. `core/services` maps the API endpoints and types each response with an interface
  from `core/models`.
- Use `InjectionToken` for non-class config.

## HTTP and routing

- Use `provideHttpClient(withInterceptors([...]))` with functional interceptors. Auth guards and interceptors live in
  `core/auth`.
- Routes are lazy (`loadComponent`/`loadChildren`) per feature. Guards and resolvers are functional (`CanActivateFn`,
  `ResolveFn`).

## Forms

- **v22+**: new forms use Signal Forms (`@angular/forms/signals`). Otherwise use typed Reactive Forms, not
  template-driven ones. Existing forms keep their current approach.

## Accessibility

- Must pass AXE checks and meet WCAG AA (focus management, colour contrast, ARIA). Use Angular Aria for custom
  accordion, listbox, combobox, menu, tabs, toolbar, tree and grid components.

## Testing (once allowed)

- Use the project's runner (Vitest by default in new apps), and run tests zoneless and async-first: act, then
  `await fixture.whenStable()`, then assert. Don't call `fixture.detectChanges()`.
- Prefer component harnesses for interaction, and `RouterTestingHarness` for routing.

## Tooling

- Scaffold with `npx ng generate ...`, then adapt the output to the folder rules above.
- After changing code, run `npx ng build` and fix every error before reporting done.
- Use `ng update` migrations to modernise older code rather than rewriting it by hand.
