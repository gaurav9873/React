# React Hooks — Complete Bilingual Reference (हिंदी + English)

> Every example in this document cites **real code from this repository**. Paths like
> `src/context/AuthContext.tsx:100` are clickable, verified references — not invented ones.
>
> React version in this project: **19.2** (`package.json`). That matters: `use()`, `ref`-as-prop,
> `useOptimistic`, `useActionState` and `useFormStatus` all exist here.

---

## Table of contents

- [0. Why hooks exist at all](#0-why-hooks-exist-at-all)
- [1. The Rules of Hooks — and the REASON for them](#1-the-rules-of-hooks--and-the-reason-for-them)
- [2. useState](#2-usestate)
- [3. useEffect](#3-useeffect)
- [4. useContext and use() (React 19)](#4-usecontext-and-use-react-19)
- [5. useReducer](#5-usereducer)
- [6. useRef](#6-useref)
- [7. useMemo](#7-usememo)
- [8. useCallback](#8-usecallback)
- [9. useLayoutEffect](#9-uselayouteffect)
- [10. useInsertionEffect](#10-useinsertioneffect)
- [11. useImperativeHandle](#11-useimperativehandle)
- [12. useId](#12-useid)
- [13. useTransition](#13-usetransition)
- [14. useDeferredValue](#14-usedeferredvalue)
- [15. useSyncExternalStore](#15-usesyncexternalstore)
- [16. useDebugValue](#16-usedebugvalue)
- [17. useOptimistic (React 19)](#17-useoptimistic-react-19)
- [18. useActionState + useFormStatus (React 19)](#18-useactionstate--useformstatus-react-19)
- [19. useEffectEvent (experimental)](#19-useeffectevent-experimental)
- [20. Cheat sheet](#20-cheat-sheet)

---

## 0. Why hooks exist at all

### 🇬🇧 English

Hooks were not added because classes were ugly. They were added because classes made three
specific things **impossible to do well**:

**1. There was no way to share stateful logic.** A class can share *rendering* (composition) but
not *state + effects*. To reuse "subscribe to window resize and keep the width in state", you had
to wrap the component — in a Higher-Order Component (`withWindowSize(Component)`) or a render prop
(`<WindowSize>{(w) => …}</WindowSize>`). Both wrap, so both add a layer to the tree. Five reusable
behaviours meant five layers of wrapper: **wrapper hell**. Worse, HOCs collide — two HOCs that both
inject a `width` prop silently overwrite each other, and TypeScript can barely type the result.
A custom hook shares the logic with **zero** tree nodes and no name collisions.

**2. Lifecycle methods group code by *timing*, not by *concern*.** In a class, one
`componentDidMount` contains the data fetch, the event subscription, and the analytics ping — three
unrelated things — and each one's teardown lives far away in `componentWillUnmount`. The subscribe
and the unsubscribe, which are one idea, are written in two different methods a hundred lines apart.
That distance is *precisely* where the "forgot to unsubscribe" memory leak lives. `useEffect` puts
the setup and its cleanup in **one function**, and lets you write three small effects instead of one
big lifecycle method.

**3. `this` was a permanent tax.** `this.handleClick = this.handleClick.bind(this)` in every
constructor; arrow-function class properties as a workaround; `this.state` being stale inside
async callbacks; `this.setState` merging shallowly and asynchronously. Hooks close over values
instead of reading them off a mutable `this` — which introduces its own problem (the stale closure,
covered below), but at least the closure is an ordinary JavaScript concept you already understand.

Secondary but real: functions minify better, hot-reload better, and are trivially tree-shakeable.
Classes are hard for a compiler to optimise. That is why React's forward direction (the React
Compiler, Server Components) is function-only.

### 🇮🇳 हिंदी

Hooks इसलिए नहीं आए कि classes दिखने में भद्दी थीं। वो इसलिए आए क्योंकि classes में तीन चीज़ें
ढंग से हो ही नहीं पाती थीं:

**1. Stateful logic share करने का कोई तरीका नहीं था।** Class में आप rendering share कर सकते हो,
लेकिन *state + effects* नहीं। मान लो "window resize सुनो और width state में रखो" — इस logic को
दोबारा इस्तेमाल करने के लिए आपको component को **wrap** करना पड़ता था: या तो HOC
(`withWindowSize(Component)`) या render prop (`<WindowSize>{(w) => …}</WindowSize>`)। दोनों wrap
करते हैं, यानी दोनों tree में एक extra layer डालते हैं। पाँच reusable behaviours = पाँच layers की
**wrapper hell**। और HOCs आपस में टकराते भी हैं — दो HOC अगर दोनों `width` prop भेज रहे हैं, तो एक
चुपचाप दूसरे को overwrite कर देगा, और TypeScript उसे ठीक से type भी नहीं कर पाता। Custom hook वही
logic **zero extra tree nodes** में share कर देता है, बिना किसी naming collision के।

**2. Lifecycle methods code को *concern* से नहीं, *timing* से group करती हैं।** Class में एक ही
`componentDidMount` के अंदर data fetch, event subscription और analytics ping — तीन बिल्कुल अलग
चीज़ें — पड़ी रहती थीं, और हर एक का cleanup बहुत दूर `componentWillUnmount` में। Subscribe और
unsubscribe असल में एक ही idea है, लेकिन वो सौ लाइन दूर दो अलग methods में लिखे जाते थे। यही दूरी
"unsubscribe करना भूल गए" वाली memory leak की असली जड़ है। `useEffect` setup और उसका cleanup **एक
ही function** में रखता है, और एक बड़ी lifecycle method की जगह तीन छोटे effects लिखने देता है।

**3. `this` एक permanent टैक्स था।** हर constructor में
`this.handleClick = this.handleClick.bind(this)`; उससे बचने के लिए arrow class properties;
async callback के अंदर `this.state` का stale हो जाना; `this.setState` का shallow merge और async
होना। Hooks values को **closure** में capture करते हैं, mutable `this` से पढ़ते नहीं। इससे एक नई
समस्या ज़रूर आती है (stale closure — नीचे पूरा समझाया है), लेकिन closure कम-से-कम plain JavaScript
का concept है जो आपको पहले से आता है।

एक और असली फ़ायदा: functions minify और hot-reload बेहतर होते हैं, और tree-shake हो जाते हैं।
Classes को compiler optimise नहीं कर पाता। यही वजह है कि React का आगे का रास्ता (React Compiler,
Server Components) सिर्फ़ functions पर है।

---

## 1. The Rules of Hooks — and the REASON for them

> **The rules:** (1) Only call hooks at the **top level** — never inside a condition, loop, or
> nested function. (2) Only call hooks from a **React function component** or **another hook**.
>
> The only exception is `use()`, which *may* be called conditionally. See §4 for why.

### 🇬🇧 English — the actual mechanism

React does **not** know your hooks by name. There is no `useState('count')`. When a component
renders, React walks a **fiber node** — the internal object representing that component instance —
and hooks are stored on it as a **singly linked list**, in **call order**:

```
fiber.memoizedState ─▶ { memoizedState: 0,        next: ─▶ { memoizedState: 'a',   next: ─▶ { memoizedState: {current}, next: null } } }
                        (hook #1: useState)                  (hook #2: useState)              (hook #3: useRef)
```

On the **first render** (mount), each hook call *appends* a node to that list. On **every
subsequent render** (update), each hook call *advances a cursor* by one node and reads what is
there. React's only way of knowing "this `useState` call is the same one as last time" is **that it
happened in the same position**. Position is identity.

So this breaks catastrophically:

```tsx
// ❌ BROKEN
function ProductCard({ product, isLoggedIn }: Props) {
  const [qty, setQty] = useState(1);          // hook #1

  if (isLoggedIn) {
    const [wishlisted, setWishlisted] = useState(false); // hook #2 — ONLY SOMETIMES
  }

  const [expanded, setExpanded] = useState(false);       // hook #2 or #3?!
  useEffect(() => { track(product.id); }, [product.id]); // #3 or #4?!
}
```

Render 1, logged in: the list is `[qty, wishlisted, expanded, effect]`.
Render 2, they log out: React advances the cursor — call #1 reads node 1 (`qty`, fine), call #2 is
now `useState(false)` for `expanded`, but the cursor hands it **node 2, which is `wishlisted`'s
node**. `expanded` silently inherits `wishlisted`'s value. And the fourth call, `useEffect`, is
handed **node 4 — a `useState` node** — whose shape (`{ memoizedState, queue, next }`) is nothing
like an effect's (`{ tag, create, destroy, deps, next }`). React reads `deps` off a state node,
gets `undefined`, and either re-runs your effect forever or throws
`Rendered fewer hooks than expected`.

That error message — **"Rendered more hooks than during the previous render" / "Rendered fewer
hooks than expected. This may be caused by an accidental early return statement"** — is React
detecting exactly this cursor mismatch. An **early `return`** before a hook is the same bug wearing
a different hat.

**The fix is always the same: move the condition INSIDE the hook, not around it.**

```tsx
// ✅ FIXED — hook count is constant on every single render
function ProductCard({ product, isLoggedIn }: Props) {
  const [qty, setQty] = useState(1);
  const [wishlisted, setWishlisted] = useState(false); // always called; just unused when logged out
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) return;      // condition inside the effect ✅
    track(product.id);
  }, [product.id, isLoggedIn]);

  // Early returns are fine AFTER every hook has been called.
  if (!product) return null;
}
```

The second rule — "only call hooks from components or other hooks" — exists because there *is* no
fiber during a plain function call. React resolves "which component am I rendering right now?" from
a module-level `currentlyRenderingFiber` variable that is only set during a render pass. Call
`useState` from a click handler or a utility function and that variable is `null`, which is the
`Invalid hook call` error. The `use` **naming convention** is what lets the ESLint plugin
(`react-hooks/rules-of-hooks`) know a function is a hook and enforce all of this statically — the
linter cannot see your fiber, so it goes by the name.

### 🇮🇳 हिंदी — असली mechanism

React आपके hooks को **नाम से नहीं पहचानता**। `useState('count')` जैसा कुछ नहीं होता। जब component
render होता है, React उसके **fiber node** (उस component instance का internal object) पर जाता है, और
hooks वहाँ एक **singly linked list** की तरह, **call order** में, stored रहते हैं:

```
fiber.memoizedState ─▶ { memoizedState: 0, next: ─▶ { memoizedState: 'a', next: ─▶ { memoizedState: {current}, next: null } } }
                        (hook #1 useState)           (hook #2 useState)            (hook #3 useRef)
```

**पहले render (mount)** पर हर hook call इस list में एक node **जोड़ता** है। उसके बाद के **हर render
(update)** पर हर hook call बस एक **cursor आगे बढ़ाता** है और वहाँ जो रखा है वो पढ़ लेता है। React
के पास "ये वाला `useState` पिछली बार वाला ही है" जानने का एक ही ज़रिया है — **वो उसी position पर
call हुआ है**। यहाँ position ही identity है।

इसलिए ये code बुरी तरह टूटता है:

```tsx
// ❌ BROKEN
function ProductCard({ product, isLoggedIn }: Props) {
  const [qty, setQty] = useState(1);                     // hook #1
  if (isLoggedIn) {
    const [wishlisted, setWishlisted] = useState(false); // hook #2 — सिर्फ़ कभी-कभी!
  }
  const [expanded, setExpanded] = useState(false);       // #2 है या #3?
  useEffect(() => { track(product.id); }, [product.id]); // #3 है या #4?
}
```

Render 1 (logged in): list बनी `[qty, wishlisted, expanded, effect]`.
Render 2 (user logout कर देता है): cursor आगे बढ़ता है — call #1 को node 1 (`qty`) मिला, ठीक।
अब call #2 है `expanded` वाला `useState(false)`, लेकिन cursor उसे **node 2 यानी `wishlisted` का
node** थमा देता है। नतीजा: `expanded` चुपचाप `wishlisted` की value ले लेता है। और चौथी call
`useEffect` को **node 4 — जो असल में एक `useState` node है** — मिल जाता है, जिसकी shape
(`{ memoizedState, queue, next }`) effect की shape (`{ tag, create, destroy, deps, next }`) से
बिल्कुल अलग है। React state node से `deps` पढ़ने की कोशिश करता है, `undefined` मिलता है, और या तो
effect हमेशा दोबारा चलता रहता है या `Rendered fewer hooks than expected` फेंक देता है।

वो error — **"Rendered more hooks than during the previous render" / "Rendered fewer hooks than
expected. This may be caused by an accidental early return statement"** — React का यही cursor
mismatch पकड़ना है। और **hook से पहले early `return`** कर देना बिल्कुल यही bug है, बस दूसरे कपड़ों
में।

**Fix हमेशा एक ही है: condition को hook के *बाहर* नहीं, hook के *अंदर* ले जाओ।**

```tsx
// ✅ FIXED — हर render पर hook count बिल्कुल constant
function ProductCard({ product, isLoggedIn }: Props) {
  const [qty, setQty] = useState(1);
  const [wishlisted, setWishlisted] = useState(false); // हमेशा call होगा; logout पर बस use नहीं होगा
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) return;   // condition effect के अंदर ✅
    track(product.id);
  }, [product.id, isLoggedIn]);

  if (!product) return null;   // सारे hooks call होने के बाद early return बिल्कुल fine है
}
```

दूसरा rule — "hooks सिर्फ़ component या दूसरे hook से call करो" — इसलिए है क्योंकि plain function
call के दौरान कोई fiber होता ही नहीं। React "अभी कौन सा component render हो रहा है" एक module-level
`currentlyRenderingFiber` variable से जानता है, जो सिर्फ़ render pass के दौरान set होता है। अगर आपने
`useState` किसी click handler या utility function से call किया, तो वो variable `null` है — और यही
`Invalid hook call` error है। `use` वाला **naming convention** ही वो चीज़ है जिससे ESLint plugin
(`react-hooks/rules-of-hooks`) पहचानता है कि ये function एक hook है और ये सारे नियम statically
लागू कर पाता है — linter को आपका fiber नहीं दिखता, वो नाम से ही काम चलाता है।

---

## 2. useState

### 1. Concept

#### 🇬🇧 English
`useState` gives a component a piece of state that **survives re-renders** and, when changed via
its setter, **schedules a re-render**. It returns a tuple: the value **for this render**, and a
setter whose identity is **guaranteed stable for the component's lifetime**.

The single most important mental model: **`state` is a constant within one render.** It is not a
variable that "changes"; it is a snapshot. `setCount(1)` does not mutate `count` — it tells React
"the *next* render's `count` should be 1", and React re-runs your function from scratch to produce
that next snapshot.

#### 🇮🇳 हिंदी
`useState` component को एक ऐसी state देता है जो **re-renders के बीच बची रहती है**, और जिसका setter
call करने पर **re-render schedule हो जाता है**। ये एक tuple return करता है: **इस render के लिए**
value, और एक setter जिसकी identity component की पूरी ज़िंदगी **stable रहती है** (इसीलिए setter को
dependency array में डालने की कभी ज़रूरत नहीं पड़ती)।

सबसे ज़रूरी mental model: **एक render के अंदर `state` एक constant है।** ये कोई ऐसा variable नहीं है
जो "बदलता" है — ये एक snapshot है। `setCount(1)` `count` को mutate नहीं करता; वो React से कहता है
"**अगले** render में `count` 1 होनी चाहिए", और React आपके function को शुरू से दोबारा चलाकर वो अगला
snapshot बनाता है।

### 2. Why it exists / what problem it solves

**🇬🇧** A plain `let count = 0` inside a component is re-created on every render, so it cannot
remember anything. A module-level `let count = 0` *does* survive — but it is shared by every
instance of the component (two `<ProductCard>`s would share one quantity) and mutating it does not
tell React to re-render. `useState` solves both: **per-instance storage** + **a re-render signal**.

**🇮🇳** Component के अंदर plain `let count = 0` हर render पर नया बन जाता है, तो वो कुछ याद रख ही
नहीं सकता। Module-level `let count = 0` बचा तो रहता है — लेकिन वो component के हर instance में
**shared** होगा (दो `<ProductCard>` एक ही quantity share करेंगे) और उसे mutate करने से React को
पता ही नहीं चलेगा कि re-render करना है। `useState` दोनों problem हल करता है: **per-instance
storage** + **re-render का signal**।

### 3. How it works internally

**🇬🇧** On mount, `useState(initial)` appends a hook node to the fiber's linked list:
`{ memoizedState: initial, queue: { pending: null, dispatch }, next: … }`. The setter is
`dispatchSetState.bind(null, fiber, queue)` — which is *why it is stable*: it is bound once, at
mount, and never re-created.

Calling `setCount(1)` does **not** touch `memoizedState`. It pushes an **update object** onto
`queue.pending` (a circular linked list of pending updates) and marks the fiber as needing work.
React then schedules a render. During the next render, `useState` walks that queue and **replays
every queued update in order** onto the base state to compute the new value. This replay is exactly
why the functional form is reliable and the direct form is not (see §5). If the final computed value
is `Object.is`-equal to the current state, React may **bail out** and skip re-rendering the
component entirely.

"State updates are async" really means: **the setter only enqueues.** Reading `count` on the very
next line reads the *current render's* snapshot — a `const` that cannot change. This is not a
timing quirk you can `await` around; the variable is literally a different binding in the next
render's closure.

**Batching:** React 18+ **automatically batches** all updates that happen within the same
"tick" — including inside promises, `setTimeout`, and native event handlers, not just React
synthetic events (that was the React 17 limitation). Three `setState` calls in one click handler
produce **one** re-render. `flushSync` from `react-dom` opts out, forcing a synchronous render —
needed only when you must read the DOM between two updates.

**🇮🇳** Mount पर `useState(initial)` fiber की linked list में एक hook node जोड़ता है:
`{ memoizedState: initial, queue: { pending: null, dispatch }, next: … }`. Setter असल में
`dispatchSetState.bind(null, fiber, queue)` है — **इसीलिए वो stable है**: वो mount पर एक बार bind
होता है और दोबारा कभी नहीं बनता।

`setCount(1)` call करने पर `memoizedState` को हाथ **नहीं** लगता। वो `queue.pending` (pending updates
की circular linked list) पर एक **update object** push करता है और fiber को "काम बाकी है" mark कर देता
है। फिर React render schedule करता है। अगले render में `useState` उस queue को घुमाता है और **हर
queued update को क्रम से base state पर replay** करके नई value निकालता है। यही replay वजह है कि
functional form भरोसेमंद है और direct form नहीं (§5 देखो)। अगर final value current state के
`Object.is`-बराबर निकली, तो React **bail out** करके पूरा re-render skip भी कर सकता है।

"State updates async हैं" का असली मतलब है: **setter सिर्फ़ enqueue करता है।** अगली ही line पर
`count` पढ़ोगे तो **इसी render का snapshot** मिलेगा — एक ऐसा `const` जो बदल ही नहीं सकता। ये कोई
timing की गड़बड़ नहीं है जिसे `await` से ठीक कर लो; अगले render की closure में वो variable literally
एक अलग binding होता है।

**Batching:** React 18+ एक ही "tick" के सारे updates **अपने आप batch** करता है — promises,
`setTimeout` और native event handlers के अंदर भी, सिर्फ़ React के synthetic events में नहीं (वो
React 17 की सीमा थी)। एक click handler में तीन `setState` = **एक** re-render। `react-dom` का
`flushSync` इससे बाहर निकलने देता है (synchronous render), जिसकी ज़रूरत सिर्फ़ तब है जब दो updates
के बीच में आपको DOM पढ़ना हो।

### 4. Syntax + minimal example

```tsx
const [value, setValue] = useState<T>(initial);
const [value, setValue] = useState<T>(() => expensiveInit()); // lazy initialiser

setValue(next);              // direct
setValue((prev) => next);    // functional — use this whenever `next` depends on `prev`
```

### 5. Real-world example (e-commerce)

Quantity stepper on a product page, with all four traps handled:

```tsx
function AddToCartForm({ product }: { product: Product }) {
  // Lazy init: only run the (potentially expensive) read once, not on every render.
  const [qty, setQty] = useState(() => readDraftQty(product.id) ?? 1);

  // ✅ Functional update — clamps against the LATEST qty, not the one captured at render time.
  const increment = () => setQty((q) => Math.min(q + 1, product.stock));
  const decrement = () => setQty((q) => Math.max(q - 1, 1));

  return (
    <QuantityStepper value={qty} min={1} max={product.stock} onChange={setQty} />
  );
}
```

### 6. How THIS project uses it

- **Lazy initialiser, for real:** `src/context/ThemeContext.tsx:49-50`
  ```tsx
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [theme, setTheme] = useState<ResolvedTheme>(() => resolve(readPreference()));
  ```
  Note it passes the **function reference** `readPreference`, not `readPreference()`. Writing
  `useState(readPreference())` would perform a **synchronous, main-thread `localStorage` read on
  every single render** and throw the result away on all but the first. Same pattern in
  `src/hooks/useLocalStorage.ts:55`, which reads and `JSON.parse`s storage exactly once.

- **The one piece of local state that earns its place:** `src/features/products/hooks/useProductFilters.ts:215`.
  Everything else in that hook is derived from the URL — the raw search text is `useState` **only**
  because a controlled input must feel instant, and the settled value is what gets written to the
  URL 300 ms later.

- **Setting state during render (the legitimate escape hatch):**
  `src/features/products/hooks/useProductFilters.ts:240-244`
  ```tsx
  const [lastSyncedQ, setLastSyncedQ] = useState(urlQ);
  if (urlQ !== lastSyncedQ) {
    setLastSyncedQ(urlQ);
    setQInput(urlQ);
  }
  ```
  This is React's **documented** "adjust state when a prop changes" pattern. It looks illegal but is
  not: React notices the state change *during* render, discards the in-progress output, and
  immediately re-runs the component with the corrected state — **without ever painting the stale
  frame**. The `useEffect` version would paint the old search term for one frame first. The guard
  (`urlQ !== lastSyncedQ`) is what stops it from looping forever.

- **Decidedly NOT useState:** `src/store/cartSlice.ts` — the cart is read by the header badge, the
  drawer, the cart page and every product card, so it is Redux state, not component state.

### 7. Interview questions

**Basic — "Why is `useState` async? I called `setCount(1)` and `console.log(count)` still shows 0."**
> It is not async in the `Promise` sense — nothing is awaiting a network or a timer. The setter
> **enqueues an update and schedules a render**. `count` in the current scope is a `const` captured
> in this render's closure; it *cannot* change, no matter how long you wait. The new value only
> exists as a different binding in the *next* render's closure. If you need the new value
> immediately in the same handler, compute it yourself: `const next = count + 1; setCount(next);
> doSomethingWith(next);`

**Intermediate — "`setCount(count + 1)` three times in a row. What's the result, and why?"**
> `count + 1` — the counter goes up by **one**, not three. All three calls read the same snapshot
> (`count === 0`), so all three enqueue "replace with 1". They batch into one render. The fix is the
> functional form: `setCount(c => c + 1)` three times gives **3**, because React replays the queue
> in order and each updater receives the result of the previous one.

**Intermediate — "What is a lazy initialiser and when does it actually matter?"**
> `useState(() => f())` vs `useState(f())`. The second **calls `f()` on every render** and discards
> the result on all but the first — React only *uses* the initial value once, but JavaScript still
> *evaluates* the argument every time. It matters when `f` is expensive or has a side effect:
> reading `localStorage` (`src/context/ThemeContext.tsx:49`), parsing JSON, or building a big Map.
> For `useState(0)` it is irrelevant — do not cargo-cult `useState(() => 0)`.

**Advanced — "Explain the stale-closure trap, with a real example."**
> Every render creates a **new closure** over that render's state. A callback that outlives the
> render — a `setInterval`, an event listener registered once, a debounced function, a promise
> `.then` — keeps pointing at the **old** closure and therefore the old state, forever.
> ```tsx
> // ❌ Broken: logs 0 forever, and the counter freezes at 1.
> useEffect(() => {
>   const id = setInterval(() => setCount(count + 1), 1000); // `count` is frozen at 0
>   return () => clearInterval(id);
> }, []); // empty deps = the closure never refreshes
> ```
> Three fixes, in order of preference: (1) **functional update** — `setCount(c => c + 1)` needs no
> closed-over value at all; (2) the **latest-ref pattern** — store the callback in a ref refreshed
> every render, which is exactly what `src/hooks/useInterval.ts:4-5` and
> `src/hooks/useEventListener.ts:73-77` do; (3) put `count` in the deps and accept the
> re-subscription.

**Advanced — "When does React bail out of a re-render after a setState?"**
> If the new state is `Object.is`-equal to the current state, React may skip re-rendering. But note
> the caveat: React may still render the component **once more** before bailing (it needs to compute
> the value to compare it), it just will not go deeper into the tree. Also, `Object.is` means
> `setItems([...items])` with identical contents **always** re-renders — a new array is a new
> reference.

**Advanced — "Is `setState` batched inside `setTimeout`?"**
> In React 18+, **yes** — automatic batching covers timers, promises and native handlers. In React
> 17 it did **not**: only updates originating inside React synthetic event handlers were batched, so
> two `setState` calls inside a `setTimeout` produced two renders. This is a favourite "have you
> actually upgraded?" question.

### 8. Common mistakes

**Mistake 1 — direct update in a loop / multiple times**
```tsx
// ❌ BROKEN — adds 1, not 3
const addThree = () => { setQty(qty + 1); setQty(qty + 1); setQty(qty + 1); };

// ✅ FIXED
const addThree = () => { setQty(q => q + 1); setQty(q => q + 1); setQty(q => q + 1); };
```

**Mistake 2 — mutating state**
```tsx
// ❌ BROKEN — same array reference; Object.is says "unchanged"; React bails out; no re-render.
const addLine = (line: CartLine) => { lines.push(line); setLines(lines); };

// ✅ FIXED — new reference
const addLine = (line: CartLine) => setLines(prev => [...prev, line]);
```
(Redux Toolkit *looks* like it breaks this rule in `src/store/cartSlice.ts:50-58` — it does not.
Immer hands the reducer a **draft proxy**, records the mutations, and produces a brand-new immutable
state from them.)

**Mistake 3 — eager initialiser**
```tsx
// ❌ BROKEN — hits localStorage on EVERY render
const [theme, setTheme] = useState(readPreference());

// ✅ FIXED — once, on mount
const [theme, setTheme] = useState(readPreference);
```

**Mistake 4 — derived state stored in state**
```tsx
// ❌ BROKEN — extra render, a frame of stale UI, and two sources of truth
const [total, setTotal] = useState(0);
useEffect(() => { setTotal(lines.reduce((s, l) => s + l.price * l.quantity, 0)); }, [lines]);

// ✅ FIXED — it is a pure function of `lines`. Compute it during render.
const total = lines.reduce((s, l) => s + l.price * l.quantity, 0);
```
This project makes the same point in prose at `src/pages/ConceptsPage.tsx:11-18` and implements the
correct version at `src/features/products/hooks/useProductFilters.ts:115`.

**Mistake 5 — props into state (the "it never updates" bug)**
```tsx
// ❌ BROKEN — `email` is initialised once and IGNORES every later `user.email`
function ProfileForm({ user }: { user: User }) {
  const [email, setEmail] = useState(user.email);
}

// ✅ FIXED — reset the whole component by changing its key
<ProfileForm key={user.id} user={user} />
```
`initialX` props are a genuine pattern, but they must be **named** `initialX` so callers know the
prop is only read once.

### 9. Performance considerations

- **One object vs many primitives.** `useState({ a, b, c })` means every update must spread the
  whole object and re-renders on any field change. Splitting into three `useState`s lets React bail
  out per-field, and is usually clearer. Split by **update cadence**: things that change together
  live together.
- **Big initial values → lazy init.** Non-negotiable.
- **State as low as possible.** Lifting `isHovered` to a page component re-renders the whole page on
  every mouse move. Push it down to the smallest component that needs it. This "state colocation" is
  the highest-leverage React performance fix and costs nothing.
- **Never store derived values.** It doubles renders and creates a window where the two disagree.

### 10. When to use / When NOT to use

**Use it for:** genuinely local, ephemeral UI state — an open/closed drawer, an uncontrolled input's
text, a hover flag, a wizard's current step.

**Do NOT use it for:**
- **Server data.** Use React Query. `useState` + `useEffect` + `fetch` gives you no cache, no
  dedup, no retry, and a race condition — see the long comment at `src/hooks/useFetch.ts:36-53`.
- **Anything derivable from existing props/state.** Compute it during render.
- **Values that must not trigger a render** (timer IDs, previous values, "did I already bootstrap"
  flags). That is `useRef` — see `src/context/AuthContext.tsx:108`.
- **State with interdependent transitions** (`status` + `user` + `error`). That is `useReducer` —
  see §5 and `src/context/AuthContext.tsx:50-73`.
- **Shareable UI state** — filters, search, sort, page. Put it in the URL. The entire argument is at
  `src/features/products/hooks/useProductFilters.ts:7-41`.

---

## 3. useEffect

### 1. Concept

#### 🇬🇧 English
`useEffect` **synchronises a React component with an external system** — the DOM, the browser, a
websocket, a timer, an analytics SDK, `localStorage`. That is the whole definition, and it is
narrower than most people use it. It is **not** "the function that runs after render"; it is
"the function that keeps something *outside* React in sync with something *inside* it".

If your effect only reads React state and writes React state, it is almost certainly **not an
effect**. It is derived state, or it is an event handler that got lost.

#### 🇮🇳 हिंदी
`useEffect` का काम है **React component को किसी बाहरी system के साथ sync करना** — DOM, browser,
websocket, timer, analytics SDK, `localStorage`. बस यही definition है, और ये उससे कहीं ज़्यादा
**तंग** है जितना लोग इसे इस्तेमाल करते हैं। ये "render के बाद चलने वाला function" **नहीं** है; ये
"React के *बाहर* की किसी चीज़ को React के *अंदर* की चीज़ के साथ sync रखने वाला function" है।

अगर आपका effect सिर्फ़ React state पढ़ रहा है और React state लिख रहा है — तो वो लगभग पक्का **effect
है ही नहीं**। वो या तो derived state है, या कोई event handler है जो भटक कर effect में आ बैठा है।

### 2. Why it exists

**🇬🇧** Rendering must be **pure**: same props+state → same JSX, no side effects. But real apps must
*have* side effects. `useEffect` is the sanctioned door out of the pure world — it runs **after**
React has committed to the DOM, so it cannot corrupt the render, and it comes with a **cleanup**
so that whatever it started can be stopped.

**🇮🇳** Render **pure** होना ज़रूरी है: वही props+state → वही JSX, कोई side effect नहीं। लेकिन असली
apps में side effects चाहिए ही। `useEffect` उस pure दुनिया से बाहर निकलने का official दरवाज़ा है —
ये React के DOM commit कर देने के **बाद** चलता है, इसलिए render को गंदा नहीं कर सकता, और इसके साथ
**cleanup** आता है ताकि जो शुरू किया है उसे बंद भी किया जा सके।

### 3. How it works internally

#### 🇬🇧 English
During render, `useEffect(fn, deps)` does **not run `fn`**. It creates an effect object
`{ tag, create: fn, destroy: undefined, deps, next }` and pushes it onto a **circular linked list**
on the fiber (`fiber.updateQueue`). Then:

1. React **commits** the DOM mutations.
2. React lets the browser **paint**.
3. **Then** — asynchronously, after paint — React flushes the passive effect queue.

For each effect, React `Object.is`-compares **each element** of `deps` against the previous
render's deps array. If **every** element is equal, the effect is skipped entirely. If **any**
differs (or there is no deps array), React first calls the **previous** effect's cleanup
(`destroy`), then calls `create` and stores its return value as the new `destroy`.

**This is the single most misunderstood thing about effects: cleanup runs before EVERY re-run, not
only on unmount.** The order for a dependency change is: `cleanup(old) → effect(new)`. Not
`effect(new) → cleanup(old)`.

The deps array is **not a list of "things that should trigger the effect"**. It is a **cache key**.
React does not read your effect body; you are asserting "given these values, this effect's behaviour
is identical". Lying — omitting a dep you actually use — produces a stale closure, and that is the
whole reason `react-hooks/exhaustive-deps` exists.

**StrictMode in development mounts, unmounts, and re-mounts every component** — so every effect runs
`create → destroy → create`. This is not a bug; it is a test. An effect that survives that is an
effect whose cleanup is correct. An effect that breaks (a double-fired refresh-token request, a
doubled analytics event) was already broken — StrictMode just showed you.

#### 🇮🇳 हिंदी
Render के दौरान `useEffect(fn, deps)` **`fn` चलाता ही नहीं**। वो एक effect object
`{ tag, create: fn, destroy: undefined, deps, next }` बनाकर fiber की एक **circular linked list**
(`fiber.updateQueue`) में डाल देता है। फिर:

1. React DOM mutations **commit** करता है।
2. Browser को **paint** करने देता है।
3. **उसके बाद** — paint के बाद, asynchronously — passive effect queue flush होती है।

हर effect के लिए React `deps` के **हर element** को पिछले render की deps से `Object.is` से compare
करता है। अगर **सारे** बराबर हैं, effect पूरा skip। अगर **कोई एक भी** अलग है (या deps array दी ही
नहीं), तो React पहले **पिछले** effect का cleanup (`destroy`) चलाता है, फिर `create` चलाता है और
उसका return value नया `destroy` बना देता है।

**Effects के बारे में सबसे ज़्यादा ग़लत समझी जाने वाली बात यही है: cleanup हर re-run से पहले चलता
है, सिर्फ़ unmount पर नहीं।** Dependency बदलने पर क्रम है: `cleanup(पुराना) → effect(नया)`.
उल्टा नहीं।

Deps array "किन चीज़ों पर effect चलना चाहिए" की list **नहीं** है। वो एक **cache key** है। React
आपके effect का body पढ़ता ही नहीं; आप दावा कर रहे हो कि "इन values के साथ इस effect का behaviour
वही रहेगा"। झूठ बोलोगे — कोई dep छोड़ दोगे जो असल में use कर रहे हो — तो stale closure मिलेगा। यही
पूरी वजह है कि `react-hooks/exhaustive-deps` rule मौजूद है।

**Development में StrictMode हर component को mount → unmount → फिर से mount करता है** — यानी हर
effect `create → destroy → create` चलता है। ये bug नहीं, **test** है। जो effect इसे झेल गया, उसका
cleanup सही है। जो टूट गया (दो बार refresh-token call, double analytics event) — वो पहले से टूटा
हुआ था, StrictMode ने बस दिखा दिया।

### 4. Syntax + the three deps forms

```tsx
useEffect(() => { /* runs after EVERY render */ });              // no deps array
useEffect(() => { /* runs ONCE after mount */ }, []);            // empty array
useEffect(() => { /* runs on mount + whenever a/b change */ }, [a, b]);

useEffect(() => {
  const sub = subscribe();
  return () => sub.unsubscribe();   // cleanup: before every re-run AND on unmount
}, [a]);
```

| Form | When it runs |
|---|---|
| `useEffect(fn)` | after **every** render — almost always a bug, and a classic infinite loop if it sets state |
| `useEffect(fn, [])` | after mount only (twice in dev StrictMode) |
| `useEffect(fn, [a])` | after mount, and after any render where `Object.is(a, prevA)` is false |

### 5. Real-world example (e-commerce)

Subscribing to live stock updates for a product — note the cleanup, which is the point:

```tsx
function StockTicker({ productId }: { productId: number }) {
  const [stock, setStock] = useState<number | null>(null);

  useEffect(() => {
    const socket = new WebSocket(`wss://api.shop/stock/${productId}`);
    socket.onmessage = (e) => setStock(JSON.parse(e.data).stock);

    // Runs when productId changes (close the OLD socket before opening the new one)
    // AND on unmount. Without it, browsing 10 products leaves 10 open sockets.
    return () => socket.close();
  }, [productId]);

  return <StockBadge stock={stock} />;
}
```

### 6. How THIS project uses it

- **The classic subscribe/unsubscribe:** `src/context/ThemeContext.tsx:75-89` listens to
  `matchMedia('(prefers-color-scheme: dark)')` so the page follows the OS theme *live*, and removes
  the listener in cleanup. The comment there names the failure mode exactly: "without this cleanup,
  every ThemeProvider remount adds another listener and none are ever removed".

- **Cleanup-as-the-mechanism:** `src/hooks/useDebounce.ts:29-41`. The debounce works *because*
  cleanup runs before every re-run — a new keystroke cancels the previous keystroke's pending timer.
  The cleanup is not tidying up afterwards; **it IS the debounce.**

- **Guarding against StrictMode double-invoke where it genuinely matters:**
  `src/context/AuthContext.tsx:108-135`. The bootstrap `/auth/refresh` call is guarded with a
  `didBootstrap` ref, because with refresh-token **rotation** on the server, a second call presents
  an already-rotated token, the server reads that as token reuse, and revokes the whole token family
  — you get logged out on every dev page load. This is the rare, legitimate case for defeating
  StrictMode's double-invoke rather than fixing the effect.

- **Pushing state OUT to an external system:** `src/features/products/hooks/useProductFilters.ts:228`
  writes the debounced search term to the **History API**. That is a genuine side effect. Note the
  contrast three functions up: `query` at line 115 is **derived** and computed during render, not in
  an effect.

- **Race-condition handling:** `src/hooks/useFetch.ts:77-124` — `AbortController` in the cleanup
  **plus** a monotonic `requestId` guard. See §7 below.

### 7. Interview questions

**Basic — "What does the dependency array do?"**
> It is a cache key, not a trigger list. React shallow-compares each element with `Object.is` against
> the previous render's array; if all are equal, the effect is skipped. If any differ, cleanup runs
> and then the effect re-runs.

**Basic — "When does the cleanup function run?"**
> **Before every re-run of the effect, and on unmount.** Not just on unmount — that is the most
> common wrong answer. If deps change on render 5, React calls render-4's cleanup, *then* runs the
> new effect.

**Intermediate — "Why does my effect run on every render even though the value hasn't changed?"**
> Almost always an **object, array, or function** in the deps. `useEffect(..., [{ id }])` creates a
> new object literal every render, and `Object.is({id:1}, {id:1})` is `false`.
> ```tsx
> // ❌ BROKEN — `options` is a new object every render → effect re-runs forever
> const options = { threshold: 0.5 };
> useEffect(() => observe(options), [options]);
>
> // ✅ FIX A — depend on the primitives
> useEffect(() => observe({ threshold }), [threshold]);
> // ✅ FIX B — memoize the object
> const options = useMemo(() => ({ threshold }), [threshold]);
> // ✅ FIX C — serialise it (what this project does for genuinely variable-shaped options)
> const optionsKey = JSON.stringify(options); // src/hooks/useEventListener.ts:83
> ```
> `src/hooks/useIntersectionObserver.ts:42` uses the same trick for an inline `threshold: [0, 0.5, 1]`
> array.

**Intermediate — "Why should you NOT use useEffect for derived state?"**
> Because it is a strictly worse way to compute a value you already have. The effect version renders
> once with the stale value, commits, paints, fires the effect, sets state, and renders **again** —
> two renders and one visibly wrong frame, to compute something you could have computed on one line
> during render. It also creates a second source of truth that can drift. Rule:
> **"Can this be computed from existing state or props? Then it is not state."**
> (`src/pages/ConceptsPage.tsx:11-18`.)

**Advanced — "Why does data fetching in useEffect have a race condition? Show the fix."**
> The user types `a`, then `ab`. Two requests fire. The `a` request hits a cold cache and takes
> 800 ms; the `ab` request hits a warm one and takes 60 ms. Responses arrive `ab` → `a`. The last
> response to land **wins**, so the user sees results for `a` while `ab` is in the box. React does
> not sequence your promises; nothing prevents this.
> ```tsx
> // ❌ BROKEN
> useEffect(() => {
>   fetch(`/api/search?q=${q}`).then(r => r.json()).then(setResults);
> }, [q]);
>
> // ✅ FIXED — an ignore flag (the minimal fix)
> useEffect(() => {
>   let ignore = false;
>   fetch(`/api/search?q=${q}`)
>     .then(r => r.json())
>     .then(data => { if (!ignore) setResults(data); });
>   return () => { ignore = true; };  // cleanup runs BEFORE the next effect → stale response ignored
> }, [q]);
> ```
> The production version adds `AbortController` so the request is actually **cancelled** rather than
> merely ignored — see `src/hooks/useFetch.ts:84` (`new AbortController()`), `:123`
> (`return () => controller.abort()`), and the `latestRequestId` belt-and-braces guard at `:106`,
> because an abort is not instantaneous. The honest closing line for this answer:
> **"…and in production I would use React Query, which solves cancellation, dedup, caching and
> retries for free"** — which is what `src/features/products/hooks/useProducts.ts` actually does.

**Advanced — "You need to run an effect when a value changes, but you must not re-subscribe when the
callback changes. How?"**
> The **latest-ref pattern**. Keep the handler in a ref that is refreshed on every render, and
> subscribe only on the values that genuinely require re-subscription. `src/hooks/useEventListener.ts`
> is a full write-up of this: option (a) putting `handler` in the deps re-subscribes every render
> (correct but wasteful — a `removeEventListener`/`addEventListener` per frame for a scroll handler);
> option (b) omitting it gives a **stale closure**. The ref gives you one subscription *and* a fresh
> handler. React's (still experimental) `useEffectEvent` formalises exactly this.

**Advanced — "Why does StrictMode run my effect twice, and should I fight it?"**
> React 18+ intentionally mounts → unmounts → re-mounts in dev to prove your cleanup is correct
> (and to prepare for future features like state-preserving remounts on tab restore). You should
> **fix the effect, not fight the flag**: an effect that is not idempotent under mount/unmount/mount
> is already broken in production, where remounts happen for real. The rare exception is a
> genuinely non-idempotent *server* operation — `src/context/AuthContext.tsx:108` guards a
> rotating-refresh-token call with a ref, and the comment explains precisely why.

### 8. Common mistakes

**Mistake 1 — the infinite loop**
```tsx
// ❌ BROKEN — sets state on every render, with no deps array → render → effect → render → …
useEffect(() => { setTotal(computeTotal(lines)); });

// ✅ FIXED — it's derived. No effect at all.
const total = computeTotal(lines);
```

**Mistake 2 — the object dependency**
```tsx
// ❌ BROKEN — `query` is a fresh object every render; the effect never stops firing
const query = { category, page };
useEffect(() => { fetchProducts(query); }, [query]);

// ✅ FIXED
const query = useMemo(() => ({ category, page }), [category, page]);
useEffect(() => { fetchProducts(query); }, [query]);
```

**Mistake 3 — lying to the deps array**
```tsx
// ❌ BROKEN — `roomId` is stale forever; the listener is bound to the FIRST roomId
useEffect(() => {
  const conn = connect(roomId);
  return () => conn.close();
}, []); // eslint-disable-next-line — the tell-tale sign of a bug
```
Never silence `exhaustive-deps` to make a re-run go away. If the effect re-runs too often, the fix
is a **stable dependency** (memoize the object, use the latest-ref pattern), not a **hidden
dependency**.

**Mistake 4 — missing cleanup**
```tsx
// ❌ BROKEN — every mount adds a listener; none are removed. Memory leak + duplicate handlers.
useEffect(() => { window.addEventListener('resize', onResize); }, []);

// ✅ FIXED
useEffect(() => {
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}, [onResize]);
```

**Mistake 5 — using an effect where an event handler belongs**
```tsx
// ❌ BROKEN — fires on mount too, and on any unrelated re-render that changes `cart`
useEffect(() => { analytics.track('cart_updated', cart); }, [cart]);

// ✅ FIXED — the user did a thing. Track it where the thing happened.
const handleAddToCart = (product: Product) => {
  dispatch(addItem({ product }));
  analytics.track('add_to_cart', { productId: product.id });
};
```
`src/hooks/useUpdateEffect.ts:13-26` makes this argument at length: *"if you need an effect to NOT
run on mount, the effect is usually not reacting to data — it is reacting to an event. Do the work
in the handler."*

### 9. Performance considerations

- Effects run **after paint**, so they never block the first frame — that is the whole reason to
  prefer `useEffect` over `useLayoutEffect` unless you have a visual reason not to.
- An effect that re-subscribes every render (unstable deps) is invisible in a profiler but real:
  `removeEventListener` + `addEventListener` 60×/second.
- Prefer **many small effects** over one big one. Each has its own deps, so unrelated concerns do
  not re-run each other.
- Effects that set state cause a **second render pass**. Deriving during render costs one.

### 10. When to use / When NOT to use

**Use it for:** subscriptions (websocket, `matchMedia`, `storage`, custom events), imperative DOM
work React does not own (focus, scroll, canvas), timers, syncing to `localStorage`/the URL,
third-party non-React widgets, and analytics that is genuinely about *state*, not events.

**Do NOT use it for:**
- **Derived state.** Compute during render.
- **Responding to a user event.** Use the handler.
- **Data fetching**, in any app that has a data library. Use React Query.
- **Transforming data for rendering.** `useMemo` if it's expensive; a plain expression if not.
- **Resetting state when a prop changes.** Use `key`, or the render-phase adjustment at
  `src/features/products/hooks/useProductFilters.ts:240`.

---

## 4. useContext and use() (React 19)

### 1. Concept

#### 🇬🇧 English
Context is **dependency injection for the React tree**. A provider publishes a value; any component
underneath reads it without the value being threaded through every intermediate component as props
("prop drilling"). `useContext(Ctx)` — or, in React 19, `use(Ctx)` — subscribes the calling
component to the nearest matching provider above it.

The critical thing to understand: **context is not a state manager.** It is a *transport*. It has no
selectors, no partial subscriptions, and no bail-out. Every consumer re-renders whenever the
provider's value changes by `Object.is`, whether or not the part they read changed.

#### 🇮🇳 हिंदी
Context असल में **React tree के लिए dependency injection** है। Provider एक value publish करता है;
नीचे का कोई भी component उसे सीधे पढ़ लेता है — बीच के हर component में prop पास करने की ज़रूरत नहीं
पड़ती (यही "prop drilling" है)। `useContext(Ctx)` — या React 19 में `use(Ctx)` — component को उसके
ऊपर के सबसे नज़दीकी provider से subscribe कर देता है।

सबसे ज़रूरी बात जो लोग miss करते हैं: **context state manager नहीं है।** ये सिर्फ़ *transport* है।
इसमें न selectors हैं, न partial subscription, न bail-out. Provider की value `Object.is` से बदलते ही
**हर** consumer re-render होगा — चाहे उसने जो हिस्सा पढ़ा था वो बदला हो या नहीं।

### 2. Why it exists

**🇬🇧** Without it, a `theme` needed by a button 8 levels deep must be passed through 8 components
that do not care about it. That is not just verbose — every intermediate component now re-renders
when the theme changes, and its props type is polluted with a concern it does not own.

**🇮🇳** इसके बिना, 8 level नीचे बैठे button को चाहिए `theme` उन 8 components से होकर गुज़ारनी पड़ेगी
जिन्हें उससे कोई मतलब ही नहीं। ये सिर्फ़ लंबा-चौड़ा code नहीं है — theme बदलते ही वो सारे बीच के
components भी re-render होंगे, और उनके props type में एक ऐसी चीज़ घुस जाएगी जो उनकी ज़िम्मेदारी ही
नहीं है।

### 3. How it works internally

**🇬🇧** `createContext(default)` returns an object holding `_currentValue`. When React renders a
`<Ctx value={v}>`, it **pushes** `v` onto that context's stack; when it finishes that subtree, it
**pops**. So `_currentValue` during any render is always "the nearest provider above me".

`useContext(Ctx)` does two things: it reads `_currentValue`, and it **registers the fiber as a
dependency** of that context. When a provider renders with a value that is not `Object.is`-equal to
the previous one, React walks the subtree and **schedules a re-render on every fiber that registered
a dependency on that context** — bypassing `React.memo` entirely. `memo` compares *props*; context
is not a prop.

This is why `useMemo` on the provider value is not an optimisation, it is a **correctness-adjacent
necessity**: an inline `value={{ user, login, logout }}` is a new object every provider render, so
every consumer in the app re-renders on every provider render.

**React 19's `use(Ctx)`** reads context too, but it is *not* a hook in the linked-list sense — it is
a first-class language-ish primitive that React handles specially. It **may be called
conditionally**, inside an `if` or a loop, because it does not occupy a fixed slot on the fiber's
hook list. `use()` also accepts a **promise**, in which case it suspends the component until the
promise resolves — that is the Suspense integration, and it is why the API is named `use` and not
`useContext2`.

**🇮🇳** `createContext(default)` एक object बनाता है जिसमें `_currentValue` रहता है। जब React
`<Ctx value={v}>` render करता है, वो `v` को उस context के stack पर **push** कर देता है; उस subtree
के ख़त्म होते ही **pop**. इसलिए किसी भी render के दौरान `_currentValue` का मतलब हमेशा "मेरे ऊपर का
सबसे नज़दीकी provider" होता है।

`useContext(Ctx)` दो काम करता है: `_currentValue` पढ़ता है, और उस fiber को उस context की
**dependency के तौर पर register** कर देता है। जब provider नई value के साथ render होता है (जो पिछली
से `Object.is`-बराबर नहीं है), React पूरे subtree में घूमकर **हर उस fiber पर re-render schedule कर
देता है जिसने उस context पर dependency register की थी** — और `React.memo` को पूरी तरह bypass कर देता
है। क्योंकि `memo` **props** compare करता है, और context कोई prop है ही नहीं।

यही वजह है कि provider की value पर `useMemo` लगाना कोई "optimization" नहीं, लगभग **ज़रूरत** है:
inline `value={{ user, login, logout }}` हर provider render पर नया object है, यानी provider के हर
render पर पूरी app के consumers re-render।

**React 19 का `use(Ctx)`** context तो पढ़ता है, लेकिन वो linked-list वाले मायने में hook है ही
नहीं — वो एक special primitive है जिसे React अलग तरह से handle करता है। इसे **conditionally call
किया जा सकता है** — `if` के अंदर, loop के अंदर — क्योंकि ये fiber की hook list में कोई fixed slot
नहीं घेरता। `use()` एक **promise** भी ले सकता है, और तब वो component को suspend कर देता है जब तक
promise resolve न हो — यही इसका Suspense से connection है, और इसीलिए इसका नाम `useContext2` नहीं,
`use` है।

### 4. Syntax + minimal example

```tsx
// React 19 — no `.Provider` needed, and `use()` instead of `useContext()`
const ThemeContext = createContext<Theme | undefined>(undefined);

<ThemeContext value={theme}>{children}</ThemeContext>   // ✅ 19
<ThemeContext.Provider value={theme}>…</ThemeContext.Provider> // still works

const theme = use(ThemeContext);       // 19 — may be called conditionally
const theme = useContext(ThemeContext); // all versions — top level only
```

### 5. Real-world example (e-commerce)

The three things context is genuinely right for in a shop: **the current user**, **the theme**, and
**a way to fire a toast**. All three are (a) needed everywhere, (b) rarely changing, and (c) not
worth a store.

### 6. How THIS project uses it

- **`src/context/AuthContext.tsx`** — the full pattern:
  - `createContext<AuthContextValue | undefined>(undefined)` at `:96`. The default is `undefined`
    **deliberately**, so the consumer hook can throw a real error (`:222-224`) if you render outside
    the provider — instead of silently handing back a fake logged-out user and sending you on a
    40-minute hunt.
  - `useMemo` on the value at `:195-207`, with every callback wrapped in `useCallback`, so the value
    is referentially stable. The comment at `:188-194` calls this out as *"THE canonical Context
    performance bug"*.
  - `use(AuthContext)` at `:221` — React 19.
  - **Never export the raw context.** Export `useAuth()`. The hook is where the guard lives.

- **`src/context/ToastContext.tsx:57-58` — SPLIT CONTEXTS.** This is the highest-value context
  interview topic in the repo:
  ```tsx
  const ToastStateContext = createContext<Toast[] | undefined>(undefined);
  const ToastDispatchContext = createContext<ToastContextValue | undefined>(undefined);
  ```
  If the toast **list** and the `toast()` **function** shared one context, every component that only
  wants to *fire* a toast (60 product cards, the checkout button) would subscribe to the list — and
  re-render every time any toast appeared or disappeared. Split, the dispatch value is stable
  forever, so firing a toast re-renders only the `<ToastViewport>` that actually renders the list.
  The same "state context + dispatch context" split applies to **any** state+updaters context.

### 7. Interview questions

**Basic — "What problem does context solve?"**
> Prop drilling: passing a value through components that do not use it, purely to reach a deep
> consumer. Context lets the consumer read it directly from the nearest provider.

**Intermediate — "Why does my whole app re-render when I update one field in a context?"**
> Because context has **no partial subscription**. Any consumer of the context re-renders when the
> provider's value changes by `Object.is` — even if it only reads a field that did not change. Two
> compounding causes: (1) the value is an inline object literal, so it is a *new reference* on every
> provider render even when nothing changed — fix with `useMemo` +
> `useCallback` (`src/context/AuthContext.tsx:195`); (2) the context is doing too much — split it
> (`src/context/ToastContext.tsx:57`), or reach for a store with selectors.

**Intermediate — "Does React.memo protect a component from a context update?"**
> **No.** `memo` compares props. A context update propagates through the fiber tree to every
> registered consumer regardless of props. If a memoized component calls `useContext`, it re-renders.

**Advanced — "Context vs Redux — when do you actually need the store?"**
> When you need to subscribe to a **slice**. Context re-renders every consumer on every value
> change; `useSelector` re-renders a component only when *its selected value* changes by reference.
> This project puts the cart in Redux for exactly that reason — the comment at
> `src/store/cartSlice.ts:6-14` spells it out: the cart is read by the header badge, the drawer, the
> cart page and every product card, and with Context, adding one item re-renders all of them.
> `src/features/cart/components/CartBadge.tsx:27` selects only the **count** via a memoized
> `createSelector`, so the badge does not re-render when a quantity changes but the total count does
> not.

**Advanced — "What's new about `use()` in React 19?"**
> Three things. (1) It can be called **conditionally** — it does not occupy a slot in the fiber's
> hook linked list, so the call-order rule does not apply. (2) It can take a **promise** and suspend.
> (3) `<Context value={…}>` renders directly — `.Provider` is no longer required. It does **not**
> fix the re-render problem: `use(Ctx)` subscribes exactly like `useContext(Ctx)`.

### 8. Common mistakes

**Mistake 1 — inline value object**
```tsx
// ❌ BROKEN — new object every render ⇒ every consumer in the app re-renders
<AuthContext value={{ user, login, logout }}>{children}</AuthContext>

// ✅ FIXED — src/context/AuthContext.tsx:195
const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
<AuthContext value={value}>{children}</AuthContext>
```

**Mistake 2 — no "missing provider" guard**
```tsx
// ❌ BROKEN — silently returns the default; the bug surfaces 40 minutes later, far away
export const useAuth = () => useContext(AuthContext);

// ✅ FIXED — src/context/AuthContext.tsx:220-226
export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an <AuthProvider>.');
  return context;
}
```

**Mistake 3 — one giant "AppContext"**
```tsx
// ❌ BROKEN — the cart changes 50× a session and drags user + theme consumers with it
<AppContext value={{ user, theme, cart, toasts, filters }}>

// ✅ FIXED — one context per concern, and split state from dispatch where it pays
<AuthProvider><ThemeProvider><ToastProvider>{children}</ToastProvider></ThemeProvider></AuthProvider>
```
See `src/app/AppProviders.tsx`.

### 9. Performance considerations

- **`useMemo` the value. Always.** Non-negotiable for any provider whose parent re-renders.
- **Split state from dispatch.** Dispatch/setter identity never changes, so the dispatch context's
  value is stable forever and its consumers never re-render.
- **Push providers down.** A provider at the root re-renders the entire tree; a provider around only
  the subtree that needs it re-renders only that.
- **Wrap `children` in `memo`, or pass them through.** A provider component that re-renders will
  re-render `children` — unless `children` is passed in as a prop from above (as
  `AppProviders` does), in which case the element object is identical and React bails out.
- **High-frequency state does not belong in context.** Mouse position, scroll offset, a controlled
  input's value — these want local state or a store with selectors.

### 10. When to use / When NOT to use

**Use it for:** low-frequency, app-wide values — auth/session, theme, locale, feature flags, a toast
dispatcher, a design-system config.

**Do NOT use it for:**
- **High-frequency state.** Every keystroke of a search box in context = every consumer re-renders
  per keystroke.
- **Server data.** That is React Query's cache.
- **Anything needing selective subscription.** That is Redux/Zustand/Jotai. Context has no
  `useSelector`, and writing one on top of context does not work — the re-render is scheduled before
  your selector ever runs.
- **Avoiding two levels of prop passing.** Prop drilling through two components is fine. Context is
  not free: it is a hidden dependency that makes a component harder to test and impossible to reuse
  outside the provider.

---

## 5. useReducer

### 1. Concept

#### 🇬🇧 English
`useReducer` moves the "how does state change?" logic out of the component and into a **pure
function**: `(state, action) => newState`. The component no longer *sets* state; it **dispatches an
intent** ("AUTH_FAILURE with this message") and the reducer decides what the new state is.

#### 🇮🇳 हिंदी
`useReducer` "state कैसे बदलेगी?" वाली logic component से निकालकर एक **pure function** में डाल देता
है: `(state, action) => newState`. अब component state *set* नहीं करता; वो सिर्फ़ एक **intent
dispatch** करता है ("AUTH_FAILURE, ये message के साथ") और नई state क्या होगी — ये reducer तय करता है।

### 2. Why it exists / the argument that actually wins interviews

#### 🇬🇧 English
The weak answer is "when state is complex". The **strong** answer is:
**to make illegal states unrepresentable.**

With four `useState`s — `user`, `isLoading`, `error`, `isBootstrapping` — nothing stops them from
contradicting each other. `isLoading: true` **and** a non-null `error` **and** a stale `user` is a
perfectly representable state, and sooner or later an out-of-order response produces exactly that,
and you render a spinner on top of an error banner next to a user who logged out.

A reducer collapses that into **one `status` value** with **explicit, total transitions**. There is
no code path that can produce `submitting + error`, because no action produces it. The bug is not
"unlikely" — it is **unrepresentable**.

The secondary wins are real too: the reducer is a pure function, so it is **unit-testable without
React**; the dispatch identity is **stable forever**, so it never invalidates a memo or a dep array
(unlike a `useCallback` setter, which can); and every state change has a **named, loggable action**,
which is what makes time-travel debugging possible.

#### 🇮🇳 हिंदी
कमज़ोर जवाब है "जब state complex हो"। **मज़बूत** जवाब ये है:
**ताकि illegal states represent ही न हो सकें (make illegal states unrepresentable)।**

चार `useState` के साथ — `user`, `isLoading`, `error`, `isBootstrapping` — उन्हें एक-दूसरे से
विरोधाभासी होने से कोई नहीं रोकता। `isLoading: true` **और** non-null `error` **और** पुराना `user` —
ये पूरी तरह representable state है, और कभी न कभी कोई out-of-order response बिल्कुल यही बना देगा; फिर
आप error banner के ऊपर spinner दिखा रहे होंगे, और बग़ल में एक ऐसा user जो logout कर चुका है।

Reducer इस सबको **एक `status` value** और **explicit, पूरे-के-पूरे transitions** में समेट देता है।
`submitting + error` बनाने का कोई रास्ता है ही नहीं, क्योंकि कोई action उसे बनाता ही नहीं। वो bug
"कम संभव" नहीं है — वो **असंभव** है।

बाक़ी फ़ायदे भी असली हैं: reducer एक pure function है, तो उसे **React के बिना unit-test** किया जा
सकता है; `dispatch` की identity **हमेशा stable** रहती है, तो वो कभी किसी memo या dep array को तोड़ती
नहीं (जबकि `useCallback` वाला setter तोड़ सकता है); और हर state change का एक **नाम वाला, log होने
लायक़ action** होता है — यही time-travel debugging को मुमकिन बनाता है।

### 3. How it works internally

**🇬🇧** Identical machinery to `useState` — in fact **`useState` is implemented as `useReducer` with
a built-in `basicStateReducer`**: `(state, action) => typeof action === 'function' ? action(state) :
action`. That one line *is* the functional-update form. The hook node holds `memoizedState` (current
state) and a `queue` of pending actions; `dispatch` is bound at mount (hence stable); on the next
render React replays the queued actions through your reducer to compute the new state.

Because the reducer runs **during render**, it must be **pure** — no fetches, no `Math.random()`, no
mutation. In StrictMode dev, React **double-invokes your reducer** precisely to catch impurity.

**🇮🇳** Machinery बिल्कुल `useState` जैसी है — असल में **`useState` खुद `useReducer` से बना है**, एक
built-in `basicStateReducer` के साथ: `(state, action) => typeof action === 'function' ?
action(state) : action`. यही एक line functional-update form है। Hook node में `memoizedState`
(मौजूदा state) और pending actions की एक `queue` होती है; `dispatch` mount पर bind होता है (इसलिए
stable); अगले render में React उस queue के actions को आपके reducer से replay करके नई state निकालता
है।

चूँकि reducer **render के दौरान** चलता है, उसका **pure** होना ज़रूरी है — कोई fetch नहीं, कोई
`Math.random()` नहीं, कोई mutation नहीं। Dev StrictMode में React आपका **reducer दो बार चलाता है**,
ठीक इसी impurity को पकड़ने के लिए।

### 4. Syntax + minimal example

```tsx
const [state, dispatch] = useReducer(reducer, initialArg);
const [state, dispatch] = useReducer(reducer, initialArg, init); // lazy: state = init(initialArg)

dispatch({ type: 'ADD_ITEM', product, quantity: 2 });
```

### 5. Real-world example (e-commerce) — a cart reducer

```tsx
type CartAction =
  | { type: 'ADD'; product: Product; quantity: number }
  | { type: 'REMOVE'; productId: number }
  | { type: 'SET_QTY'; productId: number; quantity: number }
  | { type: 'CLEAR' };

function cartReducer(state: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case 'ADD': {
      const existing = state.find((l) => l.productId === action.product.id);
      if (existing) {
        return state.map((l) =>
          l.productId === action.product.id
            ? { ...l, quantity: Math.min(l.quantity + action.quantity, action.product.stock) }
            : l,
        );
      }
      return [...state, toLine(action.product, action.quantity)];
    }
    case 'REMOVE':
      return state.filter((l) => l.productId !== action.productId);
    case 'SET_QTY':
      // Setting quantity to 0 means "remove" — one place to encode that rule, not five call sites.
      return action.quantity <= 0
        ? state.filter((l) => l.productId !== action.productId)
        : state.map((l) => (l.productId === action.productId ? { ...l, quantity: action.quantity } : l));
    case 'CLEAR':
      return [];
    default: {
      const exhaustive: never = action; // compile error if you add an action and forget a case
      return exhaustive;
    }
  }
}
```

### 6. How THIS project uses it

- **`src/context/AuthContext.tsx:28-73`** — the textbook case, and the file says so at `:14-26`.
  `AuthStatus` is a **single union**: `'bootstrapping' | 'authenticated' | 'unauthenticated' |
  'submitting'`. The reducer at `:50` handles six actions, and the `default` branch at `:66-71` does
  an **exhaustiveness check**:
  ```tsx
  const exhaustive: never = action;   // add an action type without a case → this stops compiling
  return exhaustive;
  ```
  That is TypeScript enforcing "every transition is handled" at compile time. Note also `:56-59`:
  `SUBMIT` clears the error, because leaving the previous "wrong password" on screen while the next
  attempt is in flight is a small but real UX bug — and putting that rule **in the reducer** means it
  cannot be forgotten at a call site.

- **`src/context/ToastContext.tsx:26-37`** — a reducer over an **array**, with an invariant baked in:
  ```tsx
  case 'PUSH':
    return [...state, action.toast].slice(-3);   // cap the stack at 3
  ```
  An unbounded toast list is a real production failure: a retry loop that toasts per failure papers
  over the entire viewport. The cap lives in **one place**.

- **`src/store/cartSlice.ts`** — Redux Toolkit is `useReducer`'s big brother: the same
  `(state, action) => state` contract, plus a store, selectors, middleware and devtools. Note the
  Immer point at `:41-49` — the reducer *looks* like it mutates, but Immer hands it a **draft proxy**
  and produces a new immutable state from the recorded patches. The reducer is still pure.

### 7. Interview questions

**Basic — "`useState` vs `useReducer`?"**
> `useState` for independent, simple values. `useReducer` when the next state **depends on the
> previous one in non-trivial ways**, when several fields must change **together and consistently**,
> or when the same transition is triggered from many places. And the real answer: when you want to
> make illegal state combinations **unrepresentable**.

**Intermediate — "Does `dispatch` need to be in a dependency array?"**
> No. Like a `useState` setter, `dispatch` is bound once at mount and is **stable for the lifetime of
> the component**. React guarantees this. Including it is harmless but noisy. (This is a real
> advantage over `useCallback` handlers, whose identity depends on their deps.)

**Intermediate — "Why must a reducer be pure?"**
> It runs during the render phase, and React may call it **more than once** for the same action
> (StrictMode double-invoke; a discarded concurrent render). Side effects inside it would fire twice
> or fire for a render that never commits. Effects belong in the *caller* (an event handler) or in
> `useEffect` — the classic pattern is: reducer computes state, effect reacts to it.

**Advanced — "Reducer + Context is a state manager. Why would you still pick Redux?"**
> Because the missing piece is **selective subscription**, and that is not something you can bolt on.
> With reducer+context, every consumer re-renders when the state object changes — no `useSelector`,
> no `Object.is` bail-out per component. You also lose middleware (thunks, sagas, listener
> middleware), devtools/time-travel, and RTK Query. Reducer+context is the right answer for
> **auth, theme, toasts** — infrequently-changing, app-wide state. It is the wrong answer for a cart
> that 60 product cards read. That is why this project uses **both**:
> `src/context/AuthContext.tsx` (reducer + context) and `src/store/cartSlice.ts` (Redux).

**Advanced — "What is the third argument to `useReducer`?"**
> The lazy initialiser: `useReducer(reducer, initialArg, init)` sets state to `init(initialArg)`.
> Same motivation as `useState`'s lazy init — the computation runs once, not on every render — and it
> also lets you reuse `init` to implement a `RESET` action: `case 'RESET': return init(action.payload)`.

### 8. Common mistakes

**Mistake 1 — mutating the state in the reducer**
```tsx
// ❌ BROKEN (in plain useReducer / plain Redux) — same reference, so React bails out. No re-render.
case 'ADD': state.push(newLine); return state;

// ✅ FIXED
case 'ADD': return [...state, newLine];
```
(Inside **Redux Toolkit** the first form is correct, because Immer is in the middle. Know *which*
world you are in — this is exactly the "aren't reducers supposed to be pure?" confusion that
`src/store/cartSlice.ts:41-49` addresses.)

**Mistake 2 — side effects inside the reducer**
```tsx
// ❌ BROKEN — fires twice in StrictMode; fires on renders that are thrown away
case 'AUTH_SUCCESS':
  localStorage.setItem('user', JSON.stringify(action.user));  // side effect in a pure function
  analytics.track('login');
  return { status: 'authenticated', user: action.user, error: null };

// ✅ FIXED — the reducer computes; the caller does the effect
const login = useCallback(async (payload) => {
  const auth = await api.post<AuthResponse>('/auth/login', payload);
  tokenStore.set(auth.accessToken);         // the effect lives here — src/context/AuthContext.tsx:149
  dispatch({ type: 'AUTH_SUCCESS', user: auth.user });
  analytics.track('login');
}, []);
```

**Mistake 3 — a `default: return state` that hides a typo**
```tsx
// ❌ RISKY — dispatch({ type: 'AUTH_SUCESS' }) silently does nothing, forever
default: return state;

// ✅ BETTER — src/context/AuthContext.tsx:66-71
default: {
  const exhaustive: never = action;
  return exhaustive;   // compile-time error the moment an action has no case
}
```

**Mistake 4 — actions that are just setters**
```tsx
// ❌ POINTLESS — this is useState with extra steps and no invariants
dispatch({ type: 'SET_STATUS', status: 'submitting' });
dispatch({ type: 'SET_ERROR', error: null });

// ✅ Actions describe INTENT, and one action moves the whole machine consistently
dispatch({ type: 'SUBMIT' });   // sets status AND clears the error — one atomic transition
```

### 9. Performance considerations

- `dispatch` is **stable forever** — it never invalidates a `useCallback`, `useMemo` or effect dep.
  That alone removes a whole class of memoization churn that setter-passing causes.
- Passing `dispatch` down through context (instead of a bag of callbacks) means the **dispatch
  context value is stable forever** — the split-context trick at `src/context/ToastContext.tsx:57`.
- The reducer runs during render, so keep it **cheap**. It is not a place for a 10 000-item sort.
- One reducer producing one new object per dispatch is *fewer* allocations than five `useState`
  setters producing five updates.

### 10. When to use / When NOT to use

**Use it when:** the state is a **state machine** (`idle → pending → success | error`); several
fields must change atomically; the same transition fires from many components; you want to unit-test
the transitions without rendering; you want a stable `dispatch` for deep trees.

**Do NOT use it when:** the state is a single boolean or string. `useReducer` for
`const [isOpen, dispatch] = useReducer(...)` is ceremony with no payoff — that is
`useToggle` (`src/hooks/useToggle.ts`). Also do not use reducer+context as a Redux replacement for
**high-frequency, widely-read** state — you will rebuild `useSelector` badly.

---

## 6. useRef

### 1. Concept

#### 🇬🇧 English
`useRef(initial)` returns a **plain, mutable object**: `{ current: initial }`. React creates it once
and hands you **the same object** on every render. Two consequences define everything about this hook:

1. **It survives renders** — like state.
2. **Mutating it does NOT trigger a render** — unlike state. React does not watch `.current`. There
   is no setter, no queue, no subscription. It is just an object with a property.

It has two distinct jobs that people conflate: a **DOM handle**, and an **instance variable**
(the class-component `this.something` that hooks otherwise took away from you).

#### 🇮🇳 हिंदी
`useRef(initial)` एक **plain, mutable object** देता है: `{ current: initial }`. React इसे एक बार
बनाता है और हर render पर **वही object** वापस देता है। इसकी दो बातें ही इस hook की पूरी कहानी हैं:

1. **ये renders के बीच बचा रहता है** — state की तरह।
2. **इसे mutate करने से render trigger नहीं होता** — state के उलट। React `.current` को watch करता ही
   नहीं। न कोई setter, न queue, न subscription। ये बस एक object है जिसमें एक property है।

इसके दो अलग-अलग काम हैं, जिन्हें लोग अक्सर एक समझ लेते हैं: **DOM handle**, और **instance variable**
(class वाला `this.something`, जो hooks ने आपसे छीन लिया था — ref वो लौटाता है)।

### 2. Why it exists

**🇬🇧** You need to remember things that are **not rendered**: a timer ID (so you can clear it), the
previous value of a prop, "have I already bootstrapped?", the latest version of a callback, the
element that had focus before the modal opened. Put any of those in `useState` and you get an
infinite render loop or a pointless re-render. Put them in a module variable and every component
instance shares one — and tests leak into each other. `useRef` is **per-instance mutable storage
that React ignores**.

**🇮🇳** आपको कुछ चीज़ें याद रखनी होती हैं जो **render होती ही नहीं**: timer ID (ताकि clear कर सको),
किसी prop की पिछली value, "bootstrap हो चुका है क्या?", callback का latest version, modal खुलने से
पहले किस element पर focus था। इनमें से किसी को भी `useState` में रखोगे तो या तो infinite render loop
मिलेगा या बेमतलब का re-render। Module variable में रखोगे तो component के सारे instances एक ही value
share करेंगे — और tests एक-दूसरे में लीक करने लगेंगे। `useRef` इसका जवाब है: **per-instance mutable
storage, जिसे React देखता ही नहीं**।

### 3. How it works internally

**🇬🇧** On mount, `useRef(initial)` creates `{ current: initial }`, stores it as the hook node's
`memoizedState`, and returns it. On every update it does **exactly one thing**: return the same
object. That is the entire implementation. There is no comparison, no queue, no scheduling.

This is *why* mutating a ref never re-renders — React never finds out. And it is why you must not
read or write `ref.current` **during render**: a render must be pure and repeatable, and under
concurrent rendering React may render a component and throw the result away. A ref written during a
discarded render leaves a permanent, wrong mutation behind. (The one blessed exception is
lazy-initialising a ref you have not created yet: `if (ref.current === null) ref.current = new
Thing()`.)

For a **DOM ref**: React assigns `ref.current = node` during the **commit** phase, after the DOM is
built and *before* effects run. It assigns `null` on unmount. That is why `ref.current` is `null`
during the first render and populated by the time your `useEffect` runs.

**The callback ref** is the other form: `<div ref={(node) => { … }} />`. React calls your function
**with the node the instant it attaches**, and **with `null` the instant it detaches**. This is
strictly more powerful than `useRef` + `useEffect`, because it cannot miss a node: if the element is
conditionally rendered and appears three seconds later, an effect with `[]` deps already ran and saw
`null`, and adding `ref.current` to the deps does nothing (mutating a ref re-runs nothing). The
callback ref fires exactly when the node arrives. **This is why the callback ref beats `useEffect`
for measuring a node.** (React 19 also lets a callback ref *return a cleanup function*.)

**🇮🇳** Mount पर `useRef(initial)` एक `{ current: initial }` object बनाता है, उसे hook node के
`memoizedState` में रख देता है, और return कर देता है। हर update पर वो **सिर्फ़ एक काम** करता है: वही
object वापस दे देता है। बस, यही पूरा implementation है। न कोई comparison, न queue, न scheduling।

**इसीलिए** ref mutate करने से re-render नहीं होता — React को पता ही नहीं चलता। और इसीलिए **render के
दौरान** `ref.current` पढ़ना-लिखना नहीं चाहिए: render pure और repeatable होना चाहिए, और concurrent
rendering में React किसी render को बीच में फेंक भी सकता है। फेंके हुए render में लिखी गई ref mutation
हमेशा के लिए ग़लत value छोड़ जाएगी। (एक छूट है: ref को lazily initialise करना —
`if (ref.current === null) ref.current = new Thing()`.)

**DOM ref** के केस में: React `ref.current = node` **commit phase** में assign करता है — DOM बन जाने
के बाद, effects चलने से *पहले*। Unmount पर `null` कर देता है। इसीलिए पहले render में `ref.current`
`null` होता है, और आपके `useEffect` तक पहुँचते-पहुँचते भर चुका होता है।

**Callback ref** दूसरा रूप है: `<div ref={(node) => { … }} />`. React आपका function **node attach
होते ही उस node के साथ** call करता है, और **detach होते ही `null` के साथ**। ये `useRef` + `useEffect`
से सख़्ती से ज़्यादा ताक़तवर है, क्योंकि इससे node **छूट ही नहीं सकता**: अगर element conditionally
render होता है और तीन सेकंड बाद आता है, तो `[]` deps वाला effect तो कब का चल चुका और उसे `null` मिला
था — और `ref.current` को deps में डालने से कुछ नहीं होता (ref mutate होने पर कुछ re-run होता ही
नहीं)। Callback ref ठीक उसी वक़्त चलता है जब node आता है। **इसीलिए node measure करने के लिए callback
ref, `useEffect` से बेहतर है।** (React 19 में callback ref एक cleanup function भी return कर सकता है।)

### 4. Syntax + minimal example

```tsx
// (a) DOM handle
const inputRef = useRef<HTMLInputElement>(null);
<input ref={inputRef} />;
inputRef.current?.focus();          // in an effect or an event handler — never during render

// (b) instance variable
const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
timerRef.current = setTimeout(fn, 300);   // mutating this re-renders nothing

// (c) callback ref — fires the instant the node attaches/detaches
const measureRef = useCallback((node: HTMLDivElement | null) => {
  if (node) setHeight(node.getBoundingClientRect().height);
}, []);
<div ref={measureRef} />;
```

### 5. Real-world example (e-commerce)

Measuring a sticky "Add to cart" bar so the page can pad itself by exactly its height — the
canonical case where a callback ref is **correct** and `useRef` + `useEffect` is **buggy**:

```tsx
function ProductPage({ product }: { product: Product }) {
  const [barHeight, setBarHeight] = useState(0);

  // The bar only renders once the price block scrolls out of view — i.e. it appears LATE.
  // A useEffect(..., []) would have run at mount, when the node was still null, and would
  // never run again. A callback ref fires exactly when the node arrives.
  const barRef = useCallback((node: HTMLDivElement | null) => {
    if (node) setBarHeight(node.getBoundingClientRect().height);
  }, []);

  return (
    <>
      <div style={{ paddingBottom: barHeight }}>{/* … */}</div>
      {showStickyBar && <div ref={barRef} className="fixed bottom-0">…</div>}
    </>
  );
}
```

### 6. How THIS project uses it

Every one of the three ref archetypes appears in this repo:

- **Instance variable — "did I already do this?":** `src/context/AuthContext.tsx:108`
  ```tsx
  const didBootstrap = useRef(false);
  ```
  Guards the bootstrap `/auth/refresh` against StrictMode's double-invoke. State would cause a
  render loop; a module variable would leak across provider instances and across tests.

- **Instance variable — timers:** `src/context/ToastContext.tsx:67`
  ```tsx
  const timers = useRef(new Map<string, number>());
  ```
  The comment nails the reasoning: *"a ref is the correct home for a mutable value that must NOT
  trigger a re-render. Writing this to state would cause an infinite render loop; writing it to a
  plain module variable would leak across provider instances (and across tests)."*

- **Instance variable — the latest-ref pattern (the most important one):**
  `src/hooks/useEventListener.ts:73-77`, `src/hooks/useInterval.ts:4-5`,
  `src/hooks/useDebounce.ts:72-80`, `src/hooks/useAsync.ts:63-66`,
  `src/components/ui/useDialogA11y.ts:44-45`. All the same idea: keep the caller's (inline, unstable)
  callback in a ref refreshed every render, so the subscription depends only on things that genuinely
  need a re-subscribe. **One `addEventListener`, and never a stale closure.**

- **Instance variable — race-condition guards:** `src/hooks/useFetch.ts:69` (`latestRequestId`),
  `src/hooks/useAsync.ts:59` (`callIdRef`), `src/hooks/useThrottle.ts:21` (`lastRan`),
  `src/hooks/useIntersectionObserver.ts:37` (`frozen`), `src/hooks/useIsMounted.ts:4`.
  Bumping a counter must not cause a render — that is the definition of a ref.

- **Previous-value:** `src/hooks/usePrevious.ts:30-38`. Read the comment; it is the cleanest
  explanation of render/commit ordering in the repo: the hook **returns `ref.current` during render**
  (still holding the last commit's value), and the effect **overwrites it after commit**. State here
  would be circular — writing the previous value into state would schedule a render, which would
  write it again, forever.

- **DOM handle + restore:** `src/components/ui/useDialogA11y.ts:40`
  ```tsx
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  ```
  Stores the element that had focus **before** the dialog opened so it can be focused again on close.
  `:117` — skipping this is the single most common modal accessibility bug: the browser resets focus
  to `<body>`, and the keyboard user who opened the dialog from halfway down a checkout page is
  silently teleported to the top of the document.

- **Callback ref:** `src/hooks/useHover.ts:32-45`, with a full write-up at `:8-18` of exactly why it
  beats `useRef` + `useEffect` here (a conditionally-rendered element would be missed), and why it
  must reset `isHovered` to `false` on the `null` call (the element unmounted while hovered, so
  `mouseleave` is never coming and the state would be stuck at `true` forever).

### 7. Interview questions

**Basic — "`useRef` vs `useState`?"**
> Both survive re-renders. **Only `useState` triggers one.** Use state for anything the UI renders;
> use a ref for anything the UI does not — timer IDs, DOM nodes, previous values, "already ran" flags,
> mutable counters.

**Intermediate — "Why doesn't my component update when I change `ref.current`?"**
> Because that is the entire point of a ref — React does not watch it. There is no setter and no
> subscription; `useRef` literally just returns the same `{ current }` object every render. If the UI
> must reflect the value, it is **state, not a ref**.

**Intermediate — "Is it safe to read or write `ref.current` during render?"**
> No, with one exception. Renders must be pure and may be **discarded** under concurrent rendering
> (and are double-invoked in StrictMode), so a write during render can happen for a render that never
> commits, or happen twice. Read/write refs in **effects** and **event handlers**. The blessed
> exception is lazy init: `if (ref.current === null) ref.current = createThing();`.
> (You will see `urlQRef.current = urlQ` during render at
> `src/features/products/hooks/useProductFilters.ts:223` and `onCloseRef.current = onClose` at
> `src/components/ui/useDialogA11y.ts:45` — a very common, pragmatic shortcut for the latest-ref
> pattern. It is idempotent, so the double-invoke is harmless; the fully-correct version writes it in
> a layout effect, as `src/hooks/useEventListener.ts:75` does.)

**Advanced — "Why is a callback ref better than `useRef` + `useEffect` for measuring a DOM node?"**
> Three reasons. (1) **It cannot miss the node.** An effect with `[]` deps runs once after mount; if
> the element is conditionally rendered and appears later, `ref.current` was `null` and the effect
> never re-runs — and putting `ref.current` in the deps does *nothing*, because mutating a ref
> re-renders nothing and re-runs nothing. (2) It fires **exactly when the node attaches or detaches**,
> including on a swap between two different nodes. (3) React 19 lets it return a **cleanup function**,
> so setup and teardown sit together. `src/hooks/useHover.ts:8-18` documents all of this.

**Advanced — "What is the latest-ref pattern and what problem does it solve?"**
> The trade-off in `src/hooks/useEventListener.ts:4-38`: your caller passes an inline arrow, which is
> a **new function object on every render**. Put it in the effect's deps → you `removeEventListener` +
> `addEventListener` **on every render** (for a scroll handler that fires 60×/s and setStates, that is
> a re-subscription per frame). Leave it out of the deps → the listener holds the **first** render's
> closure forever, reading state that is frozen in time: the **stale closure**. The fix: subscribe on
> `[eventName, element]` only, and read the handler through a ref refreshed every render. One
> subscription, always-fresh handler. React's experimental `useEffectEvent` is this pattern, blessed.

**Advanced — "How does React 19 change refs on components?"**
> `ref` is now an **ordinary prop**. `forwardRef` is no longer needed —
> `interface ButtonProps extends ComponentPropsWithRef<'button'>` already carries it. See the comment
> at `src/components/ui/Button.tsx:13-16`: pre-19 you had to write
> `forwardRef<HTMLButtonElement, Props>((props, ref) => …)` because `ref` was stripped from `props` by
> the element factory and passed out-of-band as a second argument.

### 8. Common mistakes

**Mistake 1 — using a ref for something the UI renders**
```tsx
// ❌ BROKEN — the count changes, the screen does not
const countRef = useRef(0);
const add = () => { countRef.current++; };
return <span>{countRef.current}</span>;   // frozen at 0 until something else re-renders

// ✅ FIXED
const [count, setCount] = useState(0);
```

**Mistake 2 — reading `ref.current` during render for a DOM node**
```tsx
// ❌ BROKEN — null on the first render; also impure
const width = inputRef.current?.offsetWidth ?? 0;

// ✅ FIXED — measure in a layout effect (before paint), or use a callback ref
useLayoutEffect(() => { setWidth(inputRef.current?.offsetWidth ?? 0); }, []);
```

**Mistake 3 — expecting `[ref.current]` in a dep array to do anything**
```tsx
// ❌ BROKEN — mutating a ref does not re-render, so this effect never re-evaluates its deps
useEffect(() => { observe(ref.current); }, [ref.current]);

// ✅ FIXED — a callback ref, which fires exactly when the node attaches
const setNode = useCallback((node: Element | null) => { if (node) observe(node); }, []);
```

**Mistake 4 — the stale closure that a ref would have fixed**
```tsx
// ❌ BROKEN — logs the first render's `query` forever
useEffect(() => {
  const id = setInterval(() => track(query), 5000);
  return () => clearInterval(id);
}, []);   // omitting `query` freezes it

// ✅ FIXED — src/hooks/useInterval.ts
const savedCallback = useRef(callback);
savedCallback.current = callback;
useEffect(() => {
  const id = setInterval(() => savedCallback.current(), delay);
  return () => clearInterval(id);
}, [delay]);
```

**Mistake 5 — forgetting the ref survives, so it needs resetting**
```tsx
// ❌ BROKEN — src/hooks/useHover.ts would get stuck at `true` if the node unmounts while hovered:
//    `mouseleave` never fires, because there is no element left to leave.
// ✅ FIXED — reset on the null call (useHover.ts:38-43)
if (node === null) { setIsHovered(false); return; }
```

### 9. Performance considerations

- Refs are **free**. No comparison, no scheduling, no allocation after mount. Mutating one is a
  property write.
- The **latest-ref pattern is a performance fix**, not just a correctness one: it turns "re-subscribe
  every render" into "subscribe once".
- **Do not** use a ref to "avoid re-renders" for a value the UI shows. You are not optimising; you
  are producing a UI that lies.
- Refs on a big list are cheap; a `Map` in a single ref (as `ToastContext` does for timers) is
  cheaper than one ref per item.

### 10. When to use / When NOT to use

**Use it for:** DOM handles (focus, scroll, measure, `.play()`); timer/interval/observer IDs;
"already ran" flags; the latest-ref pattern; previous values; request-sequence counters; any mutable
value that must survive renders but must never cause one.

**Do NOT use it for:**
- **Anything rendered.** If it appears in JSX, it is state.
- **Reading during render.** Impure, and wrong under StrictMode/concurrent.
- **As a performance hack** to dodge re-renders that you actually need.
- **Sharing values between components.** A ref is per-instance. Lift the state up, or use a store.

---

## 7. useMemo

### 1. Concept

#### 🇬🇧 English
`useMemo(fn, deps)` **caches the return value of `fn`** across renders, and only re-runs `fn` when a
dependency changes. It memoizes a **value**.

It has two genuinely different uses, and conflating them is why people misuse it:
1. **Skip an expensive computation** (sorting 5 000 products).
2. **Preserve referential identity** so that a downstream `memo`, `useEffect` dep, or context value
   does not see a "new" object every render. *This second use is far more common and far more
   important*, and it is not about CPU at all.

#### 🇮🇳 हिंदी
`useMemo(fn, deps)` `fn` की **return value को renders के बीच cache** कर लेता है, और `fn` को सिर्फ़ तब
दोबारा चलाता है जब कोई dependency बदले। ये एक **value** को memoize करता है।

इसके दो बिल्कुल अलग इस्तेमाल हैं, और इन्हें एक समझ लेना ही ग़लत इस्तेमाल की जड़ है:
1. **महँगी computation बचाना** (5,000 products को sort करना)।
2. **Referential identity बचाए रखना**, ताकि नीचे का कोई `memo` component, `useEffect` की dep, या
   context value हर render पर "नया" object न देखे। *दूसरा वाला इस्तेमाल कहीं ज़्यादा आम और ज़्यादा
   ज़रूरी है*, और उसका CPU से कोई लेना-देना ही नहीं है।

### 2. Why it exists

**🇬🇧** JavaScript re-evaluates every expression in a function body on every call. A component *is* a
function, so `const filtered = products.filter(…)` runs on every render — even a render caused by an
unrelated state change. And `const query = { category, page }` creates a **brand-new object** every
render, so anything comparing it by reference (`Object.is`) concludes "it changed" — every time.

**🇮🇳** JavaScript हर call पर function body का हर expression दोबारा evaluate करता है। Component भी
एक function ही है, तो `const filtered = products.filter(…)` हर render पर चलेगा — उस render पर भी जो
किसी बिल्कुल अलग state change से आया था। और `const query = { category, page }` हर render पर एक
**बिल्कुल नया object** बनाता है, तो जो भी उसे reference से compare करेगा (`Object.is`), उसे हर बार
लगेगा "बदल गया"।

### 3. How it works internally

**🇬🇧** On mount, React calls `fn()`, and stores `[value, deps]` on the hook node. On every update,
it `Object.is`-compares **each element** of the new deps against the stored ones. All equal → return
the **cached value**, `fn` is never called. Any different → call `fn()`, store the new `[value,
deps]`, return the new value.

Three things follow that people get wrong:
- **`useMemo` is a hint, not a guarantee.** React explicitly reserves the right to throw away the
  cache (e.g. to free memory for offscreen content). Your code must still be **correct** if the memo
  recomputes every time. Never put a side effect or a required initialisation in a `useMemo`.
- **The memo itself costs something.** It stores an array, and it runs an `Object.is` loop on every
  render. For `useMemo(() => a + b, [a, b])`, the comparison costs **more than the addition**.
- **It only caches one value.** `deps` changing A → B → A recomputes both times.

**🇮🇳** Mount पर React `fn()` चलाता है और hook node पर `[value, deps]` रख देता है। हर update पर वो
नई deps के **हर element** को पुरानी से `Object.is` से compare करता है। सब बराबर → **cached value**
लौटा देता है, `fn` चलता ही नहीं। कोई एक भी अलग → `fn()` चलाता है, नई `[value, deps]` रखता है, नई
value लौटाता है।

इससे तीन बातें निकलती हैं जो लोग ग़लत समझते हैं:
- **`useMemo` एक hint है, guarantee नहीं।** React साफ़ कहता है कि वो cache फेंक भी सकता है (जैसे
  offscreen content की memory छोड़ने के लिए)। यानी अगर memo हर बार दोबारा compute कर दे, तब भी आपका
  code **सही** रहना चाहिए। इसलिए `useMemo` में कभी side effect या ज़रूरी initialisation मत डालो।
- **memo ख़ुद भी मुफ़्त नहीं है।** वो एक array store करता है और हर render पर `Object.is` का loop चलाता
  है। `useMemo(() => a + b, [a, b])` में comparison ख़ुद addition से **महँगा** है।
- **ये सिर्फ़ एक value cache करता है।** deps अगर A → B → A हुईं, तो दोनों बार recompute होगा।

### 4. Syntax + minimal example

```tsx
const total = useMemo(
  () => lines.reduce((sum, l) => sum + l.price * l.quantity, 0),
  [lines],
);
```

### 5. Real-world example (e-commerce)

```tsx
// Expensive: a client-side sort + filter over the full catalogue on every keystroke.
const visible = useMemo(() => {
  return products
    .filter((p) => p.price >= minPrice && p.price <= maxPrice && p.rating >= minRating)
    .sort(SORTERS[sort]);
}, [products, minPrice, maxPrice, minRating, sort]);

// Referential: without useMemo, `query` is a new object every render, so React Query
// would see a new key, and the effect below would re-run, forever.
const query = useMemo(() => ({ category, page, sort }), [category, page, sort]);
```

### 6. How THIS project uses it

- **Referential stability for a context value:** `src/context/AuthContext.tsx:195-207`. The comment
  at `:188` calls it *"THE canonical Context performance bug"* — an inline
  `value={{ user, login, logout }}` is a new object every provider render, so every consumer in the
  app re-renders even if it only reads `logout`, which never changed. Same at
  `src/context/ThemeContext.tsx:112` and `src/context/ToastContext.tsx:104`.

- **Derived state, computed during render instead of in an effect:**
  `src/features/products/hooks/useProductFilters.ts:115-128` memoizes the parsed `ProductQuery`
  on `[searchParams]`. The comment at `:106-114` is the important part: this is the exact spot where
  people reach for `useEffect(() => setFilters(parse(searchParams)), [searchParams])` — and that
  version renders once with the **old** filters, commits, fires, sets state, and renders **again**.
  A wasted render plus a visible frame of stale data, to compute something you could have computed on
  the next line.

- **The same hook memoizes the derived chip list** at `:319-336`, so `activeFilters` is a stable
  array that `<ActiveFilterChips>` can be `memo`'d against.

- **Filtering a searchable list:** `src/pages/ConceptsPage.tsx:35-50` memoizes the grouped, filtered
  pattern list on `[deferredQuery]` — note it depends on the **deferred** value, not the raw one, so
  the expensive work runs at low priority while the input stays instant.

### 7. Interview questions

**Basic — "What does `useMemo` do?"**
> Caches a computed value between renders and recomputes it only when a dependency changes
> (`Object.is` per element).

**Basic — "`useMemo` vs `useCallback`?"**
> `useCallback(fn, deps)` **is** `useMemo(() => fn, deps)`. One memoizes a value; the other memoizes
> a function. That is the whole difference — `useCallback` is pure sugar.

**Intermediate — "Should I wrap every computed value in `useMemo`?"**
> **No.** Every `useMemo` costs an allocation and an `Object.is` loop on every render, plus it makes
> the code harder to read. For `const total = a + b`, the memo is **more expensive than the work**.
> Use it when (a) the computation is genuinely expensive — measure it — or (b) the **identity** of
> the result matters to something downstream (a `memo`'d child, a dep array, a context value).
> Anything else is cargo cult.

**Intermediate — "`useMemo` doesn't stop my child re-rendering. Why?"**
> Because memoizing the **prop** does nothing if the **child** is not memoized. Both halves are
> required:
> ```tsx
> const query = useMemo(() => ({ category, page }), [category, page]);
> const ProductGrid = memo(function ProductGrid({ query }: Props) { … });  // ← the missing half
> ```
> And it collapses the moment **one** prop is unstable — an inline `onSelect={() => …}` next to your
> carefully memoized `query` re-renders the child anyway.

**Advanced — "Is `useMemo` a guarantee?"**
> No. React documents it as a performance hint and reserves the right to discard the cache. So it is
> **not** a correctness mechanism: never use it to create a value that must be created exactly once
> (a websocket, a class instance). For that, use `useRef` with lazy init, or `useState`'s lazy
> initialiser, both of which *are* guaranteed to run once.

**Advanced — "The React Compiler is coming. Does `useMemo` still matter?"**
> The React Compiler (React 19+) auto-memoizes components and values by analysing your code, and in a
> fully-compiled codebase most hand-written `useMemo`/`useCallback` becomes dead weight. But (a) it
> only works if your components are **rules-of-hooks-clean and pure**, (b) it is opt-in per project
> today, and (c) it does not memoize across a module boundary you didn't compile. The honest
> interview answer: *"I still write them where identity matters, I don't write them defensively, and
> I expect the compiler to make most of them unnecessary."*

### 8. Common mistakes

**Mistake 1 — memoizing something trivial**
```tsx
// ❌ POINTLESS — the comparison costs more than the addition
const total = useMemo(() => price * qty, [price, qty]);

// ✅ FIXED
const total = price * qty;
```

**Mistake 2 — a dep that changes every render, defeating the memo entirely**
```tsx
// ❌ BROKEN — `filters` is a new object every render, so this recomputes every render.
//    You now pay the sort AND the memo bookkeeping. Strictly worse than no memo.
const visible = useMemo(() => sort(products, filters), [products, filters]);

// ✅ FIXED — memoize the dep too, or depend on primitives
const visible = useMemo(() => sort(products, { sortBy, dir }), [products, sortBy, dir]);
```

**Mistake 3 — side effects inside `useMemo`**
```tsx
// ❌ BROKEN — runs during render (impure), may run twice in StrictMode, may be discarded
const user = useMemo(() => { analytics.track('view'); return parse(raw); }, [raw]);

// ✅ FIXED
const user = useMemo(() => parse(raw), [raw]);
useEffect(() => { analytics.track('view'); }, []);
```

**Mistake 4 — memoizing the value but not the component**
```tsx
// ❌ Does nothing — ProductGrid re-renders anyway
const query = useMemo(() => ({ category }), [category]);
<ProductGrid query={query} onSelect={(id) => select(id)} />   // ← inline arrow undoes everything

// ✅ FIXED — memo the child, and stabilise EVERY prop
const ProductGrid = memo(ProductGridImpl);
const handleSelect = useCallback((id: number) => select(id), [select]);
<ProductGrid query={query} onSelect={handleSelect} />
```

### 9. Performance considerations

- Cost of a memo: one array allocation + an `Object.is` loop per render. Small, but **not zero**, and
  multiplied by every render of every instance.
- **Measure before memoizing.** React DevTools Profiler → "Why did this render?" and the flame graph.
  A "slow" render is usually slow because of the number of components, not one `filter()`.
- Memoizing is only half the fix. The other half is `React.memo` on the child, and **every** prop
  being stable.
- The biggest wins in this repo are **identity** wins, not CPU wins — the context values in
  `AuthContext`/`ThemeContext`/`ToastContext`.

### 10. When to use / When NOT to use

**Use it when:** the computation is measurably expensive (large sorts, filters, `JSON.parse` of a big
payload, building a lookup Map); or the result's **identity** is consumed by `React.memo`, a
dependency array, or a **context value** (this is the big one).

**Do NOT use it for:** arithmetic, string concatenation, small `.map()`s over 20 items, or "just in
case". And never for anything that must be created exactly once.

---

## 8. useCallback

### 1. Concept

#### 🇬🇧 English
`useCallback(fn, deps)` returns **the same function object** across renders until a dependency
changes. It is **literally** `useMemo(() => fn, deps)` — React implements it that way.

And now the honest part, because this is the most cargo-culted hook in React:
**`useCallback` does not make your function faster.** It does not "optimise the handler". Creating a
closure in JavaScript is *cheap* — a few nanoseconds. The **only** thing `useCallback` buys you is a
**stable reference**, and a stable reference is only worth anything if **something downstream
compares references**. If nothing does, you have paid for an array allocation and an `Object.is` loop
to achieve exactly nothing.

#### 🇮🇳 हिंदी
`useCallback(fn, deps)` renders के बीच **वही function object** लौटाता रहता है, जब तक कोई dependency न
बदले। ये **literally** `useMemo(() => fn, deps)` है — React ने इसे ऐसे ही implement किया है।

अब ईमानदार बात, क्योंकि React में सबसे ज़्यादा cargo-cult यही hook है:
**`useCallback` आपके function को तेज़ नहीं करता।** वो "handler को optimise" नहीं करता। JavaScript में
closure बनाना *सस्ता* है — कुछ nanoseconds। `useCallback` से आपको सिर्फ़ **एक stable reference**
मिलती है, और stable reference की क़ीमत तभी है जब **नीचे कोई references compare कर रहा हो**। अगर कोई
नहीं कर रहा, तो आपने एक array allocation और एक `Object.is` loop की क़ीमत चुकाकर — बिल्कुल कुछ नहीं
पाया।

### 2. Why it exists

**🇬🇧** Because three things in React compare functions **by reference**:
1. **`React.memo`'d children** — a new `onSelect` prop means the memo comparison fails and the child
   re-renders, defeating the entire point of the `memo`.
2. **Dependency arrays** — a function in a `useEffect`/`useMemo` dep array that is re-created every
   render makes the effect re-run every render.
3. **Custom hooks that return functions**, which the caller may put in *their* dep arrays.

**🇮🇳** क्योंकि React में तीन चीज़ें functions को **reference से** compare करती हैं:
1. **`React.memo` वाले children** — नया `onSelect` prop मतलब memo का comparison fail, child दोबारा
   render — यानी `memo` लगाने का पूरा मतलब ख़त्म।
2. **Dependency arrays** — `useEffect`/`useMemo` की dep में पड़ा ऐसा function जो हर render पर नया बनता
   है, effect को हर render पर चला देगा।
3. **वो custom hooks जो functions return करते हैं**, क्योंकि caller उन्हें *अपनी* dep arrays में डाल
   सकता है।

### 3. How it works internally

**🇬🇧** Identical to `useMemo`: the hook node stores `[fn, deps]`. On each render React `Object.is`-
compares the deps; if all match it returns the **stored** function and **throws away the new closure
you just created**. Note that carefully: **the inline arrow is still allocated on every render** —
`useCallback` cannot prevent that, because you have to pass it the function in order for it to decide
whether to keep it. `useCallback` only controls *which* function object is **returned**.

That is why "useCallback avoids creating a function every render" is **flatly wrong**, and saying it
in an interview is a tell.

**🇮🇳** `useMemo` जैसा ही: hook node पर `[fn, deps]` रखा जाता है। हर render पर React deps को
`Object.is` से compare करता है; सब match हुईं तो **stored** function लौटा देता है और **आपने अभी-अभी
जो नई closure बनाई थी उसे फेंक देता है**। ग़ौर से देखो: **inline arrow तो हर render पर बनता ही है** —
`useCallback` उसे रोक ही नहीं सकता, क्योंकि decide करने के लिए आपको function उसे पास तो करना ही
पड़ेगा। `useCallback` सिर्फ़ ये तय करता है कि **कौन सा** function object **return** होगा।

इसीलिए "useCallback हर render पर function बनने से बचाता है" — ये बात **सरासर ग़लत** है, और interview
में ये कहना पकड़ में आ जाता है।

### 4. Syntax + minimal example

```tsx
const handleAdd = useCallback((product: Product) => {
  dispatch(addItem({ product, quantity: 1 }));
}, [dispatch]);
```

### 5. Real-world example (e-commerce) — when it actually pays

```tsx
// A 60-card product grid. Each card is memo'd, so a new onAddToCart reference
// re-renders all 60 cards on every parent render.
const ProductCard = memo(function ProductCard({ product, onAddToCart }: Props) { … });

function ProductGrid({ products }: { products: Product[] }) {
  const dispatch = useAppDispatch();

  // ✅ WORTH IT — stable reference feeds 60 memo'd children.
  const handleAddToCart = useCallback(
    (product: Product) => dispatch(addItem({ product, quantity: 1 })),
    [dispatch],
  );

  return products.map((p) => (
    <ProductCard key={p.id} product={p} onAddToCart={handleAddToCart} />
  ));
}
```

And the counter-example, which is the one that matters:

```tsx
// ❌ WORTHLESS — a plain <button> does not care about your function's identity.
// You have added an allocation and a deps comparison and gained absolutely nothing.
const handleClick = useCallback(() => setOpen(true), []);
return <button onClick={handleClick}>Open cart</button>;
```

### 6. How THIS project uses it

- **To feed a memoized context value:** every callback in `src/context/AuthContext.tsx`
  (`authenticate` `:144`, `login` `:164`, `register` `:169`, `logout` `:174`) is wrapped, *because*
  they are deps of the `useMemo` at `:195`. If `logout` were re-created every render, the memo would
  recompute every render, the context value would be new every render, and every consumer would
  re-render. **The `useCallback` is load-bearing here** — this is the case where it is not optional.

- **To keep a returned hook API stable:** `src/features/products/hooks/useProductFilters.ts:141-299`
  wraps `update`, `setParam`, `setCategory`, `setPriceRange`, `setMinRating`, `setInStock`, `setSort`,
  `setPage`, `clearAll`, `removeFilter`. These are returned to callers who put them in *their* dep
  arrays — and `update` is a dep of the effect at `:228`. An unstable `update` would fire that effect
  on every render.

- **To build a stable debounced/throttled function:** `src/hooks/useDebounce.ts:99-110` and
  `src/hooks/useThrottle.ts:78-98`. Here `useCallback` is **correctness, not optimisation**: if the
  returned debounced function were re-created every render, its `timerRef` logic would still work, but
  any consumer holding it in a dep array would re-subscribe and reset the timer — and the debounce
  would **never fire**.

- **As a callback ref:** `src/hooks/useHover.ts:32`. `useCallback` with `[]` deps makes the ref
  callback stable, so React does not detach and re-attach the listeners on every render (a callback
  ref with a *new* identity is called with `null`, then with the node, on **every render**).

### 7. Interview questions

**Basic — "What is `useCallback`?"**
> A memoized function reference — the same function object across renders until a dep changes. It is
> `useMemo(() => fn, deps)`.

**Intermediate — "Does `useCallback` improve performance?"**
> **By itself, no — it costs performance.** It adds an allocation and a comparison to every render.
> It *enables* a performance win **only** when a stable reference matters downstream: a `React.memo`'d
> child, a dependency array, or a context value. Wrapping a handler that goes to a plain `<button>`
> is pure overhead.

**Intermediate — "I wrapped my handler in `useCallback` and the child still re-renders."**
> Then the child is not wrapped in `React.memo` — memoizing a prop does nothing if the consumer does
> not compare props. Or one of the *other* props is unstable (an inline object, an inline arrow, a
> `children` element). Memoization is **all-or-nothing**: one unstable prop undoes the whole thing.

**Advanced — "When is `useCallback` about correctness rather than performance?"**
> When the function is a **dependency of an effect**. An unstable function in a dep array makes the
> effect re-run on every render — which for a subscription means unsubscribe/resubscribe per render,
> for a debounce means the timer resets and never fires, and for a fetch means an infinite request
> loop. `src/features/products/hooks/useProductFilters.ts:228` depends on `update`; `useDebounce.ts`
> depends on a stable debounced function. In those places, removing the `useCallback` is a **bug**,
> not a slowdown.

**Advanced — "Your `useCallback` has an unstable dep. What happens?"**
> Nothing good: it re-creates on every render anyway, so you get **all of the cost and none of the
> benefit** — strictly worse than not using it. This is extremely common:
> `useCallback(fn, [options])` where `options` is an inline object. Fix the dep first, or the memo is
> theatre.

### 8. Common mistakes

**Mistake 1 — wrapping everything**
```tsx
// ❌ CARGO CULT — nothing downstream compares this reference
const onChange = useCallback((e) => setValue(e.target.value), []);
return <input onChange={onChange} />;

// ✅ FIXED
return <input onChange={(e) => setValue(e.target.value)} />;
```

**Mistake 2 — an unstable dep, so it never memoizes**
```tsx
// ❌ BROKEN — `config` is a new object every render ⇒ new callback every render ⇒ zero benefit
const submit = useCallback(() => post(config), [config]);

// ✅ FIXED
const submit = useCallback(() => post({ url, retries }), [url, retries]);
```

**Mistake 3 — a stale closure caused by trimming deps to "make it stable"**
```tsx
// ❌ BROKEN — `qty` is frozen at its first value. The lint rule warned you; you silenced it.
const addToCart = useCallback(() => {
  dispatch(addItem({ product, quantity: qty }));
}, [product]);   // ← missing `qty`

// ✅ FIX A — include it
}, [product, qty, dispatch]);
// ✅ FIX B — don't close over it at all (best): read it from the event / a functional update
```

**Mistake 4 — memoizing the callback but not the child**
```tsx
// ❌ Does nothing
const onAdd = useCallback(…, []);
<ProductCard onAdd={onAdd} />              // ProductCard is not memo'd

// ✅ FIXED
const ProductCard = memo(ProductCardImpl);
```

### 9. Performance considerations

- **Cost:** one array + one closure allocation + an `Object.is` loop, on **every render**, per
  `useCallback`. A component with 12 defensive `useCallback`s pays that 12 times per render forever,
  usually to save zero renders.
- **Benefit:** only realised at a `memo` boundary, a dep array, or a context value.
- The **React Compiler** memoizes this automatically and correctly, which is a strong argument for not
  hand-writing them defensively today.
- A **ref** is often the better tool. When you want a function that is stable **forever** and always
  sees fresh values, `useCallback` cannot do it (its deps must include what it reads). The latest-ref
  pattern can — `src/hooks/useEventListener.ts`.

### 10. When to use / When NOT to use

**Use it when:**
- The function is passed to a **`React.memo`'d** child (and every other prop is stable too).
- The function is a **dependency** of `useEffect`/`useMemo`/another `useCallback`.
- The function is part of a **context value**, or the **return value of a custom hook** whose callers
  will put it in a dep array.

**Do NOT use it when:**
- The handler goes to a **plain DOM element** (`<button onClick>`, `<input onChange>`). Blunt version:
  **`useCallback` on a handler passed to a plain `<button>` does nothing but cost you memory and a
  deps comparison.**
- The child is not memoized.
- Its own deps are unstable — fix those first, or you have negative value.
- "For consistency." Consistency is not a performance argument.

---

## 9. useLayoutEffect

### 1. Concept

#### 🇬🇧 English
Same signature as `useEffect`, one difference that changes everything: **`useLayoutEffect` runs
synchronously after the DOM is mutated but BEFORE the browser paints.** It **blocks paint**. React
will not let the user see a frame until your layout effect (and the re-render it may trigger) has
finished.

The rule, and it fits in one line: **use `useLayoutEffect` for any DOM mutation whose intermediate
state the user would otherwise SEE flicker. Use `useEffect` for everything else.**

#### 🇮🇳 हिंदी
Signature `useEffect` जैसी ही है, फ़र्क़ सिर्फ़ एक — और वही सब कुछ बदल देता है: **`useLayoutEffect`
DOM mutate होने के बाद, लेकिन browser के paint करने से *पहले*, synchronously चलता है।** ये **paint
को रोक देता है**। जब तक आपका layout effect (और उससे trigger हुआ re-render) पूरा नहीं होता, React
user को कोई frame दिखाता ही नहीं।

नियम एक line का है: **जिस DOM mutation की बीच वाली हालत user को *फ़्लिकर* के तौर पर दिख जाती, उसके
लिए `useLayoutEffect`। बाक़ी सब कुछ के लिए `useEffect`।**

### 2. Why it exists / 3. How it works internally

**🇬🇧** The commit phase has three sub-phases:

```
render (pure, may be discarded)
  │
  ├─ commit: mutation      ← React writes to the DOM
  ├─ commit: LAYOUT effects ← useLayoutEffect runs HERE, synchronously. Browser is blocked.
  │                          (getSnapshotBeforeUpdate / componentDidMount ran here in classes)
  ▼
  BROWSER PAINTS  🖌️
  │
  └─ passive effects        ← useEffect runs HERE, after paint, asynchronously
```

So with `useEffect`, the sequence for "add the `dark` class on load" is: **paint in light mode** →
effect runs → add `.dark` → **repaint**. The user sees a white flash. With `useLayoutEffect`, the
class is already on `<html>` when the browser paints the very first time. **No flash.**

The cost is exactly the benefit: it is **synchronous and blocking**. A slow layout effect delays the
frame for every user. And if a layout effect calls `setState`, React re-renders **and re-runs the
layout effects again**, still before paint — so an unguarded `setState` in a layout effect can lock
the main thread.

**🇮🇳** Commit phase की तीन sub-phases हैं:

```
render (pure, फेंका भी जा सकता है)
  ├─ commit: mutation        ← React DOM में लिखता है
  ├─ commit: LAYOUT effects  ← useLayoutEffect यहाँ, synchronously. Browser रुका हुआ है।
  ▼
  BROWSER PAINTS  🖌️
  └─ passive effects         ← useEffect यहाँ, paint के बाद, asynchronously
```

तो `useEffect` के साथ "load पर `dark` class लगाओ" का क्रम बनता है: **light mode में paint** → effect
चला → `.dark` लगी → **दोबारा paint**। User को सफ़ेद flash दिखता है। `useLayoutEffect` के साथ, browser
जब पहली बार paint करता है तब class पहले से `<html>` पर है। **कोई flash नहीं।**

क़ीमत भी ठीक वही है जो फ़ायदा है: ये **synchronous और blocking** है। धीमा layout effect हर user के
लिए frame को देर कर देगा। और अगर layout effect ने `setState` कर दिया, तो React दोबारा render करेगा
**और layout effects फिर से चलाएगा** — अब भी paint से पहले। यानी बिना guard वाला `setState` main
thread को जाम कर सकता है।

### 4. Syntax

```tsx
useLayoutEffect(() => {
  const rect = ref.current!.getBoundingClientRect();
  setTooltipTop(rect.top - 8);         // measure, then position — before the user sees anything
}, [isOpen]);
```

### 5 & 6. Real-world example — and how THIS project uses it

This project has the two textbook cases, both real:

**(a) Theme, without the flash — `src/context/ThemeContext.tsx:66-71`:**
```tsx
useLayoutEffect(() => {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;   // native scrollbars/form controls follow too
}, [theme]);
```
The comment at `:52-64` spells out the failure mode: with `useEffect`, the sequence is *"paint in
light mode → effect runs → add `.dark` → repaint"* — **a white flash on every load of a dark-mode
page.** And it names the constraint: *"it BLOCKS painting, so it must stay cheap — one `classList`
call is fine, a 200ms layout measurement loop is not."*

**(b) The modal scroll-lock — `src/components/ui/useDialogA11y.ts:57-84`:**
```tsx
useLayoutEffect(() => {
  if (!isOpen) return;
  const previousOverflow = body.style.overflow;
  const scrollbarWidth = window.innerWidth - documentElement.clientWidth;
  body.style.overflow = 'hidden';
  if (scrollbarWidth > 0) body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
  return () => { body.style.overflow = previousOverflow; /* … */ };
}, [isOpen]);
```
With `useEffect`, the dialog paints once with the page still scrollable — and because locking the
scroll removes the scrollbar gutter, **the entire page visibly jumps sideways a frame after the
dialog appears**. The padding compensation is why fixed headers do not shift ~15px on open. Two
further details worth stealing: it **saves and restores the previous value** rather than resetting to
`''` (so a Modal inside a Drawer composes correctly instead of unlocking the page while the Drawer is
still open), and note that the **focus** effect at `:87` is a plain `useEffect` — focus is not a
paint-visible mutation, so it does not need to block.

**(c) SSR:** `src/hooks/useIsomorphicLayoutEffect.ts` — `useLayoutEffect` **cannot run on the
server** (there is no DOM and no paint; `renderToString` never commits), and React warns about it.
The hook swaps in `useEffect` on the server. Read `:19-28`: it **silences the warning**, it does not
**fix** the underlying "I cannot measure the DOM on the server" problem. Used by
`src/hooks/useEventListener.ts:75` to refresh the handler ref before paint.

### 7. Interview questions

**Basic — "`useEffect` vs `useLayoutEffect`?"**
> `useLayoutEffect` runs synchronously after DOM mutation and **before paint** — it blocks the frame.
> `useEffect` runs **after paint**, asynchronously. Use the layout one only when the user would
> otherwise see a flicker.

**Intermediate — "Give a concrete case where `useEffect` produces a visible bug."**
> Applying the dark-mode class on load (`src/context/ThemeContext.tsx:66`) — a white flash. Or
> positioning a tooltip: measure in `useEffect` and the tooltip paints once at `0,0` and then jumps
> into place. Or locking body scroll for a modal (`src/components/ui/useDialogA11y.ts:57`) — the page
> jumps sideways by the scrollbar width one frame after the modal opens.

**Advanced — "Why is `useLayoutEffect` a performance risk?"**
> It runs on the critical path to the first paint. Everything in it — plus any re-render it triggers,
> plus **the layout effects of that re-render** — happens before the user sees anything. A
> `getBoundingClientRect()` in a loop over 100 nodes forces synchronous layout (**layout thrashing**)
> and can push the frame past 16ms. It also **opts you out of concurrent rendering benefits** for that
> commit, because it cannot be interrupted.

**Advanced — "Why does React warn about `useLayoutEffect` on the server, and what is the real fix?"**
> There is no DOM and no paint on the server, so the effect can never run — meaning any DOM
> measurement it does is **missing from the server-rendered HTML**, and the markup the user first sees
> may differ from what the client produces. `useIsomorphicLayoutEffect` only silences the warning.
> The **real** fixes are: render a sensible default server-side, or don't render the measured thing
> until mounted. (`src/hooks/useIsomorphicLayoutEffect.ts:19-28`.)

### 8. Common mistakes

**Mistake 1 — using it by default "to be safe"**
```tsx
// ❌ BROKEN — blocks every paint to send an analytics ping. Nothing here is visual.
useLayoutEffect(() => { analytics.track('view', { id }); }, [id]);

// ✅ FIXED
useEffect(() => { analytics.track('view', { id }); }, [id]);
```

**Mistake 2 — expensive work inside it**
```tsx
// ❌ BROKEN — forces synchronous layout N times, before paint. Jank.
useLayoutEffect(() => {
  items.forEach((item) => { heights[item.id] = refs[item.id].getBoundingClientRect().height; });
}, [items]);

// ✅ FIXED — batch the reads, or use ResizeObserver (async, off the critical path)
```

**Mistake 3 — unguarded `setState` in a layout effect**
```tsx
// ❌ BROKEN — render → layout effect → setState → render → layout effect → … before any paint
useLayoutEffect(() => { setHeight(ref.current!.offsetHeight); });   // no deps!

// ✅ FIXED — guard it, and give it deps
useLayoutEffect(() => {
  const next = ref.current!.offsetHeight;
  setHeight((prev) => (prev === next ? prev : next));   // bail out when unchanged
}, [isOpen]);
```

### 9. Performance considerations

Keep it **cheap and rare**. One `classList.toggle` (ThemeContext) or one `style.overflow` write
(useDialogA11y) is fine. Loops of `getBoundingClientRect()` are not. If the work is expensive and the
user would not see a flicker anyway, it belongs in `useEffect`. If you need to react to *size* changes
continuously, use `ResizeObserver`, not a layout effect.

### 10. When to use / When NOT to use

**Use it for:** measuring the DOM and immediately re-positioning something based on the measurement
(tooltips, popovers, autosizing textareas); applying a class/style whose absence would flash (theme);
scroll locking; restoring scroll position; anything where "the user would see the wrong thing for one
frame".

**Do NOT use it for:** data fetching, subscriptions, analytics, timers, `localStorage` writes,
logging — none of these are visual, and all of them block paint for no reason. And never as a
reflexive "this fixes my flicker" without understanding *what* is flickering.

---

## 10. useInsertionEffect

### 1. Concept

#### 🇬🇧 English
`useInsertionEffect(fn, deps)` runs **before** `useLayoutEffect` — before React has even mutated the
DOM. It exists for exactly **one** audience: **CSS-in-JS libraries** that need to inject `<style>`
tags into the document.

If you are not writing styled-components, Emotion, or your own runtime CSS library, **you will never
use this hook.** React's own docs say so. It is in this document because interviewers ask "name every
hook", and the correct answer to "when would you use `useInsertionEffect`?" is *"I wouldn't — it's
for CSS-in-JS library authors"* — and then explaining why it exists.

#### 🇮🇳 हिंदी
`useInsertionEffect(fn, deps)` `useLayoutEffect` से भी **पहले** चलता है — React के DOM mutate करने से
भी पहले। ये सिर्फ़ **एक** audience के लिए बना है: **CSS-in-JS libraries**, जिन्हें document में
`<style>` tags inject करने होते हैं।

अगर आप styled-components, Emotion, या अपनी runtime CSS library नहीं लिख रहे — तो **आप इसे कभी
इस्तेमाल नहीं करेंगे।** React के docs ख़ुद यही कहते हैं। ये doc में इसलिए है क्योंकि interviewer "सारे
hooks गिनाओ" पूछ लेते हैं, और "`useInsertionEffect` कब इस्तेमाल करोगे?" का सही जवाब है — *"मैं नहीं
करूँगा, वो CSS-in-JS library authors के लिए है"* — और फिर बताना कि वो **क्यों** बना।

### 2 & 3. Why it exists / how it works

**🇬🇧** The problem it solves is **layout thrashing during the layout phase**. A CSS-in-JS library
must insert a rule *before* the component that needs it is laid out. If it injected the `<style>` tag
inside a `useLayoutEffect`, it would be **mutating the stylesheet in the middle of the layout phase**,
after other layout effects may have already called `getBoundingClientRect()`. Inserting a rule
invalidates all of those measurements — the browser must recalculate style and re-layout, and every
subsequent read in that same phase forces a synchronous reflow. On a page with many styled components
that is a measurable, compounding jank.

`useInsertionEffect` gives libraries a slot that runs **before any layout effect reads the DOM**, so
all style injection happens first and all measurement happens after, on a stable stylesheet.

Full ordering:
```
render → useInsertionEffect → [DOM mutation] → useLayoutEffect → PAINT → useEffect
```
Inside `useInsertionEffect` you **cannot** read layout (`ref.current` is not attached yet) and you
**cannot** update state.

**🇮🇳** ये **layout phase के बीच में होने वाली layout thrashing** को हल करता है। CSS-in-JS library को
rule तब insert करना होता है जब उसका component layout हो — उससे *पहले*। अगर वो `<style>` tag
`useLayoutEffect` में डाले, तो वो **layout phase के बीचोंबीच stylesheet mutate** कर रहा होगा — जबकि
दूसरे layout effects शायद पहले ही `getBoundingClientRect()` call कर चुके हैं। नया rule उन सारी
measurements को invalid कर देता है — browser को style recalculate और re-layout करना पड़ता है, और उसी
phase में हर अगला read एक synchronous reflow force करता है। बहुत सारे styled components वाले page पर
ये असली, बढ़ती हुई jank है।

`useInsertionEffect` libraries को ऐसी जगह देता है जो **किसी भी layout effect के DOM पढ़ने से पहले**
चलती है — तो पहले सारा style injection, फिर सारी measurement, एक stable stylesheet पर।

पूरा क्रम:
```
render → useInsertionEffect → [DOM mutation] → useLayoutEffect → PAINT → useEffect
```
`useInsertionEffect` के अंदर आप न layout पढ़ सकते हो (`ref.current` अभी attach ही नहीं हुआ), न state
update कर सकते हो।

### 4-6. Syntax, example, and this project

```tsx
// Inside a CSS-in-JS library — NOT in application code.
function useStyleRule(rule: string) {
  useInsertionEffect(() => {
    const style = document.createElement('style');
    style.textContent = rule;
    document.head.appendChild(style);
    return () => style.remove();
  }, [rule]);
}
```

**This project does not use it, and that is the right call.** It styles with **Tailwind**, which is
build-time CSS — there is no runtime style injection at all, so there is nothing for this hook to do.
That is itself the correct interview answer: *"we use Tailwind, so the entire class of problem
`useInsertionEffect` solves doesn't exist for us."*

### 7. Interview questions

**Advanced — "What is `useInsertionEffect` for?"**
> Injecting `<style>` tags from a CSS-in-JS library, before any layout effect reads the DOM, so that
> style insertion does not invalidate measurements taken during the layout phase. It runs before DOM
> mutation. You cannot read refs or set state in it. **Application code should never need it.**

**Advanced — "Order these: `useEffect`, `useLayoutEffect`, `useInsertionEffect`, render, paint."**
> `render → useInsertionEffect → DOM mutation → useLayoutEffect → paint → useEffect`.

### 8-10. Mistakes / performance / when to use

**Mistake:** using it to "make my effect run earlier". You cannot read refs or set state in it, so it
will not do what you want, and you have coupled yourself to a library-author API.

**When to use:** you are writing a CSS-in-JS runtime. **When NOT to use:** every other time.

---

## 11. useImperativeHandle

### 1. Concept

#### 🇬🇧 English
`useImperativeHandle(ref, () => ({ … }), deps)` lets a component **choose what its `ref` exposes**.
By default, putting a `ref` on a component that forwards it to a DOM node gives the parent the whole
node — every method and property the browser defines. `useImperativeHandle` replaces that with a
**custom object you define**: a deliberate, minimal imperative API.

#### 🇮🇳 हिंदी
`useImperativeHandle(ref, () => ({ … }), deps)` component को ये तय करने देता है कि उसका **`ref` बाहर
क्या expose करेगा**। Default में, अगर आप component पर `ref` लगाते हो और वो उसे DOM node तक forward कर
देता है, तो parent को **पूरा node** मिल जाता है — browser की हर method, हर property। 
`useImperativeHandle` उसकी जगह **आपका बनाया हुआ custom object** देता है: एक सोचा-समझा, छोटा
imperative API।

### 2. Why it exists

**🇬🇧** React is declarative, but a few things genuinely **are** imperative and have no declarative
form: `.focus()`, `.scrollIntoView()`, `.play()`, `.select()`, "start the shake animation", "clear
the uncontrolled form". You cannot express "focus this input **now**, because the user just failed
validation" as state — a `shouldFocus` boolean would have to be flipped back off again, and it
describes a *moment*, not a *state*.

The reason to use `useImperativeHandle` rather than just forwarding the raw DOM node is
**encapsulation**. Handing the parent an `HTMLInputElement` hands it `.style`, `.remove()`,
`.innerHTML` — the parent can now reach in and break your component from the outside, and you can
never change your internals without risking someone's imperative call. Exposing
`{ focus, clear }` is a **contract**.

**🇮🇳** React declarative है, लेकिन कुछ चीज़ें सचमुच **imperative** हैं और उनका कोई declarative रूप
है ही नहीं: `.focus()`, `.scrollIntoView()`, `.play()`, `.select()`, "shake animation चालू करो",
"uncontrolled form clear करो"। "अभी इस input पर focus करो, क्योंकि validation अभी fail हुआ है" — इसे
state में नहीं लिख सकते; `shouldFocus` boolean को वापस off भी करना पड़ेगा, और वो एक *पल* है, कोई
*state* नहीं।

Raw DOM node forward करने के बजाय `useImperativeHandle` इस्तेमाल करने की वजह है **encapsulation**।
Parent को `HTMLInputElement` दे दिया मतलब उसे `.style`, `.remove()`, `.innerHTML` सब दे दिया — अब वो
बाहर से आपके component को तोड़ सकता है, और आप अपना internal DOM कभी बदल नहीं सकते बिना किसी का
imperative call तोड़े। `{ focus, clear }` expose करना एक **contract** है।

### 3. How it works internally

**🇬🇧** During the **layout** phase (same slot as `useLayoutEffect`), React calls your factory
function and assigns the result to the ref — `ref.current = factory()` for an object ref, or
`ref(factory())` for a callback ref. On unmount it assigns `null`. The `deps` array works exactly like
`useMemo`'s: if the deps are unchanged, the handle object is **not** re-created, so a parent holding
`ref.current` keeps a stable object.

**The React 19 change is significant:** `ref` is now a **plain prop**. Pre-19, `ref` was stripped out
of `props` by the element factory and delivered out-of-band as a second argument, which is *why*
`forwardRef` had to exist:
```tsx
// React 18 and earlier
const Input = forwardRef<InputHandle, Props>((props, ref) => {
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);
  …
});

// React 19 — ref is just a prop. No forwardRef wrapper.
function Input({ ref, ...props }: Props & { ref?: Ref<InputHandle> }) {
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);
  …
}
```
`forwardRef` still works in 19 (it is deprecated, not removed), but new code should not use it. This
project's `src/components/ui/Button.tsx:13-16` documents exactly this change.

**🇮🇳** **Layout** phase में (वही slot जहाँ `useLayoutEffect` चलता है) React आपका factory function
call करता है और result ref को assign कर देता है — object ref के लिए `ref.current = factory()`,
callback ref के लिए `ref(factory())`. Unmount पर `null`. `deps` array बिल्कुल `useMemo` जैसी काम करती
है: deps नहीं बदलीं तो handle object **दोबारा नहीं बनता**, यानी `ref.current` पकड़े हुए parent के पास
एक stable object रहता है।

**React 19 का बदलाव बड़ा है:** `ref` अब एक **plain prop** है। 19 से पहले `ref` को element factory
`props` से निकाल लेती थी और दूसरे argument के तौर पर अलग से भेजती थी — **इसीलिए** `forwardRef` का
वजूद था। React 19 में `forwardRef` की ज़रूरत नहीं (वो deprecated है, हटाया नहीं गया)। इस project में
`src/components/ui/Button.tsx:13-16` में ठीक यही बात लिखी है।

### 4. Syntax + minimal example

```tsx
export interface SearchHandle {
  focus: () => void;
  clear: () => void;
}

export function SearchInput({ ref, onChange }: { ref?: Ref<SearchHandle>; onChange: (v: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Expose exactly two things. Not the DOM node.
  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    clear: () => {
      if (inputRef.current) inputRef.current.value = '';
      onChange('');
    },
  }), [onChange]);

  return <input ref={inputRef} onChange={(e) => onChange(e.target.value)} />;
}
```

### 5. Real-world example (e-commerce)

Checkout validation: the user submits, the server rejects the postcode, and you must **focus the
offending field** — a moment, not a state.

```tsx
function CheckoutPage() {
  const addressRef = useRef<AddressFormHandle>(null);

  const handleSubmit = async () => {
    try {
      await placeOrder(values);
    } catch (err) {
      if (err instanceof ApiError && err.details) {
        // Imperative, because "focus" is an event, not a value.
        addressRef.current?.focusFirstInvalidField(err.details);
      }
    }
  };

  return <AddressForm ref={addressRef} />;
}
```

### 6. How THIS project uses it

**`src/patterns/hooks-showcase/ImperativeIdDebug.tsx:61-79`** — a `SearchInput` that publishes a
deliberate three-method handle, and nothing else:

```tsx
export interface SearchInputHandle {
  focus: () => void;
  clear: () => void;
  /** Returns what is currently typed. Note: this is a *pull*, not a subscription. */
  getValue: () => string;
}

function SearchInput({ ref, placeholder, onSearch }: SearchInputProps) {   // React 19: ref is a PROP
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');

  useImperativeHandle(
    ref,
    () => ({
      focus: () => inputRef.current?.focus(),
      clear: () => { setValue(''); inputRef.current?.focus(); },
      getValue: () => value,
    }),
    // The dep array matters: without `value`, `getValue` would close over the first render's
    // empty string forever — a stale closure hiding inside an imperative handle, which is a
    // genuinely nasty one to debug because nothing about the call site looks wrong.
    [value],
  );
  …
}
```

Three things to take from that file, each of which is an interview answer:

- **Why not just forward the DOM node** (`:32-36`): *"Forward the ref to a DOM node and the parent gets
  the raw `<input>`, with all 300 of its properties: the parent can now call `.focus()`, but it can
  also set `.value`, reach `.parentElement`, and generally reach through your abstraction and rearrange
  your internals. **That is a leak.**"*
- **The escape-hatch warning** (`:41-55`): *"'The parent needs to clear the search box' is usually
  really 'the search box's value belongs in the parent' — lift the state, pass `value`/`onChange`, and
  the imperative handle disappears."* The legitimate cases all share one property: **they are momentary
  actions, not state** — focus, text selection, scroll-into-view, `play()`/`pause()`, triggering an
  animation, opening a native `<dialog>`. *"If it can be expressed as state, it should be."*
- **The stale-closure trap in the deps** (`:75-78`) — omit `value` and `getValue()` returns `''`
  forever, from *every* future call. Nothing at the call site looks wrong, which is what makes it nasty.

**Where the project deliberately does NOT use it**, and why that is also the right call:

- `src/components/ui/Button.tsx:18` declares `interface ButtonProps extends
  ComponentPropsWithRef<'button'>`, which in React 19 **already carries `ref`** and forwards it to the
  underlying `<button>`. For a **leaf component wrapping exactly one DOM node**, exposing the node
  **is** the right API — a custom handle would only be a worse `HTMLButtonElement`.
- `src/components/ui/useDialogA11y.ts` takes a `panelRef` and does the focus trap, focus restoration,
  Escape handling and scroll lock **inside a hook** rather than exposing `{ open, close, focusFirst }`
  on a handle. That is more composable, because the behaviour is **shared** between Modal and Drawer
  instead of duplicated on two handles.

**The rule:** reach for `useImperativeHandle` only when the component wraps **several** DOM nodes or
internal state, and the parent needs a *named momentary action* that is not simply "here is my one
node".

### 7. Interview questions

**Basic — "What is `useImperativeHandle`?"**
> It customises the value exposed to a parent through `ref`. Instead of the DOM node, the parent gets
> an object you define.

**Intermediate — "Why not just forward the DOM node?"**
> Encapsulation. The DOM node exposes everything — `.innerHTML`, `.style`, `.remove()` — so the parent
> can break your internals from outside, and you can never refactor them. An imperative handle is a
> **contract**: `{ focus, clear }`. That said, for a **leaf** component that wraps exactly one node
> (a `<Button>`, an `<Input>`), forwarding the node is usually correct and simpler — this project does
> exactly that (`src/components/ui/Button.tsx`).

**Intermediate — "What changed in React 19?"**
> `ref` is a normal prop, so `forwardRef` is no longer needed. `useImperativeHandle` itself is
> unchanged — you just read `ref` out of props instead of taking it as a second argument.

**Advanced — "When is imperative code the RIGHT answer in React?"**
> When the thing you are expressing is a **moment**, not a **value**: focus, scroll, play/pause,
> select text, trigger an animation, reset an uncontrolled form. Trying to model those as state gives
> you the `shouldFocus: true` → `useEffect` → `setShouldFocus(false)` anti-pattern, which is a state
> machine pretending to be an event. Everything that *can* be state should be.

**Advanced — "What are the deps for?"**
> Same semantics as `useMemo` — the handle object is only re-created when a dep changes. Omitting a
> dep gives the parent a handle whose closures are **stale**: `ref.current.submit()` would submit the
> values from the render in which the handle was created.

### 8. Common mistakes

**Mistake 1 — exposing an imperative API where state would do**
```tsx
// ❌ BROKEN — this is just a prop wearing a costume
useImperativeHandle(ref, () => ({ setDisabled: (d: boolean) => setDisabled(d) }), []);
parentRef.current?.setDisabled(true);

// ✅ FIXED
<MyButton disabled />
```

**Mistake 2 — stale closures from missing deps**
```tsx
// ❌ BROKEN — `values` is frozen at the first render
useImperativeHandle(ref, () => ({ submit: () => post(values) }), []);

// ✅ FIXED
useImperativeHandle(ref, () => ({ submit: () => post(values) }), [values]);
// ✅ BETTER — read through a ref, so the handle never has to be re-created
const valuesRef = useRef(values); valuesRef.current = values;
useImperativeHandle(ref, () => ({ submit: () => post(valuesRef.current) }), []);
```

**Mistake 3 — still writing `forwardRef` in React 19**
```tsx
// ❌ OUTDATED
const Input = forwardRef<HTMLInputElement, Props>((props, ref) => <input ref={ref} {...props} />);

// ✅ FIXED — src/components/ui/Button.tsx
interface InputProps extends ComponentPropsWithRef<'input'> {}
function Input(props: InputProps) { return <input {...props} />; }
```

### 9. Performance considerations

Negligible — one factory call per commit where deps change. The only real cost is **architectural**:
imperative handles make data flow harder to follow and components harder to test, because the
behaviour is triggered from outside rather than derived from props.

### 10. When to use / When NOT to use

**Use it for:** genuinely imperative actions on a component that owns several nodes or internal state
— `focusFirstInvalidField()`, `scrollToRow(i)`, `play()`, `resetUncontrolledForm()`, a video player,
a rich-text editor, a virtualised list.

**Do NOT use it for:** anything expressible as a prop. **Do NOT use it** on a leaf component that
wraps one DOM node — just forward the ref (React 19: it is already a prop). **Do NOT use it** as an
escape from lifting state up because prop drilling felt annoying.

---

## 12. useId

### 1. Concept

#### 🇬🇧 English
`useId()` returns a **stable, unique, hydration-safe string** — something like `«r3»` or `:r7:` — that
is guaranteed to be **the same on the server and on the client**, and different for every component
instance.

Its purpose is **accessibility attributes**, not keys. `htmlFor`/`id`, `aria-describedby`,
`aria-labelledby`, `aria-controls` — every place where one element must point at another by ID.

#### 🇮🇳 हिंदी
`useId()` एक **stable, unique, hydration-safe string** देता है — कुछ ऐसा `«r3»` या `:r7:` — जिसकी
गारंटी है कि वो **server और client पर बिल्कुल एक जैसी** होगी, और component के हर instance के लिए अलग
होगी।

इसका मक़सद **accessibility attributes** हैं, keys नहीं। `htmlFor`/`id`, `aria-describedby`,
`aria-labelledby`, `aria-controls` — हर वो जगह जहाँ एक element को दूसरे की तरफ़ ID से इशारा करना है।

### 2. Why it exists — and why NOT `Math.random()` or an index

**🇬🇧** Three broken alternatives, and exactly why each breaks:

1. **A hardcoded `id="email"`.** Render `<Input label="Email" />` twice on one page — a login form and
   a newsletter signup — and you now have **two elements with the same id**. Clicking the second label
   focuses the **first** input. Screen readers announce the wrong label. This is not theoretical; it is
   the single most common a11y bug in component libraries.

2. **`Math.random()` / `Date.now()` / `uuid()`.** These produce a **different value on the server than
   on the client**. During SSR hydration React compares the server HTML to the client render and finds
   `id="0.847…"` vs `id="0.213…"` → **hydration mismatch**, and React discards the server HTML and
   re-renders the whole subtree on the client, throwing away the entire performance benefit of SSR.
   They also make **snapshot tests non-deterministic**.

3. **The array index / a module-level counter.** A counter appears to work until the render **order**
   differs between server and client (Suspense, streaming, conditional rendering, concurrent
   rendering) — then the same component gets a different number on each side. And an index is not
   unique across two instances of the *same list* on one page.

`useId` is generated from the component's **position in the React tree**, not from a global counter or
randomness — which is exactly why it is identical on both sides of a hydration boundary regardless of
render order or concurrency.

**🇮🇳** तीन टूटे हुए विकल्प, और हर एक क्यों टूटता है:

1. **Hardcoded `id="email"`.** एक ही page पर `<Input label="Email" />` दो बार render करो — login form
   और newsletter signup — अब page पर **एक ही id वाले दो elements** हैं। दूसरे label पर click करोगे तो
   **पहला** input focus होगा। Screen reader ग़लत label बोलेगा। ये theoretical नहीं — component
   libraries का सबसे आम a11y bug यही है।

2. **`Math.random()` / `Date.now()` / `uuid()`.** ये **server पर अलग और client पर अलग** value देते
   हैं। SSR hydration में React server HTML और client render को compare करता है और पाता है
   `id="0.847…"` बनाम `id="0.213…"` → **hydration mismatch**, और React server HTML फेंककर पूरा subtree
   client पर दोबारा render कर देता है — SSR का सारा फ़ायदा बर्बाद। और इनसे **snapshot tests
   non-deterministic** हो जाते हैं।

3. **Array index / module-level counter.** Counter तब तक ठीक लगता है जब तक render का **order** server
   और client पर एक जैसा है (Suspense, streaming, conditional rendering, concurrent rendering — इनमें
   नहीं रहता) — फिर एक ही component को दोनों तरफ़ अलग number मिल जाता है। और index एक ही page पर उसी
   list के दो instances में unique होता ही नहीं।

`useId` value component की **React tree में position** से बनाता है — global counter या randomness से
नहीं। इसीलिए render order या concurrency चाहे जो हो, hydration boundary के दोनों तरफ़ value एक ही
रहती है।

### 3. How it works internally

**🇬🇧** React walks the fiber tree and builds an identifier from the component's **path** — the
sequence of child-slot indices from the root — encoded in base-32, wrapped in delimiters (`:r0:` in
18, `«r0»`-style in 19 dev). The same tree position yields the same string on server and client. The
delimiters are chosen to be **invalid in CSS selectors** on purpose, so that `document.querySelector('#:r0:')`
throws instead of silently failing — React is telling you to use a ref, not a selector.

Consequence: **one `useId()` call per component, not per field.** Derive the rest by suffixing.

**🇮🇳** React fiber tree घूमकर component के **path** से एक identifier बनाता है — root से लेकर उस
component तक child-slot indices का क्रम — base-32 में encode करके delimiters में लपेटा हुआ। एक ही
tree position = एक ही string, server और client दोनों पर। Delimiters जानबूझकर ऐसे चुने गए हैं जो **CSS
selector में invalid** हैं, ताकि `document.querySelector('#:r0:')` चुपचाप fail होने के बजाय throw कर
दे — React आपसे कह रहा है: selector नहीं, ref इस्तेमाल करो।

नतीजा: **हर component में एक ही `useId()` call करो, हर field के लिए अलग नहीं।** बाक़ी IDs suffix
लगाकर बना लो।

### 4. Syntax + minimal example

```tsx
function Field({ label, error, ...props }: FieldProps) {
  const id = useId();                       // ONE call
  const errorId = `${id}-error`;            // derive the rest

  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} {...props} />
      {error && <p id={errorId} role="alert">{error}</p>}
    </>
  );
}
```

### 5. Real-world example (e-commerce)

A checkout address field with a hint *and* a validation error, both announced by the screen reader:

```tsx
const id = useId();
const hintId = `${id}-hint`;
const errorId = `${id}-error`;

<label htmlFor={id}>Postcode</label>
<input id={id} aria-describedby={cn(hintId, error && errorId)} aria-invalid={!!error} />
<p id={hintId}>We use this to estimate delivery.</p>
{error && <p id={errorId} role="alert">{error}</p>}
```
Without `useId`, rendering the billing address and the shipping address on the same page gives both
postcode inputs the same `id`, and the shipping label focuses the billing input.

### 6. How THIS project uses it

`useId` is used **everywhere a component must associate two elements** — this is the most-used React
19 hook in the repo:

- **Form controls:** `src/components/ui/Input.tsx:25`, `src/components/ui/Select.tsx:27`,
  `src/components/ui/Textarea.tsx:12`, `src/components/ui/Checkbox.tsx:18` — each generates one id and
  derives the `-error` / `-hint` ids from it, so `htmlFor`, `aria-describedby` and `aria-invalid` all
  line up no matter how many copies of the field are on the page.
- **Composite widgets:** `src/components/ui/Tabs.tsx:67` (each tab's `aria-controls` must point at its
  panel's `id`, and each panel's `aria-labelledby` back at its tab), `src/components/ui/Modal.tsx:40`
  and `src/components/ui/Drawer.tsx:46` (the dialog's `aria-labelledby` must point at its own title),
  `src/components/ui/Rating.tsx:56`, `src/features/products/components/SearchBar.tsx:46`.

- **The interesting one — `useId` as a NAMESPACE, not an element id:**
  `src/context/ToastContext.tsx:69,86`
  ```tsx
  const idPrefix = useId();
  const seq = useRef(0);
  …
  const id = `${idPrefix}-${seq.current++}`;
  ```
  The comment at `:83-86` gives the reasoning: `useId` provides a value that is stable and
  collision-free across the app (and would match between server and client under SSR); the counter
  then makes each toast from *this provider* unique. **`Math.random()` would work but breaks hydration
  and makes tests non-deterministic.** This is a genuinely clever use — a per-provider namespace, not
  a per-element id.

### 7. Interview questions

**Basic — "What is `useId` for?"**
> Generating unique IDs for accessibility attributes (`htmlFor`, `aria-describedby`,
> `aria-labelledby`, `aria-controls`) that are stable across server and client renders.

**Intermediate — "Why not `Math.random()`?"**
> Because it differs between the server render and the client render, which causes a **hydration
> mismatch** — React throws away the server HTML for that subtree and re-renders on the client,
> destroying the benefit of SSR. It also makes snapshot tests non-deterministic. `useId` derives the
> value from the component's position in the tree, so both sides agree.

**Intermediate — "Can I use `useId` as a React `key` in a list?"**
> **No.** `useId` is per **component instance**, not per **item**. Every row of a `.map()` rendering the
> same component would call `useId` and get… whatever that instance's tree position is — which does
> not identify your *data*. Keys must come from the data (`product.id`). Using `useId` for a key is a
> misunderstanding of what keys are *for*: telling React which item is which across renders so it can
> preserve state and DOM.

**Advanced — "Why is the generated id full of weird characters like `:r0:` / `«r0»`?"**
> Deliberately **invalid in CSS selectors**, so `querySelector('#' + id)` throws rather than silently
> matching nothing. React is nudging you towards refs. (If you must select it, use
> `[id="${CSS.escape(id)}"]`.)

**Advanced — "You need 4 ids in one component. Four `useId()` calls?"**
> No — one call, four suffixes: `` const id = useId(); const errorId = `${id}-error` ``. Fewer hook
> slots, and the relationship between the ids is visible in the code. Exactly what
> `src/components/ui/Input.tsx:31-34` does.

### 8. Common mistakes

**Mistake 1 — a hardcoded id in a reusable component**
```tsx
// ❌ BROKEN — two <EmailField/>s on one page = duplicate DOM ids; the wrong input gets focused
<label htmlFor="email">Email</label><input id="email" />

// ✅ FIXED
const id = useId();
<label htmlFor={id}>Email</label><input id={id} />
```

**Mistake 2 — random ids**
```tsx
// ❌ BROKEN — hydration mismatch, non-deterministic snapshots
const [id] = useState(() => `input-${Math.random()}`);

// ✅ FIXED
const id = useId();
```

**Mistake 3 — `useId` as a list key**
```tsx
// ❌ BROKEN — not derived from the data; React cannot track which item is which
{products.map((p) => <ProductCard key={useId()} product={p} />)}   // also breaks the rules of hooks!

// ✅ FIXED
{products.map((p) => <ProductCard key={p.id} product={p} />)}
```

**Mistake 4 — one `useId` per field instead of per component**
```tsx
// ❌ WASTEFUL — three hook slots, and the relationship between them is invisible
const inputId = useId(); const errorId = useId(); const hintId = useId();

// ✅ FIXED
const id = useId();
const errorId = `${id}-error`;
const hintId = `${id}-hint`;
```

### 9. Performance considerations

Free. It is a string derived from the tree path at mount and cached on the hook node. Do not
micro-optimise it; do call it once per component rather than four times.

### 10. When to use / When NOT to use

**Use it for:** any `id`/`htmlFor`/`aria-*` relationship inside a **reusable** component.

**Do NOT use it for:** React `key`s; database ids; anything that must be **stable across page loads**
(it is not — it is stable across a *hydration*, which is a different thing); CSS selectors; or as a
generic uuid generator.

---

## 13. useTransition

### 1. Concept

#### 🇬🇧 English
`const [isPending, startTransition] = useTransition()` lets you mark a state update as
**non-urgent**. React renders it at **lower priority**, and — this is the part that matters — is
allowed to **interrupt and restart** that render if something urgent (a keystroke, a click) arrives
while it is in progress.

**It is a rendering scheduling primitive. It does not make anything faster.** It changes *what the
user has to wait for*, not *how long the work takes*.

#### 🇮🇳 हिंदी
`const [isPending, startTransition] = useTransition()` आपको किसी state update को **non-urgent** mark
करने देता है। React उसे **कम priority** पर render करता है, और — असली बात यही है — अगर बीच में कुछ
urgent आ गया (एक keystroke, एक click), तो React उस render को **बीच में रोककर दोबारा शुरू** कर सकता
है।

**ये rendering scheduling का primitive है। ये किसी चीज़ को तेज़ नहीं करता।** ये सिर्फ़ ये बदलता है कि
*user को किस चीज़ का इंतज़ार करना पड़ेगा* — ये नहीं कि *काम में कितना वक़्त लगेगा*।

### 2. Why it exists

**🇬🇧** Before concurrent React, every render was **synchronous and uninterruptible**. Type a
character into a search box that filters a 60-card grid: React must render all 60 cards before it can
show your character in the input. If that render takes 80 ms, the input lags 80 ms behind your
fingers — the classic "typing in this filter feels broken" complaint. The work is not too slow; it is
too **high-priority**.

**🇮🇳** Concurrent React से पहले हर render **synchronous और uninterruptible** था। मान लो search box
में एक अक्षर टाइप किया जो 60-card grid filter करता है: React को input में आपका अक्षर दिखाने से पहले
पूरे 60 cards render करने होंगे। अगर वो render 80ms लेता है, तो input आपकी उंगलियों से 80ms पीछे चलेगा
— वही जाना-पहचाना "इस filter में टाइप करना अटक-अटक कर लगता है"। दिक़्क़त ये नहीं कि काम धीमा है;
दिक़्क़त ये है कि काम **बहुत ज़्यादा priority** पर है।

### 3. How it works internally

**🇬🇧** React's scheduler assigns each update a **lane** (a priority bucket). Updates made inside
`startTransition(() => …)` are given a **transition lane**, which is lower than the **sync/discrete
lane** used by clicks and keystrokes. When React begins rendering a transition, it works in **time
slices** and yields to the browser between them. If a higher-priority update arrives mid-render,
React **throws the in-progress work away** and starts over with both updates applied — the urgent
one landing first.

Crucially, the **old UI stays on screen** the entire time. `isPending` is `true` from the moment the
transition is scheduled until its render commits, so you can dim the stale content instead of
unmounting it into a spinner.

Two hard limits:
- **The update must be synchronous inside the callback.** `startTransition(async () => { await
  fetch(); setState(x); })` does **not** work in the classic form — after the `await`, you are in a
  new task and the transition scope is gone. (React 19's *Actions* extend `startTransition` to
  understand async functions for the form/action use case, but for plain UI updates the rule stands:
  set the state synchronously.)
- **It does not touch the network.** If the grid is slow because the API takes 800 ms,
  `startTransition` buys you **exactly nothing**.

**🇮🇳** React का scheduler हर update को एक **lane** (priority bucket) देता है। `startTransition(() =>
…)` के अंदर किए गए updates को **transition lane** मिलती है, जो clicks और keystrokes वाली
**sync/discrete lane** से नीची है। Transition render करते वक़्त React **time slices** में काम करता है
और बीच-बीच में browser को control लौटाता रहता है। अगर बीच में ज़्यादा priority वाला update आ गया, तो
React **चल रहा काम फेंक देता है** और दोनों updates के साथ दोबारा शुरू करता है — urgent वाला पहले।

सबसे ज़रूरी: इस पूरे दौरान **पुराना UI screen पर बना रहता है**। `isPending` transition schedule होते ही
`true` हो जाता है और उसका render commit होने तक रहता है — तो आप पुराने content को unmount करके spinner
दिखाने के बजाय बस हल्का (dim) कर सकते हो।

दो सख़्त सीमाएँ:
- **Update callback के अंदर synchronous होना चाहिए।** `startTransition(async () => { await fetch();
  setState(x); })` classic form में **काम नहीं करता** — `await` के बाद आप नए task में हो, transition
  scope ख़त्म। (React 19 के *Actions* में `startTransition` async functions समझता है, लेकिन plain UI
  updates के लिए नियम वही है: state synchronously set करो।)
- **इसका network से कोई लेना-देना नहीं।** अगर grid इसलिए धीमा है कि API 800ms लेती है, तो
  `startTransition` से **बिल्कुल कुछ नहीं** मिलेगा।

### 4. Syntax + minimal example

```tsx
const [isPending, startTransition] = useTransition();

const handleFilter = (category: string) => {
  setInputValue(category);                          // urgent — happens immediately
  startTransition(() => {
    setSelectedCategory(category);                  // non-urgent — interruptible
  });
};

return <div className={isPending ? 'opacity-60' : ''}>{grid}</div>;
```

### 5. Real-world example (e-commerce)

Exactly this project's catalogue: typing in the search box must feel instant, while the 60-card grid
re-render is allowed to lag and be interrupted.

### 6. How THIS project uses it

**`src/features/products/hooks/useProductFilters.ts:102`** — every URL write is wrapped:

```tsx
const [isPending, startTransition] = useTransition();

const update = useCallback((mutate, options = {}) => {
  startTransition(() => {
    setSearchParams((prev) => { … }, { replace });   // ← the non-urgent update
  });
}, [setSearchParams]);
```

The comment at `:82-101` is the best summary in the repo, and worth quoting almost verbatim in an
interview:

> *"What it actually does: React renders the transition update at a lower priority and is allowed to
> INTERRUPT and re-start it if something urgent (a keystroke) arrives mid-render… What it emphatically
> DOES NOT do: make the request faster, deduplicate it, or delay it. It is a RENDERING scheduling
> primitive. If your grid is slow because the API is slow, `startTransition` buys you exactly
> nothing."*

And the consumer, `src/features/products/pages/CatalogPage.tsx:68`:
```tsx
const isDimmed = isPlaceholderData || filters.isPending;
```
Note the **UX decision** at `:64`: `isPending` becomes a subtle **opacity change**, not a spinner. A
spinner announces "your content is gone"; dimming says "this is still valid, fresher data is coming".
That pairs with React Query's `keepPreviousData` (`src/features/products/hooks/useProducts.ts:9-18`),
which keeps the old grid on screen instead of unmounting it into skeletons on every keystroke.

### 7. Interview questions

**Basic — "What does `useTransition` do?"**
> Marks a state update as non-urgent so React can render it at low priority, keep the old UI on
> screen, and interrupt it if an urgent update (typing, clicking) arrives. It gives you an `isPending`
> flag for the duration.

**Intermediate — "Does `startTransition` debounce my API call?"**
> **No.** It has nothing to do with the network. It does not delay, dedupe, or cancel anything. It
> only lowers the priority of a **render**. If your problem is "too many requests", you want a
> **debounce** (`src/hooks/useDebounce.ts`); if your problem is "the render blocks my input", you want
> a transition. This project uses **both, for different problems**:
> `useProductFilters.ts:216` debounces the URL write; `:102` transitions the render.

**Intermediate — "What is `isPending` actually telling me?"**
> That a transition has been scheduled and its render has not committed yet. It is the signal to show
> stale-but-valid content in a de-emphasised state. It is **not** a loading flag for data.

**Advanced — "`useTransition` vs `useDeferredValue` — precisely."**
> **Same scheduler, different handle.**
> - `startTransition` wraps the **setter**. You use it when **you own the update** — you are the one
>   calling `setState`, so you can mark it. It gives you `isPending` for free.
> - `useDeferredValue` wraps the **value**. You use it when the value **arrives as a prop** or from a
>   hook you don't control, so you cannot reach the setter. There is no `isPending`, but you can derive
>   staleness yourself: `const isStale = value !== deferredValue` (exactly what
>   `src/pages/ConceptsPage.tsx:33` does).
>
> Rule of thumb: **own the setter → `useTransition`. Only have the value → `useDeferredValue`.**
> This project uses `useTransition` in `useProductFilters` (it owns `setSearchParams`) and
> `useDeferredValue` in `ConceptsPage` (it defers a value into an expensive memo).

**Advanced — "Why doesn't `startTransition(async () => …)` work?"**
> The transition scope is tracked on the synchronous call stack. After the first `await`, the
> continuation runs in a **new task**, outside that scope, so any `setState` there is treated as a
> normal urgent update. Set state synchronously inside the callback; if the data must be fetched
> first, `await` outside and call `startTransition` around the **set**. (React 19 Actions do support
> async functions passed to `startTransition` — that is what powers `useActionState` — but do not
> assume the classic UI-update case works that way.)

### 8. Common mistakes

**Mistake 1 — expecting it to fix a slow network**
```tsx
// ❌ POINTLESS — the 800ms wait is the API's, not React's. Nothing here is a rendering problem.
startTransition(() => { setQuery(q); });   // React Query still takes 800ms

// ✅ FIXED — the right tools for the right problem
// slow network → debounce the trigger + keepPreviousData + a skeleton
// slow render  → useTransition
```

**Mistake 2 — the async transition that silently isn't one**
```tsx
// ❌ BROKEN — after the await, we're out of the transition scope; setResults is urgent
startTransition(async () => {
  const data = await search(q);
  setResults(data);
});

// ✅ FIXED
const data = await search(q);
startTransition(() => setResults(data));
```

**Mistake 3 — putting the urgent update inside the transition too**
```tsx
// ❌ BROKEN — the input itself now lags, which is the exact bug you were trying to fix
startTransition(() => {
  setInputValue(value);       // ← urgent! the user must see their keystroke NOW
  setSearchQuery(value);
});

// ✅ FIXED
setInputValue(value);                                // urgent
startTransition(() => setSearchQuery(value));        // non-urgent
```

**Mistake 4 — replacing content with a spinner on `isPending`**
```tsx
// ❌ Defeats the point — the whole benefit was keeping the old UI on screen
if (isPending) return <Spinner />;

// ✅ FIXED — src/features/products/pages/CatalogPage.tsx:68
<div className={cn('transition-opacity', isDimmed && 'opacity-60')}>{grid}</div>
```

### 9. Performance considerations

- It **costs** something: an interrupted render is **wasted work**, and React may render the low-priority
  tree several times. On a fast render, that overhead is pure loss.
- It only helps if the render is **genuinely expensive** (hundreds of nodes, heavy `useMemo`s). Profile
  first — for a 12-item list it does nothing measurable.
- Combine with `React.memo` on the expensive children, or the interrupted renders re-do all the work
  each time.

### 10. When to use / When NOT to use

**Use it for:** filtering/searching/sorting a large list, tab switches that swap a heavy panel, routing
to a heavy route, any "the input feels laggy while the results re-render" problem.

**Do NOT use it for:** slow APIs (debounce + a cache), small/cheap renders (it is overhead with no
payoff), or the **urgent** part of an interaction — the keystroke, the click, the input value. And do
not use it as a substitute for `React.memo`/virtualisation: it makes a slow render *interruptible*, not
*fast*. If your grid takes 300 ms to render, transitions keep the input responsive but the grid still
takes 300 ms.

---

## 14. useDeferredValue

### 1. Concept

#### 🇬🇧 English
`const deferred = useDeferredValue(value)` returns a **lagging copy** of `value`. On an urgent update
React re-renders immediately with the **old** deferred value, then schedules a **low-priority
re-render** with the new one — interruptible, exactly like a transition.

**Same engine as `useTransition`. Different handle: you wrap a VALUE, not a SETTER.**

#### 🇮🇳 हिंदी
`const deferred = useDeferredValue(value)` उस value की एक **पिछड़ी हुई copy** देता है। Urgent update
आने पर React फ़ौरन **पुरानी** deferred value के साथ re-render करता है, और फिर नई value के साथ एक
**low-priority re-render** schedule करता है — interruptible, बिल्कुल transition जैसा।

**Engine वही `useTransition` वाला है। फ़र्क़ सिर्फ़ handle का: यहाँ आप एक VALUE लपेटते हो, SETTER
नहीं।**

### 2. Why it exists

**🇬🇧** Because you very often **cannot reach the setter**. The value arrives as a **prop** from a
parent you do not control, or from a third-party hook, or from a library's context. `useTransition`
requires you to own the `setState` call. `useDeferredValue` requires only that you own the *place the
value is consumed* — so it works from inside a leaf component.

**🇮🇳** क्योंकि अक्सर आपके हाथ में **setter होता ही नहीं**। Value किसी ऐसे parent से **prop** के रूप
में आती है जो आपका नहीं है, या किसी third-party hook से, या किसी library के context से।
`useTransition` के लिए `setState` call आपका होना चाहिए। `useDeferredValue` के लिए बस वो जगह आपकी होनी
चाहिए **जहाँ value consume हो रही है** — इसलिए ये leaf component के अंदर से भी काम कर जाता है।

### 3. How it works internally

**🇬🇧** On the first render it returns `value` as-is. On an update, it returns the **previous** value
and schedules a low-priority re-render in which it will return the new one. If another urgent update
arrives before that re-render commits, the deferred render is thrown away and restarted with the
newest value — so the deferred value can **skip intermediate values entirely**. Type `l-a-m-p` fast
and the expensive list may only ever render for `lamp`.

**This is why it is not a debounce, and the distinction is a favourite interview question:**

| | `useDeferredValue` | debounce (`setTimeout`) |
|---|---|---|
| Waits for | React to have **spare time** | a **fixed timer** (e.g. 300 ms) |
| On a fast machine | catches up almost immediately | **still waits the full 300 ms** |
| On a slow machine | yields more, lags more | still 300 ms, then blocks the thread anyway |
| Interruptible | **yes** — the render itself can be abandoned | no — once it fires, it renders synchronously |
| Reduces network calls | **no** | **yes** |

So: **debounce to reduce *work you send out* (requests, history entries). Defer to keep *rendering
work* off the critical path.** They solve different problems and are routinely used together — which
is exactly what this project does.

**🇮🇳** पहले render में value जैसी है वैसी ही लौटती है। Update पर वो **पिछली** value लौटाता है और नई
value के साथ एक low-priority re-render schedule कर देता है। अगर उस render के commit होने से पहले कोई
और urgent update आ गया, तो deferred render फेंककर सबसे नई value के साथ दोबारा शुरू होता है — यानी
deferred value **बीच की values पूरी तरह छोड़ भी सकती है**। तेज़ी से `l-a-m-p` टाइप करो, तो महँगी list
शायद सिर्फ़ `lamp` के लिए ही render हो।

**इसीलिए ये debounce नहीं है — और यही interview का पसंदीदा सवाल है:**

| | `useDeferredValue` | debounce (`setTimeout`) |
|---|---|---|
| किसका इंतज़ार | React के पास **फ़ुर्सत** होने का | एक **तय timer** (जैसे 300ms) |
| तेज़ machine पर | लगभग फ़ौरन catch up कर लेता है | **फिर भी पूरे 300ms रुकेगा** |
| Interruptible | **हाँ** — render ही छोड़ा जा सकता है | नहीं — एक बार चला तो synchronously render होगा |
| Network calls घटाता है | **नहीं** | **हाँ** |

यानी: **जो काम बाहर भेजा जा रहा है (requests, history entries) उसे घटाने के लिए debounce। Rendering
के काम को critical path से हटाने के लिए defer।** ये दो अलग problems हैं और अक्सर साथ इस्तेमाल होते
हैं — इस project में ठीक यही हो रहा है।

### 4. Syntax + minimal example

```tsx
const [query, setQuery] = useState('');
const deferredQuery = useDeferredValue(query);
const isStale = query !== deferredQuery;      // derive your own "pending" flag

const results = useMemo(() => expensiveFilter(items, deferredQuery), [items, deferredQuery]);

<input value={query} onChange={(e) => setQuery(e.target.value)} />   {/* instant */}
<div className={isStale ? 'opacity-60' : ''}>{results}</div>          {/* lags, interruptibly */}
```
**The `useMemo` must depend on the DEFERRED value, not the raw one** — otherwise the expensive work
still runs on the urgent render and you have achieved nothing.

### 5. Real-world example (e-commerce)

A live-filtered product list rendered client-side. The `<input>` is bound to `query` so every keystroke
appears instantly; the grid is computed from `deferredQuery`, so React is free to abandon a
half-finished grid render when the next keystroke lands. The user never sees the input stutter.

### 6. How THIS project uses it

**`src/pages/ConceptsPage.tsx:32-50`:**
```tsx
const deferredQuery = useDeferredValue(query);
const isStale = query !== deferredQuery;

const grouped = useMemo(() => {
  const needle = deferredQuery.trim().toLowerCase();
  const matches = patternRegistry.filter(…);
  return matches.reduce(…);
}, [deferredQuery]);          // ← depends on the DEFERRED value. This is the whole trick.
```
and the staleness is surfaced as a dim, not a spinner (`:100`): `isStale && 'opacity-60'`.

The comment at `:25-31` is refreshingly honest, and you should be equally honest in an interview:
*"The list is small, so the filter is cheap and the deferred value here is a teaching device more than
a necessity."* It then states the real distinction: *"Unlike a debounce, nothing is delayed by a fixed
timer: React simply lets the urgent update win the race."*

**The pairing that shows real understanding:** this project uses `useDeferredValue` for a **render**
problem (ConceptsPage) and `useDebounce` for a **network/URL** problem
(`src/features/products/hooks/useProductFilters.ts:216`), and `useTransition` where it **owns the
setter** (`:102`). Three tools, three different problems — being able to say which is which is the
whole point of the question.

### 7. Interview questions

**Basic — "What does `useDeferredValue` do?"**
> Returns a lagging copy of a value. The urgent render uses the old value (so the input stays
> responsive) and React re-renders with the new value at low priority, interruptibly.

**Intermediate — "How is it different from a debounce?"**
> A debounce waits a **fixed time**; `useDeferredValue` waits for React to have **spare time**. On a
> fast machine the deferred value catches up almost immediately, while a 300 ms debounce still waits
> 300 ms. A deferred render is **interruptible** and can skip intermediate values; a debounced callback,
> once it fires, renders synchronously and blocks. And critically: **a debounce reduces network
> requests; `useDeferredValue` does not reduce anything** — it only reprioritises rendering.

**Intermediate — "`useTransition` vs `useDeferredValue`?"**
> Same scheduler. `useTransition` wraps the **setter** (use it when you own the update; gives you
> `isPending`). `useDeferredValue` wraps the **value** (use it when the value comes in as a prop and
> you cannot reach the setter; derive staleness with `value !== deferredValue`).

**Advanced — "I used `useDeferredValue` and nothing got faster. Why?"**
> Almost certainly one of two things. (1) **The expensive work still depends on the raw value** — your
> `useMemo`/child takes `query`, not `deferredQuery`, so it runs on the urgent render anyway. (2) **The
> expensive child is not memoized** — the deferred value is passed down, but the child re-renders on
> every parent render regardless, so React re-does the work during the urgent render. `useDeferredValue`
> + `memo` on the heavy subtree is the complete pattern; either half alone does nothing.

**Advanced — "Does it reduce the number of renders?"**
> No — it usually **increases** them (an urgent render with the old value, then a low-priority render
> with the new one). It improves **perceived** performance by making the urgent render cheap and the
> expensive one interruptible. If you are counting renders, you will conclude it made things worse; if
> you are measuring input latency, you will see the win.

### 8. Common mistakes

**Mistake 1 — deferring the value but not using it**
```tsx
// ❌ BROKEN — the memo still depends on `query`, so the expensive work is still urgent
const deferredQuery = useDeferredValue(query);
const results = useMemo(() => expensiveFilter(items, query), [items, query]);

// ✅ FIXED — src/pages/ConceptsPage.tsx:50
const results = useMemo(() => expensiveFilter(items, deferredQuery), [items, deferredQuery]);
```

**Mistake 2 — the heavy child isn't memoized**
```tsx
// ❌ BROKEN — ProductGrid re-renders on every parent render anyway; deferring achieved nothing
<ProductGrid query={deferredQuery} />

// ✅ FIXED
const ProductGrid = memo(ProductGridImpl);
```

**Mistake 3 — using it to throttle requests**
```tsx
// ❌ BROKEN — a request per keystroke, still. It never delayed anything.
useEffect(() => { fetchResults(deferredQuery); }, [deferredQuery]);

// ✅ FIXED — that is a debounce's job
const debouncedQuery = useDebounce(query, 300);
useEffect(() => { fetchResults(debouncedQuery); }, [debouncedQuery]);
```

**Mistake 4 — deferring a value that is cheap to render**
Overhead (an extra render pass) with zero benefit. Profile first.

### 9. Performance considerations

- Produces **more** renders, not fewer. The win is latency, not throughput.
- **Requires `memo`** on the expensive subtree, or the low-priority render is not actually cheaper.
- Deferring a value whose consumer is cheap is pure overhead.
- Pairs naturally with React Query's `keepPreviousData` — one keeps the *data* on screen, the other
  keeps the *render* off the critical path.

### 10. When to use / When NOT to use

**Use it when:** an expensive, memoized subtree depends on a rapidly-changing value, **and you do not
own the setter** (it is a prop, or comes from a hook you don't control).

**Do NOT use it when:** you own the setter (`useTransition` is clearer and gives you `isPending`); the
consumer is cheap; or your actual problem is **too many requests** — that is `useDebounce`
(`src/hooks/useDebounce.ts`), and no amount of deferring will reduce your API bill.

---

## 15. useSyncExternalStore

### 1. Concept

#### 🇬🇧 English
`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot?)` is the **official, tearing-safe way
to read state that lives OUTSIDE React** — a Redux store, a Zustand store, `localStorage`,
`navigator.onLine`, `window.matchMedia`, a WebSocket connection status, anything with a "subscribe +
read current value" shape.

You will rarely call it directly in application code. You will use it **every day** without knowing:
`useSelector` (react-redux), Zustand, Jotai and Valtio are all built on it.

#### 🇮🇳 हिंदी
`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot?)` वो **official, tearing-safe तरीक़ा**
है जिससे React के **बाहर** रहने वाली state पढ़ी जाती है — Redux store, Zustand store, `localStorage`,
`navigator.onLine`, `window.matchMedia`, WebSocket का connection status — यानी कोई भी ऐसी चीज़ जिसमें
"subscribe करो + मौजूदा value पढ़ो" वाली shape हो।

Application code में आप इसे सीधे शायद ही कभी call करोगे। लेकिन इसे **रोज़** इस्तेमाल करते हो, बिना
जाने: `useSelector` (react-redux), Zustand, Jotai, Valtio — सब इसी पर बने हैं।

### 2. Why it exists — what "tearing" actually is

#### 🇬🇧 English
This is the interview question. Here is the precise answer.

Before concurrent React, rendering was **synchronous and uninterruptible**: React started rendering
the tree and did not stop until it was done. So if 10 components read `store.getState().theme` during
one render, all 10 read it at the **same instant** — the store could not change mid-render, because
nothing else could run.

Concurrent React **can pause a render** (time-slicing, transitions) and let other JavaScript run.
Now consider:

```
t=0ms   React starts rendering. <Header> reads store.cartCount → 3. Renders "3 items".
t=5ms   React YIELDS to the browser (it has been rendering for 5ms).
t=6ms   A WebSocket message arrives → the store updates → cartCount is now 4.
t=7ms   React RESUMES the same render. <CartPage> reads store.cartCount → 4. Renders "4 items".
t=8ms   React commits.
```

**The user now sees "3 items" in the header and "4 items" on the page — in the same frame, from the
same store.** That is **tearing**: a single render pass showing two different versions of the same
external state. It cannot happen with React state (React controls those updates and would restart the
render), but React has **no idea** an external store changed under it.

`useSyncExternalStore` fixes this by forcing the store read to be **synchronous and consistent**:
React calls `getSnapshot()` and, before committing, **re-checks** that the snapshot has not changed.
If it has, React **throws the render away and starts over** with the new value — so every component in
the committed tree sees the same snapshot. Updates from an external store are also **never
deprioritised** into a transition lane; they are always sync. Consistency beats responsiveness here,
which is exactly why the hook has "sync" in its name.

#### 🇮🇳 हिंदी
यही असली interview सवाल है। सटीक जवाब ये रहा।

Concurrent React से पहले rendering **synchronous और uninterruptible** थी: React ने tree render करना
शुरू किया तो ख़त्म करके ही रुका। तो अगर एक render में 10 components ने `store.getState().theme` पढ़ा,
तो दसों ने **एक ही पल** में पढ़ा — बीच में store बदल ही नहीं सकता था, क्योंकि और कोई code चल ही नहीं
सकता था।

Concurrent React **render को बीच में रोक सकता है** (time-slicing, transitions) और दूसरा JavaScript
चलने दे सकता है। अब ये देखो:

```
t=0ms   React render शुरू। <Header> ने store.cartCount पढ़ा → 3. "3 items" render किया।
t=5ms   React ने browser को control लौटा दिया (5ms हो गए थे)।
t=6ms   WebSocket message आया → store update → cartCount अब 4 है।
t=7ms   React ने वही render RESUME किया। <CartPage> ने पढ़ा → 4. "4 items" render किया।
t=8ms   React ने commit कर दिया।
```

**अब user को header में "3 items" और page पर "4 items" दिख रहा है — एक ही frame में, एक ही store
से।** यही **tearing** है: एक ही render pass में एक ही external state के दो अलग versions दिखना। React
state के साथ ये नहीं हो सकता (वो updates React ख़ुद control करता है और render दोबारा शुरू कर देता), पर
React को पता ही नहीं चलता कि नीचे कोई external store बदल गया।

`useSyncExternalStore` इसे ऐसे ठीक करता है कि store का read **synchronous और consistent** हो जाए:
React `getSnapshot()` call करता है और commit से पहले **दोबारा check** करता है कि snapshot बदला तो
नहीं। अगर बदल गया, तो React **render फेंककर नई value के साथ दोबारा शुरू** करता है — ताकि commit हुए
tree के हर component ने एक ही snapshot देखा हो। External store के updates को कभी transition lane में
नीचे नहीं धकेला जाता; वो हमेशा sync रहते हैं। यहाँ consistency, responsiveness से ऊपर है — इसीलिए नाम
में "sync" है।

### 3. How it works internally

**🇬🇧** Three arguments:
- **`subscribe(callback)`** — React calls this once (per changed identity) and you must register
  `callback` with your store and **return an unsubscribe function**. React calls `callback` to be told
  "something changed, re-read".
- **`getSnapshot()`** — returns the **current** value. React calls this during render **and again
  before commit** to detect a change. It **must be cheap** and it **must return a cached, referentially
  stable value** if nothing changed — because React compares snapshots with `Object.is`. Returning a
  new object each call causes an **infinite loop** (`The result of getSnapshot should be cached`).
- **`getServerSnapshot()`** — the value to use during SSR and hydration. Omit it and SSR throws.

**The `subscribe` function must be referentially stable**, or React unsubscribes and resubscribes on
every render. Define it outside the component or wrap it in `useCallback`.

**🇮🇳** तीन arguments:
- **`subscribe(callback)`** — React इसे एक बार call करता है; आपको `callback` को अपने store के साथ
  register करना है और **unsubscribe function return करना है**। "कुछ बदला, दोबारा पढ़ो" बताने के लिए
  React इसी `callback` को चलाता है।
- **`getSnapshot()`** — **मौजूदा** value लौटाओ। React इसे render के दौरान **और commit से ठीक पहले
  दोबारा** call करता है। ये **सस्ता** होना चाहिए और अगर कुछ नहीं बदला तो **वही cached, referentially
  stable value** लौटानी चाहिए — क्योंकि React snapshots को `Object.is` से compare करता है। हर call पर
  नया object लौटाया तो **infinite loop** (`The result of getSnapshot should be cached`)।
- **`getServerSnapshot()`** — SSR/hydration के दौरान इस्तेमाल होने वाली value। न दो तो SSR crash।

**`subscribe` function referentially stable होना चाहिए**, वरना React हर render पर unsubscribe और
resubscribe करेगा। उसे component के बाहर define करो या `useCallback` में लपेटो।

### 4. Syntax + minimal example

```tsx
// A tiny, correct external-store hook: is the browser online?
const subscribe = (callback: () => void) => {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
};

export function useOnlineStatus() {
  return useSyncExternalStore(
    subscribe,                      // stable: defined at module scope ✅
    () => navigator.onLine,         // cheap, returns a boolean (a primitive — always Object.is-stable) ✅
    () => true,                     // server snapshot: assume online during SSR
  );
}
```

### 5. Real-world example (e-commerce)

`useOnlineStatus` above, used to disable "Place order" and show an offline banner at checkout. Also:
cart-count synced across browser tabs via the `storage` event, feature flags pushed over a WebSocket,
and "is the payment SDK loaded yet".

### 6. How THIS project uses it

**Directly, in `src/patterns/hooks-showcase/cartStore.ts` — a store with no React in it at all.**

This is the best thing in the repo for this hook, because it strips the concept to the bone. The store
is **plain TypeScript**: a module-level `state`, a `Set` of listeners, and the two functions the hook's
contract requires.

```tsx
// src/patterns/hooks-showcase/cartStore.ts:44-77
let state: CartStoreState = { items: [], updatedAt: Date.now() };
const listeners = new Set<Listener>();

export const cartStore = {
  /** The `subscribe` half of the contract. MUST return an unsubscribe fn. */
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },

  /**
   * The `getSnapshot` half. Returns the SAME reference until the state actually changes — this
   * is the cached snapshot React requires, not a fresh object per call.
   */
  getSnapshot(): CartStoreState { return state; },

  /** The third, optional arg: SSR/hydration. A module CONSTANT, for the same caching reason. */
  getServerSnapshot(): CartStoreState { return EMPTY_STATE; },

  add(item) { state = { ...state, items: [...state.items, …] }; emit(); },   // replace, never mutate
};
```

And the consumer, `src/patterns/hooks-showcase/ConcurrentHooks.tsx:151-155`:

```tsx
/** Three components below do this INDEPENDENTLY — no props, no context, no provider. */
function useCartSnapshot() {
  return useSyncExternalStore(
    cartStore.subscribe,          // (listener) => unsubscribe
    cartStore.getSnapshot,        // must return a CACHED reference — see cartStore.ts
    cartStore.getServerSnapshot,  // used on the server / during hydration
  );
}
```

**Why this file is worth reading before an interview** (`cartStore.ts:4-10`): *"This is the shape every
state library (Redux, Zustand, Jotai, Valtio) boils down to: some state held outside React, a
`subscribe(listener) => unsubscribe`, and a `getSnapshot()` that returns the current state… once you
have seen this file, 'how does Zustand work?' has an answer."*

Note **why every action does `state = { ...state, … }` and nothing mutates in place** (`:12-26`): if
`getSnapshot` returned a fresh object each call, every `Object.is` comparison would fail → re-render →
`getSnapshot` again → another new object → *"The result of getSnapshot should be cached to avoid an
infinite loop."* The store keeps **one immutable state object** and replaces it only when something
really changes. **That is the single most common way to get this hook wrong.**

The same file also has the **browser-API** case (`ConcurrentHooks.tsx:240-256`), where the caching rule
comes free because the snapshot is a primitive:

```tsx
return useSyncExternalStore(
  subscribe,                 // useCallback'd: an unstable subscribe re-subscribes every render
  () => navigator.onLine,    // a boolean: a primitive, so the "cached reference" rule is free
  () => true,                // server: assume online, so the SSR markup is the optimistic one
);
```

**And it is what you use every day without knowing.** `useSelector` is implemented on top of
`useSyncExternalStore` — that is how react-redux stays tearing-safe under concurrent rendering. So
`src/features/cart/components/CartBadge.tsx:27`:

```tsx
const count = useAppSelector(selectCartCount);
```

...is a `useSyncExternalStore` call underneath: `subscribe` is `store.subscribe`, `getSnapshot` is
`() => selector(store.getState())`. Now the `createSelector` requirement makes sense at a *React* level
and not just a Redux one — `getSnapshot` **must return a referentially stable value when nothing
changed**. That is exactly why `CartBadge.tsx:18-24` warns against:

```tsx
// ❌ a new object on every call ⇒ Object.is fails every time ⇒ re-render on every store update…
//    …and in a raw useSyncExternalStore, an infinite loop.
useAppSelector((s) => ({ count: s.cart.lines.length, total: … }))
```

`src/store/cartSlice.ts:6-14` explains **why the production cart is in Redux** rather than context: a
store gives per-component subscriptions with an `Object.is` bail-out, which is precisely the contract
`useSyncExternalStore` implements. Context has no such bail-out.

Finally, the project's older external-store-shaped hooks — `src/hooks/useMediaQuery.ts`,
`src/hooks/useWindowSize.ts` — are still written with `useState` + `useEffect`. That is a
**legitimate, common choice** (simpler, and this is a client-only SPA), but the honest interview answer
is: *"`useMediaQuery` is the textbook `useSyncExternalStore` case — it has the subscription gap
described in `ConcurrentHooks.tsx:128-131`, and rewriting it would make it tearing-safe and SSR-safe
for free."*

### 7. Interview questions

**Basic — "What is `useSyncExternalStore` for?"**
> Subscribing to state that lives outside React, safely under concurrent rendering. It is what
> `useSelector`, Zustand and Jotai are built on.

**Intermediate — "What is tearing?"**
> Two components in the **same committed render** showing **different values for the same external
> state**, because concurrent React paused mid-render and the store changed while it was paused.
> `useSyncExternalStore` prevents it by re-checking the snapshot before commit and restarting the
> render if it changed.

**Intermediate — "Why can't I just use `useState` + `useEffect` to subscribe to a store?"**
> Three reasons. (1) **Tearing** — the effect subscribes *after* the render, so the render itself read
> a value that may already be stale. (2) **A missed update between render and effect** — the store can
> change in that window and you will never hear about it. (3) **SSR** — there is no clean way to get a
> server snapshot. It mostly works, which is why so much code does it, but it is not *correct*.

**Advanced — "Why does React complain 'The result of getSnapshot should be cached'?"**
> Because `getSnapshot` is returning a **new reference every call** — typically
> `() => ({ a: store.a, b: store.b })` or `() => store.items.filter(…)`. React compares snapshots with
> `Object.is` to decide whether to re-render, so a new object every time means "changed" every time →
> render → getSnapshot → changed → render → **infinite loop**. Fix: return a **primitive**, return the
> **same object reference** the store already holds, or memoize the derivation (`createSelector` /
> `useSyncExternalStoreWithSelector`).

**Advanced — "Why is it 'sync'? Doesn't that hurt concurrency?"**
> Yes, deliberately. External-store updates are **never** rendered at transition priority — React
> cannot safely time-slice a render whose data source can change underneath it. So you trade some
> concurrency for **consistency**. It is the reason a huge Redux state update cannot be made
> interruptible with `startTransition`.

### 8. Common mistakes

**Mistake 1 — an unstable snapshot (the infinite loop)**
```tsx
// ❌ BROKEN — new array every call → Object.is always false → infinite re-render
const items = useSyncExternalStore(subscribe, () => store.getItems().filter((i) => i.active));

// ✅ FIXED — memoize the derivation, or select a primitive
const count = useSyncExternalStore(subscribe, () => store.getActiveCount());   // a number
```

**Mistake 2 — an unstable `subscribe`**
```tsx
// ❌ BROKEN — new function every render → unsubscribe + resubscribe every render
useSyncExternalStore((cb) => store.subscribe(cb), getSnapshot);

// ✅ FIXED — module scope, or useCallback with stable deps
const subscribe = useCallback((cb: () => void) => store.subscribe(cb), []);
```

**Mistake 3 — forgetting `getServerSnapshot`**
```tsx
// ❌ BROKEN under SSR — `window` is not defined on the server
useSyncExternalStore(subscribe, () => window.innerWidth);

// ✅ FIXED
useSyncExternalStore(subscribe, () => window.innerWidth, () => 1024);
```

**Mistake 4 — an expensive `getSnapshot`.** It runs on **every render and again before commit**. Do not
sort a 10 000-item array in it.

### 9. Performance considerations

`getSnapshot` runs very often — keep it O(1). Select the **narrowest** value you need (a `count`, not
the whole `lines` array), so `Object.is` bails out most of the time — which is exactly what
`selectCartCount` at `src/features/cart/components/CartBadge.tsx:27` does. For derived objects, use
`createSelector` (memoized) or `useSyncExternalStoreWithSelector` from `use-sync-external-store/shim`.

### 10. When to use / When NOT to use

**Use it when:** you are **writing a store library**, or wrapping a genuinely external source
(browser APIs, a non-React SDK, a WebSocket, another framework's state) and you care about SSR or
concurrent correctness.

**Do NOT use it for:** React state (obviously); server data (React Query); or as a hand-rolled global
store when Zustand exists and is 1 kB. And do not reach for it when a plain `useState` + `useEffect`
subscription is genuinely sufficient — just be able to say **why** it is sufficient.

---

## 16. useDebugValue

### 1. Concept

#### 🇬🇧 English
`useDebugValue(value, format?)` attaches a **label to a custom hook in React DevTools**. It has zero
effect on behaviour and is **stripped from production builds**. It is a developer-experience hook, and
it only makes sense **inside a custom hook** — using it in a component does nothing useful.

#### 🇮🇳 हिंदी
`useDebugValue(value, format?)` एक **custom hook पर React DevTools में label** लगा देता है। Behaviour
पर इसका कोई असर नहीं, और production build से ये **हट जाता है**। ये developer-experience वाला hook है,
और इसका मतलब सिर्फ़ **custom hook के अंदर** है — component में इस्तेमाल करने का कोई फ़ायदा नहीं।

### 2. Why it exists

**🇬🇧** In DevTools, a component using five custom hooks shows a bare list — `useToggle`, `useFetch`,
`useLocalStorage` — with their raw internal state expanded underneath. `useDebugValue` lets a hook
publish a **summary**: `useToggle: "ON"`, `useFetch: "loading"`, `useAuth: "authenticated (admin)"`.
On a library hook with a lot of internal machinery, this is the difference between a readable panel
and a wall of anonymous `State: …` entries.

**🇮🇳** DevTools में पाँच custom hooks इस्तेमाल करने वाला component बस एक सूखी list दिखाता है —
`useToggle`, `useFetch`, `useLocalStorage` — और नीचे उनका raw internal state। `useDebugValue` hook को
एक **summary** publish करने देता है: `useToggle: "ON"`, `useFetch: "loading"`,
`useAuth: "authenticated (admin)"`. जिस library hook के अंदर बहुत सारी machinery है, वहाँ ये पढ़ने
लायक़ panel और anonymous `State: …` की दीवार — इन दोनों का फ़र्क़ है।

### 3. How it works internally

**🇬🇧** It writes onto the hook's fiber node in a dev-only field that the DevTools extension reads.
In production React it is a **no-op** (an empty function). The optional **second argument is a format
function**, and it is the whole reason the API has two arguments: React only calls it **when the hook
is actually being inspected in DevTools**. So an expensive formatting step
(`useDebugValue(date, (d) => d.toISOString())`) costs nothing unless someone is looking.

**🇮🇳** ये hook के fiber node पर एक dev-only field में लिखता है जिसे DevTools extension पढ़ता है।
Production React में ये **no-op** है (ख़ाली function)। Optional **दूसरा argument एक format function**
है, और यही इस API के दो arguments होने की पूरी वजह है: React उसे तभी call करता है **जब hook को सचमुच
DevTools में inspect किया जा रहा हो**। तो महँगी formatting (`useDebugValue(date, (d) =>
d.toISOString())`) तब तक मुफ़्त है जब तक कोई देख न रहा हो।

### 4. Syntax + 5. Real-world example

```tsx
export function useCart() {
  const lines = useAppSelector(selectCartLines);
  const total = useAppSelector(selectCartTotal);

  // DevTools shows:  useCart: "3 items · ₹4,850"   — instead of two anonymous state entries.
  useDebugValue(
    { count: lines.length, total },
    ({ count, total }) => `${count} items · ₹${total.toLocaleString('en-IN')}`,   // lazy: only when inspected
  );

  return { lines, total };
}
```

### 6. How THIS project uses it

**`src/hooks/index.ts:1-9`** — the barrel file itself demonstrates it:
```tsx
import { useDebugValue } from 'react';
import { useToggle } from './useToggle';

/** Demo custom hook that uses useDebugValue for DevTools labeling */
export function useToggleWithDebug(initial = false) {
  const toggle = useToggle(initial);
  useDebugValue(toggle.value ? 'ON' : 'OFF');
  return toggle;
}
```
It wraps `src/hooks/useToggle.ts` and adds nothing but the DevTools label — which is precisely the
right way to demonstrate a hook that, by design, changes nothing.

### 7. Interview questions

**Basic — "What is `useDebugValue`?"**
> A DevTools label for a custom hook. No runtime effect; stripped in production.

**Intermediate — "Why does it take a second `format` argument?"**
> Because formatting can be expensive, and React only calls `format` **when the hook is actually being
> inspected**. `useDebugValue(bigObject, expensiveSerialise)` costs nothing unless DevTools is open on
> that component.

**Advanced — "When would you actually reach for it?"**
> Almost never in app code — it earns its place in a **shared hooks library**, where a consumer
> debugging `useFetch` or `useControllableState` benefits from a one-line status in the panel instead
> of five anonymous state rows. Being honest that it is niche is a better answer than pretending you
> sprinkle it everywhere.

### 8-10. Mistakes, performance, when to use

**Mistake — calling it in a component:** it does nothing there; DevTools already shows a component's
props and state. **Mistake — doing the expensive formatting eagerly:**
`useDebugValue(JSON.stringify(state))` pays the cost on **every render**, even when nobody is looking;
pass the formatter as the second argument instead.

**Performance:** zero in production. **Use it in:** shared/library custom hooks with non-obvious
internal state. **Do NOT use it in:** components, or one-off app hooks where the state is already
self-explanatory.

---

## 17. useOptimistic (React 19)

### 1. Concept

#### 🇬🇧 English
`const [optimisticState, addOptimistic] = useOptimistic(actualState, updateFn)` lets you show the
**result you expect** from an async action **immediately**, and have React **automatically revert** to
the real state when the action settles — whether it succeeded or failed.

The magic is the auto-revert: you do not write rollback code. React keeps the optimistic value only
for the duration of the pending action/transition, then throws it away and re-renders from
`actualState`.

#### 🇮🇳 हिंदी
`const [optimisticState, addOptimistic] = useOptimistic(actualState, updateFn)` आपको किसी async
action का **अपेक्षित नतीजा फ़ौरन** दिखाने देता है, और action ख़त्म होते ही React **अपने आप असली state
पर वापस** ले आता है — चाहे वो सफल हुआ हो या fail।

असली जादू यही auto-revert है: **rollback का code आपको लिखना ही नहीं पड़ता।** React optimistic value
को सिर्फ़ pending action/transition के दौरान रखता है, फिर उसे फेंककर `actualState` से दोबारा render
कर देता है।

### 2. Why it exists

**🇬🇧** The user clicks "＋" on a cart line. The `PATCH /cart` round-trip takes 400 ms. Without an
optimistic update the quantity sits at `2` for 400 ms and then jumps to `3` — the UI feels broken and
the user clicks again. Hand-rolling this means: keep a shadow copy of the state, apply the change
locally, remember the previous value, and restore it in a `catch` — for every field, in every
component, without ever getting the ordering wrong when two actions overlap. `useOptimistic` makes
that **the framework's problem**.

**🇮🇳** User cart line पर "＋" दबाता है। `PATCH /cart` का round-trip 400ms लेता है। Optimistic update
के बिना quantity 400ms तक `2` पर अटकी रहेगी और फिर अचानक `3` हो जाएगी — UI टूटा हुआ लगता है और user
दोबारा click कर देता है। हाथ से ये करने का मतलब है: state की shadow copy रखो, change locally लगाओ,
पुरानी value याद रखो, और `catch` में वापस restore करो — हर field के लिए, हर component में, और दो
overlapping actions में order कभी ग़लत न हो। `useOptimistic` इस सारी ज़िम्मेदारी को **framework का
सिरदर्द** बना देता है।

### 3. How it works internally

**🇬🇧** `useOptimistic` is tied to **transitions**. `addOptimistic(value)` may only be called inside a
transition or an Action. React stores the optimistic value on the fiber and renders
`updateFn(actualState, value)` **instead of** `actualState` — but **only while the transition is
pending**. When the transition commits (the action resolved and the real state came back — or it
threw), React **discards the optimistic value automatically** and re-renders from `actualState`.

That is why there is no rollback API: **there is nothing to roll back.** The optimistic value never
*became* the state; it was only ever an overlay on the render, scoped to the pending transition.
Multiple `addOptimistic` calls stack — React applies `updateFn` over each in order, so two rapid
quantity bumps both show.

**🇮🇳** `useOptimistic` **transitions** से बंधा है। `addOptimistic(value)` सिर्फ़ transition या Action
के अंदर call हो सकता है। React optimistic value को fiber पर रखता है और `actualState` की **जगह**
`updateFn(actualState, value)` render करता है — लेकिन **सिर्फ़ तब तक जब तक transition pending है**।
Transition commit होते ही (action resolve हुआ और असली state आ गई — या वो fail हो गया), React
**optimistic value अपने आप फेंक देता है** और `actualState` से दोबारा render करता है।

इसीलिए कोई rollback API है ही नहीं: **rollback करने को कुछ है ही नहीं।** Optimistic value कभी state
*बनी* ही नहीं थी; वो सिर्फ़ render पर एक overlay थी, pending transition तक सीमित। कई `addOptimistic`
calls stack हो जाती हैं — React हर एक पर `updateFn` क्रम से लगाता है, तो तेज़ी से दो बार quantity
बढ़ाओ तो दोनों दिखेंगी।

### 4. Syntax + minimal example

```tsx
const [optimisticState, addOptimistic] = useOptimistic<State, Action>(
  actualState,
  (currentState, optimisticAction) => nextState,   // a reducer, essentially
);
```

### 5. Real-world example (e-commerce) — the cart quantity stepper

```tsx
function CartLineItem({ line }: { line: CartLine }) {
  const [isPending, startTransition] = useTransition();

  // The overlay: given the real line and an optimistic quantity, what should we RENDER?
  const [optimisticLine, setOptimisticQty] = useOptimistic(
    line,
    (current, quantity: number) => ({ ...current, quantity }),
  );

  const changeQty = (quantity: number) => {
    startTransition(async () => {
      setOptimisticQty(quantity);          // instant — the stepper shows the new number NOW
      await api.patch(`/cart/${line.productId}`, { quantity });  // 400ms
      // No rollback code. If this throws, React discards the optimistic value and
      // re-renders from `line` — the number snaps back on its own.
    });
  };

  return (
    <QuantityStepper
      value={optimisticLine.quantity}      // ← render the OPTIMISTIC value
      max={line.stock}
      onChange={changeQty}
      disabled={isPending}
    />
  );
}
```
Pair this with a toast on failure (`src/context/ToastContext.tsx`) — the revert alone is silent, and a
silent revert is a confusing UI.

### 6. How THIS project uses it

**`src/patterns/hooks-showcase/React19Hooks.tsx:53-94`** — an optimistic "add to wishlist", with a
toggle that makes the request **fail on demand** so you can watch the rollback happen with your own
eyes. That failure switch is the whole pedagogical point.

```tsx
function WishlistDemo() {
  const [wishlist, setWishlist] = useState<number[]>([]);   // the REAL state (the server's view)

  // `optimisticWishlist` is what we RENDER.
  const [optimisticWishlist, addOptimistic] = useOptimistic(
    wishlist,
    (current: number[], productId: number) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
  );

  // A form ACTION, not an onClick. `<form action={fn}>` is React 19's way of running an async
  // function inside a transition automatically — which is exactly the context `addOptimistic`
  // requires. (The alternative is `startTransition(async () => …)` from an onClick.)
  const toggle = async (formData: FormData) => {
    const productId = Number(formData.get('productId'));

    addOptimistic(productId);                       // 1. Flip it. The UI updates on THIS frame.
    try {
      await saveToWishlist(productId, shouldFail);  // 2. Do the real work (1200ms).
      setWishlist((current) => …);                  // 3. Commit. The optimistic layer is dropped.
    } catch (caught) {
      // 4. Do NOTHING to roll back. The action ends, React discards the optimistic layer, and the
      //    unchanged real state reappears. The heart un-fills by itself.
      setError(caught instanceof Error ? caught.message : 'Something went wrong');
    }
  };
```

Three details in that file that answer three different interview questions:

- **How the pending state is derived** (`:113-116`) — there is no `isPending` flag. The value is "in
  flight" precisely when the optimistic view and the real state **disagree**:
  ```tsx
  const pending = isOptimistic !== isReal;
  ```
- **The transition constraint** (`:43-46`): *"the setter can only be called from inside a TRANSITION (a
  form action, or an explicit `startTransition`). Call it from a bare onClick and React throws 'An
  optimistic state update occurred outside a transition or action'. That is not a nuisance — **it is
  what ties the optimistic value's lifetime to the async work**."*
- **When NOT to be optimistic** (`:48-51`): *"when being wrong is expensive or embarrassing. 'Payment
  accepted', 'Order placed', 'Message sent to 4,000 customers' — do not optimistically render those.
  Optimism is for actions that are cheap to undo and almost never fail: likes, wishlist toggles,
  reordering a list, marking as read."*

**Where the production app deliberately does not need it:** `src/store/cartSlice.ts:5-7` — *"The cart is
CLIENT state: it belongs to the browser until checkout turns it into a server-owned Order."* Dispatching
`addItem` updates Redux **synchronously**, so there is no round-trip to be optimistic about. The place
that *would* qualify is `src/features/orders/hooks/useUpdateOrderStatus.ts`, a genuine server mutation —
and it uses React Query's `useMutation`, whose `onMutate` + `setQueryData` + `onError` rollback is
`useOptimistic` with the rollback written by hand.

**The interview-worthy comparison:**

| | `useOptimistic` | React Query `onMutate` rollback |
|---|---|---|
| Scope | one component's render | the **shared cache** — every component reading that key |
| Rollback | automatic | you write it (`onError` → `setQueryData(previous)`) |
| Needs | a transition / Action | nothing special |
| Best for | forms and Server Actions | server state read in many places |

If the optimistic value must appear in **three** components at once (the badge, the drawer, the cart
page), the **cache** is the right place for it — not one component's `useOptimistic`.

### 7. Interview questions

**Basic — "What is an optimistic update?"**
> Showing the expected result of a mutation immediately, before the server confirms it, and reverting
> if it fails.

**Intermediate — "How does `useOptimistic` know when to revert?"**
> It is scoped to the **transition/Action** that produced it. The optimistic value is an overlay that
> exists only while that transition is pending; when it settles, React discards it and re-renders from
> the real state. **There is no rollback code because nothing was ever committed.**

**Advanced — "`useOptimistic` vs React Query's `onMutate`?"**
> `useOptimistic` is **component-local** and free — perfect for a form or a single control.
> `onMutate` + `setQueryData` writes into the **shared cache**, so every component reading that query
> key sees the optimistic value — necessary when the cart badge, the drawer and the cart page must all
> update together. The trade-off is that you must write the rollback (`onError` → restore the snapshot)
> yourself.

**Advanced — "What happens if the user fires two optimistic updates before the first resolves?"**
> They **stack**: React applies your `updateFn` for each pending optimistic value in order, on top of
> the latest `actualState`. As each transition settles, its overlay is dropped. This is why the reducer
> shape `(state, action) => newState` matters — it must compose.

### 8. Common mistakes

**Mistake 1 — calling `addOptimistic` outside a transition**
```tsx
// ❌ BROKEN — React warns: an optimistic update outside a transition has nothing to revert with
const handleClick = async () => {
  setOptimisticQty(qty + 1);
  await api.patch(…);
};

// ✅ FIXED
const handleClick = () => startTransition(async () => {
  setOptimisticQty(qty + 1);
  await api.patch(…);
});
```

**Mistake 2 — rendering `actualState` instead of the optimistic one**
```tsx
// ❌ BROKEN — you built the overlay and then didn't use it
<QuantityStepper value={line.quantity} />

// ✅ FIXED
<QuantityStepper value={optimisticLine.quantity} />
```

**Mistake 3 — a silent revert**
```tsx
// ❌ CONFUSING — the number snaps back and the user has no idea why
startTransition(async () => { setOptimisticQty(q); await api.patch(…); });

// ✅ FIXED — tell them
startTransition(async () => {
  setOptimisticQty(q);
  try { await api.patch(…); }
  catch { toast('Could not update quantity — please try again.', 'error'); }
});
```

**Mistake 4 — being optimistic about something you cannot predict.** Never fake a value the server
computes (a total that depends on server-side tax rules, an order ID, a stock check). Be optimistic
only about what you already know.

### 9. Performance considerations

Negligible — it is a render-time overlay, no extra network work. The real cost is a **UX** cost: an
optimistic update that fails frequently is worse than no optimistic update, because the UI lies and
then takes it back. Use it where the success rate is high and the failure is recoverable.

### 10. When to use / When NOT to use

**Use it for:** likes/favourites, quantity steppers, adding a comment, toggling a wishlist, marking a
notification read, form submissions — cheap, high-success-rate, easily-reversible mutations.

**Do NOT use it for:** payments, order placement, anything irreversible or legally meaningful. Do not
use it for values the **server** computes. And if the optimistic value must be visible in several
distant components, use the **cache** (React Query `onMutate`) or the **store**, not a local
`useOptimistic`.

---

## 18. useActionState + useFormStatus (React 19)

### 1. Concept

#### 🇬🇧 English
Two hooks that together kill the boilerplate around forms.

**`useActionState(action, initialState)`** → `[state, formAction, isPending]`. You give it an
**action** — an async function `(prevState, formData) => newState` — and it hands back the last
returned state, a function to pass to `<form action={…}>`, and a pending flag. React runs the action
in a **transition** automatically.

**`useFormStatus()`** → `{ pending, data, method, action }`. Called from a component **inside** a
`<form>`, it reports the status of the parent form's submission — **without any prop drilling**. This
is the one that surprises people: a `<SubmitButton>` deep inside the form can disable itself, and the
form does not have to pass it anything.

#### 🇮🇳 हिंदी
दो hooks, जो मिलकर forms का सारा boilerplate ख़त्म कर देते हैं।

**`useActionState(action, initialState)`** → `[state, formAction, isPending]`. आप इसे एक **action**
देते हो — एक async function `(prevState, formData) => newState` — और ये आपको आख़िरी return की गई state,
`<form action={…}>` में डालने वाला function, और एक pending flag देता है। React उस action को अपने आप एक
**transition** में चलाता है।

**`useFormStatus()`** → `{ pending, data, method, action }`. इसे `<form>` के **अंदर** के किसी
component से call करो, और ये parent form के submission का status बता देता है — **बिना किसी prop
drilling के**। यही वो हिस्सा है जो लोगों को चौंकाता है: form में गहरे बैठा `<SubmitButton>` ख़ुद को
disable कर सकता है, और form को उसे कुछ भेजना ही नहीं पड़ता।

### 2. Why they exist

**🇬🇧** Look at what a form needed before: `useState` for values, `useState` for errors, `useState` for
`isSubmitting`, an `onSubmit` with `preventDefault`, a `try/catch/finally`, and prop-drilling
`isSubmitting` down to the submit button. That is five pieces of state and a lot of ceremony for
"submit this and tell me what happened". `useActionState` collapses it into **one action function and
one state value**, and — importantly — it works with the **native `<form>` element and `FormData`**, so
the form still works before hydration and with JavaScript disabled (in an RSC setup).

**🇮🇳** पहले form में क्या-क्या चाहिए था, ज़रा देखो: values के लिए `useState`, errors के लिए
`useState`, `isSubmitting` के लिए `useState`, `preventDefault` वाला `onSubmit`,
`try/catch/finally`, और submit button तक `isSubmitting` का prop drilling। "इसे submit करो और बताओ
क्या हुआ" — इतनी सी बात के लिए पाँच state और ढेर सारा ceremony। `useActionState` इस सबको **एक action
function और एक state value** में समेट देता है, और — ये ज़रूरी है — ये **native `<form>` element और
`FormData`** के साथ काम करता है, तो form hydration से पहले भी और JavaScript बंद होने पर भी चलता है
(RSC setup में)।

### 3. How it works internally

**🇬🇧** `useActionState` wires the returned `formAction` into React's **Actions** machinery. On submit,
React (a) collects the native `FormData`, (b) starts a **transition**, (c) calls
`action(previousState, formData)`, (d) awaits it, and (e) stores the resolved return value as the new
`state`. Because it is a transition, `isPending` is true throughout, the UI stays interactive, and
`useOptimistic` overlays work inside it.

`useFormStatus` reads from a **context that React itself provides** around the form during submission.
That is why it must be called from a component **inside** the `<form>` — calling it in the same
component that renders the `<form>` returns `pending: false` forever, because that component is not
*inside* the form; it *is* the form. This is the #1 bug with this hook.

**🇮🇳** `useActionState` अपने `formAction` को React की **Actions** machinery से जोड़ देता है। Submit पर
React (a) native `FormData` इकट्ठा करता है, (b) एक **transition** शुरू करता है, (c)
`action(previousState, formData)` call करता है, (d) उसे await करता है, और (e) resolve हुई return value
को नई `state` बना देता है। चूँकि ये transition है, पूरे दौरान `isPending` true रहता है, UI interactive
रहता है, और अंदर `useOptimistic` overlays काम करते हैं।

`useFormStatus` उस **context से पढ़ता है जो React ख़ुद** submission के दौरान form के चारों तरफ़ लगाता
है। इसीलिए इसे `<form>` के **अंदर** के component से call करना ज़रूरी है — जिस component ने `<form>`
render किया है, उसी में call करोगे तो हमेशा `pending: false` मिलेगा, क्योंकि वो component form के
*अंदर* नहीं है; वो *ख़ुद* form है। इस hook का सबसे आम bug यही है।

### 4. Syntax

```tsx
const [state, formAction, isPending] = useActionState(action, initialState);
const { pending, data, method, action } = useFormStatus();   // MUST be inside the <form>
```

### 5. Real-world example (e-commerce) — the login form

```tsx
type LoginState = { error: string | null };

function LoginForm() {
  const { login } = useAuth();          // src/context/AuthContext.tsx:220
  const navigate = useNavigate();

  const [state, formAction, isPending] = useActionState<LoginState, FormData>(
    async (_prev, formData) => {
      try {
        await login({
          email: String(formData.get('email')),
          password: String(formData.get('password')),
        });
        navigate('/');
        return { error: null };
      } catch (err) {
        // Return the error as STATE. No setError, no try/catch in the component body.
        return { error: err instanceof ApiError ? err.message : 'Something went wrong.' };
      }
    },
    { error: null },
  );

  return (
    <form action={formAction}>
      <Input name="email" type="email" label="Email" required />
      <Input name="password" type="password" label="Password" required />
      {state.error && <Alert variant="error">{state.error}</Alert>}
      <SubmitButton />          {/* ← knows nothing; reads the form's status itself */}
    </form>
  );
}

// A SEPARATE component, INSIDE the <form>. This is mandatory.
function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" isLoading={pending} disabled={pending}>Sign in</Button>;
}
```

### 6. How THIS project uses it

**`src/patterns/hooks-showcase/React19Hooks.tsx:208-290`** — a newsletter signup that is the whole form
state machine with **zero** `useState`.

The action is a **reducer whose action is a form submission** — and note that it reports failure by
**returning a state object**, never by throwing (`:208-232`):

```tsx
async function signupAction(_previous: SignupState, formData: FormData): Promise<SignupState> {
  const email = String(formData.get('email') ?? '').trim();

  // Validation. Returning a state object is how the action reports failure — no throwing,
  // no setError, no finally block.
  if (!email) return { status: 'error', message: 'Enter an email address.', email };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { status: 'error', message: 'That does not look like a valid email address.', email };

  await new Promise((resolve) => setTimeout(resolve, 1200));

  if (email.endsWith('@example.com'))
    return { status: 'error', message: 'example.com addresses are blocked.', email };
  //                                          ↑ the email is ECHOED BACK, so a validation
  //                                            failure does not wipe the field
  return { status: 'success', message: `Subscribed ${email}.`, email: '' };
}

function NewsletterDemo() {
  const [state, formAction, isPending] = useActionState(signupAction, INITIAL_SIGNUP);
  return <form action={formAction}>…<SubmitButton /><PendingHint /></form>;
}
```

**What it replaces** (`:180-190`): *"Before React 19, every form in every codebase contained the same
four pieces of state — `isSubmitting`, `error`, `success`, `values` — plus a try/catch/finally in the
submit handler that nobody ever got quite right (the `finally` that resets `isSubmitting` even when the
component has unmounted; the error that must be cleared on the NEXT submit but not on re-render; the
double-submit that fires because the button was not disabled fast enough)."* Because the action runs
inside a **transition**, React prevents the double-submit for you.

**`useFormStatus`, and the mechanism people trip over** (`:236-244`):

```tsx
/** A SEPARATE component, because it must be a CHILD of the <form>. */
function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" isLoading={pending} disabled={pending}>
    {pending ? 'Subscribing…' : 'Subscribe'}
  </Button>;
}

/** Also inside the form, so it too can read the status — including the submitted FormData. */
function PendingHint() {
  const { pending, data } = useFormStatus();
  if (!pending) return null;
  return <p><Spinner size="sm" /> Sending {String(data?.get('email') ?? '')}…</p>;
}
```

> *"It must be called from a component that is a CHILD of the form — not from the component that
> RENDERS the form. It reads from context that `<form>` provides, and **a component cannot read the
> context it is itself providing**. So `SubmitButton` is a separate component. **That is not
> boilerplate; it is the mechanism.** The payoff: a submit button that knows it is submitting without a
> single prop being passed to it. Drop it into any form, anywhere, and it just works."*

Note `PendingHint` reads `data` — the in-flight `FormData` — which is how you show *"Sending
you@shop.com…"* without lifting the input's value anywhere.

**Where the production app deliberately does not use them:** the real forms are **controlled**, with
`src/hooks/useForm.ts` (`values`/`errors`/`touched` in `useState`) + Zod schemas at
`src/features/auth/schema/authSchema.ts` and `src/features/checkout/schema/checkoutSchema.ts`, wired up
by `src/features/checkout/hooks/useCheckout.ts`. **The honest interview framing:** `useActionState`
shines in **RSC/Next.js Server Actions**, where the action runs on the server and the form works before
hydration — that progressive-enhancement prize does not exist in a client-only Vite SPA. And a
controlled form buys you **live, per-field validation**, which `FormData` (read only at submit) cannot.
Knowing **when a React 19 API is not the right call** is a stronger signal than using it everywhere.

### 7. Interview questions

**Basic — "What does `useActionState` return?"**
> `[state, formAction, isPending]` — the last value the action returned, the function to hand to
> `<form action={…}>`, and a pending flag.

**Intermediate — "Why must `useFormStatus` be called in a child component?"**
> It reads a context React provides **around the form** during submission. The component that renders
> the `<form>` sits *above* that context, so it always sees `pending: false`. The submit button must be
> its own component inside the form.

**Intermediate — "What's the advantage over `useState` + `onSubmit`?"**
> Less state (no separate `isSubmitting`/`error`), automatic transition semantics, no prop-drilling of
> the pending flag, native `FormData` (so the form degrades gracefully), and it composes with
> `useOptimistic`. The action signature `(prevState, formData) => newState` is a reducer — errors are
> just returned values, not a separate state atom.

**Advanced — "When would you NOT use `useActionState`?"**
> When you need **per-field, real-time validation** (`FormData` is only read at submit), complex
> conditional fields, array/repeatable fields, or deep integration with a schema library across many
> steps — i.e. a multi-step checkout. Then a controlled form (React Hook Form / this project's
> `useForm` + Zod) is better. `useActionState` is at its best with **Server Actions**, where the
> progressive-enhancement story is the real prize; in a client-only SPA that prize does not exist.

**Advanced — "How do `useActionState`, `useOptimistic` and `useTransition` relate?"**
> They are one family. `useActionState` runs its action **inside a transition** (hence `isPending`),
> and `useOptimistic` overlays state **for the duration of that transition**. React 19 calls the whole
> mechanism **Actions**: an async function passed to `startTransition`, `<form action>`, or
> `useActionState`, with pending state, errors and optimistic updates handled by the framework.

### 8. Common mistakes

**Mistake 1 — `useFormStatus` in the wrong component**
```tsx
// ❌ BROKEN — pending is ALWAYS false; this component renders the form, it is not inside it
function LoginForm() {
  const { pending } = useFormStatus();
  return <form action={formAction}><Button disabled={pending}>Sign in</Button></form>;
}

// ✅ FIXED — extract the button
function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>Sign in</Button>;
}
```

**Mistake 2 — throwing instead of returning the error**
```tsx
// ❌ BROKEN — the error escapes to the nearest error boundary and blows up the page
async (_prev, formData) => { await login(…); }   // an ApiError here is unhandled

// ✅ FIXED — errors are STATE. Return them.
async (_prev, formData) => {
  try { await login(…); return { error: null }; }
  catch (err) { return { error: getMessage(err) }; }
}
```

**Mistake 3 — forgetting `name` on the inputs**
```tsx
// ❌ BROKEN — FormData is built from `name` attributes. No name = the field simply is not there.
<input type="email" />

// ✅ FIXED
<input type="email" name="email" />
```

**Mistake 4 — using `onSubmit` and `action` together.** Pick one. `action={formAction}` is the React 19
path and handles `preventDefault` for you.

### 9. Performance considerations

Fewer state atoms and fewer renders than the controlled equivalent — an uncontrolled form does not
re-render on every keystroke at all. The trade-off is that you cannot validate as the user types.

### 10. When to use / When NOT to use

**Use them for:** login/register, newsletter signup, "add a review", contact forms — anything
submit-driven; and **always** in a Server Actions / Next.js App Router setup.

**Do NOT use them for:** forms needing live per-field validation, complex multi-step wizards with
cross-step state (this project's checkout), or dynamic field arrays. Use a controlled form there.

---

## 19. useEffectEvent (experimental)

> ⚠️ **Status: experimental.** Available only on React's `experimental` channel (as
> `experimental_useEffectEvent`), not in the stable 19.2 this project uses. **Do not claim you use it
> in production.** Describing it accurately, and knowing you can implement it by hand today, is the
> point.

### 1. Concept

#### 🇬🇧 English
`useEffectEvent` lets you extract a piece of an effect that should **always see the latest props and
state**, but should **not** be a reactive dependency of that effect. It is React's blessed name for
the **latest-ref pattern**.

The core insight: **not everything an effect reads is something the effect should re-run for.** A
chat-room effect should re-connect when `roomId` changes, but not when the `theme` used by the "you
joined" toast changes. Today the deps array cannot express that distinction — it is all-or-nothing:
either the value is a dep (and re-runs the effect) or it is omitted (and goes stale).

#### 🇮🇳 हिंदी
`useEffectEvent` effect के उस हिस्से को अलग निकालने देता है जिसे **हमेशा latest props और state दिखनी
चाहिए**, लेकिन जो उस effect की **reactive dependency नहीं होना चाहिए**। ये असल में **latest-ref
pattern** को React का official नाम मिल जाना है।

मूल बात: **effect जो कुछ पढ़ता है, ज़रूरी नहीं कि उन सब पर उसे दोबारा चलना भी चाहिए।** Chat-room का
effect `roomId` बदलने पर दोबारा connect होना चाहिए — लेकिन "आप join हुए" वाले toast में इस्तेमाल हो
रही `theme` बदलने पर नहीं। आज की deps array ये फ़र्क़ बता ही नहीं सकती — या तो value dep है (और effect
दोबारा चलेगा), या छोड़ दी गई है (और stale हो जाएगी)। बीच का कोई रास्ता नहीं।

### 2 & 3. Why it exists / how it works

**🇬🇧** The canonical example, straight from the React docs' own reasoning:

```tsx
// ❌ The dilemma, today
function ChatRoom({ roomId, theme }: Props) {
  useEffect(() => {
    const connection = createConnection(roomId);
    connection.on('connected', () => showToast('Connected!', theme));   // reads `theme`
    connection.connect();
    return () => connection.disconnect();
  }, [roomId, theme]);   // ← including `theme` RECONNECTS THE CHAT every time the user flips dark mode
                         // ← omitting it makes the toast use a STALE theme forever
}
```
Neither option is right. `useEffectEvent` gives you a third:

```tsx
// ✅ With useEffectEvent (experimental)
function ChatRoom({ roomId, theme }: Props) {
  const onConnected = useEffectEvent(() => {
    showToast('Connected!', theme);        // always the LATEST theme…
  });

  useEffect(() => {
    const connection = createConnection(roomId);
    connection.on('connected', () => onConnected());
    connection.connect();
    return () => connection.disconnect();
  }, [roomId]);   // …and `onConnected` is NOT a dependency. The linter knows this.
}
```

Mechanically it is the latest-ref pattern: React stores the newest version of the function on the
fiber during the commit phase and returns a **stable identity**, so putting it in deps would be
pointless — and the lint rule is taught to **omit it, and to forbid passing it anywhere except into an
effect** (it must not be called during render or passed to a child, because outside an effect the
"latest value" it reads is not well-defined).

**🇮🇳** ऊपर वाला ही canonical example है। दोनों विकल्प ग़लत हैं: `theme` को dep में डालो तो हर बार
dark mode toggle करने पर **chat दोबारा connect** होगा; हटा दो तो toast में **हमेशा पुरानी theme**
रहेगी। `useEffectEvent` तीसरा रास्ता देता है: function हमेशा latest values पढ़ेगा, लेकिन उसकी identity
**stable** रहेगी, इसलिए वो dependency बनता ही नहीं — और linter इसे जानता है।

अंदर से ये वही latest-ref pattern है: React commit phase में function का सबसे नया version fiber पर रख
देता है और एक stable identity लौटाता है। Lint rule इसे deps से **हटाने** के लिए कहता है, और इसे effect
के अलावा **कहीं और पास करने से मना** करता है (render में call करना या child को pass करना मना है —
effect के बाहर "latest value" का कोई साफ़ मतलब ही नहीं बनता)।

### 4-6. What you do TODAY — and what THIS project does

**You already have it. It is called the latest-ref pattern, and this repo uses it in six places.**

```tsx
// The hand-rolled useEffectEvent, available in every React version:
function useEffectEvent<T extends (...args: never[]) => unknown>(handler: T): T {
  const ref = useRef(handler);
  useIsomorphicLayoutEffect(() => { ref.current = handler; });
  return useCallback(((...args) => ref.current(...args)) as T, []);   // stable identity, fresh body
}
```

This is **exactly** what `src/hooks/useEventListener.ts:73-77` does, and its comment even says so:

> *"This same pattern is what `useInterval`, `useTimeout` and `useDebouncedCallback` in this folder all
> use, and it is what React's own (still unreleased) `useEffectEvent` formalises."*

The full list in this repo: `src/hooks/useEventListener.ts:73`, `src/hooks/useInterval.ts:4`,
`src/hooks/useTimeout.ts:4`, `src/hooks/useDebounce.ts:72`, `src/hooks/useThrottle.ts:63`,
`src/hooks/useKeyPress.ts:33`, `src/hooks/useAsync.ts:63`, `src/components/ui/useDialogA11y.ts:44`.

Note that `useEventListener` writes the ref in a **layout** effect
(`useIsomorphicLayoutEffect`, `:75`) rather than a passive one — the comment at `:33-37` explains why:
layout effects flush before paint, so the ref is fresh even if an event fires between the commit and
the next passive-effect flush.

The **one thing** the hand-rolled version cannot give you is the **lint integration**: ESLint's
`exhaustive-deps` does not know your `useCallback`-with-`[]`-deps is safe, so it will still ask you to
add it to the deps array (harmless — it is stable — but noisy). That is the real value React adds.

### 7. Interview questions

**Advanced — "What problem does `useEffectEvent` solve?"**
> The all-or-nothing deps array. Some values an effect reads should be **reactive** (`roomId` — changing
> it must re-connect) and some should not (`theme` — changing it must not tear down the connection).
> Today you must either include a value (causing unwanted re-runs) or omit it (causing a stale closure).
> `useEffectEvent` extracts the non-reactive part into a function with a **stable identity** that always
> reads the **latest** values.

**Advanced — "Can you implement it today?"**
> Yes — the latest-ref pattern: a ref updated in a layout effect on every render, returned through a
> `useCallback` with `[]` deps. What you cannot replicate is the lint rule's understanding, and the
> restriction that it may only be called from inside an effect.

**Advanced — "What are its restrictions?"**
> It may only be **called from inside an effect**. Not during render, not passed to a child component,
> not called from an event handler. Outside an effect, "the latest value" has no well-defined meaning,
> and passing it around would re-introduce exactly the stale-closure ambiguity it exists to remove.

### 8-10. Mistakes, performance, when to use

**Mistake — using it to silence `exhaustive-deps` in general.** If a value genuinely *should* re-run the
effect (a `roomId`, a `url`, a query key), it is a **dependency** and putting it behind an effect event
is how you ship a stale-data bug with the lint rule's blessing. Effect events are for the parts that are
**not** reactive: analytics pings, toasts, logging, callbacks handed in from the parent.

**Performance:** identical to the latest-ref pattern — it *saves* re-subscriptions, which is a real win
for a listener that would otherwise be re-attached on every render.

**When to use:** the moment you find yourself writing a `// eslint-disable-next-line
react-hooks/exhaustive-deps` because including a callback would re-subscribe a listener. **When NOT to
use:** anywhere outside an effect; and do not put it in production code until it ships in a stable
React — hand-roll the ref instead, exactly as `src/hooks/useEventListener.ts` does.

---

## 20. Cheat sheet

| Hook | One-line purpose | Reach for it when | Do NOT |
|---|---|---|---|
| `useState` | Local state + re-render | Ephemeral UI state | Derived values; server data |
| `useReducer` | State machine, illegal states unrepresentable | Interdependent fields, many transitions | A single boolean |
| `useEffect` | Sync with an **external** system | Subscriptions, timers, DOM, URL | Derived state; event responses; fetching |
| `useLayoutEffect` | Same, but **before paint** | The user would see a flicker | Analytics, fetching, anything non-visual |
| `useInsertionEffect` | Inject `<style>` before layout | You are writing Emotion | Everything else |
| `useRef` | Mutable box that never re-renders | DOM nodes, timers, latest-ref, flags | Anything rendered |
| `useMemo` | Cache a **value** | Expensive compute **or** identity matters | `a + b` |
| `useCallback` | Cache a **function** | `memo`'d child, dep array, context value | A plain `<button onClick>` |
| `useContext` / `use` | Read a provider | Auth, theme, locale, toasts | High-frequency state; server data |
| `useId` | Hydration-safe unique id | `htmlFor`, `aria-*` | React `key`s |
| `useTransition` | Deprioritise an update **you own** | The render blocks the input | Slow APIs |
| `useDeferredValue` | Deprioritise a **value you receive** | Expensive memo'd subtree, no setter | Reducing requests (that's debounce) |
| `useSyncExternalStore` | Tearing-safe external subscription | Writing a store; browser APIs | Redux app code (use `useSelector`) |
| `useDebugValue` | DevTools label | Shared hook libraries | App components |
| `useOptimistic` | Instant UI, auto-revert | Likes, quantity, wishlist | Payments; shared state (use the cache) |
| `useActionState` | Form action → state | Submit-driven forms, Server Actions | Live per-field validation |
| `useFormStatus` | Read the parent form's pending state | A `<SubmitButton>` inside a form | The component that renders the `<form>` |
| `useImperativeHandle` | Custom ref API | `focus()`, `play()`, `scrollTo()` | Anything expressible as a prop |
| `useEffectEvent` 🧪 | Non-reactive effect logic | Latest values without re-subscribing | Production (not stable yet) |

### The three questions that decide almost everything

1. **Can I compute this during render?** → Then it is **not state** and it is **not an effect**.
2. **Does anything compare this by reference?** → Only then does `useMemo`/`useCallback` do anything.
3. **Is this outside React?** → Only then is it an **effect** (or `useSyncExternalStore`).

---

**Next:** [`03-custom-hooks.md`](./03-custom-hooks.md) — building your own, and every hook in
`src/hooks/`.
