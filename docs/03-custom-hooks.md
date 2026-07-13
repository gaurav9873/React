# Custom Hooks — Complete Bilingual Reference (हिंदी + English)

> Companion to [`02-react-hooks.md`](./02-react-hooks.md). Every hook walked through below is **real
> code in this repository**, in `src/hooks/`. Paths and line numbers are verified.

---

## Table of contents

- [1. What makes a function a custom hook](#1-what-makes-a-function-a-custom-hook)
- [2. THE most important property: hooks share LOGIC, not STATE](#2-the-most-important-property-hooks-share-logic-not-state)
- [3. The hooks in this project](#3-the-hooks-in-this-project)
  - [3.1 useEventListener — the handler-in-a-ref trick](#31-useeventlistener--the-handler-in-a-ref-trick)
  - [3.2 useDebounce vs useDebouncedCallback vs useThrottle](#32-usedebounce-vs-usedebouncedcallback-vs-usethrottle)
  - [3.3 useLocalStorage — lazy init, cross-tab sync, and the event that doesn't fire](#33-uselocalstorage--lazy-init-cross-tab-sync-and-the-event-that-doesnt-fire)
  - [3.4 useFetch — AbortController and the race condition](#34-usefetch--abortcontroller-and-the-race-condition)
  - [3.5 useAsync — a state machine for any promise](#35-useasync--a-state-machine-for-any-promise)
  - [3.6 useIntersectionObserver / useOnScreen / useInfiniteScroll](#36-useintersectionobserver--useonscreen--useinfinitescroll)
  - [3.7 usePrevious — render vs commit](#37-useprevious--render-vs-commit)
  - [3.8 useHover — the callback-ref hook](#38-usehover--the-callback-ref-hook)
  - [3.9 useInterval / useTimeout / useIsMounted / useUpdateEffect](#39-useinterval--usetimeout--useismounted--useupdateeffect)
  - [3.10 useIsomorphicLayoutEffect](#310-useisomorphiclayouteffect)
  - [3.11 Feature hooks: useProductFilters, useDialogA11y](#311-feature-hooks-useproductfilters-usedialoga11y)
  - [3.12 useRenderCount and useWhyDidYouUpdate — the debugging hooks](#312-userendercount-and-usewhydidyouupdate--the-debugging-hooks)
- [4. Controlled vs uncontrolled: useControllableState](#4-controlled-vs-uncontrolled-usecontrollablestate)
- [5. Designing a good custom hook API](#5-designing-a-good-custom-hook-api)
- [6. Testing custom hooks with renderHook](#6-testing-custom-hooks-with-renderhook)
- [7. Interview questions](#7-interview-questions)

---

## 1. What makes a function a custom hook

### 🇬🇧 English

A custom hook is **just a JavaScript function**. There is no `React.createHook`, no registration, no
special runtime. Two things — and only two — make it a hook:

1. **Its name starts with `use`.**
2. **It calls at least one other hook** (directly, or via another custom hook).

That is the entire definition. `function useFormatPrice(n: number) { return '₹' + n; }` calls no
hooks, so despite the name it is **not** a hook — it is a utility function, and it should be named
`formatPrice` and live in `src/lib/format.ts` (which is exactly where this project puts it).

**The `use` prefix is a lint convention — but it is a load-bearing one.** React itself does not read
your function's name at runtime; hooks work by call order on the fiber (see
[§1 of the built-ins doc](./02-react-hooks.md#1-the-rules-of-hooks--and-the-reason-for-them)). The
prefix exists so that **static tooling** can do its job:

- `react-hooks/rules-of-hooks` sees `useFoo()` inside an `if` and errors — it knows `useFoo` might
  contain a `useState`, and calling it conditionally would corrupt the fiber's hook linked list. Rename
  it to `getFoo()` and the linter goes silent, and your app breaks in production. **The convention is
  what makes the rule enforceable.**
- `react-hooks/exhaustive-deps` knows that a value returned from a `use*` function might change
  between renders and must be tracked.
- The **React Compiler** uses the prefix to decide what it may and may not memoize.
- React DevTools groups `use*` calls into the "hooks" panel.

So: name it `use*` **if and only if** it calls hooks. Naming a pure function `useX` makes the linter
enforce hook rules on it for no reason; naming a hook `getX` makes the linter *stop* enforcing them
where you actually need it.

### 🇮🇳 हिंदी

Custom hook असल में **सिर्फ़ एक JavaScript function** है। न कोई `React.createHook`, न registration, न
कोई special runtime। इसे hook सिर्फ़ दो चीज़ें बनाती हैं:

1. **इसका नाम `use` से शुरू होता है।**
2. **ये कम-से-कम एक और hook call करता है** (सीधे, या किसी दूसरे custom hook के ज़रिए)।

बस, यही पूरी definition है। `function useFormatPrice(n: number) { return '₹' + n; }` कोई hook call
नहीं करता, तो नाम चाहे जो हो — वो hook **नहीं** है। वो एक utility function है, उसका नाम `formatPrice`
होना चाहिए और उसे `src/lib/format.ts` में रहना चाहिए (इस project में वो ठीक वहीं है)।

**`use` prefix एक lint convention है — लेकिन ये convention काम की है, सजावट नहीं।** React runtime पर
आपके function का नाम पढ़ता ही नहीं; hooks fiber पर call order से चलते हैं
([built-ins doc का §1](./02-react-hooks.md#1-the-rules-of-hooks--and-the-reason-for-them) देखो)।
Prefix इसलिए है ताकि **static tooling** अपना काम कर सके:

- `react-hooks/rules-of-hooks` अगर `useFoo()` को किसी `if` के अंदर देखे तो error देता है — उसे पता है
  कि `useFoo` के अंदर `useState` हो सकता है, और उसे conditionally call करने से fiber की hook linked
  list ख़राब हो जाएगी। नाम बदलकर `getFoo()` कर दो — linter चुप हो जाएगा, और आपकी app production में
  टूटेगी। **यही convention उस rule को लागू करने योग्य बनाती है।**
- `react-hooks/exhaustive-deps` जानता है कि `use*` function से लौटी value renders के बीच बदल सकती है
  और उसे track करना ज़रूरी है।
- **React Compiler** इसी prefix से तय करता है कि क्या memoize करना है, क्या नहीं।
- React DevTools `use*` calls को "hooks" panel में group करता है।

यानी: नाम `use*` तभी रखो **जब वो hooks call करता हो**। Pure function को `useX` कहोगे तो linter बेवजह
उस पर hook rules लगाएगा; और असली hook को `getX` कहोगे तो जहाँ नियम सबसे ज़्यादा ज़रूरी थे, वहीं linter
चुप हो जाएगा।

### Why custom hooks exist at all

**🇬🇧** Before hooks, sharing *stateful logic* meant **wrapping the component** — an HOC
(`withWindowSize(Component)`) or a render prop (`<WindowSize>{(w) => …}</WindowSize>`). Both add a
node to the tree, both collide on prop names, both are painful to type. Five behaviours = five layers
of **wrapper hell**.

A custom hook shares the same logic with **zero** tree nodes, **zero** name collisions, and perfect
TypeScript inference. That is not a small improvement; **it is the reason hooks exist.**

**🇮🇳** Hooks से पहले *stateful logic* share करने का मतलब था **component को wrap करना** — HOC
(`withWindowSize(Component)`) या render prop (`<WindowSize>{(w) => …}</WindowSize>`)। दोनों tree में
एक node जोड़ते हैं, दोनों prop names पर टकराते हैं, दोनों को type करना दर्द है। पाँच behaviours =
पाँच परतों की **wrapper hell**।

Custom hook वही logic **शून्य** tree nodes, **शून्य** name collisions और साफ़ TypeScript inference के
साथ share कर देता है। ये छोटा सुधार नहीं है; **hooks के होने की वजह ही यही है।**

---

## 2. THE most important property: hooks share LOGIC, not STATE

> If you remember one thing from this document, remember this. It is the single most common
> misunderstanding about custom hooks, and it is asked in interviews constantly.

### 🇬🇧 English

**A custom hook is not a singleton. It is not a store. It is not shared state.**

Every component that calls `useToggle()` gets its **own, completely independent** `useState` node on
**its own fiber**. Calling a custom hook is not "connecting to" anything — it is **inlining the
function body into your component**. The hooks inside it become *your component's* hooks, in *your
component's* linked list.

Think of a custom hook as a **recipe, not a shared pot of soup.** Two people following the same recipe
end up with two separate meals.

```tsx
function useCounter(initial = 0) {
  const [count, setCount] = useState(initial);           // ← a NEW state node per calling component
  const increment = useCallback(() => setCount((c) => c + 1), []);
  return { count, increment };
}

function CartBadge() {
  const { count, increment } = useCounter();   // ← state node A, on CartBadge's fiber
  return <button onClick={increment}>{count}</button>;
}

function WishlistBadge() {
  const { count, increment } = useCounter();   // ← state node B, on WishlistBadge's fiber
  return <button onClick={increment}>{count}</button>;
}
```

Click `CartBadge` three times: it shows **3**. `WishlistBadge` still shows **0**. They share the
*code*; they share **nothing else**. Even two instances of the *same* component get separate state —
`<ProductCard>` × 60 in a grid, each with its own `useToggle()` for "show description", all
independent.

**The corollary that catches people out:** if you *want* two components to share the same value,
a custom hook **will not do it**. You need one of:
- **Lift the state up** to a common parent and pass it down;
- **Context** — the hook then *reads* shared state (`useAuth` in `src/context/AuthContext.tsx:220`
  returns the same value everywhere, because the **state lives in the provider**, not in the hook);
- **A store** — `useAppSelector` in `src/store/index.ts:54` reads from the **one** Redux store, so
  `src/features/cart/components/CartBadge.tsx:27` and the cart drawer see the same cart.

Notice the pattern: in **every** one of those, the state lives **outside** the hook, and the hook is
just the *reader*. `useAuth` is a custom hook that shares state — but only because the state is in a
**provider above it**, not because it is a hook.

### 🇮🇳 हिंदी

**Custom hook singleton नहीं है। Store नहीं है। Shared state नहीं है।**

जो भी component `useToggle()` call करता है, उसे **अपनी fiber पर अपना, बिल्कुल अलग** `useState` node
मिलता है। Custom hook call करना किसी चीज़ से "connect होना" नहीं है — ये **उस function के body को आपके
component के अंदर inline कर देना** है। उसके अंदर के hooks *आपके component के* hooks बन जाते हैं, *आपके
component की* linked list में।

Custom hook को **recipe समझो, साझा सूप की देगची नहीं।** एक ही recipe से दो लोग खाना बनाएँगे तो दो अलग
खाने बनेंगे।

```tsx
function useCounter(initial = 0) {
  const [count, setCount] = useState(initial);   // ← हर calling component के लिए नया state node
  const increment = useCallback(() => setCount((c) => c + 1), []);
  return { count, increment };
}

function CartBadge()     { const { count, increment } = useCounter(); /* state node A */ }
function WishlistBadge() { const { count, increment } = useCounter(); /* state node B */ }
```

`CartBadge` पर तीन बार click करो: वो **3** दिखाएगा। `WishlistBadge` अब भी **0** है। दोनों *code* share
करते हैं; उसके अलावा **कुछ नहीं**। यहाँ तक कि *एक ही* component के दो instances को भी अलग state मिलती
है — grid में 60 `<ProductCard>`, हर एक का अपना `useToggle()`, सब स्वतंत्र।

**यहीं लोग फँसते हैं:** अगर आप *चाहते* हो कि दो components एक ही value share करें, तो custom hook से
वो **नहीं होगा**। तब चाहिए:
- **State को ऊपर उठाओ** (lift up) और नीचे props से भेजो;
- **Context** — तब hook shared state *पढ़ता* है (`src/context/AuthContext.tsx:220` का `useAuth` हर जगह
  वही value देता है, क्योंकि **state provider में है**, hook में नहीं);
- **Store** — `src/store/index.ts:54` का `useAppSelector` उसी **एक** Redux store से पढ़ता है, इसलिए
  `src/features/cart/components/CartBadge.tsx:27` और cart drawer को एक ही cart दिखता है।

Pattern पकड़ो: इन **तीनों** में state hook के **बाहर** रहती है, और hook सिर्फ़ *पढ़ने वाला* है।
`useAuth` एक ऐसा custom hook है जो state share करता है — लेकिन सिर्फ़ इसलिए कि state **उसके ऊपर बैठे
provider** में है, इसलिए नहीं कि वो hook है।

### Demonstrate it (this is a real interview exercise)

```tsx
// Q: Click the first button 3 times. What does each show?
function App() {
  return (
    <>
      <Toggle label="A" />   {/* independent */}
      <Toggle label="B" />   {/* independent */}
    </>
  );
}
function Toggle({ label }: { label: string }) {
  const { value, toggle } = useToggle();   // src/hooks/useToggle.ts
  return <button onClick={toggle}>{label}: {String(value)}</button>;
}
// A: A flips, B does not move. Two calls, two state nodes, zero shared state.
```

**Making it shared — the three fixes, in order of cost:**

```tsx
// 1. Lift it up — cheapest, always try this first
function App() {
  const toggle = useToggle();
  return <><Toggle {...toggle} label="A" /><Toggle {...toggle} label="B" /></>;
}

// 2. Context — when the consumers are far apart (src/context/ThemeContext.tsx)
const ctx = useTheme();   // same value everywhere, because the state is in the provider

// 3. A store — when many components read SLICES and you cannot afford to re-render them all
const count = useAppSelector(selectCartCount);   // src/features/cart/components/CartBadge.tsx:27
```

---

## 3. The hooks in this project

`src/hooks/index.ts` is the barrel, and it re-exports everything — including `useAsync`,
`useControllableState`, `useHover`, `useKeyPress`, `useOnScreen`, `useRenderCount`, `useUpdateEffect`
and `useWhyDidYouUpdate`. It also defines `useToggleWithDebug` (`:11-15`) as a live demo of
`useDebugValue`.

Read the comment at the bottom of that file (`:52-58`) before you add anything to the folder:

> *"NOT ADDED, on purpose: `useClickAway`. It is the exact same hook as `useOnClickOutside` (which
> already exists above) under a different name… Shipping both would be two names for one behaviour, and
> the day someone fixes a bug in one of them is the day they diverge. If you prefer the name, rename the
> file; do not duplicate it."*

That is a good instinct to be able to articulate: **a hooks folder rots by accretion**, and the first
duplicate is where it starts.

---

### 3.1 useEventListener — the handler-in-a-ref trick

📄 **`src/hooks/useEventListener.ts`**

> **This is the most instructive hook in the folder**, and its own header comment says so. If you
> understand this one hook completely, you understand stale closures, re-subscription, the latest-ref
> pattern, and why `useEffectEvent` is being added to React. Interviewers love it.

#### 🇬🇧 English — the problem

Almost every caller passes an **inline arrow**:

```tsx
useEventListener('scroll', () => setY(window.scrollY));
```

That arrow is a **brand-new function object on every render**. So a naive implementation has two
options, and **both are wrong**:

**(a) Put `handler` in the effect's deps.**
```tsx
useEffect(() => {
  window.addEventListener(eventName, handler);
  return () => window.removeEventListener(eventName, handler);
}, [eventName, handler]);   // ← handler is new every render
```
The effect re-runs **on every render**: `removeEventListener` + `addEventListener`, every single time.
For a scroll listener that fires 60×/second and calls `setState`, that is **a re-subscription per
frame**. It is *correct* but wasteful — and it silently breaks anything that cares about listener
identity or ordering.

**(b) Leave `handler` OUT of the deps.**
```tsx
}, [eventName]);   // ← the "fix" that isn't
```
Now the effect subscribes once — but the listener it registered **closed over the FIRST render's
`handler`**, which closed over the first render's props and state. It will read those values
**forever**. This is the **stale closure**, and it is the single most common React bug in
event/timer/subscription code.

#### 🇮🇳 हिंदी — problem

लगभग हर caller **inline arrow** पास करता है, और वो arrow **हर render पर एक बिल्कुल नया function
object** होता है। तो naive implementation के पास दो ही रास्ते हैं, और **दोनों ग़लत हैं**:

**(a) `handler` को effect की deps में डाल दो।** तो effect **हर render पर** दोबारा चलेगा:
`removeEventListener` + `addEventListener`, हर बार। जो scroll listener 60 बार प्रति सेकंड चलता है और
`setState` करता है, उसके लिए ये **हर frame पर एक re-subscription** है। *सही* तो है, पर फ़िज़ूल — और
जहाँ listener की identity या order मायने रखती है, वहाँ चुपचाप टूट जाता है।

**(b) `handler` को deps से हटा दो।** अब subscription एक बार होगी — लेकिन जो listener register हुआ है,
उसने **पहले render का `handler`** पकड़ रखा है, जिसने पहले render की props और state पकड़ रखी थीं। वो
**हमेशा** वही पुरानी values पढ़ेगा। यही **stale closure** है — event/timer/subscription code का सबसे
आम React bug।

#### The fix — the "latest ref" pattern

```tsx
// src/hooks/useEventListener.ts:73-107 (condensed)
export function useEventListener(eventName, handler, element?, options?) {
  const savedHandler = useRef(handler);

  // Refreshed on EVERY render — so the ref always holds the newest closure.
  // A LAYOUT effect, not a passive one: layout effects flush before paint, so the ref is
  // fresh even if an event fires between the commit and the next passive-effect flush.
  useIsomorphicLayoutEffect(() => {
    savedHandler.current = handler;
  }, [handler]);

  // `options` is usually an inline object literal (`{ passive: true }`) — a new reference every
  // render — so it is SERIALISED for the dep array rather than compared by identity. Without this
  // the effect would re-subscribe every render for exactly the reason the whole hook exists to avoid.
  const optionsKey = JSON.stringify(options ?? null);

  useEffect(() => {
    const target = /* … resolve ref | node | window … */;
    if (!target?.addEventListener) return;

    // The listener is a STABLE wrapper that reads the LATEST handler out of the ref.
    const listener: EventListener = (event) => savedHandler.current(event as never);

    target.addEventListener(eventName, listener, opts);
    return () => target.removeEventListener(eventName, listener, opts);
  }, [eventName, element, optionsKey]);   // ← `handler` is NOT here. Deliberately.
}
```

**The result: ONE `addEventListener` per element/event (no churn), and ALWAYS the latest handler (no
stale closure).** You get both halves, instead of choosing between them.

#### Interview questions

**"Why is `handler` not in the dependency array? Isn't that the exact bug `exhaustive-deps` warns
about?"**
> Normally yes — but here the effect **does not close over `handler` at all**. It closes over
> `savedHandler`, which is a **ref**, and a ref's identity is stable for the component's lifetime. The
> listener reads `savedHandler.current` **at event time**, not at subscribe time, so it always sees the
> newest handler. Nothing is stale, so nothing needs to be a dependency. The lint rule is satisfied
> because `savedHandler` is a ref, not because we lied to it.

**"Why write the ref in a *layout* effect rather than a passive one?"**
> Passive effects flush **after paint**, asynchronously. There is a window between the commit and that
> flush in which an event could fire and read a **one-render-stale** handler. Layout effects flush
> **before paint**, closing that window. (`src/hooks/useEventListener.ts:75`, via
> `useIsomorphicLayoutEffect` so it does not warn under SSR.)

**"Why `JSON.stringify(options)` instead of just `[options]`?"**
> Because callers pass `{ passive: true }` inline — a **new object every render** — so `Object.is` would
> report "changed" every render and the effect would re-subscribe every render, which is precisely the
> bug the whole hook exists to prevent. Serialising it compares by *value*. The same trick appears at
> `src/hooks/useIntersectionObserver.ts:42` for an inline `threshold: [0, 0.5, 1]` array and at
> `src/hooks/useFetch.ts:73` for `RequestInit`. (The honest caveat: `JSON.stringify` is not free and
> cannot serialise functions — it works here because these option objects are small and plain.)

**"Is this hook `useEffectEvent`?"**
> Yes, hand-rolled. React's (still experimental) `useEffectEvent` formalises exactly this pattern; the
> only thing it adds that the ref cannot is **lint integration**. The header comment at `:33-37` says
> as much.

#### Common mistakes

```tsx
// ❌ BROKEN — re-subscribes a scroll listener on every render, 60×/s
useEffect(() => {
  const onScroll = () => setY(window.scrollY);
  window.addEventListener('scroll', onScroll);
  return () => window.removeEventListener('scroll', onScroll);
});   // ← no deps array at all

// ❌ BROKEN — stale closure: `query` is frozen at its first value forever
useEffect(() => {
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter') search(query); };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}, []);

// ✅ FIXED — one subscription, always-fresh handler
useEventListener('keydown', (e) => { if (e.key === 'Enter') search(query); });
```

---

### 3.2 useDebounce vs useDebouncedCallback vs useThrottle

📄 **`src/hooks/useDebounce.ts`**, **`src/hooks/useThrottle.ts`**

> The canonical answer, because it gets asked **every single time**.

#### 🇬🇧 English — debounce vs throttle

- **DEBOUNCE: "wait until the user STOPS."** Every new event **resets the timer**; the callback fires
  once, `delay` ms after the **last** event. Canonical case: **search-as-you-type**. You do not want a
  request per keystroke — you want one request once they pause.

- **THROTTLE: "at most once every N ms, no matter what."** The callback keeps firing on a **fixed
  cadence** while events keep coming. Canonical case: **scroll / resize / mousemove**. You need to keep
  reacting *during* the gesture, and a debounce would give you **nothing at all** until the user
  stopped moving.

**Rule of thumb:** if dropping the intermediate events is fine → **debounce**. If you must keep
reacting *during* the burst → **throttle**.

Or, put the way that lands in an interview: *"Debouncing a scroll handler means nothing renders until
the user STOPS scrolling. Throttling a search box means you fire a request for `l`, `la`, `lam` as
well as `lamp`."* (`src/features/products/hooks/useProductFilters.ts:202-213`.)

#### 🇮🇳 हिंदी — debounce बनाम throttle

- **DEBOUNCE: "जब तक user रुक न जाए, इंतज़ार करो।"** हर नया event **timer reset** कर देता है; callback
  सिर्फ़ एक बार चलता है — **आख़िरी** event के `delay` ms बाद। Canonical case:
  **search-as-you-type**. हर keystroke पर request नहीं चाहिए — एक request चाहिए, जब user रुक जाए।

- **THROTTLE: "चाहे कुछ भी हो, हर N ms में ज़्यादा-से-ज़्यादा एक बार।"** Events आते रहें तो callback एक
  **तय rफ़्तार** से चलता रहता है। Canonical case: **scroll / resize / mousemove**. यहाँ आपको gesture
  के *दौरान* react करते रहना है — debounce लगाओगे तो user के रुकने तक **कुछ भी नहीं** मिलेगा।

**नियम:** बीच के events छोड़ देना ठीक है → **debounce**। Burst के *दौरान* भी react करना ज़रूरी है →
**throttle**।

Interview में यूँ कहो: *"Scroll handler को debounce करोगे तो जब तक user स्क्रॉल करना बंद न करे, कुछ
render ही नहीं होगा। और search box को throttle करोगे तो `lamp` के साथ-साथ `l`, `la`, `lam` की भी
request चली जाएगी।"*

#### VALUE debouncing vs FUNCTION debouncing

The second half of the question, and this project ships both:

- **`useDebounce(value, delay)`** lags a piece of **state**. Use it when the debounced thing is an
  input to render/effects: `const q = useDebounce(search, 300)`, then fetch on `q`.
- **`useDebouncedCallback(fn, delay)`** debounces an **action**. Use it when there is no value to lag —
  autosave, an analytics ping, a "does this SKU exist?" call fired from a change handler.

```tsx
// src/hooks/useDebounce.ts:26-44 — the value version. Note what makes it work.
export function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);

    // The cleanup IS the mechanism, not a tidy-up afterthought. It runs before EVERY re-run of
    // the effect, so a new keystroke (new `value`) cancels the pending timer from the previous
    // one — that "reset the clock" behaviour is precisely what debouncing IS. It also runs on
    // unmount, which is what stops `setDebounced` firing into a dead component.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
```

**That comment is the whole interview answer.** The debounce is not implemented *despite* the cleanup;
the debounce **is** the cleanup. `delay` is in the deps deliberately, so a caller who changes the delay
gets it applied on the next value instead of silently keeping a stale timer alive.

#### The function version — two details separate correct from broken

```tsx
// src/hooks/useDebounce.ts:68-115 (condensed)
export function useDebouncedCallback<Args extends unknown[]>(callback, delay) {
  const callbackRef = useRef(callback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingArgsRef = useRef<Args | null>(null);

  // 1. The LATEST CALLBACK lives in a ref.
  //    If we closed over `callback` directly, the returned function would have to be re-created
  //    whenever the callback's identity changed — which, for the inline arrow that 95% of callers
  //    pass, is EVERY RENDER. Re-creating it resets the timer, so THE DEBOUNCE WOULD NEVER FIRE.
  //    Ref ⇒ stable returned function + always-fresh callback. (Same trick as useEventListener.)
  useEffect(() => { callbackRef.current = callback; }, [callback]);

  const cancel = useCallback(() => { /* clear the timer, drop pending args */ }, []);
  const flush  = useCallback(() => { /* run the pending invocation NOW */ }, []);

  // 2. TIMERS ARE CLEARED ON UNMOUNT. Otherwise the callback fires into a component that no
  //    longer exists — the classic "state update on an unmounted component" leak.
  useEffect(() => cancel, [cancel]);

  const debounced = useCallback((...args: Args) => {
    pendingArgsRef.current = args;
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { /* … */ callbackRef.current(...args); }, delay);
  }, [delay]);

  // Object.assign hangs cancel/flush off the same function object, matching the lodash.debounce
  // API people already expect. The identity only changes when `delay` does.
  return Object.assign(debounced, { cancel, flush });
}
```

`cancel` (the user pressed Escape / navigated away) and `flush` (run it **now** — on blur, or when the
form is submitted early) are what turn a toy debounce into a usable one. Reach for `flush` on blur:
otherwise a user who types and immediately clicks "Save" loses the last 300 ms of input.

#### useThrottle — the trailing edge is the bug interviewers look for

```tsx
// src/hooks/useThrottle.ts:16-47
export function useThrottle<T>(value: T, interval: number): T {
  const [throttled, setThrottled] = useState(value);

  // A ref, not state: it must survive renders but must never cause one. That is exactly the
  // "instance variable" role of useRef, as opposed to its "DOM handle" role.
  const lastRan = useRef(Date.now());

  useEffect(() => {
    const elapsed = Date.now() - lastRan.current;

    if (elapsed >= interval) {              // LEADING edge: pass the first value straight through
      lastRan.current = Date.now();
      setThrottled(value);
      return;
    }

    // TRAILING edge: the LAST value of a burst is NOT dropped — it is scheduled for the moment
    // the current window closes. A leading-edge-only throttle loses that final value, which for a
    // scroll handler means the UI freezes a few hundred pixels from where the user actually
    // stopped. THAT is the bug interviewers look for.
    const timer = setTimeout(() => { lastRan.current = Date.now(); setThrottled(value); },
                             interval - elapsed);
    return () => clearTimeout(timer);
  }, [value, interval]);

  return throttled;
}
```

Without the cleanup, *"the throttle quietly degrades into 'fire for every value, just late'"* — a
superseded trailing-edge timer must be cancelled.

#### How THIS project uses them

**`src/features/products/hooks/useProductFilters.ts:216`:**
```tsx
const [qInput, setQInput] = useState(urlQ);
const debouncedQ = useDebounce(qInput, SEARCH_DEBOUNCE_MS);   // 300ms
```
And the reasoning at `:191-200` is worth memorising — **why debounce the URL write and not the fetch?**

> *"Because the URL write is what has the expensive downstream consequences, and debouncing at the
> source means every consumer of the URL gets the benefit for free: one history/URL mutation instead of
> one per character; one React Query key instead of one per character (each of which would otherwise be
> a real cache entry, a real request, and a real gc'd object); one grid re-render instead of one per
> character. Debouncing inside the fetch layer only fixes the network. The URL would still churn, the
> key would still churn, and the grid would still re-render on every keystroke. **Fix it at the highest
> layer where the problem exists.**"*

That is a senior answer. The junior answer is "debounce the API call".

Note also the **three-tool split** in this one hook: `useDebounce` for the **network/URL** problem
(`:216`), `useTransition` for the **render** problem (`:102`), and — over in
`src/pages/ConceptsPage.tsx:32` — `useDeferredValue` where the setter is not owned. Three different
problems, three different tools.

#### Common mistakes

```tsx
// ❌ BROKEN — a new debounced function on every render ⇒ a new timer on every render ⇒ IT NEVER FIRES
const search = debounce((q: string) => fetchResults(q), 300);   // lodash, called during render

// ❌ ALSO BROKEN — useCallback does not help; `query` in the deps re-creates it per keystroke anyway
const search = useCallback(debounce((q) => fetchResults(q), 300), [query]);

// ✅ FIXED — src/hooks/useDebounce.ts
const search = useDebouncedCallback((q: string) => fetchResults(q), 300);

// ✅ ALSO FIXED — debounce the VALUE and react to it
const debouncedQuery = useDebounce(query, 300);
useEffect(() => { fetchResults(debouncedQuery); }, [debouncedQuery]);
```

```tsx
// ❌ BROKEN — debouncing a scroll handler: nothing happens until the user STOPS scrolling.
//    The sticky header never appears mid-scroll, which is the only time it is needed.
useDebouncedCallback(() => setScrolled(window.scrollY > 100), 200);

// ✅ FIXED — you need to react DURING the burst → throttle
useThrottledCallback(() => setScrolled(window.scrollY > 100), 100);
```

```tsx
// ❌ BROKEN — no cleanup: the timer fires into an unmounted component
useEffect(() => { setTimeout(() => setValue(v), 300); }, [v]);

// ✅ FIXED — cleanup cancels the superseded timer (this is what makes it a debounce at all)
useEffect(() => {
  const t = setTimeout(() => setValue(v), 300);
  return () => clearTimeout(t);
}, [v]);
```

---

### 3.3 useLocalStorage — lazy init, cross-tab sync, and the event that doesn't fire

📄 **`src/hooks/useLocalStorage.ts`**

#### 🇬🇧 English — the `storage` event gotcha (the part interviewers actually probe)

The browser's `storage` event fires in every **OTHER** tab of the same origin — **but NOT in the tab
that made the change.**

That is by design, not a bug: the tab that called `setItem` already knows what it just wrote, so the
spec does not bother telling it. The consequence is subtle and bites hard: **`storage` alone cannot
keep two components in the SAME tab in sync on the same key.** Tab A's cart badge and tab A's cart
drawer would drift apart, while tab B's stayed perfectly in sync. A bug that only reproduces when you
*don't* have two tabs open is a bug that takes an afternoon to find.

**The fix:** dispatch your own `CustomEvent` alongside `setItem`, and listen for **both**. `storage`
covers other tabs; the custom event covers this one.

#### 🇮🇳 हिंदी — `storage` event का असली पेच

Browser का `storage` event उसी origin के **बाक़ी सारे tabs** में fire होता है — **लेकिन उस tab में
नहीं जिसने change किया।**

ये bug नहीं, design है: जिस tab ने `setItem` किया, उसे तो पहले से पता है कि उसने क्या लिखा — spec उसे
बताने की ज़हमत नहीं उठाता। नतीजा बारीक है और गहरा चुभता है: **अकेला `storage` event एक ही tab के दो
components को एक key पर sync नहीं रख सकता।** Tab A का cart badge और tab A का cart drawer अलग-अलग हो
जाएँगे, जबकि tab B में सब ठीक दिखेगा। जो bug दो tab खोलने पर *ठीक* हो जाता हो और एक tab में टूटता हो
— उसे ढूँढ़ने में पूरी दोपहर जाती है।

**हल:** `setItem` के साथ-साथ अपना ख़ुद का `CustomEvent` dispatch करो, और **दोनों** सुनो। `storage`
दूसरे tabs संभालेगा; custom event ये वाला tab।

```tsx
// src/hooks/useLocalStorage.ts:6 and :102-119
const LOCAL_STORAGE_EVENT = 'app:local-storage';

useEffect(() => {
  const sync = (event: Event) => {
    // storage events for OTHER keys, and our custom event for other keys, are noise.
    if (event instanceof StorageEvent && event.key !== null && event.key !== key) return;
    if (event instanceof CustomEvent && event.detail !== key) return;
    setStored(readFromStorage(key, initialRef.current));
  };

  window.addEventListener('storage', sync);              // cross-TAB (fired by the browser)
  window.addEventListener(LOCAL_STORAGE_EVENT, sync);    // same-TAB  (fired by us, in setValue)

  return () => {
    window.removeEventListener('storage', sync);
    window.removeEventListener(LOCAL_STORAGE_EVENT, sync);
  };
}, [key]);
```

#### The other four decisions in this file, each worth explaining

**1. Lazy init (`:55`) — not optional here.**
```tsx
const [stored, setStored] = useState<T>(() => readFromStorage(key, initialRef.current));
```
> *"Passing `readFromStorage(...)` directly would hit localStorage — a synchronous, blocking,
> main-thread disk read — on EVERY render and then throw the result away. Passing the function means
> React calls it exactly once, on mount."*

**2. `try/catch` around the read (`:16-29`) — two distinct failures, both survivable.**
```tsx
try {
  const raw = window.localStorage.getItem(key);
  if (raw === null) return fallback;
  return JSON.parse(raw) as T;
} catch {
  //  1. The stored string is not valid JSON — someone wrote a raw string under this key in a
  //     previous version of the app, or a browser extension stomped on it. JSON.parse throws,
  //     and an unhandled throw HERE happens DURING RENDER → white screen.
  //  2. localStorage access itself throws — Safari private mode historically did, and it still
  //     throws in sandboxed iframes and when a user blocks site data.
  // Either way: fall back, do not crash. A preference is not worth a broken app.
  return fallback;
}
```

**3. `QuotaExceededError` on write (`:66-75`).** localStorage caps at ~5 MB per origin and it is a
**shared budget** — a big analytics blob written by another part of the app can push you over. React
state still updates (the UI stays correct for this session); we just fail to persist. *"Swallowing this
silently in production is defensible; swallowing it silently in development is how you ship a 'my cart
never saves' bug"* — hence the `import.meta.env.DEV` warn.

**4. The initial value in a ref (`:49`).** `useLocalStorage('draft', { name: '' })` passes an **inline
object literal — a new reference every render**. Without the ref, that would invalidate every
`useCallback` below and re-subscribe the listeners on every render.

**5. The SSR guard (`:9-14`).** On the server `window` does not exist, so it returns the fallback —
which means the server render and the **first** client render agree, avoiding a hydration mismatch. The
persisted value then arrives on the **second** client render. *That is unavoidable, and it is the reason
"persisted theme flashes" is a real problem that gets solved with a blocking inline script, not with
this hook.* (Compare `src/context/ThemeContext.tsx:66`, which uses `useLayoutEffect` to avoid the flash
within a single client render.)

#### Interview questions

**"Why doesn't the `storage` event fire in the tab that wrote the value?"**
> By spec — the writing tab already knows. It means `storage` alone cannot sync two components in the
> same tab, so a correct hook dispatches its own `CustomEvent` and listens for both.

**"What can go wrong reading from localStorage?"**
> `JSON.parse` throws on corrupt data (and throwing during render = white screen); `localStorage` access
> itself throws in Safari private mode, sandboxed iframes, and when site data is blocked. Both need a
> `try/catch` with a fallback. And writes throw `QuotaExceededError` at ~5 MB.

**"Why not just `useState(localStorage.getItem(key))`?"**
> Three bugs in one line: it runs a **blocking disk read on every render**; it does not `JSON.parse`
> (so you get `"true"` not `true`); and it will throw on the server, or on corrupt data, taking the app
> down with it.

---

### 3.4 useFetch — AbortController and the race condition

📄 **`src/hooks/useFetch.ts`**

> This hook is the answer to *"write a data-fetching hook from scratch"* — the thing an interviewer asks
> you to build so they can see whether you know about the **two bugs** it exists to fix. Read the header
> comment; it is the model answer.

#### 🇬🇧 English — the race condition, precisely

> The user types **"a"**, then **"ab"**. Two requests go out. The "a" request hits a cold cache and takes
> **800 ms**; the "ab" request hits a warm one and takes **60 ms**. The responses arrive in the order
> **ab → a**. Without protection, the **last response to arrive wins**, so the user sees results for
> **"a"** while **"ab"** is in the box.
>
> **This is not theoretical: it is the single most common bug in hand-rolled search.**

**TWO defences are used below, and you want to be able to name both:**

1. **`controller.abort()` in the effect cleanup** — the previous request is cancelled the moment a new
   one starts, so it never resolves at all.
2. **A monotonically increasing `requestId`** — belt and braces. Even if a response somehow lands after
   abort (an abort is **not instantaneous**, and non-fetch transports may not support it at all), we
   compare its id against the latest and drop stale ones.

#### 🇮🇳 हिंदी — race condition, ठीक-ठीक

> User "a" टाइप करता है, फिर "ab"। दो requests निकलती हैं। "a" वाली ठंडे cache पर जाती है और **800ms**
> लेती है; "ab" वाली गर्म cache से **60ms** में लौट आती है। Responses आते हैं इस क्रम में: **ab → a**।
> बिना बचाव के, **जो response आख़िर में आया वही जीतता है** — यानी box में "ab" लिखा है और नतीजे "a" के
> दिख रहे हैं।
>
> **ये theoretical नहीं है: हाथ से लिखे गए search का सबसे आम bug यही है।**

**नीचे दो बचाव इस्तेमाल हुए हैं, और दोनों के नाम आने चाहिए:**

1. **effect cleanup में `controller.abort()`** — नई request शुरू होते ही पुरानी cancel, तो वो resolve
   होती ही नहीं।
2. **लगातार बढ़ता `requestId`** — दोहरी सुरक्षा। अगर abort के बावजूद कोई response आ भी गया (abort
   **तत्काल नहीं** होता, और fetch के अलावा कुछ transports abort support ही नहीं करते), तो हम उसका id
   latest से मिलाकर पुराने को गिरा देते हैं।

```tsx
// src/hooks/useFetch.ts:66-124 (condensed)
const [nonce, setNonce] = useState(0);
const latestRequestId = useRef(0);          // a ref: bumping it must not cause a render

useEffect(() => {
  if (url === null) { setState({ data: null, loading: false, error: null }); return; }

  const requestId = ++latestRequestId.current;
  const controller = new AbortController();

  setState((prev) => ({ ...prev, loading: true, error: null }));

  (async () => {
    try {
      const response = await fetch(url, { ...parsedInit, signal: controller.signal });

      // fetch does NOT reject on 4xx/5xx — only on a network failure. Forgetting this is why so
      // many hand-rolled hooks happily set `data` to an HTML error page.
      if (!response.ok) throw new Error(`Request failed: ${response.status} ${response.statusText}`);

      const data = (await response.json()) as T;

      // Stale-response guard: a newer request has already been issued, so this answer is for a
      // question nobody is asking any more. Drop it.
      if (requestId !== latestRequestId.current) return;

      setState({ data, loading: false, error: null });
    } catch (error) {
      // An abort is not a failure — it is us cancelling on purpose. Surfacing it as an error would
      // flash "Something went wrong" every time the user types another character.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (requestId !== latestRequestId.current) return;
      setState({ data: null, loading: false, error: /* … */ });
    }
  })();

  return () => controller.abort();
}, [url, initKey, nonce]);
```

**Three details that separate a real answer from a memorised one:**
- **`fetch` does not reject on 4xx/5xx.** It only rejects on a *network* failure. `if (!response.ok)
  throw` is mandatory, and its absence is why so many hand-rolled hooks set `data` to an HTML error page.
- **An `AbortError` is not an error.** Surfacing it would flash "Something went wrong" on every keystroke.
- **`loading` starts `true` when there is a url** (`:62`), so the first paint is a skeleton, not an empty
  state that flickers into content.

#### The most important part: know why you would NOT use it

The header comment (`:36-53`) lists what React Query gives you that this does not, and *"being honest
about this in an interview is the difference between 'I can write a hook' and 'I know why I would not'"*:

- **Request deduplication** — ten components asking for the same key issue **one** request. Here, ten
  components = **ten fetches**.
- **A shared, keyed cache** — navigating back to a product shows it instantly. Here, every mount
  refetches from zero and the user stares at a spinner they have already seen.
- **Background refetch + `staleTime`** — serve cache instantly, revalidate quietly on focus / reconnect /
  interval.
- **Retries with exponential backoff**, and the judgement not to retry a 404.
- **Mutations** with optimistic updates, rollback, and cache invalidation.
- **Pagination / infinite queries** that keep previous data instead of flashing a spinner.
- **Devtools** — you can *see* the cache, which changes how you debug.

**So this file exists to be READ and explained. Production code in `src/features/**` uses
`@tanstack/react-query`** — see `src/features/products/hooks/useProducts.ts`, whose `keepPreviousData`
comment (`:9-18`) explains why the grid does not flash skeletons on every keystroke.

#### Common mistakes

```tsx
// ❌ BROKEN — race condition: a slow response for "a" overwrites the fast one for "ab"
useEffect(() => {
  fetch(`/api/search?q=${q}`).then(r => r.json()).then(setResults);
}, [q]);

// ✅ MINIMUM FIX — an ignore flag (cleanup runs BEFORE the next effect)
useEffect(() => {
  let ignore = false;
  fetch(`/api/search?q=${q}`).then(r => r.json()).then(d => { if (!ignore) setResults(d); });
  return () => { ignore = true; };
}, [q]);

// ✅ BETTER — actually cancel the request, don't just ignore it
useEffect(() => {
  const c = new AbortController();
  fetch(`/api/search?q=${q}`, { signal: c.signal })
    .then(r => r.json()).then(setResults)
    .catch(e => { if (e.name !== 'AbortError') setError(e); });
  return () => c.abort();
}, [q]);

// ✅ PRODUCTION — src/features/products/hooks/useProducts.ts
const { data } = useQuery({ queryKey: keys.products.list(q), queryFn: fetchProducts });
```

---

### 3.5 useAsync — a state machine for any promise

📄 **`src/hooks/useAsync.ts`**

#### The discriminated union — "make illegal states unrepresentable"

```tsx
// src/hooks/useAsync.ts:14-18
export type AsyncState<T, E = Error> =
  | { status: 'idle';    data: null; error: null }
  | { status: 'pending'; data: null; error: null }
  | { status: 'success'; data: T;    error: null }
  | { status: 'error';   data: null; error: E };
```

**🇬🇧** With `{ status, data, error }` as loose optional fields, `{ status: 'error', data: [...] }` is
**representable** — and sooner or later an out-of-order response produces exactly that, and you render a
success UI next to an error banner. A union makes the impossible states **unrepresentable**: TypeScript
will not let you read `state.data` until you have narrowed `state.status` to `'success'`.

**🇮🇳** अगर `{ status, data, error }` ढीले-ढाले optional fields हों, तो
`{ status: 'error', data: [...] }` **बन सकता है** — और कभी न कभी कोई out-of-order response ठीक यही बना
देगा, और आप error banner के बग़ल में success UI render कर रहे होंगे। Union इन असंभव states को
**बनने ही नहीं देता**: जब तक आप `state.status` को `'success'` तक narrow नहीं करते, TypeScript आपको
`state.data` पढ़ने ही नहीं देगा।

This is the same argument as `useReducer` in `src/context/AuthContext.tsx:14-26` — and it is the answer
interviewers are listening for when they ask *"when would you pick `useReducer` over `useState`?"*

#### The two correctness details

```tsx
// src/hooks/useAsync.ts:75-96
const execute = useCallback(async (...args: Args) => {
  const callId = ++callIdRef.current;
  setState({ status: 'pending', data: null, error: null });

  try {
    const data = await asyncFnRef.current(...args);

    // 1. UNMOUNT CANCELLATION — a promise cannot be un-awaited, so a `mountedRef` guard is the
    //    only way to stop a resolved promise writing into a component that no longer exists.
    //    (An AbortController is better where the API supports it — see useFetch — but useAsync
    //    accepts an ARBITRARY promise, and an arbitrary promise is not abortable.)
    // 2. STALE-RESULT REJECTION — click "Place order" twice quickly and the first (slower)
    //    response must not overwrite the second. Same race as useFetch, same fix.
    if (!mountedRef.current || callId !== callIdRef.current) return;

    setState({ status: 'success', data, error: null });
    return data;
  } catch (error) {
    if (!mountedRef.current || callId !== callIdRef.current) return;
    setState({ status: 'error', data: null, error: /* … */ });
    // Deliberately NOT re-thrown. The error is already in state, and an unhandled rejection from
    // a fire-and-forget `execute()` in an onClick would otherwise blow up the console.
    return undefined;
  }
}, []);
```

Note `reset()` at `:98-103` **bumps the call id** — *"so a late response cannot resurrect a state the
user just dismissed."* That is a detail almost nobody gets right on a whiteboard.

**When to use:** one-shot imperative async work that is **not** a cacheable server read — submitting an
order, uploading an avatar, calling `navigator.share`. **When NOT to:** GET-style server state. That is
`useQuery`.

---

### 3.6 useIntersectionObserver / useOnScreen / useInfiniteScroll

📄 **`src/hooks/useIntersectionObserver.ts`**, **`src/hooks/useOnScreen.ts`**,
**`src/hooks/useInfiniteScroll.ts`**

#### 🇬🇧 English — why it beats a scroll listener

A `scroll` + `getBoundingClientRect()` approach runs **your JavaScript on the main thread for every
scroll event** and calls a **layout-forcing API** each time — `getBoundingClientRect()` forces the
browser to synchronously recalculate layout, and doing that inside a scroll handler is textbook
**layout thrashing**.

`IntersectionObserver` is computed **off the main thread** by the browser's compositor and delivers
**batched, throttled** callbacks. For a product grid with 60 lazy images, that is the difference between
a smooth scroll and a janky one. It also handles cases a scroll listener silently gets wrong: an element
inside a scrollable container, an element revealed by a CSS transform, an element in an iframe.

#### 🇮🇳 हिंदी — ये scroll listener से बेहतर क्यों है

`scroll` + `getBoundingClientRect()` वाला तरीक़ा **हर scroll event पर आपका JavaScript main thread पर**
चलाता है, और हर बार एक **layout-forcing API** call करता है — `getBoundingClientRect()` browser को
synchronously layout दोबारा calculate करने पर मजबूर करता है, और scroll handler के अंदर ऐसा करना
पाठ्यपुस्तक वाली **layout thrashing** है।

`IntersectionObserver` browser का compositor **main thread से बाहर** compute करता है और
**batched, throttled** callbacks देता है। 60 lazy images वाले product grid पर ये smooth scroll और
अटकते scroll का फ़र्क़ है। और ये वो केस भी सही संभालता है जहाँ scroll listener चुपचाप ग़लत हो जाता है:
scrollable container के अंदर का element, CSS transform से दिखने वाला element, iframe का element।

#### `freezeOnceVisible` — the design decision worth explaining

```tsx
// src/hooks/useIntersectionObserver.ts:4-12
/**
 * Once the element has been seen, stop observing and keep reporting "visible" forever.
 *
 * This is what you want for lazy-loaded images, "animate in on scroll", and impression tracking:
 * the answer to "has this been seen?" is MONOTONIC — it can go false→true but never back — so
 * continuing to observe just burns callbacks and, worse, would re-trigger an entry animation every
 * time the user scrolls the element off and back on.
 */
```

And the cleanup is **not optional** (`:69-73`):
> *"An IntersectionObserver holds a strong reference to the observed node and to this closure; leaving it
> alive keeps a detached DOM subtree (and everything the callback closes over) out of the reach of GC. On
> a list page that mounts/unmounts hundreds of cards, that leak is measurable within a minute."*

Note the `thresholdKey = JSON.stringify(threshold)` at `:42` — `threshold` is very often passed as an
inline array (`[0, 0.5, 1]`), a new reference every render, which would tear down and rebuild the
observer on **every render**. Same class of fix as `useEventListener`'s `optionsKey`.

#### Composition — the argument FOR custom hooks, in two lines

```tsx
// src/hooks/useOnScreen.ts:24-30
export function useOnScreen(ref, options = {}): boolean {
  const entry = useIntersectionObserver(ref, options);
  return entry?.isIntersecting ?? false;
}
```
> *"The full hook hands back the raw `IntersectionObserverEntry`… 90% of call sites only ever ask
> `entry?.isIntersecting`, and a hook whose return value has to be `?.`-ed at every call site is a hook
> with the wrong shape. So this exists purely to give that dominant case a clean API. That is
> composition, and it is the argument FOR custom hooks generally: **the primitive stays general, and a
> two-line wrapper makes the common case pleasant.** Building the wrapper as a second, duplicated
> IntersectionObserver implementation would be the mistake."*

`src/hooks/useInfiniteScroll.ts` composes it again, for the sentinel-element pattern: put an empty `<div>`
after the last product card, observe it, and fetch the next page when it scrolls into view.

---

### 3.7 usePrevious — render vs commit

📄 **`src/hooks/usePrevious.ts`**

```tsx
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => { ref.current = value; }, [value]);
  return ref.current;    // returned BEFORE the effect runs → this is the last COMMIT's value
}
```

**🇬🇧** The ordering is the whole hook:
1. React **renders**. `usePrevious` runs and **returns `ref.current`** — which still holds whatever was
   written during the **last commit**. That is the "previous" value.
2. React **commits** to the DOM.
3. **Then** the effect runs and overwrites `ref.current` with the current value, ready to be returned as
   "previous" on the next render.

It **must** be a ref, not state, because of **circularity**: writing the previous value into state would
schedule a render, which would write it again, forever.

And note the precision in the comment: it is the **previous COMMIT, not the previous render**. Under
StrictMode and concurrent rendering React may render a component twice (or throw a render away) without
committing. The effect only runs on commit, so `usePrevious` is **not fooled by discarded renders**.

**🇮🇳** पूरा hook इसी क्रम पर टिका है:
1. React **render** करता है। `usePrevious` चलता है और **`ref.current` लौटा देता है** — जिसमें अब भी वही
   पड़ा है जो **पिछले commit** में लिखा गया था। यही "previous" value है।
2. React DOM पर **commit** करता है।
3. **उसके बाद** effect चलता है और `ref.current` में current value लिख देता है — अगले render में
   "previous" के तौर पर लौटने के लिए तैयार।

ये **ref ही होना चाहिए**, state नहीं — **circularity** की वजह से: previous value को state में लिखोगे तो
render schedule होगा, जो उसे दोबारा लिखेगा, और ये अनंत चलेगा।

और comment की बारीक़ी पकड़ो: ये **पिछला COMMIT है, पिछला render नहीं**। StrictMode और concurrent
rendering में React किसी component को दो बार render कर सकता है (या render फेंक सकता है) बिना commit किए।
Effect सिर्फ़ commit पर चलता है, इसलिए `usePrevious` **फेंके गए renders से धोखा नहीं खाता**।

**When to use:** detecting a transition ("the price just dropped", "the user just went from 0 to 3
items"), animating a delta, debugging a re-render.
**When NOT to:** as a substitute for deriving state properly. *"If you find yourself comparing previous
props to decide whether to reset state, the idiomatic answer is usually a `key` on the component
instead."*

---

### 3.8 useHover — the callback-ref hook

📄 **`src/hooks/useHover.ts`**

This hook exists in the folder mainly to demonstrate **why a callback ref beats `useRef` + `useEffect`**:

> - **`useRef` + `useEffect(..., [])`** subscribes once, after the first commit. If the element is
>   **conditionally rendered and only appears later**, `ref.current` was `null` when the effect ran and the
>   listeners are **never attached**. The instinctive fix — putting `ref.current` in the dep array — does
>   **nothing**, because mutating a ref does not re-run anything and does not re-render.
> - **A callback ref** is invoked **by React** with the node the instant it attaches, and with `null` the
>   instant it detaches. It is therefore **impossible to miss a node**, however conditionally it is
>   rendered.

Two more details in there worth stealing:

**`mouseenter`/`mouseleave`, not `mouseover`/`mouseout`.** The latter pair **bubbles**, so moving the
pointer onto a button *inside* the card fires an "out" followed by a fresh "over" — and the hover state
**flickers on every internal boundary**.

**Reset on the `null` call:**
```tsx
if (node === null) {
  // The node went away (item unmounted while hovered). `mouseleave` will never arrive, so
  // reset here or the state is stuck at `true` forever.
  setIsHovered(false);
  return;
}
```

**Accessibility (`:24-26`):** *"hover is not an interaction a keyboard or touch user has. Anything
revealed only on hover must also be reachable on focus (`focus-within`), and it must never be the only
route to an action."* Say this in an interview and you will stand out.

---

### 3.9 useInterval / useTimeout / useIsMounted / useUpdateEffect

📄 `src/hooks/useInterval.ts`, `src/hooks/useTimeout.ts`, `src/hooks/useIsMounted.ts`,
`src/hooks/useUpdateEffect.ts`

**`useInterval` — Dan Abramov's classic, in 11 lines:**
```tsx
export function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback);
  savedCallback.current = callback;              // latest-ref: always the freshest closure

  useEffect(() => {
    if (delay === null) return;                  // null = PAUSE. A number = run.
    const id = setInterval(() => savedCallback.current(), delay);
    return () => clearInterval(id);
  }, [delay]);                                   // only the delay re-creates the interval
}
```
The two things being tested: (1) the **latest-ref pattern**, so the interval body is never stale without
re-creating the interval on every render; (2) `delay: number | null` as the **pause** mechanism — a
declarative API for an imperative primitive. Naively:
```tsx
// ❌ BROKEN — logs 0 forever, and the counter freezes at 1
useEffect(() => {
  const id = setInterval(() => setCount(count + 1), 1000);   // `count` frozen at its first value
  return () => clearInterval(id);
}, []);
```

**`useIsMounted`** returns a **ref**, not a boolean — deliberately. Returning a boolean would mean the
value is captured at render time and goes stale inside an async callback, which is the exact thing it
exists to prevent. It is used by `useAsync` (`src/hooks/useAsync.ts:58`) to avoid setting state after
unmount. *(Modern caveat: React 18 removed the "state update on unmounted component" warning, and the
better fix is usually cancellation — `AbortController` — not a mounted flag. Know both.)*

**`useUpdateEffect`** — `useEffect` that skips the first run. Read `:13-26`, because the file argues
**against itself**, and that self-awareness is exactly what a senior answer sounds like:

> *"WHY REACHING FOR IT IS OFTEN A SMELL — say this part out loud in an interview: if you need an effect
> to **not** run on mount, the effect is usually not reacting to data — it is reacting to an **EVENT**
> ("the user changed the category"). The idiomatic fix is to do the work in the **event handler** where
> the change originated, not in an effect that watches for the change after the fact. `useEffect` is for
> SYNCHRONISING with an external system; 'do X when the user does Y' is just… **Y's handler**."*

And: *"it interacts badly with StrictMode's double-invoke and with any future remount-preserving-state
feature: the 'first' run is a fuzzier concept than it looks."*

---

### 3.10 useIsomorphicLayoutEffect

📄 **`src/hooks/useIsomorphicLayoutEffect.ts`**

```tsx
export const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;
```

**🇬🇧** `useLayoutEffect` **cannot run on the server** — there is no DOM and no paint; `renderToString`
produces HTML in one pass and never commits. React warns:
> *"useLayoutEffect does nothing on the server, because its effect cannot be encoded into the renderer's
> output format."*

**The warning is telling you something real:** any DOM measurement you do in a layout effect is **missing
from the server-rendered HTML**, so the markup the user first sees may differ from what the client
produces (a tooltip positioned at 0,0 until hydration, for example).

**What this hook actually does:** it **silences the warning** by swapping in `useEffect` on the server. It
does **NOT fix** the underlying "I cannot measure the DOM on the server" problem. Use it for the very
common case of a *library* hook using a layout effect for a purely client-side concern (attaching a
listener, syncing a ref — exactly what `src/hooks/useEventListener.ts:75` does).

**When NOT to use it:** *"as a way to make a warning go away without understanding it. If your layout
effect produces visual output that must be right on first paint, the honest fixes are to render a
sensible default server-side, or to not render the thing until mounted."*

**🇮🇳** `useLayoutEffect` **server पर चल ही नहीं सकता** — वहाँ न DOM है, न paint; `renderToString` एक ही
pass में HTML बनाता है और कभी commit नहीं करता। React warning देता है, और वो **warning कुछ असली बता रहा
है**: layout effect में की गई कोई भी DOM measurement server-rendered HTML में **होगी ही नहीं**, इसलिए
user को पहली बार जो markup दिखेगा वो client के बनाए markup से अलग हो सकता है।

**ये hook असल में करता क्या है:** server पर `useEffect` लगाकर **warning चुप करा देता है**। ये उस असली
problem को **ठीक नहीं करता** कि "server पर DOM measure नहीं हो सकता"। इसे तब इस्तेमाल करो जब कोई
*library* hook layout effect को सिर्फ़ client-side काम (listener लगाना, ref sync करना) के लिए इस्तेमाल कर
रहा हो।

*"This app is client-rendered (Vite SPA), so the `typeof window` check never actually flips — but every
hook library ships this, and being able to explain it is the point."* (`:29-30`.)

---

### 3.11 Feature hooks: useProductFilters, useDialogA11y

Not everything belongs in `src/hooks/`. **Generic** hooks live there; **feature** hooks live with their
feature. That co-location is itself an architectural decision worth defending in an interview.

#### `src/features/products/hooks/useProductFilters.ts` — "the URL is the state"

This is the most sophisticated hook in the repo and a complete interview topic on its own. Its thesis
(`:7-41`): **there is no `useState<Filters>` here, and that is the entire point.**

Four reasons, and the fourth is the real engineering one:
1. **Shareability** — `/catalog?q=lamp&category=lighting&sort=price_asc` **is** the state. Paste it into
   Slack, bookmark it, send it to support. With `useState`, the link is `/catalog` and the state is gone.
2. **Back/forward actually work** — filtering is a navigation in the user's mental model. With URL state,
   **the browser's history stack IS the undo stack**. With `useState`, Back leaves the catalogue
   entirely — the single most-complained-about bug in filter UIs.
3. **Refresh/restore survives** — F5, or a mobile browser evicting and restoring the tab.
4. **ONE source of truth** — *"The URL has to be updated anyway (see 1-3). If component state ALSO
   exists, you now own two copies of the same truth and have to keep them in sync, which is where the
   `useEffect(() => setFilters(parseUrl(search)), [search])` anti-pattern is born: an extra render on
   every change, a frame of stale UI, and an infinite-loop bug the first time someone also writes the
   reverse effect."*

And it names the **cost**, which is what makes it a senior take rather than a slogan: *"the URL is a
stringly-typed, untrusted store. Anyone can hand-edit `?minRating=banana`. So every read goes through a
parser that validates and falls back — never `Number(param)` straight into the query."* (`parseNumber`,
`parseSort` at `:64-73`.)

It also contains the **one legitimate `useState`** (`:215`, the raw search text — a controlled input must
feel instant), the **render-phase state adjustment** (`:240-244`, React's documented "derive state from
props" escape hatch, which avoids painting a stale frame), and the **page-reset invariant** (`:132-140`):
> *"THE PAGE-RESET BUG: you are on page 7 of 9. You tick a filter that narrows the result set to 2 pages.
> The URL still says `page=7`, the server dutifully returns an empty slice, and the user sees 'No products
> found' for a filter that matches 20 items. Every filter mutation MUST reset `page` to 1."*

Encoding that invariant in **one funnel function** (`update`, `:141`) so it **cannot be forgotten at a
call site** is the kind of design decision interviews are actually trying to find.

#### `src/components/ui/useDialogA11y.ts` — sharing behaviour, not markup

Modal and Drawer differ only in **how they look**. Everything that makes them *correct* — Escape, the
focus trap, focus restoration, the scroll lock — is **identical**, *"and identical code that gets
copy-pasted is code where one copy quietly rots."* One hook, consumed by both.

The details worth knowing (every one of them is an interview question in an a11y-aware shop):
- **Focus restoration** (`:104-118`) — *"the single most common modal bug."* When the dialog unmounts, the
  focused element goes with it and the browser resets focus to `<body>` — so the keyboard user who
  pressed "Edit address" halfway down a long checkout page is **silently teleported to the top of the
  document**. Nothing on screen tells them this happened.
- **The focus trap** (`:149-163`) — `aria-modal="true"` tells a **screen reader** to ignore the rest of the
  page, but it does **nothing whatsoever to the browser's Tab order**. A sighted keyboard user would Tab
  straight out of the dialog and into the page behind the backdrop, where they can click things they
  cannot see. **The only fix is to wrap the cycle by hand.**
- **Capture-phase listener** (`:166-168`) — so a child that stops propagation of `keydown` (a combobox
  eating Escape to close its own popup) cannot break the dialog's Escape handling.
- **`offsetParent === null`** to filter out focusables inside a `display:none` branch (`:21-27`) —
  otherwise the Tab cycle appears to "stick".

---

### 3.12 useRenderCount and useWhyDidYouUpdate — the debugging hooks

📄 **`src/hooks/useRenderCount.ts`**, **`src/hooks/useWhyDidYouUpdate.ts`**

> These two are the answer to *"how do you actually find and fix an unnecessary re-render?"* — a
> question that separates people who have **read** about `React.memo` from people who have **debugged**
> it. Learn them together: one **proves** there is a problem, the other **names** the culprit.

#### `useRenderCount` — the instrument that makes the Performance Lab honest

```tsx
// src/hooks/useRenderCount.ts:25-29 — the entire hook
export function useRenderCount(): number {
  const count = useRef(0);
  count.current += 1;
  return count.current;
}
```

**🇬🇧** Four lines, three interview answers.

- **Why a ref and not state** (`:10-13`): *"incrementing state during render would schedule another
  render, which would increment it again — an **infinite loop**. A ref is mutable storage that survives
  renders WITHOUT causing one, so it can **observe the render cycle without disturbing it**."* That
  sentence — *"a ref is React's escape hatch out of the render cycle"* — is the cleanest one-line
  definition of `useRef` in the whole repo.
- **Why it matters** (`:6-8`): *"A demo that **claims** `React.memo` prevented a re-render is worthless;
  a demo that shows the number sitting at **1** while the sibling climbs to **47** is a **proof**."*
- **The StrictMode caveat, which an interviewer will absolutely ask about** (`:15-19`): in development,
  StrictMode renders every component **twice** to smoke out impure renders, so this counter increments
  by **2** per real update in dev and by **1** in production. It does not break the demos — *"both the
  memoized and non-memoized column are doubled equally, so the **CONTRAST** is still exactly right"* —
  but you must know **why the number is not the one you expected**.
- **The honest disclaimer** (`:21-23`): mutating a ref during render is *technically* a side effect in a
  render function. It is tolerated here because it is dev-only instrumentation. **Do not copy the
  pattern into production logic.**

**🇮🇳** चार लाइनें, तीन interview जवाब।

- **Ref क्यों, state क्यों नहीं:** render के दौरान state increment करोगे तो एक और render schedule होगा,
  जो उसे फिर increment करेगा — **infinite loop**। Ref ऐसी mutable storage है जो renders के बीच बचती है
  पर render **कराती नहीं** — इसलिए वो render cycle को **बिगाड़े बिना उसे देख** सकती है।
- **ये ज़रूरी क्यों है:** जो demo *दावा* करे कि `React.memo` ने re-render रोका, वो बेकार है; जो demo
  दिखाए कि एक number **1** पर टिका है और बग़ल वाला **47** तक चढ़ गया — वो **सबूत** है।
- **StrictMode वाला पेच (interviewer ज़रूर पूछेगा):** development में StrictMode हर component दो बार
  render करता है, तो dev में ये counter हर असली update पर **2** बढ़ता है और production में **1**। Demos
  इससे टूटते नहीं (दोनों columns बराबर दोगुने होते हैं, तो **फ़र्क़** वही रहता है) — पर आपको पता होना
  चाहिए कि number अपेक्षा से अलग **क्यों** है।

**Where this project uses it:** `src/patterns/hooks-showcase/MemoCallbackLayout.tsx:13`,
`src/patterns/hooks-showcase/ConcurrentHooks.tsx:160,178`,
`src/patterns/hooks-showcase/StateAndEffect.tsx:185`, and
`src/patterns/controlled-uncontrolled/ControlledUncontrolledDemo.tsx:14,77`. Every performance claim in
the Concepts Lab is rendered on screen as a number, which is exactly how a performance claim should be
made.

#### `useWhyDidYouUpdate` — which prop changed, and did it change by VALUE or by REFERENCE?

**🇬🇧 THIS IS THE ANSWER TO "how do you find unnecessary re-renders?"** (`useWhyDidYouUpdate.ts:12-16`):

> *"The React DevTools Profiler tells you a component re-rendered and roughly why ('props changed'). It
> does not always tell you that the culprit was `style={{ margin: 8 }}` — an object literal that is
> **deep-equal to the last one and referentially different from it**, and therefore defeats `React.memo`
> on every single render."*

```
[why-did-you-update] ProductCard {
  onAddToCart: { from: ƒ, to: ƒ },      ← new function identity: needs useCallback
  filters:     { from: {…}, to: {…} },  ← new object identity: needs useMemo
}
```

The implementation's two clever parts:

```tsx
// src/hooks/useWhyDidYouUpdate.ts:54-59
// `Object.is` is what React itself uses to bail out of a re-render, so it is the right
// comparison to instrument with. It differs from `===` only for NaN and ±0 — but the
// important part is that for objects/arrays/functions it compares IDENTITY.
if (!Object.is(from, to)) changes[key] = { from, to };
```

```tsx
// src/hooks/useWhyDidYouUpdate.ts:65-87 — the killer diagnostic
// Same content, different reference. If you see this, the prop is being re-created on every
// parent render and NO amount of React.memo on the CHILD will help — the fix belongs in the PARENT.
const referenceOnly = Object.entries(changes).filter(([, { from, to }]) => {
  if (typeof from !== 'object' || typeof to !== 'object') return false;
  if (from === null || to === null) return false;
  return JSON.stringify(from) === JSON.stringify(to);   // deep-equal but not reference-equal
}).map(([key]) => key);

console.warn(`${name}: ${referenceOnly.join(', ')} changed by REFERENCE only — the value is
              deep-equal. Memoize it in the PARENT.`);
```

That warning exists because *"that is the one people stare at for twenty minutes going **'but it's the
SAME'**"* (`:23-24`). It is dev-only (`enabled = import.meta.env.DEV`) and tree-shakes to nothing.

**🇮🇳** यही जवाब है **"unnecessary re-renders कैसे ढूँढ़ते हो?"** का। DevTools Profiler इतना ही बताता है
कि component दोबारा render हुआ और मोटे तौर पर क्यों ("props changed")। वो ये नहीं बताता कि असली मुजरिम
`style={{ margin: 8 }}` था — एक object literal जो पिछली बार वाले के **deep-equal** है पर **reference से
अलग** है, और इसीलिए हर render पर `React.memo` को हरा देता है।

`Object.is` से compare करना यहाँ इसलिए सही है क्योंकि **React ख़ुद यही इस्तेमाल** करके re-render से bail
out करता है। और सबसे काम की चीज़ है वो `referenceOnly` warning: अगर content वही है पर reference नया है,
तो **child पर कितना भी `React.memo` लगा दो, कुछ नहीं होगा — fix PARENT में है** (`useMemo` /
`useCallback` / literal को component से बाहर module constant बना दो)। यही वो चीज़ है जिस पर लोग बीस
मिनट तक घूरते रहते हैं — *"अरे ये तो same है!"*

#### The order of operations — say this, not "I'd add React.memo"

`useWhyDidYouUpdate.ts:26-31` encodes the sequence, **and the order matters**:

> 1. **Is the component even expensive?** *Profile first.* Most re-renders are **free** — React
>    re-rendering a `div` is not a bug, and memoizing it is a **net loss**.
> 2. **If it is expensive:** can you render **fewer things** (virtualise) or **move state DOWN** so the
>    expensive subtree is not under the state that changes? **Structure beats memoization.**
> 3. **Only then:** `React.memo` + stabilise the props this hook fingered.

Most candidates jump straight to step 3. Naming steps 1 and 2 first is the senior answer.

#### Usage

```tsx
const ProductCard = memo(function ProductCard(props: ProductCardProps) {
  useWhyDidYouUpdate('ProductCard', props);   // dev-only; logs which prop broke the memo
  const renders = useRenderCount();           // dev-only; proves whether it did
  …
});
```

---

## 4. Controlled vs uncontrolled: useControllableState

📄 **`src/hooks/useControllableState.ts`** · demo: **`src/patterns/controlled-uncontrolled/HybridInput.tsx`**
· tests: **`src/hooks/__tests__/useControllableState.test.ts`**

### 🇬🇧 English

Every serious component library — Radix, Headless UI, MUI, Ant, react-aria — exposes the **same dual
API**, and this hook is how:

```tsx
<Select value={v} onChange={setV} />   // CONTROLLED   — the parent owns the state
<Select defaultValue="audio" />        // UNCONTROLLED — the component owns the state
```

**Why both, rather than picking one** (`useControllableState.ts:25-31`):
- **Controlled-only** forces every consumer to wire up `useState` even for a dropdown whose value they
  only read on submit. *"It is ceremony, and it is the reason people write wrapper components around
  your library."*
- **Uncontrolled-only** makes it impossible to drive the component from outside — you cannot reset it on
  form clear, sync it to the URL, or make two widgets agree.
- *"The dual API costs you ~20 lines (this hook) and buys both."*

### 🇮🇳 हिंदी

हर गंभीर component library — Radix, Headless UI, MUI, Ant, react-aria — **एक ही dual API** देती है, और
वो इसी hook से बनती है:

- **सिर्फ़ controlled** रखोगे तो हर consumer को `useState` लिखना पड़ेगा — उस dropdown के लिए भी जिसकी
  value वो सिर्फ़ submit पर पढ़ता है। ये बेकार का ceremony है, और यही वजह है कि लोग आपकी library के
  ऊपर wrapper components लिखने लगते हैं।
- **सिर्फ़ uncontrolled** रखोगे तो component को बाहर से चलाना नामुमकिन हो जाएगा — न form clear पर reset
  कर पाओगे, न URL से sync, न दो widgets को एक-दूसरे से मिला पाओगे।
- **दोनों देने की क़ीमत ~20 lines है (यही hook), और फ़ायदा दोनों।**

### The implementation, and the three details people get wrong

```tsx
// src/hooks/useControllableState.ts:55-113 (condensed)
export function useControllableState<T>({ value, defaultValue, onChange, name = 'component' }) {
  // The internal state exists ALWAYS — hooks cannot be called conditionally. In controlled mode
  // it is simply not used as the source of truth. It costs nothing.
  const [uncontrolledValue, setUncontrolledValue] = useState<T>(defaultValue);

  // ① `value !== undefined` is what decides the mode — NOT `value !== null`.
  const isControlled = value !== undefined;

  // ② THE MODE IS LOCKED IN ON THE FIRST RENDER, and we shout in dev if it changes.
  const isControlledRef = useRef(isControlled);
  if (import.meta.env.DEV && isControlledRef.current !== isControlled) {
    console.error(`[useControllableState] ${name} is changing from ${…}. Decide which one it is
      for the lifetime of the component. If the value arrives asynchronously, initialise your
      state with a real empty value (e.g. '') rather than undefined…`);
  }

  // Latest-ref, so the returned setter is stable even when `onChange` is an inline arrow —
  // which means it can be handed to a memoized child.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const currentRef = useRef<T>(uncontrolledValue);
  currentRef.current = isControlled ? (value as T) : uncontrolledValue;

  const setValue = useCallback((next: T | ((prev: T) => T)) => {
    // The functional-update form works in BOTH modes. In controlled mode "prev" is the parent's
    // current value, read from a ref — so this setter NEVER has to be re-created.
    const resolved = typeof next === 'function' ? (next as (p: T) => T)(currentRef.current) : next;

    if (Object.is(resolved, currentRef.current)) return;   // no-op change: don't churn.

    if (!isControlledRef.current) setUncontrolledValue(resolved);

    // ③ onChange fires in BOTH modes.
    onChangeRef.current?.(resolved);
  }, []);

  return [isControlled ? (value as T) : uncontrolledValue, setValue];
}
```

**① `value !== undefined`, not `!= null`, and not truthiness** (`:35-37`). `null` is a perfectly good
controlled value meaning *"nothing selected"*. `undefined` is the **only** sentinel that can mean *"the
parent is not driving this"*. And a truthiness check would misread `value={0}`, `value={''}` and
`value={false}` — all legitimate controlled values — as uncontrolled. This is a real, frequent bug.

**② The mode is locked in on the first render** (`:39-45`). Going uncontrolled → controlled mid-life —
`value` starts `undefined` because the data was still loading, then becomes a string — is the classic
React warning *"A component is changing an uncontrolled input to be controlled."* For a DOM input it
**also blows away the cursor position**, because React swaps how it manages the node. `isControlledRef`
freezes the decision and the hook **shouts in dev** rather than silently misbehaving. *"The fix at the
call site is always the same: seed your state with `''`, not `undefined`."*

**③ `onChange` fires in BOTH modes** (`:47-50`). In controlled mode it is the only way the parent finds
out. In uncontrolled mode the parent is not *driving* the value, but it very often still wants to
**observe** it (analytics, an "unsaved changes" flag). *"A hook that only calls `onChange` when
controlled is subtly broken."*

### The subtlest point — and the best answer in the file

```tsx
// src/hooks/useControllableState.ts:100-104
// In controlled mode we do NOT setState locally as the source of truth — we tell the parent and
// wait for the new `value` prop to come back down. That round trip is what gives the parent the
// power to REJECT or TRANSFORM the change (clamp a quantity to stock, uppercase a coupon code).
// Optimistically updating local state here would break that, and is the bug that makes
// "controlled" components feel uncontrollable.
```

**🇬🇧** That round trip is not overhead — **it is the entire product**. If the component optimistically
updates its own state and *also* calls `onChange`, then a parent that clamps the quantity to `stock`
will find its clamp ignored, because the component is already showing the unclamped value from its own
copy. The two sources of truth diverge on the **first** rejected change, and you get the famous *"why is
my controlled input showing the wrong value?"* bug.

**🇮🇳** ये round trip कोई फ़ालतू ख़र्च नहीं — **यही पूरा फ़ायदा है**। अगर component अपनी state ख़ुद
optimistically update भी कर दे *और* `onChange` भी call करे, तो जो parent quantity को `stock` तक clamp
कर रहा है उसका clamp बेअसर हो जाएगा — क्योंकि component तो अपनी copy से बिना-clamp वाली value पहले ही
दिखा चुका है। पहली ही reject हुई change पर दोनों सच अलग हो जाते हैं — और यही वो मशहूर bug है:
*"मेरा controlled input ग़लत value क्यों दिखा रहा है?"*

The test suite proves exactly this — `src/hooks/__tests__/useControllableState.test.ts:81`:
`it('lets the parent CLAMP a change (the whole point of being controlled)')`. It also pins down the
other contract points: `:19` *"still calls onChange, so the parent can OBSERVE without driving"*, `:40`
*"ignores later changes to defaultValue (it is an INITIAL value, not a live one)"*, and `:54` *"renders
the parent value and does NOT self-update; it reports up and waits"*.

### The demo

`src/patterns/controlled-uncontrolled/HybridInput.tsx:42-60` builds a `HybridInput` on top of it, and it
supports both call styles from one implementation:

```tsx
<HybridInput label="Coupon" defaultValue="" />                  // ← uncontrolled
<HybridInput label="Coupon" value={code} onChange={setCode} />  // ← controlled
```

with `src/patterns/controlled-uncontrolled/ControlledUncontrolledDemo.tsx` rendering both side by side,
each with a live `useRenderCount()` (`:14`, `:77`) so you can **see** that the uncontrolled one does not
re-render its parent on every keystroke and the controlled one does. That trade-off — *the parent gains
control and pays with a re-render per keystroke* — is the whole reason both modes exist.


## 5. Designing a good custom hook API

### Tuple or object? — and the rule that actually decides it

**🇬🇧**
- **Return a TUPLE** when there are **two** values, their **order is obvious**, and the caller will
  routinely want to **rename** them. `const [value, setValue] = useState()`. `const [stored, setValue,
  remove] = useLocalStorage(...)` (`src/hooks/useLocalStorage.ts:123`). Renaming is the whole point: you
  will have three `useLocalStorage` calls in one component, and they cannot all be called `value`.
- **Return an OBJECT** when there are **three or more** values, or when callers will want **only some** of
  them. `const { value, toggle, setTrue, setFalse, setValue } = useToggle()`
  (`src/hooks/useToggle.ts:8`). Nobody wants to write `const [, , , setFalse] = useToggle()`.

The deciding question is not "how many" but: **will the caller want to rename it, or destructure a
subset?** Rename → tuple. Subset → object.

**Do both when it genuinely helps** — but don't be clever for its own sake. Note how
`src/hooks/useAsync.ts:109-117` returns an object that **spreads the state union and adds derived
booleans**:
```tsx
return { ...state, execute, reset,
  isIdle: state.status === 'idle', isPending: state.status === 'pending',
  isSuccess: state.status === 'success', isError: state.status === 'error' } as const;
```
`isPending` at the call site reads better than `status === 'pending'` **and** the raw `status` is still
there for exhaustive switches. That is a well-designed return value.

**🇮🇳**
- **TUPLE** तब लौटाओ जब **दो** values हों, उनका **order साफ़** हो, और caller को अक्सर **नाम बदलने** हों।
  `const [value, setValue] = useState()`. एक ही component में तीन `useLocalStorage` calls होंगी — तीनों
  का नाम `value` तो नहीं रख सकते।
- **OBJECT** तब लौटाओ जब **तीन या ज़्यादा** values हों, या caller को उनमें से **कुछ ही** चाहिए हों।
  `const { value, toggle } = useToggle()` — `const [, , , setFalse] = useToggle()` कोई नहीं लिखना चाहता।

असली सवाल "कितनी values" नहीं है, बल्कि: **caller नाम बदलेगा, या subset निकालेगा?** नाम बदलेगा → tuple।
Subset → object।

### The rest of the rules

**1. Keep it focused — one hook, one job.** `useProductPageEverything()` is not a hook, it is a god
object. Compose small hooks instead: `useOnScreen` (`src/hooks/useOnScreen.ts`) is **six lines** on top of
`useIntersectionObserver`, and that composition is the argument *for* custom hooks — *"the primitive stays
general, and a two-line wrapper makes the common case pleasant."*

**2. Never call a hook conditionally — including your own.** Your `useX` may contain a `useState`, so
`if (a) useX()` corrupts the fiber's hook list exactly as `if (a) useState()` would. Push the condition
**inside**: `useEventListener('scroll', h, enabled ? window : null)`, or `useInterval(fn, enabled ? 1000 :
null)` (`src/hooks/useInterval.ts:8`) — **`null` as "off" is a good API precisely because it keeps the
hook call unconditional.**

**3. Accept an `enabled` / `null` option rather than making the caller branch.** See above. This is the
single most useful API-design habit for hooks.

**4. Return stable identities.** Wrap returned functions in `useCallback` and returned objects in
`useMemo` — **not for speed, but because your callers will put them in dependency arrays.** An unstable
`update` from `useProductFilters` would re-fire the effect at `:228` on every render. For a hook that
other people consume, a stable identity is part of the **contract**.

**5. Use the latest-ref pattern for caller-supplied callbacks.** Every callback a caller passes will be an
inline arrow. If you put it in a dep array, you re-subscribe/reset on every render. Six hooks in this repo
do this: `useEventListener`, `useInterval`, `useTimeout`, `useDebounce`, `useThrottle`, `useKeyPress`,
`useAsync`.

**6. Clean up everything you start.** Every `addEventListener`, `setTimeout`, `setInterval`,
`IntersectionObserver`, `AbortController` and subscription must be torn down in the effect's cleanup. This
is not tidiness — an `IntersectionObserver` you fail to disconnect *"keeps a detached DOM subtree out of
the reach of GC"* (`src/hooks/useIntersectionObserver.ts:69-72`).

**7. Serialise unstable option objects rather than trusting `Object.is`.** Callers pass `{ passive: true }`
and `[0, 0.5, 1]` inline. `JSON.stringify` for the dep array
(`useEventListener.ts:83`, `useIntersectionObserver.ts:42`, `useFetch.ts:73`). Alternatively, destructure
the primitives out and depend on those.

**8. Guard the SSR/browser boundary.** `typeof window === 'undefined'` before touching `window`,
`localStorage`, or `matchMedia` (`src/hooks/useLocalStorage.ts:14`, `src/hooks/useMediaQuery.ts:5`).

**9. Type it properly.** Generics (`useDebounce<T>`, `useLocalStorage<T>`), `as const` on returned tuples
(so TypeScript infers `[T, SetValue<T>]` and not `(T | SetValue<T>)[]`), and function **overloads** where
the argument shape genuinely changes the return type — `useEventListener` has three
(`src/hooks/useEventListener.ts:41-65`) so that `useEventListener('click', e => …)` types `e` as a
`MouseEvent` on `window` but an `HTMLElementEventMap['click']` on an element ref.

**10. Document the trade-off, not the syntax.** Every hook in this folder has a header comment explaining
*why*, not *what*. `src/hooks/useFetch.ts` spends 40 lines explaining **why you should use React Query
instead**. That is what makes a hooks folder a teaching artefact rather than a junk drawer.

---

## 6. Testing custom hooks with renderHook

This project has **`@testing-library/react` v16** and **Vitest v4** (`package.json`), with jsdom and a
setup file at `src/test/setup.ts` that stubs `matchMedia` and `IntersectionObserver` — *"jsdom implements
neither of these, and both are used by real components in this app."*

**Three hooks are already tested for real, and they are exactly the three worth testing** — the ones
with genuine internal machinery, where the bug lives in the edge case and not the happy path:

| Test | What it pins down |
|---|---|
| `src/hooks/__tests__/useDebounce.test.ts` | a burst emits **once**, and only the **last** value |
| `src/hooks/__tests__/useLocalStorage.test.ts` | lazy init, corrupt JSON, cross-tab `storage` events |
| `src/hooks/__tests__/useControllableState.test.ts` | both modes, and the parent's power to **clamp** a change |

Read `useControllableState.test.ts` before writing your own: the test names *are* the contract —
`'still calls onChange, so the parent can OBSERVE without driving'` (`:19`),
`'ignores later changes to defaultValue (it is an INITIAL value, not a live one)'` (`:40`),
`'renders the parent value and does NOT self-update; it reports up and waits'` (`:54`),
`'lets the parent CLAMP a change (the whole point of being controlled)'` (`:81`). A test name that
states the *why* is documentation that cannot go stale.

### The basics

`renderHook` mounts a hook inside a **throwaway test component** so you can call it outside a component
without breaking the Rules of Hooks. It returns `{ result, rerender, unmount }`, where `result.current`
is **whatever the hook returned on the latest render**.

```tsx
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useToggle } from '@/hooks/useToggle';

describe('useToggle', () => {
  it('starts false and flips', () => {
    const { result } = renderHook(() => useToggle());

    expect(result.current.value).toBe(false);

    // Every state update MUST be wrapped in act(), or React warns and `result.current`
    // will not have been updated when you assert on it.
    act(() => { result.current.toggle(); });

    expect(result.current.value).toBe(true);
  });
});
```

**`result.current` is a snapshot, not a live binding.** Grab it *after* the `act()`, never before:
```tsx
// ❌ BROKEN — `toggle` and `value` are from the FIRST render; the assertion reads a stale value
const { value, toggle } = result.current;
act(() => toggle());
expect(value).toBe(true);   // fails — `value` is still the old snapshot

// ✅ FIXED — always read through result.current
act(() => result.current.toggle());
expect(result.current.value).toBe(true);
```

### Testing a hook with props (`rerender`)

```tsx
import { renderHook } from '@testing-library/react';
import { usePrevious } from '@/hooks/usePrevious';

it('returns the previous value after a rerender', () => {
  const { result, rerender } = renderHook(({ value }) => usePrevious(value), {
    initialProps: { value: 'a' },
  });

  expect(result.current).toBeUndefined();   // nothing came before the first render

  rerender({ value: 'b' });
  expect(result.current).toBe('a');         // the previous COMMIT's value

  rerender({ value: 'c' });
  expect(result.current).toBe('b');
});
```

### Testing timers (`useDebounce`)

```tsx
import { renderHook, act } from '@testing-library/react';
import { useDebounce } from '@/hooks/useDebounce';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('only emits the final value of a burst', () => {
  const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
    initialProps: { value: 'l' },
  });

  expect(result.current).toBe('l');          // the initial value passes through immediately

  rerender({ value: 'la' });
  rerender({ value: 'lam' });
  rerender({ value: 'lamp' });

  expect(result.current).toBe('l');          // still 'l' — the timer keeps being reset

  // Advancing timers triggers a React state update ⇒ it must be inside act().
  act(() => { vi.advanceTimersByTime(299); });
  expect(result.current).toBe('l');          // one millisecond short

  act(() => { vi.advanceTimersByTime(1); });
  expect(result.current).toBe('lamp');       // ✅ only the LAST value ever lands
});
```
That test **is** the definition of a debounce, and writing it is a common interview task.

### Testing the "logic, not state" property (worth writing once)

```tsx
it('gives each component its own independent state', () => {
  const a = renderHook(() => useToggle());
  const b = renderHook(() => useToggle());

  act(() => a.result.current.toggle());

  expect(a.result.current.value).toBe(true);
  expect(b.result.current.value).toBe(false);   // ← untouched. Logic is shared; state is not.
});
```

### Testing a hook that needs a provider (`wrapper`)

```tsx
import { renderHook } from '@testing-library/react';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';

it('throws a helpful error outside its provider', () => {
  // The guard at src/context/ThemeContext.tsx:122-124 exists precisely so this is loud.
  expect(() => renderHook(() => useTheme())).toThrow(/within a <ThemeProvider>/);
});

it('reads from the provider', () => {
  const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider });
  expect(result.current.preference).toBe('system');
});
```

### Testing async (`useAsync`)

```tsx
import { renderHook, act, waitFor } from '@testing-library/react';
import { useAsync } from '@/hooks/useAsync';

it('moves idle → pending → success', async () => {
  const fn = vi.fn().mockResolvedValue({ id: 1 });
  const { result } = renderHook(() => useAsync(fn));

  expect(result.current.isIdle).toBe(true);

  act(() => { void result.current.execute(); });
  expect(result.current.isPending).toBe(true);

  // waitFor retries the assertion until it passes — the right tool for "eventually".
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toEqual({ id: 1 });
});

it('drops a stale response', async () => {
  // The race: call #1 resolves slowly with 'old', call #2 resolves fast with 'new'.
  // The stale-result guard (useAsync.ts:81) must ensure 'old' never lands.
  const fn = vi.fn()
    .mockImplementationOnce(() => new Promise((r) => setTimeout(() => r('old'), 100)))
    .mockResolvedValueOnce('new');

  const { result } = renderHook(() => useAsync(fn));
  act(() => { void result.current.execute(); void result.current.execute(); });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toBe('new');   // ✅ not 'old'
});
```

### Rules of thumb for testing hooks

- **Wrap every state update in `act()`.** Including `vi.advanceTimersByTime` and anything that resolves a
  promise. If you see *"An update to TestComponent inside a test was not wrapped in act(...)"*, you have a
  real ordering bug in the test, not a nuisance warning.
- **Always read `result.current` fresh.** Never destructure it early.
- **Use `waitFor` for async**, not `await Promise.resolve()` or arbitrary `setTimeout`s.
- **Prefer testing the component that uses the hook** when the hook is trivial. `renderHook` earns its
  keep for hooks with real internal machinery (`useDebounce`, `useAsync`, `useFetch`,
  `useLocalStorage`) — testing `useToggle` through a `<Button>` tells you more about the button than the
  hook.
- **Mock the browser APIs jsdom lacks** — `matchMedia`, `IntersectionObserver`, `ResizeObserver`. Do it
  once, in `src/test/setup.ts`, not per test.
- **Test the edge cases, not the happy path.** The debounce test that matters is "the burst emits once".
  The `useFetch` test that matters is "the slow response for `a` does not overwrite `ab`".

---

## 7. Interview questions

**Basic — "What is a custom hook?"**
> A JavaScript function whose name starts with `use` and which calls at least one other hook. It exists to
> **share stateful logic** between components without wrapping them (HOCs / render props). It is not a
> component: it renders nothing.

**Basic — "Why must it start with `use`?"**
> React does not care at runtime — hooks work by **call order on the fiber**, not by name. The prefix is
> what lets **static tooling** work: `react-hooks/rules-of-hooks` uses it to know a call might contain
> hooks and must therefore not be conditional; `exhaustive-deps` uses it to track returned values; the
> React Compiler uses it to decide what to memoize; DevTools uses it to group the panel. Rename a hook to
> `getFoo()` and the linter goes quiet — while the fiber corruption it was protecting you from becomes
> perfectly possible.

**Basic — "Is a function called `useFormatPrice` that just returns a string a hook?"**
> No. It calls no hooks, so it is a utility function that has been misnamed — and the misnaming actively
> harms you, because the linter will now enforce hook rules on a function that does not need them. Call it
> `formatPrice` and put it in `src/lib/format.ts`.

**⭐ Intermediate — "Two components call `useCounter()`. Do they share state?"**
> **No — and this is the most important property of custom hooks.** Each call gets its **own** hook nodes
> on its **own fiber**. Calling a custom hook is effectively **inlining its body** into your component.
> Custom hooks share **logic**, never **state**. To share state you need to **lift it up**, put it in
> **context** (`useAuth` — the state lives in the *provider*, not the hook), or put it in a **store**
> (`useAppSelector`).

**Intermediate — "What are the two hardest problems your custom hooks have to solve?"**
> **Stale closures** and **unnecessary re-subscription** — and they are the *same* problem seen from two
> sides. A caller passes an inline arrow (new every render). Put it in the effect's deps → re-subscribe
> every render. Leave it out → the listener holds the first render's closure forever. The **latest-ref
> pattern** gets both: one subscription, always-fresh handler
> (`src/hooks/useEventListener.ts:73-77`). React's experimental `useEffectEvent` is this pattern, blessed.

**Intermediate — "Debounce vs throttle, with real use cases."**
> **Debounce** = "fire once, after the user stops" → search-as-you-type, autosave, resize→re-layout.
> **Throttle** = "at most once per N ms, during the burst" → scroll, mousemove, drag, live progress.
> Rule: if dropping the intermediate events is fine → debounce; if you must keep reacting *during* the
> burst → throttle. Debouncing a scroll handler means nothing renders until the user **stops** scrolling;
> throttling a search box means you fire requests for `l`, `la`, `lam` as well as `lamp`.

**Intermediate — "Tuple or object from a custom hook?"**
> Tuple for **two** values whose order is obvious and which callers will **rename** (`useState`,
> `useLocalStorage`). Object for **three or more**, or when callers want only **some** of them
> (`useToggle`, `useAsync`). The deciding question is "rename or subset?", not "how many?".

**⭐ Advanced — "Write a `useFetch`. What are the bugs I'm looking for?"**
> Four. (1) **The race condition** — a slow response for `a` landing after a fast one for `ab`; fix with an
> `AbortController` in the cleanup **and** a monotonic request-id guard, because *an abort is not
> instantaneous*. (2) **`fetch` does not reject on 4xx/5xx** — you must check `response.ok`, or you will
> happily `setData` an HTML error page. (3) **An `AbortError` is not an error** — surfacing it flashes
> "Something went wrong" on every keystroke. (4) **Cleanup on unmount**, or the resolved promise sets state
> into a dead component. Then close by saying you would **use React Query in production** and name what it
> gives you: dedup, a shared cache, background refetch, retries, mutations, devtools.
> (`src/hooks/useFetch.ts`.)

**Advanced — "Why does `useLocalStorage` dispatch its own event?"**
> Because the browser's `storage` event fires in every **other** tab but **not** in the tab that made the
> change — by spec, since the writing tab already knows. So `storage` alone cannot keep **two components in
> the same tab** in sync on one key: the cart badge and the cart drawer would drift apart, and the bug
> would *not* reproduce when you had two tabs open for debugging. Dispatching a `CustomEvent` alongside
> `setItem` and listening for both covers this tab and the others.
> (`src/hooks/useLocalStorage.ts:32-43`.)

**Advanced — "Why a callback ref instead of `useRef` + `useEffect`?"**
> Because an effect with `[]` deps runs **once, after mount** — so if the element is **conditionally
> rendered and appears later**, `ref.current` was `null` and the listeners are never attached. Adding
> `ref.current` to the dep array does **nothing**, because mutating a ref re-renders nothing and re-runs
> nothing. A callback ref is invoked **by React** the instant the node attaches (and with `null` the
> instant it detaches), so it **cannot miss a node**. That is why it beats `useEffect` for measuring.
> (`src/hooks/useHover.ts:8-18`.)

**⭐ Advanced — "How do you make a component support both controlled and uncontrolled use?"**
> `useControllableState` (`src/hooks/useControllableState.ts`): hold internal state **always** (hooks
> cannot be conditional), and pick the source of truth with `const isControlled = value !== undefined`.
> Three rules. (1) **Test `!== undefined`, not truthiness** — `value={0}`, `value={''}` and
> `value={false}` are all valid controlled values, and `null` legitimately means "nothing selected".
> (2) **The mode is locked in on the first render** — going uncontrolled → controlled mid-life is the
> React warning *"a component is changing an uncontrolled input to be controlled"*, and on a DOM input it
> also destroys the cursor position; the hook freezes the decision in a ref and `console.error`s in dev.
> (3) **Never write to internal state while controlled** — report up and **wait for the new `value` prop
> to come back down**. That round trip is not overhead; **it is what gives the parent the power to reject
> or transform the change** (clamp a quantity to stock, uppercase a coupon code). Optimistically updating
> local state is the bug that makes "controlled" components feel uncontrollable. And **`onChange` fires in
> both modes** — an uncontrolled parent still wants to *observe*.
> Demo: `src/patterns/controlled-uncontrolled/HybridInput.tsx`.

**⭐ Advanced — "How do you find an unnecessary re-render?"**
> Not "I'd add `React.memo`". The sequence, in order (`src/hooks/useWhyDidYouUpdate.ts:26-31`):
> (1) **Is the component even expensive? Profile first** — most re-renders are free, and memoizing a
> `div` is a net loss. (2) **Fix the structure** — render fewer things (virtualise) or move state **down**
> so the expensive subtree is not under the state that changes. **Structure beats memoization.**
> (3) **Only then** `React.memo` + stabilise the props. To find *which* prop broke the memo, use
> `useWhyDidYouUpdate`, which `Object.is`-compares props between renders (the same comparison React uses
> to bail out) and — the killer diagnostic — flags props that are **deep-equal but referentially
> different**, i.e. an inline `style={{ margin: 8 }}` or `filters={{ … }}` being re-created in the parent.
> When you see that, **no amount of `React.memo` on the child will help; the fix belongs in the parent.**
> And prove it worked with `useRenderCount` (`src/hooks/useRenderCount.ts`) — remembering it counts
> **double** under StrictMode in dev.

**Advanced — "When should logic NOT be a custom hook?"**
> When it calls no hooks (it is a **utility function** — `src/lib/format.ts`). When it needs to render
> something (that is a **component**). When it is used exactly once and extracting it only adds indirection.
> And when what you actually need is **shared state** across components — a hook will give every caller its
> own copy, which is precisely the wrong thing. Then you need context or a store.

**Advanced — "Your custom hook returns a function. Does it need `useCallback`?"**
> **Yes** — for a hook that other people consume, a **stable identity is part of the contract**. Your callers
> will put that function in dependency arrays. If it is a new reference every render, their effects re-run
> every render — an unstable `update` from `useProductFilters` would re-fire the effect at `:228` on every
> render, and an unstable debounced function would **reset its own timer and never fire**. Here `useCallback`
> is **correctness, not optimisation** — which is the opposite of how it is usually cargo-culted inside
> components.

---

## Further reading in this repo

| Concept | File |
|---|---|
| Latest-ref / stale closures | `src/hooks/useEventListener.ts` |
| Debounce vs throttle, value vs function | `src/hooks/useDebounce.ts`, `src/hooks/useThrottle.ts` |
| Race conditions, AbortController | `src/hooks/useFetch.ts`, `src/hooks/useAsync.ts` |
| Cross-tab sync, lazy init, quota | `src/hooks/useLocalStorage.ts` |
| Callback refs | `src/hooks/useHover.ts` |
| Render vs commit ordering | `src/hooks/usePrevious.ts` |
| Composition | `src/hooks/useOnScreen.ts`, `src/hooks/useInfiniteScroll.ts` |
| Controlled + uncontrolled in one component | `src/hooks/useControllableState.ts`, `src/patterns/controlled-uncontrolled/HybridInput.tsx` |
| Finding unnecessary re-renders | `src/hooks/useWhyDidYouUpdate.ts`, `src/hooks/useRenderCount.ts` |
| An external store with no React in it | `src/patterns/hooks-showcase/cartStore.ts` + `ConcurrentHooks.tsx` |
| React 19: `useOptimistic`, `useActionState`, `useFormStatus` | `src/patterns/hooks-showcase/React19Hooks.tsx` |
| `useImperativeHandle`, `useId`, `useDebugValue` | `src/patterns/hooks-showcase/ImperativeIdDebug.tsx` |
| "The URL is the state" | `src/features/products/hooks/useProductFilters.ts` |
| Shared behaviour, focus management | `src/components/ui/useDialogA11y.ts` |
| Reducer + context + `use()` | `src/context/AuthContext.tsx` |
| Split contexts | `src/context/ToastContext.tsx` |
| `useLayoutEffect` vs `useEffect` | `src/context/ThemeContext.tsx` |
| Why not `useFetch` | `src/features/products/hooks/useProducts.ts` |

**Back to:** [`02-react-hooks.md`](./02-react-hooks.md) — every built-in hook.
