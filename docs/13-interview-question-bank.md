# 13 — Interview Question Bank

> **How to use this.** Every question has a **model answer**, not a hint. Read the answer, close the
> file, and say it out loud. If you cannot say it out loud, you do not know it. Where this project
> implements the answer, the real file path is cited — open it, because "I built this" beats "I read
> about this" every single time.
>
> **इसे कैसे इस्तेमाल करें।** हर सवाल का पूरा **model answer** दिया है, सिर्फ़ hint नहीं। जवाब पढ़िए, file
> बंद कीजिए, और ज़ोर से बोलकर दोहराइए। अगर बोलकर नहीं कह पाए, तो आपको आता नहीं है। जहाँ यह project उस जवाब
> को असल में implement करता है, वहाँ file path दिया है — उसे खोलिए, क्योंकि "मैंने यह बनाया है" हमेशा
> "मैंने यह पढ़ा है" से भारी पड़ता है।
>
> **Difficulty:** 🟢 Basic · 🟡 Intermediate · 🔴 Advanced
>
> **On the bilingual format.** The *conceptual* answers — the ones where the reasoning is the whole
> point — carry a **🇮🇳 हिंदी** block alongside the English. The **entire gotcha section (§18) is fully
> bilingual**, because those are the answers you will actually be asked to *say out loud*, and you
> should be able to say them in whichever language the room is speaking. Straightforward factual
> answers are English-only to keep the file usable; the conceptual foundations behind all of them are
> fully bilingual in `docs/11-javascript-essentials.md` and `docs/12-react-internals.md`.

---

## Table of Contents

