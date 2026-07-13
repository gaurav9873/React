# 06 — State Management / स्टेट मैनेजमेंट

> Bilingual reference. Every concept appears in **English** and in **हिंदी**.
> Every example cites **real code from this repository**.
>
> **If you read one section, read §1.** The server-state vs client-state distinction is the single
> most important state-management idea of the last five years, and it dissolves most of the questions
> people actually argue about — including "Redux or Context?", whose honest answer is usually
> *"neither: that's server state."*

---

## Table of contents

1. [The central framing: SERVER state vs CLIENT state](#1-the-central-framing-server-state-vs-client-state)
2. [useState, useReducer, lifting state up](#2-usestate-usereducer-lifting-state-up)
3. [The URL as state](#3-the-url-as-state)
4. [Context API — what it is FOR and what it is NOT for](#4-context-api--what-it-is-for-and-what-it-is-not-for)
5. [Redux Toolkit](#5-redux-toolkit)
6. [React Query (TanStack Query)](#6-react-query-tanstack-query)
7. [Zustand / Jotai / MobX — a fair comparison](#7-zustand--jotai--mobx--a-fair-comparison)
8. [The decision table: where does this piece of state belong?](#8-the-decision-table-where-does-this-piece-of-state-belong)
9. [Interview questions with answers](#9-interview-questions-with-answers)

---

## 1. The central framing: SERVER state vs CLIENT state

### 🇬🇧 English

**Concept.** Not all state is the same kind of thing. There are **two fundamentally different
categories**, and treating them the same is the root cause of most bad React state architecture.

**SERVER state.** Data that **you do not own**. It lives in a database somewhere. Your app holds a
**cached copy** of it, and that copy can go stale **without your app doing anything** — because
another user, an admin, or a background job changed it.

Properties of server state, all of which are consequences of not owning it:
- It is **asynchronous** — every read is a network round trip.
- It can be **stale**, and you cannot know when, so you need **staleness rules**.
- It is **shared** between users, so it needs **background refetching** and **invalidation**.
- The same data is read from many places, so it needs **deduplication** and **caching**.
- Reads can **fail**, so it needs **retries**, error states, and loading states.

Examples in this app: products, categories, orders, the current user's profile, reviews.

**CLIENT state.** Data that **your app owns**. It is created in the browser, it is **synchronous**,
and it has **no server counterpart** (until you deliberately send it to one).

Properties:
- **Synchronous.** You set it, it's set.
- **Never stale.** There's nothing to be stale relative to — it *is* the truth.
- **Not shared.** It belongs to this browser tab.
- No loading state, no error state, no refetch, no cache invalidation.

Examples in this app: the cart, the theme, whether the drawer is open, the toast list, the search box's
raw input text.

**Why this distinction matters so much.** `src/lib/queryClient.ts:4` states the argument in full:

> *"Server state vs client state — the distinction that most React state-management questions are
> really about.*
>
> *SERVER state (products, orders, the user) is not owned by this app. It is a cached copy of something
> that lives in MySQL and can change without us knowing. It needs caching, deduplication, background
> refetching, and staleness rules. → **React Query.***
>
> *CLIENT state (the cart, the theme, whether the drawer is open) is owned by this app, is synchronous,
> and has no server counterpart until checkout. → **Redux Toolkit / Context** (see src/store,
> src/context).*
>
> ***Putting server state in Redux is the classic over-engineering mistake:** you end up hand-writing
> loading flags, error flags, cache invalidation and refetch logic that React Query already gives you.
> **Putting client state in React Query is equally wrong.***"

**What "putting server state in Redux" actually looks like** — and every Redux codebase written before
2021 looks like this:

```ts
// productsSlice.ts — 200 lines of what is, in effect, a bad cache.
interface ProductsState {
  items: Product[];
  isLoading: boolean;          // hand-written
  error: string | null;        // hand-written
  lastFetchedAt: number | null;// hand-written staleness
  currentPage: number;
  byId: Record<number, Product>;   // hand-written normalisation
}

export const fetchProducts = createAsyncThunk('products/fetch', async (query) => { /* ... */ });

// ...and then, by hand:
//  - deduplication (two components mounting → two identical requests? you write that)
//  - background refetch on window focus? you write that
//  - retry with backoff? you write that
//  - cache invalidation after a mutation? you write that
//  - garbage collection of unused data? you never write that, and it leaks
//  - keeping the previous page's data while the next loads? you write that
```

Every one of those bullets is a **line item React Query gives you for free**, tested, in ~5KB. Writing
them yourself is not "avoiding a dependency" — it is writing a worse version of the dependency, and
then maintaining it.

**The honest answer to "Redux or Context?"** — the question is usually a **category error**. The
interviewer names a piece of data ("the product list", "the user's orders") and asks where it should
live. The senior answer is:

> *"Neither. That's server state — it's a cached copy of something in the database that can change
> without us knowing. It goes in React Query, which gives me caching, deduplication, background
> refetching, retries and invalidation out of the box. Redux and Context are for **client** state, and
> they solve different problems from each other too — Context is a dependency-injection mechanism,
> Redux is a state container with selectors."*

**How this project splits it — and this is the whole architecture:**

| State | Where it lives | Why |
|---|---|---|
| Products, categories, reviews | **React Query** (`src/features/products/hooks/`) | Server state. Cached, refetched, invalidated. |
| Orders | **React Query** (`src/features/orders/hooks/`) | Server state. |
| The current user / auth | **Context** + a bit of server state (`src/context/AuthContext.tsx`) | Read everywhere, changes rarely. |
| **The cart** | **Redux** (`src/store/cartSlice.ts`) | **Client** state — it belongs to the browser until checkout turns it into a server-owned Order. |
| Theme | **Context** (`src/context/ThemeContext.tsx`) | Client, low-frequency, widely read. |
| Toasts | **Context**, split into two (`src/context/ToastContext.tsx`) | Client, ephemeral. |
| Catalogue filters | **The URL** (`src/features/products/hooks/useProductFilters.ts`) | Shareable, back/forward, survives refresh. |
| Drawer/nav open | **Redux `uiSlice`** (`src/store/uiSlice.ts`) | Client, app-wide, awkward to thread through props. |
| The raw search input text | **Local `useState`** (`useProductFilters.ts:215`) | Nobody else needs it; the *debounced* value goes in the URL. |

**Why the cart is in Redux and the products are not** — this is the question that tests whether you
actually understand the framing. `src/store/cartSlice.ts:4`:

> *"The cart is CLIENT state: it belongs to the browser until checkout turns it into a server-owned
> Order. That is why it lives in Redux and not in React Query."*

The cart:
- is created in the browser, by the user;
- has **no server representation** until `POST /orders`;
- is **synchronous** — adding an item is instant, with no loading state;
- can never be "stale", because it *is* the truth.

The products:
- live in MySQL;
- change when an admin edits them or someone buys the last one;
- are read by many components that must not each fire their own request;
- **can go stale while you're looking at them.**

Two completely different problems. Two completely different tools.

### 🇮🇳 हिंदी

**Concept.** हर state एक जैसी चीज़ नहीं होती। **दो बुनियादी रूप से अलग श्रेणियाँ** हैं, और दोनों को एक
जैसा समझना ही ज़्यादातर ख़राब React state architecture की जड़ है।

**SERVER state.** वो data जो **तुम्हारा नहीं है**। वो कहीं किसी database में रहता है। तुम्हारी app उसकी
**cached copy** रखती है, और वो copy **तुम्हारी app के कुछ किए बिना ही** बासी हो सकती है — क्योंकि किसी
और user ने, किसी admin ने, या किसी background job ने उसे बदल दिया।

Server state के गुण, और सब उसके "तुम्हारा न होने" से ही निकलते हैं:
- वो **asynchronous** है — हर read एक network round trip है।
- वो **बासी** हो सकता है, और तुम्हें पता नहीं चलेगा कब — तो **staleness के नियम** चाहिए।
- वो users के बीच **साझा** है — तो **background refetching** और **invalidation** चाहिए।
- वही data कई जगह से पढ़ा जाता है — तो **deduplication** और **caching** चाहिए।
- Reads **fail** हो सकती हैं — तो **retries**, error states, loading states चाहिए।

इस app में: products, categories, orders, user profile, reviews।

**CLIENT state.** वो data जो **तुम्हारी app का है**। वो browser में बना, **synchronous** है, और उसका
**server पर कोई जोड़ीदार नहीं** (जब तक तुम जान-बूझकर न भेजो)।

गुण: **Synchronous** (set किया, हो गया)। **कभी बासी नहीं** (जिसके सापेक्ष बासी हो, वो है ही नहीं — वही
सच है)। **साझा नहीं** (इसी tab का है)। न loading state, न error state, न refetch, न cache invalidation।

इस app में: cart, theme, drawer खुला है या नहीं, toast list, search box का कच्चा input text।

**ये फ़र्क़ इतना क्यों मायने रखता है।** `src/lib/queryClient.ts:4` पूरा तर्क रखता है: **server state को
Redux में डालना classic over-engineering ग़लती है** — तुम हाथ से loading flags, error flags, cache
invalidation और refetch logic लिखने लगते हो, जो React Query पहले से देता है। और **client state को React
Query में डालना उतना ही ग़लत है।**

**"Server state को Redux में डालना" असल में कैसा दिखता है** — और 2021 से पहले लिखा हर Redux codebase
ऐसा ही दिखता है: 200 lines की एक slice जो असल में एक **घटिया cache** है। उसमें तुम हाथ से लिखते हो:
deduplication (दो components mount हुए → दो एक जैसी requests? तुम लिखोगे), window focus पर background
refetch (तुम लिखोगे), backoff के साथ retry (तुम लिखोगे), mutation के बाद cache invalidation (तुम
लिखोगे), बेकार पड़े data की garbage collection (तुम कभी नहीं लिखोगे, और वो leak करेगा)…

इनमें से हर एक चीज़ **React Query मुफ़्त में, tested, ~5KB में** देता है। इन्हें ख़ुद लिखना "dependency
से बचना" नहीं है — वो उसी dependency का घटिया संस्करण लिखना और फिर उसे maintain करना है।

**"Redux या Context?" का ईमानदार जवाब** — ये सवाल आम तौर पर **श्रेणी की ग़लती** है। Interviewer एक data
का नाम लेता है ("product list", "user के orders") और पूछता है कि वो कहाँ रहे। Senior जवाब:

> *"दोनों में से कोई नहीं। वो server state है — database की किसी चीज़ की cached copy, जो हमारे जाने बिना
> बदल सकती है। वो React Query में जाएगी, जो caching, deduplication, background refetching, retries और
> invalidation सब box में देता है। Redux और Context **client** state के लिए हैं — और वो दोनों भी
> एक-दूसरे से अलग समस्याएँ हल करते हैं: Context एक dependency-injection mechanism है, Redux selectors
> वाला state container।"*

**Cart Redux में क्यों है और products क्यों नहीं** — यही सवाल जाँचता है कि तुमने framing सच में समझी है
या नहीं। `src/store/cartSlice.ts:4`: *"Cart CLIENT state है: वो browser का है जब तक checkout उसे
server-owned Order में न बदल दे। इसीलिए वो Redux में है, React Query में नहीं।"*

**Cart:** browser में, user ने बनाया; `POST /orders` तक उसका **server पर कोई रूप नहीं**;
**synchronous** — item जोड़ना तुरंत, कोई loading state नहीं; कभी "बासी" नहीं हो सकता, क्योंकि वही सच है।

**Products:** MySQL में रहते हैं; admin के edit करने या किसी के आख़िरी piece ख़रीद लेने पर बदल जाते हैं;
कई components पढ़ते हैं और सबका अपनी-अपनी request दागना ग़लत होगा; **तुम्हारे देखते-देखते बासी हो सकते
हैं।**

दो बिल्कुल अलग समस्याएँ। दो बिल्कुल अलग औज़ार।

---

### Broken vs fixed

#### ❌ BROKEN — server state in Redux

```ts
// productsSlice.ts
const productsSlice = createSlice({
  name: 'products',
  initialState: { items: [], isLoading: false, error: null } as ProductsState,
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (s) => { s.isLoading = true; s.error = null; })
      .addCase(fetchProducts.fulfilled, (s, a) => { s.isLoading = false; s.items = a.payload; })
      .addCase(fetchProducts.rejected, (s, a) => { s.isLoading = false; s.error = a.error.message ?? null; });
  },
});

// In the component:
useEffect(() => { dispatch(fetchProducts(query)); }, [dispatch, query]);
```

**Everything wrong with it:**
- Two components mounting → **two identical network requests**. No deduplication.
- Navigate away and back → **refetches from scratch**, with a spinner, for data you had 2 seconds ago.
  No cache.
- An admin edits a product → your list is wrong until a hard refresh. No background refetch.
- The request fails → no retry, unless you write one.
- The user leaves the page → the data sits in the store forever. No garbage collection.
- You wrote `isLoading` and `error` **by hand**, for every single resource, forever.

#### ✅ FIXED — `src/features/products/hooks/useProducts.ts:34`

```tsx
export function useProducts(query: ProductQuery) {
  const canonical = canonicalizeQuery(query);

  return useQuery({
    queryKey: keys.products.list(canonical),
    queryFn: ({ signal }) => fetchProducts(canonical, signal),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
```

Ten lines. You get: caching, deduplication, background refetch, retry with backoff, garbage collection,
request cancellation (`signal`), loading/error/success states, and previous-data-while-loading. All of
it, tested, for free.

#### ❌ ALSO BROKEN — client state in React Query

```tsx
// "The cart is data, so it goes in the cache, right?"
const { data: cart } = useQuery({ queryKey: ['cart'], queryFn: () => [] });
queryClient.setQueryData(['cart'], [...cart, newLine]);
// You are now using a CACHE as a STORE. It has staleTime, gcTime, and refetch semantics that make
// no sense for data that has no server. gcTime will eventually EVICT YOUR CART.
```

#### ✅ FIXED — Redux, because the cart is client state (`src/store/cartSlice.ts:37`)

### Performance considerations

- Server state in Redux means **every component that reads it re-renders on every fetch lifecycle
  transition**, and you've hand-rolled the loading flags that cause it.
- React Query **dedupes** identical in-flight requests automatically. Mount `useProducts(query)` in
  three components and one request goes out.
- `staleTime` (`src/lib/queryClient.ts:29`) is the single most impactful React Query setting. The
  default is `0`, meaning **every mount refetches** — *"which is why apps that 'feel slow' so often just
  need a staleTime."*

### When to use / when NOT to use

| React Query | Redux / Context / useState |
|---|---|
| It came from an API | It was created in the browser |
| It can change without you | It changes only when you change it |
| Multiple components read it and you don't want N requests | It's synchronous and local |
| You'd otherwise write `isLoading`/`error` by hand | There is no "loading" state to speak of |

**Blunt version:** if you are writing `isLoading` in a Redux slice in 2024, you are writing React Query
badly.

---

## 2. useState, useReducer, lifting state up

### 🇬🇧 English

**Concept.** Before you reach for any library: **most state belongs in a component.**

**`useState`** — one independent value. A boolean, a string, a number, a small object nobody else needs.

**`useReducer`** — multiple values that must change **together**, or must **never contradict each
other**. See `docs/04-design-patterns.md` §7 for the full treatment. The short version, from
`src/context/AuthContext.tsx:14`:

> *"With useState you would carry `user`, `isLoading`, `error` and `isBootstrapping` as four independent
> pieces of state — and nothing stops them from contradicting each other... A reducer makes the
> transitions explicit and the impossible states unreachable... That **'make illegal states
> unrepresentable'** argument is the answer interviewers are listening for when they ask 'when would you
> pick useReducer over useState?' — **not 'when state is complex'**."*

**Lifting state up** — when two sibling components need the same state, move it to their **closest
common ancestor** and pass it down as props. This is the React docs' answer and it is correct **as far
as it goes**.

**Where "lifting state up" goes wrong.** Lift it too far and you have created a performance problem: the
ancestor now re-renders on every change, and so does **every component below it** (see
`docs/05-performance.md` §1). The instinct then is to reach for Context, which is *also* wrong, because
Context has no selector and re-renders every consumer.

**The rule:** lift state to the **closest** common ancestor, and no higher. If the closest common
ancestor is the app root, that is a signal that the state is genuinely global — *or* that your component
tree is wrong and composition would fix it (`docs/04-design-patterns.md` §12).

**THE RULE THAT MATTERS MOST — derived state is not state.**

`src/pages/ConceptsPage.tsx:11`:

> *"Note what this page does NOT do: it does not keep a `filteredPatterns` array in state and sync it
> with a `useEffect` on every keystroke. That would be derived state stored in state — an extra render,
> a frame where the two disagree, and a whole class of bugs. The filtered list is simply COMPUTED during
> render from `query`, memoized so the work is skipped when an unrelated re-render happens. **'Can this
> be computed from existing state or props? Then it is not state'** is one of the most valuable rules in
> React, and one of the most commonly failed interview questions."*

And `src/features/products/hooks/useProductFilters.ts:106` names the anti-pattern explicitly:

> *"NOTE — this is the exact spot where people reach for useEffect:*
> ```
> const [filters, setFilters] = useState({});
> useEffect(() => setFilters(parse(searchParams)), [searchParams]);
> ```
> *Do not. It is derived state: it is a pure function of `searchParams`, which we already have during
> render. The effect version renders once with the OLD filters, commits, fires, sets state, and renders
> again — **a wasted render plus a visible frame of stale data**, all to compute something you could
> have computed on the line below. Derived values get **COMPUTED DURING RENDER**; only genuine side
> effects (see the URL write below) belong in an effect."*

This is, by a wide margin, the most common state-management bug in real React codebases.

**How this project uses each.**

- **`useState`** — `src/features/products/hooks/useProductFilters.ts:215`, for the raw search input:
  > *"The ONE piece of local state, and it earns its place. The input must feel instant — a controlled
  > input whose value only updates after a 300 ms debounce would drop characters and move the caret. So
  > the raw keystrokes live here, and only the SETTLED value is written to the URL."*
- **`useReducer`** — `src/context/AuthContext.tsx:100` (auth state machine) and
  `src/context/ToastContext.tsx:61` (the toast list).
- **Lifting state up** — `src/features/products/hooks/useAddToCart.ts:35` lifts the `cartQuantities`
  lookup into the parent and passes it down, *specifically to avoid 60 store subscriptions*.
- **Derived, not stored** — `src/features/products/hooks/useProductFilters.ts:115` (`query`),
  `:319` (`activeFilters`), `src/pages/ConceptsPage.tsx:35` (`grouped`). All `useMemo` over existing
  values. None in `useState`. None synced by an effect.

### 🇮🇳 हिंदी

**Concept.** किसी भी library को हाथ लगाने से पहले: **ज़्यादातर state component में ही रहनी चाहिए।**

**`useState`** — एक स्वतंत्र value। एक boolean, string, number, या छोटा object जिसकी किसी और को ज़रूरत नहीं।

**`useReducer`** — कई values जिन्हें **साथ** बदलना है, या जिन्हें **कभी एक-दूसरे का खंडन नहीं** करना
चाहिए। पूरा विवरण `docs/04-design-patterns.md` §7 में। छोटा जवाब (`AuthContext.tsx:14` से):
**"impossible states को unreachable बनाओ"** — यही वो जवाब है जो interviewer सुनना चाहता है, **न कि "जब
state complex हो"**।

**Lifting state up** — जब दो sibling components को एक ही state चाहिए, उसे उनके **सबसे नज़दीकी साझा
ancestor** में ले जाओ और props से नीचे भेजो। React docs का जवाब यही है और वो **जहाँ तक जाता है, सही है**।

**"Lifting state up" कहाँ ग़लत हो जाता है।** बहुत ऊपर उठा दिया, तो performance की समस्या बना दी: अब वो
ancestor हर बदलाव पर re-render होगा, और उसके **नीचे का हर component भी** (`docs/05-performance.md` §1)।
फिर instinct होता है Context उठाने का — और वो *भी* ग़लत है, क्योंकि Context में selector नहीं है और वो
हर consumer को re-render करता है।

**नियम:** state को **सबसे नज़दीकी** साझा ancestor तक उठाओ, उससे ऊपर नहीं। अगर सबसे नज़दीकी साझा ancestor
app का root निकले, तो या तो state सच में global है — *या* तुम्हारा component tree ग़लत है और composition
उसे ठीक कर देगा (`docs/04-design-patterns.md` §12)।

**सबसे ज़रूरी नियम — derived state, state नहीं होती।**

`ConceptsPage.tsx:11`: *"ये page क्या नहीं करता: वो `filteredPatterns` array को state में नहीं रखता और
हर keystroke पर `useEffect` से sync नहीं करता। वो derived state को state में रखना होता — एक फ़ालतू
render, एक frame जहाँ दोनों में मतभेद है, और bugs का पूरा वर्ग। Filtered list बस render के दौरान `query`
से **COMPUTE** होती है।* **"क्या ये मौजूदा state या props से निकाली जा सकती है? तो वो state नहीं है"** —
*ये React के सबसे क़ीमती नियमों में से एक है, और सबसे ज़्यादा fail होने वाले interview सवालों में से एक।"*

और `useProductFilters.ts:106` anti-pattern का नाम लेकर बताता है:

> *"यही वो जगह है जहाँ लोग `useEffect` उठा लेते हैं:*
> ```
> const [filters, setFilters] = useState({});
> useEffect(() => setFilters(parse(searchParams)), [searchParams]);
> ```
> *मत करो। ये derived state है: ये `searchParams` का pure function है, जो render के दौरान हमारे पास
> पहले से है। Effect वाला संस्करण एक बार **पुराने** filters के साथ render करता है, commit करता है, fire
> होता है, state set करता है, और दोबारा render करता है — **एक बर्बाद render और बासी data का एक दिखने
> वाला frame**, सिर्फ़ वो निकालने के लिए जो अगली line पर निकाला जा सकता था।"*

ये, काफ़ी बड़े अंतर से, असली React codebases का सबसे आम state-management bug है।

---

### Broken vs fixed

#### ❌ BROKEN — derived state in state, synced by an effect

```tsx
function ProductList({ products, query }: Props) {
  const [filtered, setFiltered] = useState<Product[]>([]);

  // 🔥 An extra render on every change, a frame of stale UI, and an infinite-loop bug waiting
  //    for the day someone also writes the reverse effect.
  useEffect(() => {
    setFiltered(products.filter((p) => p.title.includes(query)));
  }, [products, query]);

  return <Grid products={filtered} />;
}
```

The render sequence is: render with `filtered = []` → commit → effect fires → `setFiltered` → **render
again**. The user sees an empty grid for one frame, every single time.

#### ✅ FIXED — compute during render

```tsx
function ProductList({ products, query }: Props) {
  const filtered = products.filter((p) => p.title.includes(query));   // just... compute it
  return <Grid products={filtered} />;
}

// If the filter is genuinely expensive over a big list, memoize it — but it's still not STATE:
const filtered = useMemo(
  () => products.filter((p) => p.title.includes(query)),
  [products, query],
);
```

#### ❌ BROKEN — five useStates that can contradict

```tsx
const [user, setUser] = useState<User | null>(null);
const [isLoading, setIsLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
const [isBootstrapping, setIsBootstrapping] = useState(true);
// `isLoading: true` + a non-null `error` + a stale `user` is representable. An out-of-order
// response WILL produce it, and you will spend an afternoon on it.
```

#### ✅ FIXED — `src/context/AuthContext.tsx:50`

```tsx
type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated' | 'submitting';
interface AuthState { status: AuthStatus; user: User | null; error: string | null; }
// ONE status. Every action moves it deterministically. The bad combination is unrepresentable.
```

#### ❌ BROKEN — state lifted too high

```tsx
function App() {
  const [hoveredProductId, setHoveredProductId] = useState<number | null>(null);
  // 🔥 Hovering ONE card re-renders the ENTIRE app.
  return <Layout><Catalog onHover={setHoveredProductId} hovered={hoveredProductId} /></Layout>;
}
```

#### ✅ FIXED — move it down to the component that needs it

```tsx
function ProductCard({ product }: { product: Product }) {
  const [isHovered, setIsHovered] = useState(false);   // scoped to ONE card
  // ...
}
// Or better: use CSS `:hover` and have no state at all.
```

### Performance considerations

- State lives **where you put it**, and everything below it re-renders when it changes. **Put it as low
  as possible.** (`docs/05-performance.md` §1.)
- `useState` with a **lazy initialiser** (`useState(() => expensive())`) runs the initialiser once.
  `useState(expensive())` runs it **on every render** and throws the result away. `src/context/ThemeContext.tsx:45`:
  > *"The lazy initialiser form — `useState(() => ...)`, not `useState(readPreference())`. The latter
  > runs readPreference on EVERY render and throws the result away on all but the first. Here that is a
  > wasted localStorage read (a synchronous, main-thread call) per render. **This is the most common
  > useState mistake in real codebases.**"*
- `dispatch` from `useReducer` is **referentially stable** for the component's lifetime — safe to pass to
  memoized children and to omit from dep arrays. `useState` setters are stable too.
- A reducer that returns the **same reference** lets React bail out of the re-render entirely
  (`src/context/ToastContext.tsx:34`'s `default: return state`).

### When to use / when NOT to use

| `useState` | `useReducer` | Lift it up | Don't store it at all |
|---|---|---|---|
| One independent value | Multiple values that change together | Two siblings need it | It can be **computed** from existing state/props |
| A boolean, a string | Impossible states are a real risk | The closest common ancestor is nearby | It's in the URL |
| Nobody else needs it | You can name the **events** better than the setters | | It's on the server |

---

## 3. The URL as state

### 🇬🇧 English

**Concept.** The query string is a **state container** — a persistent, shareable, browser-managed one
that you get for free and that most React developers ignore.

`src/features/products/hooks/useProductFilters.ts:8` opens with the thesis:

> *"**THE URL IS THE STATE.** Every piece of catalogue state — search text, category, price band, rating
> floor, in-stock toggle, sort, page — lives in the query string. There is no `useState<Filters>` here,
> and that is the entire point."*

**Why — and this is "the answer worth being able to give cold"** (the file's phrase, and it lists four
reasons):

**1. SHAREABILITY.**
> *"`/catalog?q=lamp&category=lighting&sort=price_asc` **is** the state. A user can paste it into Slack,
> bookmark it, or send it to support, and the recipient sees exactly what they saw. With useState, the
> link is `/catalog` and the state is gone."*

**2. BACK/FORWARD ACTUALLY WORK.**
> *"Filtering is a navigation in the user's mental model — they expect Back to undo the last filter. With
> URL state that is free: **the browser's history stack IS the undo stack.** With useState, Back leaves
> the catalogue entirely, which is the single most-complained-about bug in filter UIs."*

**3. REFRESH / RESTORE SURVIVES.**
> *"F5, or a mobile browser evicting the tab and restoring it, replays the URL and the state comes back.
> useState does not survive a reload."*

**4. ONE SOURCE OF TRUTH — the real engineering argument.**
> *"The URL has to be updated anyway (see 1-3). If component state ALSO exists, you now own **two copies
> of the same truth** and have to keep them in sync, which is where the `useEffect(() => setFilters(
> parseUrl(search)), [search])` anti-pattern is born: an extra render on every change, a frame of stale
> UI, and an infinite-loop bug the first time someone also writes the reverse effect. **Deriving state
> from the URL during render deletes the entire class of problem.** The URL is the store; this hook is
> its typed selector + action creators."*

That last framing — **the URL is the store, the hook is its selectors and action creators** — is the
mental model to carry into an interview.

**The cost, and it is real.**
> *"The URL is a **stringly-typed, untrusted store**. Anyone can hand-edit `?minRating=banana`. So every
> read goes through a parser that validates and falls back — never `Number(param)` straight into the
> query."*

`src/features/products/hooks/useProductFilters.ts:64`:

```tsx
function parseNumber(raw: string | null, min: number, max: number): number | undefined {
  if (raw == null || raw.trim() === '') return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) return undefined;
  return value;
}

function parseSort(raw: string | null): ProductSort | undefined {
  return SORTS.includes(raw as ProductSort) ? (raw as ProductSort) : undefined;
}
```

Every read is validated and clamped. `?minRating=banana` → `undefined` → no filter. `?page=-5` →
`undefined` → page 1. `?minPrice=99999999999` → out of range → `undefined`. The URL is treated as what
it is: **user input**.

**How the state is READ — derived during render, not synced by an effect**
(`src/features/products/hooks/useProductFilters.ts:115`):

```tsx
const query = useMemo<ProductQuery>(
  () =>
    canonicalizeQuery({
      q: searchParams.get('q') ?? undefined,
      category: searchParams.get('category') ?? undefined,
      minPrice: parseNumber(searchParams.get('minPrice'), 0, 10_000_000),
      maxPrice: parseNumber(searchParams.get('maxPrice'), 0, 10_000_000),
      minRating: parseNumber(searchParams.get('minRating'), 0, 5),
      inStock: searchParams.get('inStock') === 'true',
      sort: parseSort(searchParams.get('sort')),
      page: parseNumber(searchParams.get('page'), 1, 10_000),
    }),
  [searchParams],
);
```

Pure function of `searchParams`. No `useState`. No syncing effect. **No possibility of the two
disagreeing, because there is only one.**

**How the state is WRITTEN — one funnel, so the rules can't be forgotten**
(`src/features/products/hooks/useProductFilters.ts:141`):

```tsx
const update = useCallback((mutate, options = {}) => {
  const { resetPage = true, replace = false } = options;

  startTransition(() => {                        // low-priority render (docs/05 §6)
    setSearchParams((prev) => {
      // Mutate a COPY. `prev` is the live params object; mutating it in place is a
      // React-Router footgun that produces updates the router does not see.
      const next = new URLSearchParams(prev);
      mutate(next);
      if (resetPage) next.delete('page');        // ← THE PAGE-RESET RULE
      return next;
    }, { replace });
  });
}, [setSearchParams]);
```

**The page-reset bug this prevents** (`:135`) is a real, shipped-to-production bug:

> *"You are on page 7 of 9. You tick a filter that narrows the result set to 2 pages. The URL still says
> `page=7`, the server dutifully returns an empty slice, and the user sees **'No products found' for a
> filter that matches 20 items.** Every filter mutation MUST reset `page` to 1. The only exception is
> the pager itself, which passes `resetPage: false`."*

**And `replace` vs `push`** (`:158`):

> *"`replace` for the debounced search write: **pushing a history entry per typed character would mean
> 20 presses of Back to escape one search.** Explicit user actions (ticking a category, changing page)
> DO deserve a history entry."*

This is a beautifully precise distinction: *typing is not navigation; clicking a filter is.*

**The one piece of local state, and why it earns its place** (`:184`) — covered in §2. The raw input is
`useState`; only the **settled, debounced** value reaches the URL.

**And the reverse direction — adjusting state during render** (`:233`):

```tsx
const [lastSyncedQ, setLastSyncedQ] = useState(urlQ);
if (urlQ !== lastSyncedQ) {
  setLastSyncedQ(urlQ);
  setQInput(urlQ);
}
```

> *"The URL changed from somewhere that is not this input — Back, a removed filter chip, 'clear all', a
> pasted link. Adjust the input during **RENDER** (React's documented 'derive state from props' escape
> hatch) rather than in an effect: React re-runs this component immediately with the corrected state
> **without ever painting the stale frame**, so there is no flash of the old search term."*

This is a legitimate, documented React pattern that almost nobody knows — and it is strictly better than
the `useEffect` version, which paints the stale frame first.

### 🇮🇳 हिंदी

**Concept.** Query string एक **state container** है — स्थायी, साझा करने योग्य, browser द्वारा प्रबंधित,
मुफ़्त में मिला हुआ — और ज़्यादातर React developers उसे नज़रअंदाज़ कर देते हैं।

`useProductFilters.ts:8` का मूल वाक्य: **"URL ही state है।"** Catalogue की हर state — search text,
category, price band, rating floor, in-stock toggle, sort, page — query string में रहती है। यहाँ कोई
`useState<Filters>` है ही नहीं, और यही पूरी बात है।

**क्यों — और यही वो जवाब है जो बिना सोचे मुँहज़बानी आना चाहिए** (चार कारण):

**1. SHAREABILITY.** `/catalog?q=lamp&category=lighting&sort=price_asc` **ही** state है। User उसे Slack
में चिपका सकता है, bookmark कर सकता है, support को भेज सकता है — और सामने वाला ठीक वही देखेगा। `useState`
के साथ link सिर्फ़ `/catalog` है और state ग़ायब।

**2. BACK/FORWARD सच में काम करते हैं।** User के दिमाग़ में filter लगाना एक navigation है — वो उम्मीद
करता है कि Back पिछला filter हटा देगा। URL state के साथ ये मुफ़्त है: **browser का history stack ही undo
stack है।** `useState` के साथ Back उसे catalogue से ही बाहर फेंक देता है — filter UIs की सबसे ज़्यादा
शिकायत वाली bug यही है।

**3. REFRESH/RESTORE बच जाता है।** F5, या mobile browser का tab हटाकर बहाल कर देना — URL दोबारा चलता है
और state वापस आ जाती है। `useState` reload नहीं झेलती।

**4. एक ही SOURCE OF TRUTH — असली engineering तर्क।** URL तो वैसे भी update होना ही है (1–3 देखो)। अगर
component state **भी** है, तो अब तुम्हारे पास **एक ही सच की दो copies** हैं और उन्हें sync रखना पड़ेगा —
और यहीं से `useEffect(() => setFilters(parseUrl(search)), [search])` वाला anti-pattern जन्म लेता है: हर
बदलाव पर एक फ़ालतू render, बासी UI का एक frame, और जिस दिन कोई उल्टी दिशा वाला effect भी लिख देगा, एक
infinite loop। **URL से render के दौरान state derive करना इस पूरे वर्ग की समस्या को मिटा देता है।** URL
ही store है; ये hook उसके typed selectors + action creators हैं।

आख़िरी framing — **URL ही store है, hook उसके selectors और action creators** — यही मानसिक मॉडल interview
में ले जाओ।

**क़ीमत, और वो असली है।** URL एक **stringly-typed, अविश्वसनीय store** है। कोई भी `?minRating=banana` हाथ
से लिख सकता है। इसलिए हर read एक parser से गुज़रती है जो validate करके fallback देता है — कभी
`Number(param)` सीधे query में नहीं।

**State कैसे पढ़ी जाती है — render के दौरान derive, effect से sync नहीं** (`:115`)। `searchParams` का
pure function। कोई `useState` नहीं। कोई syncing effect नहीं। **दोनों में मतभेद की संभावना ही नहीं, क्योंकि
"दोनों" हैं ही नहीं।**

**State कैसे लिखी जाती है — एक ही रास्ता, ताकि नियम भूले न जा सकें** (`:141`)। और जो **page-reset bug**
वो रोकता है (`:135`) वो सच में production में जाने वाली bug है: तुम 9 में से page 7 पर हो। एक filter
लगाते हो जो नतीजे 2 pages तक सिकोड़ देता है। URL अब भी `page=7` कहता है, server ईमानदारी से एक ख़ाली slice
लौटाता है, और user को **20 items वाले filter पर "No products found"** दिखता है।

**`replace` बनाम `push`** (`:158`): debounced search write के लिए `replace` — **हर टाइप किए अक्षर पर एक
history entry डालोगे तो एक search से बाहर निकलने के लिए 20 बार Back दबाना पड़ेगा।** लेकिन स्पष्ट user
actions (category टिक करना, page बदलना) एक history entry के हक़दार हैं।

बेहद सटीक फ़र्क़: *टाइप करना navigation नहीं है; filter click करना है।*

**और उल्टी दिशा — render के दौरान state adjust करना** (`:233`)। URL इस input के अलावा कहीं और से बदली —
Back, हटाया गया filter chip, "clear all", चिपकाया गया link। Input को **RENDER के दौरान** ठीक करो (React
का documented "derive state from props" escape hatch), effect में नहीं: React तुरंत सही state के साथ
component दोबारा चलाता है **बिना बासी frame paint किए** — तो पुराने search term की कोई झलक नहीं दिखती।

ये एक जायज़, documented React pattern है जिसे लगभग कोई नहीं जानता — और ये `useEffect` वाले संस्करण से
सख़्ती से बेहतर है, जो बासी frame पहले paint कर देता है।

---

### Broken vs fixed

#### ❌ BROKEN — filters in useState

```tsx
function CatalogPage() {
  const [filters, setFilters] = useState<Filters>({ q: '', category: null, page: 1 });
  const { data } = useProducts(filters);
  // - The URL is always `/products`. Share it and the recipient sees an unfiltered catalogue.
  // - Back exits the page instead of undoing the filter.
  // - F5 loses everything.
  // - Ticking a category doesn't reset `page`, so you see "no products found" on page 7.
}
```

#### ❌ ALSO BROKEN — filters in useState, "synced" to the URL

```tsx
const [filters, setFilters] = useState<Filters>(parse(searchParams));

// Direction 1: state → URL
useEffect(() => { setSearchParams(serialize(filters)); }, [filters]);

// Direction 2: URL → state  (someone will add this the day Back stops working)
useEffect(() => { setFilters(parse(searchParams)); }, [searchParams]);

// 🔥 These two effects now feed each other. Best case: two extra renders per change and a frame
//    of stale UI. Worst case: an infinite loop. TWO copies of one truth is the bug.
```

#### ✅ FIXED — `src/features/products/hooks/useProductFilters.ts`

**One** copy of the truth (the URL). Reads are **derived during render**. Writes go through **one
funnel** that enforces the page-reset rule and the push/replace rule. There is nothing to sync.

### Real-world e-commerce examples of URL state

| State | In the URL? | Why |
|---|---|---|
| Search query, category, price, sort, page | **Yes** (`useProductFilters.ts`) | Shareable, back/forward, refresh |
| The active tab on a product page | **Yes**, arguably (`?tab=reviews`) | "Look at this review" is a shareable link — and `src/components/ui/Tabs.tsx:74` supports a controlled `value` for exactly this |
| Cart contents | **No** | Too big, and it's private. Redux + localStorage. |
| Whether a modal is open | **Sometimes** (`?modal=size-guide`) | If it's a *destination* the user might link to, yes. A confirm dialog, no. |
| The raw, un-debounced search text | **No** (`useProductFilters.ts:215`) | Only the *settled* value belongs in the URL |
| Auth token | **NEVER** | It ends up in browser history, in Referer headers, and in your analytics logs |

### Common mistakes

#### ❌ BROKEN — mutating the live params object

```tsx
setSearchParams((prev) => {
  prev.set('page', '2');   // 🔥 mutating the router's live object
  return prev;
});
// React Router may not see the change — the reference didn't change.
```

#### ✅ FIXED — `src/features/products/hooks/useProductFilters.ts:153`

```tsx
const next = new URLSearchParams(prev);   // a COPY
mutate(next);
return next;
```

#### ❌ BROKEN — trusting the URL

```tsx
const page = Number(searchParams.get('page'));   // ?page=banana → NaN → your API 500s
const minRating = Number(searchParams.get('minRating'));   // ?minRating=-999 → nonsense query
```

#### ✅ FIXED — validate and clamp (`useProductFilters.ts:64`)

#### ❌ BROKEN — pushing a history entry per keystroke

```tsx
setSearchParams({ q: value });   // default is push → 20 history entries for "wireless lamp"
```

#### ✅ FIXED — `{ replace: true }` for the debounced write; `push` for explicit actions.

### Performance considerations

- A URL write **re-renders every consumer of `useSearchParams`**. In this app that's the whole catalogue,
  which is why the write is wrapped in `startTransition`
  (`src/features/products/hooks/useProductFilters.ts:148`) — see `docs/05-performance.md` §6.
- The write is also **debounced** for the search box (`:216`), so 20 keystrokes produce **one** URL
  mutation, **one** React Query key, and **one** grid re-render — not twenty of each. And the debounce is
  placed at the **write** layer, not the fetch layer, so every consumer of the URL benefits
  (`:191`).
- `canonicalizeQuery` (`src/features/products/api/productApi.ts`) normalises the query **before** it
  becomes a React Query key, so `{ q: '' }` and `{}` don't become two cache entries for the same result
  set (`useProducts.ts:35`).

### When to use / when NOT to use

| Put it in the URL | Don't put it in the URL |
|---|---|
| The user would want to **share** or **bookmark** this view | It's private (cart, tokens, PII) |
| **Back** should undo it | It's large (a whole cart, a form draft) |
| It must survive a **refresh** | It changes on every keystroke (debounce first) |
| It's a **filter, sort, page, tab, or search** | It's transient UI (is a tooltip showing?) |
| SEO cares about it | It's ephemeral (a toast) |

**Blunt version:** if your filter state is in `useState`, your Back button is broken and your users
cannot share what they're looking at. That is a product bug, not a technical preference.

---
## 4. Context API — what it is FOR and what it is NOT for

### 🇬🇧 English

**Concept.** Context lets a component provide a value to **every descendant**, at any depth, without
passing it through props.

**And here is the sentence that most React developers get wrong:**

> **Context is a DEPENDENCY-INJECTION mechanism. It is not a state manager.**

Context has **no state of its own.** `createContext` creates a *channel*. `useState` or `useReducer`
creates the state. Context just **transports** it past the components in between. That is the whole
feature. It is `props`, but skipping the middle.

**What Context is FOR — low-frequency, widely-read values:**

- **Theme** (`src/context/ThemeContext.tsx`) — read by hundreds of components, changes when the user
  clicks the toggle, i.e. approximately never.
- **Auth / the current user** (`src/context/AuthContext.tsx`) — read by the header, route guards, the
  checkout page. Changes on login and logout.
- **Locale / i18n.**
- **Feature flags.**
- **Dependency injection proper** — the `QueryClient` (`src/app/AppProviders.tsx:42`), a design-system
  config, a compound component's internal state (`src/components/ui/Tabs.tsx:38`).

Notice the shape: **read by many, written by few, changes rarely.** That is Context's sweet spot, and it
is not a coincidence — it's a direct consequence of how Context propagates.

**What Context is NOT for — high-frequency updates. And the precise reason:**

**Context has no selector.**

There is no `useContextSelector(ctx, s => s.count)` in React. It has been an open RFC for years. A
consumer subscribes to the **entire value**, and React's only bail-out is `Object.is(prevValue,
nextValue)` on that whole value. So:

> **Any change to any part of the context value re-renders EVERY consumer, no matter which part they
> actually read.**

And `React.memo` **cannot** save you: memo intercepts renders that come from the *parent*, but a context
update is delivered **directly to the consumer**. (See `docs/05-performance.md` §7.)

**This is the entire "Context is not a state manager" argument**, and it is exactly why the cart is in
Redux. `src/store/cartSlice.ts:8` spells it out:

> *"**Why Redux and not Context for this?** Context has no built-in way to subscribe to a *slice* of its
> value — every consumer re-renders when any part of the value changes. The cart is read by the header
> badge, the drawer, the cart page and every product card. **With Context, adding an item re-renders all
> of them.** With Redux + `useSelector`, each component subscribes to exactly the derived value it reads,
> and React-Redux bails out of the re-render when that value is referentially equal to last time."*

That is the honest, technical "Redux vs Context" answer. It has **nothing** to do with "Redux is for big
apps."

**The two mitigations** (both covered in depth in `docs/05-performance.md` §7):

**1. Memoize the value.** `src/context/AuthContext.tsx:188` calls this *"THE canonical Context
performance bug"*:

```tsx
// ❌ New object every render → every consumer re-renders, always, even the ones that only read
//    `logout`, which never changed.
<AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>

// ✅ src/context/AuthContext.tsx:195
const value = useMemo<AuthContextValue>(
  () => ({ user: state.user, status: state.status, error: state.error,
           isAuthenticated: state.status === 'authenticated',
           isAdmin: state.user?.role === 'admin',
           login, register, logout }),
  [state.user, state.status, state.error, login, register, logout],
);
```

**2. SPLIT the context into state + dispatch.** This is the more powerful fix, and it is the one that
gets you hired. `src/context/ToastContext.tsx:44`:

> *"**SPLIT CONTEXTS — an important optimisation, and a great interview talking point.**
>
> If the toast list and the `toast()` function shared one context, every component that only wants to
> FIRE a toast (a product card's 'Add to cart', the checkout button, ...) would re-subscribe to the toast
> *list*, and would therefore re-render every time any toast appeared or disappeared anywhere in the app.
>
> Splitting them means the dispatch context's value is **referentially stable forever** (dispatch identity
> never changes), so firing a toast re-renders **only the viewport that actually renders the list** — not
> the 60 product cards that merely might fire one. The same pattern applies to any 'state + updaters'
> context."*

```tsx
// src/context/ToastContext.tsx:57
const ToastStateContext = createContext<Toast[] | undefined>(undefined);       // changes often
const ToastDispatchContext = createContext<ToastContextValue | undefined>(undefined);  // NEVER changes

// src/context/ToastContext.tsx:165 — the hook that 60 ProductCards transitively call
export function useToast(): ToastContextValue {
  const context = use(ToastDispatchContext);   // ← the STABLE one
  if (context === undefined) throw new Error('useToast must be used within a <ToastProvider>.');
  return context;
}
```

**And this is load-bearing for the whole app's performance.** `useAddToCart` calls `useToast()`; its
`useCallback` deps are `[dispatch, toast]`; both are permanently stable **because of the split**; which
is what makes `memo(ProductCard)` actually work. Undo the split and the memo silently stops working.
(`src/features/products/hooks/useAddToCart.ts:12` says so explicitly.)

**Two details in this project's contexts worth stealing.**

**1. The default value is `undefined`, deliberately.** `src/context/AuthContext.tsx:90`:

> *"`undefined` as the default — deliberately, and not `null` or a stub object. It is what lets `useAuth`
> throw a real error when a component is rendered outside the provider, instead of **silently handing back
> a fake logged-out user** and sending you on a 40-minute hunt for why the header never shows the account
> menu."*

**2. Never export the raw context — only the hook.** `src/context/AuthContext.tsx:212`:

> *"Always ship the context WITH its consumer hook and never export the raw context: **the hook is where
> the 'did you forget the provider?' guard lives.**"*

```tsx
export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an <AuthProvider>.');
  }
  return context;
}
```

**React 19 note.** `src/context/AuthContext.tsx:212` also flags the new API:

> *"React 19 replaces `useContext(AuthContext)` with `use(AuthContext)`. Unlike every other hook, `use`
> may be called **conditionally** — inside an `if`, inside a loop — because it is not tied to the hook
> call-order slot mechanism."*

And React 19 lets you render the context object directly as the provider:
`<AuthContext value={value}>` instead of `<AuthContext.Provider value={value}>`
(`src/context/AuthContext.tsx:209`).

### 🇮🇳 हिंदी

**Concept.** Context एक component को अपनी value **हर descendant** तक, किसी भी गहराई पर, बिना props से
गुज़ारे पहुँचाने देता है।

**और यही वो वाक्य है जो ज़्यादातर React developers ग़लत समझते हैं:**

> **Context एक DEPENDENCY-INJECTION mechanism है। वो state manager नहीं है।**

Context की **अपनी कोई state नहीं है।** `createContext` एक *रास्ता* बनाता है। State तो `useState` या
`useReducer` बनाता है। Context बस उसे बीच के components के ऊपर से **ढो कर** ले जाता है। बस इतना ही
feature है। ये `props` ही है, बस बीच वाले छोड़कर।

**Context किस लिए है — कम बदलने वाली, बहुत जगह पढ़ी जाने वाली values:**

- **Theme** (`ThemeContext.tsx`) — सैकड़ों components पढ़ते हैं, बदलती तब है जब user toggle दबाए — यानी
  लगभग कभी नहीं।
- **Auth / current user** (`AuthContext.tsx`) — header, route guards, checkout पढ़ते हैं। Login/logout पर
  बदलती है।
- **Locale / i18n।** **Feature flags।**
- **असली dependency injection** — `QueryClient` (`AppProviders.tsx:42`), design-system config, compound
  component की internal state (`Tabs.tsx:38`)।

आकार पर ध्यान दो: **कई पढ़ते हैं, कम लिखते हैं, कम बदलती है।** यही Context की मीठी जगह है, और ये संयोग
नहीं — ये सीधे इस बात का नतीजा है कि Context कैसे propagate करता है।

**Context किस लिए *नहीं* है — तेज़ी से बदलने वाले updates। और सटीक कारण:**

**Context में कोई selector नहीं है।**

React में `useContextSelector(ctx, s => s.count)` है ही नहीं। सालों से एक खुला RFC है। Consumer **पूरी
value** subscribe करता है, और React का इकलौता bail-out उस पूरी value पर `Object.is` है। तो:

> **Context value के किसी भी हिस्से का बदलना हर consumer को re-render कर देता है — चाहे उसने वो हिस्सा
> पढ़ा हो या नहीं।**

और `React.memo` तुम्हें **नहीं** बचा सकता: memo *parent* से आने वाले renders रोकता है, लेकिन context
update **सीधे consumer** तक पहुँचाया जाता है। (`docs/05-performance.md` §7.)

**यही पूरा "Context state manager नहीं है" वाला तर्क है**, और ठीक इसीलिए cart Redux में है।
`src/store/cartSlice.ts:8`: *"Context के पास अपनी value के एक **हिस्से** को subscribe करने का कोई तरीक़ा
नहीं — value का कोई भी हिस्सा बदले, हर consumer re-render होता है। Cart को header badge, drawer, cart
page और हर product card पढ़ता है। **Context के साथ एक item जोड़ना उन सबको re-render कर देगा।** Redux +
`useSelector` के साथ हर component ठीक उसी derived value को subscribe करता है जो वो पढ़ता है।"*

यही ईमानदार, तकनीकी "Redux vs Context" जवाब है। इसका "Redux बड़ी apps के लिए है" से **कोई** लेना-देना
नहीं।

**दो उपाय:**

**1. Value को memoize करो।** `AuthContext.tsx:188` इसे *"THE canonical Context performance bug"* कहता है।

**2. Context को state + dispatch में बाँट दो।** ये ज़्यादा ताक़तवर fix है, और यही नौकरी दिलाता है।
`ToastContext.tsx:44`: अगर toast list और `toast()` function एक ही context में होते, तो हर वो component जो
सिर्फ़ toast **दागना** चाहता है, toast *list* को subscribe कर बैठता — और app में कहीं भी कोई toast
आने-जाने पर re-render होता। बाँटने से dispatch context की value **हमेशा के लिए stable** है, तो toast
दागने पर सिर्फ़ वो viewport re-render होता है जो सच में list दिखाता है।

**और ये पूरी app की performance के लिए load-bearing है।** `useAddToCart` `useToast()` call करता है; उसके
`useCallback` की deps `[dispatch, toast]` हैं; दोनों **इसी बँटवारे की वजह से** स्थायी रूप से stable हैं;
और यही `memo(ProductCard)` को सच में काम करने लायक बनाता है। बँटवारा हटा दो, memo चुपचाप काम करना बंद कर
देगा।

**इस project के contexts की दो चीज़ें चुराने लायक हैं।**

**1. Default value जान-बूझकर `undefined` है** (`AuthContext.tsx:90`): यही वो चीज़ है जो `useAuth` को
provider के बाहर असली error फेंकने देती है — बजाय इसके कि वो **चुपचाप एक नक़ली logged-out user** थमा दे
और तुम 40 मिनट ये ढूँढ़ते रहो कि header में account menu क्यों नहीं दिख रहा।

**2. कच्चा context कभी export मत करो — सिर्फ़ hook।** (`AuthContext.tsx:212`) *"Context हमेशा उसके
consumer hook के साथ भेजो और कच्चा context कभी export मत करो: **'provider लगाना भूल गए?' वाला पहरा उसी
hook में रहता है।**"*

**React 19 note.** `useContext(AuthContext)` की जगह `use(AuthContext)`. और हर दूसरे hook के उलट, `use`
को **conditionally** call किया जा सकता है — `if` के अंदर, loop के अंदर — क्योंकि वो hook call-order वाले
slot mechanism से बँधा नहीं है।

---

### Broken vs fixed

#### ❌ BROKEN — the God context

```tsx
const AppContext = createContext<AppContextValue | null>(null);

function AppContextProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // 🔥🔥 Two bugs stacked:
  //  1. New object every render → every consumer re-renders on every provider render.
  //  2. Even memoized, ANY of the four changing re-renders EVERY consumer — no selector.
  return (
    <AppContext.Provider value={{ user, setUser, cart, setCart, toasts, setToasts, theme, setTheme }}>
      {children}
    </AppContext.Provider>
  );
}
```

Adding one item to the cart re-renders every component in the app that reads the theme. This is common,
and it is why people conclude "Context is slow" — Context isn't slow; a God context is.

#### ✅ FIXED — this project's actual architecture

| Concern | Where | Why |
|---|---|---|
| Theme | `ThemeContext` — own context, memoized value | Low-frequency, widely read |
| Auth | `AuthContext` — own context, memoized value, `useReducer` inside | Low-frequency, widely read |
| Toasts | `ToastContext` — **two** contexts (state + dispatch) | Many writers, one reader |
| **Cart** | **Redux** — **not** Context | High-frequency, and needs **selectors** |

#### ❌ BROKEN — exporting the raw context

```tsx
export const AuthContext = createContext<AuthContextValue | null>(null);

// Somewhere, outside the provider:
const auth = useContext(AuthContext);   // null
auth.user;                              // 💥 TypeError, three files away from the actual mistake
```

#### ✅ FIXED — `src/context/AuthContext.tsx:220`

```tsx
export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an <AuthProvider>.');
  return context;
}
// The error names the problem AND the fix, at the exact component that made the mistake.
```

### Performance considerations

- A stable context value costs **nothing** — consumers bail out.
- An unstable value costs **a re-render of every consumer, on every provider render.**
- No selector means you cannot subscribe to a slice. If you want that, you have outgrown Context: use
  Redux (`useSelector`), Zustand (selector-based), or Jotai (atomic). See §7.
- Nesting 8 providers costs 8 fibers. Irrelevant — provider *depth* is not the problem; provider
  *breadth of concerns* is.

### When to use / when NOT to use

| Context is right | Context is wrong |
|---|---|
| Theme, auth, locale, feature flags | The cart, a form, a live counter |
| Dependency injection (`QueryClient`, config) | Anything where consumers need a **slice** |
| A compound component's internal state (`Tabs.tsx:38`) | As "Redux without the boilerplate" — it isn't, it's Redux without the **selectors** |
| Values read by many, written by few, changing rarely | Values that change on every keystroke |
| **Split into state + dispatch when many components only write** | One God context holding everything |

**Blunt version:** "We replaced Redux with Context" is a sentence that usually means "we replaced a state
manager with a dependency-injection mechanism and then reinvented selectors badly." Sometimes it's the
right call (if the state genuinely is low-frequency). Often it's a regression that shows up as
inexplicable re-renders three months later.

---

## 5. Redux Toolkit

### 🇬🇧 English

**Concept.** Redux is a **predictable state container**: a single store, updated only by dispatching
plain-object **actions** to **pure reducer functions**, and read via **selectors**.

**Redux Toolkit (RTK)** is the official, and now *only* recommended, way to write Redux. The legacy
`createStore` + hand-written action types + switch statements + `combineReducers` boilerplate is
**deprecated** and you should not write it. If an interviewer asks you to "write a Redux reducer" and you
write `switch (action.type)` with hand-typed string constants, you are answering a 2017 question.

**Why Redux still exists in 2024**, given React Query took server state and Context handles theme/auth.
Two genuine reasons:

1. **Selectors.** The thing Context fundamentally cannot do. `useSelector` lets a component subscribe to
   **exactly the derived value it reads**, and React-Redux bails out of the re-render when that value is
   `Object.is`-equal to last time. That is the entire reason the cart is in Redux
   (`src/store/cartSlice.ts:8`).
2. **Middleware.** A place to run logic on **every action**, outside of any component's lifecycle —
   persistence, analytics, logging, optimistic sync. `src/store/persistence.ts:67` is exactly this.

Plus: DevTools time-travel, and a genuinely excellent debugging story.

---

**SLICES.** `createSlice` generates the action types, the action creators, and the reducer, from one
object. `src/store/cartSlice.ts:37`:

```tsx
const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem(state, action: PayloadAction<{ product: Product; quantity?: number }>) { /* ... */ },
    removeItem(state, action: PayloadAction<number>) { /* ... */ },
    setQuantity(state, action: PayloadAction<{ productId: number; quantity: number }>) { /* ... */ },
    clearCart(state) { state.lines = []; },
    openCart(state) { state.isOpen = true; },
    closeCart(state) { state.isOpen = false; },
  },
});

// Action creators, generated. `addItem({ product })` produces `{ type: 'cart/addItem', payload: {...} }`.
export const { addItem, removeItem, setQuantity, clearCart, openCart, closeCart } = cartSlice.actions;
export default cartSlice.reducer;
```

No action-type constants. No action-creator functions. No switch statement. The action type is derived as
`` `${name}/${reducerKey}` `` — which is also what makes the middleware's `type.startsWith('cart/')` check
work (`src/store/persistence.ts:71`).

---

**IMMER — and the crucial clarification.**

This is the highest-value thing in this section, because it is asked constantly and answered badly.

Look at `src/store/cartSlice.ts:50`:

```tsx
addItem(state, action: PayloadAction<{ product: Product; quantity?: number }>) {
  const { product, quantity = 1 } = action.payload;
  const existing = state.lines.find((line) => line.productId === product.id);

  if (existing) {
    existing.quantity = Math.min(existing.quantity + quantity, product.stock);   // ← MUTATION?!
    return;
  }

  state.lines.push({ /* ... */ });                                                // ← MUTATION?!
}
```

That looks like it breaks the first rule of Redux. It does not, and here is the file's own explanation
(`src/store/cartSlice.ts:41`), which is the answer to give:

> *"Note the direct mutation. Redux Toolkit runs every reducer inside **Immer**, which hands you a
> **draft proxy** and **records your mutations as a patch set**, then **produces a brand-new immutable
> state from them**. So this IS still immutable updating — **the store never sees the object you
> mutated.** This is the single biggest source of 'wait, aren't reducers supposed to be pure?' confusion
> in interviews: **the reducer is pure, Immer just gives it an ergonomic API.** The one rule: **never
> BOTH mutate the draft AND return a value.**"*

**How Immer actually works, mechanically** (be able to say this):

1. Immer wraps your `state` in a **JavaScript `Proxy`** — the "draft".
2. Every property **read** through the draft is intercepted and, if it's an object, wrapped in its own
   draft proxy (lazily — untouched branches are never copied).
3. Every property **write** is intercepted. Immer does **not** mutate the original. It **copies the node
   being written to** (copy-on-write), applies the change to the copy, and marks that node's ancestors as
   modified.
4. At the end, `produce` walks the draft and builds a **new state tree**, structurally sharing every
   branch you *didn't* touch with the old tree.

So `state.lines.push(...)` inside a reducer produces a **new `lines` array** and a **new `cart` object**,
while `state.someOtherKey` remains the **exact same reference**. That structural sharing is what makes
`useSelector`'s `Object.is` bail-outs work.

**The one rule, and it's a real trap:**

```tsx
// ❌ BROKEN — mutate AND return
addItem(state, action) {
  state.lines.push(newLine);
  return { ...state, lines: [...state.lines] };   // 💥 Immer throws: you can't do both.
}

// ✅ Mutate the draft...
addItem(state, action) {
  state.lines.push(newLine);
}

// ✅ ...OR return a new state. Never both.
removeItem(state, action) {
  return { ...state, lines: state.lines.filter((l) => l.productId !== action.payload) };
}
```

Note `src/store/cartSlice.ts:73` does `state.lines = state.lines.filter(...)` — that's an **assignment to
a draft property**, which is a mutation of the draft, not a return. Perfectly legal.

---

**THE STORE.** `src/store/index.ts:20`:

```tsx
export function makeStore(preloadedCartLines = loadCartLines()) {
  return configureStore({
    reducer: { cart: cartReducer, ui: uiReducer },
    preloadedState: { cart: { lines: preloadedCartLines, isOpen: false } },
    middleware: (getDefault) => getDefault().concat(cartPersistenceMiddleware),
  });
}
```

**Why `configureStore` over the legacy `createStore`** (`src/store/index.ts:7`) — and this is a great
"what does RTK actually give you" answer:

> *"It wires up the Redux DevTools, adds redux-thunk, and — **the part people forget** — installs two
> dev-only checks that catch the two classic Redux bugs before they ship:*
>
> - *the **immutability check**: warns if a reducer mutated state **OUTSIDE** Immer's draft (e.g. mutating
>   a value captured in a closure), which produces the maddening bug where **state changes but nothing
>   re-renders**, because the reference never changed.*
> - *the **serializability check**: warns when a `Date`, `Map`, `Promise` or class instance ends up in the
>   store, which silently breaks time-travel debugging and persistence.*
>
> *Both are disabled in production builds, so they cost nothing at runtime."*

**Rehydration via `preloadedState`, not a HYDRATE action** (`src/store/index.ts:26`):

> *"Rehydrating via `preloadedState` rather than dispatching a HYDRATE action means **the very first
> render already has the cart** — no empty-then-populated flash, and no extra render pass."*

**Typed hooks — always import these, never the raw ones** (`src/store/index.ts:48`):

```tsx
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;   // inferred, can never drift
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();
```

> *"Pre-typed hooks. Always import THESE, never the raw ones from react-redux — otherwise every component
> has to annotate `useSelector((state: RootState) => ...)` by hand, and `useDispatch()` returns a dispatch
> that does not know about thunks."*

And note `RootState` is **inferred from the store**, not hand-written — *"so the types can never drift from
the actual reducer map — add a slice and RootState updates itself."*

---

**MEMOIZED SELECTORS.** Covered in depth in `docs/05-performance.md` §8. The essentials:

```tsx
// src/store/cartSlice.ts:118 — cheap, return a slice / a primitive. No memoization needed.
export const selectCartLines = (state: RootStateShape) => state.cart.lines;
export const selectCartIsOpen = (state: RootStateShape) => state.cart.isOpen;

// src/store/cartSlice.ts:132 — a computation. Memoized on its INPUTS.
export const selectCartCount = createSelector([selectCartLines], (lines) =>
  lines.reduce((sum, line) => sum + line.quantity, 0),
);

// src/store/cartSlice.ts:140 — returns an OBJECT, so it MUST be memoized. Composed from two
// other memoized selectors.
export const selectCartTotals = createSelector(
  [selectCartSubtotal, selectCartCount],
  (subtotal, count) => {
    const shipping = subtotal > 999 || subtotal === 0 ? 0 : 79;
    const tax = Math.round(subtotal * 0.18);
    return { subtotal, shipping, tax, total: subtotal + shipping + tax, count };
  },
);
```

`src/store/cartSlice.ts:121` explains why this matters even more for object/array returns:

> *"It matters even more for selectors that return an OBJECT or ARRAY. A plain selector like
> `state => state.cart.lines.map(...)` returns a **brand-new array every call**, and `useSelector`
> compares with `Object.is` — so a new reference every time means **a re-render on EVERY dispatch anywhere
> in the app**, even one that never touched the cart. That is one of the most-asked 'why is my component
> re-rendering' questions, and memoizing the selector is the answer."*

Also note the **business rules live in the selector**, with an honest caveat (`:143`):
> *"Business rules kept in one place. **The server recomputes all of this at checkout** — these numbers
> are for DISPLAY ONLY and are never trusted as the amount to charge."*

---

**MIDDLEWARE.** `src/store/persistence.ts:67`:

```tsx
let pendingWrite: number | null = null;

export const cartPersistenceMiddleware: Middleware = (store) => (next) => (action) => {
  const result = next(action);          // let the reducer run — PURELY — first

  const type = (action as { type?: string }).type;
  if (typeof type === 'string' && type.startsWith('cart/')) {
    if (pendingWrite !== null) clearTimeout(pendingWrite);
    pendingWrite = window.setTimeout(() => {
      try {
        const state = store.getState() as { cart: { lines: CartLine[] } };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart.lines));
      } catch {
        // Quota exceeded or storage disabled. A cart that fails to persist is a
        // degraded experience, not a broken app — so swallow it rather than crash.
      }
      pendingWrite = null;
    }, 300);
  }

  return result;
};
```

**Why middleware and not a `useEffect`** (`src/store/persistence.ts:54`):

> *"A middleware — rather than a `useEffect` in a component — because **persistence is a property of the
> STORE, not of any component's lifecycle.** Doing it in an effect means the cart **silently stops saving
> the moment that component unmounts**, and it fires on renders that changed nothing."*

That is a genuinely excellent architectural point, and it generalises: **cross-cutting side effects that
belong to the *store* belong in middleware.**

**And why hand-roll persistence instead of `redux-persist`** (`src/store/persistence.ts:6`):

> *"Because the whole job is 30 lines, and the library's rehydration lifecycle (PERSIST / REHYDRATE
> actions, a PersistGate that blocks the first paint, non-serializable-check exemptions) is real complexity
> to carry for exactly one slice. **'Add a library' is not automatically the senior answer — knowing what
> the library actually buys you is.**"*

**Two production details in that file that people skip:**

**1. Version the storage key.** (`src/store/persistence.ts:14`)
> *"Note the `v1` in the key. **Ship a cart shape change without versioning it and every returning user
> rehydrates yesterday's shape into today's reducer.** A version suffix means old data is simply not found,
> and the cart starts empty — an acceptable failure instead of a crash on `line.price.toFixed()` of
> undefined."*

**2. Never trust localStorage.** (`src/store/persistence.ts:28`)
> *"Never trust localStorage. The user can edit it, an old build could have written a different shape, and
> a browser extension can corrupt it. **Validate before it reaches the reducer**, or a malformed entry
> becomes a white-screen crash on next boot."*

`loadCartLines()` runs every entry through an `isCartLine` type guard (`:39`) and wraps the whole thing in
a `try/catch`, because *"Private-browsing Safari throws on localStorage access."*

### 🇮🇳 हिंदी

**Concept.** Redux एक **predictable state container** है: एक store, जिसे सिर्फ़ plain-object **actions**
dispatch करके **pure reducer functions** के ज़रिए बदला जाता है, और **selectors** से पढ़ा जाता है।

**Redux Toolkit (RTK)** Redux लिखने का आधिकारिक, और अब **इकलौता** सुझाया गया, तरीक़ा है। पुराना
`createStore` + हाथ से लिखे action types + switch statements वाला boilerplate **deprecated** है। अगर
interviewer "Redux reducer लिखो" कहे और तुम हाथ से टाइप किए string constants के साथ `switch (action.type)`
लिखो, तो तुम 2017 के सवाल का जवाब दे रहे हो।

**2024 में Redux फिर भी क्यों है**, जबकि React Query ने server state ले ली और Context theme/auth संभाल
लेता है। दो असली कारण:

1. **Selectors।** वो चीज़ जो Context बुनियादी रूप से कर ही नहीं सकता। `useSelector` component को **ठीक उसी
   derived value** को subscribe करने देता है जो वो पढ़ता है, और React-Redux re-render छोड़ देता है जब वो
   value पिछली बार के `Object.is`-बराबर हो। **यही** पूरी वजह है कि cart Redux में है।
2. **Middleware।** **हर action** पर logic चलाने की जगह, किसी component की lifecycle से बाहर — persistence,
   analytics, logging। `src/store/persistence.ts:67` ठीक यही है।

साथ में: DevTools time-travel, और वाक़ई शानदार debugging।

---

**SLICES।** `createSlice` एक ही object से action types, action creators और reducer — तीनों बना देता है
(`cartSlice.ts:37`)। कोई action-type constants नहीं, कोई switch नहीं। Action type
`` `${name}/${reducerKey}` `` से बनता है — और यही middleware के `type.startsWith('cart/')` check को काम
करने देता है।

---

**IMMER — और वो बेहद ज़रूरी स्पष्टीकरण।**

ये इस section की सबसे क़ीमती चीज़ है, क्योंकि ये लगातार पूछा जाता है और लगातार ग़लत जवाब मिलता है।

`cartSlice.ts:50` देखो — `existing.quantity = ...` और `state.lines.push(...)`. ये Redux का पहला नियम
तोड़ता दिखता है। तोड़ता नहीं है, और file का अपना जवाब यही है जो देना चाहिए (`cartSlice.ts:41`):

> *"सीधी mutation पर ध्यान दो। Redux Toolkit हर reducer को **Immer** के अंदर चलाता है, जो तुम्हें एक
> **draft proxy** देता है और **तुम्हारी mutations को patch set की तरह रिकॉर्ड** करता है, फिर उनसे **एक
> बिल्कुल नई immutable state बनाता** है। तो ये अब भी immutable updating **है** — **store ने वो object कभी
> देखा ही नहीं जिसे तुमने mutate किया।** Interviews में "अरे, reducers तो pure होने चाहिए थे न?" वाली
> उलझन का सबसे बड़ा स्रोत यही है: **reducer pure है, Immer बस उसे एक सुविधाजनक API देता है।** इकलौता नियम:
> **draft को mutate करना और value return करना — दोनों एक साथ कभी मत करो।**"*

**Immer असल में कैसे काम करता है** (ये बता पाना चाहिए):

1. Immer तुम्हारी `state` को एक **JavaScript `Proxy`** में लपेटता है — वही "draft"।
2. Draft से पढ़ी गई हर property intercept होती है और, अगर object है, तो अपने draft proxy में लपेट दी जाती
   है (आलस्य से — जिन शाखाओं को छुआ नहीं, वो कभी copy नहीं होतीं)।
3. हर **write** intercept होती है। Immer असली object को **mutate नहीं करता।** वो **जिस node पर लिखा जा रहा
   है उसकी copy** बनाता है (copy-on-write), बदलाव copy पर लगाता है, और उसके ancestors को "बदला हुआ" चिह्नित
   कर देता है।
4. आख़िर में `produce` draft पर चलकर एक **नया state tree** बनाता है, और जिन शाखाओं को तुमने *नहीं* छुआ,
   उन्हें पुराने tree के साथ **structurally share** कर देता है।

तो reducer के अंदर `state.lines.push(...)` एक **नया `lines` array** और **नया `cart` object** बनाता है,
जबकि `state.someOtherKey` **बिल्कुल वही reference** रहता है। यही structural sharing `useSelector` के
`Object.is` bail-outs को काम करने देता है।

---

**STORE।** `configureStore` (`src/store/index.ts:20`) पुराने `createStore` से क्यों बेहतर — और ये "RTK
असल में देता क्या है" का बढ़िया जवाब है: वो DevTools जोड़ता है, redux-thunk जोड़ता है, और — **वो हिस्सा जो
लोग भूल जाते हैं** — दो dev-only checks लगाता है:

- **Immutability check**: चेतावनी देता है अगर reducer ने Immer के draft के **बाहर** state mutate की — जिससे
  वो पागल कर देने वाला bug बनता है जहाँ **state बदलती है पर कुछ re-render नहीं होता**, क्योंकि reference
  बदला ही नहीं।
- **Serializability check**: चेतावनी देता है जब कोई `Date`, `Map`, `Promise` या class instance store में
  पहुँच जाए — जो time-travel debugging और persistence को चुपचाप तोड़ देता है।

दोनों production में बंद हैं, तो runtime पर मुफ़्त हैं।

**`preloadedState` से rehydration, HYDRATE action से नहीं** (`:26`): *"इसका मतलब है कि **पहले ही render पर
cart मौजूद है** — कोई ख़ाली-फिर-भरा हुआ flash नहीं, कोई अतिरिक्त render pass नहीं।"*

**Typed hooks — हमेशा यही import करो** (`:48`)। और `RootState` **store से inferred** है, हाथ से लिखा नहीं
— *"तो types असली reducer map से कभी अलग नहीं हो सकते — एक slice जोड़ो और RootState ख़ुद update हो जाएगा।"*

---

**MEMOIZED SELECTORS।** पूरा विवरण `docs/05-performance.md` §8 में। सार: primitive लौटाने वाले selectors
को memoize की ज़रूरत नहीं; **object/array लौटाने वाले को ज़रूर चाहिए**, वरना हर call पर नया reference →
`Object.is` हमेशा false → **पूरी app के हर dispatch पर re-render**।

और ध्यान दो कि **business rules selector में हैं**, एक ईमानदार चेतावनी के साथ (`:143`): *"Server checkout
पर ये सब दोबारा गिनता है — ये आँकड़े सिर्फ़ DISPLAY के लिए हैं और कभी वसूली जाने वाली रक़म के तौर पर भरोसे
के लायक नहीं।"*

---

**MIDDLEWARE।** **Middleware क्यों, `useEffect` क्यों नहीं** (`persistence.ts:54`): *"Middleware — किसी
component के `useEffect` के बजाय — क्योंकि **persistence STORE का गुण है, किसी component की lifecycle का
नहीं।** Effect में करोगे तो **वो component unmount होते ही cart चुपचाप save होना बंद कर देगा**, और वो उन
renders पर भी चलेगा जिनमें कुछ बदला ही नहीं।"*

**और `redux-persist` की जगह हाथ से क्यों** (`:6`): *"क्योंकि पूरा काम 30 lines का है, और library की
rehydration lifecycle (PERSIST/REHYDRATE actions, पहला paint रोकने वाला PersistGate, non-serializable-check
की छूटें) एक अकेली slice के लिए ढोने लायक असली जटिलता है।* **'एक library जोड़ लो' अपने आप senior जवाब नहीं
है — ये जानना कि library असल में देती क्या है, वो senior जवाब है।**"*

**दो production details जो लोग छोड़ देते हैं:**

**1. Storage key को version दो।** (`:14`) *"Key में `v1` पर ध्यान दो। **Cart का shape बदलकर बिना version
किए deploy कर दो, और हर लौटता user कल का shape आज के reducer में rehydrate करेगा।**"*

**2. localStorage पर कभी भरोसा मत करो।** (`:28`) *"User उसे edit कर सकता है, कोई पुराना build अलग shape
लिख चुका हो सकता है, कोई browser extension उसे corrupt कर सकता है। **Reducer तक पहुँचने से पहले validate
करो**, वरना एक ख़राब entry अगली बूट पर सफ़ेद-screen crash बन जाएगी।"*

---

### Common mistakes

#### ❌ BROKEN — mutating outside the Immer draft

```tsx
const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    applyDiscount(state, action) {
      // `lines` is captured in a closure, then mutated OUTSIDE the draft's proxy chain...
      const lines = state.lines;
      setTimeout(() => {                       // 🔥 async! The draft is already finalised.
        lines[0].price = lines[0].price * 0.9;
      }, 0);
    },
  },
});
// State appears to change (you mutated the finalised object) but the REFERENCE never changed,
// so useSelector's Object.is is true and NOTHING RE-RENDERS. RTK's immutability check catches
// this in dev — which is exactly why configureStore installs it.
```

#### ✅ FIXED — reducers are synchronous and pure. Async goes in a thunk or a middleware.

#### ❌ BROKEN — a non-serializable value in the store

```tsx
reducers: {
  setExpiry(state, action) {
    state.expiresAt = new Date();   // 🔥 a Date object. RTK's serializability check warns.
  },
}
```

#### ✅ FIXED

```tsx
state.expiresAt = Date.now();       // a number. Serializable, persistable, time-travellable.
```

#### ❌ BROKEN — server state in a slice

See §1. This is the big one.

#### ❌ BROKEN — an inline selector returning an object

```tsx
const { count, subtotal } = useAppSelector((s) => ({
  count: s.cart.lines.length,
  subtotal: s.cart.lines.reduce((n, l) => n + l.price, 0),
}));
// 🔥 New object every call → Object.is always false → re-renders on EVERY dispatch in the app.
```

#### ✅ FIXED — `src/store/cartSlice.ts:140`

```tsx
const totals = useAppSelector(selectCartTotals);   // memoized; identity is stable
```

### Performance considerations

- `useSelector` runs its selector after **every** dispatched action, anywhere. Keep selectors cheap;
  `createSelector` anything expensive or object-returning.
- Immer's copy-on-write means **structural sharing**: untouched branches keep their references, so
  selectors reading them bail out. This is what makes Redux fast, and it's why mutating outside the draft
  breaks everything.
- The dev-only immutability and serializability checks **do** cost time — they deep-scan the state on
  every action. On a very large store this can be noticeable *in development*. They're off in production.
- `dispatch` is **referentially stable forever** — pass it to memoized children freely. This is why
  `useAddToCart`'s `useCallback([dispatch, toast])` is effectively permanent
  (`src/features/products/hooks/useAddToCart.ts:46`).

### When to use / when NOT to use

| Use Redux | Do NOT use Redux |
|---|---|
| Client state read by **many** components that each need a **slice** (the cart) | **Server state** — that's React Query |
| You need **middleware** (persistence, analytics, logging) | State used by one component — that's `useState` |
| You want time-travel debugging on a complex flow | Theme/auth — Context is enough and simpler |
| The state is genuinely app-wide and high-frequency | You've been told "real apps use Redux" |

**Blunt version:** Redux in 2024 is a **smaller, sharper tool** than it was in 2018. It is no longer where
your API data goes. It is where *client* state that needs **selectors** and **middleware** goes. In this
app, that is exactly one thing: the cart. And a `uiSlice` for a couple of app-wide booleans. That's it —
and that is the correct amount of Redux.

---
## 6. React Query (TanStack Query)

### 🇬🇧 English

**Concept.** React Query is an **asynchronous state manager** — in practice, a **cache** for server state,
with a set of rules about when a cached value is allowed to be believed.

It is **not** a data-fetching library. It does not fetch anything; *you* supply the `queryFn` (this project
uses axios, via `src/lib/apiClient.ts`). What React Query owns is everything *around* the fetch: caching,
deduplication, staleness, background refetching, retries, garbage collection, and invalidation.

---

**THE CACHE, `staleTime`, and `gcTime`.**

Two timers, constantly confused, and the difference is a guaranteed interview question.

`src/lib/queryClient.ts:24`:

```tsx
queries: {
  // How long data is considered fresh. Within this window, remounting a component
  // that uses the same key serves the cache with ZERO network requests.
  // The default is 0 — meaning every mount refetches — which is why apps that
  // "feel slow" so often just need a staleTime.
  staleTime: 60_000,

  // How long an unused (no observers) cache entry survives before garbage
  // collection. Longer than staleTime so back-navigation is instant: the data
  // renders from cache immediately, then revalidates in the background.
  gcTime: 5 * 60_000,
  // ...
}
```

| | `staleTime` | `gcTime` (was `cacheTime` in v4) |
|---|---|---|
| **Answers** | "Is this data still **trustworthy**?" | "Should I still **keep** this data?" |
| **Applies while** | the query **has observers** (is mounted) | the query has **zero** observers (is unmounted) |
| **Default** | `0` — data is stale **immediately** | `5 minutes` |
| **On expiry** | the next mount/focus/reconnect **refetches in the background** | the cache entry is **deleted** |
| **Key consequence** | `staleTime: 0` means **every mount refetches** | too short and back-navigation shows a spinner |

**The lifecycle, concretely:**

1. `useProducts({ q: 'lamp' })` mounts → cache miss → fetch → data cached, marked **fresh**.
2. Within `staleTime` (30s for this query), any other component with the same key gets the cached data
   **instantly, with no request.**
3. After `staleTime`, the data is **stale** — still rendered immediately (never a spinner!), but React
   Query will **refetch in the background** on the next mount / window focus / reconnect.
4. The component unmounts. The query now has **zero observers**. `gcTime` starts.
5. The user navigates back within `gcTime` → **the data renders instantly from cache**, then revalidates.
6. `gcTime` expires with no observers → the entry is **deleted**. The next mount is a cold cache miss.

**`staleTime` is the single most impactful setting in React Query**, and its default of `0` is why so
many apps refetch constantly and "feel slow". This project sets a sensible global default (60s) and tunes
it per query: 30s for the catalogue (`src/features/products/hooks/useProducts.ts:46` —
*"the catalogue is not a trading terminal"*), 60s for a product detail
(`src/features/products/hooks/useProduct.ts:17`), 60s for orders
(`src/features/orders/hooks/useOrders.ts:46` — *"orders change rarely"*).

---

**QUERY KEYS and PREFIX-BASED INVALIDATION.**

A query key is an **array that uniquely identifies a question**. React Query hashes it **structurally**
(deterministically, including nested objects — key order doesn't matter), and two components with the same
key share one cache entry and one in-flight request.

**The critical property: invalidation is PREFIX-based.** `invalidateQueries({ queryKey: ['products'] })`
matches **every key that starts with `['products']`**. That only works if your keys are built
**consistently** — which is why this project centralises them. `src/lib/queryKeys.ts:3`:

> *"Why not just write `useQuery({ queryKey: ['products', page, q] })` inline? Because cache invalidation
> is **prefix-based**... That only works if the keys are built consistently. **Inline keys drift** — one
> file writes `['product', id]`, another writes `['products', 'detail', id]` — and then a mutation
> **silently fails to refresh half the screen.** Centralising them makes the hierarchy an enforced
> contract."*

```tsx
// src/lib/queryKeys.ts:21
export const keys = {
  products: {
    all: ['products'] as const,
    lists: () => [...keys.products.all, 'list'] as const,
    list: (filters: ProductQuery) => [...keys.products.lists(), filters] as const,
    infinite: (filters: ProductQuery) => [...keys.products.all, 'infinite', filters] as const,
    details: () => [...keys.products.all, 'detail'] as const,
    detail: (slug: string) => [...keys.products.details(), slug] as const,
    related: (id: number) => [...keys.products.all, 'related', id] as const,
  },
  orders: {
    all: ['orders'] as const,
    lists: () => [...keys.orders.all, 'list'] as const,
    detail: (id: number) => [...keys.orders.all, 'detail', id] as const,
  },
  // ...
} as const;
```

The hierarchy this creates (`src/lib/queryKeys.ts:12`):

```
['products']                        -> everything product-related
['products', 'list']                -> every list, any filter
['products', 'list', { ...filters}] -> one specific filtered list
['products', 'detail', slug]        -> one product
```

> *"So after editing a product in the admin panel, invalidating `keys.products.all` refreshes the
> catalogue, the detail page, and the admin table **in one call.**"*

---

**`placeholderData: keepPreviousData` vs `initialData` — a favourite interview distinction.**

`src/features/products/hooks/useProducts.ts:9` calls `keepPreviousData` *"the single most important line
here"*:

> ***WITHOUT IT:** every filter change produces a new query key, the new key has no cached data, so `data`
> is `undefined` and `isPending` is true — **the grid unmounts and is replaced by skeletons on EVERY
> KEYSTROKE.** The page flickers, the scroll position jumps, and the layout shifts twice per character
> typed.*
>
> ***WITH IT:** React Query keeps serving the previous key's data while the new key loads, and flags it as
> `isPlaceholderData`. The grid stays on screen, we dim it to ~60% opacity to signal 'this is stale,
> fresher data is coming', and it swaps in place when it lands."*

**And the distinction itself** (`src/features/products/hooks/useProducts.ts:20`):

| | `initialData` | `placeholderData` |
|---|---|---|
| **What it is** | **Seed data for the cache** | **Display-only data** |
| Enters the cache? | **Yes** — it is treated as REAL, cached data for that key | **No** — never persisted |
| Participates in `staleTime`? | **Yes** — with `staleTime > 0` it can **suppress the fetch entirely** | **No** — the fetch always runs |
| `isPlaceholderData` | `false` | `true` — so the UI can tell |
| Use it when | you genuinely **already have the server's answer** (an SSR payload; seeding a detail page from a list item) | you want **something on screen** that you know is **not** the answer to *this* key |

> *"Getting these backwards is how you end up with a **'why does my list show the wrong page's data even
> after a refetch?'** bug: `initialData` told React Query the stale page **WAS** the fresh data for the
> new key."*

`src/features/orders/hooks/useOrders.ts:34` uses it too, and notes the v5 API change:
> *"Note this replaced v4's `keepPreviousData: true` boolean in React Query v5."*

---

**OPTIMISTIC UPDATES WITH ROLLBACK.**

The five-step recipe: **cancelQueries → snapshot → optimistic write → onError rollback → onSettled
invalidate.**

`src/features/orders/hooks/useUpdateOrderStatus.ts:26` is the reference implementation:

```tsx
export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<Order, ApiError, UpdateStatusVars, { previous?: Order }>({
    mutationFn: ({ orderId, status }) => api.patch<Order>(`/orders/${orderId}/status`, { status }),

    onMutate: async ({ orderId, status }) => {
      // 1. CANCEL in-flight reads for this key FIRST.
      //    An already-running GET that resolves AFTER our optimistic write would overwrite it
      //    with pre-mutation data, and the UI would visibly snap back to the old status.
      await queryClient.cancelQueries({ queryKey: keys.orders.detail(orderId) });

      // 2. SNAPSHOT the current value. This is what we roll back to.
      const previous = queryClient.getQueryData<Order>(keys.orders.detail(orderId));

      // 3. OPTIMISTIC WRITE — update the cache as if the server already said yes.
      if (previous) {
        queryClient.setQueryData<Order>(keys.orders.detail(orderId), { ...previous, status });
      }

      // Whatever we return here lands in `context` in onError/onSettled.
      return { previous };
    },

    // 4. ROLLBACK on failure.
    onError: (error, { orderId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(keys.orders.detail(orderId), context.previous);
      }
      toast(error.message, 'error');
    },

    onSuccess: (order) => {
      toast(`Order ${order.orderNumber} is now ${order.status}.`, 'success');
    },

    // 5. INVALIDATE regardless, to reconcile with the server's truth.
    onSettled: (_data, _error, { orderId }) => {
      void queryClient.invalidateQueries({ queryKey: keys.orders.detail(orderId) });
      // The lists show the status column too, so they are stale as well.
      void queryClient.invalidateQueries({ queryKey: keys.orders.lists() });
    },
  });
}
```

**Why `cancelQueries` is step 1 and not optional** (`:35`): an in-flight `GET` that resolves *after* your
optimistic `setQueryData` would **overwrite your optimistic value with pre-mutation data**, and the UI
would visibly snap back to the old status for no apparent reason. This is the race condition that makes
hand-rolled optimistic updates flaky.

**Why `onSettled` invalidates on both success AND failure** (`:22`):
> *"On success it reconciles our guess with the server's truth (which may include fields we did not touch,
> like an `updatedAt`); on failure it re-reads after the rollback so we cannot be left displaying a stale
> optimistic value if the rollback and a concurrent refetch interleave badly."*

**AND — the decision NOT to be optimistic is equally important.**
`src/features/checkout/hooks/useCheckout.ts:6`:

> *"Note what it does NOT do: **no optimistic update.** Optimism is for **cheap, reversible, near-certain**
> writes (toggling a like). **Placing an order is none of those** — it can fail on stock, on payment, on
> validation — and rendering a fake 'order placed' screen that we then have to snatch back is far worse
> than a two-second spinner. **Choosing NOT to be optimistic is as much of a design decision as choosing
> to be, and knowing the difference is the actual interview answer.**"*

And, in the same file:
> *"`retry: false` for the same reason: **`POST /orders` is not idempotent.** React Query's default retry
> would happily **place the same order three times** if the response was lost on a flaky network. Retries
> are safe for GETs and for writes with an **idempotency key** — not for a bare POST that debits stock."*

Which is also why `src/lib/queryClient.ts:52` sets `retry: false` on **all** mutations globally:
> *"A mutation is a side effect (charge a card, place an order). Retrying it automatically risks doing it
> twice."*

**Contrast the two.** `useUpdateOrderStatus` **is** optimistic (`:15`):
> *"The write is a single enum column, the admin already knows what the value should be, the failure rate
> is near zero, and rolling back is trivial. **Making an admin wait 400ms and watch a spinner to change a
> dropdown they will change forty more times in the next hour is a worse experience than the vanishingly
> rare rollback.**"*

Two mutations, opposite decisions, both correct. That's the answer.

**And the invalidation blast radius** — `src/features/checkout/hooks/useCheckout.ts:28`:

```tsx
onSuccess: (order) => {
  // Seed the detail cache with the order the server just handed us. The confirmation page
  // renders instantly instead of firing GET /orders/:id for data we are already holding.
  queryClient.setQueryData(keys.orders.detail(order.id), order);

  // Two invalidations, two distinct reasons:
  //  - orders.all:   the user has a new order; every list of orders is now wrong.
  //  - products.all: placing an order DECREMENTED STOCK on the server. The catalogue, the
  //                  product detail page and the admin table are all holding stale stock counts.
  //                  Forgetting this is how a user adds a now-sold-out item straight back to the cart.
  void queryClient.invalidateQueries({ queryKey: keys.orders.all });
  void queryClient.invalidateQueries({ queryKey: keys.products.all });
},
```

**"What else did this mutation invalidate?"** is a question people forget to ask, and the stock-count
example is exactly the kind of bug it prevents.

---

**INFINITE QUERIES.** `src/features/products/hooks/useInfiniteProducts.ts:33`:

```tsx
export function useInfiniteProducts(query: ProductQuery) {
  const canonical = canonicalizeQuery(query);
  // `page` is owned by the infinite query's pageParam machinery, not by the caller.
  const { page: _ignoredPage, ...filters } = canonical;

  return useInfiniteQuery({
    queryKey: keys.products.infinite(filters),
    queryFn: ({ pageParam, signal }) => fetchProducts({ ...filters, page: pageParam }, signal),
    initialPageParam: 1,
    // Returning `undefined` is how you say "there is no next page" — that is what flips
    // `hasNextPage` to false. Deriving it from the SERVER's `hasNextPage` rather than from
    // `items.length === pageSize` avoids the classic off-by-one where a final page that
    // happens to be exactly full makes the UI fetch one more, empty page.
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
    staleTime: 30_000,
    maxPages: 20,
  });
}
```

**The under-discussed cost** (`:52`):
> *"a background refetch **re-fetches EVERY page currently held, sequentially.** Scroll to page 40, tab
> away, tab back, and you fire **40 requests** and hold 40 pages of products in memory. `maxPages` caps the
> window (old pages are dropped from the far end), bounding both the memory and the refetch."*

**And the offset-vs-cursor trade-off** (`:9`), which is a genuinely senior thing to be able to discuss:
> *"**DUPLICATES:** you load page 1 (items 1-12). Someone inserts a new product that sorts to the top.
> Page 2 is now items 13-24 of a list that shifted down by one — so the old item 12 is served again and
> **appears twice** in your accumulated array.*
> ***SKIPPED ITEMS:** the mirror image... **Nobody ever notices this one in QA** — it just quietly
> under-reports.*
> ***COST:** `OFFSET 10000 LIMIT 12` still makes the database **walk and discard 10,000 rows**.*
>
> *A **CURSOR** fixes all three... What you give up is random page access — you cannot ask a cursor API for
> 'page 7' — **which is exactly why the paginated catalogue and the infinite catalogue can genuinely want
> different backends.**"*

---

**Two more details worth stealing.**

**Retry only what a retry could fix.** `src/lib/queryClient.ts:40`:
> *"Never retry a 4xx: a 404 will still be a 404, and retrying a 401 three times just slows the redirect
> to the login page. Only retry what a retry could actually fix — 5xx and network failures."*
And `retryDelay` is capped exponential backoff (`:50`): *"Hammering a struggling server at a fixed
interval is how a partial outage becomes a full one."*

**Request cancellation.** Every `queryFn` in this project takes `{ signal }` and passes it to the fetch
(`useProducts.ts:41`, `useProduct.ts:15`, `useInfiniteProducts.ts:42`). React Query passes an
`AbortSignal`; when the query is cancelled (component unmounts, a new key supersedes it,
`cancelQueries` runs), the in-flight HTTP request is **actually aborted** — not just ignored.

**Conditional queries.** `src/features/products/hooks/useProduct.ts:10`:
> *"`slug!` is safe only because `enabled` gates the fetch. **The key still has to be built
> unconditionally** — hooks cannot be called conditionally — and a key of `['products','detail',
> undefined]` would be a real (useless) cache entry, so we coerce to `''` and simply never run the query."*

### 🇮🇳 हिंदी

**Concept.** React Query एक **asynchronous state manager** है — व्यवहार में, server state का एक **cache**,
और उन नियमों का समूह जो तय करते हैं कि कब किसी cached value पर भरोसा किया जा सकता है।

वो **data-fetching library नहीं है।** वो कुछ fetch करता ही नहीं; `queryFn` *तुम* देते हो (ये project axios
इस्तेमाल करता है)। React Query fetch के **आस-पास** की हर चीज़ का मालिक है: caching, deduplication,
staleness, background refetching, retries, garbage collection, invalidation।

---

**CACHE, `staleTime`, और `gcTime`।** दो timers, जिन्हें लोग लगातार गड्डमड्ड करते हैं, और ये फ़र्क़ पक्का
पूछा जाता है।

- **`staleTime`** — *"क्या ये data अब भी भरोसेमंद है?"* Query के **observers होते हुए** लागू। Default `0` —
  यानी data **तुरंत** stale। इसीलिए **हर mount refetch करता है**, और इसीलिए *"जो apps 'धीमी लगती' हैं,
  उन्हें अक्सर बस एक staleTime चाहिए होता है"* (`queryClient.ts:27`)।
- **`gcTime`** (v4 में `cacheTime`) — *"क्या ये data अब भी रखूँ?"* Query के **शून्य observers होने पर** लागू।
  Default `5 मिनट`। ख़त्म होते ही entry **मिटा दी जाती है**।

`staleTime` इसलिए `gcTime` से कम रखा जाता है ताकि **back-navigation तुरंत हो**: data cache से फ़ौरन render
हो, और background में revalidate हो जाए।

---

**QUERY KEYS और PREFIX-आधारित INVALIDATION।** Query key एक **array है जो एक सवाल की पहचान** है। React
Query उसे **structurally** hash करता है, और एक ही key वाले दो components एक ही cache entry और एक ही
in-flight request साझा करते हैं।

**अहम गुण: invalidation PREFIX-आधारित है।** `invalidateQueries({ queryKey: ['products'] })` **हर उस key
से मेल खाती है जो `['products']` से शुरू होती है।** ये तभी काम करता है जब keys **एक जैसी बनें** — इसीलिए
ये project उन्हें एक जगह रखता है (`src/lib/queryKeys.ts:3`): *"Inline keys बहक जाती हैं — एक file
`['product', id]` लिखती है, दूसरी `['products', 'detail', id]` — और फिर कोई mutation **चुपचाप आधी screen
refresh करने में नाकाम रहती है।**"*

---

**`placeholderData: keepPreviousData` बनाम `initialData` — पसंदीदा interview फ़र्क़।**

`useProducts.ts:9` `keepPreviousData` को *"यहाँ की सबसे ज़रूरी line"* कहता है: **इसके बिना** हर filter
बदलाव नई query key बनाता है, नई key के पास cached data नहीं, तो `data` `undefined` और `isPending` true —
**grid unmount होकर हर keystroke पर skeletons बन जाती है।**

- **`initialData`** = **cache के लिए seed data**। React Query उसे उस key का **असली, cached** data मानता है:
  वो persist होता है, `staleTime` में हिस्सा लेता है (तो `staleTime > 0` पर वो fetch को **पूरी तरह रोक भी
  सकता है**), और `isPlaceholderData` false रहता है।
- **`placeholderData`** = **सिर्फ़ दिखाने का data**। वो cache में जाता ही नहीं, fetch को रोकता नहीं, और
  flag कर दिया जाता है ताकि UI फ़र्क़ बता सके।

*"इन्हें उल्टा कर दो और तुम्हें ये bug मिलेगा: **'refetch के बाद भी मेरी list ग़लत page का data क्यों दिखा
रही है?'** — क्योंकि `initialData` ने React Query से कह दिया कि बासी page **ही** नई key का ताज़ा data है।"*

---

**ROLLBACK के साथ OPTIMISTIC UPDATES।** पाँच क़दम: **cancelQueries → snapshot → optimistic write → onError
rollback → onSettled invalidate।** `useUpdateOrderStatus.ts:26` reference implementation है।

**`cancelQueries` पहला क़दम क्यों है और वैकल्पिक क्यों नहीं** (`:35`): जो `GET` पहले से चल रहा है और
तुम्हारे optimistic `setQueryData` के **बाद** resolve होगा, वो **तुम्हारी optimistic value को
pre-mutation data से overwrite** कर देगा, और UI बिना किसी वजह के पुराने status पर वापस झटका खा जाएगी।
यही वो race condition है जो हाथ से लिखे optimistic updates को लड़खड़ाती है।

**और optimistic *न* होने का फ़ैसला भी उतना ही ज़रूरी है।** `useCheckout.ts:6`: *"Optimism **सस्ते,
वापस लेने योग्य, लगभग निश्चित** writes के लिए है (like toggle करना)। **Order देना इनमें से कुछ भी नहीं है**
— वो stock पर, payment पर, validation पर fail हो सकता है — और एक नक़ली 'order placed' screen दिखाकर फिर
छीन लेना दो-सेकंड के spinner से कहीं बुरा है।* **Optimistic *न* होना उतना ही सोचा-समझा design फ़ैसला है
जितना optimistic होना, और यही फ़र्क़ जानना असली interview जवाब है।"**

और उसी file में: *"`retry: false` इसी वजह से: **`POST /orders` idempotent नहीं है।** React Query का default
retry, अगर response किसी लड़खड़ाते network पर खो गया, तो **वही order तीन बार दे देगा।**"*

**दो mutations, उल्टे फ़ैसले, दोनों सही।** `useUpdateOrderStatus` **optimistic है** (`:15`) क्योंकि *"write
एक अकेला enum column है, admin को पहले से पता है value क्या होनी चाहिए, failure rate लगभग शून्य है, और
rollback मामूली है।"*

**और invalidation का दायरा** (`useCheckout.ts:28`): order देने से server पर **stock घटा** — तो catalogue,
product detail page और admin table सब बासी stock counts पकड़े बैठे हैं। *"ये भूल जाना ही वो तरीक़ा है
जिससे user अभी-अभी बिक चुका item सीधे cart में वापस डाल देता है।"* **"इस mutation ने और क्या बासी किया?"**
— ये सवाल लोग पूछना भूल जाते हैं।

---

**INFINITE QUERIES।** `useInfiniteProducts.ts:33`. **कम चर्चा वाली क़ीमत** (`:52`): *"background refetch
**अभी पकड़े हुए हर page को, क्रम से, दोबारा fetch करता है।** Page 40 तक scroll करो, tab बदलो, वापस आओ — और
तुम **40 requests** दाग दोगे।"* `maxPages: 20` उस window को cap करता है।

**और offset-बनाम-cursor का trade-off** (`:9`) — इस पर बात कर पाना सच में senior होने की निशानी है:
**DUPLICATES** (कोई नया product ऊपर जुड़ा, list खिसकी, पुराना item 12 दोबारा आ गया), **SKIPPED ITEMS**
(इसका उल्टा — *"QA में ये किसी को कभी नहीं दिखता"*), और **COST** (`OFFSET 10000 LIMIT 12` में database
अब भी 10,000 rows चलकर फेंकता है)। **Cursor** तीनों ठीक करता है, लेकिन random page access छीन लेता है —
*"और ठीक इसीलिए paginated catalogue और infinite catalogue को सच में अलग backends चाहिए हो सकते हैं।"*

---

### Common mistakes

#### ❌ BROKEN — useEffect + useState instead of React Query

```tsx
const [products, setProducts] = useState<Product[]>([]);
const [isLoading, setIsLoading] = useState(true);

