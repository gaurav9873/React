# 07 — Routing (React Router v7)

> **Is document mein / In this document:** how navigation actually works in a single-page
> app, every routing decision in this codebase, and the two things almost everyone forgets —
> **focus management** and the **server rewrite rule**. Har topic Hindi aur English dono mein.

---

## Table of contents

1. [What a client-side router actually is](#1-what-a-client-side-router-actually-is)
2. [`createBrowserRouter` and the route object](#2-createbrowserrouter-and-the-route-object)
3. [Nested routes, layout routes and `<Outlet/>`](#3-nested-routes-layout-routes-and-outlet)
4. [Dynamic params (`:slug`, `:id`)](#4-dynamic-params-slug-id)
5. [`useNavigate` vs `<Navigate/>` — and `replace`, the back-button trap](#5-usenavigate-vs-navigate--and-replace-the-back-button-trap)
6. [Search params as state (`useSearchParams`)](#6-search-params-as-state-usesearchparams)
7. [Route guards: protected + guest-only, as layout routes](#7-route-guards-protected--guest-only-as-layout-routes)
8. [404 handling and the route error boundary](#8-404-handling-and-the-route-error-boundary)
9. [Lazy routes and where the Suspense boundary belongs](#9-lazy-routes-and-where-the-suspense-boundary-belongs)
10. [Loaders and actions — and why this project uses React Query instead](#10-loaders-and-actions--and-why-this-project-uses-react-query-instead)
11. [Scroll restoration and FOCUS management](#11-scroll-restoration-and-focus-management)
12. [Hash history vs browser history](#12-hash-history-vs-browser-history)
13. [The server rewrite rule — why deep links 404 on refresh](#13-the-server-rewrite-rule--why-deep-links-404-on-refresh)

---

## 1. What a client-side router actually is

### 🇬🇧 English

**Concept.** In a traditional website, clicking a link makes the browser throw the whole
document away, ask the server for a new HTML file, and rebuild everything from scratch. A
client-side router deletes that round-trip. It intercepts the click, calls
`history.pushState()` to change the URL in the address bar *without navigating*, and then
re-renders a different React component tree into the same DOM.

**Why.** Three reasons, in order of importance: (1) the app shell — header, cart badge,
auth state, the open WebSocket — survives the transition, so nothing is re-fetched or
re-initialised; (2) transitions are ~10ms instead of ~500ms; (3) you can animate between
views, which is impossible across a document unload.

**How it works internally.** Three browser primitives, and nothing else:

- `history.pushState(state, '', '/products')` — changes the URL and adds a history entry.
  Crucially, **it does not make a network request**. This is the whole trick.
- `history.replaceState(...)` — same, but overwrites the current entry instead of adding one.
- The `popstate` event — fires when the user presses Back or Forward. The router listens for
  it and re-renders to match the new URL.

React Router wraps these in a `history` object, keeps the current `location` in React state,
and pushes it down through context. `<Link to="/x">` renders a real `<a href="/x">` (so
middle-click, Ctrl+click and "copy link address" still work) but calls `preventDefault()` on
a plain left-click and does the pushState instead.

**The cost, which you must be able to name.** The server no longer sees the navigation. It
does not know the user is on `/products/blue-lamp`. That has consequences for SEO, for the
first paint (nothing is rendered until the JS bundle downloads and executes), and — the one
that bites in production — for **refreshing a deep link**. See §13.

### 🇮🇳 हिंदी

**Concept.** Normal website mein jab aap link click karte ho, browser poora document phenk
deta hai, server se naya HTML maangta hai, aur sab kuch dobara banata hai. Client-side router
is round-trip ko khatam kar deta hai. Woh click ko intercept karta hai, `history.pushState()`
se address bar ka URL badalta hai — **bina navigate kiye** — aur usi DOM mein ek alag React
component tree render kar deta hai.

**Why.** Teen wajah: (1) app ka shell — header, cart badge, auth state, khula hua WebSocket —
transition ke baad bhi zinda rehta hai, isliye kuch bhi dobara fetch ya initialise nahi hota;
(2) transition 500ms ki jagah 10ms mein hoti hai; (3) views ke beech animation possible hai,
jo document unload ke across kabhi nahi ho sakta.

**Andar kaise chalta hai.** Sirf teen browser primitives:

- `history.pushState(state, '', '/products')` — URL badal deta hai aur history entry add karta
  hai. Sabse important baat: **network request nahi bhejta**. Yahi poora jaadu hai.
- `history.replaceState(...)` — wahi cheez, lekin nayi entry add karne ki jagah current entry
  ko overwrite kar deta hai.
- `popstate` event — jab user Back/Forward dabata hai tab fire hota hai. Router isko sunta hai
  aur naye URL ke hisaab se re-render kar deta hai.

React Router in teeno ko ek `history` object mein wrap karta hai, current `location` ko React
state mein rakhta hai, aur context ke through neeche bhejta hai. `<Link to="/x">` asli
`<a href="/x">` hi render karta hai (taaki middle-click, Ctrl+click aur "copy link address"
kaam karte rahein), par simple left-click par `preventDefault()` karke pushState kar deta hai.

**Cost, jo aapko bolna aana chahiye.** Server ko ab navigation dikhta hi nahi. Usko pata hi
nahi ki user `/products/blue-lamp` par hai. Iska asar SEO par padta hai, first paint par padta
hai (JS bundle download aur execute hone tak kuch render nahi hota), aur — jo production mein
sach mein kaatta hai — **deep link refresh karne par**. Dekhiye §13.

---

## 2. `createBrowserRouter` and the route object

### 🇬🇧 English

**Concept.** React Router v6.4+ (and v7) has two APIs. The old one is JSX-declarative
(`<BrowserRouter><Routes><Route .../></Routes></BrowserRouter>`). The new one is a **data
router**: you describe your routes as a plain array of objects and hand it to
`createBrowserRouter`, which returns a router object you render with `<RouterProvider>`.

**Why the object form matters.** Because the router can now *see the whole route tree before
rendering anything*. That is what unlocks loaders, actions, `errorElement`, and the ability to
start fetching data for a route in parallel with downloading its code. With the JSX form,
routes are discovered during render, so the router cannot know what `/products/42` needs until
it has already rendered its way there.

**How it works internally.** `createBrowserRouter` builds a **ranked** route tree. Matching is
not "first one wins" — React Router scores every route by specificity (static segments beat
dynamic segments, dynamic segments beat splats) and picks the best match. That is why
`{ path: '*' }` at the end of the array still loses to `{ path: 'products' }`; it would lose
even if you put it first. Keeping it last is for the *reader*, not the matcher.

**Syntax.**

```tsx
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: 'products/:slug', element: <ProductDetail /> },
]);

<RouterProvider router={router} />;
```

**This project.** `src/app/router.tsx:121` — one `createBrowserRouter` call, one exported
`router`, mounted once in `src/main.tsx`. Note the comment at `src/app/router.tsx:171`, which
says exactly this: the catch-all is last for readability, not for correctness.

### 🇮🇳 हिंदी

**Concept.** React Router v6.4+ (aur v7) mein do API hain. Purani JSX-declarative hai
(`<BrowserRouter><Routes><Route/></Routes></BrowserRouter>`). Nayi **data router** hai: aap
routes ko ek plain array of objects ki tarah likhte ho aur `createBrowserRouter` ko de dete ho,
jo ek router object return karta hai — usko `<RouterProvider>` se render karte ho.

**Object form kyun matter karta hai.** Kyunki ab router **kuch bhi render karne se pehle poora
route tree dekh sakta hai**. Yahi cheez loaders, actions, `errorElement` unlock karti hai — aur
yeh bhi ki route ka data fetch karna aur uska code download karna dono parallel mein shuru ho
jaayein. JSX form mein routes render ke dauraan discover hote hain, isliye router ko pata hi
nahi chalta ki `/products/42` ko kya chahiye, jab tak woh wahan render karke pahunch na jaaye.

**Andar kaise.** `createBrowserRouter` ek **ranked** route tree banata hai. Matching "pehla
match jeetega" wali nahi hai — React Router har route ko specificity se score karta hai (static
segment > dynamic segment > splat) aur best match chunta hai. Isliye array ke aakhir mein
`{ path: '*' }` rakha ho tab bhi `{ path: 'products' }` se haar jaata hai — pehle rakh do tab
bhi haarega. Usko last mein rakhna **padhne wale** ke liye hai, matcher ke liye nahi.

**Is project mein.** `src/app/router.tsx:121` — ek hi `createBrowserRouter` call, ek exported
`router`, jo `src/main.tsx` mein ek baar mount hota hai. `src/app/router.tsx:171` ka comment
bilkul yahi baat kehta hai: catch-all last mein readability ke liye hai, correctness ke liye
nahi.

---

### Interview questions — §2

**Basic — "What's the difference between `BrowserRouter` and `createBrowserRouter`?"**
> `BrowserRouter` is the JSX/declarative API; routes are discovered as you render. `createBrowserRouter` is the data-router API: the full route tree is known upfront, which is what enables `loader`, `action`, `errorElement`, and parallel code + data fetching. New apps should use `createBrowserRouter`.

**Intermediate — "If I put my `*` catch-all route first, does it swallow everything?"**
> No. React Router ranks routes by specificity rather than declaration order, so a static path like `products` always outranks a splat. Express does the opposite — it *is* first-match-wins, which is why `server/src/modules/products/product.routes.ts:68` must declare `GET /:slug` last, after `/:id/related` and the admin writes.

**Advanced — "Why does the data-router API let you avoid request waterfalls that the JSX API cannot?"**
> Because the route tree (and therefore each route's `loader`) is known before render. React Router can fire the loader for `/products/42` *at the same time* as it fetches that route's lazy JS chunk. With the JSX API, the component must render before its `useEffect` fires the fetch — so code download and data fetch are strictly sequential: a waterfall.

---

## 3. Nested routes, layout routes and `<Outlet/>`

### 🇬🇧 English

**Concept.** Routes nest. A parent route's `element` renders, and wherever it puts `<Outlet/>`,
the matched child renders. A **layout route** is a route with no `path` at all — it exists
purely to wrap its children in shared UI or shared behaviour.

**Why.** A real app has chrome that must not remount: a header, a footer, a cart drawer with
open/closed state. If every page rendered its own header, then (a) the header's state would be
destroyed on every navigation, and (b) you would repeat the layout in twenty files and one of
them would drift.

**How it works internally.** Matching produces an *array* of matches — the branch of the tree
from root to leaf. The router renders them as nested elements: match[0]'s element, with
match[1]'s element supplied to its `<Outlet/>`, and so on. `<Outlet/>` is literally a context
read: "render whatever the next match in my branch is".

**Syntax.**

```tsx
{
  element: <AppLayout />,          // no `path` -> a LAYOUT route
  children: [
    { index: true, element: <Home /> },   // matches the parent's exact path
    { path: 'cart', element: <Cart /> },
  ],
}
```

**Real-world example.** An admin console: `/admin`, `/admin/products`, `/admin/orders` all
share a sidebar. One layout route renders the sidebar + `<Outlet/>`; switching pages swaps only
the outlet's contents, so the sidebar's scroll position and expanded sections survive.

**This project.** `src/app/router.tsx:122-128` — the outermost layout route is `<AppLayout/>`
(`src/components/layout/AppLayout.tsx`), which renders `<Header/>`, `<Footer/>`, the
`<CartDrawer/>` and an `<ErrorBoundary>` around `<Outlet/>`. The cart drawer is mounted **once
here** (`AppLayout.tsx:76`) precisely so its open/closed state survives navigation. Inside it
sits a *second* layout route, `<SuspenseOutlet/>` (`router.tsx:113`), and inside *that* the
guard layout routes. Three levels of layout, none of which own a path.

### 🇮🇳 हिंदी

**Concept.** Routes nest hote hain. Parent route ka `element` render hota hai, aur jahan woh
`<Outlet/>` rakhta hai wahan matched child render ho jaata hai. **Layout route** woh route hai
jiska `path` hota hi nahi — woh sirf apne children ko common UI ya common behaviour mein wrap
karne ke liye exist karta hai.

**Why.** Asli app mein aisa chrome hota hai jo remount nahi hona chahiye: header, footer, cart
drawer jiska open/closed state hai. Agar har page apna header khud render kare to (a) har
navigation par header ka state mar jaayega, aur (b) aap layout ko bees files mein repeat karoge
aur unmein se ek din koi ek drift kar jaayegi.

**Andar kaise.** Matching ek *array* of matches deti hai — root se leaf tak ki branch. Router
unko nested elements ki tarah render karta hai: match[0] ka element, jiske `<Outlet/>` mein
match[1] ka element, aur aage isi tarah. `<Outlet/>` asal mein ek context read hai: "meri branch
ka agla match jo bhi hai, use render kar do".

**Is project mein.** `src/app/router.tsx:122-128` — sabse bahar wala layout route `<AppLayout/>`
hai (`src/components/layout/AppLayout.tsx`), jo `<Header/>`, `<Footer/>`, `<CartDrawer/>` aur
`<Outlet/>` ke around ek `<ErrorBoundary>` render karta hai. Cart drawer **sirf yahan ek baar**
mount hota hai (`AppLayout.tsx:76`) — theek isiliye ki uska open/closed state navigation ke baad
bhi bacha rahe. Uske andar ek *doosra* layout route hai, `<SuspenseOutlet/>` (`router.tsx:113`),
aur *uske* andar guard layout routes. Teen level ke layout, aur kisi ka bhi apna path nahi.

---

### Interview questions — §3

**Basic — "What is `<Outlet/>`?"**
> The placeholder in a parent route's element where the matched child route renders. Without it, children of a layout route match but never appear on screen — a genuinely confusing "my route works but shows nothing" bug.

**Intermediate — "Why would you use a pathless layout route rather than repeating the layout in each page?"**
> Because a layout route's element does not remount between sibling navigations. Shared state (an open drawer, a scroll position in a sidebar, an active WebSocket) survives. Repeating the layout inside each page remounts it on every navigation and throws all of that away — plus it duplicates code that will drift.

**Advanced — "You have a modal that must stay open across a navigation. How does routing help?"**
> Two options. Mount it in a layout route above the routes that navigate under it — that is what this project does with `<CartDrawer/>` at `AppLayout.tsx:76`. Or, for a modal that *is* a route (an image lightbox with its own URL), use the location-state trick: pass `state={{ backgroundLocation: location }}` on the `<Link>`, and render `<Routes location={backgroundLocation}>` for the page plus a second `<Routes>` for the modal. The URL is shareable, and a hard refresh on it renders the full page instead of a modal floating over nothing.

---

## 4. Dynamic params (`:slug`, `:id`)

### 🇬🇧 English

**Concept.** A path segment prefixed with `:` is a parameter. `products/:slug` matches
`/products/blue-lamp` and gives you `{ slug: 'blue-lamp' }` from `useParams()`.

**Why a slug and not an id.** `/products/42` tells a human nothing and a search engine less.
`/products/blue-ceramic-table-lamp` is readable, shareable, and ranks. The cost is that a slug
can change (someone renames the product) — which is why a real store keeps the old slug alive as
a 301 redirect. This project calls that out honestly in
`server/src/modules/products/product.service.ts` (the `updateProduct` comment: retitling
regenerates the slug and would break existing links without a 301).

**How it works internally.** The matcher compiles each route path into a regex with capture
groups and stores the param names. `useParams()` reads the matched params off route context.
**Every param is a `string`** — always. `useParams().id` on `/orders/12` is the string `"12"`,
not the number. Passing that straight into a function expecting a number is one of the most
common TypeScript-lies-to-you bugs in a React codebase.

**Syntax.**

```tsx
{ path: 'orders/:id', element: <OrderDetail /> }

function OrderDetail() {
  const { id } = useParams();          // string | undefined
  const orderId = Number(id);          // parse at the boundary
  if (!Number.isInteger(orderId)) return <NotFound />;
  // ...
}
```

**This project.** `src/app/router.tsx:135` (`products/:slug`), `:138` (`concepts/:patternId`),
`:155` (`orders/:id`). On the server the same lesson is enforced with a schema:
`server/src/modules/products/product.schema.ts:58` uses `z.coerce.number().int().positive()`
for the `id` param, with the comment "Path params are strings; every service below expects a
real number."

### 🇮🇳 हिंदी

**Concept.** `:` se shuru hone wala path segment ek parameter hai. `products/:slug`
`/products/blue-lamp` se match karega aur `useParams()` se `{ slug: 'blue-lamp' }` milega.

**Slug kyun, id kyun nahi.** `/products/42` na insaan ko kuch batata hai na search engine ko.
`/products/blue-ceramic-table-lamp` padhne layak hai, share karne layak hai, aur rank karta hai.
Cost yeh hai ki slug badal sakta hai (koi product ka naam badal de) — isliye asli store purana
slug 301 redirect ki tarah zinda rakhta hai. Yeh project is baat ko imaandari se likhta hai
`server/src/modules/products/product.service.ts` ke `updateProduct` comment mein.

**Andar kaise.** Matcher har route path ko capture groups wale regex mein compile karta hai aur
param naam yaad rakhta hai. `useParams()` route context se params padh leta hai. **Har param
`string` hota hai** — hamesha. `/orders/12` par `useParams().id` string `"12"` hai, number nahi.
Usko seedha kisi number-expecting function mein daal dena React codebase ki sabse common
"TypeScript ne jhooth bola" bug hai.

**Is project mein.** `src/app/router.tsx:135`, `:138`, `:155`. Server par yahi sabak schema se
enforce hota hai: `server/src/modules/products/product.schema.ts:58` mein
`z.coerce.number().int().positive()`.

---

### Common mistake — trusting the param's type

```tsx
// ❌ BROKEN — `id` is a string. `keys.orders.detail("12")` and
// `keys.orders.detail(12)` are TWO DIFFERENT React Query cache entries.
function OrderDetail() {
  const { id } = useParams();
  const { data } = useQuery({ queryKey: keys.orders.detail(id as any) });
}

// ✅ FIXED — parse and validate at the boundary, exactly once.
function OrderDetail() {
  const { id } = useParams();
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) return <NotFoundPage />;
  const { data } = useQuery({ queryKey: keys.orders.detail(orderId), /* ... */ });
}
```

React Query hashes query keys structurally, so `["orders","detail","12"]` and
`["orders","detail",12]` are different caches. One will always miss.

---

## 5. `useNavigate` vs `<Navigate/>` — and `replace`, the back-button trap

### 🇬🇧 English

**Concept.** Two ways to navigate programmatically:

- `<Navigate to="/login" replace />` — a **component**. It navigates as a side effect of being
  rendered. Use it when the decision is made *during render*: "this user isn't allowed here".
- `useNavigate()` — a **function**. Use it inside an event handler or after an async action:
  "the form submitted successfully, now go to the order page".

**The rule.** If the navigation is a *consequence of the current state*, render `<Navigate/>`.
If it is a *consequence of an event*, call `navigate()`. Never do
`useEffect(() => { if (!user) navigate('/login') })` — the effect runs *after* the render
commits, so you paint one frame of the protected content before redirecting. On a fast machine
that is a flicker; on a slow one it is a visible leak of a page the user was not allowed to see.

**`replace` — and the trap it prevents.** By default, navigating **pushes** a new history entry.
`replace: true` **overwrites** the current one instead. This matters enormously on a login
redirect, and the failure mode is a trap the user cannot escape:

1. User is on `/checkout`. Not logged in. Guard pushes `/login`.
   History: `[..., /checkout, /login]`
2. User logs in. Code pushes `/checkout`.
   History: `[..., /checkout, /login, /checkout]`
3. User presses **Back** → lands on `/login`. But they are logged in now, so the guest guard
   bounces them **forward** to `/checkout`… which is where Back was supposed to take them *from*.
   They press Back again. Same thing. **The Back button is broken.**

With `replace` on both hops, `/login` never enters the history stack at all, and Back from
`/checkout` goes to wherever the user genuinely came from.

**This project.**
- `src/components/common/ProtectedRoute.tsx:43` — `<Navigate to="/login" replace state={{ from: location }} />`. Both details: `replace` kills the loop, `state.from` remembers the destination.
- `src/features/auth/pages/LoginPage.tsx:51` — `navigate(from, { replace: true })` after a successful login, with the same reasoning spelled out in the comment.
- `src/features/auth/pages/LoginPage.tsx:43` — `<Navigate>` during render (not an effect) for the "already authenticated, don't show the form" case, so the form never flashes.
- `src/features/checkout/pages/CheckoutPage.tsx` — the auth and empty-cart guards are `<Navigate>` returns during render, with the comment: "A `<Navigate>` during render, not a `useEffect(() => navigate(...))`. The effect version renders the checkout form once — flashing protected content — before it redirects."

### 🇮🇳 हिंदी

**Concept.** Programmatically navigate karne ke do tareeke:

- `<Navigate to="/login" replace />` — ek **component**. Render hote hi side effect ki tarah
  navigate kar deta hai. Jab faisla *render ke dauraan* hota hai tab yeh use karo: "is user ko
  yahan aane ki ijaazat nahi hai".
- `useNavigate()` — ek **function**. Event handler mein ya async action ke baad use karo: "form
  submit ho gaya, ab order page par le chalo".

**Rule.** Agar navigation *current state ka nateeja* hai to `<Navigate/>` render karo. Agar
*event ka nateeja* hai to `navigate()` call karo. `useEffect(() => { if (!user) navigate('/login') })`
kabhi mat likho — effect render commit hone ke *baad* chalta hai, matlab protected content ka
ek frame paint ho chuka hota hai. Tez machine par yeh flicker hai; dheemi par yeh us page ka
dikh jaana hai jo user ko dekhna hi nahi tha.

**`replace` — aur woh trap jo yeh rokta hai.** Default mein navigate karna nayi history entry
**push** karta hai. `replace: true` current entry ko **overwrite** kar deta hai. Login redirect
par yeh bahut matter karta hai, aur failure mode aisa trap hai jisse user nikal hi nahi paata:

1. User `/checkout` par hai, logged in nahi. Guard `/login` push karta hai.
   History: `[..., /checkout, /login]`
2. User login karta hai. Code `/checkout` push karta hai.
   History: `[..., /checkout, /login, /checkout]`
3. User **Back** dabata hai → `/login` par aa gaya. Par ab woh logged in hai, to guest guard usko
   **aage** `/checkout` par bhej deta hai… wahi jagah jahan se Back dabaya tha. Phir Back. Phir
   wahi. **Back button toot gaya.**

Dono jagah `replace` lagane se `/login` history stack mein aata hi nahi, aur `/checkout` se Back
wahan jaata hai jahan se user asal mein aaya tha.

**Is project mein.** `ProtectedRoute.tsx:43`, `LoginPage.tsx:51` (`navigate(from, { replace: true })`),
`LoginPage.tsx:43` (render ke dauraan `<Navigate>`), aur `CheckoutPage.tsx` ke guards.

---

### Common mistake — the redirect-in-an-effect

```tsx
// ❌ BROKEN — renders the protected page for one frame, then redirects.
// A screenshot at the wrong moment shows the admin dashboard to a customer.
function AdminPage() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!isAdmin) navigate('/403');
  }, [isAdmin, navigate]);
  return <SecretDashboard />;   // <- rendered BEFORE the effect runs
}

// ✅ FIXED — the decision is part of the render, so nothing leaks.
function AdminPage() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/403" replace />;
  return <SecretDashboard />;
}
```

(And remember: neither version is *security*. See doc 08. The server is what stops the fetch.)

---

### Interview questions — §5

**Basic — "`useNavigate` or `<Navigate/>` — when do you use which?"**
> `<Navigate/>` when the redirect is a function of the current render state (a guard). `useNavigate()` when it is a reaction to an event (form submit, button click).

**Intermediate — "Why `replace: true` after a login?"**
> Otherwise `/login` stays on the history stack. The user presses Back, lands on the login page while authenticated, the guest guard bounces them forward again, and Back is now a loop they cannot escape. `replace` overwrites the entry so `/login` never exists in history.

**Advanced — "The user is deep-linked to `/checkout`, gets bounced to `/login`, and after logging in ends up on `/`. Users complain. Fix it."**
> The guard has to *remember* the destination. `ProtectedRoute.tsx:43` passes `state={{ from: location }}` on the `<Navigate>`; `LoginPage.tsx:25` reads `location.state.from.pathname` and navigates there on success. One caveat worth mentioning unprompted: never blindly `navigate(searchParams.get('next'))` from a query param — that is an **open redirect**, and an attacker can send `?next=https://evil.tld` in a phishing email. Validate that the target is a relative path on your own origin, or keep it in `location.state` (which an attacker cannot set from a link) as this project does.

---

## 6. Search params as state (`useSearchParams`)

### 🇬🇧 English

**Concept.** The query string is a state store. `useSearchParams()` gives you a
`[URLSearchParams, setSearchParams]` pair with exactly the ergonomics of `useState` — except
the state lives in the URL.

**Why — this is the answer worth being able to give cold.** Four reasons:

1. **Shareable.** `/products?q=lamp&category=lighting&sort=price_asc` *is* the state. Paste it in
   Slack and the recipient sees what you saw. With `useState`, the link is `/products` and the
   state is gone.
2. **Back/Forward actually work.** Users think of filtering as navigation — Back should undo the
   last filter. With URL state that is free: the history stack *is* the undo stack. With
   `useState`, Back leaves the page entirely, which is the single most-complained-about bug in
   filter UIs.
3. **Refresh survives.** F5, or a mobile browser evicting and restoring the tab, replays the URL.
4. **One source of truth.** The URL has to be updated anyway (see 1–3). If component state *also*
   exists, you now own two copies of one truth and have to sync them — which is where the
   `useEffect(() => setFilters(parse(search)), [search])` anti-pattern is born: an extra render,
   a frame of stale UI, and an infinite loop the first time somebody also writes the reverse
   effect.

**The cost, and it is real.** The URL is a **stringly-typed, untrusted store**. Anyone can
hand-edit `?minRating=banana` or `?page=-5`. Every read must go through a parser that validates
and falls back — never `Number(param)` straight into a query.

**How it works internally.** `setSearchParams` is just `navigate()` with a new search string. It
therefore participates in history exactly like any other navigation — which means you must decide
**push or replace** for each write. Pushing a history entry per typed character means twenty
presses of Back to escape one search.

**This project.** `src/features/products/hooks/useProductFilters.ts` is the whole pattern, and it
is worth reading top to bottom:

- `:80` — `const [searchParams, setSearchParams] = useSearchParams()`. There is **no**
  `useState<Filters>` in the file.
- `:64-73` — `parseNumber` / `parseSort`: the URL is untrusted input, so every read is validated
  with a fallback.
- `:116-129` — the filter object is `useMemo`'d **during render** from `searchParams`. Not an
  effect. The comment names the anti-pattern explicitly.
- `:142-166` — every setter funnels through one `update()` so **the page-reset rule cannot be
  forgotten**: you are on page 7 of 9, you tick a filter that narrows the results to 2 pages, the
  URL still says `page=7`, and the user sees "No products found" for a filter that matches 20
  items. The only setter that opts out is `setPage` itself (`:283`).
- `:216-231` — the search box keeps its raw keystrokes in local state and writes the **debounced**
  value to the URL with `{ replace: true }`. Explicit actions (ticking a category, changing page)
  *do* get a history entry; typing does not.
- `:240-245` — the reverse sync (Back button changed the URL, so the input must catch up) is done
  **during render** via the `useState`-in-render pattern, not an effect, so there is no flash of
  the stale search term.

### 🇮🇳 हिंदी

**Concept.** Query string ek state store hai. `useSearchParams()` aapko
`[URLSearchParams, setSearchParams]` deta hai — ergonomics bilkul `useState` jaisi, bas state URL
mein rehti hai.

**Why — yeh jawaab bina soche aana chahiye.** Chaar wajah:

1. **Shareable.** `/products?q=lamp&category=lighting&sort=price_asc` hi state hai. Slack mein
   paste karo, saamne wale ko wahi dikhega. `useState` ke saath link `/products` hota aur state
   gaayab.
2. **Back/Forward sach mein kaam karte hain.** User ke dimaag mein filter lagana ek navigation
   hai — Back ko last filter undo karna chahiye. URL state ke saath yeh muft mein milta hai:
   browser ka history stack hi undo stack hai. `useState` ke saath Back poore page se bahar le
   jaata hai — filter UI ki sabse zyada complain ki jaane wali bug.
3. **Refresh bach jaata hai.** F5, ya mobile browser tab ko evict karke restore kare — URL wapas
   chal jaata hai.
4. **Ek source of truth.** URL to update karna hi padega (upar 1–3). Agar component state **bhi**
   ho, to ab ek hi sach ki do copy hain jinko sync karna padega — aur yahin se
   `useEffect(() => setFilters(parse(search)), [search])` wala anti-pattern paida hota hai:
   ek extra render, ek stale frame, aur pehli baar jab koi ulta effect bhi likh dega — infinite loop.

**Cost, aur yeh asli hai.** URL ek **stringly-typed, untrusted store** hai. Koi bhi
`?minRating=banana` ya `?page=-5` likh sakta hai. Har read ek parser se guzarna chahiye jo
validate kare aur fallback de — kabhi bhi `Number(param)` seedha query mein mat daalo.

**Is project mein.** `src/features/products/hooks/useProductFilters.ts` poora pattern hai:
`:80` (koi `useState<Filters>` nahi), `:64-73` (untrusted URL ke parsers), `:116-129` (filters
render ke dauraan `useMemo` se derive — effect se nahi), `:142-166` (har setter ek hi `update()`
se guzarta hai taaki **page-reset rule bhoola na jaaye**), `:216-231` (typing debounced +
`replace: true`, taaki har akshar ek history entry na banaye), `:240-245` (Back se URL badla to
input render ke dauraan sync hota hai, effect se nahi — isliye purana search term flash nahi hota).

---

### Common mistake — pushing a history entry per keystroke

```tsx
// ❌ BROKEN — typing "lamp" leaves 4 history entries. The user presses Back
// expecting to leave the page and instead watches their own search un-type itself.
onChange={(e) => setSearchParams({ q: e.target.value })}

// ✅ FIXED — debounce the write, and REPLACE rather than push.
// Explicit actions (category, page) still push; typing does not.
useEffect(() => {
  if (debouncedQ === urlQRef.current) return;
  update((params) => setParam(params, 'q', debouncedQ.trim()), { replace: true });
}, [debouncedQ, update, setParam]);
// -> src/features/products/hooks/useProductFilters.ts:229
```

---

### Interview questions — §6

**Basic — "When would you put state in the URL instead of `useState`?"**
> Whenever the state describes *what the user is looking at* and they would reasonably expect to bookmark, share, refresh into, or Back out of it: filters, search, sort, pagination, the open tab. Not for ephemeral UI state (is a tooltip showing).

**Intermediate — "You changed a filter and the user sees an empty page. Why?"**
> The page number wasn't reset. They were on page 7; the new filter only has 2 pages; the URL still said `page=7`, so the server returned an empty slice. Every filter mutation must reset `page` — which is why `useProductFilters.ts:142` funnels *every* setter through one `update()` that deletes `page` by default, and only `setPage` opts out.

**Advanced — "Debounce the fetch or debounce the URL write?"**
> The URL write, and this is the one people get backwards. Debouncing inside the fetch layer only fixes the network. The URL would still churn (one history mutation per character), the React Query key would still churn (one cache entry, one gc'd object per character), and the grid would still re-render per keystroke. Debouncing at the *source* means every downstream consumer gets the benefit for free. Fix it at the highest layer where the problem exists. See the long comment at `useProductFilters.ts:184-214`, which also covers debounce vs throttle: "only the last value matters" → debounce; "I need a regular sample and it must not stall" → throttle.

---

## 7. Route guards: protected + guest-only, as layout routes

### 🇬🇧 English

**Concept.** A route guard is a layout route whose element decides whether to render
`<Outlet/>` or a `<Navigate/>`. Wrap a group of routes in it and every one of them inherits the
guard.

**Why as a layout route, and not an `if` in each page.** Because the `if` is a thing you can
forget — and you will forget it on exactly the page that matters. A guard route makes the
protection **structural**: to add an unprotected page under `<ProtectedRoute>`, you would have
to move it out of the array, which is a visible change in a code review.

**THE CRITICAL THIRD STATE.** Auth is not a boolean. On a hard refresh there is a moment where
we are still trading the httpOnly refresh cookie for an access token and **we simply do not know
yet** whether the user is logged in. If your guard treats "not yet known" as "not logged in", it
bounces a perfectly logged-in user to `/login` on every single page reload. **This is the most
common protected-route bug there is**, and it is the first thing a good interviewer probes.

```tsx
type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated' | 'submitting';
```

**How it works internally.** `<ProtectedRoute>` is a normal component. It reads auth from
context. Three branches, in this order:

```tsx
if (status === 'bootstrapping') return <FullPageSpinner />;   // don't know YET
if (!isAuthenticated)          return <Navigate to="/login" replace state={{ from: location }} />;
if (requireAdmin && !isAdmin)  return <Navigate to="/403" replace />;   // 403, not 401
return <Outlet />;
```

The 401-vs-403 distinction matters: an authenticated non-admin sent to `/login` is a UX dead end,
because logging in *again* cannot possibly grant them a role they do not have.

**And the thing that must be said out loud: THIS IS NOT SECURITY.** Everything here runs in the
user's browser, where they can edit it. The guard stops honest users from landing on a page that
would just 403 them. The actual protection is `authenticate` + `authorize('admin')` on the server
(`server/src/middleware/authorize.ts:30`). If your answer to "how do you protect an admin route"
stops at `<ProtectedRoute>`, that is the wrong answer. See doc 08.

**This project.**
- `src/components/common/ProtectedRoute.tsx:18` — `<ProtectedRoute requireAdmin?>`, with the bootstrapping branch at `:27` and the 403 branch at `:47`.
- `src/components/common/ProtectedRoute.tsx:61` — `<GuestOnlyRoute>`, the inverse: an already-authenticated user has no business seeing a login form, and letting them log in again while logged in reliably produces weird token states.
- `src/app/router.tsx:141-168` — three guard groups: guest-only (`/login`, `/register`), authenticated (`/checkout`, `/orders`, `/profile`), and admin (`/admin/*`).

### 🇮🇳 हिंदी

**Concept.** Route guard ek layout route hai jiska element decide karta hai ki `<Outlet/>`
render karna hai ya `<Navigate/>`. Routes ke group ko usme wrap kar do — sab par guard lag
jaayega.

**Layout route hi kyun, har page mein `if` kyun nahi.** Kyunki `if` bhoola ja sakta hai — aur
theek us page par bhoolega jo sabse zyada matter karta hai. Guard route protection ko
**structural** bana deta hai: `<ProtectedRoute>` ke neeche ek unprotected page daalne ke liye
aapko usko array se bahar nikalna padega, jo code review mein saaf dikhta hai.

**WOH TEESRA STATE, JO SABSE ZAROORI HAI.** Auth boolean nahi hai. Hard refresh par ek pal aisa
aata hai jab hum abhi bhi httpOnly refresh cookie ko access token se badal rahe hote hain aur
**humein abhi pata hi nahi** ki user logged in hai ya nahi. Agar aapka guard "abhi pata nahi" ko
"logged in nahi hai" maan le, to har page reload par woh ek bilkul logged-in user ko `/login`
par phenk dega. **Yeh protected-route ki sabse common bug hai**, aur achha interviewer sabse
pehle yahi kuredega.

**Aur woh baat jo zor se bolni chahiye: YEH SECURITY NAHI HAI.** Yeh sab user ke browser mein
chalta hai, jahan woh usko badal sakta hai. Guard sirf imaandar users ko us page par jaane se
rokta hai jahan waise bhi 403 milta. Asli protection server par `authenticate` + `authorize('admin')`
hai (`server/src/middleware/authorize.ts:30`). Agar "admin route kaise protect karoge" ka aapka
jawab `<ProtectedRoute>` par khatam ho jaata hai, to woh galat jawab hai. Doc 08 dekhiye.

**Is project mein.** `ProtectedRoute.tsx:18` (bootstrapping branch `:27`, 403 branch `:47`),
`ProtectedRoute.tsx:61` (`GuestOnlyRoute`), `router.tsx:141-168` (teen guard groups).

---

### Common mistake — the two-state auth guard

```tsx
// ❌ BROKEN — `isAuthenticated` is false for the ~200ms it takes to exchange the
// refresh cookie for an access token. Every F5 logs the user out.
function ProtectedRoute() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

// ✅ FIXED — three states. "Don't know yet" is not "no".
function ProtectedRoute() {
  const { isAuthenticated, status } = useAuth();
  const location = useLocation();
  if (status === 'bootstrapping') return <FullPageSpinner label="Restoring your session…" />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
// -> src/components/common/ProtectedRoute.tsx:18
```

---

### Interview questions — §7

**Basic — "How do you protect a route in React Router?"**
> A layout route whose element renders `<Outlet/>` when allowed and `<Navigate/>` when not. And immediately: it is a UX guard, not security — the server enforces the real one.

**Intermediate — "Why does the user get logged out every time they refresh?"**
> Because the guard treats the bootstrapping state as unauthenticated. The access token lives in memory (`src/lib/apiClient.ts:68`), so a refresh wipes it; the app has to POST `/auth/refresh` with the httpOnly cookie to get a new one (`src/context/AuthContext.tsx:146`). During that async window `isAuthenticated` is false but the truth is "unknown". The fix is a three-state status.

**Advanced — "An attacker deletes your `<ProtectedRoute>` in devtools and renders the admin dashboard. What happens?"**
> They see an empty admin dashboard, and that is all. Every request it makes goes to endpoints behind `authenticate` + `authorize('admin')` (`server/src/modules/products/product.routes.ts:43-66`), and their perfectly valid *customer* token fails the role check with a 403. The client-side guard was never the thing protecting the data — it was protecting the user from a frustrating page. The real question this tests is whether you understand that the browser is the *least* trusted part of the system.

---

## 8. 404 handling and the route error boundary

### 🇬🇧 English

**Concept.** Two different failures that people conflate:

- **404 — no route matched.** Handled by a `{ path: '*' }` route. This is not an error; it is a
  normal, expected outcome of a typo'd URL.
- **An error — a route matched but blew up.** A render threw, a lazy chunk failed to download, a
  loader rejected. Handled by `errorElement`.

**How `errorElement` works internally.** React Router catches errors thrown anywhere in the
routed subtree (rendering, loaders, actions) and renders the nearest ancestor route's
`errorElement` in place of that route's element. Inside it, `useRouteError()` gives you the thrown
value. `isRouteErrorResponse(error)` narrows it to a router-thrown Response (a 404 from a loader,
say) as opposed to a plain `Error`.

**The production failure everyone hits.** A user has your tab open. You deploy. The hashed chunk
filenames change. Their next navigation requests `/assets/CheckoutPage-a3f9.js`, which no longer
exists on the CDN. The dynamic `import()` rejects, `React.lazy` throws, and the user sees a blank
"Something went wrong". A generic error screen leaves them stuck; a **hard reload** fetches the new
`index.html` and fixes it instantly. So you detect that specific error and offer exactly that.

**This project.** `src/components/common/RouteErrorBoundary.tsx`:
- `:19-23` — sniffs for the chunk-load error by message (`Failed to fetch dynamically imported module`, `ChunkLoadError`) and swaps the copy to "A new version is available", with a Reload button.
- `:33` — `isRouteErrorResponse(error)` for router-thrown responses.
- `:49` — **the raw stack is rendered only under `import.meta.env.DEV`.** A stack trace in production leaks file paths and internal structure to an attacker. (The server does the same thing at `server/src/middleware/errorHandler.ts:141`.)
- `src/app/router.tsx:127` — `errorElement: <RouteErrorBoundary />` on the root layout route.
- `src/app/router.tsx:174` — `{ path: '*', element: <NotFoundPage /> }`.

There is also a *component* error boundary at `src/components/layout/AppLayout.tsx:44`, with the
detail most people miss: `resetKeys={[location.pathname]}`. Without it, a boundary that has caught
an error **stays latched** — the user navigates away and still sees the crash screen, on every
route, until a hard reload.

### 🇮🇳 हिंदी

**Concept.** Do alag failures jinko log gadd-madd kar dete hain:

- **404 — koi route match nahi hua.** `{ path: '*' }` route se handle hota hai. Yeh error nahi
  hai; galat URL type karne ka bilkul normal nateeja hai.
- **Error — route match hua par phat gaya.** Render ne throw kiya, lazy chunk download nahi hua,
  loader reject ho gaya. `errorElement` se handle hota hai.

**Production ki woh failure jo sabko milti hai.** User ka tab khula hai. Aap deploy karte ho.
Hashed chunk filenames badal jaate hain. Uski agli navigation `/assets/CheckoutPage-a3f9.js`
maangti hai, jo ab CDN par hai hi nahi. `import()` reject karta hai, `React.lazy` throw karta hai,
aur user ko khaali "Something went wrong" dikhta hai. Generic error screen usko phansa deti hai;
**hard reload** naya `index.html` le aata hai aur turant theek kar deta hai. Isliye us specific
error ko pehchano aur bilkul wahi option do.

**Is project mein.** `RouteErrorBoundary.tsx:19-23` (chunk error detect karke "A new version is
available" + Reload button), `:33` (`isRouteErrorResponse`), `:49` (**stack sirf DEV mein** —
production mein stack trace attacker ko file paths aur internal structure ka muft naksha de deta
hai; server bhi yahi karta hai `errorHandler.ts:141` par), `router.tsx:127` (`errorElement`),
`router.tsx:174` (404).

Ek *component* error boundary bhi hai `AppLayout.tsx:44` par, aur usme woh detail hai jo zyadatar
log bhool jaate hain: `resetKeys={[location.pathname]}`. Iske bina, error pakad chuka boundary
**latched reh jaata hai** — user kahin aur navigate kar leta hai par crash screen har route par
dikhti rehti hai, jab tak hard reload na ho.

---

### Interview questions — §8

**Basic — "How do you render a 404 page?"**
> `{ path: '*', element: <NotFoundPage /> }` as the last route. React Router ranks by specificity, so it only wins when nothing else matched.

**Intermediate — "Your error boundary caught an error, the user navigates away, and the error screen is still there. Why?"**
> Error boundaries latch. Once `hasError` is true they render the fallback until something resets them. `resetKeys={[location.pathname]}` (`AppLayout.tsx:45`) resets it on navigation — otherwise the app is bricked until a hard reload.

**Advanced — "Users report a white screen after every deploy. Diagnose."**
> Almost certainly a chunk-load error. Their tab is running the old `index.html`, which references hashed chunk filenames that the new deploy replaced. The next lazy route's `import()` 404s. Three fixes, in increasing order of goodness: (1) detect the error and offer a reload — `RouteErrorBoundary.tsx:19`; (2) keep old chunks on the CDN for a grace period after deploy; (3) both, plus a service worker or version-poll that tells the tab a new version exists and prompts a reload before the user hits it.

---

## 9. Lazy routes and where the Suspense boundary belongs

### 🇬🇧 English

**Concept.** `React.lazy(() => import('./Page'))` tells the bundler to emit that module as a
separate chunk, fetched only when the component first renders.

**Why.** Without it every user downloads, parses and executes the **entire app** before seeing
the home page — including the admin dashboard 99% of them will never open, and the checkout flow
they have not reached. Route-level code splitting is usually the single highest-leverage
performance change in a React app: biggest win, zero UX cost.

**How it works internally — and this is the part worth actually understanding.** `import()`
returns a promise. `lazy()` wraps it in a component that, while that promise is pending,
**throws the promise**. That throw is precisely the signal `<Suspense>` catches in order to show
its fallback; when the promise resolves, React retries the render. It is the same
throw-a-promise mechanism behind `use()` and Suspense-enabled data libraries. Once you know that,
Suspense stops being magic and becomes machinery.

**WHERE THE BOUNDARY GOES IS THE WHOLE GAME.**

- Put `<Suspense>` around the **entire app** (including the header) and every navigation blanks
  the chrome: the nav bar and cart badge vanish for 200ms and the app feels like it reloaded.
- Put it **around the route outlet, inside the layout**, and the shell stays perfectly stable
  while only the page content swaps. That is the difference between an app that feels like an SPA
  and one that feels like a website from 2009.

**How granular should you split?** Route boundaries first. Deeper splitting — a modal, a chart
library, a rich-text editor — pays off only for genuinely heavy, conditionally-rendered code.
Splitting a 2KB component adds a network round-trip to save nothing, and that trade-off is exactly
what an interviewer is probing.

**This project.** `src/app/router.tsx`:
- `:35` — `HomePage` is imported **eagerly**. It is the most likely first paint, so bundling it with the shell avoids a pointless shell→chunk waterfall on the most common entry point.
- `:37-101` — every other page is `lazy()`. The entire admin area is its own chunk; a customer never downloads a byte of it.
- `:113-119` — `SuspenseOutlet`: **one** `<Suspense fallback={<PageSkeleton/>}>` wrapping `<Outlet/>`, nested *inside* `<AppLayout/>` so the header and footer never blank.
- `vite.config.ts:34-39` — `manualChunks` splits React, React Query, Redux and the form libs into separate vendor chunks, so shipping a feature does not invalidate the cached vendor bundles for returning users.

### 🇮🇳 हिंदी

**Concept.** `React.lazy(() => import('./Page'))` bundler ko kehta hai ki us module ko alag chunk
banao, jo tab hi fetch ho jab component pehli baar render ho.

**Why.** Iske bina har user home page dekhne se pehle **poora app** download, parse aur execute
karta hai — us admin dashboard samet jo 99% log kabhi kholenge hi nahi, aur us checkout flow samet
jahan woh abhi pahunche hi nahi. Route-level code splitting aam taur par React app ka sabse
zyada faayda dene wala performance change hai: sabse bada faayda, zero UX cost.

**Andar kaise — aur yahi samajhne layak hissa hai.** `import()` ek promise deta hai. `lazy()` usko
ek component mein wrap karta hai jo, jab tak promise pending hai, **us promise ko throw kar deta
hai**. Wahi throw `<Suspense>` pakadta hai aur fallback dikhata hai; promise resolve hone par
React render dobara try karta hai. Yahi throw-a-promise mechanism `use()` aur Suspense-enabled data
libraries ke peeche bhi hai. Yeh pata chalte hi Suspense jaadu nahi, machinery ban jaata hai.

**BOUNDARY KAHAN RAKHNI HAI — YAHI POORA KHEL HAI.**

- `<Suspense>` ko **poore app** ke around (header samet) rakh do, to har navigation par chrome
  blank ho jaayega: nav bar aur cart badge 200ms ke liye gaayab, aur app aisa lagega jaise reload
  ho gaya ho.
- Usko **layout ke andar, route outlet ke around** rakho, to shell bilkul sthir rehta hai aur sirf
  page content badalta hai. Yahi farak hai SPA jaise lagne wale app aur 2009 ki website jaise
  lagne wale app mein.

**Is project mein.** `router.tsx:35` (`HomePage` eager — sabse common entry point par waterfall se
bachne ke liye), `:37-101` (baaki sab `lazy()`; poora admin area apna alag chunk — customer uska
ek byte bhi download nahi karta), `:113-119` (`SuspenseOutlet` — **ek** `<Suspense>` jo `<Outlet/>`
ko wrap karta hai, `<AppLayout/>` ke *andar*, taaki header/footer kabhi blank na ho),
`vite.config.ts:34-39` (`manualChunks` — vendor bundles cache mein bane rehte hain).

---

### Common mistake — the Suspense boundary at the top

```tsx
// ❌ BROKEN — the whole shell (header, cart badge, nav) unmounts on every
// navigation to a lazy route. The app "blinks" on every click.
<Suspense fallback={<FullPageSpinner />}>
  <RouterProvider router={router} />
</Suspense>

// ✅ FIXED — the boundary sits INSIDE the layout, around the outlet only.
function SuspenseOutlet() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Outlet />
    </Suspense>
  );
}
// -> src/app/router.tsx:113
```

---

### Interview questions — §9

**Basic — "What does `React.lazy` do?"**
> Turns a dynamic `import()` into a component. The module becomes its own bundle chunk, downloaded on first render, and the component suspends (throws the pending promise) until it arrives.

**Intermediate — "Where do you put the Suspense boundary and why?"**
> As low as you can while still covering the thing that suspends. Around the route outlet, not around the app — otherwise the persistent chrome unmounts on every navigation and the app flickers.

**Advanced — "What breaks in production with lazy routes, and how do you handle it?"**
> A chunk-load failure across a deploy: the user's open tab requests a hashed filename that no longer exists. It surfaces as a render-time throw, so it needs an error boundary that recognises it and offers a hard reload — `RouteErrorBoundary.tsx:19`. The secondary answer is *preloading*: `onMouseEnter` on a `<Link>` can call the same `import()` to warm the chunk before the click, which hides the download entirely on desktop.

---

### Performance considerations — §9

- Split at route boundaries first. Everything else is a rounding error by comparison.
- Keep the *first* route eager (`router.tsx:35`) — a lazy home page adds a round trip to your most common entry point for no benefit.
- Separate vendor chunks (`vite.config.ts:34`) so a feature deploy does not invalidate React in every returning user's cache.
- Preload on hover/focus for a genuinely instant feel: `<Link onMouseEnter={() => import('./CheckoutPage')}>`.
- Cap the depth. Every chunk is a request; HTTP/2 makes them cheap but not free, and a hundred 3KB chunks is worse than ten 30KB ones.

---

## 10. Loaders and actions — and why this project uses React Query instead

### 🇬🇧 English

**Concept.** The data router lets each route declare a `loader` (runs *before* the route renders,
and the route does not render until it resolves) and an `action` (runs on a form submission).
`useLoaderData()` reads the result. The big win is the **elimination of the render-then-fetch
waterfall**: React Router can fetch a route's data in parallel with downloading its code, so by
the time the component mounts, its data is already there — no `isLoading` spinner, no layout shift.

**So why does this project not use them?** An honest trade-off, and the interviewer will respect
you far more for stating it than for pretending loaders are strictly better:

| | Loaders/actions | React Query |
|---|---|---|
| Kills the render-then-fetch waterfall | ✅ | ❌ (unless you prefetch) |
| Caches across navigations | ❌ (refetches on every visit) | ✅ |
| Deduplicates concurrent identical requests | ❌ | ✅ |
| Background refetch / stale-while-revalidate | ❌ | ✅ |
| Optimistic updates with rollback | Manual | ✅ built in |
| Works in components that are not routes | ❌ | ✅ |
| Ties data-fetching to your router | Yes (coupling) | No |

An e-commerce catalogue is dominated by **cache** concerns, not by first-paint concerns: the user
pages through the grid, opens a product, presses Back, changes a filter, comes back to the same
filter. React Query's staleTime + `keepPreviousData` make all of those instant. A loader would
re-run the fetch on every one of those navigations.

**The nuance worth saying:** they compose. The mature setup is to use a `loader` that calls
`queryClient.ensureQueryData(...)` — the router kicks the fetch off early (no waterfall) and React
Query owns the cache (no refetch on Back). This project keeps it simpler and uses React Query
alone, with `staleTime` doing the heavy lifting (`src/lib/queryClient.ts:29`).

### 🇮🇳 हिंदी

**Concept.** Data router mein har route apna `loader` declare kar sakta hai (route render hone se
*pehle* chalta hai, aur jab tak resolve na ho route render hota hi nahi) aur `action` (form submit
par). `useLoaderData()` result padhta hai. Sabse bada faayda: **render-phir-fetch waterfall khatam**
— React Router route ka data aur uska code parallel mein la sakta hai, to component mount hote hi
data maujood hota hai: na spinner, na layout shift.

**To yeh project inko use kyun nahi karta?** Ek imaandar trade-off — aur interviewer aapko is baat
ka kahin zyada credit dega ki aapne trade-off naam se bataya, bajaye iske ki loaders ko har jagah
behtar bata diya:

E-commerce catalogue mein **cache** ki problem badi hai, first-paint ki nahi: user grid mein page
karta hai, product kholta hai, Back dabata hai, filter badalta hai, phir wahi filter par wapas aata
hai. React Query ka staleTime + `keepPreviousData` in sab ko instant bana dete hain. Loader in har
navigation par dobara fetch karega.

**Woh nuance jo bolna chahiye:** dono saath chal sakte hain. Perfect setup hai ek `loader` jo
`queryClient.ensureQueryData(...)` call kare — router fetch jaldi shuru kar deta hai (waterfall
khatam) aur React Query cache ka maalik rehta hai (Back par refetch nahi). Yeh project simple
rakhta hai: sirf React Query, aur `staleTime` mehnat karta hai (`src/lib/queryClient.ts:29`).

---

### Interview questions — §10

**Basic — "What is a route loader?"**
> A function on a route that fetches data before the route renders. `useLoaderData()` reads the result. It removes the fetch-in-`useEffect` waterfall.

**Intermediate — "Loaders or React Query?"**
> Loaders solve the *waterfall*; React Query solves the *cache*. If your app is mostly first-visit-and-leave (a marketing site, a dashboard you land on once), loaders are excellent. If users navigate back and forth over the same data (a catalogue, an inbox), you want a cache, and React Query is far ahead. This project chose React Query for exactly that reason — see `src/lib/queryClient.ts:21`, which spells out the server-state vs client-state split.

**Advanced — "Can you get both?"**
> Yes: `loader: () => queryClient.ensureQueryData(productsQuery(filters))`. The router starts the fetch as soon as the navigation begins — in parallel with the lazy chunk download — but the result lands in the React Query cache, so the component reads it with a normal `useQuery` and all the staleTime/invalidation machinery still applies. You get no waterfall *and* a cache. The cost is coupling your data layer to your router.

---

## 11. Scroll restoration and FOCUS management

### 🇬🇧 English

**Concept.** In a multi-page site, the browser handles two things for free on every navigation:
it **scrolls to the top** (and restores scroll on Back), and it **resets focus** to the top of the
document. In an SPA, nothing navigates — we just swap the DOM — so **both have to be
re-implemented**, and both are routinely forgotten.

**Scroll.** Without it, clicking a product on page 3 of the catalogue opens the product page
already scrolled halfway down. Users report this as "the page is broken".

**FOCUS — the accessibility point almost everyone misses.** This is the one that separates a
senior answer from a junior one, and hardly anyone brings it up unprompted.

When a sighted user clicks a link, the visual change *is* the feedback: the page looks different,
so they know something happened. A screen-reader user gets no such signal. Their focus stays
**exactly where it was** — on the link they just clicked, inside a nav that no longer describes the
page they are now on. The screen reader announces nothing. From their point of view, **the click
did nothing.** They will click it again.

The fix is to move focus to the new page's content region on every route change. Give `<main>` a
`tabIndex={-1}` (which makes it *programmatically* focusable without adding it to the tab order)
and `.focus()` it after navigation. That is the SPA equivalent of the browser's automatic focus
reset, and it also fixes a second problem: without it, a keyboard user who tabs after navigating
resumes from wherever they were in the *old* page's tab order.

**How it works internally.** `focus({ preventScroll: true })` — the `preventScroll` matters,
because focusing an element scrolls it into view by default, which would fight the `scrollTo(0)`
you just did.

**This project.** `src/components/layout/AppLayout.tsx:26-33`:

```tsx
useEffect(() => {
  window.scrollTo({ top: 0, behavior: 'instant' });
  const main = document.getElementById('main-content');
  main?.focus({ preventScroll: true });
}, [location.pathname]);
```

and the target at `:68`: `<main id="main-content" tabIndex={-1} className="flex-1 outline-none">`.

Two companions:
- `src/components/layout/Header.tsx:65` — the **skip link** (`<a href="#main-content" className="skip-link">`), the first focusable element on the page, invisible until focused. A keyboard user can jump past the whole nav instead of tabbing through thirty links on every page. WCAG 2.4.1.
- React Router also ships `<ScrollRestoration/>` for the data router, which additionally restores the *previous* scroll position on a Back navigation — the thing a manual `scrollTo(0)` cannot do. This project's manual effect handles the forward case and the focus case; `<ScrollRestoration/>` is the drop-in upgrade for Back.

**A caveat on `outline: none`.** `<main>` has `outline-none` — which is fine *here*, because the
user did not tab to it, we moved focus there programmatically, and a focus ring around the whole
page body would be noise. Removing the outline from an element a user can *reach with Tab* is a
WCAG 2.4.7 failure. Know the difference.

### 🇮🇳 हिंदी

**Concept.** Multi-page site mein browser har navigation par do cheezein muft mein karta hai:
**top par scroll** (aur Back par purana scroll wapas), aur **focus reset** document ke top par.
SPA mein kuch navigate hota hi nahi — hum sirf DOM badalte hain — isliye **dono dobara banane
padte hain**, aur dono aksar bhool jaate hain.

**Scroll.** Iske bina, catalogue ke page 3 par product click karo to product page pehle se aadha
neeche scrolled khulta hai. User isko "page toot gaya hai" bolta hai.

**FOCUS — woh accessibility point jo lagbhag sab bhool jaate hain.** Yahi cheez senior jawab ko
junior se alag karti hai, aur shayad hi koi bina poochhe bataata hai.

Jab dekhne wala user link click karta hai, visual change hi feedback hai: page alag dikhta hai, to
usko pata chal jaata hai kuch hua. Screen-reader user ko yeh signal milta hi nahi. Uska focus
**wahin ka wahin** rehta hai — us link par jo usne abhi click kiya, us nav ke andar jo ab is page
ko describe hi nahi karta. Screen reader kuch announce nahi karta. Uske hisaab se **click ne kuch
kiya hi nahi.** Woh phir se click karega.

Fix yeh hai ki har route change par focus naye page ke content region par le jao. `<main>` ko
`tabIndex={-1}` do (jisse woh *programmatically* focusable ban jaata hai, par tab order mein nahi
aata) aur navigation ke baad `.focus()` karo. Yeh browser ke automatic focus reset ka SPA version
hai, aur ek doosri problem bhi theek karta hai: iske bina keyboard user navigate karne ke baad Tab
dabata hai to *purane* page ke tab order se aage badhta hai.

**Is project mein.** `src/components/layout/AppLayout.tsx:26-33` (scroll + focus, `preventScroll: true`
ke saath — kyunki focus karna element ko view mein scroll kar deta hai, jo abhi kiye gaye
`scrollTo(0)` se lad jaata), target `:68` par, aur skip link `Header.tsx:65` par.

---

### Common mistake — scrolling but not focusing

```tsx
// ❌ INCOMPLETE — sighted users are happy. Screen-reader users have no idea
// the page changed; their focus is still on the link in the nav.
useEffect(() => {
  window.scrollTo(0, 0);
}, [pathname]);

// ✅ FIXED — move focus to the new page's content region too.
useEffect(() => {
  window.scrollTo({ top: 0, behavior: 'instant' });
  document.getElementById('main-content')?.focus({ preventScroll: true });
}, [pathname]);
// -> src/components/layout/AppLayout.tsx:26
```

---

### Interview questions — §11

**Basic — "Why doesn't my SPA scroll to the top when I navigate?"**
> Because nothing navigated. `pushState` does not reset scroll. You have to do it yourself, or use React Router's `<ScrollRestoration/>`.

**Intermediate — "What is `<ScrollRestoration/>` and what does a manual `scrollTo(0)` not do?"**
> `<ScrollRestoration/>` also restores the *previous* scroll offset when the user presses Back — it stores positions keyed by location. A manual `scrollTo(0)` on every pathname change handles forward navigation but sends the user back to the top of a list they had scrolled halfway down, which is worse than doing nothing.

**Advanced — "What is the accessibility consequence of a client-side route change, and how do you fix it?" (the differentiator)**
> Focus does not move. A screen-reader user's focus stays on the link they activated, inside a nav belonging to the previous page, and nothing is announced — so they cannot tell the navigation happened. The fix is to move focus to the new page's main region: `tabIndex={-1}` on `<main>` and `.focus({ preventScroll: true })` in an effect keyed on `location.pathname` (`AppLayout.tsx:26`). The complementary approach is a visually-hidden `aria-live="polite"` region that announces the new page title. And ship a skip link (`Header.tsx:65`) so a keyboard user is not tabbing through the nav on every page.

---

## 12. Hash history vs browser history

### 🇬🇧 English

| | Browser history (`createBrowserRouter`) | Hash history (`createHashRouter`) |
|---|---|---|
| URL | `/products/lamp` | `/#/products/lamp` |
| Mechanism | `history.pushState` | `location.hash` + `hashchange` |
| Server sees the path? | Yes — so it must be configured (§13) | **No.** Everything after `#` is never sent to the server. |
| Needs a server rewrite rule? | **Yes** | No |
| SEO / social previews | Good | Poor — crawlers and link unfurlers see only `/` |
| Works on a dumb static host (S3 without config, `file://`) | No | Yes |

**When hash routing is the right answer:** you genuinely cannot configure the server. A GitHub
Pages site, an app embedded inside someone else's CMS, an Electron/`file://` build, a legacy
enterprise host nobody has access to. That is it. In every other case, browser history, and
configure the rewrite.

**A third option worth knowing:** `createMemoryRouter`, which keeps the history stack in memory and
never touches the URL. Useless in production; **essential in tests and Storybook**, where you must
not push onto the real browser history. This project uses `MemoryRouter` in
`.storybook/preview.tsx:30` for exactly that reason: "a story must not push onto the real browser
history, or clicking a link inside the preview iframe navigates the entire Storybook UI."

### 🇮🇳 हिंदी

Browser history (`createBrowserRouter`) asli URL deta hai (`/products/lamp`), `pushState` use karta
hai, server ko path dikhta hai — isliye server par rewrite rule chahiye (§13), aur SEO achha hai.
Hash history (`createHashRouter`) `/#/products/lamp` deta hai; `#` ke baad ka hissa browser server
ko bhejta hi nahi, isliye koi server config nahi chahiye — par SEO aur social previews khatam.

**Hash routing kab sahi jawab hai:** jab aap sach mein server configure kar hi nahi sakte — GitHub
Pages, kisi aur ke CMS ke andar embedded app, Electron/`file://` build, purana enterprise host
jiska access kisi ke paas nahi. Bas. Baaki har case mein browser history use karo aur rewrite rule
lagao.

**Teesra option:** `createMemoryRouter` — history stack memory mein rakhta hai, URL ko chhoota hi
nahi. Production mein bekaar; **tests aur Storybook mein zaroori**. Isi wajah se yeh project
`.storybook/preview.tsx:30` mein `MemoryRouter` use karta hai: story ko asli browser history par
push nahi karna chahiye, warna preview iframe ke andar link click karne se poora Storybook UI
navigate ho jaayega.

---

## 13. The server rewrite rule — why deep links 404 on refresh

### 🇬🇧 English

**The bug.** It works perfectly in dev. You deploy. Someone opens `https://shop.example.com/`,
clicks around to `/products/blue-lamp` — fine. Then they **press F5**, or paste that URL into a new
tab, or click it from an email. **404. The page cannot be found.**

**Why.** Client-side routing means the router only exists *once the JS has loaded*. But a refresh
is not a client-side navigation — it is a real HTTP `GET /products/blue-lamp` to your web server.
The server looks in the filesystem for a file at `products/blue-lamp`, finds nothing (your build
output is just `index.html` + `/assets/*.js`), and returns a 404. **The router never got a chance
to run.**

**The fix.** Tell the server: *for any request that is not a real file, serve `index.html`.* The
browser then loads the app, the router boots, reads `window.location.pathname`, and renders the
right route. This is called an **SPA fallback** or a **history-API fallback**.

**nginx:**

```nginx
location / {
  # Try the literal file, then the directory, then fall back to index.html.
  # `=404` is deliberately absent: nothing may 404 except a missing asset.
  try_files $uri $uri/ /index.html;
}

# Assets are content-hashed, so they can be cached forever…
location /assets/ {
  expires 1y;
  add_header Cache-Control "public, immutable";
}

# …but index.html must NEVER be cached, or users keep booting the old app
# (with its old chunk hashes) after a deploy. This is the other half of the
# chunk-load-error story in §8.
location = /index.html {
  add_header Cache-Control "no-cache";
}
```

**Apache** (`.htaccess`):

```apache
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]
```

**Express** (if you serve the SPA from the same Node app):

```js
app.use(express.static('dist'));
// Everything the API did not handle, and that is not a real file, gets the app.
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
```

**Vite dev server** does this for you by default (`historyApiFallback`), which is precisely why the
bug is invisible until you deploy. `vercel.json`, `netlify.toml` and `_redirects` all have a
one-line version of the same rule.

**One ordering trap:** the fallback must come **after** your API routes, or `GET /api/products`
returns `index.html` and your fetch tries to `JSON.parse('<!doctype html>')` — which produces the
gloriously unhelpful `Unexpected token '<', "<!doctype "... is not valid JSON`. If you have ever
seen that error, this was the cause.

**This project.** In development, `vite.config.ts:20-28` proxies `/api` and `/uploads` to the Node
server on `:4000` and serves everything else from Vite (with the history fallback built in). The
comment there names the second reason for the proxy: it keeps the browser **same-origin**, so the
httpOnly refresh cookie is sent with no cross-site cookie restrictions — see doc 08.

### 🇮🇳 हिंदी

**Bug.** Dev mein sab perfect chalta hai. Aap deploy karte ho. Koi `https://shop.example.com/`
kholta hai, click karke `/products/blue-lamp` tak pahunchta hai — theek. Phir woh **F5 dabata hai**,
ya wahi URL naye tab mein paste karta hai, ya email se click karta hai. **404. Page nahi mila.**

**Kyun.** Client-side routing ka matlab hai router tab hi exist karta hai jab JS load ho chuka ho.
Par refresh client-side navigation hai hi nahi — woh ek asli HTTP `GET /products/blue-lamp` hai
aapke web server ko. Server filesystem mein `products/blue-lamp` naam ki file dhoondta hai, kuch
milta nahi (aapka build to sirf `index.html` + `/assets/*.js` hai), aur 404 de deta hai. **Router
ko chalne ka mauka hi nahi mila.**

**Fix.** Server ko batao: *jo request kisi asli file se match nahi karti, uske liye `index.html`
bhej do.* Browser app load karega, router boot hoga, `window.location.pathname` padhega, aur sahi
route render kar dega. Isko **SPA fallback** ya **history-API fallback** kehte hain. nginx mein
`try_files $uri $uri/ /index.html;`, Apache mein `RewriteCond`+`RewriteRule`, Express mein
`app.get('*', ...)`.

**Aur cache ka doosra aadha hissa:** `/assets/*` content-hashed hain, unko hamesha ke liye cache
karo; par `index.html` ko **kabhi cache mat karo**, warna deploy ke baad bhi users purana app boot
karte rahenge (purane chunk hashes ke saath) — yahi §8 wali chunk-load error ki jad hai.

**Ek ordering trap:** fallback aapke API routes ke **baad** aana chahiye, warna `GET /api/products`
`index.html` lauta dega aur aapka fetch `JSON.parse('<!doctype html>')` karne lagega — wahi mashhoor
`Unexpected token '<', "<!doctype "... is not valid JSON` error. Agar kabhi dekha ho, wajah yahi thi.

**Is project mein.** Dev mein `vite.config.ts:20-28` `/api` aur `/uploads` ko `:4000` par proxy
karta hai, baaki sab Vite serve karta hai (history fallback andar hi built-in hai). Wahan ka comment
proxy ki doosri wajah bhi bataata hai: browser **same-origin** rehta hai, isliye httpOnly refresh
cookie bina cross-site restrictions ke jaati hai — doc 08 dekhiye.

---

### Interview questions — §13

**Basic — "Why does my React app 404 when I refresh a nested route?"**
> Because a refresh is a real HTTP request to the server, and there is no file at that path. The server needs a rewrite rule that serves `index.html` for any unmatched, non-file request.

**Intermediate — "Write the nginx config."**
> `location / { try_files $uri $uri/ /index.html; }`. Plus: cache `/assets/*` (content-hashed) immutably for a year, and set `Cache-Control: no-cache` on `index.html` so a deploy actually reaches users.

**Advanced — "Your API and your SPA are served from the same Express app, and `GET /api/products` started returning HTML. What happened?"**
> The SPA catch-all (`app.get('*', ...)`) was registered before (or without excluding) the API router, so it swallows API paths and returns `index.html`. Express is first-match-wins. Mount the API routers first, then the static handler, then the catch-all — which is exactly the ordering discipline `server/src/app.ts` applies to its own middleware chain (routes at `:114`, 404 at `:122`, error handler last at `:126`).

---

## When to use / when not to — routing decisions at a glance

| Decision | Use it when | Don't when |
|---|---|---|
| `createBrowserRouter` | Always, for a new app | You cannot configure the server (→ hash router) |
| Layout route | Shared chrome or a shared guard across 2+ routes | A one-off wrapper for a single page |
| `<Navigate/>` | The redirect is a function of render state | You are reacting to an event (→ `useNavigate`) |
| `replace: true` | Login redirects, debounced search writes, any navigation the user should not be able to Back into | Explicit user navigations (a category click *should* be undoable with Back) |
| URL search params | Shareable / bookmarkable / Back-able state: filters, search, sort, page | Ephemeral UI state (tooltip open, hover) |
| Route guard component | Every authenticated area — as UX | As your only protection. Never. The server enforces it. |
| `React.lazy` on a route | Almost always — except the landing page | Tiny components; the round trip costs more than the bytes save |
| Loaders/actions | First-visit-dominated apps; or paired with `queryClient.ensureQueryData` | Cache-heavy apps where users navigate back and forth (→ React Query) |
| Hash router | Static host you cannot configure, Electron, `file://` | Anything with SEO or shareable links |
| `MemoryRouter` | Tests and Storybook | Production |

---

## Related docs

- **doc 08 — Auth & Security**: why the route guard is UX and where the real check lives.
- **doc 09 — Forms & API**: the React Query cache that made loaders unnecessary here.
- **doc 10 — Testing & a11y**: how to test a routed component, and the focus-management checks.
