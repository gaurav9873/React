# 01 — Architecture & Getting Started

> **Is document mein / In this document:** how the project is put together, why each
> decision was made, and how to run it. Har section Hindi aur English dono mein hai.

---

## Table of contents

1. [Run it locally](#run-it-locally)
2. [The stack, and why each piece](#the-stack-and-why-each-piece)
3. [Folder structure](#folder-structure)
4. [The data flow, end to end](#the-data-flow-end-to-end)
5. [Where every interview topic lives](#where-every-interview-topic-lives)

---

## Run it locally

### Prerequisites

- **Node 22+** (the server runs TypeScript directly via `node --experimental-strip-types`)
- **MySQL 8+** running locally

### Steps

```bash
# 1. Install everything (frontend + server) and create server/.env from the template
npm run setup

# 2. Edit server/.env — set DB_USER / DB_PASSWORD for your local MySQL.
#    Generate real secrets with:
#      node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 3. Create the schema and seed ~60 products, 8 categories, reviews and 2 users
npm run db:reset

# 4. Terminal 1 — the API on :4000
npm run dev:api

# 5. Terminal 2 — the React app on :5173
npm run dev
```

Open <http://localhost:5173>.

**Demo accounts** (created by the seed):

| Role     | Email                   | Password    |
| -------- | ----------------------- | ----------- |
| Admin    | `admin@shopsphere.dev`  | `Admin@123` |
| Customer | `user@shopsphere.dev`   | `User@123`  |

### The other commands

```bash
npm run storybook     # component library + docs + a11y audit, on :6006
npm test              # unit + integration tests (Vitest + Testing Library)
npm run test:ui       # every Storybook story run as a real browser test
npm run typecheck     # tsc --noEmit
npm run build         # production build
```

---

## The stack, and why each piece

### 🇬🇧 English

Every dependency here is one you would have to defend in a code review, so each one is
listed with the reason it earns its place — and, where relevant, what it is *not* for.

| Layer          | Choice                | Why this and not the obvious alternative                                                                                                                                                     |
| -------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI             | **React 19**          | `use()`, `useOptimistic`, `useActionState`, and ref-as-a-prop (no more `forwardRef`) are all demonstrated.                                                                                     |
| Language       | **TypeScript strict** | A shared `src/types/api.ts` is the contract between client and server. Drift becomes a compile error instead of a 2am incident.                                                                |
| Build          | **Vite**              | Fast HMR; route-level code splitting and manual vendor chunks are configured in `vite.config.ts`.                                                                                              |
| Styling        | **Tailwind v4**       | Configured in CSS (`@theme` in `src/index.css`), not a JS config file. Utility classes keep styles colocated with markup, which is what makes a component genuinely deletable.                 |
| Server state   | **React Query**       | Products, orders and reviews live in MySQL, not in this app. They need caching, deduplication, background refetching and invalidation — all of which you would otherwise hand-roll in Redux.   |
| Client state   | **Redux Toolkit**     | The cart. It is owned by the browser, read by many components, and updated frequently — so it needs *selector-level* subscriptions, which Context cannot give you.                             |
| Cross-cutting  | **Context API**       | Auth, theme, toasts. Low-frequency, widely-read values — exactly what Context is for.                                                                                                          |
| Forms          | **react-hook-form + zod** | Uncontrolled inputs mean a 20-field form re-renders on submit, not on every keystroke. Zod gives one schema shared by the form and the server.                                              |
| Routing        | **React Router v7**   | Lazy routes, layout routes, guard routes.                                                                                                                                                      |
| API            | **Express 5**         | Small enough to read end to end in an afternoon, which is the point.                                                                                                                           |
| Database       | **MySQL 8**           | Real SQL — parameterised queries, transactions, `SELECT … FOR UPDATE`, FULLTEXT search, indexes that match the query patterns.                                                                 |
| Docs           | **Storybook 10**      | Every UI component documented in isolation, with the a11y addon set to fail the build on a violation.                                                                                          |
| Tests          | **Vitest + RTL + Playwright** | Unit/integration in jsdom; stories run as real browser tests.                                                                                                                          |

**Deliberately NOT used**, and you should be able to say why:

- **No Next.js.** This is a CSR SPA so the React concepts stay visible instead of being
  absorbed by a framework. A real storefront *would* want SSR/SSG for SEO and LCP — that
  honest trade-off is discussed in [14-best-practices.md](./14-best-practices.md).
- **No redux-persist.** Persisting one slice is 30 lines
  (`src/store/persistence.ts`). Knowing what a library actually buys you is the senior
  skill; adding one reflexively is not.
- **No component library (MUI/shadcn).** The whole point is to *build* the accessible
  modal, the focus trap and the compound components, since that is what gets asked.

### 🇮🇳 हिंदी

Har dependency ko yahan justify kiya gaya hai — kyunki code review mein aapko yahi
defend karna padta hai.

- **React Query vs Redux** — sabse important distinction. Products, orders, reviews
  *server state* hain: unka asli maalik MySQL hai, ye app sirf ek **cached copy** rakhti
  hai. Isliye unhe caching, deduplication, background refetch aur invalidation chahiye —
  jo React Query free mein deta hai. Agar aap ise Redux mein daaloge to yeh saara logic
  aapko haath se likhna padega (loading flags, error flags, cache invalidation). Yeh
  "Redux ya Context?" wale sawaal ka asli jawab hai: **dono nahi — woh server state hai**.
- **Cart Redux mein kyun?** Cart *client state* hai (browser ka apna data, checkout tak
  server ko pata hi nahi). Use header badge, drawer, cart page — sab padhte hain, aur woh
  frequently update hota hai. Context mein har consumer re-render hota hai kyunki usme
  selector nahi hota. Redux ke `useSelector` + memoized selector se sirf wahi component
  re-render hota hai jiski *derived value* actually badli hai.
- **Auth/theme/toast Context mein kyun?** Ye kam-frequency wale, widely-read values hain
  — bilkul wahi cheez jiske liye Context banaya gaya tha.
- **react-hook-form uncontrolled hai** — isiliye 20-field form har keystroke pe re-render
  nahi hota, sirf submit pe hota hai. "Bade form ko fast kaise karoge?" ka yahi jawab hai.
- **Next.js jaan-boojh kar nahi liya** — taaki React ke concepts framework ke peeche chhup
  na jaayein. Lekin asli production storefront mein SEO aur LCP ke liye SSR chahiye hota,
  aur yeh honest trade-off best-practices doc mein likha hai.

---

## Folder structure

### 🇬🇧 English

The frontend is organised **feature-first**, not type-first.

```
src/
├── app/                      # Composition root — the only place that wires things together
│   ├── AppProviders.tsx      #   provider nesting (order matters — documented in the file)
│   └── router.tsx            #   every route, lazily loaded
│
├── components/
│   ├── ui/                   # The design system. Dumb, reusable, zero business logic.
│   │   ├── Button.tsx        #   Each has a colocated *.stories.tsx
│   │   ├── Modal.tsx         #   portal + focus trap + scroll lock + Escape
│   │   ├── Tabs.tsx          #   compound component + roving tabindex
│   │   └── …
│   ├── common/               # App-aware shared pieces
│   │   ├── ErrorBoundary.tsx #   the one thing that still needs a class component
│   │   ├── ProtectedRoute.tsx
│   │   └── RouteErrorBoundary.tsx
│   └── layout/               # Header, Footer, AppLayout
│
├── features/                 # ⭐ Each feature owns its whole vertical slice
│   ├── products/
│   │   ├── api/              #   HTTP calls
│   │   ├── hooks/            #   useProducts, useProductFilters, useInfiniteProducts
│   │   ├── components/       #   ProductCard, ProductFilters, SearchBar
│   │   └── pages/            #   CatalogPage, ProductDetailPage
│   ├── cart/  checkout/  orders/  auth/  admin/  reviews/
│
├── context/                  # AuthContext, ThemeContext, ToastContext
├── store/                    # Redux Toolkit: cartSlice, uiSlice, persistence middleware
├── hooks/                    # Reusable custom hooks (useDebounce, useLocalStorage, …)
├── lib/                      # apiClient, queryClient, queryKeys, format, cn
├── patterns/                 # 🧪 The Concepts Lab — every pattern, running live
├── pages/                    # Top-level pages (Home, 404, 403, ConceptsPage)
├── types/                    # api.ts — the client/server contract
└── test/                     # Vitest setup, MSW handlers, renderWithProviders

shared/                       # ⚖️ Imported by BOTH the app and the API
└── pricing.ts                #   the money rules — one definition, two consumers

server/
└── src/
    ├── config/               # env validation (fail fast), MySQL pool + withTransaction
    ├── db/                   # schema.sql, migrate.ts, seed.ts
    ├── middleware/           # authenticate, authorize, validate, upload, rateLimit, errors
    ├── utils/                # money.ts re-exports shared/pricing.ts
    └── modules/              # auth/ products/ orders/ reviews/ categories/ uploads/
        └── <domain>/         #   routes → controller → service (SQL lives in the service)
```

### Why `shared/` exists — and why it is exactly one file

A business rule that lives in two places is a bug with a delay fuse. The pricing rules used
to be duplicated: the cart had its own `TAX_RATE` and summed line totals in **floats**,
while the API had its own and summed the identical order in **integer cents**. Two
implementations of one rule, agreeing on every value anyone happened to test — which is the
most dangerous state a duplicated rule can be in. Nothing crashes, CI stays green, and the
first person to change the tax rate in one file and not the other ships a shop that
**displays one total and charges another**, at the payment step, to a real customer.

`shared/pricing.ts` is the single definition both sides import, and
[`shared/pricing.test.ts`](../shared/pricing.test.ts) asserts the cart and the server agree
to the cent on deliberately awkward fixtures (`19.99 × 3`, values that straddle the
free-shipping threshold) — the cases where float and integer-cent arithmetic actually
diverge. A test with prices like `10` and `20` would have passed against the broken code.

**Sharing the code does not share the authority.** The client calls `calculateTotals` to
render an *estimate*; the server calls it with prices re-read from the `products` table
inside the locked checkout transaction, and the server's answer is the only one that can
charge a card. Same function, same arithmetic, still zero trust — those are independent
properties, and "if the client can compute the total, why does the server bother?" is a
question that is really checking whether you know that.

Note what is deliberately **not** in `shared/`: types (they live in `src/types/api.ts`,
which the server mirrors) and validation schemas (parallel zod schemas on each side). A
real production monorepo would share those too. Keeping `shared/` to the one rule where
divergence costs *money* is a conscious line, not an oversight — and
[14-best-practices.md](./14-best-practices.md) is honest about the trade-off.

**Why feature-first?** Because the alternative — `components/`, `hooks/`, `services/`,
`pages/` at the top level — means that adding one feature touches four folders, and
deleting one requires hunting through all four to find its scattered pieces. With a
feature folder you can `rm -rf src/features/reviews` and the feature is genuinely gone.
Colocation is deletability, and deletability is how a codebase stays healthy for five
years.

**The rule that keeps it from rotting:** a feature may import from `components/ui`,
`hooks/`, `lib/`, `context/`, `store/` and `types/` — the shared foundation — but **one
feature must not import from another feature**. The moment `checkout` imports from
`admin`, you no longer have modules, you have a knot. If two features genuinely need the
same thing, it moves down into the shared layer.

### 🇮🇳 हिंदी

Frontend **feature-first** organise kiya gaya hai, type-first nahi.

Type-first structure (`components/`, `hooks/`, `services/` sab top level pe) mein ek naya
feature add karne ke liye **chaar alag folders** chhedne padte hain, aur delete karne ke
liye chaaron mein dhoondhna padta hai. Feature folder mein sab kuch ek jagah hota hai —
`rm -rf src/features/reviews` chalao aur poora feature saaf. **Colocation = deletability**,
aur yahi ek codebase ko 5 saal tak healthy rakhta hai.

**Sabse zaroori rule:** ek feature shared layer (`components/ui`, `hooks`, `lib`,
`context`, `store`, `types`) se import kar sakta hai, **lekin doosre feature se nahi**.
Jis din `checkout` ne `admin` se import kiya, us din modules khatam — ab bas ek uljha hua
gaanth bacha hai. Agar do features ko sach mein same cheez chahiye, to woh cheez neeche
shared layer mein jaani chahiye.

---

## The data flow, end to end

Take "user searches for a product, filters it, and adds it to the cart":

```
  URL  ?q=laptop&category=electronics&sort=price_asc&page=2
   │
   │   useProductFilters()  ← the URL IS the state. Not useState. Shareable,
   │                          back/forward works, survives refresh, single source of truth.
   ▼
  useProducts(filters)
   │   └─ React Query: key = ['products','list',{...filters}]
   │      • cache hit inside staleTime? → zero network requests
   │      • `placeholderData: keepPreviousData` → the old grid stays visible while page 2
   │        loads, instead of flashing a spinner on every keystroke
   ▼
  api.getPage('/products?…')          src/lib/apiClient.ts
   │   └─ axios interceptor attaches the in-memory access token
   │      └─ 401 TOKEN_EXPIRED? → single-flight refresh → retry, transparently
   ▼
  GET /api/products                   server/src/modules/products/
   │   └─ zod-validated + coerced query params
   │      └─ parameterised SQL; ORDER BY through a whitelist (identifiers can't be bound)
   │         └─ MySQL: FULLTEXT search + indexes matching this exact filter shape
   ▼
  { data: Product[], meta: { page, totalPages, hasNextPage, … } }
   │
   ▼
  <ProductGrid>  → <ProductCard>  (React.memo — the parent passes a useCallback-stable
   │                               handler, without which memo would do nothing)
   ▼
  dispatch(addItem({ product }))      src/store/cartSlice.ts
   │   └─ Immer draft → a new immutable state
   │      └─ middleware persists the cart to localStorage (debounced)
   ▼
  <CartBadge> re-renders — and ONLY it, because selectCartCount is a memoized selector
              returning a primitive, so react-redux bails out everywhere else.
```

Then checkout inverts the trust model completely:

```
  POST /orders   body: { items: [{ productId, quantity }], idempotencyKey }
   │                     ↑ NO prices. Ever.   ↑ one UUID per checkout ATTEMPT
   │
   ▼  server/src/modules/orders/
   already seen this key for this user? → return the ORIGINAL order, do nothing else
   │
   BEGIN
     SELECT … FOR UPDATE      ← row locks. Two shoppers, one unit left: the second one
                                blocks until the first commits, then correctly sees 0.
     verify stock
     recompute EVERY price and total from the DB   ← the client is attacker-controlled;
     decrement stock                                 nothing it sends about money is trusted
     INSERT order (UNIQUE user_id+idempotency_key) + order_items
                                ↑ snapshot title/price at purchase time
   COMMIT   — or ROLLBACK everything and return 409 OUT_OF_STOCK
```

Three separate failure modes are being defended against there, and it is worth naming them
individually because interviewers ask about them one at a time:

1. **Overselling** (`SELECT … FOR UPDATE`). Two shoppers, one unit of stock. Without the row
   lock both read `stock = 1`, both decide it is fine, and both commit — you have sold an
   item you do not have. The lock makes the second transaction wait for the first to commit,
   at which point it reads `stock = 0` and correctly fails with a 409.
2. **Price tampering** (server-recomputed totals). Anything the client sends is
   attacker-controlled; `curl` does not care what your React form allows. So the client
   sends *intent* (what it wants) and the server determines *facts* (what that costs).
3. **Double-charging** (the idempotency key). The order commits, the 201 is lost on a flaky
   network, the user taps "Place order" again. The client cannot tell that apart from a
   request that never arrived — so the key, plus a `UNIQUE` constraint, lets the *database*
   arbitrate: the replay's INSERT fails, its transaction rolls back, and it returns the
   original order. A retry becomes indistinguishable from a success.

---

## Where every interview topic lives

| Topic                        | Read this file                                                              |
| ---------------------------- | --------------------------------------------------------------------------- |
| useState / useEffect / all hooks | `src/patterns/hooks-showcase/`, `docs/02-react-hooks.md`                 |
| Custom hooks                 | `src/hooks/`, `docs/03-custom-hooks.md`                                      |
| useReducer                   | `src/context/AuthContext.tsx` (a real state machine)                        |
| useLayoutEffect              | `src/context/ThemeContext.tsx` (the no-flash dark mode)                      |
| useTransition                | `src/features/products/pages/CatalogPage.tsx`                               |
| useDeferredValue             | `src/pages/ConceptsPage.tsx`                                                |
| useId                        | `src/components/ui/Input.tsx`, `src/context/ToastContext.tsx`                |
| useImperativeHandle          | `src/patterns/hooks-showcase/`                                               |
| useSyncExternalStore         | `src/patterns/hooks-showcase/`                                               |
| Context API                  | `src/context/` — and `ToastContext` for the split-context optimisation        |
| Redux Toolkit                | `src/store/`                                                                |
| React Query                  | `src/lib/queryClient.ts`, `src/features/*/hooks/`                            |
| Optimistic updates           | `src/features/reviews/hooks/useCreateReview.ts`                             |
| Error boundaries             | `src/components/common/ErrorBoundary.tsx`                                   |
| HOC                          | `src/patterns/hoc/`                                                          |
| Render props                 | `src/patterns/render-props/`                                                 |
| Compound components          | `src/components/ui/Tabs.tsx`, `src/patterns/compound/`                       |
| Controlled vs uncontrolled   | `src/patterns/controlled-uncontrolled/`                                     |
| Memoization (proven)         | `src/patterns/performance/MemoDemo.tsx`                                     |
| Virtualization               | `src/patterns/performance/VirtualizedList.tsx`                              |
| Keys / reconciliation        | `src/patterns/performance/KeyDemo.tsx`                                      |
| Code splitting               | `src/app/router.tsx`                                                        |
| Protected routes             | `src/components/common/ProtectedRoute.tsx`                                  |
| Auth (tokens, refresh, rotation) | `src/lib/apiClient.ts`, `server/src/modules/auth/`                       |
| Forms + validation           | `src/features/checkout/`, `src/features/auth/`                              |
| File upload                  | `src/features/admin/components/ImageUpload.tsx`                             |
| Search / filter / sort / pagination | `src/features/products/hooks/useProductFilters.ts`                   |
| Infinite scroll              | `src/features/products/pages/InfiniteCatalogPage.tsx`                       |
| Debounce / throttle          | `src/hooks/useDebounce.ts`, `src/hooks/useThrottle.ts`                       |
| Accessibility                | `src/components/ui/Modal.tsx` (focus trap), every `ui/` component            |
| Testing                      | `src/**/*.test.tsx`, `src/hooks/__tests__/`                                 |
| Storybook                    | `src/components/ui/*.stories.tsx`                                           |
| SQL injection / transactions | `server/src/modules/products/product.service.ts`, `orders/`                 |