useEffect(() => {
  setIsLoading(true);
  fetch(`/api/products?q=${query}`)
    .then((r) => r.json())
    .then((d) => { setProducts(d.items); setIsLoading(false); });
}, [query]);
```

Bugs, in order of how soon they'll bite you: **no cleanup** → a race condition where a slow response for
"lam" lands *after* the fast one for "lamp" and overwrites it with the wrong results; no error handling; no
cache; no deduplication; no retry; refetches from scratch on every mount.

#### ✅ FIXED — `src/features/products/hooks/useProducts.ts:34`

The race condition alone is worth the library: React Query keys the cache by the query, so a late response
for an old key **cannot** overwrite the current one, and the `signal` aborts it anyway.

#### ❌ BROKEN — `initialData` where you meant `placeholderData`

```tsx
useQuery({
  queryKey: keys.products.list(filters),
  queryFn: () => fetchProducts(filters),
  initialData: previousPageData,   // 🔥 "This IS the data for this key."
  staleTime: 30_000,               //     Combined with staleTime, the fetch NEVER RUNS.
});
// The user changes the filter and sees the OLD results, forever, with no loading state and no
// indication anything is wrong.
```

#### ✅ FIXED

```tsx
placeholderData: keepPreviousData,   // "Show this while the real fetch runs." Flagged as placeholder.
```

#### ❌ BROKEN — optimistic update without cancelQueries

```tsx
onMutate: ({ orderId, status }) => {
  const previous = queryClient.getQueryData(keys.orders.detail(orderId));
  queryClient.setQueryData(keys.orders.detail(orderId), { ...previous, status });
  return { previous };
  // 🔥 An in-flight GET resolves 50ms later with the OLD status and overwrites your optimistic
  //    write. The UI snaps back. The user clicks again. Same thing. They file a bug.
},
```

#### ✅ FIXED — `src/features/orders/hooks/useUpdateOrderStatus.ts:38`

```tsx
await queryClient.cancelQueries({ queryKey: keys.orders.detail(orderId) });   // FIRST
```

#### ❌ BROKEN — putting the cart in React Query

```tsx
const { data: cart } = useQuery({ queryKey: ['cart'], queryFn: () => [] });
// gcTime will EVICT YOUR CART after 5 minutes of the component being unmounted.
// You are using a cache as a store.
```

### Performance considerations

- **`staleTime` is the biggest lever.** The default of `0` means every mount refetches. Setting it to even
  30s eliminates most of the network traffic in a typical SPA.
- **Deduplication is automatic.** Three components calling `useProducts(sameQuery)` fire **one** request.
- **`gcTime > staleTime`** so back-navigation is instant (`src/lib/queryClient.ts:32`).
- **`maxPages` on infinite queries** bounds both memory and refetch cost
  (`src/features/products/hooks/useInfiniteProducts.ts:56`).
- **`refetchOnWindowFocus: false`** globally here (`src/lib/queryClient.ts:38`) — *"Refetching on every
  window focus is noisy for a catalogue; it makes sense for a dashboard."* Turn it on per-query where it
  earns its keep. This is a judgement call, not a default to cargo-cult in either direction.
- **Canonicalise your keys** (`src/features/products/hooks/useProducts.ts:35`) — `{ q: '' }` and `{}` must
  not be two cache entries for the same result set.

### When to use / when NOT to use

| React Query | Not React Query |
|---|---|
| Anything from an API | The cart (client state — `gcTime` will evict it) |
| Anything that can change without you | The theme |
| Data read by many components (dedupe!) | Form state (use react-hook-form) |
| Anything where you'd hand-write `isLoading`/`error` | Anything synchronous |

---

## 7. Zustand / Jotai / MobX — a fair comparison

### 🇬🇧 English

**Why this section exists.** "Why not Zustand?" is a real interview question and it deserves a real answer,
not tribalism. All of these are good libraries. They differ in **mental model**, and the right one depends
on what you're modelling.

---

**Zustand** — *"a store, but tiny."*

```tsx
import { create } from 'zustand';

