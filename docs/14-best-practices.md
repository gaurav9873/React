# 14 — Best Practices & Architecture

> **Why this file exists.** Every rule below is a rule *this repository actually follows*, and every
> one of them is here because breaking it costs you something specific. Where a rule has a cost, the
> cost is named. Where this project makes a compromise, the compromise is named too — §12 is an honest
> list of everything a real production storefront would do differently.
>
> **यह फ़ाइल क्यों है।** नीचे लिखा हर नियम वो है जिसे यह repository सच में मानती है, और हर नियम इसलिए है
> क्योंकि उसे तोड़ने की एक ठोस क़ीमत चुकानी पड़ती है। जहाँ नियम की अपनी क़ीमत है, वो भी लिखी है। और जहाँ
> यह project समझौता करती है, वो भी साफ़ लिखा है — §12 पूरी ईमानदारी से बताता है कि एक असली production
> storefront क्या-क्या अलग करता।

---

## Table of Contents

1. [Folder structure: feature-first, and why](#1-folder-structure-feature-first-and-why)
2. [The actual tree](#2-the-actual-tree)
3. [Component design](#3-component-design)
4. [Naming conventions](#4-naming-conventions)
5. [Barrel files — and their real cost](#5-barrel-files--and-their-real-cost)
6. [Error handling strategy](#6-error-handling-strategy)
7. [The four states every async surface must handle](#7-the-four-states-every-async-surface-must-handle)
8. [TypeScript discipline](#8-typescript-discipline)
9. [Code review checklist](#9-code-review-checklist)
10. [Git & commit hygiene, CI](#10-git--commit-hygiene-ci)
11. [Performance & accessibility budgets](#11-performance--accessibility-budgets)
12. [🔴 What I would do differently in a real production app](#12--what-i-would-do-differently-in-a-real-production-app)

---

## 1. Folder structure: feature-first, and why

### 🇬🇧 English

There are two ways to organise a React app, and the choice compounds.

**Type-based (a.k.a. "by kind")** groups files by *what they are*:

```
src/
  components/     ← every component in the app, flat
  hooks/          ← every hook in the app
  api/            ← every API call in the app
  utils/
  types/
```

It is what every tutorial shows, it feels tidy on day one, and it **falls apart at about thirty
files**. Here is exactly why:

1. **Adding one feature is a shotgun edit across six folders.** To add "order cancellation" you touch
   `components/CancelOrderModal.tsx`, `hooks/useCancelOrder.ts`, `api/orders.ts`, `types/order.ts`,
   `utils/orderStatus.ts`, and `pages/OrderDetail.tsx`. Six folders. Your PR diff is unreadable, and
   nobody reviewing it can see the feature — only the fragments.
2. **Deleting a feature is an archaeology project.** Marketing kills the wishlist. Now go and find
   every wishlist file scattered across those six folders, and — worse — work out whether
   `formatWishlistDate` in `utils/` is used by anything else. You cannot be sure. So you leave it. Do
   that ten times and you have a dead-code graveyard nobody dares touch.
3. **`components/` becomes a 200-file flat list** where `Button.tsx` sits next to
   `CheckoutAddressStepForm.tsx` and there is no signal at all about which is a reusable primitive and
   which is one feature's private detail.
4. **`utils/` becomes a junk drawer.** It always does. It is the folder with no thesis.
5. **Boundaries are invisible.** Nothing tells you that `hooks/useCart.ts` is cart-private and
   `hooks/useDebounce.ts` is universal. So people import across features freely, and eventually
   everything depends on everything.

**Feature-first** groups files by *what they are about*:

```
src/features/orders/
  api/
  hooks/
  components/
  pages/
```

And it fixes all five:

1. **Colocation.** Everything for a feature is in one directory. The PR diff *is* the feature. A new
   engineer opens `features/checkout/` and sees the whole thing.
2. **Deletability.** `rm -rf src/features/wishlist/` and it is gone. That is the test. If deleting a
   feature is one command, your boundaries are real. If it is a week of grepping, they never were.
3. **Boundaries become visible and enforceable.** `features/cart` importing from
   `features/orders/hooks/` is a code smell you can *see* in the import path — and you can lint it.
4. **The shared layer earns its place.** Something only moves into `components/ui/` or `lib/` when a
   *second* feature needs it. That is a fact, not a guess. Type-based structure forces you to guess on
   day one, and you always guess wrong.
5. **It scales with the team.** Teams own features, not folders-full-of-fragments.

### 🇮🇳 हिंदी

React app को organise करने के दो तरीक़े हैं, और यह चुनाव समय के साथ ब्याज समेत वापस आता है।

**Type-based** (यानी "किस्म के हिसाब से") files को इस आधार पर बाँटता है कि *वो क्या हैं*: सारे components
एक folder में, सारे hooks एक में, सारे API calls एक में। हर tutorial यही दिखाता है, पहले दिन बहुत साफ़-सुथरा
लगता है, और **तीस files के आसपास बिखर जाता है।** ठीक-ठीक क्यों:

1. **एक feature जोड़ने का मतलब है छह folders में एक साथ छेड़छाड़।** "Order cancellation" जोड़ने के लिए आपको
   `components/`, `hooks/`, `api/`, `types/`, `utils/`, `pages/` — छह जगह हाथ लगाना पड़ेगा। PR का diff
   पढ़ने लायक़ नहीं बचता; review करने वाले को feature दिखता ही नहीं, सिर्फ़ टुकड़े दिखते हैं।
2. **Feature हटाना पुरातत्व-खुदाई बन जाता है।** Wishlist बंद करनी है? अब उन छह folders में बिखरी हर
   wishlist file ढूँढ़ो — और उससे भी बुरा, यह पता करो कि `utils/` में पड़ा `formatWishlistDate` कहीं और तो
   इस्तेमाल नहीं हो रहा। पक्का पता नहीं चलेगा। तो आप उसे छोड़ देंगे। दस बार ऐसा करो और एक मुर्दा-code का
   क़ब्रिस्तान तैयार है जिसे कोई छूने की हिम्मत नहीं करता।
3. **`components/` 200 files की एक चपटी list बन जाता है** जहाँ `Button.tsx` और
   `CheckoutAddressStepForm.tsx` बगल-बगल पड़े हैं और कोई संकेत नहीं कि कौन reusable primitive है और कौन
   किसी एक feature का निजी हिस्सा।
4. **`utils/` कबाड़खाना बन जाता है।** हमेशा बनता है। वो इकलौता folder है जिसका कोई thesis नहीं।
5. **सीमाएँ (boundaries) अदृश्य हैं।** कुछ नहीं बताता कि `hooks/useCart.ts` सिर्फ़ cart का है और
   `hooks/useDebounce.ts` सबका है। तो लोग बेधड़क एक-दूसरे से import करते हैं, और आख़िर में सब कुछ सब पर
   निर्भर हो जाता है।

**Feature-first** files को इस आधार पर बाँटता है कि *वो किस बारे में हैं*
(`src/features/orders/{api,hooks,components,pages}`) — और यह पाँचों समस्याएँ हल कर देता है:

1. **Colocation** — feature की हर चीज़ एक ही जगह। PR का diff *ही* feature है।
2. **Deletability** — `rm -rf src/features/wishlist/` और काम ख़त्म। **यही असली test है:** अगर feature
   हटाना एक command है, तो आपकी boundaries सच में हैं। अगर वो हफ़्ते भर की grep-खुदाई है, तो वो कभी थीं
   ही नहीं।
3. **Boundaries दिखने लगती हैं** — `features/cart` का `features/orders/hooks/` से import करना अब import
   path में *दिखता* है, और आप उस पर lint rule भी लगा सकते हैं।
4. **Shared layer अपनी जगह कमाकर लेता है** — कोई चीज़ `components/ui/` या `lib/` में तभी जाती है जब
   *दूसरा* feature उसे माँगे। यह तथ्य है, अनुमान नहीं। Type-based structure पहले दिन अनुमान लगाने पर
   मजबूर करता है, और अनुमान हमेशा ग़लत निकलता है।
5. **Team के साथ scale करता है** — teams features की मालिक होती हैं, बिखरे हुए टुकड़ों की नहीं।

### The rule that makes it work

> **A feature may not import from another feature's internals.**
>
> If two features need the same thing, it **moves up** — into `components/ui/` (if it is a
> domain-free UI primitive) or `lib/` (if it is infrastructure). It does **not** get imported
> sideways.

Enforce it with a lint rule (`import/no-restricted-paths`, or oxlint's equivalent) as soon as the app
is big enough to have two teams. Until then, enforce it in review.

**The one legitimate exception:** a feature may import another feature's **public page component** for
routing (`src/app/router.tsx` imports from every feature's `pages/`), because the router is the
composition root — that is its whole job.

---

## 2. The actual tree

This is the real repository, not an idealised diagram.

```
react-hooks-interview-prep/
├── index.html                  Vite's entry. One <div id="root">. That is the "CSR" in CSR SPA.
├── vite.config.ts              Plugins, the @/ alias, the /api dev proxy, manualChunks, and the
│                                 TWO Vitest projects (unit + storybook).
├── tsconfig.json               Project references → app + node.
├── tsconfig.app.json           strict, noUnusedLocals, verbatimModuleSyntax, erasableSyntaxOnly.
├── tsconfig.node.json          For vite.config.ts itself.
├── .oxlintrc.json              The linter. Fast enough to run on every save.
├── .storybook/                 main.ts + preview.tsx — the a11y addon and the Vitest addon.
│
├── docs/                       ← you are here
│
├── public/                     favicon.svg, icons.svg — served as-is, never processed by Vite.
│
├── server/                     A plain Express + MySQL API. Deliberately boring, so the FRONTEND
│   └── src/                      stays the subject of this repo.
│       ├── app.ts, index.ts
│       ├── config/             db.ts, env.ts
│       ├── db/                 schema.sql, migrate.ts
│       ├── middleware/         authenticate, authorize, validate, rateLimit, upload,
│       │                         errorHandler, asyncHandler
│       ├── modules/            auth/ categories/ orders/ products/ reviews/ uploads/
│       │                         — each with .controller / .routes / .service / .schema
│       ├── types/              api.ts (mirrors src/types/api.ts — ONE contract, two ends)
│       └── utils/              money.ts, pagination.ts, slug.ts, duration.ts
│
└── src/
    ├── main.tsx                createRoot + <StrictMode> + <AppProviders> + <RouterProvider>.
    ├── index.css               Tailwind v4 entry + the design tokens.
    │
    ├── app/                    ── THE COMPOSITION ROOT ──
    │   ├── AppProviders.tsx      Every app-wide provider, in ONE place, with the nesting ORDER
    │   │                           documented — each provider can only use what is above it.
    │   │                           (AuthProvider under QueryClientProvider, or its useQuery throws.)
    │   └── router.tsx            The route tree. EVERY route is React.lazy'd (one chunk each; the
    │                               entire admin area is a chunk a customer never downloads).
    │                               One <Suspense> around the OUTLET — not around the app — so the
    │                               header and cart badge never blank during a navigation.
    │
    ├── features/               ── ONE DIRECTORY PER DOMAIN. THIS IS THE ARCHITECTURE. ──
    │   ├── products/
    │   │   ├── api/            productApi.ts — the fetch functions + canonicalizeQuery.
    │   │   ├── hooks/          useProducts, useInfiniteProducts, useProduct, useCategories,
    │   │   │                     useRelatedProducts, useAddToCart, useProductFilters
    │   │   ├── components/     ProductCard, ProductGrid, ProductGallery, ProductFilters,
    │   │   │                     SearchBar, SortSelect, ActiveFilterChips
    │   │   └── pages/          CatalogPage, InfiniteCatalogPage
    │   ├── cart/
    │   │   ├── components/     CartBadge, CartDrawer, CartLineItem, CartTotals
    │   │   └── pages/          CartPage
    │   ├── checkout/
    │   │   ├── components/     CheckoutSteps, OrderSummary
    │   │   ├── hooks/          useCheckout
    │   │   ├── schema/         checkoutSchema.ts  (Zod → z.infer gives the TS type. One source.)
    │   │   └── pages/          CheckoutPage
    │   ├── orders/
    │   │   ├── components/     OrderStatusBadge
    │   │   ├── hooks/          useOrders, useOrder, useUpdateOrderStatus
    │   │   └── pages/          OrdersPage, OrderDetailPage
    │   ├── auth/
    │   │   ├── components/     PasswordStrengthMeter
    │   │   ├── schema/         authSchema.ts
    │   │   └── pages/          LoginPage, RegisterPage
    │   ├── reviews/
    │   │   ├── api/            reviewApi.ts
    │   │   └── hooks/          useReviews, useCreateReview
    │   └── admin/
    │       └── components/     ImageUpload
    │
    ├── components/             ── SHARED, DOMAIN-FREE ──
    │   ├── ui/                   The primitives. They know NOTHING about products or carts.
    │   │                           Button, Input, Select, Checkbox, Textarea, Card, Badge, Avatar,
    │   │                           Alert, Modal, Drawer, Tabs, Accordion, Tooltip, Breadcrumbs,
    │   │                           Pagination, Rating, Price, QuantityStepper, Spinner, Skeleton,
    │   │                           EmptyState
    │   │                         + useDialogA11y.ts — the shared focus-trap/Escape/scroll-lock
    │   │                           machinery behind BOTH Modal and Drawer, because identical code
    │   │                           that gets copy-pasted is code where one copy quietly rots.
    │   │                         + Button/Input/Select/Checkbox/Textarea/Spinner .stories.tsx
    │   │                         + index.ts — the barrel. See §5 for its real cost.
    │   ├── layout/               AppLayout, Header, Footer — the shell.
    │   └── common/              ErrorBoundary (the ONLY class component in the app),
    │                              RouteErrorBoundary, ProtectedRoute (+ GuestOnlyRoute), PageSkeleton
    │
    ├── patterns/               ── THE TEACHING LAB. Not shipped to customers; lazy-loaded behind
    │   │                          /concepts. Every pattern is a RUNNING demo with numbers on screen,
    │   │                          because "I can show you" beats "I can explain".
    │   ├── registry.ts           The pattern catalogue the ConceptsPage renders from.
    │   ├── _shared/              DemoShell.tsx (SplitView, Metric, Takeaway…), demoData.ts
    │   ├── performance/          MemoDemo (inline arrow vs useCallback — watch memo do nothing,
    │   │                           then everything), UseMemoDemo (10k filter+sort with a ms
    │   │                           readout), TransitionDemo (useTransition vs useDeferredValue),
    │   │                           ContextSplitDemo, KeyDemo (key={index} vs key={id} with
    │   │                           STATEFUL rows), VirtualizedList (10,000 rows, ~15 DOM nodes,
    │   │                           live node counter on screen)
    │   ├── compound/             Compound components (ProductFilterPanel)
    │   ├── render-props/         Toggle, MouseTracker, DataFetcher
    │   ├── hoc/                  withAuth, withLogger, withErrorBoundary, hoistNonReactStatics
    │   ├── provider/             composeProviders
    │   ├── state-reducer/        The state-reducer pattern (QuantityStepper)
    │   ├── controlled-uncontrolled/  HybridInput — supports BOTH, like Radix/MUI do
    │   ├── error-handling/
    │   ├── hooks-showcase/       StateAndEffect, MemoCallbackLayout, ContextReducerRef,
    │   │                           ConcurrentHooks, React19Hooks, ImperativeIdDebug
    │   └── __tests__/            registry.smoke.test.tsx — every pattern must at least mount
    │
    ├── hooks/                  ── SHARED HOOKS (28 of them; the teaching surface of this repo) ──
    │   │                         useDebounce (+useDebouncedCallback), useThrottle
    │   │                         (+useThrottledCallback), useFetch, useAsync, useLocalStorage,
    │   │                         useEventListener, useOnClickOutside, useIntersectionObserver,
    │   │                         useOnScreen, useInfiniteScroll, useInterval, useTimeout,
    │   │                         useMediaQuery, useWindowSize, useKeyPress, useHover, useToggle,
    │   │                         usePrevious, useIsMounted, useCopyToClipboard, useForm,
    │   │                         useControllableState, useDeepCompareEffect, useUpdateEffect,
    │   │                         useIsomorphicLayoutEffect, useRenderCount, useWhyDidYouUpdate
    │   ├── index.ts             The barrel + useToggleWithDebug.
    │   └── __tests__/          useDebounce, useLocalStorage, useControllableState
    │
    ├── context/                ── CLIENT STATE THAT IS NOT WORTH A STORE ──
    │                             AuthContext (the token bootstrap + login/logout)
    │                             ThemeContext (dark mode, `class` strategy)
    │                             ToastContext (SPLIT contexts: state and dispatch — see §3)
    │
    ├── store/                  ── GLOBAL CLIENT STATE (Redux Toolkit) ──
    │   ├── index.ts            makeStore + the PRE-TYPED hooks (useAppSelector/useAppDispatch).
    │   ├── cartSlice.ts        Immer reducers + createSelector-memoized totals.
    │   ├── uiSlice.ts
    │   └── persistence.ts      A MIDDLEWARE, not a useEffect. Persistence is a property of the
    │                             STORE, not of any component's lifecycle.
    │
    ├── lib/                    ── CROSS-CUTTING INFRASTRUCTURE ──
    │   ├── apiClient.ts        The axios instance. In-memory access token + httpOnly refresh
    │   │                         cookie + a SINGLE-FLIGHT refresh queue. One typed ApiError.
    │   ├── queryClient.ts      staleTime/gcTime/retry policy — and the server-vs-client-state
    │   │                         doctrine, written down.
    │   ├── queryKeys.ts        The hierarchical key factory. Prefix invalidation only works if
    │   │                         the keys are built consistently.
    │   ├── cn.ts               clsx + tailwind-merge. See §3.
    │   └── format.ts           Currency/date formatting. Intl, not a library.
    │
    ├── pages/                  App-level, feature-less pages: HomePage, ConceptsPage,
    │                             NotFoundPage, ForbiddenPage.
    │
    ├── types/
    │   └── api.ts              THE HTTP CONTRACT. Mirrored by server/src/types/api.ts.
    │                             One envelope: { data, meta? } | { error: { code, message,
    │                             details? } } — so the frontend has exactly ONE place that unwraps
    │                             a response instead of a bespoke shape per endpoint.
    │
    ├── stories/                Storybook's scaffold (Configure.mdx + the sample components).
    └── test/
        └── setup.ts            jest-dom matchers, cleanup.
```

### Why each shared directory exists (and what would go wrong without it)

| Directory | Its one job | Without it |
|---|---|---|
| `app/` | The **composition root**. The only place that knows about *everything*. | Provider nesting is spread across `main.tsx` and three components, and nobody knows why `AuthProvider` has to be inside `QueryClientProvider` until it throws in production. |
| `features/` | One directory per business domain. **The architecture.** | See §1. |
| `components/ui/` | **Domain-free** primitives. A `Button` that does not know products exist. | Your Button imports `Product`, and now it cannot be used on the login page. |
| `components/layout/` | The app shell. Header, Footer, AppLayout. | It ends up in `ui/`, where it does not belong (it is not reusable, it is *the* header). |
| `components/common/` | Shared components that are **not** primitives and **not** layout — the boundaries and guards. | They end up in `ui/` and pollute the primitive layer with routing knowledge. |
| `hooks/` | **Domain-free** hooks. `useDebounce` knows nothing about products. | Feature-specific hooks (`useProductFilters`) leak into the global namespace and everyone imports everything. |
| `context/` | Client state that is genuinely app-wide but not worth a store. | It goes in `store/` (over-engineered) or in a component (prop-drilled). |
| `store/` | Global **client** state with **many independent readers**. | The cart lives in Context, and adding an item re-renders every product card (Context has no slice subscription). |
| `lib/` | Cross-cutting **infrastructure**. Not utils. Not a junk drawer. | It becomes `utils/`, and then it becomes a junk drawer. |
| `types/` | The HTTP **contract**. | Every hook redeclares `Product` slightly differently and they drift. |

**The distinction between `lib/` and `utils/` is deliberate.** `lib/` has a thesis: *this is
infrastructure that everything sits on top of* — the API client, the query client, the class-name
merger. There are five files and there will always be about five files. A folder called `utils/` has
no thesis, which is precisely why everything ends up in it.

---

## 3. Component design

### 🇬🇧 English — the four rules

**1. Single responsibility, measured by "how many reasons does this have to change?"**

If a component fetches data *and* renders a table *and* owns the sort state *and* handles the export
button, it has four reasons to change and every change risks the other three. Split it.

**2. Composition over configuration.**

Configuration: `<Modal title showFooter hasCloseButton icon size />`. Every new requirement is a new
boolean. Six booleans is 64 states, most of which are nonsense, and the component's body becomes a
thicket of `{showFooter && …}`.

Composition: pass **JSX**. `src/components/ui/Modal.tsx` takes `children` and a `footer?: ReactNode`.
The Modal provides the **mechanism** (the portal, the focus trap, Escape, focus restoration, the
scroll lock) and you provide the **content**. It never needs to know about your footer.

**And composition is also a performance pattern.** An element passed as `children` is created in the
**parent's** render, so when the wrapper re-renders, `props.children` is the *same element object* and
React bails out of re-rendering it — with no `React.memo` at all.

**3. Props API design.**

- **Extend the underlying element.** `interface ButtonProps extends ComponentPropsWithoutRef<'button'>`
  and spread `...rest`. You inherit `disabled`, `type`, `form`, `onFocus` and every `aria-*` — correctly
  typed, forever. `src/components/ui/Button.tsx` does this.
- **Accept a `className`, and merge it with `cn`.** `src/lib/cn.ts` is `clsx` + `tailwind-merge`. The
  merge is not cosmetic: `cn('px-4', props.className)` where the caller passes `px-8` leaves *both*
  classes on the element, and which one wins is decided by **their order in the generated stylesheet**,
  not by the order in your string. So your default sometimes beats the caller's override, unpredictably.
  `twMerge` understands Tailwind's class groups and removes the loser. **Every Tailwind component
  library needs this, and forgetting it is why "my override doesn't work" is such a common complaint.**
- **Booleans are for binary things.** `variant="danger"`, not `isDanger` + `isPrimary` + `isGhost`
  (which permits `isDanger && isPrimary`, a state you now have to define). A **union type makes the
  impossible state unrepresentable.**
- **Support controlled *and* uncontrolled.** `value` or `defaultValue`, `onChange` in both cases. See
  `src/hooks/useControllableState.ts` — this is what Radix, MUI and Headless UI all do.
- **No more than ~7 props.** Past that, you are configuring, not composing. Split the component or
  take `children`.

**4. Know when to split.**

Split when: it has more than one reason to change; a piece of it is reused elsewhere; a piece of it
needs its own state (**moving state down** is a free performance win — see §11); or the file is past
~200 lines and you have to scroll to hold it in your head.

**Do not split** just because a file is "long". A 250-line component that does one thing coherently is
better than five 50-line components you have to hold in your head simultaneously to understand any one
of them. **Premature abstraction is more expensive than duplication.** Wait for the third use.

### 🇮🇳 हिंदी — चार नियम

**1. Single responsibility — इसे "इस component के बदलने की कितनी वजहें हैं?" से नापिए।**
अगर एक component data fetch करता है, *और* table render करता है, *और* sort state रखता है, *और* export
button सँभालता है — तो उसके बदलने की चार वजहें हैं, और हर बदलाव बाक़ी तीन को तोड़ने का ख़तरा है। बाँटिए।

**2. Configuration नहीं, composition।**
`<Modal title showFooter hasCloseButton icon size />` — हर नई माँग पर एक नया boolean। छह booleans यानी 64
states, जिनमें से ज़्यादातर बेमतलब हैं, और component के अंदर `{showFooter && …}` की झाड़ी उग आती है।

इसके बजाय **JSX pass कीजिए**। `src/components/ui/Modal.tsx` `children` और `footer?: ReactNode` लेता है।
Modal **mechanism** देता है (portal, focus trap, Escape, focus restoration, scroll lock) और आप **content**
देते हैं। उसे आपके footer के बारे में जानने की ज़रूरत ही नहीं।

**और composition एक performance pattern भी है।** `children` के रूप में भेजा गया element **parent के**
render में बनता है — तो जब wrapper दोबारा render होता है, `props.children` *वही element object* होता है
और React उसे re-render करने से बच जाता है, बिना किसी `React.memo` के।

**3. Props API का design।**
- **नीचे वाले element को extend कीजिए** (`ComponentPropsWithoutRef<'button'>`) और `...rest` spread कर
  दीजिए — हर असली button attribute मुफ़्त में, सही type के साथ, हमेशा के लिए।
- **`className` लीजिए और `cn` से merge कीजिए** (`clsx` + `tailwind-merge`)। यह merge सजावट नहीं है:
  `cn('px-4', props.className)` में caller ने `px-8` भेजा तो **दोनों** classes element पर लग जाएँगी, और
  कौन जीतेगी यह **stylesheet में उनके क्रम** से तय होगा, आपकी string के क्रम से नहीं। यानी कभी आपका
  default caller के override को हरा देगा — बेतरतीब ढंग से। `twMerge` हारने वाली class हटा देता है।
- **Boolean सिर्फ़ दो-हाल वाली चीज़ों के लिए।** `variant="danger"` लिखिए, `isDanger` + `isPrimary` नहीं
  (जो `isDanger && isPrimary` जैसी बेमतलब state की इजाज़त दे देता है)। **Union type असंभव state को
  लिखा-ही-न-जा-सकने वाला बना देता है।**
- **Controlled और uncontrolled — दोनों support कीजिए** (`src/hooks/useControllableState.ts`)।
- **~7 से ज़्यादा props मत रखिए।** उसके बाद आप compose नहीं, configure कर रहे हैं।

**4. कब बाँटें।**
तब बाँटिए जब: बदलने की एक से ज़्यादा वजह हो; कोई हिस्सा कहीं और भी काम आ रहा हो; किसी हिस्से को अपनी state
चाहिए (**state को नीचे खिसकाना मुफ़्त performance है**); या file ~200 lines पार कर जाए।

**सिर्फ़ "file लंबी है" इसलिए मत बाँटिए।** एक 250-line का component जो एक ही काम ठीक से करता है, उन पाँच
50-line components से बेहतर है जिनमें से किसी एक को समझने के लिए आपको पाँचों दिमाग़ में रखने पड़ें।
**समय से पहले की गई abstraction, duplication से ज़्यादा महँगी पड़ती है।** तीसरे इस्तेमाल का इंतज़ार कीजिए।

### The context rule (worth its own paragraph)

**Split state from dispatch.** `src/context/ToastContext.tsx` exports **two** contexts:
`ToastStateContext` (the list) and `ToastDispatchContext` (`{ toast, dismiss }`).

If they shared one context, every component that only wants to **fire** a toast — 60 product cards,
the checkout button — would be subscribed to the toast **list**, and would re-render every time any
toast appeared or disappeared **anywhere in the app**. Splitting them means the dispatch context's
value is **referentially stable forever** (dispatch identity never changes), so firing a toast
re-renders only the `<ToastViewport>` that actually renders the list.

The same pattern applies to **any** "state + updaters" context.

---

## 4. Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Component file | `PascalCase.tsx` | `ProductCard.tsx` |
| Hook file | `camelCase.ts`, starting with `use` | `useProductFilters.ts` |
| Everything else | `camelCase.ts` | `queryKeys.ts`, `apiClient.ts` |
| Directory | `kebab-case` or lowercase | `features/products/` |
| Component | `PascalCase`, a **noun** | `CartDrawer`, not `RenderCart` |
| Hook | `useThing` / `useDoThing` | `useProducts`, `useAddToCart` |
| Event handler prop | `onEvent` | `onAddToCart`, `onClose` |
| Event handler impl | `handleEvent` | `handleAddToCart` |
| Boolean | `is` / `has` / `should` / `can` | `isLoading`, `hasNextPage`, `canCheckout` |
| Constant | `SCREAMING_SNAKE`, module-scope | `SEARCH_DEBOUNCE_MS`, `STORAGE_KEY` |
| Type/Interface | `PascalCase`, **no `I` prefix** | `Product`, not `IProduct` |
| Zod schema | `camelCaseSchema` | `checkoutSchema` |
| Test file | `Thing.test.ts` in a `__tests__/` sibling | `hooks/__tests__/useDebounce.test.ts` |

**Two rules that matter more than the table:**

1. **The name should say what it *is*, not what it *does internally*.** `useProductFilters` — not
   `useUrlSearchParamsSyncedFilterStateWithDebounce`. The implementation is free to change; the name
   is a contract.
2. **Ban abbreviations you cannot say out loud.** `prod` is `product` or `production` and you will not
   know which at 2am. `e` is fine for an event in a two-line handler; `p` is not fine for a product in
   a fifty-line function.

---

## 5. Barrel files — and their real cost

A **barrel** is an `index.ts` that re-exports a directory:

```ts
// src/components/ui/index.ts
export * from './Button';
export * from './Input';
export * from './Modal';
// … 24 more
```

**The benefit is real:** `import { Button, Input, Spinner } from '@/components/ui'` instead of three
separate import lines. Cleaner imports, and you can move a file without touching every consumer.

**The costs are also real, and you must be able to name them:**

### 1. It can defeat tree shaking

Importing **one** component from a barrel makes the bundler pull in and analyse **every module in the
barrel**. Tree shaking then has to prove that the other 26 are side-effect-free before it can drop
them. If **any** module in the barrel has a side effect at import time — registers a polyfill, injects
CSS, writes to `window` — the bundler cannot prove it, and **none of it can be dropped.**

Modern bundlers (Rollup, which Vite uses, and esbuild) are good at this, and `"sideEffects": false` in
`package.json` helps a lot. But "good at this" is not "guaranteed", and the failure is silent — you
find it in a bundle analysis six months later.

### 2. It slows down dev-server cold start and HMR

Every barrel import is a module the dev server must resolve and transform, even if you use one export
from it. On a large app this is measurable.

### 3. It creates circular imports, and they are horrible to debug

`features/cart/CartBadge` imports from `components/ui` (the barrel) → the barrel imports every UI
component → one of them imports something from `lib` → which imports something that (transitively)
imports back. You get `undefined is not a function` on a module-level constant, at import time, with a
stack trace that points nowhere useful.

### The rules this project follows

- ✅ **A barrel for a genuinely shared, flat primitive layer** — `src/components/ui/index.ts` and
  `src/hooks/index.ts`. These are leaf modules with no side effects and no imports back into features,
  so the tree-shaking risk is small and the DX win is large.
- ❌ **No barrels inside features.** `src/features/products/` has **no** `index.ts`. Import the exact
  file: `import { useProducts } from '@/features/products/hooks/useProducts'`. It is one extra path
  segment and it buys you an honest dependency graph.
- ❌ **Never `export *` from a barrel that itself imports from a barrel.** That is how the cycles start.
- ✅ **Prefer named exports everywhere.** They are statically analysable, they rename safely, and
  `export default` in a barrel is a footgun (`export { default as Button } from './Button'` — now the
  name is decided by the barrel, not the file).

**The honest summary:** *"I use barrels for the shared primitive layer, where the DX win is large and
the modules are leaves. I do not use them inside features, because the deletability argument (§1) is
worth more to me than a shorter import line, and barrels are a real tree-shaking and
circular-import hazard."*

---

## 6. Error handling strategy

### The layers, and what each one owns

**1. The network layer — `src/lib/apiClient.ts`.**
It **normalises every failure mode into one type.** An HTTP error envelope, a network drop, a timeout,
an aborted request — all of them become a single `ApiError` carrying `code`, `status` and optional
field-level `details`. Without this, **every consumer downstream** (React Query, forms, the toast
layer) has to sniff at `error.response?.data?.error?.message ?? error.message ?? 'Something went
wrong'`, and they will all do it slightly differently.

`ApiError` also exposes `isRetryable` (`status >= 500 || status === 0`), so the retry policy is a
property of the error, not a guess at the call site.

**2. The query layer — `src/lib/queryClient.ts`.**
It owns the **retry policy**, and it is opinionated:
- **Never retry a 4xx.** A 404 will still be a 404, and retrying a 401 three times just delays the
  redirect to login.
- **Exponential backoff, capped** (`Math.min(1000 * 2 ** attempt, 8000)`). Hammering a struggling
  server at a fixed interval is how a partial outage becomes a full one.
- **Mutations: `retry: false`, always.** A mutation is a side effect. Retrying it automatically risks
  doing it **twice**. Retries on a write must be an explicit, idempotency-key-backed decision, never a
  default. (`src/features/checkout/hooks/useCheckout.ts` sets it explicitly too, and says why.)

**3. The component layer — the four states.** See §7.

**4. The boundary layer — `src/components/common/ErrorBoundary.tsx`.**
The last line of defence. Since React 16, **an uncaught render error unmounts the entire tree** — the
default is a **blank white page**, not a broken widget. A boundary is what turns "a crash in one
product card" into "a crash in one product card".

**Know what it does NOT catch, because that is the follow-up question:** event handlers (an `onClick`
throw runs in a browser event callback, long after React's stack has unwound — there is nothing to
unwind *to*), async code, SSR, and errors thrown in the boundary itself. The reason is mechanical:
React can only intercept what happens **inside its own call stack during a render pass**.

**5. The route layer — `src/components/common/RouteErrorBoundary.tsx`,** wired into
`src/app/router.tsx` as `errorElement`. It catches render errors in the route subtree **and a failed
lazy chunk import** — which is a real production failure: a user's tab has been open across a deploy
and the hashed filename no longer exists. That is a render-time throw. Without a boundary offering a
reload, they get a white screen.

**6. The user layer — `src/context/ToastContext.tsx`.**
Field-level errors go **to the field** (via `setError`, using the `details` map from the API
envelope). Non-field errors go to a **toast** or an **inline `<Alert>`**. Mixing them up — showing
"Email already taken" in a corner toast that vanishes in 4 seconds while the email field sits there
looking fine — is a UX bug that ships constantly.

### The rules

- **Never swallow an error silently.** `catch {}` with an empty body is a code-review block, every
  time. If it is genuinely safe to ignore (a `localStorage` quota failure — a cart that fails to
  persist is a degraded experience, not a broken app), **write the comment saying so.**
  `src/store/persistence.ts` and `src/hooks/useLocalStorage.ts` both do exactly this.
- **An abort is not an error.** Surfacing an `AbortError` would flash "Something went wrong" every time
  the user types another character. `src/hooks/useFetch.ts` explicitly filters it.
- **Never show a raw error message to a user.** `ApiError.message` is server-authored and
  safe-by-contract (`src/types/api.ts`); a JavaScript `Error.message` is not — it can leak a stack
  trace, a file path, or an internal identifier.
- **Every error is an opportunity to recover.** An error state with no "Try again" button is a dead
  end. `ErrorBoundary` takes a `reset` function and a `resetKeys` array — without the latter, a
  boundary that has caught an error **stays broken forever**: the user navigates to a working page and
  still sees the error screen, because the boundary's `error` state never cleared. Keying it on the
  route pathname fixes that.

---

## 7. The four states every async surface must handle

### 🇬🇧 English

**Every** component that reads from the network has **four** states. Not two. If your component only
handles `loading` and `data`, you have shipped two bugs.

| State | What the user sees | The bug if you skip it |
|---|---|---|
| **Loading** | A **skeleton** that matches the shape of the content | A spinner, or worse a blank area, followed by a layout shift when content arrives (**CLS**). |
| **Empty** | "No products match these filters" + a way out (**"Clear filters"**) | A blank white area. The user assumes the app is broken. This is the **most-skipped state** and the most damaging. |
| **Error** | What went wrong, in human language + a **"Try again"** button | An infinite spinner, or a blank page. The user waits, then leaves. |
| **Success** | The content | — |

**Empty is the one everyone forgets, and it is not one state — it is three:**

- **Empty because there is genuinely nothing yet** ("You have no orders yet") → the CTA is *"Browse
  products"*.
- **Empty because the filters excluded everything** ("No products match these filters") → the CTA is
  *"Clear filters"*. **This is completely different from the above and needs completely different
  copy.** A user who filtered to `₹0–₹100 + rating ≥ 4.5 + in stock` and sees "You have no products"
  will think the site is broken.
- **Empty because the search found nothing** ("No results for 'lamps'") → the CTA is a suggestion, or
  the search term echoed back so they can see the typo.

**Skeletons, not spinners.** A skeleton that reserves the right amount of space is a **CLS fix**, not
a nicety — a spinner collapses to nothing and then the content pushes the page around. That is a
Core Web Vital you are failing.

### 🇮🇳 हिंदी

Network से पढ़ने वाले **हर** component की **चार** states होती हैं। दो नहीं। अगर आपका component सिर्फ़
`loading` और `data` सँभालता है, तो आपने दो bugs ship कर दिए हैं।

- **Loading** → **Skeleton** दिखाइए, spinner नहीं। Skeleton content की सही जगह घेर लेता है, तो content
  आने पर page उछलता नहीं — यानी यह सिर्फ़ सजावट नहीं, **CLS** का इलाज है।
- **Empty** → यही वो state है जिसे सब भूल जाते हैं, **और यह एक नहीं, तीन states हैं:**
  - सच में कुछ है ही नहीं ("अभी आपका कोई order नहीं है") → CTA: *"Products देखिए"*
  - Filters ने सब छाँट दिया ("इन filters से कोई product नहीं मिला") → CTA: *"Filters हटाइए"* —
    **यह ऊपर वाली से बिल्कुल अलग है और इसकी copy भी बिल्कुल अलग होनी चाहिए।** जिस user ने
    `₹0–₹100 + rating ≥ 4.5 + in stock` लगाया है और उसे "आपका कोई product नहीं है" दिखे, वो समझेगा site
    ही टूटी हुई है।
  - Search में कुछ नहीं मिला ("'lamps' के लिए कोई नतीजा नहीं") → CTA: सुझाव, या search term वापस दिखाइए
    ताकि typo दिख जाए।
- **Error** → साफ़ भाषा में क्या ग़लत हुआ, **और एक "Try again" button**। बिना recover के रास्ते वाली error
  state एक बंद गली है।
- **Success** → content.

### The pattern

```tsx
function CatalogPage() {
  const { filters, clearAll } = useProductFilters();
  const { data, isPending, isError, error, refetch } = useProducts(filters);

  if (isPending) return <ProductGridSkeleton count={12} />;   // ← the SHAPE of the content

  if (isError) {
    return (
      <EmptyState
        variant="error"
        title="We couldn't load the catalogue"
        description={error.message}       // server-authored and safe-by-contract
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  }

  if (data.items.length === 0) {
    // Distinguish the THREE empties. This is the bit everybody skips.
    const isFiltered = Object.keys(filters).length > 0;
    return isFiltered ? (
      <EmptyState
        title="No products match these filters"
        description="Try widening your price range or clearing a filter."
        action={<Button onClick={clearAll}>Clear all filters</Button>}
      />
    ) : (
      <EmptyState title="No products yet" description="Check back soon." />
    );
  }

  return <ProductGrid products={data.items} />;
}
```

`src/components/ui/EmptyState.tsx`, `src/components/ui/Skeleton.tsx` and
`src/components/common/PageSkeleton.tsx` exist to make this cheap enough that there is no excuse.

---

## 8. TypeScript discipline

### The config, and why each flag is on

`tsconfig.app.json`:

- **`strict: true`** — non-negotiable. It is `strictNullChecks` (the big one — `Product | undefined` is
  a *different type* from `Product`, and the compiler makes you handle it), plus
  `noImplicitAny`, `strictFunctionTypes`, and five others.
- **`noUnusedLocals` / `noUnusedParameters`** — dead code is a compile error, not a lint warning. It
  never accumulates.
- **`verbatimModuleSyntax`** — a type-only import **must** be written `import type { … }`. Not
  stylistic: with the flag on, a value-import that only carries types is a compile error, because the
  bundler cannot know to erase it. It makes the type/value distinction explicit at every import site.
- **`erasableSyntaxOnly`** — bans TS-only runtime constructs (`enum`, parameter properties,
  namespaces) that cannot be erased by a type-stripping transpiler. It keeps the code compatible with
  Node's native TS stripping and with esbuild's fast path.
- **`noFallthroughCasesInSwitch`** — a missing `break` is a compile error.

### No `any`. Ever.

**`any` is contagious.** It is assignable to *everything*, so it spreads silently through your
codebase, disabling checks in files you never touched.

```ts
const data: any = await res.json();
data.products.map((p) => p.titel.toUpperCase());   // ✅ compiles. 💥 crashes. Twice.
```

**Use `unknown` instead**, and narrow.

**The rule: any value crossing a trust boundary is `unknown` until proven otherwise.** The boundaries
are: the **network**, **`localStorage`**, the **URL**, **`postMessage`**, and a **`catch` clause**.
This project honours it at every one:

- **`localStorage`** → `src/store/persistence.ts` parses into `unknown` and runs every entry through an
  `isCartLine(value: unknown): value is CartLine` type guard **before it reaches the reducer** —
  because the user can hand-edit localStorage, and a malformed entry would otherwise be a **white-screen
  crash on next boot**. (It also **versions** the key, `shopsphere.cart.v1`, so a cart-shape change
  does not rehydrate yesterday's shape into today's reducer.)
- **The URL** → `src/features/products/hooks/useProductFilters.ts` runs every query param through
  `parseNumber(raw, min, max)` / `parseSort(raw)` with a fallback, because `?minRating=banana` is one
  keystroke away.
- **The network** → `src/lib/apiClient.ts` normalises into a typed `ApiError`; forms validate with
  **Zod** (`src/features/checkout/schema/checkoutSchema.ts`,
  `src/features/auth/schema/authSchema.ts`).
- **`catch`** → `useUnknownInCatchVariables` is part of `strict`, so `err` is `unknown` and you must
  narrow it.

**The four escape hatches, ranked from acceptable to a review block:**

1. `unknown` + a **type guard** — ✅ the correct answer.
2. **Zod** — ✅ the correct answer when there is a real schema. And **derive the TS type from the
   schema** with `z.infer<typeof schema>`, so the runtime validation and the compile-time type
   **cannot drift apart**.
3. `as SomeType` — ⚠️ a lie to the compiler. Sometimes necessary at a genuine boundary. Comment it.
4. `any` — ❌ a review block. If you truly need it, `// eslint-disable-next-line` with a written
   justification, so the next person knows it was a decision and not an accident.

### Model your domain so impossible states cannot be written

```ts
// ❌ 16 combinations. 12 of them are nonsense. (loading AND error? data AND loading?)
interface State { data?: Product[]; loading: boolean; error?: Error }

// ✅ Four states, and only four. `data` LITERALLY DOES NOT EXIST unless status is 'success'.
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error };
```

And the same for reducer actions — a **discriminated union** plus a `never` exhaustiveness check in the
`default` means the compiler **forces** you to handle every action you add
(`src/context/ToastContext.tsx`). See `docs/11-javascript-essentials.md` §14.

### Derive types; do not hand-write them

`src/store/index.ts`:

```ts
export type AppStore   = ReturnType<typeof makeStore>;
export type RootState  = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
```

Add a slice, and `RootState` updates itself. Hand-write it, and it drifts the first time someone is in
a hurry.

Same idea, one level up: **export pre-typed hooks** (`useAppSelector`, `useAppDispatch`) and **never
import the raw ones from `react-redux`** — otherwise every component annotates
`useSelector((state: RootState) => …)` by hand, and `useDispatch()` returns a dispatch that does not
know about thunks.

---

## 9. Code review checklist

> Review in this order. **If step 1 fails, stop** — do not spend your review budget on naming when the
> logic is wrong.

### 1. Correctness

- [ ] Does it do what the ticket says?
- [ ] **The edges:** empty, one, many. Zero. Negative. A very long string. An emoji. A network failure.
      Offline. A slow 3G connection.
- [ ] **Money is integers.** Paise/cents, never floats. `0.1 + 0.2 !== 0.3`.
- [ ] **The server is the source of truth** for price, stock, and permissions. A client-side check is a
      UX guard, never a security boundary.

### 2. The four states (§7)

- [ ] Loading — a **skeleton**, sized like the content.
- [ ] **Empty — and is it the *right* empty?** (nothing yet / filtered out / no search results)
- [ ] Error — with a **way to recover**.
- [ ] Success.

### 3. React correctness — the specific things that break

- [ ] **`key`** — is it a **stable id from the data**, not the index? Can this list reorder, filter, or
      have an item removed from the middle? Is it `Math.random()`? (Block it.)
- [ ] **Effect cleanup** — every `setTimeout`, `setInterval`, `addEventListener`, `IntersectionObserver`,
      `WebSocket` and subscription. Would this survive StrictMode's double-mount?
- [ ] **Dependency arrays** — complete, and **not** containing an inline object/array literal (which is
      a new reference every render, so the array does nothing).
- [ ] **No mutation** of props, state, or React Query's cached data. **Especially `array.sort()` in a
      render** — it mutates in place.
- [ ] **`async` is not on the `useEffect` callback.**
- [ ] **Immutable state updates** — `[...prev, x]`, not `prev.push(x)`.
- [ ] **`??` not `||`** wherever `0` / `''` / `false` are legitimate values (`stock`, `quantity`,
      `discount`, any user-entered text).
- [ ] **`{items.length && <X/>}`** renders a literal `0`. Coerce with `> 0` or use a ternary.
- [ ] **Does the mutation invalidate everything it made stale?** (Placing an order changes **stock**,
      not just orders — `src/features/checkout/hooks/useCheckout.ts`.)
- [ ] **A `useRef` "run once" guard and a `cancelled` cleanup flag in the SAME effect.** Individually
      correct, **jointly fatal.** See the boxed lesson below — this one shipped.

> ### ⚠️ One hard-won lesson: two correct guards that deadlock
>
> **This bug was written, shipped into this codebase, and had to be dug back out.** It is worth a box
> because both halves are textbook, both are recommended, and the failure is **completely silent** —
> clean console, a successful 200 in the network tab, and an app that simply hangs.
>
> `AuthProvider` must trade the httpOnly refresh cookie for an access token **exactly once**. It
> genuinely cannot run twice: the server does **refresh-token rotation**, so a second call presents a
> token the first already rotated away, the server reads that as **token reuse** (a stolen token being
> replayed) and **revokes the whole family**. You get logged out on every dev page load — **by your own
> security feature.**
>
> So you add a `useRef` dedupe guard. Correct. And a ref is the right tool, because it survives
> re-renders without causing one **and it survives StrictMode's fake remount** (React preserves the
> fiber).
>
> **That last property is the trap.** Add the usual `let cancelled = false` cleanup flag alongside it —
> also correct, normally — and:
>
> | | |
> |---|---|
> | **mount 1** | ref `false` → set `true` → fire the request, register the cleanup |
> | **unmount** | StrictMode's *fake* unmount runs the cleanup → **`cancelled = true`** |
> | **mount 2** | ref is **already `true`** (it survived) → return early, **fire nothing** |
> | **response** | lands from mount 1 — but *its* `cancelled` is `true` → **dispatch skipped** |
>
> **Nothing ever dispatches.** `status` stays `'bootstrapping'` forever and the protected route shows
> "Restoring your session…" for eternity. Guard A says *"only run once"*; guard B says *"ignore the
> result of the run that was thrown away"* — **and after StrictMode, those are the same run.**
>
> **The fix: keep the dedupe, drop the cancel.** Dispatching to a genuinely unmounted component is a
> **harmless no-op in React 18+** — the old *"Can't perform a state update on an unmounted component"*
> warning was **removed from React precisely because it drove people to write exactly this bug.**
>
> The full reasoning is a long comment in `src/context/AuthContext.tsx`, and the regression test
> (`src/context/AuthContext.test.tsx` — *"fires exactly one refresh request despite StrictMode
> double-mounting"*) exists so it cannot come back silently. **A bug this quiet must be pinned by a
> test, not by a comment.**

### 4. TypeScript

- [ ] **No `any`.** (`unknown` + a guard, or Zod.)
- [ ] Untrusted input (network, localStorage, URL) is validated, not cast.
- [ ] Impossible states are unrepresentable (discriminated unions, not four booleans).
- [ ] Types are **derived**, not duplicated.

### 5. Accessibility

- [ ] **`<button>`, not `<div onClick>`.** (Focus, tab order, Enter/Space, role — all free.)
- [ ] Every input has a **real `<label>`**. A `placeholder` is not a label.
- [ ] Icon-only buttons have an **`aria-label`**, and the icon inside is **`aria-hidden`**.
- [ ] Interactive elements have a **visible focus ring** (`focus-visible:`).
- [ ] **Colour is not the only signal.**
- [ ] Dialogs: focus trap, focus restore, Escape, `aria-modal`, `aria-labelledby`.
- [ ] Can you **query it with `getByRole`** in a test? If not, it is probably inaccessible.

### 6. Performance

- [ ] Is anything **obviously** expensive re-rendering on every keystroke?
- [ ] Is a new dependency being added? What does it cost? (Check bundlephobia **before** installing.)
- [ ] Are images sized, lazy-loaded below the fold, and in a modern format?
- [ ] **But:** is this a *measured* problem, or a guess? **Do not approve a `useMemo` with no profile
      behind it.** Memoization has a cost too.

### 7. Everything else

- [ ] Naming says what it *is*.
- [ ] No **commented-out code.** (Git remembers. Delete it.)
- [ ] No `console.log`.
- [ ] Tests for the reducer/hook/util (they are pure — they are cheap to test and there is no excuse).
- [ ] Errors are not swallowed, or if they are, there is a **comment saying why**.
- [ ] **Style is the linter's job.** If you are commenting on formatting, the tooling is broken.

### How to comment

**Label everything.** `blocking:` / `suggestion:` / `nit:` / `question:` / `praise:`. A wall of
unlabelled comments is unactionable and demoralising, and the author cannot tell what actually stops
the merge.

**Ask, don't assert,** when you might be wrong. *"What happens if `products` is empty here?"* beats
*"this crashes on empty"* — half the time there is a guard you missed, and the other half the author
finds the bug themselves, which they will remember far longer than being told.

**Praise out loud.** A review that is only criticism trains people to avoid review.

**If it is more than three round-trips, get on a call.** Async review is a terrible medium for
disagreement.

---

## 10. Git & commit hygiene, CI

### Commits

**Conventional Commits.** `type(scope): subject`.

```
feat(cart): cap line quantity at available stock
fix(auth): single-flight the refresh so concurrent 401s do not revoke the token family
perf(catalog): defer the grid render with useTransition so typing stays responsive
refactor(ui): extract useDialogA11y from Modal and Drawer
docs(hooks): explain the trailing edge in useThrottle
test(hooks): cover useDebounce cancel and flush
chore(deps): bump vite to 8.1.1
```

**Why bother:** it makes `git log --oneline` readable, it makes changelog generation and semver
automatic, and — the real reason — **it forces you to name the change.** If you cannot write the
subject line, your commit is doing more than one thing.

**Rules:**
- **One logical change per commit.** A refactor and a feature in one commit cannot be reviewed and
  cannot be reverted.
- **The subject is imperative and under 72 chars.** "add", not "added" or "adds". It completes the
  sentence *"If applied, this commit will ___"*.
- **The body explains WHY, not WHAT.** The diff already shows what. It cannot show why. Six months
  later, "why" is the only thing anybody needs.

### Branches & PRs

- `main` is **always deployable**. Nothing merges red.
- Branch per change: `feat/cart-stock-cap`, `fix/refresh-race`.
- **PRs are small.** A 2,000-line PR does not get reviewed; it gets rubber-stamped. If it must be
  large (a rename, a codemod), separate the mechanical commit from the meaningful one so the reviewer
  can skip the former.
- The PR description says **what changed, why, and how to verify it.** Screenshots for anything visual.

### CI (what this repo has, and what it should run on every PR)

```bash
npm run typecheck      # tsc --noEmit -p tsconfig.app.json
npm run lint           # oxlint
npm test               # vitest run --project unit    (jsdom: components, hooks, reducers)
npm run test:ui        # vitest run --project storybook (real Chromium via Playwright + axe a11y)
npm run build          # tsc -b && vite build
```

**All five, on every PR, blocking the merge.** Note the two test projects (`vite.config.ts`): the
storybook project runs every story as a **real browser test** in headless Chromium, and
`@storybook/addon-a11y` runs **axe** against every one of them. So a story is simultaneously
documentation, a visual reference, **and an accessibility test.**

**What CI should also do, and this repo does not yet — be honest about it:**
- A **bundle-size budget check** that fails the build if a chunk grows past a threshold
  (`size-limit` or `rollup-plugin-visualizer` + an assertion). A performance budget nobody enforces is
  a wish.
- **Lighthouse CI** against a preview deploy, with LCP/INP/CLS thresholds.
- **Dependabot / `npm audit`** — your dependency tree is your attack surface.
- **A coverage threshold** (`npm run test:coverage` exists; nothing gates on it).

---

## 11. Performance & accessibility budgets

> **A budget nobody enforces is a wish.** Put the numbers in CI or do not claim to have them.

### Performance budget

| Metric | Budget | Why that number |
|---|---|---|
| **LCP** | < 2.5s (p75, 4G, mid-range Android) | Google's "good" threshold. Past 4s, bounce rate roughly doubles. |
| **INP** | < 200ms (p75) | Above this, the UI feels *laggy* rather than *slow* — a different, worse feeling. |
| **CLS** | < 0.1 | Above this, users mis-tap. On a checkout page that is a lost sale. |
| **Initial JS** (gzipped) | < 200KB | Roughly 1s to parse+execute on a mid-range Android. |
| **Any single route chunk** | < 100KB | If a route is bigger than this, split it further. |
| **Any single image** | < 200KB | Use AVIF/WebP + `srcset`. An unoptimised hero image is usually bigger than your entire JS bundle. |

**What this project already does:**
- **Route-level code splitting** — every route is `React.lazy`'d in `src/app/router.tsx`. The **entire
  admin area is one chunk a customer never downloads.**
- **Vendor chunking** — `manualChunks` in `vite.config.ts` splits `react-vendor`, `query-vendor`,
  `state-vendor` and `form-vendor`, **so shipping a feature does not invalidate React in every
  returning user's cache.**
- **`staleTime: 60_000` + `gcTime: 5 * 60_000`** (`src/lib/queryClient.ts`) so back-navigation is
  instant from cache and *then* revalidates.
- **`maxPages: 20`** on the infinite query (`src/features/products/hooks/useInfiniteProducts.ts`) —
  because a background refetch on an infinite query re-fetches **every page currently held,
  sequentially**. Scroll to page 40, tab away, tab back, and you fire 40 requests.
- **Skeletons sized to the content** (`src/components/ui/Skeleton.tsx`,
  `src/components/common/PageSkeleton.tsx`) — a CLS fix, not a nicety.

**The rule that matters more than the table: measure, then optimise.** The correct order is
(1) ship less JS, (2) render fewer things, (3) **move state down** / lift content up via `children`,
and only **then** (4) memoize. **Structure beats memoization** by an order of magnitude, and
memoization has a cost of its own.

### Accessibility budget

| Rule | Enforced by |
|---|---|
| **Zero axe violations** on every component | `@storybook/addon-a11y` runs axe against **every story** in CI (the `storybook` Vitest project) |
| **Every interactive element reachable by keyboard**, in a sensible order | Manual: unplug the mouse and use the app |
| **Every interactive element has a visible focus ring** | `focus-visible:` in the Tailwind classes; grep for `outline-none` with no replacement |
| **Every image has `alt`** (or `alt=""` + `aria-hidden` if decorative) | Lint rule |
| **Colour contrast ≥ 4.5:1** for body text, 3:1 for large text and UI borders | axe |
| **Every test can `getByRole`** | If you cannot query it by role, it is not in the accessibility tree — **the test failure IS the a11y bug** |

**The single highest-leverage a11y habit:** query by **role** in tests. `getByRole('button', { name:
/add to cart/i })` asserts both the role *and* the accessible name. If that query fails, you have found
a real accessibility bug — before a user did.

---

## 12. 🔴 What I would do differently in a real production app

> **This section is here because an interviewer will ask, and because a repo that pretends to be
> production-ready when it is not is worse than one that is honest.** Every item below is a real gap.
>
> **यह हिस्सा इसलिए है क्योंकि interviewer यह पूछेगा — और इसलिए भी कि जो repo production-ready होने का
> दिखावा करती है जबकि है नहीं, वो ईमानदार repo से बदतर है।** नीचे लिखा हर point एक असली कमी है।

---

## 🥇 The one I would raise first in a design review

> **The pricing rules are duplicated across the client/server trust boundary.** With checkout now
> hardened against **double**-charging (§12.3), the biggest remaining money risk is charging the
> **wrong amount** — and this is the line that will cause it.

**The evidence.** `server/src/utils/money.ts` declares:

```ts
export const FREE_SHIPPING_THRESHOLD = 100;
export const FLAT_SHIPPING_RATE = 9.99;
export const TAX_RATE = 0.08;
```

And `src/store/cartSlice.ts` **re-declares all three, plus its own `round2`**, as private module
constants:

```ts
const FREE_SHIPPING_THRESHOLD = 100;      // 🔴 a second, independent copy
const FLAT_SHIPPING_RATE = 9.99;          // 🔴
const TAX_RATE = 0.08;                    // 🔴
const round2 = (value: number) => Math.round(value * 100) / 100;
```

**Two independent copies of the business rules, in two files, with nothing tying them together.**

**Why this is the top gap, stated precisely:**

1. **They agree today. They will not agree forever.** The day marketing raises free shipping to ₹150,
   someone changes one file. There is no test, no type, and no compile error to catch the other. The
   app then **displays one total and charges another** — and the user finds out at the payment step,
   which is the single worst place in the funnel to destroy trust.
2. **The two copies do not even use the same algorithm.** The server computes in **integer cents**
   (`toCents(unitPrice) * quantity`, exact); the client computes in **floats**
   (`line.price * line.quantity`, then `round2`). They currently produce the same answer for realistic
   carts — but *"two different algorithms that happen to agree"* is a fragile thing to be relying on
   for money, and nobody has written the test that proves they agree.
3. **The existing architecture is already right and just needs finishing.** `src/store/cartSlice.ts`
   correctly says the client's numbers are **"for DISPLAY ONLY and are never trusted as the amount to
   charge"**, and `order.service.ts` correctly recomputes from database prices inside the transaction.
   **So the security model is sound — this is not an exploit.** It is a *consistency* defect: the
   display can be honestly, sincerely wrong.

**The fix, in order of preference:**

- **Share the module.** Extract the constants and `calculateTotals` into a package both sides import
  (a `packages/pricing` in a monorepo, or at minimum a single file compiled for both targets). One
  source of truth, one algorithm, integer cents on both sides. This is the right answer and it is not
  hard.
- **If you cannot share code** (different runtimes, different repos), **have the server return the
  totals** and let the client render what it is told. The cart page can call a `POST /cart/quote`
  endpoint. The client then has *zero* pricing logic, which is strictly better than having a
  second copy of it.
- **At absolute minimum**, a contract test that runs both implementations over a table of carts and
  asserts they agree — so the drift is a red build instead of a support ticket.

**Why this over the other candidates.** No payment provider, no SSR, no image CDN and no E2E tests are
all *known, scheduled, understood* trade-offs — they are things this repo has **chosen not to build
yet**, and everyone knows it. The duplicated pricing rules are different in kind: they are a defect
that is **already in the code**, that **looks correct**, that **passes every test**, and that **fails
silently and expensively** the first time someone edits one of the two files. **In a design review, the
thing you flag first is not the biggest missing feature — it is the smallest live landmine.**

**Honest runner-up: no observability (§12.2).** It is a genuinely close call, and the argument for it
is strong: with no Sentry, you would not *learn* that the totals had drifted — you would hear it from
a customer. I put the pricing duplication first because it is a **design** defect and a design review
is the correct forum for it, whereas observability is an operational gap I would raise in the same
breath but as a separate ticket. If you disagree, say so in the interview — **having a defensible
ranking matters more than matching mine.**

---

### 1. This is a CSR SPA. A real storefront should not be.

**The gap.** This is a Vite + React Router `createBrowserRouter` app served as a static bundle
(`src/main.tsx`, `src/app/router.tsx`). There is no SSR, no SSG, no RSC, no hydration.

**What it costs, stated plainly:**
- **SEO.** A storefront that Google has to *execute JavaScript* to read is a storefront that ranks
  worse. Google does render JS, but slowly, on a second pass — and most other crawlers, and every
  social-media link preview, largely do not. For an e-commerce product page, this is not a small cost.
  **It is the business.**
- **LCP.** The CSR waterfall is `HTML (empty) → JS bundle → parse+execute → API call → paint`. That is
  **three sequential round-trips** before the user sees a product. Route splitting and vendor chunking
  mitigate it; they do not fix it. **SSR/SSG collapses it to one.**

**What I would do.** Next.js App Router (or React Router 7 / Remix in framework mode):
- **ISR** for the catalogue and product-detail pages — cached, CDN-served, SEO-visible, and
  revalidated in the background when a product changes.
- **RSC** for the data-fetching, so the product query, the formatting logic and the DB client **never
  ship to the browser.**
- **Client Components only at the interactive leaves** — add-to-cart, the filter panel, the cart drawer.
- **CSR** for everything behind the login (account, admin) — no SEO value, so no reason to pay for
  server rendering. (`src/app/router.tsx` already isolates the admin area into its own chunk, which is
  the right instinct.)

**Why this repo is CSR anyway, and it is a defensible answer:** it is a *teaching* repo. A Vite SPA has
no server/client boundary to reason about, `npm run dev` starts in 200ms, and every concept in
`docs/01`–`docs/10` can be demonstrated in isolation. The trade was made deliberately.

### 2. No error monitoring

**The gap.** `src/components/common/ErrorBoundary.tsx` takes an `onError` prop and the comment says
*"in production this is where Sentry/Datadog gets called"* — and nothing calls it.

**What I would add.** **Sentry** (or Datadog RUM). Source maps uploaded at build time so the stack
traces are readable. Release tagging so you can see *which deploy* broke it. User context (id, not
PII) so you can tell whether it is one user or everyone. And **real-user Web Vitals**, not just
Lighthouse in CI — a p75 LCP from real devices on real networks is the only number that means anything.

**Without this you find out about production errors from a support ticket, three days late.**

### 3. ✅ Idempotency key on checkout — FIXED, and worth studying as a worked example

> This was previously listed here as *"the single most important gap in the whole app."* **It has since
> been implemented.** It stays in this document because it is one of the highest-value things a
> senior candidate can walk an interviewer through end-to-end — it spans the client, the API contract,
> the service layer and the database schema, and the *interesting* part is in the database.

**The failure being prevented — and get this framing exactly right, because it is the whole point:**

**It is NOT "the request failed."** It is **"the request SUCCEEDED and the response was lost."**

The user taps "Place order". The POST reaches the server, the order is created, the stock is
decremented, the 201 starts coming back — and their train goes into a tunnel. They see a spinner, get
impatient, and tap "Place order" again.

**The client cannot distinguish that from a request that never arrived.** It has no way to. Which is
precisely why **the server has to.** A blind retry places a second identical order and charges the
card twice, and this is the single most common way real shops double-charge people.

**The client half** — `src/features/checkout/hooks/useCheckout.ts`:

```ts
// One UUID per checkout ATTEMPT, in a ref so it survives re-renders AND retries of that
// attempt without causing a render. This is the "mutable instance variable" job useRef exists
// for — state would re-render on every mint, for a value no one renders.
const idempotencyKey = useRef<string>(crypto.randomUUID());   // native; no `uuid` package

const mutation = useMutation<Order, ApiError, CheckoutPayload>({
  mutationFn: (payload) =>
    api.post<Order>('/orders', { ...payload, idempotencyKey: idempotencyKey.current }),
  retry: false,
  onSuccess: (order) => {
    /* … seed the detail cache, invalidate orders AND products (stock changed) … */
    rotateKey();   // ← see below. This line is load-bearing.
  },
});
```

**The key must be per-ATTEMPT, and it must ROTATE after success.** Mint it once per attempt (a ref, so
a re-render does not mint a new one and a double-click does not produce two keys), and mint a **fresh
one after a success** — because the next order the user places is a **genuinely new intent**, and
reusing the key would make the server cheerfully hand back the *previous* order forever. A key that
never rotates turns "idempotent" into "broken".

**The server half** — and **this is the part that carries the interview weight.**

**The naive fix is a race.** `SELECT` to check whether the key has been used, then `INSERT` if not, is
a textbook **TOCTOU** (time-of-check to time-of-use) race: two concurrent retries both `SELECT`, both
see nothing, both `INSERT`. **Two orders. You have solved nothing** — you have just made the bug rarer
and therefore harder to find.

**What makes it airtight is the UNIQUE constraint — letting the database arbitrate, atomically.**
`server/src/db/schema.sql`:

```sql
idempotency_key  CHAR(36)  NULL,
-- Scoped to the USER, not global: two customers can never collide, and a leaked key from one
-- account cannot be used to probe another's orders.
UNIQUE KEY uq_orders_idempotency (user_id, idempotency_key),
-- NULLable because MySQL's UNIQUE permits multiple NULLs — so orders created by other means
-- (an admin, a seed, an import) coexist without one.
```

`server/src/modules/orders/order.service.ts` then has **three** paths, and you need all three:

1. **The fast path.** `findOrderIdByIdempotencyKey(userId, key)` — if the key is already on an order,
   return that order and **do nothing else.** No transaction, no stock movement. This handles the
   common (non-concurrent) retry.
2. **The transaction.** `runCheckoutTransaction()` — extracted so the idempotency logic can wrap it
   cleanly.
3. **The race.** If two retries arrive *concurrently*, the fast-path `SELECT` in both returns nothing
   and both proceed. The loser's `INSERT` violates the UNIQUE constraint and fails with
   **`ER_DUP_ENTRY`**; its **entire transaction rolls back** (so its stock decrements are undone), and
   the service catches the error and returns **the winner's** order.

> **The `SELECT` is only an optimisation for the common case. The UNIQUE constraint is the
> correctness.** If you remember one sentence from this section, that is it — and if a candidate says
> it unprompted, they have actually built this rather than read about it.

**The payoff, stated properly:** a retry becomes **indistinguishable from a success**. And that is what
"idempotent" actually means — *doing it twice has the same effect as doing it once.*

**A note on `retry: false`, which is now a different decision than it was.** With the key in place, an
automatic retry would be **safe**. It is still turned off, deliberately — an automatic retry on a
failed order *hides the failure from the user*, who deserves to see "out of stock" immediately rather
than three seconds later. **Safe and desirable are not the same thing**, and being able to separate
them is the senior move.

### 4. No real payment provider

The checkout creates an `Order` in MySQL and stops. A real one integrates Stripe/Razorpay, and that
brings its whole world: **PCI compliance** (which is why you use their hosted fields and *never* let a
card number touch your DOM), 3-D Secure / redirect flows, **webhooks as the source of truth** (never
trust the client's "payment succeeded" callback — the user can close the tab, and an attacker can
forge it), partial refunds, and reconciliation.

**And the thing that catches everyone:** the webhook can arrive **before** the browser redirects back.
Your success page must handle "the order is already paid" and "the order is not paid yet, poll for a
few seconds" without showing the user two different truths.

### 5. No feature flags

Every change ships to 100% of users at once. **What I would add:** LaunchDarkly, Unleash, or a
home-grown flag served from the API and cached. It buys you: dark launches, gradual rollouts (1% → 10%
→ 100%), a **kill switch** that does not require a deploy, and A/B tests.

**The one that matters most: the kill switch.** When the new checkout is silently failing for Safari
users at 2am, you want to turn it off in 30 seconds, not run a build.

### 6. No E2E tests

There are unit tests (`vitest`, jsdom) and component tests (Storybook + Playwright). There is **no test
that walks a real browser through: search → filter → add to cart → checkout → order confirmation.**

That is the **one flow the business cannot survive breaking**, and it is the one flow that spans every
layer — so it is precisely the flow unit tests cannot cover. **Playwright is already a dependency.**
Five E2E tests against the critical paths (browse, add to cart, checkout, login, admin edit) would
catch more real regressions than a hundred more unit tests.

### 7. Images are not on a CDN

`server/src/middleware/upload.ts` writes to a local `uploads/` directory and Vite proxies `/uploads`.
That is fine for a demo and **wrong** for production: no resizing, no format negotiation, no global
edge caching, and the app server is now doing IO it should not be doing.

**What I would use:** Cloudinary / imgix / Cloudflare Images — or S3 + CloudFront with a Lambda@Edge
resizer. Then: **AVIF/WebP with a JPEG fallback**, a real `srcset`/`sizes` so a phone does not download
a 2000px hero, `loading="lazy"` on everything below the fold, `fetchpriority="high"` on the LCP image,
and explicit `width`/`height` so it does not shift the layout (**CLS**).

**Images are almost always bigger than your JavaScript.** This is usually the largest single
performance win available in an e-commerce app, and it is the one people optimise last.

### 8. Virtualisation exists, but only in the lab

`src/patterns/performance/VirtualizedList.tsx` is a **hand-rolled** windowing implementation over
10,000 rows, with a live DOM-node counter on screen (~15 nodes of 10,000). It is correct, it is
accessible (`aria-setsize`/`aria-posinset`, so a screen reader still hears "item 4,201 of 10,000"),
and it is **a teaching artefact, not a product surface.**

**The product surfaces deliberately do not use it, and that is right:** the catalogue uses
**pagination** (`src/components/ui/Pagination.tsx`) and **infinite scroll**
(`src/hooks/useInfiniteScroll.ts`), because a catalogue user needs **shareable, bookmarkable pages** —
and virtualising would also cost them **find-in-page**, which for a shopper is a real feature.

**What is still missing:** the **admin orders table** will one day have 50,000 rows, and that is the
surface that genuinely wants windowing. In production I would put `@tanstack/react-virtual` behind it
rather than ship the hand-rolled version — variable row heights, scroll anchoring and dynamic
measurement are where the real complexity lives, and they are solved. **Do not pretend pagination
scales to everything, and do not pretend a teaching implementation is production-ready.**

### 9. Money is a `number`

`price: number` (`src/types/api.ts`). If those are paise/cents, it is fine. If anyone ever writes
`price * 0.18` for tax and stores the float, it is a **rounding bug that compounds across a million
transactions.**

**What I would do:** be explicit — `priceInPaise: number`, integers everywhere, all arithmetic in
integers, formatting only at the very edge (`src/lib/format.ts` with `Intl.NumberFormat`). And a
brand type (`type Paise = number & { __brand: 'Paise' }`) so you cannot accidentally pass rupees where
paise are expected.

**And the rule that is already right and must stay right:** `src/store/cartSlice.ts` says it out loud —
*"The server recomputes all of this at checkout — these numbers are for DISPLAY ONLY and are never
trusted as the amount to charge."*

### 10. No i18n

The app is English-only with `₹` hardcoded. A real storefront needs `react-i18next` + **ICU message
format** (never string concatenation — word order, pluralisation and gender all differ per language),
`Intl` for currency and dates, lazy-loaded locale bundles, and **RTL support** via CSS logical
properties. And the hidden cost: **German is ~30% longer than English** and your layout must survive
it.

### 11. Auth across tabs is incomplete

`src/lib/apiClient.ts` has a **single-flight refresh queue** — the right answer, and it correctly
prevents ten concurrent 401s from firing ten refresh requests (which, with refresh-token rotation,
would make the server see **token reuse** and revoke the entire family, logging the user out at
random).

**But it only single-flights within one tab.** Two tabs both see a 401, both call `/auth/refresh`, and
you are back in the same failure mode. **The fix:** `navigator.locks`, or a leader election via
`BroadcastChannel`. And log-out should propagate to every tab.

### 12. The performance and a11y budgets are not enforced

§11 lists numbers. **Nothing in CI fails when they are exceeded.** A budget that is not a build failure
is a wish. I would add `size-limit` on the chunk sizes and Lighthouse CI on a preview deploy, both
blocking.

### 13. The API contract is duplicated, not shared

`src/types/api.ts` and `server/src/types/api.ts` are **mirrored by hand**, and the comment in
`src/types/api.ts` even says so: *"The server mirrors these shapes; if you change one, change both."*

**That is a promise that will be broken.** In production I would generate the client types from an
**OpenAPI spec** (or use tRPC, or a shared package in a monorepo) so the contract is **compiled**, not
remembered.

---

## The one-page summary

- **Feature-first**, because the test of an architecture is *"can I delete this feature with one
  command?"*
- **Composition over configuration.** Provide the mechanism; let the caller provide the content. It is
  also a free memoization strategy.
- **Barrels only for the shared, flat primitive layer.** They are a real tree-shaking and
  circular-import hazard, and inside a feature they buy you nothing.
- **Four states, always:** loading (a **skeleton**), **empty** (and the *right* empty — nothing yet vs
  filtered out vs no results), error (with a **way to recover**), success.
- **No `any`.** Every value crossing a trust boundary — network, `localStorage`, the URL — is `unknown`
  until a guard or a Zod schema proves otherwise.
- **Make impossible states unrepresentable.** Discriminated unions, not four booleans.
- **Server state is not client state.** React Query owns one; Redux owns the other. They are not
  competitors.
- **Measure before you optimise, and measure again after.** Structure beats memoization.
- **Enforce the budgets in CI**, or admit you do not have them.
- **Be honest about the gaps.** §12 is the most valuable section in this file, and in an interview it
  is the one that will get you hired.
</content>
