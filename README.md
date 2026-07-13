# ShopSphere 🛍️

**A production-shaped e-commerce application, built as a complete React interview reference.**

React 19 · TypeScript · Tailwind v4 · Redux Toolkit · React Query · Express 5 · MySQL 8 · Storybook · Vitest

---

## What this is

Most interview-prep repos are a folder of `Counter.tsx` files. This is a **real
application** — a storefront with a catalogue, search, filters, a cart, a transactional
checkout, order history, an admin CRUD panel with file upload, and JWT auth with
refresh-token rotation — where **every concept a 5+ year React interview asks about is
implemented for real, in the place a real app would actually need it.**

Then it goes one step further: a **Concepts Lab** at `/concepts` where every pattern runs
live, with **render counts and timings printed on screen** — so you can *see* that
`React.memo` did nothing until the parent passed a stable callback, and *watch* a list of
10,000 rows crawl until windowing fixes it.

> **📚 The documentation is bilingual — हिंदी + English.** Every concept is explained in
> both languages, with 10 sections each: concept, why it exists, how it works internally,
> real-world example, this project's implementation, interview questions (basic →
> advanced) with model answers, common mistakes, best practices, performance
> considerations, and when *not* to use it.

---

## Quick start

```bash
# Prerequisites: Node 22+, MySQL 8 running locally

npm run setup       # installs frontend + server deps, creates server/.env
                    # → now edit server/.env with your MySQL credentials

npm run db:reset    # creates the schema; seeds 60 products, 8 categories, 2 users
npm run dev:api     # terminal 1 — API on :4000
npm run dev         # terminal 2 — app on :5173
```

| Role     | Email                  | Password    |
| -------- | ---------------------- | ----------- |
| Admin    | `admin@shopsphere.dev` | `Admin@123` |
| Customer | `user@shopsphere.dev`  | `User@123`  |

```bash
npm run storybook   # component library + a11y audit, on :6006
npm test            # Vitest + Testing Library
npm run typecheck   # strict tsc
```

Full setup notes, architecture and the end-to-end data flow:
**[docs/01-architecture.md](./docs/01-architecture.md)**

---

## 📚 The documentation

| #  | Document                                                          | What's in it                                                                             |
| -- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 01 | [Architecture](./docs/01-architecture.md)                          | Setup, the stack and why each piece, folder structure, end-to-end data flow               |
| 02 | [React Hooks](./docs/02-react-hooks.md)                            | Every built-in hook — including how each works *internally* on the fiber                  |
| 03 | [Custom Hooks](./docs/03-custom-hooks.md)                          | The hooks in this repo, and the non-obvious engineering inside each                       |
| 04 | [Design Patterns](./docs/04-design-patterns.md)                    | HOC, render props, compound components, controlled/uncontrolled, state reducer            |
| 05 | [Performance](./docs/05-performance.md)                            | Reconciliation, memoization, virtualization, code splitting, Web Vitals                   |
| 06 | [State Management](./docs/06-state-management.md)                  | Server vs client state — the framing that actually answers "Redux or Context?"            |
| 07 | [Routing](./docs/07-routing.md)                                    | React Router v7, guards, lazy routes, SPA focus & scroll restoration                      |
| 08 | [Auth & Security](./docs/08-auth-and-security.md)                  | JWT, where to store a token, refresh rotation, XSS, CSRF, SQLi, IDOR, race conditions     |
| 09 | [Forms & API](./docs/09-forms-and-api.md)                          | react-hook-form, zod, file upload, React Query in depth, pagination, optimistic updates   |
| 10 | [Testing, A11y & Storybook](./docs/10-testing-a11y-storybook.md)   | RTL, MSW, axe, focus management, CSF3, play functions                                     |
| 11 | [JavaScript Essentials](./docs/11-javascript-essentials.md)        | Closures, event loop, `this`, references — each tied to the React bug it causes           |
| 12 | [React Internals](./docs/12-react-internals.md)                    | VDOM, reconciliation, Fiber, why hooks can't be conditional, concurrent rendering, RSC    |
| 13 | [Interview Question Bank](./docs/13-interview-question-bank.md)    | Hundreds of real questions with model answers, plus the machine-coding round              |
| 14 | [Best Practices](./docs/14-best-practices.md)                      | Folder structure, code review checklist, and an honest "what I'd do differently"          |

---

## Every topic, and where it's implemented

### Hooks
`useState` `useEffect` `useContext` `useReducer` `useRef` `useMemo` `useCallback`
`useLayoutEffect` `useInsertionEffect` `useImperativeHandle` `useId` `useTransition`
`useDeferredValue` `useSyncExternalStore` `useDebugValue` `useOptimistic` `useActionState`
`useFormStatus` `use()` — every one running in [`src/patterns/hooks-showcase/`](./src/patterns/hooks-showcase/),
each with an e-commerce example rather than a counter.

### Patterns