interface CartStore {
  lines: CartLine[];
  addItem: (product: Product) => void;
  clear: () => void;
}

export const useCartStore = create<CartStore>((set) => ({
  lines: [],
  addItem: (product) =>
    set((state) => ({ lines: [...state.lines, toLine(product)] })),
  clear: () => set({ lines: [] }),
}));

// In a component — note the SELECTOR. This is the key feature.
const count = useCartStore((s) => s.lines.length);       // re-renders only when the count changes
const addItem = useCartStore((s) => s.addItem);          // stable — never re-renders
```

- **Model:** one (or several) stores, outside React, with **selector-based subscription**.
- **What it gets right:** it has the one thing Context lacks — **selectors** — with almost none of Redux's
  ceremony. **No provider.** No actions, no reducers, no dispatch. ~1KB.
- **Honest trade-offs:** no time-travel DevTools out of the box (there's a middleware); no enforced action
  log, so "what changed the state and why?" is harder to answer in a big team; a store outside React means
  you must think about SSR (one store per request) yourself; the lack of structure is a feature on a small
  team and a liability on a large one.
- **The honest answer to "why not Zustand here?":** *"Honestly, Zustand would work fine for this cart —
  it has the selectors, which is the only reason I'm not using Context. I chose RTK because the project is
  an interview-prep reference and Redux is what gets asked about, and because RTK's middleware pipeline
  gave me a natural home for the persistence layer (`src/store/persistence.ts`) and its dev-only
  immutability/serializability checks have caught real bugs. On a greenfield product, Zustand would be a
  perfectly defensible choice and a smaller bundle."*

That is a much better answer than defending Redux on principle.

---

**Jotai** — *"atomic state, bottom-up."*

```tsx
import { atom, useAtom } from 'jotai';