1. [React Fundamentals](#1-react-fundamentals)
2. [Hooks — every one of them](#2-hooks--every-one-of-them)
3. [Lifecycle → Hooks mapping](#3-lifecycle--hooks-mapping)
4. [Performance](#4-performance)
5. [Patterns](#5-patterns)
6. [State Management](#6-state-management)
7. [Routing](#7-routing)
8. [Forms](#8-forms)
9. [Testing](#9-testing)
10. [Accessibility](#10-accessibility)
11. [Security](#11-security)
12. [TypeScript](#12-typescript)
13. [JavaScript](#13-javascript)
14. [CSS & Tailwind](#14-css--tailwind)
15. [🔥 Machine coding / live coding round](#15--machine-coding--live-coding-round)
16. [🏗️ System design for frontend](#16-️-system-design-for-frontend)
17. [🗣️ Behavioural / experience questions](#17-️-behavioural--experience-questions)
18. [🪤 Tricky / gotcha questions](#18--tricky--gotcha-questions)

---

## 1. React Fundamentals

### 🟢 What is React, and what problem does it solve?

A library for building UIs from composable components. The problem it solves is **synchronising state
with the DOM**. Before React, you wrote imperative DOM mutations — "when the cart count changes, find
the badge, update its text, and if it was zero, remove the `hidden` class" — and every new state
combination was another branch you had to remember to handle. Bugs came from *forgetting a transition*.

React inverts it: you write `UI = f(state)` — a pure function from state to a description of the UI —
and React works out the DOM mutations. You can no longer forget a transition because you never
describe transitions, only destinations.

### 🟢 What is JSX?

Syntax sugar. A compiler (`@vitejs/plugin-react` here) turns `<Button variant="primary">Buy</Button>`
into a call to `jsx(Button, { variant: 'primary', children: 'Buy' })` (the *automatic* transform,
React 17+, which is why you no longer need `import React` in every file). The result is a **plain
JavaScript object** — a React *element*. It is inert data, not a rendered thing. See
`docs/12-react-internals.md` §1.

### 🟡 Element vs Component vs Instance?

- **Component** — the function itself. `function ProductCard(props) {…}`. A blueprint.
- **Element** — the plain object JSX produces: `{ type: ProductCard, props: {…}, key: null }`. A
  cheap, immutable *description* of what you want on screen. Creating one does **not** call the
  component.
- **Instance** — the live thing React keeps in memory: the **Fiber node**, which holds the hook list,
  the effects, and the pointer to the real DOM node. React owns it; you never touch it.

### 🟢 Controlled vs uncontrolled components?

- **Controlled** — the value lives in React state; the DOM is a projection of it.
  `<input value={q} onChange={e => setQ(e.target.value)} />`. Costs a render per keystroke.
- **Uncontrolled** — the value lives in the DOM node; React only reads it (via a ref, or on submit).
  `<input defaultValue="…" ref={ref} />`. Fewer renders, less code.

**Choose controlled when you need the value to flow *backwards*** — when something *other than the
input* has to change it. `src/features/products/components/SearchBar.tsx` is controlled for exactly
three reasons, all documented in the file: (1) the URL is the source of truth, so Back/clear-a-chip
must change the text; (2) a sibling "clear" button has to blank it; (3) the parent needs the value on
every keystroke to feed the debounce. An uncontrolled input would force you to imperatively poke
`inputRef.current.value`, which desynchronises the moment you miss a case.

**The classic footgun:** `value={x}` with no `onChange` gives a read-only input that swallows every
keypress. And `value={x ?? undefined}` flips the input from uncontrolled to controlled mid-life,
which React warns about.

### 🟡 Why can't you mutate props?

Because props are the parent's data. React's change detection is `Object.is` on references
(`docs/11-javascript-essentials.md` §7), so mutating a prop changes a value that other components may
have already memoized against — and it does it *without changing the reference*, so nobody is told.
Render must also be pure (`docs/12-react-internals.md` §6), and mutation is by definition a side
effect. The canonical version of this bug is `products.sort(…)` in a render body — `sort` mutates in
place, so you have just reordered the parent's array (or React Query's cache) from inside a child.

### 🟡 What are Fragments and why do they exist?

`<>…</>` lets a component return multiple children without adding a wrapper DOM node. It matters more
than it sounds: an extra `<div>` breaks CSS grid and flex layouts (the children are no longer direct
children of the container), and it breaks valid HTML nesting (`<tr>` must be a direct child of
`<tbody>`; you cannot wrap it). Use the long form `<React.Fragment key={id}>` when you need a key —
the short syntax cannot take one.

### 🟡 What is `children` and what can it be?

A special prop containing whatever was nested inside the component's JSX tags. Its type is
`ReactNode`: an element, a string, a number, an array of those, a fragment, `null`, `undefined`, or a
boolean. (`null`/`undefined`/`boolean` render nothing — which is why `{cond && <X/>}` works.) It is
the foundation of **composition** — see §5.

### 🔴 What is a portal, and what surprises people about it?

`createPortal(children, domNode)` renders children into a **different part of the DOM tree**, while
keeping them in the **same React tree**.

**Why you need it:** a modal must sit above everything. Rendered in place, it is at the mercy of its
ancestors — `overflow: hidden` on any ancestor clips it; and any ancestor with `transform`, `filter`,
`opacity < 1`, `will-change`, `contain`, or a `z-index` on a positioned element creates a **new
stacking context**, inside which `z-index: 9999` means "9999 *among my siblings*" and cannot climb
out. Your modal renders faithfully at z-index 9999 and still sits behind the sticky header, and no
amount of raising the number fixes it, because the ceiling is the parent's. `position: fixed` is not
an escape hatch either — a transformed ancestor makes `fixed` resolve against *that ancestor* rather
than the viewport.

**The surprise:** the portal moves the nodes in the **DOM tree only**. In the **React tree** the
component is still exactly where you wrote it. So context flows in normally (which is what makes
portals usable at all) — **and events bubble along the React tree, not the DOM tree**. A click inside
a modal portalled to `<body>` fires the `onClick` of the React ancestor the `<Modal>` is nested under,
even though there is no DOM path between them. Open a modal from inside a clickable card and clicking
the modal's OK button also "clicks the card".

See `src/components/ui/Modal.tsx`, which documents all of this at the portal call site.

---

## 2. Hooks — every one of them

### 🟢 What are the Rules of Hooks and *why* do they exist?

1. **Only call hooks at the top level** — never inside `if`, `for`, `while`, `switch`, `try/catch`, a
   nested function, or after an early `return`.
2. **Only call hooks from React function components or other custom hooks.**

**The why is the whole answer** (see `docs/12-react-internals.md` §7): hooks are stored as a **linked
list on the Fiber**, and each hook call is matched to its stored state **purely by position in the
call sequence**. React resets a cursor to the head of the list before each render and each hook call
advances it by one. There is no name, no key, no identity — just order. Put a hook behind an `if`, and
on the render where the condition flips, **every hook after it reads the previous hook's slot**: your
`theme` state is now your `email` state, and your `count` is a string. React 19 will throw
`Rendered fewer hooks than expected`, but the shifted-slot corruption is the real damage.

**🇮🇳 हिंदी.** असली जवाब "क्यों" में है। Hooks **Fiber पर एक linked list** के रूप में रखे जाते हैं, और हर
hook call अपनी stored state से **सिर्फ़ call-sequence में अपनी position के आधार पर** मिलाया जाता है।
React हर render से पहले एक cursor को list के सिरे पर रख देता है, और हर hook call उसे एक क़दम आगे बढ़ा
देता है। न कोई नाम, न कोई key, न कोई पहचान — बस **क्रम**।

अब अगर आपने कोई hook `if` के पीछे रख दिया, तो जिस render पर condition पलटेगी, उसके **बाद वाला हर hook
पिछले hook का slot पढ़ेगा**: आपकी `theme` state अब `email` की state है, और आपका `count` एक **string** बन
चुका है। React 19 `Rendered fewer hooks than expected` फेंक देगा, पर असली नुक़सान वो खिसके हुए slots का
है। **"Rules of Hooks" कोई मनमाना क़ानून नहीं है — वो इस linked list का सीधा नतीजा है।**

### 🟢 `useState` — what does it return, and why an array?

`[value, setValue]`. An **array** (a tuple) rather than an object so you can name both freely at the
destructuring site: `const [products, setProducts] = useState([])` and `const [user, setUser] = useState(null)`
both work with zero ceremony. Array destructuring is positional. With an object you would have to
rename on every single call: `const { value: products, setValue: setProducts } = useState([])`. That
naming freedom is the entire reason.

Conversely, hooks that return *many* values (`useQuery`, `useForm`) return **objects**, precisely
because you rarely want all of them and the order would be unmemorable.

**Two more things about `useState` that get asked:**
- **The lazy initialiser.** `useState(expensiveComputation())` calls the function on *every render*
  and throws the result away. `useState(() => expensiveComputation())` calls it **once**, on mount.
  `src/hooks/useLocalStorage.ts` uses this to avoid a synchronous, blocking, main-thread disk read on
  every render.
- **The functional updater.** `setCount(c => c + 1)` composes and is immune to stale closures.
  `setCount(count + 1)` captures `count` from the current render's closure. Use the updater whenever
  the next state is derived from the previous one.

### 🟡 `useEffect` — what is it actually for?

**Synchronising your component with an external system.** Not "doing something after render" — that
framing is what leads to effect soup. The external system is: the DOM, a browser API, a subscription,
a timer, a WebSocket, an analytics SDK, a non-React widget.

**Three shapes of the dep array:**
- `useEffect(fn)` — after **every** render. Almost always a bug.
- `useEffect(fn, [])` — after the **first** render only (and after the StrictMode re-mount).
- `useEffect(fn, [a, b])` — after the first render, and after any render where `Object.is(a, prevA)`
  or `Object.is(b, prevB)` is false.

**The cleanup is not an afterthought — it is half the API.** It runs (a) before every *re-run* of the
effect and (b) on unmount. That is why `src/hooks/useDebounce.ts` can implement debouncing with
nothing but `setTimeout` + `clearTimeout` in the cleanup: a new keystroke changes `value`, so the
cleanup fires and cancels the previous timer. **The cleanup IS the debounce mechanism.**

**You do NOT need an effect for:**
- **Transforming data for render** — just compute it during render (and `useMemo` it if it is
  genuinely expensive). `useEffect(() => setFullName(first + ' ' + last), [first, last])` is an
  extra render for nothing; write `const fullName = first + ' ' + last`.
- **Handling a user event** — put it in the event handler. "Send analytics on click" belongs in
  `onClick`, not in an effect that watches a state flag.
- **Resetting state when a prop changes** — use `key={id}` to remount instead
  (`docs/12-react-internals.md` §3).
- **Fetching data** — use React Query. (`src/features/products/hooks/useProducts.ts`.)

### 🟡 `useLayoutEffect` vs `useEffect`?

| | `useEffect` | `useLayoutEffect` |
|---|---|---|
| When | **after** the browser paints | **before** the browser paints, synchronously after the DOM mutation |
| Blocks paint | no | **yes** |
| Use for | 99% of things: subscriptions, fetches, timers, logging | DOM measurement + a mutation whose intermediate state would be **visible** |

**The rule:** if the user would *see a flicker* between the mutation and the correction, you need
`useLayoutEffect`. `src/components/ui/useDialogA11y.ts` uses it for the modal scroll-lock: with
`useEffect`, the dialog paints once with the page still scrollable, and because locking the scroll
removes the scrollbar gutter, **the entire page visibly jumps sideways one frame later**.
`useLayoutEffect` runs before that first paint, so the very first frame the user sees is correct.

**Cost:** it blocks paint, so a slow `useLayoutEffect` is directly a slow page. It also does not run
on the server (React warns), which is what `src/hooks/useIsomorphicLayoutEffect.ts` exists to paper
over.

### 🟡 `useMemo` vs `useCallback` vs `React.memo`?

- **`useMemo(fn, deps)`** — caches a **value**. `const sorted = useMemo(() => products.toSorted(cmp), [products])`.
- **`useCallback(fn, deps)`** — caches a **function**. It is literally `useMemo(() => fn, deps)`.
- **`React.memo(Component)`** — a HOC that makes a component skip re-rendering if its props are
  **shallow-equal** (`Object.is` per prop) to last time.

**They only work together.** `React.memo` on a child does nothing if the parent passes a new inline
object or a new inline arrow every render — the shallow compare fails on that prop, every time.

**Do not memoize reflexively.** Memoization has a cost (the dep array comparison, the cache slot, the
code) and most re-renders are free — React re-rendering a `<div>` is not a bug. The correct sequence,
and the order matters:

1. **Is the component even expensive?** Profile first (React DevTools Profiler).
2. If it is: can you render **fewer things** (virtualise) or **move state down** so the expensive
   subtree is not below the state that changes? **Structure beats memoization.**
3. **Only then** reach for `React.memo` + stabilise the offending props.

`src/hooks/useWhyDidYouUpdate.ts` exists to tell you *which* prop changed and — crucially — whether it
changed by **value** or merely by **reference**. That deep-equal-but-not-reference-equal case is the
twenty-minute bug everyone stares at going "but it's the SAME object".

**And the forward-looking answer:** the **React Compiler** automates all of this
(`docs/12-react-internals.md` §11). Once it is on, you stop hand-writing memoization for referential
stability — but you still write `useMemo` for a genuinely *expensive computation*, because the
compiler optimises for reference stability and does not know your function takes 200ms.

**🇮🇳 हिंदी.** `useMemo` एक **value** cache करता है, `useCallback` एक **function** (वो असल में
`useMemo(() => fn, deps)` ही है), और `React.memo` एक HOC है जो component को re-render करने से रोक देता
है अगर उसके props पिछली बार जैसे ही हैं (हर prop पर `Object.is` — यानी **shallow** compare)।

**ये तीनों साथ ही काम करते हैं।** Child पर `React.memo` लगाने का कोई फ़ायदा नहीं अगर parent हर render पर
एक नया inline object या नया inline arrow भेज रहा है — उस prop पर shallow compare हर बार fail होगा।

**पर memoize करने की आदत मत डालिए।** Memoization की अपनी क़ीमत है (dep array की तुलना, cache slot, extra
code), और ज़्यादातर re-renders मुफ़्त हैं — React का एक `<div>` दोबारा render कर देना कोई bug नहीं है।
सही क्रम यह है, और क्रम मायने रखता है:

1. **क्या component सच में महँगा है?** पहले profile कीजिए (React DevTools Profiler)।
2. अगर है: क्या आप **कम चीज़ें render** कर सकते हैं (virtualise), या **state को नीचे खिसका** सकते हैं ताकि
   महँगा subtree बदलती हुई state के नीचे रहे ही नहीं? **Structure, memoization से भारी पड़ता है।**
3. **तभी:** `React.memo` + जिस prop पर profiler ने उंगली रखी, उसे stable कीजिए।

और आगे की बात: **React Compiler** यह सब अपने-आप करने लगेगा। तब आप referential stability के लिए
memoization लिखना बंद कर देंगे — पर सच में **महँगी computation** के लिए `useMemo` तब भी लिखेंगे, क्योंकि
compiler reference stability के लिए optimise करता है, उसे यह नहीं पता कि आपका function 200ms लेता है।

### 🟡 `useRef` — its two completely different jobs

1. **A DOM handle.** `const inputRef = useRef<HTMLInputElement>(null)`, then `<input ref={inputRef} />`,
   then `inputRef.current?.focus()`.
2. **A mutable instance variable that does not cause a re-render.** A timer id, a "has this already
   run" flag, a previous value, the latest version of a callback.

**The distinction from state:** changing `ref.current` **does not re-render**. If the UI must reflect
the value, it is **state**. If the value is bookkeeping the render does not read, it is a **ref**.

**Do not read or write a ref during render.** It is a side effect, and under StrictMode/concurrent
rendering a render pass can be thrown away entirely. Read/write it in effects and event handlers.
Note `src/hooks/useDebounce.ts` assigns `callbackRef.current = callback` **inside a `useEffect`** for
exactly this reason, and documents it.

**The "latest ref" pattern** is the ref's most valuable use, and it is all over this codebase
(`useInterval`, `useDebouncedCallback`, `useThrottledCallback`, `useEventListener`, `useDialogA11y`):
keep the newest callback in a ref, so a long-lived subscription/timer can call the *latest* function
without being torn down and rebuilt every render.

### 🟡 `useContext` — and its big weakness

Reads a value from the nearest matching `<Provider>` above. Solves **prop drilling**.

**The weakness, and this is what they are fishing for:** **Context has no way to subscribe to a
*slice* of its value.** Every consumer re-renders when *any part* of the provider's value changes.
So a `{ user, theme, cart }` mega-context re-renders every consumer whenever any one of them changes.

**Three mitigations:**
1. **Split the contexts.** One context per concern.
2. **Split state from dispatch.** `src/context/ToastContext.tsx` does exactly this: a
   `ToastStateContext` (the list) and a `ToastDispatchContext` (`{ toast, dismiss }`). The dispatch
   value is referentially stable forever, so the 60 product cards that only want to *fire* a toast
   never re-render when a toast appears — only the `<ToastViewport>` that actually renders the list
   does.
3. **Memoize the provider value.** `value={{ user, login }}` is a new object every render, so every
   consumer re-renders even when `user` and `login` are unchanged. `useMemo` it.

**When to use Redux instead:** when you need slice subscriptions. `src/store/cartSlice.ts` documents
this: the cart is read by the header badge, the drawer, the cart page and every product card. With
Context, adding an item re-renders all of them. With Redux + `useSelector`, each component subscribes
to exactly the derived value it reads and bails out when that value is referentially equal to last
time.

### 🟡 `useReducer` — when over `useState`?

When the **next state depends on the current state in more than a trivial way**, or when several
pieces of state change together, or when the update logic is worth testing in isolation.

Signals: you have three or four `useState`s that always change in the same combinations; your event
handlers contain branching logic about the current state; you find yourself writing
`setA(...); setB(...); setC(...)` in one handler.

The payoff is a **pure function you can unit-test with no React at all**, and a
**discriminated-union action type** that makes the compiler enforce exhaustiveness
(`docs/11-javascript-essentials.md` §14). `src/context/ToastContext.tsx` uses `useReducer` with
`type ToastAction = { type: 'PUSH'; toast: Toast } | { type: 'DISMISS'; id: string }`.

### 🟡 `useId`

Generates an id that is **stable across renders and unique across the app**, derived from the
component's position in the Fiber tree. Its purpose is wiring elements together accessibly:
`<label htmlFor={id}>` + `<input id={id}>`, `aria-labelledby`, `aria-describedby`.

**Why it exists:** before it, people used a module counter or `Math.random()`, which produced a
*different* id on the server and the client, breaking hydration on every accessible form. `useId` is
identical on both sides by construction.

**It is NOT for keys**, and not for ids you look up by hand. Used in `src/components/ui/Modal.tsx`,
`src/components/ui/Rating.tsx`, `src/features/products/components/SearchBar.tsx`, and
`src/context/ToastContext.tsx` (as a collision-free prefix for toast ids — the comment there notes
`Math.random()` "would work but breaks hydration and makes tests non-deterministic").

### 🔴 `useTransition` and `useDeferredValue`

Both mark work as **non-urgent** so React can interrupt it and keep the UI responsive
(`docs/12-react-internals.md` §9).

- **`useTransition`** — you control the setter. `const [isPending, startTransition] = useTransition()`.
  Wrap the *slow* state update; leave the *urgent* one (the input's own value) outside. You get an
  `isPending` flag for free, which is how you dim the stale results instead of showing a spinner.
- **`useDeferredValue`** — you do **not** control the setter (it is a prop, or comes from a library).
  Give it a value; it hands back a version that lags during urgent work.
  `const isStale = value !== deferredValue`.

**They are not debounce.** A debounce *delays starting* the work; a transition *starts immediately at
low priority* and lets React interrupt it. Debounce wastes the pause; a transition uses it. In
practice you often want both — debounce the **network request**, transition the **render**.
`src/features/products/hooks/useProductFilters.ts` does exactly this.

### 🔴 `useSyncExternalStore`

The concurrent-safe way to subscribe to an **external** store. It exists because of **tearing**: in a
concurrent render, React can yield mid-tree, an external store can mutate during the yield, and two
components in the *same commit* end up reading two different versions — a header saying "3 items"
next to a badge saying "4".

Three arguments: `subscribe(cb) => unsubscribe`, `getSnapshot() => value`, and
`getServerSnapshot() => value` for SSR.

**The classic bug:** `getSnapshot` returning a **new object every call** →
`Object.is` says "changed" → re-render → new object → **infinite loop**. Return primitives, or cache
the object and only recreate it when the underlying data actually changes.

**You will rarely call it directly** — `react-redux` v8+ uses it internally, which is what
`useAppSelector` in `src/store/index.ts` bottoms out in. Say exactly that: *"Not directly —
react-redux uses it under the hood, and that is the point: it exists so store libraries can be
concurrent-safe. I'd reach for it directly only when wrapping a browser API like `matchMedia` or
`navigator.onLine`"* — as in `src/hooks/useMediaQuery.ts`.

### 🟡 `useImperativeHandle`

Customises what a parent gets when it puts a `ref` on your component. It is the **escape hatch** from
declarative to imperative, and you should be able to say *why it is a smell*: it means the parent is
reaching in to *command* the child rather than *describing* what it wants via props.

Legitimate uses: exposing `focus()`, `scrollIntoView()`, `play()`/`pause()` on a media element, or
`open()`/`close()` on a `<dialog>` — imperative actions with no sensible declarative equivalent.
Expose a **narrow** API (`{ focus }`), never the raw DOM node.

### 🟡 `useDebugValue`

Labels a **custom hook** in React DevTools. Only runs inside a custom hook, and React skips the
optional second-argument formatter entirely unless DevTools is open — which is why that argument is a
*lazy formatter function*, so expensive formatting is not paid for in production. See
`useToggleWithDebug` in `src/hooks/index.ts`.

### 🟡 What makes a "custom hook" a hook?

Nothing but the `use` prefix — which is a **convention that the linter and React enforce**. A custom
hook is just a function that calls other hooks. Its hooks are **inlined into the caller's hook
sequence**, which is why the Rules of Hooks apply to it transitively: your custom hook must call its
hooks unconditionally, *and* the caller must call your custom hook unconditionally.

**Two custom hooks do not share state.** Each call site gets its own hooks in its own slot in the
caller's linked list. `const a = useCounter(); const b = useCounter();` gives you two independent
counters. That surprises people.

This project has ~28 of them in `src/hooks/` — read `src/hooks/index.ts` for the full list.

---

## 3. Lifecycle → Hooks mapping

### 🟡 Map the class lifecycle onto hooks.

| Class | Hook |
|---|---|
| `constructor` (initial state) | `useState(initial)` / `useState(() => expensive())` |
| `componentDidMount` | `useEffect(fn, [])` |
| `componentDidUpdate` | `useEffect(fn, [deps])` — but with a **dep array**, not a `prevProps` comparison |
| `componentWillUnmount` | the **cleanup function** returned from `useEffect` |
| `shouldComponentUpdate` | `React.memo(Component)` (+ an optional custom comparator) |
| `getDerivedStateFromProps` | usually **nothing** — compute during render, or use `key` to remount |
| `getSnapshotBeforeUpdate` | `useLayoutEffect` (read the DOM before paint) |
| `componentDidCatch` / `getDerivedStateFromError` | **no hook exists** — you still need a class |
| `this.forceUpdate()` | `useReducer(x => x + 1, 0)` (and it is almost always a design smell) |

**Three things the table hides, and they are the follow-up:**

1. **`componentDidMount` + `componentDidUpdate` + `componentWillUnmount` collapse into ONE
   `useEffect`.** That is the actual point of hooks: the class lifecycle splits code by *when it
   runs*, forcing one concern (a subscription) to be scattered across three methods, while unrelated
   concerns get jammed together in one. `useEffect` splits code by *what it does* — one effect per
   concern, subscribe and unsubscribe **adjacent in the source**.

2. **`useEffect(fn, [])` is NOT exactly `componentDidMount`.** In StrictMode dev it runs, cleans up,
   and runs again. And it runs *after paint*, where `componentDidMount` was synchronous before paint
   (`useLayoutEffect` is the true equivalent).

3. **Error boundaries still require a class.** There is no `useErrorBoundary` and there never has
   been — catching a render error requires `getDerivedStateFromError`/`componentDidCatch`.
   (`react-error-boundary`, which this project has as a dependency, is a class internally; it has to
   be.) `src/components/common/ErrorBoundary.tsx` is the **only** class component in this codebase,
   and the file says so.

### 🟡 What does an error boundary NOT catch?

- **Event handlers** — an `onClick` throw runs in a browser event callback, long after React's render
  stack has unwound. There is nothing to unwind *to*. Use `try/catch`.
- **Async code** — a `setTimeout` or a rejected promise is off the render stack.
- **Server-side rendering.**
- **Errors thrown in the boundary itself.**

The reason is mechanical, not arbitrary: React can only intercept what happens **inside its own call
stack during a render pass**.

**Why they matter:** since React 16, an uncaught render error **unmounts the entire tree**. The
default is a blank white page, not a broken widget. A boundary is what turns "a crash in one product
card" into "a crash in one product card". This project has a route-level `RouteErrorBoundary`
(`src/components/common/RouteErrorBoundary.tsx`) wired into `src/app/router.tsx` as the router's
`errorElement`, which also catches a **failed lazy chunk import** — a real production failure when a
user's session is open across a deploy and the hashed filename no longer exists.

---

## 4. Performance

### 🟡 Walk me through diagnosing a slow React page.

**Measure first, always. Never optimise from a hunch.**

1. **Lighthouse / Web Vitals** — is it a *load* problem (LCP, TTFB, bundle size) or an *interaction*
   problem (INP, TBT)? These have completely different fixes and you must know which one you have.
2. **React DevTools Profiler** — record the interaction. It shows which components rendered, how long
   each took, and why ("props changed", "hooks changed", "parent rendered").
3. **`useWhyDidYouUpdate`** (`src/hooks/useWhyDidYouUpdate.ts`) — the Profiler tells you *that* props
   changed; this tells you **which prop**, and whether it changed by **value** or merely by
   **reference**. `style={{ margin: 8 }}` is deep-equal to last render's and referentially different
   from it, so it defeats `React.memo` on every single render, and the Profiler will not tell you
   that.
4. **The browser Performance panel** — for anything that is not React: layout thrashing, long tasks,
   forced reflows, a 2MB unoptimised hero image.

**Then fix, in this order** (cheapest and highest-leverage first):

1. **Ship less JavaScript.** Route-level code splitting is the single highest-leverage change in most
   React apps — `src/app/router.tsx` lazy-loads every route, so a customer never downloads a byte of
   the admin bundle. Then vendor-chunk splitting so shipping a feature does not invalidate React in
   everyone's cache (`manualChunks` in `vite.config.ts`).
2. **Render fewer things.** Virtualise long lists. Paginate. This beats memoization by an order of
   magnitude — the fastest render is the one that does not happen.
3. **Move state DOWN.** If a `useState` lives in a parent but only one leaf reads it, push it into
   that leaf. The expensive subtree is now not below the changing state, and you need zero memo.
4. **Lift content UP via `children`.** `<Slow><Expensive /></Slow>` — `<Expensive />` is created in
   the *parent's* render, so when `<Slow>` re-renders, `props.children` is the **same element
   object** and React bails out of re-rendering it. **Composition as a memoization strategy, with no
   `memo` at all.**
5. **Only now:** `React.memo` + `useMemo`/`useCallback` on the specific props the profiler fingered.
6. **Non-urgent updates** → `useTransition` / `useDeferredValue`.

**🇮🇳 हिंदी — क्रम ही पूरा जवाब है।** पहले **नापिए**, फिर छेड़िए। Lighthouse/Web Vitals से पता कीजिए कि
समस्या *load* की है (LCP, bundle) या *interaction* की (INP) — दोनों के इलाज बिल्कुल अलग हैं। फिर React
DevTools Profiler से देखिए कि कौन-सा component render हुआ और क्यों। फिर `useWhyDidYouUpdate` से देखिए कि
कौन-सा **prop** बदला — और वो **value से** बदला या सिर्फ़ **reference से**। यह आख़िरी बात Profiler आपको नहीं
बताएगा, और यही वो bug है जिस पर लोग बीस मिनट घूरते हैं।

फिर इस क्रम में ठीक कीजिए: **(1) कम JavaScript भेजिए** (code splitting), **(2) कम चीज़ें render कीजिए**
(virtualise/paginate), **(3) state को नीचे खिसकाइए** या `children` से content ऊपर उठाइए, **और तभी
(4) memoize कीजिए।** **Structure, memoization से भारी पड़ता है** — और memoization की अपनी क़ीमत भी है।

### 🟡 Where can I actually *see* all this? (the performance lab)

`src/patterns/performance/` is a live lab — every claim in this section is demonstrated with a running
component and an on-screen number, which is worth far more in an interview than a description:

| File | What it demonstrates |
|---|---|
| `src/patterns/performance/MemoDemo.tsx` | Toggles between an **inline arrow** and a **`useCallback`-stable** handler, so you watch `React.memo` do **nothing** and then do **everything**. This is the single best answer to "why is my memoized child still re-rendering". |
| `src/patterns/performance/UseMemoDemo.tsx` | A 10k filter+sort with a **millisecond readout** — so `useMemo` stops being a ritual and becomes a measured number. |
| `src/patterns/performance/TransitionDemo.tsx` | `useTransition` **vs** `useDeferredValue`, side by side. |
| `src/patterns/performance/ContextSplitDemo.tsx` | Why splitting state from dispatch stops the re-render cascade (the `ToastContext` pattern, isolated). |
| `src/patterns/performance/KeyDemo.tsx` | `key={index}` vs `key={id}` with **stateful rows** — you watch the input's value attach to the wrong row. |
| `src/patterns/performance/VirtualizedList.tsx` | 10,000 rows, ~15 DOM nodes, counter on screen. |

Supporting hooks: `src/hooks/useRenderCount.ts` (how many times has this rendered?) and
`src/hooks/useWhyDidYouUpdate.ts` (**which prop changed, and was it by value or only by reference?**).

**Use these in the interview.** "I can show you" beats "I can explain".

### 🟡 What is code splitting and where do you split?

`React.lazy(() => import('./Page'))` tells the bundler to emit a separate chunk, fetched only when
that component is actually rendered. Under the hood, `import()` returns a promise and `lazy()` throws
it while pending — which is the exact signal `<Suspense>` catches
(`docs/12-react-internals.md` §10).

**Split at route boundaries first** — biggest win, zero UX cost. Splitting deeper (a modal, a chart
library, a rich-text editor) pays off only for genuinely heavy, conditionally-rendered code.
**Splitting a 2KB component adds a network round-trip to save nothing**, and that trade-off is exactly
what the interviewer is probing.

**The catch nobody mentions until it bites them:** a lazy chunk can **fail to load** — the user's tab
has been open across a deploy and the hashed filename no longer exists. That is a render-time throw,
so every lazy route needs an error boundary that offers a reload. `src/app/router.tsx` does this.

**Suspense boundary placement is the whole game.** Too high (around the entire app) and every
navigation blanks the header and the cart badge for 200ms — the app feels like it reloaded. Put it
*inside* the layout, around the `<Outlet />`, and the shell stays perfectly stable while only the page
content swaps. See `SuspenseOutlet` in `src/app/router.tsx`.

### 🔴 How do you render 10,000 rows?

**You don't.** You render the ~20 that are on screen. That is **windowing / virtualisation**.

The idea: a scroll container of the full height (`10000 × rowHeight`), an absolutely-positioned inner
slice containing only the visible rows, offset by `startIndex × rowHeight`. On scroll, recompute
`startIndex = Math.floor(scrollTop / rowHeight)` and re-render ~20 rows. Add an **overscan** of 3–5
rows above and below so fast scrolling does not show blank space.

```tsx
function VirtualList<T>({ items, rowHeight, height, renderRow }: Props<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const overscan = 3;

  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const visibleCount = Math.ceil(height / rowHeight) + overscan * 2;
  const end = Math.min(items.length, start + visibleCount);
  const slice = items.slice(start, end);

  return (
    <div
      style={{ height, overflowY: 'auto' }}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      {/* The spacer gives the scrollbar its correct size and range. */}
      <div style={{ height: items.length * rowHeight, position: 'relative' }}>
        <div style={{ position: 'absolute', top: start * rowHeight, left: 0, right: 0 }}>
          {slice.map((item, i) => (
            <div key={start + i} style={{ height: rowHeight }}>
              {renderRow(item, start + i)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

**The framing that gets you the point — say this first, before you write a line:**
**memoization cannot fix this.** `React.memo`, `useMemo` and `useCallback` all attack the cost of
React *re-rendering* something it did not need to. That is not the problem here. The problem is the
**first** render, and it is not a React problem at all: 10,000 rows means 10,000 DOM nodes the browser
must lay out, style and paint. The browser's layout pass is roughly linear in node count.
**`React.memo` on a row that is already mounted and never re-rendering saves you exactly nothing.**
The only fix is to **render fewer nodes**.

**In production, use `@tanstack/react-virtual` or `react-window`.** Say so. The hand-rolled version
above assumes **fixed row heights**; variable heights require measuring each row and maintaining a
running-offset index, which is where the real complexity lives, and it is solved.

**The things that break with virtualisation, and mentioning them unprompted is the senior signal:**
**Ctrl+F / find-in-page cannot find text that is not in the DOM** — that is a real, permanent cost, and
if your list must be searchable by the browser you *cannot* virtualise it. Screen readers need
`aria-setsize`/`aria-posinset` (or `aria-rowcount`/`aria-rowindex` on a grid), or the user is told
there are 14 products when there are 10,000. "Select all" must operate on the **data**, not the DOM.
Sticky headers, animations and focus management all need explicit handling. And **do not virtualise
100 rows** — the machinery costs more than it saves.

**In this project:** `src/patterns/performance/VirtualizedList.tsx` — a **hand-rolled** windowing
implementation (no library) over 10,000 rows. It renders a **live DOM-node count on screen**, which is
the whole demo: **~15 nodes in the DOM out of 10,000 items.** It uses a `ROW_HEIGHT` spacer for the
scrollbar, an `OVERSCAN` of 3 (without it, a fast scroll flashes blank space, because the scroll event
and the re-render land a frame or two after the browser has already painted the new scroll position),
and it carries `aria-setsize`/`aria-posinset` so a screen reader still announces "item 4,201 of
10,000".

**But keep the catalogue distinction — this is the part that shows judgement.** This app's *product
catalogue* deliberately does **not** virtualise. It uses **pagination**
(`src/components/ui/Pagination.tsx`, `src/features/products/pages/CatalogPage.tsx`) and **infinite
scroll** (`src/hooks/useInfiniteScroll.ts`, `src/features/products/pages/InfiniteCatalogPage.tsx`),
because a catalogue user needs **shareable, bookmarkable pages** — and virtualising would cost them
find-in-page as well. Say it exactly that way: *"I'd virtualise an admin table or a chat log, where
the list is genuinely one continuous scroll and there is no meaningful page to share. For a catalogue
I'd paginate. I've built both in this repo, and the reason they differ is the user, not the row
count."*

### 🟡 What is `React.memo`'s custom comparator, and should you use it?

`memo(Component, (prevProps, nextProps) => boolean)` — return `true` to **skip** the re-render (note
it is the inverse of `shouldComponentUpdate`, which is a real trip-up).

**Usually you should not.** A deep comparison to avoid a re-render often costs more than the render
it saves, and it silently breaks when someone adds a prop and forgets to compare it. If your props
are unstable, **fix the props**, do not paper over them with a comparator.

### 🟡 Bundle-size wins, ranked

1. **Route-level code splitting.** (`src/app/router.tsx`.)
2. **Vendor chunking**, so a feature deploy does not invalidate everyone's cached React.
   (`manualChunks` in `vite.config.ts` splits `react-vendor`, `query-vendor`, `state-vendor`,
   `form-vendor`.)
3. **Audit your dependencies.** `moment` (300KB, no tree shaking) → `date-fns` or `Intl`. `lodash` →
   `lodash-es` or write the three functions you actually use. A date picker is often bigger than
   React.
4. **Tree shaking**, which requires ESM and honest `sideEffects` flags — and which **barrel files
   quietly defeat** (see `docs/14-best-practices.md`).
5. **Images.** They are almost always bigger than your JS. Modern formats (AVIF/WebP), correct
   `sizes`/`srcset`, `loading="lazy"` on everything below the fold, and `fetchpriority="high"` on the
   LCP image.

### 🔴 What are the Core Web Vitals and what moves each one?

- **LCP** (Largest Contentful Paint, < 2.5s) — how fast the biggest thing appears. Moved by: server
  response time, the image itself (format, size, priority), and **render-blocking JS/CSS**. In a CSR
  SPA, LCP is gated behind downloading+parsing+executing the bundle *and then* fetching the data —
  three sequential round trips. This is the strongest argument for SSR/SSG on a storefront.
- **INP** (Interaction to Next Paint, < 200ms) — how fast the UI responds to a click/tap/keypress.
  Moved by: long tasks on the main thread, expensive re-renders, un-debounced handlers. This is where
  `useTransition`, memoization and virtualisation pay off.
- **CLS** (Cumulative Layout Shift, < 0.1) — how much the page jumps. Moved by: images without
  `width`/`height`, ads/embeds injected late, web fonts swapping, and **skeletons that are a different
  size from the content they are replacing**. `src/components/ui/Skeleton.tsx` and
  `src/components/common/PageSkeleton.tsx` exist partly for this — a skeleton that reserves the right
  amount of space is a CLS fix, not just a nicety.

---

## 5. Patterns

### 🟡 Composition over configuration — what and why?

**Configuration:** `<Modal title="…" showFooter hasCloseButton icon="warning" size="lg" />`. Every new
requirement is a new boolean. Six booleans is 64 states, most of which are nonsense, and the
component's internals become a thicket of `{showFooter && …}`.

**Composition:** pass **JSX**.

```tsx
<Modal isOpen={open} onClose={close} title="Delete product" description="This cannot be undone.">
  <p>Are you sure you want to delete “{product.title}”?</p>
  <Modal.Footer>       {/* or a `footer` prop taking ReactNode — see src/components/ui/Modal.tsx */}
    <Button variant="ghost" onClick={close}>Cancel</Button>
    <Button variant="danger" onClick={confirm}>Delete</Button>
  </Modal.Footer>
</Modal>
```

The component no longer needs to know about *your* footer. It provides the **mechanism** (the portal,
the focus trap, Escape, focus restoration, the scroll lock) and you provide the **content**.

**And composition is also a performance pattern.** An element passed as `children` is created in the
**parent's** render, so when the wrapper re-renders, `props.children` is the *same element object* and
React bails out — no `React.memo` required. See §4.

### 🟡 Compound components

Components that share implicit state through context, and are used together:

```tsx
<Tabs defaultValue="reviews">
  <Tabs.List>
    <Tabs.Trigger value="description">Description</Tabs.Trigger>
    <Tabs.Trigger value="reviews">Reviews</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Panel value="description">…</Tabs.Panel>
  <Tabs.Panel value="reviews">…</Tabs.Panel>
</Tabs>
```

The consumer gets full control of **layout and markup** (they can put anything between the triggers,
wrap them, reorder them) while the component owns the **behaviour** (which tab is active, roving
tabindex, `aria-selected`, arrow-key navigation). Contrast with `<Tabs items={[…]} />`, which owns the
markup and therefore fights you the first time you need an icon in a tab. See
`src/components/ui/Tabs.tsx` and `src/components/ui/Accordion.tsx`.

### 🟡 Custom hooks — what is the pattern actually *for*?

**Sharing stateful logic, not state.** Each call site gets its own independent state. It replaced
HOCs and render props for this purpose because it composes without adding a single node to the tree —
no "wrapper hell" in the DevTools inspector.

Design rules:
- One concern per hook.
- Return an **object** for many values, an **`as const` tuple** for exactly two (so callers can rename
  freely — same argument as `useState`, see §2).
- Take an options object, not eight positional arguments.
- Handle cleanup. Always. `src/hooks/` is 28 hooks and every one that subscribes to anything cleans
  up after itself.

### 🟡 Render props and HOCs — are they dead?

**Mostly, for logic sharing.** Hooks do it better with no wrapper components and no prop-name
collisions.

**But not entirely.** A render prop is still the right tool when the *consumer must control the
markup* of something the component computes — a virtualised list's `renderRow`, a data table's
`renderCell`, a `<Downshift>`-style combobox. And HOCs are still how you wrap *every* instance of a
component with cross-cutting behaviour you cannot put in a hook (an error boundary, a profiler, an
analytics wrapper) — `React.memo` and `React.lazy` are themselves HOCs.

The right answer: *"Hooks replaced them for sharing stateful logic. Render props are still correct when
the consumer needs to own the markup, and HOCs are still correct for cross-cutting wrapping."*

### 🟡 The container/presentational split — still relevant?

The **strict version** (a "container" component whose only job is to fetch and pass down to a "dumb"
component) is largely obsolete: custom hooks do the separation with no extra component. Nobody writes
`ProductListContainer` any more.

**The underlying principle is very much alive**, though, and it is what the interviewer wants: keep
components that are **pure functions of props** (easy to test, easy to put in Storybook, easy to
reuse) separate from components that **fetch, mutate and route** (harder to test, tied to the app).
This project's `src/components/ui/*` are all pure — which is exactly why they have Storybook stories
(`Button.stories.tsx`, `Input.stories.tsx`, `Select.stories.tsx`, `Checkbox.stories.tsx`,
`Textarea.stories.tsx`, `Spinner.stories.tsx`) — while `src/features/*/pages/*` do the wiring.

### 🟡 Controlled vs uncontrolled *components you write*

A well-designed component supports both: `value` (controlled) or `defaultValue` (uncontrolled), with
`onChange` in both cases. The pattern is a hook that picks which one is live:

```ts
const [value, setValue] = useControllableState({ value: props.value, defaultValue: props.defaultValue, onChange: props.onChange });
```

See `src/hooks/useControllableState.ts` (and its test,
`src/hooks/__tests__/useControllableState.test.ts`). This is what every serious component library
(Radix, MUI, Headless UI) does, and being able to name the pattern is a strong signal.

---

## 6. State Management

### 🟡 The single most important distinction: server state vs client state

**This is what most "state management" questions are really about, and most candidates never say it.**

- **Server state** — products, orders, the user. It is **not owned by your app**. It is a *cached copy*
  of something that lives in a database and can change without you knowing. It needs: caching,
  deduplication, background refetching, staleness rules, retries, invalidation.
  → **React Query.**
- **Client state** — the cart, the theme, whether the drawer is open. It is **owned by your app**,
  synchronous, and has no server counterpart (until checkout turns the cart into an Order).
  → **Redux Toolkit / Context / `useState`.**

**Putting server state in Redux is the classic over-engineering mistake:** you end up hand-writing
loading flags, error flags, cache invalidation and refetch logic that React Query already gives you —
several hundred lines of `isLoading` booleans that are always subtly wrong. Putting client state in
React Query is equally wrong.

`src/lib/queryClient.ts` documents exactly this split, and it is the architecture of this whole app.

**🇮🇳 हिंदी — और यही वो बात है जो ज़्यादातर candidates कभी कहते ही नहीं।**

- **Server state** — products, orders, user. यह **आपके app की मिल्कियत नहीं है**। यह किसी database में
  पड़ी चीज़ की एक *cached copy* है, जो आपको बताए बिना बदल सकती है। इसे चाहिए: caching, deduplication,
  background refetching, staleness के नियम, retries, invalidation. → **React Query.**
- **Client state** — cart, theme, drawer खुला है या नहीं। यह **आपके app की अपनी चीज़ है**, synchronous
  है, और checkout तक इसका server पर कोई जोड़ीदार है ही नहीं। → **Redux Toolkit / Context / `useState`.**

**Server state को Redux में डालना classic over-engineering है:** फिर आप हर endpoint के लिए हाथ से
`loading` flag, `error` flag, cache invalidation और refetch logic लिखते हैं — सैकड़ों lines, जो हमेशा
कहीं न कहीं थोड़ी ग़लत होती हैं — जबकि React Query यह सब पहले से देता है। और client state को React Query
में डालना उतना ही ग़लत है।

**ये दोनों प्रतिद्वंद्वी नहीं हैं। ये दो अलग समस्याओं के दो अलग औज़ार हैं।**

### 🟡 When do you actually need Redux?

Ask three questions:
1. Is it **server state**? → React Query, not Redux.
2. Is it used by **one subtree**? → `useState`, lifted to the common parent.
3. Is it **global, client-owned, and read by many unrelated components that each need a slice**?
   → Redux (or Zustand/Jotai).

The **cart** in this app passes all three tests, and `src/store/cartSlice.ts` says why: it is client
state until checkout, and it is read by the header badge, the drawer, the cart page and every product
card. **Context would re-render all of them on every change**, because Context has no slice
subscription. `useSelector` + `createSelector` means each component subscribes to exactly the derived
value it reads.

**And be prepared to say when NOT to.** Most apps that reach for Redux need React Query and three
`useState`s. Reaching for Redux on day one is a smell.

### 🟡 Explain Redux Toolkit's Immer "mutation".

```ts
// src/store/cartSlice.ts
addItem(state, action) {
  const existing = state.lines.find((l) => l.productId === product.id);
  if (existing) { existing.quantity += quantity; return; }   // ← "mutation"?!
  state.lines.push({ /* … */ });                             // ← "mutation"?!
}
```

**The reducer is still pure.** RTK runs every reducer inside **Immer**, which hands it a **`Proxy`
draft**, records the mutations as a patch set, and produces a **brand-new immutable state** from them
— with **structural sharing** for free (unchanged items keep their original references, so a memoized
`<CartLineItem>` for an untouched line does not re-render). The store never sees the object you
mutated.

**The one rule: never both mutate the draft and return a value.** Do one or the other.

This is the single biggest source of "wait, aren't reducers supposed to be pure?" confusion in
interviews, and being able to explain it crisply is worth real points.

### 🟡 Why `createSelector`?

Because `useSelector` compares its result with **`Object.is`**. A selector like
`state => state.cart.lines.map(l => l.title)` returns a **brand-new array on every call**, so
`Object.is` always says "changed", so the component **re-renders on every dispatch anywhere in the
app** — including dispatches that never touched the cart.

`createSelector` memoizes on its **inputs**: it only recomputes when `state.cart.lines` is a new
reference. `src/store/cartSlice.ts` uses it for `selectCartCount`, `selectCartSubtotal` and
`selectCartTotals`. This is one of the most-asked "why is my component re-rendering" questions and
memoizing the selector is the answer.

### 🟡 React Query: `staleTime` vs `gcTime`?

- **`staleTime`** — how long data is considered **fresh**. Within this window, a component mounting
  with the same key gets the cache with **zero network requests**. The **default is 0**, meaning every
  mount refetches — which is why apps that "feel slow" so often just need a `staleTime`.
- **`gcTime`** (formerly `cacheTime`) — how long an **unused** (no observers) cache entry survives
  before garbage collection.

**`gcTime` should be longer than `staleTime`**, so back-navigation is instant: the data renders from
cache immediately, *then* revalidates in the background. `src/lib/queryClient.ts` sets
`staleTime: 60_000`, `gcTime: 5 * 60_000`.

### 🟡 Query keys — why a factory?

Because **invalidation is prefix-based**: `invalidateQueries({ queryKey: ['products'] })` matches every
key that *starts with* `['products']`. That only works if the keys are built consistently. Inline keys
drift — one file writes `['product', id]`, another writes `['products', 'detail', id]` — and then a
mutation silently fails to refresh half the screen, and nobody notices for a month.

`src/lib/queryKeys.ts` centralises them into an enforced hierarchy:

```
['products']                          → everything product-related
['products', 'list']                  → every list, any filter
['products', 'list', { ...filters }]  → one specific filtered list
['products', 'detail', slug]          → one product
```

So after editing a product in the admin panel, invalidating `keys.products.all` refreshes the
catalogue, the detail page and the admin table in one call.

### 🔴 Optimistic updates — and when NOT to

**Optimistic:** update the cache immediately, fire the mutation, and **roll back** if it fails.
`onMutate` → cancel in-flight queries, snapshot the previous value, `setQueryData` optimistically;
`onError` → restore the snapshot; `onSettled` → invalidate to reconcile with the server.

**Optimism is for writes that are cheap, reversible, and near-certain to succeed** — toggling a like,
reordering a list.

**Placing an order is none of those.** `src/features/checkout/hooks/useCheckout.ts` deliberately does
**not** optimistically update, and the file says why: checkout can fail on stock, on payment, on
validation — and rendering a fake "order placed" screen that you then have to snatch back is far worse
than a two-second spinner. **Choosing NOT to be optimistic is as much of a design decision as choosing
to be, and knowing the difference is the actual interview answer.**

That same file also sets `retry: false`. **The reason has two layers, and the second one is the senior
answer.**

**Layer one:** React Query's default (3 retries) would place the same order three times if the response
was lost on a flaky network. Retries are safe for GETs; a bare POST that debits stock is not.

**Layer two:** `POST /orders` in this app **is now idempotent.** It carries an idempotency key
(`src/features/checkout/hooks/useCheckout.ts`), backed by a `UNIQUE (user_id, idempotency_key)`
constraint in `server/src/db/schema.sql`. **So an automatic retry would now be *safe*.** It is still
turned off, deliberately — because an automatic retry on a failed order **hides the failure from the
user**, who deserves to see "out of stock" immediately rather than three seconds later.

**"Safe" and "desirable" are not the same thing**, and separating them is the actual answer. Full
walkthrough in `docs/14-best-practices.md` §12.3.

### 🟡 What must a mutation invalidate?

**Everything it made stale — which is usually more than you think.** `useCheckout`'s `onSuccess`
invalidates **two** key trees, for two distinct reasons:

- `keys.orders.all` — the user has a new order; every list of orders is now wrong.
- `keys.products.all` — placing an order **decremented stock on the server**. The catalogue, the
  product detail page and the admin table are all holding stale stock counts. **Forgetting this is
  how a user adds a now-sold-out item straight back to the cart.**

It also *seeds* the detail cache with the order the server just returned
(`queryClient.setQueryData(keys.orders.detail(order.id), order)`), so the confirmation page renders
instantly instead of firing a GET for data you are already holding.

---

## 7. Routing

### 🟢 Client-side routing — how does it work?

The router intercepts link clicks, calls `history.pushState()` to change the URL **without a network
request**, and swaps the rendered component. It listens to `popstate` so Back/Forward work. There is
no page load, so the app shell (header, cart badge, Redux store) persists.

**The one thing that always trips people:** on a **hard refresh** of `/products/lamp`, the browser
*does* hit the server for that path. The server must be configured to return `index.html` for every
unmatched route (an SPA fallback), or the user gets a 404. `vite preview` and Vite's dev server do
this for you; a real nginx/S3 deploy does not, unless you tell it to.

### 🟡 Protected routes

A layout route that checks auth and either renders `<Outlet />` or `<Navigate to="/login" replace />`.
`src/components/common/ProtectedRoute.tsx` exports both `ProtectedRoute` (with a `requireAdmin` flag)
and `GuestOnlyRoute` (an authenticated user landing on `/login` gets bounced back).

**Say the important thing out loud:** *"This is a UX guard, not a security boundary. The server
enforces the real one."* `src/app/router.tsx` has that exact comment above the admin routes. A client
route guard is a `if` statement in code the attacker controls. It is there so a customer does not see
a broken admin page, not to stop them.

**Handle `replace`:** `<Navigate to="/login" replace />` — without `replace`, the protected URL stays
in the history stack, so pressing Back from the login page bounces the user straight back into the
guard, into a redirect loop.

### 🟡 URL as state — argue for it.

**The URL should be the source of truth for anything the user would expect to share, bookmark, or
undo with the Back button.** `src/features/products/hooks/useProductFilters.ts` puts *every* catalogue
filter (search text, category, price band, rating floor, in-stock, sort, page) in the query string —
there is deliberately **no `useState<Filters>`** in that hook — and documents four reasons:

1. **Shareability.** `/products?q=lamp&category=lighting&sort=price_asc` **is** the state. Paste it
   into Slack and the recipient sees what you saw. With `useState`, the link is `/products` and the
   state is gone.
2. **Back/Forward actually work.** Filtering is a *navigation* in the user's mental model — they
   expect Back to undo the last filter. With URL state, the browser's history stack **is** the undo
   stack, for free. With `useState`, Back leaves the catalogue entirely, which is the
   single most-complained-about bug in filter UIs.
3. **Refresh/restore survives.** F5, or a mobile browser evicting and restoring the tab.
4. **One source of truth** — the real engineering argument. The URL has to be updated anyway (see
   1–3). If component state *also* exists, you now own **two copies of the same truth** and must keep
   them in sync — which is where the
   `useEffect(() => setFilters(parseUrl(search)), [search])` anti-pattern is born: an extra render on
   every change, a frame of stale UI, and an infinite loop the first time someone also writes the
   reverse effect.

**And name the cost, because that is what makes it a senior answer:** the URL is a **stringly-typed,
untrusted store**. Anyone can hand-edit `?minRating=banana`. So every read goes through a parser that
validates and falls back — never `Number(param)` straight into the query. That is exactly what
`parseNumber` and `parseSort` in that file do.

### 🟡 `useNavigate` vs `<Link>`?

Use **`<Link>`** (or `<NavLink>`) for anything the user *navigates* to. It renders a real `<a href>`,
which means: middle-click and Ctrl+click open a new tab, right-click → "copy link address" works,
screen readers announce it as a link, and crawlers can follow it. `useNavigate` renders nothing and
breaks all of that.

Use **`useNavigate`** only for navigation that is the *consequence of something else*: after a
successful form submit, after a logout, in a redirect guard.

---

## 8. Forms

### 🟡 Controlled forms vs React Hook Form — why the library?

A fully controlled form re-renders the **whole form on every keystroke** in every field. For a
10-field checkout that is fine; for a 60-field admin form with validation it is visibly laggy.

**React Hook Form is uncontrolled by default** — it registers inputs via refs and reads their values
from the DOM, so typing causes **zero React re-renders**. It only re-renders when the *validation
state* changes. That is the entire performance argument, and it is why this project uses it
(`react-hook-form` + `@hookform/resolvers` + `zod`).

The rest of what you get: `formState` (`isDirty`, `isSubmitting`, `isValid`, `errors`, `touchedFields`),
schema resolvers, field arrays, and — the underrated one — a coherent story for **server-side
validation errors** via `setError`.

### 🟡 Why Zod, and why derive the type from the schema?

**One source of truth.** Write the schema; derive the TypeScript type with `z.infer<typeof schema>`.
Now the runtime validation and the compile-time type **cannot drift apart** — which they absolutely
will if you write an `interface` and a validator separately.

```ts
// src/features/checkout/schema/checkoutSchema.ts (and src/features/auth/schema/authSchema.ts)
const checkoutSchema = z.object({ /* … */ });
type CheckoutForm = z.infer<typeof checkoutSchema>;   // ✅ derived, never hand-written
```

And Zod validates at the **trust boundary**: form input is user input, and user input is `unknown`
until proven otherwise.

### 🟡 How do you surface a server-side validation error?

The client cannot know every rule (uniqueness, stock, fraud). So the server must be able to reject a
field, and the UI must attach that rejection **to the right field**, not to a generic toast.

This project's API contract (`src/types/api.ts`) has a `details?: Record<string, string[]>` on the
error envelope, keyed by form field name, precisely for this. `src/lib/apiClient.ts` normalises every
failure into a typed `ApiError` carrying `code`, `status` and `details`, so the form layer can do:

```ts
onError: (error) => {
  if (error instanceof ApiError && error.details) {
    for (const [field, messages] of Object.entries(error.details)) {
      setError(field as keyof CheckoutForm, { message: messages[0] });
    }
  } else {
    toast(error.message, 'error');   // a non-field error → the toast layer
  }
}
```

**Field-level errors go to fields. Non-field errors go to a toast or an alert.** Mixing them up is a
UX bug that ships constantly.

### 🟡 Form accessibility — the non-negotiables

- Every input has a **real `<label htmlFor>`**. A `placeholder` is **not** a label: it disappears the
  moment the user types, it is unreliably announced, and it fails contrast. Use a visually-hidden
  label if the design has no room — see `src/features/products/components/SearchBar.tsx`.
- Errors are wired with **`aria-describedby`** and the input gets **`aria-invalid`**.
- The error message is in a **live region** (`role="alert"`) so it is announced, not just painted.
- **Do not disable the submit button while the form is invalid.** A disabled button gives the user no
  way to find out *why*. Let them submit, then focus the first error.
- Submit must work on **Enter**, which means a real `<form onSubmit>`, not an `onClick` on a `<div>`.

---

## 9. Testing

### 🟡 What is the Testing Library philosophy?

> **"The more your tests resemble the way your software is used, the more confidence they give you."**

Query the DOM the way a **user** finds things, in this priority order:

1. **`getByRole`** — `getByRole('button', { name: /add to cart/i })`. **This is the default.** It
   asserts the accessible name and role, so it *doubles as an accessibility test*. If you cannot query
   by role, your markup is probably inaccessible.
2. `getByLabelText` — for form fields.
3. `getByPlaceholderText`, `getByText`, `getByDisplayValue`.
4. **`getByTestId`** — the **escape hatch**, not the default. A test that queries `data-testid` will
   still pass after you change the button to a `<div>` and break it for every keyboard user.

**Never** query by CSS class or component internals. Never assert on state. Assert on **what the user
sees**.

### 🟡 What do you actually test?

- **Behaviour, not implementation.** "When I click Add to cart, the badge shows 1" — not "`addItem`
  was called".
- **Reducers and pure utils** — cheap, fast, high value. They are pure functions.
- **Custom hooks** — with `renderHook`. This project has
  `src/hooks/__tests__/useDebounce.test.ts`, `useLocalStorage.test.ts`, `useControllableState.test.ts`.
- **The four states of every async surface** — loading, empty, error, success. See
  `docs/14-best-practices.md`.
- **Integration over unit** for features. A test that renders `<CartPage>` with a mocked API and
  clicks through it is worth ten shallow component tests.

### 🟡 How do you mock the network?

**MSW (Mock Service Worker)** — a dependency of this project. It intercepts at the **network layer**
(a Service Worker in the browser, an interceptor in Node), so your app makes a *real* `fetch`/axios
call and MSW answers it.

**Why this beats `vi.mock('axios')`:** you are testing the *real* code path — the axios instance, its
interceptors, the auth header, the error normalisation in `src/lib/apiClient.ts`, the React Query
retry policy. Mocking the module skips all of that, so your test passes and production breaks. And the
same MSW handlers work in tests, in Storybook, and in local dev with the backend down.

### 🟡 `getBy` vs `queryBy` vs `findBy`?

| | Found | Not found | Async |
|---|---|---|---|
| `getBy*` | element | **throws** | no |
| `queryBy*` | element | **`null`** | no |
| `findBy*` | Promise<element> | **rejects** | **yes** (retries until timeout) |

- `getBy` — the default. It throws with a helpful DOM dump.
- `queryBy` — **only** for asserting absence: `expect(queryByText('Error')).not.toBeInTheDocument()`.
  Using `getBy` there would throw before your assertion ran.
- `findBy` — for anything that appears **after** an async update. `await findByText('Added to cart')`.
  It is `waitFor` + `getBy`, and it is what you use instead of an arbitrary `sleep`.

### 🟡 `userEvent` vs `fireEvent`?

**`userEvent`.** `fireEvent.click(el)` dispatches exactly one synthetic `click`. A real user click is:
`pointerdown` → `mousedown` → `focus` → `pointerup` → `mouseup` → `click`. `userEvent.click(el)` fires
all of them, in order, and it also checks that the element is not disabled and not covered.

That difference **catches real bugs**: a handler on `mousedown` (like `useOnClickOutside`) fires for
`userEvent` and not for `fireEvent`, and a focus-management bug is invisible to `fireEvent` entirely.
`userEvent.type()` also fires a keydown/keypress/input/keyup per character, which is what your
debounce actually sees in production.

### 🟡 This project's test setup

Two Vitest **projects**, configured in `vite.config.ts`:

- **`unit`** — jsdom, `globals: true`, `setupFiles: ['./src/test/setup.ts']`, matching
  `src/**/*.{test,spec}.{ts,tsx}`. For components, hooks, reducers, utils.
- **`storybook`** — Storybook stories run as **real browser tests** via Playwright (Chromium,
  headless), through `@storybook/addon-vitest`. So a story is simultaneously documentation, a visual
  reference, and a test — and `@storybook/addon-a11y` runs axe against every one of them.

`npm test` runs the unit project; `npm run test:ui` runs the storybook project.

---

## 10. Accessibility

### 🟡 Name the accessibility bugs you actually fix in a React app.

1. **`<div onClick>` instead of `<button>`.** A div is not focusable, is not in the tab order, does
   not fire on Enter/Space, and is announced as nothing. **The first rule of ARIA is: don't use ARIA.
   Use the right element.** A `<button>` gives you focus, keyboard, role and semantics for free.
2. **Missing accessible names.** An icon-only button is a button with no name. `aria-label="Close
   dialog"` (and `aria-hidden="true"` on the decorative icon inside it, so it is not announced twice).
   See `src/components/ui/Modal.tsx`.
3. **A placeholder used as a label.**
4. **No focus management in dialogs.** See below.
5. **Colour as the only signal.** An error that is *only red* is invisible to ~8% of men. Add an icon
   and text. And `aria-current="step"` for a step indicator, not just a colour —
   `src/features/checkout/components/CheckoutSteps.tsx` does exactly this, and adds a visually-hidden
   "(completed)" so the check mark (which is `aria-hidden` decoration) is not the only thing carrying
   that meaning.
6. **A toast that nobody hears.** A purely visual toast is *invisible* to a screen-reader user: the
   message is appended to the DOM but never announced. `role="status"` + `aria-live="polite"` fixes it
   (`src/context/ToastContext.tsx`). Use `"polite"` — it waits for a pause in speech; `"assertive"`
   interrupts and should be reserved for genuine errors.

### 🔴 What makes a modal accessible? (asked in the machine-coding round too)

All five, and `src/components/ui/useDialogA11y.ts` implements every one with a comment explaining why
it is not optional:

1. **`role="dialog"` + `aria-modal="true"`** — tells assistive tech that everything outside is inert.
   **Note carefully:** `aria-modal` does **nothing to the browser's Tab order**. A sighted keyboard
   user will still Tab straight out of the dialog and into the page behind the backdrop, where they
   can click things they cannot see. It is not a focus trap.
2. **A focus trap you write by hand.** Tab off the last focusable element wraps to the first;
   Shift+Tab off the first wraps to the last. There is no free version of this.
3. **Focus moves *into* the dialog on open** — to the first focusable element, or to the panel itself
   (which carries `tabIndex={-1}` precisely so it can receive focus when it contains nothing
   focusable). If focus stays on the trigger behind the backdrop, the user's next Tab walks straight
   into the page they were supposed to be blocked from.
4. **Focus is *restored* to the trigger on close.** **Skipping this is the single most common modal
   bug.** When the dialog unmounts, the focused element goes with it, and the browser resets focus to
   `<body>` — so the keyboard user who pressed "Edit address" halfway down a long checkout page is
   silently teleported to the top of the document and has to Tab through the entire header to get
   back. Nothing on screen tells them this happened.
5. **Escape closes it.** (Listen in the **capture** phase, so a child that stops propagation of
   keydown — a combobox eating Escape to close its own popup — cannot break the dialog's Escape.)

Plus: **`aria-labelledby`** pointing at the title (without it the dialog announces as an unnamed
"dialog"), and a **scroll lock** on the body — done in `useLayoutEffect`, not `useEffect`, because
locking the scroll removes the scrollbar gutter and the whole page would visibly jump sideways one
frame after the dialog appeared.

### 🟡 How do you make a rating widget accessible?

**Read-only: ONE element with `role="img"` and a complete `aria-label`** — not five stars.

Five separate star nodes is the default thing to write and it is genuinely bad. Best case each star is
`aria-hidden` and the rating is simply **absent** from the accessibility tree, so a screen-reader user
shopping for a product **cannot tell a 5-star item from a 1-star one**. Worst case each star carries a
label and the user hears "star, star, star, star, star".

`role="img"` tells AT "this cluster of nodes is a single graphic; do not walk into it", and
`aria-label` supplies the alt text. The user hears exactly one sentence: *"Rated 4.5 out of 5, 128
reviews."* That is the entire information content of the widget, delivered the way an image would
deliver it — because that is what it is. See `src/components/ui/Rating.tsx`.

**Interactive:** it becomes a **radio group** (`role="radiogroup"` with five radios), because that is
what "pick one of five" *is*. Arrow keys move between options; that is what a keyboard user expects.

---

## 11. Security

### 🟡 How does React protect against XSS, and where does it stop?

React **escapes everything you interpolate** into JSX. `<div>{userInput}</div>` renders
`&lt;script&gt;` as text, always. (Bonus: the `$$typeof: Symbol(...)` on every element is an
*additional* defence — a JSON payload from a compromised API cannot masquerade as a React element,
because `JSON.parse` cannot produce a `Symbol`.)

**It stops at four places:**
1. **`dangerouslySetInnerHTML`** — the name is the documentation. If you must (rendering a CMS's rich
   text), **sanitise with DOMPurify on the way in**, and do it server-side too.
2. **`href={userInput}`** — `javascript:alert(1)` is a valid URL. Validate the protocol is
   `http`/`https`/`mailto`.
3. **Spreading unvalidated props** — `<div {...untrustedObject} />` can inject
   `dangerouslySetInnerHTML`.
4. **Injecting into a `<script>` or `<style>` tag**, or into a third-party library that itself writes
   to `innerHTML`.

### 🔴 Where do you store the JWT? (the question that separates people)

**Not in `localStorage`.** `localStorage` is readable by **any JavaScript on the page** — so a single
XSS bug, in your code or in **any of your 900 transitive dependencies**, hands an attacker a token
they can exfiltrate and replay.

**This project's design (`src/lib/apiClient.ts`), and it is worth learning as a whole:**

- The **access token lives in memory** — a module variable (`let accessToken`). It dies with the tab
  and is not reachable from an injected `<script>` without already having code execution in our
  origin's scope at the right moment. Not perfect, but it removes the trivially-scriptable "read it
  and POST it somewhere" attack.
- The cost: **a full page refresh wipes it.** That is exactly what the **refresh token** is for — it
  lives in an **httpOnly cookie** that the browser sends automatically and **JavaScript cannot read at
  all**. On boot, the app calls `/auth/refresh` once to mint a new access token (`bootstrapAuth` in
  `src/context/AuthContext.tsx`).
- **httpOnly cookies bring CSRF back**, so you need `SameSite=Lax`/`Strict` (and a CSRF token if you
  ever need `SameSite=None`). The Vite dev proxy in `vite.config.ts` forwards `/api` to `:4000`
  specifically to keep the browser **same-origin**, so the cookie is sent without any cross-site
  restrictions.

### 🔴 The single-flight refresh queue — why?

If **ten queries fire at once** and the access token has just expired, all ten get a 401. The naive
interceptor sends **ten refresh requests**. With **refresh-token rotation** on the server, nine of
them present an already-rotated token, which the server correctly treats as **token reuse** — an
attack signature — and responds by **revoking the whole token family**. The user is logged out at
random, and it is nearly impossible to reproduce.

So: the first 401 starts the refresh and stores the promise; **everyone else awaits that same
promise.** `src/lib/apiClient.ts` implements this with `refreshPromise ??= (async () => {…})()`,
clears it in a `finally` (a failed refresh must not poison every later attempt), and uses a **bare
axios call, not `http`**, for the refresh itself — going through `http` would re-enter the very
interceptor it is inside and recurse until the stack blows.

It also distinguishes `TOKEN_EXPIRED` (refreshable) from `UNAUTHENTICATED` (the session is genuinely
dead — refreshing would just fail again, so bail out immediately rather than adding a pointless
round-trip to the logout path).

### 🟡 Other frontend security must-knows

- **Never trust the client for authorisation.** `src/app/router.tsx`'s `<ProtectedRoute requireAdmin>`
  is a **UX guard**; the server (`server/src/middleware/authorize.ts`) is the real one. Say this out
  loud — interviewers listen for it.
- **Never trust client-computed money.** `src/store/cartSlice.ts`'s `selectCartTotals` computes
  subtotal/shipping/tax/total and the comment is explicit: *"The server recomputes all of this at
  checkout — these numbers are for DISPLAY ONLY and are never trusted as the amount to charge."*
- **Never trust `localStorage`.** The user can edit it, an old build could have written a different
  shape, an extension can corrupt it. `src/store/persistence.ts` parses it into `unknown` and runs
  every entry through an `isCartLine` type guard before it reaches the reducer — otherwise a malformed
  entry is a **white-screen crash on next boot**. (It also versions the key — `shopsphere.cart.v1` —
  so a cart shape change does not rehydrate yesterday's shape into today's reducer.)
- **Never trust the URL.** `src/features/products/hooks/useProductFilters.ts` parses and range-checks
  every query param, because `?minRating=banana` is one keystroke away.
- **`rel="noopener noreferrer"`** on any `target="_blank"` link (modern browsers imply `noopener`, but
  be explicit).
- **CSP**, `npm audit` in CI, and Dependabot. Your dependency tree is your attack surface.

---

## 12. TypeScript

### 🟢 `interface` vs `type`?

See `docs/11-javascript-essentials.md` §14. Short version: `interface` merges (which is how you augment
third-party types) and uses `extends`; `type` can express unions, intersections, tuples, and mapped
and conditional types, which `interface` cannot. Use `interface` for object shapes, `type` for
everything else.

### 🟡 `unknown` vs `any`?

`any` **disables the compiler** and is assignable to anything, so it spreads silently. `unknown` is the
**type-safe top type**: anything is assignable *to* it, but it is assignable *to nothing* until you
narrow it.

**Use `unknown` for every value crossing a trust boundary** — the network, `localStorage`, the URL,
`postMessage`, a `catch` clause. This project does it in `src/store/persistence.ts` (an
`isCartLine(value: unknown): value is CartLine` guard) and via Zod in the form schemas.

### 🟡 Discriminated unions — why perfect for a reducer?

A union of object types sharing a **literal** discriminant (`type`). A `switch` on the discriminant
narrows the union, so each branch sees **exactly the payload that action carries** — `action.productId`
in `REMOVE_ITEM` and `action.product` in `ADD_ITEM`, and referencing the wrong one is a compile error.

Add a `never` exhaustiveness check in the `default`, and the compiler **forces** you to handle every
new action you add:

```ts
default: {
  const _exhaustive: never = action;   // add a new action, forget to handle it → COMPILE ERROR
  return state;
}
```

`src/context/ToastContext.tsx` does exactly this. RTK gives you the same guarantee via
`PayloadAction<T>` (`src/store/cartSlice.ts`).

**The same pattern makes impossible states unrepresentable** for async data:

```ts
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }        // `data` DOES NOT EXIST unless status is 'success'
  | { status: 'error'; error: Error };
```

versus `{ data?: T; loading: boolean; error?: Error }`, which has 16 combinations, 12 of which are
nonsense (`loading` **and** `error`?).

### 🟡 How do you type a component that wraps a `<button>`?

```tsx
interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: 'primary' | 'secondary' | 'ghost';
  isLoading?: boolean;
}
export function Button({ variant = 'primary', isLoading, className, ...rest }: ButtonProps) {
  return <button className={cn(base, variants[variant], className)} {...rest} />;
}
```

You inherit **every real button attribute** — `disabled`, `type`, `form`, `onFocus`, every `aria-*` —
correctly typed, forever, and you never have to add them by hand. See `src/components/ui/Button.tsx`.

### 🟡 What does `as const` buy you?

Two things you use constantly:

1. **Derive a union from a runtime array**, so the list and the type can never drift:
   ```ts
   const SORTS = ['newest', 'price_asc', 'price_desc'] as const;
   type Sort = typeof SORTS[number];   // 'newest' | 'price_asc' | 'price_desc'
   ```
2. **Return a tuple from a custom hook**, so destructuring gives the right type per position:
   ```ts
   return [stored, setValue, remove] as const;   // src/hooks/useLocalStorage.ts
   ```
   Without it, TypeScript infers `(T | ((v: T) => void) | (() => void))[]` — useless.

### 🟡 Utility types you actually reach for

`Partial` (a PATCH body, a form draft) · `Pick` (a list-view projection) · `Omit` (a card view) ·
`Record<Union, X>` (**exhaustive** key maps — add a variant and the object is a compile error until you
handle it) · `ReturnType` (`src/store/index.ts` derives `RootState` from the store rather than
hand-writing it, so the types **cannot drift** from the reducer map) · `Awaited` · `NonNullable`.

### 🟡 Why does this codebase write `import type { … }`?

`verbatimModuleSyntax` is on in `tsconfig.app.json`. With it, a value-import that only carries types is
a **compile error** — because the bundler cannot know to erase it. It is not a style preference; it is
a correctness requirement for the bundler, and it makes the type/value distinction explicit at every
import site.

---

## 13. JavaScript

> The full treatment is in **`docs/11-javascript-essentials.md`**. These are the ones that come up in
> the React round specifically.

### 🟡 What is a closure, and what is a *stale* closure?

A function bundled with the lexical scope it was created in. In React, **every render creates new
closures over that render's props and state.** A callback that outlives its render — a `setInterval`,
a subscription, a `useCallback(fn, [])` — is still reading the **old** values. That is a stale closure.

Three fixes: (1) the **functional updater** `setX(prev => …)`; (2) a **latest ref**; (3) **correct
dependencies**. Never delete a dep to silence the lint rule — that does not fix the closure, it
freezes it.

### 🟡 Explain the event loop, and why `setState` "looks" async.

Sync code → **drain the entire microtask queue** (promises, `await` continuations) → render → take
**one** macrotask (`setTimeout`, a DOM event) → repeat. That asymmetry is why `Promise.then` always
beats `setTimeout(fn, 0)`.

`setState` is **not** async in the promise sense — it is **batched**. React collects every update from
one event into one work loop and re-renders **once**. And the reason `count` does not change on the
next line is **closures**: `count` is a `const` captured by the current render. React 18 batches in
**all** contexts (promises, timeouts, native handlers); React 17 only batched inside synthetic events.
`flushSync` opts out.

### 🟡 `==` vs `===` vs `Object.is`, and why React cares.

`==` coerces; `===` does not; `Object.is` is `===` plus `NaN === NaN` is `true` and `+0 !== -0`.

**React uses `Object.is`** for state-change bail-out *and* for dependency-array comparison. The
consequence: **a new object or array literal in a dep array is ALWAYS "changed"**, so the dep array is
useless and the effect runs every render. Fix by depending on the **primitive**, or `useMemo`-ing the
object, or serialising it (which is what `src/hooks/useIntersectionObserver.ts` does with
`JSON.stringify(threshold)`, because callers pass `{ threshold: [0, 0.5, 1] }` inline).

### 🟡 `??` vs `||`

`||` falls back on any **falsy** value; `??` falls back only on `null`/`undefined`.
`product.stock || 10` is a **production bug**: a sold-out product (`stock === 0`) shows "10 in stock".
So is `line.quantity || 1`, and `coupon.percent || 5`.

---

## 14. CSS & Tailwind

### 🟢 Why Tailwind?

- **Colocation.** The style is on the element. You do not context-switch to a `.css` file, and you
  never have to guess whether `.card-title` is still used anywhere.
- **No dead CSS.** Classes are generated only for what is used, so the stylesheet cannot grow
  monotonically the way a hand-written one does.
- **No naming.** Naming things is genuinely hard, and BEM class names are a whole taxonomy to
  maintain.
- **A design system by constraint.** `p-4`, not `padding: 17px`. The scale *is* the design system.

**The honest downsides** (say these — a candidate who only sells is a candidate who has not used it):
long `className` strings, a real learning curve, and it is **worse for genuinely complex, stateful CSS**
(intricate keyframe animations, complex grid template areas) where you end up writing plain CSS anyway.

### 🟡 How do you handle conditional and conflicting classes?

`src/lib/cn.ts` — `clsx` for conditional joining, `tailwind-merge` for **conflict resolution**.

The conflict problem is real and specific: `cn('px-4', props.className)` where the caller passes
`px-8`. Both classes end up on the element, and **which one wins is decided by their order in the
generated stylesheet**, not by the order in your `className` string. So your component's default
sometimes beats the caller's override, unpredictably. `twMerge` understands Tailwind's class groups
and **removes the losing one**, so the last one genuinely wins. **Every component library built on
Tailwind needs this, and forgetting it is why "my override doesn't work" is such a common complaint.**

### 🟡 Dark mode?

Tailwind's `dark:` variant, driven by a `class` on `<html>` (`class` strategy, not `media`, so the user
can *choose*). `src/context/ThemeContext.tsx` owns it.

**The gotcha:** on first paint, the persisted theme has not been read from `localStorage` yet, so the
page renders light and then **flashes** to dark. The fix is **not** a hook — a hook runs too late. It
is a **blocking inline `<script>` in `<head>`** that reads localStorage and sets the class on `<html>`
*before the first paint*. `src/hooks/useLocalStorage.ts` documents exactly this in its SSR-guard
comment.

### 🟡 CSS-in-JS — why did the industry move away?

Runtime CSS-in-JS (styled-components, Emotion) generates and injects styles **at runtime**, which
means: a serialisation cost on every render, a larger bundle, and — the fatal one — it **does not work
with React Server Components**, because it needs a client-side runtime and a React context.

The industry moved to **zero-runtime** approaches: Tailwind, CSS Modules, vanilla-extract, or
compile-time CSS-in-JS (Linaria, Panda). All of them produce a static `.css` file at build time.

---

## 15. 🔥 Machine coding / live coding round

> **This is what actually gets asked.** 45–90 minutes, a blank editor, "build me X". The interviewer
> is not primarily checking whether it works — they are checking **what you notice**. Every spec below
> lists what they are actually checking.

---

### 15.1 Autocomplete / search with debounce 🟡

**Spec.** An input. As the user types, fetch matching products and show a dropdown. Keyboard
navigation (↑/↓/Enter/Escape). Click outside to close. Do not fire a request per keystroke.

**What they are actually checking:**
- **You debounce** — and you can explain *why* it is debounce and not throttle. ("Dropping the
  intermediate keystrokes is fine, and I only want the final query — that is debounce. A throttle
  would fire mid-word.")
- **The race condition.** The user types "a", then "ab". Two requests. "a" hits a cold cache (800ms),
  "ab" hits a warm one (60ms). Responses land `ab → a`, and the **last one wins** — the user sees
  results for "a" while "ab" is in the box. **This is the single most common bug in hand-rolled
  search, and noticing it unprompted is what passes the round.** Two defences: `AbortController` in
  the cleanup, *and* a monotonic request id (an abort is not instantaneous, and non-fetch transports
  may not support it at all).
- **Cleanup** on unmount.
- **Accessibility.** It is a `combobox`: `role="combobox"`, `aria-expanded`, `aria-controls`,
  `aria-activedescendant` pointing at the highlighted option, `role="listbox"`/`role="option"`. Most
  candidates ship a `<div>` and lose the point silently.
- **Loading and empty states.** "No results for 'xyz'" is not the same as a blank dropdown.

**In this project:** `src/hooks/useDebounce.ts` (both the value and the callback forms),
`src/features/products/components/SearchBar.tsx` (the controlled input, with Escape-to-clear and a
visually-hidden label), `src/features/products/hooks/useProductFilters.ts` (debounce → URL →
React Query), and `src/hooks/useFetch.ts` (which documents the race condition and both defences in
full).

---

### 15.2 Shopping cart 🟡

**Spec.** Add to cart, remove, change quantity, show a subtotal and a line count. Persist across
reloads.

**What they are actually checking:**
- **Immutable updates.** `lines.push(x); setLines(lines)` **does not re-render** — same reference,
  `Object.is` sees no change. This is *the* test. (`docs/11-javascript-essentials.md` §6.)
- **Adding an item that is already in the cart increments the quantity**, it does not add a second
  line. Half of candidates miss this.
- **Derived state is derived, not stored.** The subtotal is `lines.reduce(...)`, computed. It is not a
  `useState` you have to remember to update in five places.
- **Edge cases:** quantity 0 → remove the line. Quantity capped at available stock (otherwise the user
  discovers it at checkout, where the server rejects the whole order).
- **Persistence,** and whether you validate what comes back out of `localStorage`.

**In this project:** `src/store/cartSlice.ts` (RTK + Immer, `createSelector`-memoized totals),
`src/store/persistence.ts` (a **middleware**, not a `useEffect` — because persistence is a property of
the *store*, not of any component's lifecycle; doing it in an effect means the cart silently stops
saving the moment that component unmounts), `src/features/cart/components/CartLineItem.tsx`,
`src/features/cart/components/CartTotals.tsx`, `src/features/cart/pages/CartPage.tsx`.

---

### 15.3 Infinite scroll 🟡

**Spec.** Load more items when the user reaches the bottom of the list.

**What they are actually checking:**
- **`IntersectionObserver`, not a scroll listener.** A scroll handler runs your code on the main
  thread for **every scroll event**, and calling `getBoundingClientRect()` in it forces a synchronous
  layout each time. `IntersectionObserver` is computed **off the main thread** by the browser's
  compositor and delivers batched, throttled callbacks. For a grid with 60 lazy images it is the
  difference between a smooth scroll and a janky one.
- **`observer.disconnect()` in the cleanup.** The observer holds a **strong reference** to the observed
  node *and* to the callback closure — leaving it alive keeps a detached DOM subtree out of GC's
  reach. On a list page that mounts/unmounts hundreds of cards, that leak is measurable within a
  minute.
- **A guard against double-firing.** The sentinel can intersect twice before `loading` flips.
- **Knowing when to stop** (`hasMore`).
- **The senior bonus: offset vs cursor pagination.** With **offset** (`?page=3`), if someone inserts a
  product between your page-1 and page-2 requests, the window shifts and you get a **duplicate**; if
  someone deletes one, you **silently skip an item** and nobody ever notices in QA. And
  `OFFSET 10000 LIMIT 12` makes the database walk and discard 10,000 rows. A **cursor**
  (`?after=<opaque-token>`) is a stable "everything after THIS row", so concurrent inserts/deletes
  shift nothing and the DB seeks straight to it via the index. What you give up is random page access
  — you cannot ask a cursor API for "page 7" — **which is exactly why a paginated catalogue and an
  infinite catalogue can genuinely want different backends.**

**In this project:** `src/hooks/useInfiniteScroll.ts`, `src/hooks/useIntersectionObserver.ts`,
`src/features/products/hooks/useInfiniteProducts.ts` (which documents the offset/cursor trade-off in
full, derives `hasNextPage` from the **server's** flag rather than `items.length === pageSize` to
avoid the classic off-by-one, and sets `maxPages: 20` — because the under-discussed cost of an
infinite query is that a background refetch re-fetches **every page currently held, sequentially**;
scroll to page 40, tab away, tab back, and you fire 40 requests),
`src/features/products/pages/InfiniteCatalogPage.tsx`.

---

### 15.4 Modal with a focus trap 🔴

**Spec.** Open/close. Escape closes. Click the backdrop closes. Focus is trapped inside. Focus returns
to the trigger on close. The body does not scroll behind it.

**This is the most common a11y-flavoured machine-coding question, and most candidates fail it.**
Everything they are checking is in §10 above and implemented in `src/components/ui/useDialogA11y.ts` +
`src/components/ui/Modal.tsx`. Beyond the five a11y points, the two *engineering* things they look for:

- **`createPortal`**, and being able to say **why**: `overflow: hidden` on an ancestor clips the modal,
  and any ancestor with `transform`/`filter`/`opacity`/`will-change` creates a **stacking context**
  inside which `z-index: 9999` cannot climb out.
- **The backdrop is a *sibling* of the panel, not its parent.** If the panel were nested inside the
  backdrop, every click on the panel would also be a click on the backdrop, and you would need
  `e.stopPropagation()` on the panel to stop it closing — which then breaks anything outside relying
  on those events. Making them siblings means "click the backdrop" is literally "click the backdrop",
  with no propagation games.
- **The scroll lock in `useLayoutEffect`**, and **saving/restoring the previous `overflow` value**
  rather than assuming it was the default — because if a Drawer opens a Modal, the Modal's cleanup
  would otherwise unlock the page while the Drawer is still open. And **padding the body by the
  scrollbar width**, or every fixed header on the page shifts right by ~15px the instant the modal
  opens.

---

### 15.5 `useFetch` 🟡

**Spec.** `const { data, loading, error, refetch } = useFetch<T>(url)`.

**What they are actually checking** — the two bugs the hook exists to fix:

1. **Cancellation.** `AbortController`, aborted in the effect cleanup. And **an abort is not a
   failure** — surfacing it as an error would flash "Something went wrong" every time the user types
   another character. So: `if (error instanceof DOMException && error.name === 'AbortError') return;`
2. **The race condition** (see 15.1) — a monotonic request id as a second line of defence.

Plus: **`fetch` does not reject on 4xx/5xx** — only on a network failure. A 500 is a "successful"
fetch with `ok === false`. Forgetting this is why so many hand-rolled hooks happily set `data` to an
HTML error page. And `loading` should start `true` when there is a url, so the first paint is a
skeleton and not an empty state that flickers into content.

**Then, unprompted, say why you would not ship it.** That is the difference between "I can write a
hook" and "I know why I wouldn't". React Query gives you: request **deduplication** (ten components
asking for the same key issue **one** request; here, ten components = ten fetches), a **shared keyed
cache** (navigating back to a product is instant; here every mount refetches from zero and the user
stares at a spinner they have already seen), **background refetch + `staleTime`**, **retries with
backoff and the judgement not to retry a 404**, **mutations with optimistic updates and rollback**,
**infinite queries that keep previous data instead of flashing a spinner**, and **devtools** — you can
*see* the cache, which changes how you debug.

**In this project:** `src/hooks/useFetch.ts` documents every one of these points at length, and the
production code in `src/features/**` uses React Query.

---

### 15.6 Debounce / throttle from scratch 🟡

Covered in full in `docs/11-javascript-essentials.md` §11 (both the plain-JS and the React versions,
plus leading/trailing edges, `cancel`, and `flush`).

**What they are checking:**
- **You know the difference and can state it in one line each.** Debounce = "wait until they stop";
  throttle = "at most once every N ms".
- **The trailing edge on the throttle.** A leading-edge-only throttle **drops the last value of a
  burst** — for a scroll handler that means the UI freezes a few hundred pixels from where the user
  actually stopped. **That is the bug interviewers look for.**
- **In React: a stable function identity + a latest-callback ref.** A naive
  `const debounced = debounce(fn, 300)` in the component body creates a **new debounce instance every
  render**, so the previous timer is orphaned and it debounces **nothing**.
- `cancel` and `flush` (fire the pending call now — on blur, or on early submit).

**In this project:** `src/hooks/useDebounce.ts`, `src/hooks/useThrottle.ts`,
`src/hooks/__tests__/useDebounce.test.ts`.

---

### 15.7 Star rating component 🟡

**Spec.** Display 0–5, fractional allowed (4.5 renders a half star). Optionally interactive, with
hover preview.

**What they are actually checking:**
- **The half star.** The neat solution is two stacked icons — a grey one, and a gold one clipped by an
  overlay whose `width` is `fill * 100%`. Candidates who try to do it with an SVG gradient usually run
  out of time.
- **Hover vs committed value.** Hovering previews; clicking commits. Two pieces of state, and the
  hover one must reset on mouse-leave.
- **Accessibility, and this is the real point** (see §10): read-only is **one** `role="img"` with a
  complete `aria-label`, not five stars. Interactive is a **radio group**, because "pick one of five"
  *is* a radio group — with arrow-key navigation, which is what a keyboard user expects.

**In this project:** `src/components/ui/Rating.tsx`.

---

### 15.8 Multi-step form / wizard 🟡

**Spec.** Address → Review → Confirmation. Next/Back. Validate per step. Do not lose data on Back.

**What they are actually checking:**
- **Where the state lives.** One state object in the parent, not per-step state that is destroyed on
  unmount. Going Back must not lose what was typed.
- **Per-step validation** — you cannot validate the whole schema at step 1, because steps 2 and 3 are
  legitimately empty. (Zod: `.pick()` a per-step sub-schema, or use RHF's `trigger(fieldNames)`.)
- **The step indicator is accessible.** It is an **ordered list inside a `<nav>`**, because that is
  what it *is* — an ordered sequence of destinations. A row of `<div>`s conveys nothing to a screen
  reader; a list announces "list, 3 items" and gives the user their position. **`aria-current="step"`
  is the load-bearing attribute** — colour alone marks the active step for sighted users, and without
  `aria-current` all three steps read identically. See
  `src/features/checkout/components/CheckoutSteps.tsx`.
- **Guarding the URL.** Can the user deep-link to step 3 with an empty step 1? (Answer: redirect them
  back.)
- **The submit is idempotent-safe** — see 15.11 and §16.

**In this project:** `src/features/checkout/pages/CheckoutPage.tsx`,
`src/features/checkout/components/CheckoutSteps.tsx`,
`src/features/checkout/schema/checkoutSchema.ts`, `src/features/checkout/hooks/useCheckout.ts`.

---

### 15.9 Pagination 🟡

**Spec.** Page numbers with ellipses (`1 … 4 5 [6] 7 8 … 20`), prev/next, disabled at the boundaries.

**What they are actually checking:**
- **The ellipsis algorithm.** Always show first, last, current, and a window of ±1 or ±2 around
  current; insert an ellipsis wherever there is a gap of more than one. Getting the boundary cases
  right (current = 1, current = last, total ≤ 7) is most of the work, and this is a genuine
  "can you write a correct loop" test.
- **The page goes in the URL,** not in `useState` (see §7). It must be shareable and Back-able.
- **Accessibility:** it is a `<nav aria-label="Pagination">`, the current page has
  `aria-current="page"`, and the buttons have real accessible names (not just "‹").
- **`keepPreviousData` / `placeholderData`** in React Query, so changing page does not blank the table
  and flash a spinner — the old page stays visible, dimmed, while the new one loads.

**In this project:** `src/components/ui/Pagination.tsx`,
`src/features/products/pages/CatalogPage.tsx`, `src/features/products/hooks/useProducts.ts`.

---

### 15.10 Toast / notification system 🟡

**Spec.** `toast('Added to cart', 'success')` from anywhere. Auto-dismiss after 4s. Manual dismiss.
Stack multiple.

**What they are actually checking:**
- **A context + portal**, so any component can fire one without prop drilling.
- **Split contexts.** If the toast **list** and the `toast()` **function** share one context, every
  component that only wants to *fire* a toast (60 product cards, the checkout button) re-subscribes to
  the *list* and re-renders every time any toast appears anywhere. Splitting them means the dispatch
  context's value is **referentially stable forever**, so firing a toast re-renders only the viewport
  that actually renders the list. **This is a genuinely strong thing to say and most candidates never
  do.**
- **Timers cleaned up on unmount**, and cleared on manual dismiss (or the toast is removed and then
  the timer fires again into nothing).
- **The stack is capped.** An unbounded toast list is a real production failure mode: a retry loop
  that fires a toast per failure will paper over the entire viewport.
- **`role="status"` + `aria-live="polite"`.** A purely visual toast **does not exist** for a
  screen-reader user.
- **Stable ids.** `useId()` as a prefix + a counter — not `Math.random()`, which breaks hydration and
  makes tests non-deterministic.

**In this project:** `src/context/ToastContext.tsx` — it does all six, and the file explains each one.

---

### 15.11 Virtualized list 🔴

Covered in §4 ("How do you render 10,000 rows"), with a working fixed-height implementation.

**What they are checking:**
- **That you open by saying memoization cannot fix this.** The bottleneck is 10,000 **DOM nodes**, not
  10,000 re-renders. Candidates who reach for `React.memo` here have misdiagnosed the problem, and the
  interviewer is watching for exactly that.
- The **spacer + absolute offset + slice**, the **overscan**, and the `startIndex` maths.
- The senior signals: you volunteer the failure modes (**Ctrl+F cannot find what is not in the DOM** —
  permanent, and disqualifying for some lists; screen readers need `aria-setsize`/`aria-posinset`;
  "select all" must run on the data), you say you would reach for `@tanstack/react-virtual` in
  production, **and you say you would not virtualise 100 rows.**

**In this project:** `src/patterns/performance/VirtualizedList.tsx` — hand-rolled, no library, 10,000
rows, with a **live DOM-node counter rendered on screen** (~15 nodes of 10,000). That counter is the
demo: it makes the entire argument visible in one number.

**And keep the distinction that shows judgement:** the *catalogue* in this app deliberately uses
**pagination** + **infinite scroll** instead, because a catalogue user needs shareable, bookmarkable
pages. *"I'd virtualise an admin table or a chat log — one continuous scroll, no meaningful page to
share. For a catalogue I'd paginate. I've built both here, and the reason they differ is the user, not
the row count."*

---

## 16. 🏗️ System design for frontend

### 🔴 Design an e-commerce frontend.

**Drive the conversation. Do not just start naming libraries.**

**1. Clarify the requirements (2 minutes, and it earns you the round).**
Scale? Catalogue size? SEO-critical or behind a login? Mobile-first? Which markets/currencies?
Guest checkout? Real-time inventory? Team size?

**2. Rendering strategy — and this is where the senior answer lives.**
A storefront is **SEO- and LCP-critical**, so it is **not** a pure CSR SPA.
- **Product catalogue + product detail** → **SSG/ISR**. The content changes rarely, must be indexed,
  and must paint fast. ISR revalidates in the background when a product changes.
- **Cart, "recommended for you", anything personalised** → **SSR** or a client-side fetch into a
  server-rendered shell.
- **Account, order history, admin** → **CSR**, behind the login. No SEO value, so no reason to pay for
  server rendering.
- **React Server Components** for the data-fetching layer, so the database query and the product
  formatting logic never ship to the browser.

**3. Data layer.**
- **Server state → React Query.** Keyed, cached, deduplicated, background-revalidated. A hierarchical
  key factory (`src/lib/queryKeys.ts`) so invalidation is prefix-based and cannot drift.
- **Client state → Redux Toolkit** for the cart (many unrelated readers, each needing a slice), plain
  `useState`/Context for everything local.
- **URL state** for filters, search, sort, page (`src/features/products/hooks/useProductFilters.ts`).

**4. Architecture.** Feature-first (`src/features/<domain>/{api,hooks,components,pages}`), a shared
`ui/` primitives layer, one `lib/` for cross-cutting infrastructure. See `docs/14-best-practices.md`.

**5. Performance budget.** Route-level code splitting, vendor chunking, an image CDN with AVIF/WebP and
`srcset`, `fetchpriority="high"` on the LCP image, skeletons sized to match the content (CLS), and
prefetch-on-hover for product links.

**6. The bits people forget, and they are the ones that get you hired:**
- **Money is integers.** Store paise/cents, never floats. `0.1 + 0.2 !== 0.3`.
- **The server is the source of truth for price and stock.** The client's totals are for **display
  only** (`src/store/cartSlice.ts` says exactly this).
- **Checkout needs an idempotency key.** The failure is **not "the request failed"** — it is **"the
  request succeeded and the response was lost."** The client cannot tell those two apart, which is
  exactly why the server must. Mint one UUID **per attempt** (in a ref, so a re-render or a double-click
  does not mint two), rotate it **after success** (or the server returns the same order forever), and —
  **the part that separates a real answer from a memorised one** — enforce it with a **`UNIQUE
  (user_id, idempotency_key)` constraint**, not a `SELECT`-then-`INSERT`, which is a **TOCTOU race**
  that two concurrent retries both win. **The SELECT is an optimisation; the UNIQUE constraint is the
  correctness.** Built here: `src/features/checkout/hooks/useCheckout.ts`,
  `server/src/modules/orders/order.service.ts`, `server/src/db/schema.sql`.
- **Optimistic updates for the cart** (cheap, reversible), **never for checkout**
  (`src/features/checkout/hooks/useCheckout.ts`).
- **Error boundaries** at the route level, so one broken widget is not a white screen.
- **Observability**: Sentry, and real-user Web Vitals — not just Lighthouse in CI.
- **Feature flags**, so you can dark-launch checkout changes.

### 🔴 How would you structure a large React app?

See `docs/14-best-practices.md` in full. The short version: **feature-first, not type-first.**

A type-based structure (`/components`, `/hooks`, `/api`, `/utils`, all flat and global) means that
**adding one feature is a shotgun edit across six folders**, and **deleting one is an archaeology
project** — you can never be sure whether `formatOrderDate` is used anywhere else. Feature-first
(`src/features/orders/{api,hooks,components,pages}`) gives you **colocation** (everything for a
feature is in one place) and **deletability** (`rm -rf src/features/orders/` and the feature is gone).

Then: a `components/ui/` layer of **domain-free** primitives (Button, Input, Modal — they know nothing
about products), a `lib/` for cross-cutting infrastructure (the API client, the query client, `cn`), a
`store/` for global client state, and a rule that **features may not import from each other's
internals** — if two features need the same thing, it moves up into `components/ui` or `lib/`.

### 🔴 i18n

- **A library:** `react-i18next` or `FormatJS`/`react-intl`. Do not hand-roll it.
- **Never concatenate strings.** `"You have " + n + " items"` is untranslatable — word order,
  pluralisation and gender all differ per language. Use **ICU message format** with named
  placeholders and **plural categories** (`zero`/`one`/`two`/`few`/`many`/`other` — Arabic has six,
  Russian has four, English has two).
- **`Intl` for everything formattable.** `Intl.NumberFormat` for currency (which handles the symbol,
  the position of the symbol, the thousands separator, and the decimal separator — all of which vary),
  `Intl.DateTimeFormat` for dates, `Intl.RelativeTimeFormat` for "3 days ago",
  `Intl.PluralRules`. It is built in, it is correct, and it is free. This project's
  `src/lib/format.ts` is where that would live.
- **Lazy-load the locale bundles.** Do not ship 20 languages to everyone.
- **RTL.** `dir="rtl"` on `<html>`, and CSS **logical properties** (`margin-inline-start`, not
  `margin-left`) so the layout mirrors automatically. Tailwind's `ps-*`/`pe-*` utilities do this.
- **The hidden cost nobody mentions:** German is ~30% longer than English, and Chinese is much shorter.
  Your layout must survive both. Test with a pseudo-locale that doubles every string.

### 🔴 Micro-frontends — and would you?

**What they are:** independently deployable frontend applications composed into one page, usually via
**Module Federation** (Webpack 5 / Vite plugin), an app shell, or server-side composition.

**When they are worth it:** a genuinely large org where **independent deployment is the actual
bottleneck** — multiple teams that need to ship without coordinating a release, or a gradual migration
off a legacy framework (a strangler-fig, where the new React app takes over one route at a time).

**The costs, and you must name them, because "I'd use micro-frontends" with no caveats is a red flag:**
- **Bundle duplication.** Every micro-frontend ships its own React unless you share it — and sharing
  it means version-locking the teams, which was the thing you were trying to avoid.
- **Two copies of React on the page breaks hooks**, breaks context, breaks everything.
- **No shared runtime state.** The cart lives *where*? Now you need `postMessage`, or a custom event
  bus, or a shared store outside React — all of which are worse than the import you were avoiding.
- **Design system drift.** Three teams, three subtly different buttons.
- **Debugging** across boundaries, and a much harder CI story.

**The honest answer:** *"For most teams, a well-structured modular monolith with feature-first folders
and enforced boundaries gives you 90% of the benefit and none of the cost. I'd only reach for
micro-frontends when independent deployment is a hard organisational requirement, and I'd expect it to
cost me a full-time platform team."*

### 🔴 Optimising the initial load

Diagnose in this order:

1. **TTFB** — server/CDN. Not a frontend problem yet, but you must rule it out.
2. **The critical path.** What is render-blocking? In a CSR SPA, it is the **entire JS bundle**. The
   waterfall is `HTML (empty) → JS → parse+execute → API call → paint` — **three sequential round-trips
   before the user sees a product.** SSG/SSR collapses that to one, which is why it is the right answer
   for a storefront.
3. **Bundle size.** Route-level code splitting; vendor chunking; audit the dependency tree (a date
   picker is often bigger than React); tree shaking (and check that your barrel files are not defeating
   it).
4. **Images.** Almost always bigger than your JS. AVIF/WebP, correct `srcset`/`sizes`,
   `loading="lazy"` below the fold, `fetchpriority="high"` on the LCP image, and explicit
   `width`/`height` so it does not shift the layout.
5. **Fonts.** `font-display: swap` (or `optional`), `preload` the one you need, and subset it.
6. **Preload / preconnect** the API origin and the image CDN, so DNS + TLS are not on the critical
   path.
7. **Prefetch on hover/viewport.** A product link that prefetches its chunk and its data on hover
   feels instant when clicked.

### 🔴 Auth across tabs

The user logs out in tab A. Tab B is still showing their orders. Fix it:

- **The `storage` event.** Writing to `localStorage` fires `storage` in **every other tab** of the same
  origin. **The gotcha, and it is a real interview question:** it does **not** fire in the tab that
  made the change — by design, because that tab already knows. So `storage` alone **cannot keep two
  components in the same tab in sync**. `src/hooks/useLocalStorage.ts` solves this by dispatching its
  **own `CustomEvent`** alongside every `setItem` and listening for both: `storage` covers other tabs,
  the custom event covers this one.
- **`BroadcastChannel`** is the cleaner modern API for the same job — a real pub/sub between same-origin
  tabs, no `localStorage` round-trip.
- **The refresh-token race.** Two tabs both see a 401, both call `/auth/refresh` at once. With refresh
  rotation, the second presents a rotated token, the server sees **token reuse**, and revokes the whole
  family — **logging the user out at random.** The single-flight queue in `src/lib/apiClient.ts` solves
  this *within* a tab; across tabs you need a lock (`navigator.locks`) or a leader-election pattern.
  Mentioning this unprompted is a very strong signal.

### 🔴 Design a real-time notification system

**1. Transport.** Pick deliberately and justify it:
- **Polling** — dead simple, works everywhere, wastes requests. Fine for "check for new orders every
  30s" in an admin panel.
- **SSE (`EventSource`)** — **server→client only**, runs over plain HTTP/2, **auto-reconnects with
  `Last-Event-ID`**, no special infrastructure. **For notifications, this is usually the right answer**
  and most candidates jump straight past it to WebSockets.
- **WebSockets** — full duplex. Necessary for chat, collaborative editing, live cursors. Overkill for
  a notification bell, and it costs you: a sticky connection per user, a separate scaling story, and
  proxies that kill idle connections.

**2. State.** The notification list is **server state** → React Query, with the socket/SSE handler
calling `queryClient.setQueryData` to push new items into the cache (not a parallel `useState` that
drifts from it).

**3. The hard parts, which is what they are actually asking about:**
- **Reconnection with exponential backoff + jitter.** Without jitter, every client reconnects at the
  same instant after an outage and you **thundering-herd your own server back down.**
- **Missed messages.** The connection dropped for 40 seconds. You must **fetch the delta on reconnect**
  (`?since=<last_id>`), not just resume the stream.
- **Deduplication.** At-least-once delivery means you *will* get the same notification twice. Dedupe
  on a server-generated id.
- **Ordering.** Messages can arrive out of order. Sequence numbers.
- **Backpressure.** 500 notifications while the tab was backgrounded. Batch them, and cap the list.
- **Cross-tab.** Four tabs open = four sockets. Use a **`SharedWorker`** (or a leader-election via
  `BroadcastChannel`/`navigator.locks`) to hold **one** connection and fan out to the tabs.
- **Accessibility.** `aria-live="polite"` on the notification region. And **do not steal focus.**
- **Offline.** Queue outgoing acks; reconcile on reconnect.

**4. `useSyncExternalStore`** is the correct primitive if you are exposing the socket's state to React
directly, because a socket is an external store that can mutate mid-render — **that is precisely the
tearing scenario** (`docs/12-react-internals.md` §9).

---

## 17. 🗣️ Behavioural / experience questions

> **These are not filler.** At 5+ years, they are often what the decision actually turns on. Use a
> structure. Be specific. Use real numbers. "It was faster" is not an answer; "TTI went from 4.2s to
> 1.4s" is.

### "Tell me about a performance problem you fixed."

**Use this five-step framework. It is the whole answer.**

> **Symptom → Measurement → Root cause → Fix → Verified result.**

Most candidates give you Symptom and Fix and skip the middle. **The middle is the interview.** Anyone
can add a `useMemo`; the signal is that you *measured before you touched anything*, and that you
*measured again afterwards*.

**🇮🇳 हिंदी — यही पूरा framework है, इसे रट लीजिए:**

> **लक्षण (Symptom) → नाप (Measurement) → असली जड़ (Root cause) → इलाज (Fix) → नापकर पुष्टि (Verified result)।**

ज़्यादातर candidates सिर्फ़ "समस्या यह थी" और "मैंने `useMemo` लगा दिया" बताते हैं — और बीच के तीन क़दम छोड़
देते हैं। **बीच के वही तीन क़दम असली interview हैं।** `useMemo` तो कोई भी लगा सकता है; signal यह है कि आपने
**हाथ लगाने से पहले नापा**, और **बाद में दोबारा नापा**।

और **असली आँकड़े बोलिए।** "तेज़ हो गया" कोई जवाब नहीं है। "हर keystroke पर commit 120ms से घटकर 4ms रह गया,
और real-user monitoring में उस route का INP ~350ms से गिरकर 100ms से नीचे आ गया" — यह जवाब है।

**A worked example (adapt it to something you actually did):**

- **Symptom.** "The product catalogue was janky. Typing in the search box dropped frames — visibly, on
  a mid-range Android. Support tickets said 'the search is laggy'."
- **Measurement.** "I profiled with the React DevTools Profiler and recorded a Performance trace.
  Every keystroke was a **120ms** commit. The flame chart showed all 60 `ProductCard`s re-rendering,
  and the Performance panel showed a long task blocking the main thread past the next frame."
- **Root cause.** "`ProductCard` was `React.memo`'d, so I initially assumed it was fine. It was not:
  the parent passed `onAddToCart={() => add(p.id)}` — **a new function identity on every render** — and
  a `style={{ … }}` object literal. `React.memo` shallow-compares with `Object.is`, so both props
  failed the compare every single time and the memo did **nothing**. I confirmed it with
  `useWhyDidYouUpdate`, which prints exactly which prop changed by reference-but-not-by-value —
  something the Profiler will not tell you."
- **Fix.** "Three changes, in order of leverage. **(1)** Stabilised the callback with `useCallback` and
  hoisted the style object out of the component — the memo started working. **(2)** More importantly,
  I moved the search-input state **down** into the `SearchBar` component and debounced it, so typing no
  longer re-rendered the grid at all. **(3)** I wrapped the filter update in `startTransition`, so even
  when the grid *does* re-render, React can interrupt it to keep the input responsive."
- **Verified result.** "Keystroke commit went from **120ms → 4ms**. INP on the catalogue route went
  from ~350ms to under 100ms in real-user monitoring. I added a Profiler assertion to the test so the
  regression cannot come back silently."

**Note what that answer demonstrates:** measurement discipline, a correct mental model of
`Object.is`/memo, knowing that **structure beats memoization**, and closing the loop with a regression
guard. That is a senior answer.

### "How do you review code?"

**A framework, in priority order:**

1. **Correctness first.** Does it do what the ticket says? What breaks at the edges — empty, one, many,
   error, offline, slow network, a 0, a negative number, a very long string?
2. **Then the four states.** Every async surface must handle **loading, empty, error, success**. Most
   PRs handle two.
3. **Then design.** Is this in the right place? Does it duplicate something that exists? Will the next
   person find it? Is the component doing one thing?
4. **Then details.** Naming, types (`any` is a review comment, every time), tests, a11y.
5. **Style is the linter's job, not mine.** If I am commenting on formatting, the tooling is broken.

**How I comment:**
- **Distinguish blocking from non-blocking.** I prefix: `blocking:`, `suggestion:`, `nit:`, `question:`,
  `praise:`. A wall of unlabelled comments is unactionable and demoralising, and the author cannot tell
  what actually stops the merge.
- **Ask, don't assert** — when I might be wrong. *"What happens if `products` is empty here?"* is
  better than *"this crashes on empty"*, because half the time there is a guard I missed, and the other
  half the author finds the bug themselves.
- **Praise out loud.** A review that is only criticism trains people to avoid review.
- **If it is more than three round-trips, get on a call.** Async review is a terrible medium for
  disagreement.

**What I look for that others miss:** missing effect cleanups, `key={index}` on a list that can
reorder, mutation of props/state, an unhandled error path, a mutation that does not invalidate
everything it made stale, and money in floats.

### "How do you decide when to add a library?"

**Ask, in this order:**

1. **What is the actual problem, and how big is it?** "Format a date" is not a reason to add
   `moment` (300KB, no tree-shaking) when `Intl.DateTimeFormat` is built into the browser.
2. **What is the cost?** Bundle size (check it on bundlephobia before you install, not after),
   transitive dependencies (each one is attack surface), the maintenance burden, and the **exit cost** —
   how hard is it to remove in two years?
3. **What is the maintenance signal?** Last release, open issue count and *age*, bus factor, whether it
   has a types story, whether it works with React 19 / RSC.
4. **Is the problem genuinely hard, and does the library actually solve it?**

**Two worked judgements from this codebase, and having a real "no" is what makes the answer credible:**

- **Yes to React Query.** Caching, deduplication, background revalidation, retry policy, cache
  invalidation, optimistic rollback, infinite queries, devtools. This is **hundreds of lines of
  subtle, well-tested code** that I would otherwise write badly. `src/hooks/useFetch.ts` exists in this
  repo *specifically* to be read and compared against — it is the honest version of what you get
  without the library, and it is missing dedup, a shared cache, background refetch, and retries.
- **No to `redux-persist`.** `src/store/persistence.ts` is **30 lines**. The library brings a
  rehydration lifecycle (`PERSIST`/`REHYDRATE` actions, a `PersistGate` that blocks the first paint,
  non-serializable-check exemptions) — real complexity to carry for **exactly one slice**. **"Add a
  library" is not automatically the senior answer; knowing what the library actually buys you is.**

**And the meta-answer:** *"The default is no. A dependency is a permanent liability with a one-time
benefit. The bar rises with how core the thing is — I'll take a dependency on a router or a query cache;
I will not take one on `is-odd`."*

### "Describe a bad architectural decision you made."

**They are testing self-awareness and whether you learn.** Do not give a fake weakness ("I care too
much"). Give a real one, own it, and say what you would do differently — and *why*, in terms of a
principle you now hold.

**A good shape:**

> "On a previous project we put **everything** in Redux, including all our server data — products,
> users, orders. It felt principled: one store, one source of truth, time-travel debugging.
>
> What it actually meant was that I hand-wrote a `loading` boolean, an `error` field, and a cache-
> invalidation rule **for every single endpoint**. About 40 of them. They were all subtly different
> and about a third of them were wrong — we had a real bug where deleting a product refreshed the
> admin table but not the catalogue, because two different files had spelled the invalidation
> slightly differently.
>
> The lesson was **server state is not client state**. It is a *cached copy* of something you do not
> own and that can change without you knowing, so it needs caching, deduplication, staleness rules and
> background revalidation — none of which Redux gives you and all of which React Query does. Redux is
> excellent at the thing it is for: **synchronous, client-owned state with many independent readers**,
> which is what a cart is.
>
> That is exactly how I split it in this project — `src/lib/queryClient.ts` documents the split, React
> Query owns server state, and Redux owns only the cart. It also means the query keys are centralised
> in `src/lib/queryKeys.ts` so a prefix invalidation cannot silently miss half the screen, which is
> precisely the bug we shipped last time."

**Other honest options:** premature abstraction (a config-driven "generic" component with 14 boolean
props that nobody could use); a shared "utils" folder that became a 2,000-line junk drawer; choosing a
CSS-in-JS library right before RSC made it a liability; not writing tests for the reducer "because it
was simple".

---

## 18. 🪤 Tricky / gotcha questions

### 🟡 "Why does my `useEffect` run twice?"

**Because you are in `<StrictMode>` in development.** React deliberately mounts → unmounts → remounts
every component once, so every effect runs, cleans up, and runs again.

**It is not a bug — it is a runtime linter.** React is simulating what a concurrent renderer is
*allowed* to do to you (React 18+ reserves the right to unmount and remount a component while
preserving its state, for features like `<Offscreen>`), so that a **missing cleanup fails loudly in
dev** instead of silently leaking in production.

**It does not happen in production builds.**

**Do NOT "fix" it with a ref guard** (`if (didRun.current) return`). That is silencing the alarm, not
putting out the fire. **Fix the cleanup:**

```tsx
// ❌ Two intervals. The count jumps by 2. That is the bug telling you it leaks on every navigation.
useEffect(() => { setInterval(tick, 1000); }, []);

// ✅ The effect is now IDEMPOTENT: mount → cleanup → mount leaves you where a single mount would.
useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}, []);
```

**If your effect is genuinely not idempotent** (a POST that charges a card), it **should not be in an
effect at all** — it should be in an event handler.

**🇮🇳 हिंदी.** **क्योंकि आप development में `<StrictMode>` के अंदर हैं।** React जानबूझकर हर component को
एक बार mount → unmount → remount करता है, ताकि हर effect चले, cleanup हो, और फिर से चले।

**यह bug नहीं है — यह एक runtime linter है।** React वही कर के दिखा रहा है जो एक concurrent renderer को
करने की *इजाज़त* है (React 18+ अपने पास यह हक़ रखता है कि वो किसी component को state बचाते हुए unmount और
remount कर दे) — ताकि **छूटा हुआ cleanup dev में ज़ोर से फटे**, production में चुपचाप leak करने के बजाय।

**Production build में यह नहीं होता।**

**इसे ref guard लगाकर "ठीक" मत कीजिए** (`if (didRun.current) return`)। वो आग बुझाना नहीं, अलार्म बंद करना
है। **Cleanup ठीक कीजिए** — तब effect **idempotent** हो जाता है: mount → cleanup → mount का नतीजा वही
होगा जो एक अकेले mount का होता। **यही असली contract है।**

और अगर आपका effect सचमुच idempotent हो ही नहीं सकता (जैसे एक POST जो card charge करता है), तो **वो effect
में होना ही नहीं चाहिए** — वो event handler में होना चाहिए।

---

### 🔴 "OK — but my effect genuinely must run once. I added a `useRef` guard AND a `cancelled` flag. Why does my app now hang forever?"

> **This is the best gotcha in this document, because it is a bug that was actually written, shipped
> into this codebase, and had to be dug back out.** Both guards are individually correct, textbook,
> and recommended. **Together they deadlock.** If you can explain this one, you understand StrictMode
> better than the person interviewing you.

**The setup.** `AuthProvider` must trade the httpOnly refresh cookie for an access token **exactly
once** on boot. It genuinely cannot run twice: the server does **refresh-token rotation**, so the
second call presents a token the first call already rotated away. The server correctly reads that as
**token REUSE** — the signature of a stolen token being replayed — and **revokes the entire token
family**. You get logged out on every dev page load, **by your own security feature.**

So you add a `useRef` dedupe guard. That is right, and a ref is the right tool: it survives re-renders
without causing one, **and it survives StrictMode's fake remount, because React preserves the fiber.**

**And that last property is the trap.** The instinct is to *also* add the usual `let cancelled = false`
cleanup flag, to avoid dispatching into an unmounted tree. That is also right — normally. Combine
them:

```tsx
// ❌ DEADLOCK. Both guards are correct. Together they are fatal.
const didBootstrap = useRef(false);

useEffect(() => {
  if (didBootstrap.current) return;   // guard A: "only run once"
  didBootstrap.current = true;

  let cancelled = false;              // guard B: "ignore the result if we unmounted"

  (async () => {
    const auth = await api.post('/auth/refresh');
    if (cancelled) return;            // 💀 this is where it dies
    dispatch({ type: 'BOOTSTRAP_SUCCESS', user: auth.user });
  })();

  return () => { cancelled = true; };
}, []);
```

**Trace it through StrictMode:**

| | What happens |
|---|---|
| **mount 1** | ref is `false` → set it `true` → **fire the request**, register the cleanup |
| **unmount** | StrictMode's *fake* unmount runs the cleanup → **`cancelled = true`** |
| **mount 2** | ref is **already `true`** (it survived the fake unmount) → **return early, fire nothing** |
| **response** | lands from mount 1 — but *its* `cancelled` is `true` → **the dispatch is skipped** |

**Nothing ever dispatches.** `status` stays `'bootstrapping'` forever. `ProtectedRoute` shows
"Restoring your session…" for eternity. **And no error appears anywhere** — the console is clean, the
network tab shows a perfectly successful 200, and the app is simply, silently, dead.

**Why they are jointly fatal:** guard A says *"only run once"*. Guard B says *"ignore the result of the
run that was thrown away"*. **After StrictMode, those are the same run.** The dedupe guard makes mount
2 fire nothing, so the only response in flight belongs to the run whose cleanup already cancelled it.

**The fix: keep the dedupe, drop the cancel.**

```tsx
// ✅ One request, one dispatch, no deadlock.
const didBootstrap = useRef(false);

useEffect(() => {
  if (didBootstrap.current) return;
  didBootstrap.current = true;

  (async () => {
    try {
      const auth = await api.post<AuthResponse>('/auth/refresh');
      tokenStore.set(auth.accessToken);
      dispatch({ type: 'BOOTSTRAP_SUCCESS', user: auth.user });
    } catch {
      // No cookie, expired, or the API is down — all of these mean "you are not logged in".
      // What matters is that the status LEAVES 'bootstrapping': a bootstrap that can hang
      // is a protected route that can hang.
      dispatch({ type: 'BOOTSTRAP_FAILURE' });
    }
  })();
}, []);
```

**And the justification for dropping it, which is the part that makes this a *senior* answer:**
**dispatching to a genuinely unmounted component is a harmless no-op in React 18+.** The old
*"Can't perform a React state update on an unmounted component"* warning was **removed from React
precisely because it drove people to write exactly this bug** — a whole generation of `isMounted`
flags added to silence a warning about a leak that was never real.

**In this project:** the full reasoning is a long comment in `src/context/AuthContext.tsx`, and there
is a regression test — `src/context/AuthContext.test.tsx`, *"fires exactly one refresh request despite
StrictMode double-mounting"* — so this cannot come back silently.

**🇮🇳 हिंदी.** दोनों guards अलग-अलग बिल्कुल सही हैं, और **साथ में जानलेवा।**

`AuthProvider` को boot पर httpOnly refresh cookie के बदले access token लेना है — **ठीक एक बार**। दो बार
चल ही नहीं सकता: server refresh-token **rotation** करता है, तो दूसरी call वो token पेश करेगी जिसे पहली
call rotate कर चुकी है। Server उसे **token REUSE** समझेगा (यानी चोरी हुआ token दोबारा इस्तेमाल हो रहा है)
और **पूरी token family revoke कर देगा।** आप अपने ही security feature से, हर dev page load पर, logout हो
जाएँगे।

तो आपने `useRef` guard लगाया — बिल्कुल सही। और ref सही औज़ार है, क्योंकि वो **StrictMode के नक़ली remount
को भी पार कर जाता है** (React fiber बचाकर रखता है)।

**और यही आख़िरी ख़ूबी जाल है।** साथ में आपने आदतन `let cancelled = false` वाला cleanup flag भी लगा दिया —
जो सामान्य हालात में सही है। अब दोनों को मिलाइए:

- **mount 1** → ref `false` है → `true` कर दिया → request चली, cleanup register हुआ
- **unmount** → StrictMode का नक़ली unmount cleanup चलाता है → **`cancelled = true`**
- **mount 2** → ref **पहले से `true`** है (वो बच गया) → early return, **कुछ नहीं चला**
- **response** → mount 1 वाली आती है, पर उसका `cancelled` `true` है → **dispatch skip**

**कभी कोई dispatch होता ही नहीं।** `status` हमेशा के लिए `'bootstrapping'` पर अटक जाता है, protected
route पर "Restoring your session…" अनंत काल तक लटका रहता है — **और कहीं कोई error नहीं आता।** Console
साफ़, network tab में एक कामयाब 200, और app चुपचाप मरी हुई।

**दोनों साथ में क्यों मारते हैं:** guard A कहता है *"सिर्फ़ एक बार चलो"*, guard B कहता है *"जिस run को
फेंक दिया गया, उसका नतीजा मत मानो"* — **और StrictMode के बाद वो दोनों एक ही run हैं।**

**इलाज: dedupe रखिए, cancel हटा दीजिए.** क्योंकि **React 18+ में सचमुच unmounted component को dispatch
करना एक निर्दोष no-op है।** वो पुराना *"Can't perform a state update on an unmounted component"*
warning React से **हटाया ही इसलिए गया** क्योंकि वो लोगों से ठीक यही bug लिखवा रहा था।

### 🟡 "Why is my state not updating immediately?"

Two reasons, and you should give **both**:

1. **Closures.** `count` is a `const` in the current render's scope. `setCount` does not reach back and
   reassign it — that is not a thing JavaScript can do. You get the new value on the **next render**,
   which is a **new call** of the function with a **new** `count`.
2. **Batching.** React collects every update in an event into one work loop and re-renders **once** at
   the end.

```tsx
function handleClick() {
  console.log(count);   // 0
  setCount(count + 1);
  console.log(count);   // STILL 0 — and this is correct, not a bug
  setCount(count + 1);  // schedules "set to 1" again, not "increment twice"
}
// After the handler: ONE re-render, count === 1. Not 2.

function fixed() {
  setCount((c) => c + 1);   // queued: c => c + 1
  setCount((c) => c + 1);   // queued: c => c + 1  (applied to the RESULT of the first)
}
// After the handler: ONE re-render, count === 2. Updater functions COMPOSE.
```

**"But I need the new value right now."** You do not — you need it in a *different* place than you
think. Compute the next value into a local variable and use *that*, or do the work in an effect keyed
on the state, or (rarely, and only to read the DOM) `flushSync`.

**🇮🇳 हिंदी — दो वजहें हैं, और दोनों बतानी हैं:**

1. **Closures.** `count` इस render के scope का एक `const` है। `setCount` पीछे जाकर उसे दोबारा assign नहीं
   करता — JavaScript में ऐसा हो ही नहीं सकता। नई value आपको **अगले render** पर मिलेगी, जो उस function का
   एक **नया call** है, एक **नए** `count` के साथ।
2. **Batching.** React एक event की सारी updates इकट्ठा करके आख़िर में **एक ही बार** re-render करता है।

इसलिए `setCount(count + 1)` दो बार लिखने से count 2 नहीं, **1** होता है — दोनों बार `count` वही पुराना 0
है, तो दोनों "1 कर दो" कहते हैं। और `setCount(c => c + 1)` दो बार लिखने से **2** होता है, क्योंकि updater
functions **एक-दूसरे के ऊपर चलते हैं** — दूसरा पहले के नतीजे पर लगता है।

**"पर मुझे नई value अभी चाहिए।"** नहीं चाहिए — आपको वो जहाँ चाहिए, वो जगह अलग है। अगली value एक local
variable में निकालिए और *उसे* इस्तेमाल कीजिए; या काम उस state पर keyed एक effect में कीजिए; या (बहुत कम,
और सिर्फ़ DOM पढ़ने के लिए) `flushSync`.

### 🟡 "Why does my child re-render when I passed `useCallback`?"

**Some other prop is unstable.** `React.memo` shallow-compares **every** prop with `Object.is`, and one
failure defeats the whole thing.

The usual suspects:

```tsx
const MemoChild = memo(Child);

function Parent() {
  const handleClick = useCallback(() => save(), []);   // ✅ stable
  return (
    <MemoChild
      onClick={handleClick}       // ✅
      style={{ margin: 8 }}       // 🔴 NEW OBJECT every render
      items={[1, 2, 3]}           // 🔴 NEW ARRAY every render
      config={{ mode: 'edit' }}   // 🔴 NEW OBJECT every render
    >
      <span>hi</span>             {/* 🔴 children is a NEW ELEMENT OBJECT every render */}
    </MemoChild>
  );
}
```

**Also check:** is `useCallback`'s **own** dep array stable? `useCallback(fn, [options])` where
`options` is an inline object is a `useCallback` that returns a new function every render — you have
memoized nothing.

**And the meta-answer:** *"I'd stop guessing and use `useWhyDidYouUpdate`
(`src/hooks/useWhyDidYouUpdate.ts`), which prints exactly which prop changed and whether it changed by
value or only by reference — the deep-equal-but-referentially-different case is the one people stare at
for twenty minutes going 'but it's the SAME'."*

**And you can demo it:** `src/patterns/performance/MemoDemo.tsx` toggles the same child between an
**inline arrow** and a **`useCallback`-stable** handler, with a render counter attached
(`src/hooks/useRenderCount.ts`) — so you watch `React.memo` do **nothing**, flip one switch, and watch
it do **everything**. That is the entire answer to this question, made visible.

**🇮🇳 हिंदी.** **कोई और prop unstable है।** `React.memo` **हर** prop को `Object.is` से shallow-compare
करता है, और एक भी prop का fail हो जाना पूरे memo को बेकार कर देता है।

आम मुजरिम: inline object (`style={{ margin: 8 }}`), inline array (`items={[1,2,3]}`), inline config
object — और **`children`**, जो हर render पर एक **नया element object** होता है।

**यह भी देखिए:** क्या `useCallback` का **अपना** dep array stable है? `useCallback(fn, [options])` जहाँ
`options` एक inline object है — वो हर render पर नया function लौटाएगा। आपने कुछ memoize किया ही नहीं।

**और असली जवाब:** *"मैं अंदाज़ा लगाना बंद करके `useWhyDidYouUpdate` लगाऊँगा
(`src/hooks/useWhyDidYouUpdate.ts`) — जो ठीक-ठीक छापता है कि कौन-सा prop बदला और वो **value से** बदला
या सिर्फ़ **reference से**। यही deep-equal-पर-reference-अलग वाला मामला है जिस पर लोग बीस मिनट घूरते रहते
हैं कि 'अरे यह तो वही है!'"*

### 🟡 "What's wrong with `key={index}`?"

**A key is an identity claim, not a performance hint.** `key={index}` claims identity by **position**.
So when the list reorders, filters, or has an item removed from anywhere but the end, **the Fiber stays
at its position and only the props change** — and everything that lives on that Fiber and is *not* a
prop **attaches to the wrong row**: `useState` inside the row, an uncontrolled input's value, focus, a
running CSS animation, scroll position.

**The concrete demo:** three cart lines, each with an uncontrolled "gift note" input. Type "For Mum"
next to the Lamp. Delete the Lamp. React looks at key `0`: it existed before, it exists now → *same
element, just update the props*. It **reuses the DOM node** and changes the title from "Lamp" to
"Chair". But the input's value is not a React prop — **it lives in the DOM node React just reused.** So
your note for the Lamp is now sitting next to the Chair. And React removed key `2` — the **last** one —
not the item you clicked.

**`key={index}` is safe if and only if** the list is never reordered, never filtered, items are only
ever appended at the end, **and** the items are stateless. A static footer nav. If you cannot guarantee
all four, use a stable id from your data.

**And `key={Math.random()}` is worse than either** — it unmounts and remounts every item on every
render, destroying all state and all DOM nodes. It *looks* like it works.

Full walkthrough in `docs/12-react-internals.md` §4. **And you can watch it happen:**
`src/patterns/performance/KeyDemo.tsx` runs `key={index}` against `key={id}` with **stateful rows**,
side by side — you type into a row, delete a different one, and see the value land on the wrong row.

**🇮🇳 हिंदी.** **Key performance का hint नहीं है — key एक पहचान (identity) का दावा है।** `key={index}`
पहचान का दावा **position** से करता है। तो जब list reorder होती है, filter होती है, या बीच से कोई item हटता
है, तो **Fiber अपनी जगह पर ही जमा रहता है और सिर्फ़ props बदलते हैं** — और उस Fiber पर जो कुछ भी बैठा है
और prop **नहीं** है, वो **ग़लत row पर जा लगता है**: row के अंदर का `useState`, uncontrolled input की value,
focus, चलती हुई CSS animation, scroll position।

**ठोस उदाहरण:** तीन cart lines, हर एक में एक uncontrolled "gift note" input। Lamp के आगे "For Mum" टाइप
कीजिए। अब Lamp delete कीजिए। React key `0` देखता है: पहले भी थी, अब भी है → *वही element है, बस props
update कर दो*। वो **वही DOM node दोबारा इस्तेमाल** कर लेता है और title "Lamp" से "Chair" कर देता है। पर
input की value तो React का prop है ही नहीं — **वो उसी DOM node में पड़ी है जिसे React ने अभी दोबारा
इस्तेमाल किया।** तो Lamp वाला आपका note अब Chair के बगल में बैठा है। और React ने key `2` हटाई — यानी
**आख़िरी** वाली — उस item को नहीं जिस पर आपने click किया था।

**`key={index}` सिर्फ़ तभी सुरक्षित है जब** list कभी reorder न हो, कभी filter न हो, items सिर्फ़ आख़िर में
जुड़ते हों, **और** items के पास कोई state न हो। जैसे footer के static links। चारों की गारंटी नहीं दे सकते?
तो data से एक stable id लीजिए।

**और `key={Math.random()}` दोनों से बुरा है** — वो हर render पर हर item को unmount-remount कर देता है,
सारी state और सारे DOM nodes तबाह करके। और **देखने में लगता है कि चल रहा है।**

### 🟡 "Why can't I call a hook inside an `if`?"

**Because hooks are stored as a linked list on the Fiber, and matched to your calls purely by
position.** React resets a cursor to the head of the list before each render; each hook call advances it
by one. There is no name and no key — just order.

So on the render where the condition flips, **the cursor lands on the wrong node for every hook after
the conditional one.** Your `theme` state reads the `email` slot; your `count` reads the `theme` slot
and is now the **string** `'light'`. With `useEffect` in the mix it is worse: deps are compared against
the *wrong previous deps*, cleanups run against the wrong subscription, and refs point at the wrong DOM
nodes.

**The fixes:** call the hook unconditionally and make the **value** conditional; or **split the
component** (which is usually the *right* answer, not a workaround — a conditional branch with its own
state genuinely is a different component); or use a hook that supports being told to do nothing
(`useQuery({ enabled: id !== null })`).

Full walkthrough, with the shifted-slot table, in `docs/12-react-internals.md` §7.

**🇮🇳 हिंदी.** **क्योंकि hooks Fiber पर एक linked list में रखे जाते हैं, और आपके calls से सिर्फ़ position
के हिसाब से मिलाए जाते हैं।** React हर render से पहले cursor को list के सिरे पर रखता है; हर hook call उसे
एक क़दम आगे बढ़ाता है। न कोई नाम, न कोई key — बस **क्रम**।

तो जिस render पर condition पलटती है, **conditional hook के बाद वाले हर hook का cursor ग़लत node पर जा
गिरता है।** आपकी `theme` state `email` का slot पढ़ने लगती है; आपका `count` `theme` का slot पढ़ता है और अब
वो **string** `'light'` है। और `useEffect` भी शामिल हो तो हालत और बुरी: deps *ग़लत पिछले deps* से compare
होते हैं, cleanup ग़लत subscription पर चलता है, और refs ग़लत DOM nodes को point करते हैं।

**इलाज:** hook को हमेशा call कीजिए और **value** को conditional बनाइए; या **component बाँट दीजिए** (और
यह आमतौर पर *सही* जवाब है, कोई जुगाड़ नहीं — जिस branch की अपनी अलग state है, वो सचमुच एक अलग component
है); या ऐसा hook इस्तेमाल कीजिए जिसे "कुछ मत करो" कहा जा सके (`useQuery({ enabled: id !== null })`).

### 🟢 "What does `useState` return, and why an array not an object?"

`[value, setValue]`. An array because **array destructuring is positional**, so you can name both
elements freely at every call site: `const [products, setProducts] = …` and `const [user, setUser] = …`
with zero ceremony. With an object you would have to rename on every single call —
`const { value: products, setValue: setProducts } = useState([])`.

Hooks that return *many* values (`useQuery`, `useForm`) return **objects**, precisely because you rarely
want all of them and the order would be unmemorable. **The choice is about ergonomics, and knowing why
is the point of the question.**

**🇮🇳 हिंदी.** `[value, setValue]` — एक **array** (tuple), object नहीं। क्यों? क्योंकि **array
destructuring position के हिसाब से होती है**, तो आप हर call site पर दोनों को जो चाहे नाम दे सकते हैं:
`const [products, setProducts] = useState([])` और `const [user, setUser] = useState(null)` — बिना किसी
झंझट के। Object होता तो हर call पर rename करना पड़ता:
`const { value: products, setValue: setProducts } = useState([])`. **यही नाम रखने की आज़ादी पूरी वजह है।**

और जो hooks *बहुत सारी* values लौटाते हैं (`useQuery`, `useForm`), वो **object** लौटाते हैं — ठीक इसीलिए
कि आपको उनमें से सारी कभी नहीं चाहिए होतीं, और उनका क्रम याद रखना नामुमकिन होता। **यह चुनाव ergonomics
का है, और "क्यों" जानना ही इस सवाल का असली मक़सद है।**

### 🟡 "Can you use `async` directly on a `useEffect` callback?"

**No.**

`useEffect(fn)` inspects `fn`'s **return value**. If it returns a function, React treats it as the
**cleanup**. An `async` function **always returns a Promise** — so React gets a Promise where it
expected a cleanup function. React 19 warns; older versions silently ignore it. Either way **your
cleanup never runs**: no `clearTimeout`, no `abort()`, no `removeEventListener`. **Every subscription
leaks.**

```tsx
// ❌
useEffect(async () => {
  const data = await fetchProducts();
  setProducts(data);
  return () => controller.abort();   // ← now inside a Promise. React never sees it.
}, []);

// ✅ Define the async function INSIDE the sync effect, and return the real cleanup.
useEffect(() => {
  const controller = new AbortController();
  (async () => {
    try {
      const data = await fetchProducts({ signal: controller.signal });
      setProducts(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;  // not a failure
      setError(err as Error);
    }
  })();
  return () => controller.abort();
}, []);

// ✅ Or don't hand-roll it: React Query passes you a `signal` for free.
//    src/features/products/hooks/useInfiniteProducts.ts:
//      queryFn: ({ pageParam, signal }) => fetchProducts({ ...filters, page: pageParam }, signal)
```

**🇮🇳 हिंदी — नहीं।**

`useEffect(fn)` `fn` की **return value** देखता है। अगर वो function लौटाता है, तो React उसे **cleanup**
मान लेता है। और `async` function **हमेशा एक Promise** लौटाता है — तो React को cleanup function की जगह एक
Promise मिल जाता है। React 19 warn करता है; पुराने versions चुपचाप ignore कर देते हैं। नतीजा दोनों हाल में
एक: **आपका cleanup कभी चलता ही नहीं** — न `clearTimeout`, न `abort()`, न `removeEventListener`.
**हर subscription leak करेगा।**

**इलाज:** async function को effect के **अंदर** define कीजिए और उसे call कर दीजिए, और effect से **असली
cleanup** return कीजिए। या बेहतर — हाथ से मत लिखिए: **React Query आपको `signal` मुफ़्त में देता है।**

### 🟡 "What happens if you call `setState` during render?"

**It depends, and both answers matter:**

- **Setting state for a *different* component during render is always an error.** React throws
  `Cannot update a component while rendering a different component`. You are mutating something outside
  your own render, which breaks purity and makes the render order observable.
- **Setting state for the *same* component during render is legal, and is a real (rare) pattern** —
  React calls it *deriving state during render*. React will immediately re-run the component with the
  new state **before rendering any children and before touching the DOM**, so nothing is wasted. It is
  the sanctioned way to "adjust state when a prop changes" without an extra render pass:

```tsx
function List({ items }: { items: Item[] }) {
  const [selection, setSelection] = useState<number | null>(null);
  const [prevItems, setPrevItems] = useState(items);

  // Legal. React re-runs this component immediately with the new state.
  // Still better than useEffect: an effect would render ONCE with the stale selection first.
  if (items !== prevItems) {
    setPrevItems(items);
    setSelection(null);
  }
  // …
}
```

- **An UNGUARDED `setState` in render is an infinite loop.** `setCount(count + 1)` at the top level of
  a component body: render → setState → render → setState → … React bails out with
  `Too many re-renders`.

**And say the better answer:** *"In practice, if I need to reset state when a prop changes, I use
`key={id}` to remount the component (`docs/12-react-internals.md` §3). It is one line, it is impossible
to get subtly wrong, and it expresses the actual intent — 'this is a different thing now'."*

**🇮🇳 हिंदी — जवाब "निर्भर करता है" है, और दोनों हिस्से बताने हैं:**

- **किसी *दूसरे* component की state render के दौरान set करना हमेशा error है.** React
  `Cannot update a component while rendering a different component` फेंक देता है। आप अपने render के बाहर
  कुछ बदल रहे हैं — यह purity तोड़ता है और render का क्रम observable बना देता है।
- **अपने *ही* component की state render में set करना जायज़ है**, और यह एक असली (पर दुर्लभ) pattern है —
  React इसे *deriving state during render* कहता है। React तुरंत उसी component को नई state के साथ दोबारा
  चला देगा, **children render करने से पहले और DOM छूने से पहले** — तो कुछ बर्बाद नहीं होता।
- **पर बिना guard के render में `setState` एक infinite loop है.** React `Too many re-renders` के साथ रुक
  जाता है।

**और बेहतर जवाब यह कहिए:** *"असल में अगर prop बदलने पर state reset करनी है, तो मैं `key={id}` देकर
component remount करा दूँगा। एक line, ग़लत होना नामुमकिन, और वो असली मंशा भी बोलता है — 'अब यह एक अलग
चीज़ है'."*

### 🟡 "Why does `{items.length && <List/>}` render a `0`?"

Because `&&` returns the **left operand** when it is falsy — and `0` is falsy — so the expression
evaluates to the **number `0`**, and **React renders numbers as text**. A stray "0" appears on the page.

`false`, `null` and `undefined` render nothing, which is why the bug only bites with `0` (and `''`, and
`NaN`).

```tsx
{items.length && <List/>}        // ❌ renders "0" when the list is empty
{items.length > 0 && <List/>}    // ✅ coerce to a boolean
{items.length ? <List/> : null}  // ✅ or use a ternary
```

**🇮🇳 हिंदी.** क्योंकि `&&` अपना **बायाँ operand** लौटा देता है जब वो falsy हो — और `0` falsy है — तो पूरी
expression का नतीजा **संख्या `0`** होता है, और **React संख्याओं को text की तरह render करता है।** page पर
एक आवारा "0" आ बैठता है।

`false`, `null` और `undefined` कुछ render नहीं करते — इसीलिए यह bug सिर्फ़ `0` के साथ काटता है (और `''`,
और `NaN` के साथ)।

### 🔴 "Two components call the same custom hook. Do they share state?"

**No.** Each call site gets its **own** hooks, in its own slots in **its own** Fiber's linked list.
`useCounter()` in component A and `useCounter()` in component B are two completely independent
counters.

**Custom hooks share *logic*, not *state*.** That is the whole distinction from context/a store, and it
surprises people constantly.

**If you want shared state**, you need something *outside* the components: Context, a Redux store, a
Zustand store, or React Query's cache (which is exactly why ten components calling
`useProducts(filters)` with the same key issue **one** request and share **one** cache entry — the
state lives in the QueryClient, not in the hook).

**🇮🇳 हिंदी — नहीं।** हर call site को **अपने** hooks मिलते हैं, **अपने** Fiber की linked list के अपने
slots में। Component A का `useCounter()` और component B का `useCounter()` — दो बिल्कुल अलग counters हैं।

**Custom hooks *logic* साझा करते हैं, *state* नहीं।** Context या store से यही असली फ़र्क़ है, और यह बात
लोगों को लगातार चौंकाती है।

**अगर state साझा करनी है**, तो आपको components के *बाहर* कुछ चाहिए: Context, Redux store, Zustand, या
React Query का cache — और यही वजह है कि एक ही key पर `useProducts(filters)` call करने वाले दस components
मिलकर **एक ही** request भेजते हैं और **एक ही** cache entry साझा करते हैं। **State QueryClient में रहती है,
hook में नहीं।**

### 🔴 "Does `useMemo` guarantee the value is not recomputed?"

**No — and this catches people.** React explicitly reserves the right to **throw away memoized values**
(e.g. to free memory for off-screen content). `useMemo` is a **performance hint, not a semantic
guarantee.**

**The consequence:** never use `useMemo` for anything you *depend on* for correctness. Do not use it
to create a value whose **identity must be stable forever** (e.g. as a `Map` key that outlives the
render, or to hold an object whose mutation is meaningful). For those, use `useRef`, or a lazy
`useState` initialiser.

`useMemo` is for "this is expensive and I would like to skip it" and "I need a referentially stable
prop for a memoized child". It is not a cache with a contract.

**🇮🇳 हिंदी — नहीं, और यही इस सवाल का जाल है।** React साफ़ कहता है कि वो memoized values को **फेंक सकता
है** (जैसे off-screen content की memory वापस लेने के लिए)। `useMemo` एक **performance hint है, कोई
semantic गारंटी नहीं।**

**नतीजा:** ऐसी किसी चीज़ के लिए `useMemo` मत इस्तेमाल कीजिए जिस पर आपकी *correctness* टिकी हो। ऐसी value
बनाने के लिए मत इस्तेमाल कीजिए जिसकी **identity हमेशा के लिए stable रहनी ज़रूरी हो** (जैसे कोई `Map` key
जो render से ज़्यादा जीती है)। उसके लिए `useRef` है, या `useState` का lazy initialiser।

`useMemo` इसके लिए है: "यह महँगा है और मैं इसे छोड़ना चाहूँगा", और "मुझे एक memoized child के लिए
referentially stable prop चाहिए"। **यह contract वाला cache नहीं है।**

### 🔴 "What is tearing?"

Two parts of the same screen, **in the same commit**, showing data from **two different versions of an
external store**.

It happens because concurrent React can **yield mid-render**. `<Header>` reads the store → gets `3`.
React yields. A WebSocket message mutates the store to `4`. React resumes. `<CartBadge>` reads the
store → gets `4`. Both commit in the same frame. **The screen shows "3 items" next to a badge saying
"4".** Neither is wrong. Both are torn.

React's own state cannot tear (React controls it). An **external** store can. That is why
`useSyncExternalStore` exists — it tells React "this value comes from outside", so React can force a
synchronous re-render if the store changed mid-render. Sacrificing concurrency for correctness is the
right trade for a store subscription.

You will rarely call it directly; `react-redux` v8+ does it for you.

**🇮🇳 हिंदी.** एक ही screen के दो हिस्से, **एक ही commit में**, किसी external store के **दो अलग versions**
का data दिखा रहे हों — यही tearing है।

होता ऐसे है क्योंकि concurrent React **बीच render में yield कर सकता है**। `<Header>` store से पढ़ता है →
`3` मिलता है। React yield करता है। एक WebSocket message store को `4` कर देता है। React वापस चलता है।
`<CartBadge>` पढ़ता है → `4` मिलता है। दोनों एक ही frame में commit हो जाते हैं। **Screen पर "3 items"
लिखा है और उसके ठीक बगल में badge "4" कह रहा है।** दोनों में से कोई ग़लत नहीं है। दोनों torn हैं।

React की अपनी state tear नहीं हो सकती (वो React के क़ब्ज़े में है)। **External** store हो सकती है। इसीलिए
`useSyncExternalStore` बना — वो React को बताता है कि "यह value बाहर से आ रही है", ताकि store बीच में बदल
जाए तो React एक synchronous re-render ठोक दे। **Correctness के लिए concurrency क़ुर्बान करना — store
subscription के लिए यही सही सौदा है।**

आप इसे शायद ही कभी सीधे call करेंगे; `react-redux` v8+ आपके लिए कर देता है।

### 🔴 "Is the Virtual DOM faster than the DOM?"

**No, and saying so is the point of the question.**

Hand-written, surgical, imperative DOM code is **always faster than React** — it has to be, because
React does everything that code does *plus* builds two object trees and diffs them first. And **the DOM
is not slow**; `document.createElement` is fast. What is slow is **layout, style recalculation, and
paint**, and what is catastrophic is **layout thrashing**.

The VDOM is **a mechanism for making declarative code have acceptable performance.** You get to write
`UI = f(state)` with no manual DOM surgery anywhere, and the VDOM is what stops that convenience from
being ruinously slow — by batching updates into one commit and mutating only what actually changed.

**The trade is: a little cheap computation (diffing objects) in exchange for avoiding a lot of
expensive layout thrash — and, far more valuably, in exchange for never writing imperative DOM code
again.**

The correct one-liner: **"React is fast enough, and declarative. That is the deal."**

**🇮🇳 हिंदी — नहीं, और यही इस सवाल का असली मक़सद है।**

हाथ से लिखा हुआ, सटीक, imperative DOM code **React से हमेशा तेज़ होगा** — होना ही है, क्योंकि React वही सब
करता है जो वो code करता है, *ऊपर से* दो object trees बनाता है और उन्हें diff भी करता है। और **DOM धीमा
नहीं है**; `document.createElement` तेज़ है। धीमा है **layout, style recalculation, और paint** — और सबसे
भयानक है **layout thrashing**।

VDOM असल में **declarative code की performance को स्वीकार्य बनाए रखने का एक mechanism है।** आपको
`UI = f(state)` लिखने की आज़ादी मिलती है, कहीं कोई manual DOM surgery नहीं — और VDOM वो चीज़ है जो इस
सुविधा को तबाही बनने से रोकती है: सारी updates को एक commit में batch करके, और सिर्फ़ उन्हीं nodes को छूकर
जो सच में बदले हैं।

**सौदा यह है: थोड़ी सस्ती computation (objects diff करना) के बदले बहुत सारा महँगा layout thrash बच जाना —
और उससे कहीं ज़्यादा क़ीमती, अब कभी imperative DOM code न लिखना पड़ना।**

सही one-liner: **"React काफ़ी तेज़ है, और declarative है। सौदा यही है।"**

---

## Final checklist before the interview

**Can you, out loud, in under 90 seconds each:**

- [ ] Explain a stale closure and give the three fixes.
- [ ] Explain why `state.push(x); setState(state)` does not re-render.
- [ ] Explain the microtask/macrotask split and why `Promise.then` beats `setTimeout(0)`.
- [ ] Explain why hooks cannot be conditional — the **linked list**, not "the rules say so".
- [ ] Explain what actually breaks with `key={index}` — the input's value moving to the wrong row.
- [ ] Explain server state vs client state, and why React Query and Redux are not competitors.
- [ ] Explain why `array.sort()` in a render is a bug.
- [ ] Explain why `async` on a `useEffect` callback is a bug.
- [ ] Explain `??` vs `||` and give the `stock === 0` bug.
- [ ] Explain why the VDOM is **not** "faster than the DOM".
- [ ] Explain the five things that make a modal accessible.
- [ ] Explain where you store a JWT and why not `localStorage`.
- [ ] Tell the performance story: **symptom → measurement → root cause → fix → verified result.**
- [ ] Name one architectural decision you got wrong, and the principle you took from it.

**And have open in a browser tab:** `src/hooks/useDebounce.ts`, `src/store/cartSlice.ts`,
`src/lib/apiClient.ts`, `src/components/ui/useDialogA11y.ts`, and
`src/features/products/hooks/useProductFilters.ts`. When they ask "have you done X", *show them.*
</content>