| Pattern                    | Where                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Higher-Order Components    | [`src/patterns/hoc/`](./src/patterns/hoc/) — including the remount bug that catches everyone                                    |
| Render Props               | [`src/patterns/render-props/`](./src/patterns/render-props/)                                                                    |
| Compound Components        | [`src/components/ui/Tabs.tsx`](./src/components/ui/Tabs.tsx), [`src/patterns/compound/`](./src/patterns/compound/)              |
| Controlled vs Uncontrolled | [`src/patterns/controlled-uncontrolled/`](./src/patterns/controlled-uncontrolled/)                                              |
| State Reducer              | [`src/patterns/state-reducer/`](./src/patterns/state-reducer/)                                                                  |
| Error Boundaries           | [`src/components/common/ErrorBoundary.tsx`](./src/components/common/ErrorBoundary.tsx)                                          |
| Portals + focus trap       | [`src/components/ui/Modal.tsx`](./src/components/ui/Modal.tsx)                                                                  |

### Performance — proven, not asserted

The [Performance Lab](./src/patterns/performance/) prints live render counts on screen:

- **`MemoDemo`** — toggle between an inline arrow and a `useCallback` handler and watch
  `React.memo` switch from doing *nothing* to doing *everything*. The best possible answer
  to "explain memo and useCallback".
- **`UseMemoDemo`** — a 10,000-item filter + sort, with a live millisecond readout.
- **`TransitionDemo`** — `useTransition` and `useDeferredValue` on the same slow list, side
  by side, so the difference stops being a vibe.
- **`VirtualizedList`** — 10,000 rows, hand-rolled windowing, with the DOM-node count
  visible. Memoization cannot save you here; rendering fewer nodes can.
- **`KeyDemo`** — reorder a list of stateful rows with `key={index}` and watch the state
  attach to the wrong row.
- **`ContextSplitDemo`** — why every consumer re-renders, and the two ways to fix it.

### Real application features

Debounced, FULLTEXT-indexed search · Filtering · Sorting · Pagination · Infinite scroll
(IntersectionObserver, with an accessible "load more" fallback) · Cart with localStorage
persistence · Multi-step checkout · Order history · Admin CRUD · Drag-and-drop file upload
with progress and cancellation · Dark mode with no flash-of-wrong-theme · Toasts ·
Optimistic updates with rollback

### Security — the part most portfolio projects skip

- Access token **in memory**, refresh token in an **httpOnly + SameSite cookie** — and the
  docs explain precisely what each half defends against.
- **Refresh-token rotation with reuse detection**, plus a **single-flight refresh queue** in
  the axios interceptor: ten parallel 401s must not fire ten refresh calls, because with
  rotation nine of them look like token *theft* and log the user out.
- **Parameterised SQL** everywhere, with an `ORDER BY` **whitelist** — because you cannot
  bind an identifier.
- **Transactional checkout** with `SELECT … FOR UPDATE`: two shoppers, one unit of stock,
  and the second correctly gets a 409 instead of the shop overselling.
- **Server-recomputed totals.** The client sends `{ productId, quantity }` and never a price.
- **An idempotency key on checkout.** The order commits, the response is lost in a tunnel,
  the user taps "Place order" again — the client cannot tell that apart from a request that
  never arrived. A `UNIQUE (user_id, idempotency_key)` constraint lets the *database*
  arbitrate, so the replay returns the original order instead of charging twice. (Checking
  first and then inserting is a TOCTOU race; the constraint is what makes it airtight.)
- bcrypt, rate limiting, helmet, CORS, RBAC, IDOR ownership checks, upload validation.

### Three bugs this codebase found, fixed, and then documented

The most useful interview material in here is not the code that worked first time. Each of
these is written up where it lives, because "I hit that and here's why it happens" is the
answer that separates five years of experience from one year repeated five times:

- **A StrictMode deadlock in auth.** A `useRef` "run once" guard (to stop double refresh
  calls against a rotating refresh token) plus the usual `let cancelled = false` cleanup
  flag — both individually textbook — combine to hang the app on "Restoring your session…"
  *forever*, silently, with a clean console. StrictMode's fake unmount trips the cancel
  flag; its remount hits the already-true ref and fires nothing. See
  [`src/context/AuthContext.tsx`](./src/context/AuthContext.tsx) and its regression test,
  which only catches the bug because it renders inside `<StrictMode>`.
- **Pricing rules duplicated across the trust boundary.** The cart computed totals in floats;
  the server computed the same order in integer cents. They agreed on everything anyone
  tested. Fixed with [`shared/pricing.ts`](./shared/pricing.ts) and a test that asserts the
  two agree to the cent.
- **Contrast failures caught by the a11y gate.** `text-slate-400` on white is 2.8:1 — below
  WCAG AA — and `opacity-50` on disabled text lands at 1.93:1. The Storybook a11y addon runs
  at `test: 'error'`, so axe *failed the build* rather than filing a warning nobody reads.

---

## How to actually use this repo

Reading the docs will get you through a first round. What gets you through the technical
round is being able to say *"I built that, and here is the trade-off I made."*

So **run the app, break it, and read the comments.** The code is commented deliberately:
every comment answers a *why* question an interviewer would ask — why a ref and not state,
why `useLayoutEffect` here, why the refresh queue is single-flight, why the cart is in
Redux but the products are not — and never narrates what the next line does.

Then open the [Interview Question Bank](./docs/13-interview-question-bank.md) and answer
the questions out loud, citing this codebase.

---

## License

MIT — built for learning. No real payments are processed.