const cartLinesAtom = atom<CartLine[]>([]);
// A DERIVED atom. It recomputes only when cartLinesAtom changes, and only components that
// read THIS atom re-render.
const cartCountAtom = atom((get) => get(cartLinesAtom).reduce((n, l) => n + l.quantity, 0));

function CartBadge() {
  const [count] = useAtom(cartCountAtom);   // subscribes to the count, not the lines
  return <span>{count}</span>;
}
```

- **Model:** **bottom-up.** You define tiny, independent **atoms** and compose them into derived atoms.
  There's no "store"; the state graph *is* the store. Inspired by Recoil (which Meta effectively abandoned).
- **What it gets right:** the granularity is **automatic**. There is no such thing as an unmemoized selector
  bug, because dependency tracking is built into the atom graph. Excellent for state that is naturally a
  graph of small, interdependent values (a form builder, a canvas editor, a spreadsheet).
- **Honest trade-offs:** the mental model is genuinely different and takes a while; debugging a large atom
  graph is harder than reading a Redux action log; "where does this value come from?" is less obvious than
  with a single store.

---

**MobX** — *"observable state, automatic reactions."*

```tsx
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';

class CartStore {
  lines: CartLine[] = [];
  constructor() { makeAutoObservable(this); }

  addItem(product: Product) { this.lines.push(toLine(product)); }   // just mutate. Really.
  get count() { return this.lines.reduce((n, l) => n + l.quantity, 0); }   // derived, cached
}

const CartBadge = observer(() => <span>{cart.count}</span>);   // auto-tracks what it reads
```

- **Model:** **transparent reactive programming.** You mutate objects directly; MobX uses proxies to track
  *exactly which properties each component read during its render*, and re-renders precisely those
  components when precisely those properties change.
- **What it gets right:** the **least code** of any option, and the granularity is exact and automatic. `get
  count()` is a memoized derivation for free — no `createSelector`, no dep array. It is genuinely elegant.
- **Honest trade-offs:** the "magic" is a real cost — when something doesn't re-render, understanding *why*
  requires understanding MobX's tracking rules (a component that reads `cart` but not `cart.lines` won't
  react to `lines` changing). It is class-and-decorator-flavoured in a hooks world. Its popularity has
  declined sharply, so hiring and community support are thinner. Time-travel is not really a thing.

---

### The comparison table

| | **Redux Toolkit** | **Zustand** | **Jotai** | **MobX** | **Context** |
|---|---|---|---|---|---|
| **Selectors** | ✅ `useSelector` + `createSelector` | ✅ built in | ✅ automatic (atom graph) | ✅ automatic (proxy tracking) | ❌ **none** |
| **Provider needed** | Yes | **No** | Optional | No | Yes |
| **Boilerplate** | Medium (RTK cut it a lot) | **Very low** | Low | **Lowest** | Low |
| **Bundle** | ~12KB | **~1KB** | ~3KB | ~16KB | 0 (built in) |
| **DevTools / time travel** | ✅ **Best in class** | Via middleware | Basic | Weak | React DevTools only |
| **Middleware** | ✅ First-class | Basic | ❌ | ❌ | ❌ |
| **Mental model** | Actions → pure reducers | A store object with setters | Composable atoms | Observable mutation | Dependency injection |
| **Learning curve** | Medium | **Low** | Medium (different) | Medium (different) | Low |
| **Best for** | Large teams, audit trails, middleware | **Most new apps** | Graph-shaped, fine-grained state | Rapid dev, OO-friendly teams | Theme, auth, locale, DI |
| **Worst for** | Small apps (over-engineered) | Large teams needing enforced structure | Teams unfamiliar with the model | Teams who want explicitness | **High-frequency state** |

**The honest 2024 recommendation:**

1. **Is it server state?** → **React Query.** (This eliminates ~70% of what people were putting in Redux.)
2. **Is it URL-shaped?** → **The URL.** (§3.)
3. **Is it local?** → **`useState`/`useReducer`.**
4. **Is it low-frequency and global?** → **Context.**
5. **Does it need selectors?** → **Zustand** (new project) or **Redux Toolkit** (large team, you need
   middleware/DevTools/an audit trail, or Redux is already there).
6. **Is it a fine-grained graph of interdependent values?** → **Jotai.**

Note how far down the list you get before reaching a "state management library". That is the point of this
whole document.

### 🇮🇳 हिंदी

**ये section क्यों है।** "Zustand क्यों नहीं?" एक असली interview सवाल है और उसे असली जवाब चाहिए, गुटबाज़ी
नहीं। ये सब अच्छी libraries हैं। फ़र्क़ **मानसिक मॉडल** का है, और सही चुनाव इस पर निर्भर है कि तुम क्या
model कर रहे हो।

**Zustand** — *"store, पर छोटा-सा।"* Model: React के बाहर एक (या कई) stores, **selector-आधारित
subscription** के साथ। **जो सही करता है:** उसके पास वो एक चीज़ है जो Context में नहीं — **selectors** — और
Redux की लगभग सारी ceremony के बिना। **कोई provider नहीं।** ~1KB। **ईमानदार trade-offs:** box में
time-travel DevTools नहीं; कोई अनिवार्य action log नहीं, तो बड़ी team में "state किसने और क्यों बदली?"
का जवाब मुश्किल; React के बाहर store होने से SSR ख़ुद सोचना पड़ेगा; ढाँचे की कमी छोटी team में feature है
और बड़ी team में देनदारी।

**"यहाँ Zustand क्यों नहीं?" का ईमानदार जवाब:** *"सच कहूँ तो इस cart के लिए Zustand बिल्कुल चल जाता — उसमें
selectors हैं, और वही इकलौती वजह है कि मैं Context नहीं इस्तेमाल कर रहा। मैंने RTK चुना क्योंकि ये project
interview-prep का reference है और Redux ही पूछा जाता है, और क्योंकि RTK की middleware pipeline ने
persistence layer को स्वाभाविक घर दिया और उसके dev-only immutability/serializability checks ने असली bugs
पकड़े हैं। किसी नए product में Zustand बिल्कुल जायज़ चुनाव होता — और छोटा bundle भी।"*

ये Redux को सिद्धांत के नाम पर बचाने से कहीं बेहतर जवाब है।

**Jotai** — *"atomic state, नीचे से ऊपर।"* Model: छोटे-छोटे स्वतंत्र **atoms** define करो और उन्हें derived
atoms में जोड़ो। कोई "store" नहीं; state का graph ही store है। **जो सही करता है:** granularity **अपने-आप**
आती है — बिना memoize किए selector वाला bug हो ही नहीं सकता, क्योंकि dependency tracking atom graph में
बनी हुई है। **Trade-offs:** मानसिक मॉडल सच में अलग है; बड़े atom graph को debug करना Redux के action log
पढ़ने से मुश्किल है।

**MobX** — *"observable state, अपने-आप reactions।"* Model: **transparent reactive programming**। तुम objects
को सीधे mutate करते हो; MobX proxies से track करता है कि *हर component ने render के दौरान ठीक कौन-सी
properties पढ़ीं*, और ठीक वही components re-render करता है जब ठीक वही properties बदलती हैं। **जो सही करता
है:** सबसे कम code, और सटीक-स्वचालित granularity। `get count()` मुफ़्त में एक memoized derivation है।
**Trade-offs:** "जादू" की असली क़ीमत है — जब कुछ re-render न हो, तो *क्यों* समझने के लिए MobX के tracking
नियम समझने पड़ते हैं। Hooks की दुनिया में वो class-और-decorator के स्वाद वाला है। उसकी लोकप्रियता तेज़ी से
घटी है।

**ईमानदार 2024 सिफ़ारिश:** (1) Server state? → **React Query**। (2) URL जैसी? → **URL**। (3) Local? →
**`useState`/`useReducer`**। (4) कम बदलने वाली और global? → **Context**। (5) Selectors चाहिए? → **Zustand**
(नया project) या **Redux Toolkit** (बड़ी team, middleware/DevTools/audit trail चाहिए, या Redux पहले से है)।
(6) आपस में जुड़ी values का बारीक graph? → **Jotai**।

ध्यान दो कि "state management library" तक पहुँचने से पहले list कितनी नीचे चली जाती है। **यही इस पूरे
document का सार है।**

---

## 8. The decision table: where does this piece of state belong?

### 🇬🇧 English

Ask these questions **in order**. Stop at the first "yes".

| # | Question | If YES → | Example in this project |
|---|---|---|---|
| **1** | Did it come from **an API**? Can it change **without my app doing anything**? | **React Query** | Products, categories, orders, reviews (`src/features/products/hooks/`, `src/features/orders/hooks/`) |
| **2** | Would a user want to **share/bookmark** this view? Should **Back** undo it? Must it survive **F5**? | **The URL** | Search, category, price, rating, sort, page (`src/features/products/hooks/useProductFilters.ts`) |
| **3** | Does **only one component** use it? | **`useState`** in that component | The raw search input (`useProductFilters.ts:215`), `showPassword` (`src/features/auth/pages/LoginPage.tsx:20`) |
| **4** | Do **several values** have to change **together**, or must they **never contradict**? | **`useReducer`** | Auth status (`src/context/AuthContext.tsx:100`), the toast list (`src/context/ToastContext.tsx:61`) |
| **5** | Do **two siblings** need it? | **Lift it to their closest common ancestor** | `cartQuantities` (`src/features/products/hooks/useAddToCart.ts:35`) |
| **6** | Is it **global**, read by **many**, and does it change **rarely**? | **Context** (memoize the value!) | Theme (`src/context/ThemeContext.tsx`), auth (`src/context/AuthContext.tsx`) |
| **6b** | ...and do **many components only WRITE** it? | **Split into state + dispatch contexts** | Toasts (`src/context/ToastContext.tsx:57`) |
| **7** | Is it **global**, **high-frequency**, and do consumers need **selectors** or does it need **middleware**? | **Redux Toolkit** (or Zustand) | **The cart** (`src/store/cartSlice.ts`) |
| **8** | Is it **form** state? | **react-hook-form** (uncontrolled — see `docs/04-design-patterns.md` §5) | Login, register, checkout (`src/features/auth/pages/LoginPage.tsx:33`) |
| **9** | Can it be **computed** from something above? | **It is NOT state.** Compute it during render. | `query`, `activeFilters` (`useProductFilters.ts:115`, `:319`) |

**Question 9 is the one people fail**, and it is worth asking **first**, informally, about everything:
*"Can this be derived from existing state or props?"* If yes, it is not state, and putting it in state
(and syncing it with a `useEffect`) is the most common state-management bug in React. See §2.

### 🇮🇳 हिंदी

ये सवाल **क्रम से** पूछो। पहले "हाँ" पर रुक जाओ।

| # | सवाल | हाँ → | इस project में |
|---|---|---|---|
| **1** | क्या ये **API** से आया? क्या ये **मेरी app के कुछ किए बिना** बदल सकता है? | **React Query** | Products, orders, reviews |
| **2** | क्या user इसे **share/bookmark** करना चाहेगा? क्या **Back** को इसे undo करना चाहिए? क्या ये **F5** झेलना चाहिए? | **URL** | Search, category, sort, page (`useProductFilters.ts`) |
| **3** | क्या इसे **सिर्फ़ एक component** इस्तेमाल करता है? | उसी component में **`useState`** | कच्चा search input (`useProductFilters.ts:215`) |
| **4** | क्या **कई values** को **साथ** बदलना है, या उन्हें **कभी खंडन नहीं** करना चाहिए? | **`useReducer`** | Auth status (`AuthContext.tsx:100`) |
| **5** | क्या **दो siblings** को चाहिए? | **सबसे नज़दीकी साझा ancestor तक उठाओ** | `cartQuantities` (`useAddToCart.ts:35`) |
| **6** | क्या ये **global** है, **कई** पढ़ते हैं, और **कम** बदलता है? | **Context** (value memoize करो!) | Theme, auth |
| **6b** | …और क्या **कई components सिर्फ़ लिखते** हैं? | **State + dispatch contexts में बाँटो** | Toasts (`ToastContext.tsx:57`) |
| **7** | क्या ये **global**, **तेज़ी से बदलने वाला** है, और consumers को **selectors** या **middleware** चाहिए? | **Redux Toolkit** (या Zustand) | **Cart** (`cartSlice.ts`) |
| **8** | क्या ये **form** state है? | **react-hook-form** (uncontrolled) | Login, checkout |
| **9** | क्या ये ऊपर की किसी चीज़ से **निकाली जा सकती** है? | **तो वो state है ही नहीं।** Render के दौरान compute करो। | `query`, `activeFilters` |

**सवाल 9 पर ही लोग fail होते हैं**, और इसे अनौपचारिक तौर पर **सबसे पहले** हर चीज़ के बारे में पूछना
चाहिए: *"क्या ये मौजूदा state या props से derive हो सकती है?"* अगर हाँ, तो वो state नहीं है — और उसे state
में रखकर `useEffect` से sync करना React का सबसे आम state-management bug है।

---

## 9. Interview questions with answers

### Basic

---

**Q: What is the difference between `useState` and `useReducer`?**

**🇬🇧 A:** `useState` is for **one independent value**. `useReducer` is for **multiple values that must
change together, or must never contradict each other** — it centralises the transitions in one pure
function so illegal states become unrepresentable.

The wrong answer is *"useReducer is for complex state"* — "complex" isn't a criterion. The right framing is
`src/context/AuthContext.tsx:14`'s: with four separate `useState`s for `user`/`isLoading`/`error`/
`isBootstrapping`, the combination `isLoading: true` + a non-null `error` + a stale `user` is
*representable*, and an out-of-order response will eventually produce it. A reducer makes the status **one
value** that every action moves deterministically.

Bonus: `dispatch` is referentially stable for the component's lifetime, so it's safe to pass to memoized
children and omit from dep arrays.

**🇮🇳 A:** `useState` **एक स्वतंत्र value** के लिए है। `useReducer` **कई values के लिए जिन्हें साथ बदलना
है, या जिन्हें कभी एक-दूसरे का खंडन नहीं करना चाहिए** — वो सारे transitions एक pure function में समेट देता
है ताकि **illegal states unrepresentable** हो जाएँ।

ग़लत जवाब है *"useReducer complex state के लिए है"* — "complex" कोई criterion नहीं है। सही framing
`AuthContext.tsx:14` वाली है: चार अलग `useState` के साथ `isLoading: true` + non-null `error` + पुराना
`user` — ये combination **representable** है, और कोई out-of-order response देर-सवेर बना ही देगा। Reducer
status को **एक** value बना देता है जिसे हर action deterministically आगे बढ़ाता है।

---

**Q: What is "lifting state up"?**

**🇬🇧 A:** Moving state to the **closest common ancestor** of the components that need it, then passing it
down as props.

The follow-up that matters: **lift it to the *closest* ancestor, and no higher.** Lift too far and every
component below re-renders on every change. If the closest common ancestor turns out to be the app root,
that's a signal either that the state is genuinely global, or that your tree is wrong and **composition**
(passing `children`) would fix it without a context.

**🇮🇳 A:** State को उन components के **सबसे नज़दीकी साझा ancestor** में ले जाना, और फिर props से नीचे भेजना।

अहम follow-up: **सबसे *नज़दीकी* ancestor तक, उससे ऊपर नहीं।** बहुत ऊपर उठाओगे तो हर बदलाव पर नीचे का हर
component re-render होगा। अगर सबसे नज़दीकी साझा ancestor app का root निकले, तो या तो state सच में global है,
या तुम्हारा tree ग़लत है और **composition** (`children` भेजना) उसे बिना context के ठीक कर देगा।

---

### Intermediate

---

**Q: Redux vs Context API — which should I use?** *(This is a trick question.)*

**🇬🇧 A:** It's a trick question, because **they solve different problems.** They are not alternatives.

**Context is a dependency-injection mechanism.** It has no state of its own — `createContext` creates a
*channel*; `useState`/`useReducer` creates the state. Context just transports it past the components in
between. It is `props`, skipping the middle.

**Redux is a state container with selectors and middleware.**

The technical difference that decides it: **Context has no selector.** Every consumer subscribes to the
**whole value**, and React's only bail-out is `Object.is` on that whole value. So any change to any part of
a context re-renders **every** consumer — and `React.memo` can't help, because the update is delivered
directly to the consumer, not passed down from the parent.

That's exactly why this project's **cart is in Redux and its theme is in Context**
(`src/store/cartSlice.ts:8`): the cart is read by the header badge, the drawer, the cart page and every
product card. With Context, adding one item re-renders all of them. With `useSelector`, `CartBadge`
subscribes to `selectCartCount` — a **number** — and re-renders *only when the number changes*
(`src/features/cart/components/CartBadge.tsx:27`).

And the honest coda: **for a lot of the data people put in either one, the answer is neither.** Products,
orders, the user's profile — that's **server state**, and it belongs in React Query.

**🇮🇳 A:** ये trick सवाल है, क्योंकि **वो अलग-अलग समस्याएँ हल करते हैं।** वो विकल्प हैं ही नहीं।

**Context एक dependency-injection mechanism है।** उसकी अपनी कोई state नहीं — `createContext` एक *रास्ता*
बनाता है; state तो `useState`/`useReducer` बनाता है। Context बस उसे बीच वालों के ऊपर से ढोता है। ये `props`
ही है, बस बीच वाले छोड़कर।

**Redux selectors और middleware वाला state container है।**

फ़ैसला करने वाला तकनीकी फ़र्क़: **Context में selector नहीं है।** हर consumer **पूरी value** subscribe करता
है, और React का इकलौता bail-out उस पूरी value पर `Object.is` है। तो context के किसी भी हिस्से का बदलना
**हर** consumer को re-render कर देता है — और `React.memo` बचा नहीं सकता, क्योंकि update सीधे consumer तक
पहुँचता है, parent से नीचे नहीं आता।

ठीक इसीलिए इस project का **cart Redux में है और theme Context में** (`cartSlice.ts:8`)। और ईमानदार अंत:
**जो data लोग इन दोनों में से किसी में डालते हैं, उसके लिए अक्सर जवाब "कोई नहीं" है** — products, orders,
profile — वो **server state** है, और वो React Query में जाता है।

---

**Q: What is a pure reducer?**

**🇬🇧 A:** A function `(state, action) => newState` that:

1. **Is deterministic** — same inputs, same output, every time. No `Date.now()`, no `Math.random()`, no
   reading from `localStorage`.
2. **Has no side effects** — no API calls, no logging, no writing to storage, no mutating anything outside
   itself.
3. **Does not mutate its arguments** — it returns a **new** state object rather than modifying the old one.

**Why it matters, mechanically:** React and Redux both rely on **reference equality** to decide whether to
re-render. If you mutate the old state and return it, `Object.is(prev, next)` is `true` and **nothing
re-renders** — the maddening bug where "the state changed but the UI didn't". And purity is what makes
time-travel debugging, replayable action logs, and React's ability to **discard and re-run a render** all
possible.

Under StrictMode, React **calls your reducer twice** in development specifically to smoke out impurity.

**🇮🇳 A:** एक function `(state, action) => newState` जो:

1. **Deterministic हो** — वही inputs, वही output, हर बार। कोई `Date.now()` नहीं, कोई `Math.random()` नहीं।
2. **कोई side effect न करे** — कोई API call नहीं, कोई logging नहीं, कोई storage write नहीं।
3. **अपने arguments को mutate न करे** — पुराने को बदलने के बजाय **नया** state object लौटाए।

**ये mechanically क्यों मायने रखता है:** React और Redux दोनों re-render का फ़ैसला **reference equality** से
करते हैं। पुरानी state mutate करके वापस लौटाओगे, तो `Object.is(prev, next)` `true` होगा और **कुछ भी
re-render नहीं होगा** — वही पागल कर देने वाला bug कि "state बदली पर UI नहीं"। और purity ही time-travel
debugging, replayable action logs, और React की **render को फेंक कर दोबारा चलाने** की क्षमता — तीनों को
संभव बनाती है।

StrictMode में React development में **तुम्हारा reducer दो बार call करता है** — ठीक impurity पकड़ने के लिए।

---

**Q: How does Immer work? If RTK reducers mutate state, aren't they impure?**

**🇬🇧 A:** **The reducer is still pure. Immer just gives it a mutable-looking API.**

Mechanically: RTK runs every reducer inside Immer's `produce`. Immer wraps your state in a **JavaScript
`Proxy`** — the "draft". Every read through the draft is intercepted (and nested objects are lazily wrapped
in their own drafts). Every **write** is intercepted too: Immer does **not** touch the original — it
**copies the node being written to** (copy-on-write), applies the change to the copy, and marks the
ancestors as modified. At the end, `produce` builds a **brand-new state tree**, **structurally sharing**
every branch you didn't touch.

So when `src/store/cartSlice.ts:61` writes `state.lines.push({...})`, the store receives a **new `lines`
array** in a **new `cart` object**, while every untouched branch keeps its **exact old reference** — which
is precisely what lets `useSelector`'s `Object.is` bail-outs work.

**The store never sees the object you mutated.**

**The one rule:** never **both** mutate the draft **and** return a value from the same reducer — Immer
throws. Do one or the other. (`state.lines = state.lines.filter(...)` is an *assignment to a draft
property*, i.e. a mutation, and is fine.)

**🇮🇳 A:** **Reducer अब भी pure है। Immer बस उसे mutable दिखने वाला API देता है।**

Mechanically: RTK हर reducer को Immer के `produce` के अंदर चलाता है। Immer तुम्हारी state को एक **JavaScript
`Proxy`** में लपेटता है — वही "draft"। हर read intercept होती है (और nested objects आलस्य से अपने draft में
लिपटते हैं)। हर **write** भी intercept होती है: Immer असली object को **छूता नहीं** — वो **जिस node पर लिखा
जा रहा है उसकी copy** बनाता है (copy-on-write), बदलाव copy पर लगाता है, और ancestors को "बदला हुआ" चिह्नित
करता है। आख़िर में `produce` एक **बिल्कुल नया state tree** बनाता है, और जिन शाखाओं को तुमने नहीं छुआ उन्हें
**structurally share** कर देता है।

तो जब `cartSlice.ts:61` `state.lines.push({...})` लिखता है, store को **नया `lines` array** एक **नए `cart`
object** में मिलता है, जबकि हर अनछुई शाखा अपना **बिल्कुल पुराना reference** रखती है — और यही
`useSelector` के `Object.is` bail-outs को काम करने देता है।

**Store ने वो object कभी देखा ही नहीं जिसे तुमने mutate किया।**

**इकलौता नियम:** एक ही reducer में draft को mutate करना **और** value return करना — दोनों कभी नहीं। Immer
throw कर देगा।

---

**Q: `staleTime` vs `gcTime`?**

**🇬🇧 A:** Two different questions about the same cache entry:

- **`staleTime`** answers *"is this data still **trustworthy**?"* It applies while the query **has
  observers**. Within `staleTime`, a remount serves the cache with **zero network requests**. After it, the
  data is **stale** — still rendered instantly, but refetched **in the background** on the next mount /
  window focus / reconnect. **Default: `0`**, which means **every mount refetches** — and that is why so
  many apps "feel slow" (`src/lib/queryClient.ts:27`).

- **`gcTime`** (`cacheTime` in v4) answers *"should I still **keep** this data?"* It applies once the query
  has **zero observers**. When it expires, the entry is **deleted**. **Default: 5 minutes.**

Set `gcTime > staleTime` so back-navigation is instant: the data renders from cache immediately, then
revalidates (`src/lib/queryClient.ts:32`).

**🇮🇳 A:** एक ही cache entry के बारे में दो अलग सवाल:

- **`staleTime`** — *"क्या ये data अब भी **भरोसेमंद** है?"* Query के **observers होते हुए** लागू। इस विंडो
  में remount करने पर cache से data मिलता है, **शून्य network request** के साथ। उसके बाद data **stale** है —
  फिर भी तुरंत render होता है, पर अगले mount / window focus / reconnect पर **background में refetch** होता
  है। **Default: `0`** — यानी **हर mount refetch करता है**, और इसीलिए इतनी apps "धीमी लगती" हैं।
- **`gcTime`** (v4 में `cacheTime`) — *"क्या ये data अब भी **रखूँ**?"* Query के **शून्य observers** होने पर
  लागू। ख़त्म होते ही entry **मिटा दी जाती है**। **Default: 5 मिनट।**

`gcTime > staleTime` रखो ताकि back-navigation तुरंत हो।

---

### Advanced

---

**Q: When would you NOT use Redux?**

**🇬🇧 A:** Most of the time, honestly. Specifically:

1. **When it's server state.** Products, orders, the user's profile — that's a cached copy of something in
   a database. It goes in **React Query**. Putting it in Redux means hand-writing loading flags, error
   flags, deduplication, retries, cache invalidation and garbage collection that a 5KB library gives you
   for free and tested. `src/lib/queryClient.ts:17` calls this *"the classic over-engineering mistake"*.
2. **When it's local.** One component's `isOpen`, `showPassword`, hover state → `useState`.
3. **When it's URL-shaped.** Filters, sort, page → the URL
   (`src/features/products/hooks/useProductFilters.ts`). You get shareability, back/forward and
   refresh-survival for free.
4. **When it's low-frequency and global.** Theme, locale, auth → **Context** is simpler and sufficient.
5. **When it's form state.** → **react-hook-form** (uncontrolled, so a 50-field form doesn't re-render on
   every keystroke).
6. **When you don't need selectors or middleware.** If you just want a global store without ceremony,
   **Zustand** is a smaller, simpler, perfectly respectable answer.

**What's left?** In this app: the **cart** (`src/store/cartSlice.ts`) and a small `uiSlice`. That's it —
and that is the *correct* amount of Redux for an app this size. Redux earns its place here for exactly two
reasons: **selectors** (so `CartBadge` re-renders only when the count changes) and **middleware** (so
persistence lives in the store, not in a component's lifecycle — `src/store/persistence.ts:54`).

**🇮🇳 A:** सच कहूँ तो ज़्यादातर वक़्त। ख़ास तौर पर:

1. **जब वो server state हो।** Products, orders, profile — वो database की cached copy है। वो **React Query**
   में जाएगी। Redux में डालने का मतलब है loading flags, error flags, deduplication, retries, cache
   invalidation और garbage collection — सब हाथ से लिखना, जो एक 5KB library मुफ़्त और tested देती है।
2. **जब वो local हो।** एक component का `isOpen`, `showPassword` → `useState`।
3. **जब वो URL जैसी हो।** Filters, sort, page → **URL**। Shareability, back/forward, refresh-survival —
   सब मुफ़्त।
4. **जब वो कम बदलने वाली और global हो।** Theme, locale, auth → **Context** आसान और काफ़ी है।
5. **जब वो form state हो।** → **react-hook-form**।
6. **जब selectors या middleware की ज़रूरत ही न हो।** बिना ceremony एक global store चाहिए → **Zustand** छोटा,
   आसान और बिल्कुल इज़्ज़तदार जवाब है।

**तो बचा क्या?** इस app में: **cart** और एक छोटा `uiSlice`। बस। और इतने आकार की app के लिए यही Redux की
*सही* मात्रा है। Redux यहाँ ठीक दो वजहों से अपनी जगह कमाता है: **selectors** और **middleware**।

---

**Q: A component re-renders on every dispatch, even ones unrelated to it. Why?**

**🇬🇧 A:** Almost certainly an **unmemoized selector returning a new object or array.**

`useSelector` runs its selector after **every** dispatched action anywhere in the app and compares the
result with `Object.is`. A selector like:

```tsx
const { count, subtotal } = useAppSelector((s) => ({ count: ..., subtotal: ... }));
```

returns a **fresh object literal on every call**. `Object.is(newObj, oldObj)` is **always false**. So the
component re-renders on **every dispatch in the entire application**, including ones that never touched its
slice.

`src/features/cart/components/CartBadge.tsx:18` lays out the three tiers: an object literal re-renders on
every dispatch anywhere; returning `state.cart.lines` re-renders on every *cart* mutation even if the
displayed number didn't change; and `createSelector` returning a **number** re-renders **only when the
number changes**.

**Fix:** `createSelector` (`src/store/cartSlice.ts:132`), or better, **select a primitive**. And watch out
for the *factory selector* trap: `useAppSelector(makeSelectLineFor(id))` creates a **new memoized selector
on every render**, so its cache is always cold and it recomputes on every dispatch —
`src/features/products/hooks/useAddToCart.ts:20` explains why the project deliberately selects once in the
parent and passes a number down instead.

**🇮🇳 A:** लगभग निश्चित रूप से **बिना memoize किया selector जो नया object या array लौटाता है।**

`useSelector` अपना selector **हर** dispatch के बाद चलाता है और नतीजे की `Object.is` से तुलना करता है। जो
selector object literal लौटाता है, वो **हर call पर नया object** देता है। `Object.is` **हमेशा false**। तो
component **पूरी app के हर dispatch पर** re-render होगा।

**Fix:** `createSelector` (`cartSlice.ts:132`), या और बेहतर — **primitive select करो**। और *factory
selector* वाले जाल से बचो: `useAppSelector(makeSelectLineFor(id))` **हर render पर नया memoized selector**
बनाता है, तो उसका cache हमेशा ख़ाली रहता है।

---

**Q: Walk me through an optimistic update with rollback.**

**🇬🇧 A:** Five steps, and the order matters
(`src/features/orders/hooks/useUpdateOrderStatus.ts:34`):

1. **`onMutate` → `cancelQueries` FIRST.** Cancel in-flight reads for the affected key. **Skip this and you
   have a race:** an already-running GET that resolves *after* your optimistic write will **overwrite it
   with pre-mutation data**, and the UI visibly snaps back to the old value for no apparent reason.
2. **Snapshot.** `const previous = queryClient.getQueryData(key)` — this is what you roll back to.
3. **Optimistic write.** `queryClient.setQueryData(key, next)` — update the cache as if the server already
   said yes.
4. **`onError` → roll back.** `setQueryData(key, context.previous)`. Whatever you `return` from `onMutate`
   arrives as `context`.
5. **`onSettled` → invalidate, on success AND failure.** On success it reconciles your guess with the
   server's truth (which may include fields you didn't touch, like `updatedAt`). On failure it re-reads
   after the rollback, so you can't be left showing a stale optimistic value if the rollback and a
   concurrent refetch interleave badly.

**And the part most people miss: knowing when NOT to.** `src/features/checkout/hooks/useCheckout.ts:9`:
optimism is for **cheap, reversible, near-certain** writes. **Placing an order is none of those** — it can
fail on stock, payment or validation — and showing a fake "order placed" screen you then have to snatch
back is far worse than a two-second spinner. Compare with `useUpdateOrderStatus`, which **is** optimistic
because it's a single enum column with a near-zero failure rate. Two mutations, opposite decisions, both
correct.

Also: **`retry: false` on mutations** (`src/lib/queryClient.ts:56`) — `POST /orders` is **not idempotent**,
and an automatic retry on a flaky network will **place the same order twice**.

**🇮🇳 A:** पाँच क़दम, और क्रम मायने रखता है (`useUpdateOrderStatus.ts:34`):

1. **`onMutate` → सबसे पहले `cancelQueries`।** प्रभावित key की चल रही reads रद्द करो। **ये छोड़ा तो race
   है:** जो GET पहले से चल रहा है और तुम्हारे optimistic write के *बाद* resolve होगा, वो **उसे pre-mutation
   data से overwrite** कर देगा, और UI बिना वजह पुरानी value पर झटका खा जाएगी।
2. **Snapshot।** `getQueryData(key)` — यही वो है जिस पर rollback करोगे।
3. **Optimistic write।** `setQueryData(key, next)`।
4. **`onError` → rollback।** `onMutate` से जो `return` करोगे वो `context` में आएगा।
5. **`onSettled` → invalidate, success **और** failure दोनों पर।**

**और जो हिस्सा ज़्यादातर लोग चूक जाते हैं: कब *नहीं* करना।** `useCheckout.ts:9`: optimism **सस्ते,
वापस लेने योग्य, लगभग निश्चित** writes के लिए है। **Order देना इनमें से कुछ नहीं है।** और
**mutations पर `retry: false`** — `POST /orders` **idempotent नहीं** है, और लड़खड़ाते network पर automatic
retry **वही order दो बार दे देगा।**

---

**Q: Why is the cart in Redux but the products are not?**

**🇬🇧 A:** Because they are **different kinds of state**.

**The cart is CLIENT state** (`src/store/cartSlice.ts:4`): it is created in the browser by the user, it has
**no server representation** until `POST /orders` turns it into an Order, it is **synchronous** (adding an
item is instant, there is no loading state), and it can **never be stale** because it *is* the truth.

It's in **Redux** rather than Context because it's read by the header badge, the drawer, the cart page and
every product card — and **Context has no selector**, so any change would re-render all of them. With
`useSelector`, `CartBadge` subscribes to `selectCartCount` (a **number**) and re-renders only when that
number changes. Redux also gives us **middleware**, which is where the localStorage persistence lives
(`src/store/persistence.ts`) — because persistence is a property of the **store**, not of any component's
lifecycle.

**The products are SERVER state**: they live in MySQL, they change when an admin edits them or someone buys
the last one, and they can go **stale while you're looking at them**. They need caching, deduplication,
background refetching, retries and invalidation — all of which **React Query** provides for free. Putting
them in Redux would mean hand-writing all of it, badly.

**🇮🇳 A:** क्योंकि वो **अलग-अलग किस्म की state** हैं।

**Cart CLIENT state है** (`cartSlice.ts:4`): वो browser में user ने बनाई, `POST /orders` तक उसका **server
पर कोई रूप नहीं**, वो **synchronous** है (item जोड़ना तुरंत, कोई loading state नहीं), और वो **कभी बासी नहीं**
हो सकती क्योंकि वही सच है।

वो Context के बजाय **Redux** में इसलिए है क्योंकि उसे header badge, drawer, cart page और हर product card
पढ़ता है — और **Context में selector नहीं है**, तो कोई भी बदलाव उन सबको re-render कर देता। `useSelector` के
साथ `CartBadge` `selectCartCount` (एक **number**) को subscribe करता है और सिर्फ़ number बदलने पर re-render
होता है। Redux **middleware** भी देता है, जहाँ localStorage persistence रहती है — क्योंकि persistence
**store** का गुण है, किसी component की lifecycle का नहीं।

**Products SERVER state हैं**: वो MySQL में रहते हैं, admin के edit करने या किसी के आख़िरी piece ख़रीदने पर
बदलते हैं, और **तुम्हारे देखते-देखते बासी** हो सकते हैं। उन्हें caching, deduplication, background
refetching, retries और invalidation चाहिए — जो **React Query** मुफ़्त देता है।

---

**Q: Why are the catalogue filters in the URL and not in `useState`?**

**🇬🇧 A:** Four reasons (`src/features/products/hooks/useProductFilters.ts:16`), and the fourth is the
engineering one:

1. **Shareability.** `/products?q=lamp&category=lighting&sort=price_asc` **is** the state. Paste it in
   Slack; the recipient sees exactly what you saw. With `useState`, the link is `/products` and the state
   is gone.
2. **Back/forward actually work.** Filtering is a *navigation* in the user's mental model — they expect
   Back to undo the last filter. With URL state, **the browser's history stack IS the undo stack.** With
   `useState`, Back leaves the catalogue entirely, which is the most-complained-about bug in filter UIs.
3. **Refresh survives.** F5, or a mobile browser evicting and restoring the tab, replays the URL.
4. **One source of truth.** The URL has to be updated anyway (for 1–3). If component state *also* exists,
   you own **two copies of the same truth** and must sync them — which is where the
   `useEffect(() => setFilters(parse(search)), [search])` anti-pattern is born: an extra render, a frame of
   stale UI, and an infinite loop the day someone adds the reverse effect. **Deriving from the URL during
   render deletes the entire class of problem.**

The cost, stated honestly: the URL is a **stringly-typed, untrusted store** — anyone can write
`?minRating=banana` — so every read goes through a validating parser
(`src/features/products/hooks/useProductFilters.ts:64`), never `Number(param)` straight into the query.

**🇮🇳 A:** चार कारण (`useProductFilters.ts:16`), और चौथा असली engineering कारण है:

1. **Shareability।** `/products?q=lamp&sort=price_asc` **ही** state है।
2. **Back/forward सच में काम करते हैं।** **Browser का history stack ही undo stack है।**
3. **Refresh बच जाता है।**
4. **एक ही source of truth।** URL तो वैसे भी update होना है। अगर component state **भी** है, तो **एक ही सच
   की दो copies** हैं और उन्हें sync रखना पड़ेगा — यहीं से
   `useEffect(() => setFilters(parse(search)), [search])` वाला anti-pattern जन्मता है: एक फ़ालतू render,
   बासी UI का एक frame, और जिस दिन कोई उल्टा effect लिख देगा — infinite loop। **Render के दौरान URL से
   derive करना इस पूरे वर्ग की समस्या मिटा देता है।**

क़ीमत, ईमानदारी से: URL एक **stringly-typed, अविश्वसनीय store** है — कोई भी `?minRating=banana` लिख सकता
है — तो हर read एक validating parser से गुज़रती है।

---

**Q: Why not Zustand?**

**🇬🇧 A:** Honestly? **Zustand would work fine for this cart.** It has the one feature that rules out
Context — **selectors** — with almost none of Redux's ceremony, no provider, and ~1KB.

I chose Redux Toolkit for three concrete reasons, none of which is "Redux is the serious choice":

1. This project is an **interview-prep reference**, and Redux is what gets asked about.
2. RTK's **middleware pipeline** gave the persistence layer a natural home
   (`src/store/persistence.ts:67`) — and persistence genuinely is a property of the *store*, not of a
   component's lifecycle.
3. RTK's **dev-only immutability and serializability checks** (`src/store/index.ts:9`) catch two classic
   bugs — mutating outside Immer's draft (state changes, nothing re-renders) and putting a `Date` in the
   store (silently breaks persistence and time-travel).

On a greenfield product with a small team, **Zustand would be a perfectly defensible choice and a smaller
bundle**. The thing that matters is that the cart is **not in Context** — that would be the actual mistake,
because Context has no selector.

**🇮🇳 A:** सच कहूँ? **इस cart के लिए Zustand बिल्कुल चल जाता।** उसमें वो एक feature है जो Context को बाहर
कर देता है — **selectors** — और Redux की लगभग कोई ceremony नहीं, कोई provider नहीं, ~1KB।

मैंने RTK तीन ठोस वजहों से चुना, और उनमें से कोई भी "Redux ही गंभीर विकल्प है" नहीं है:

1. ये project **interview-prep reference** है, और पूछा Redux ही जाता है।
2. RTK की **middleware pipeline** ने persistence layer को स्वाभाविक घर दिया — और persistence सच में
   *store* का गुण है, किसी component की lifecycle का नहीं।
3. RTK के **dev-only immutability और serializability checks** दो classic bugs पकड़ते हैं।

नए product में, छोटी team के साथ, **Zustand बिल्कुल जायज़ चुनाव होता — और छोटा bundle भी।** असली बात ये है
कि cart **Context में नहीं** है — वही असली ग़लती होती, क्योंकि Context में selector नहीं है।

---

## Further reading in this repo

- `docs/04-design-patterns.md` — the State Reducer pattern, provider composition, Context in compound
  components, composition vs prop drilling.
- `docs/05-performance.md` §7 (Context performance) and §8 (Redux selector performance) — the re-render
  mechanics behind every recommendation in this document.
- `src/lib/queryClient.ts` — the server-state vs client-state argument, in the code.
- `src/lib/queryKeys.ts` — the key hierarchy and prefix-based invalidation.
- `src/store/` — slices, Immer, memoized selectors, the persistence middleware.
- `src/context/` — `AuthContext` (useReducer), `ToastContext` (split contexts), `ThemeContext`.
- `src/features/products/hooks/useProductFilters.ts` — the URL as state, in full.
