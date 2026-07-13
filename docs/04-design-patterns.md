# 04 — React Design Patterns / रिएक्ट डिज़ाइन पैटर्न्स

> Bilingual reference. Every concept appears in **English** and in **हिंदी**.
> Every example cites **real code from this repository**. Paths are relative to the repo root.
>
> A note on honesty: several of these patterns are **historical**. HOCs and render props were
> invented to solve a problem — sharing stateful logic between components — that hooks solved
> better in 2019. They are in this document because interviewers still ask about them and
> because you will meet them in legacy code, not because you should reach for them today.
> Where a pattern is dead, this document says so.

---

## Table of contents

1. [Higher-Order Components (HOC)](#1-higher-order-components-hoc)
2. [Render Props](#2-render-props)
3. [Custom Hooks — the modern replacement](#3-custom-hooks--the-modern-replacement)
4. [Compound Components](#4-compound-components)
5. [Controlled vs Uncontrolled Components](#5-controlled-vs-uncontrolled-components)
6. [`useControllableState` — how real design systems do it](#6-usecontrollablestate--how-real-design-systems-do-it)
7. [The State Reducer pattern](#7-the-state-reducer-pattern)
8. [Provider composition](#8-provider-composition)
9. [Portals](#9-portals)
10. [Error Boundaries](#10-error-boundaries)
11. [Container / Presentational](#11-container--presentational)
12. [Composition over prop drilling](#12-composition-over-prop-drilling)
13. [Pattern decision table](#13-pattern-decision-table)

---

## 1. Higher-Order Components (HOC)

### 🇬🇧 English

**Concept.** A Higher-Order Component is a **function that takes a component and returns a new
component**. `withAuth(ProfilePage)` returns a `ProfilePage` wrapped in extra behaviour. It is
not a React feature — it is just function composition applied to components. The name comes
from "higher-order function": a function that operates on functions.

**Why it exists.** Before hooks (React < 16.8), a component's *logic* could only live inside a
class, and there was no way to share that logic between two classes without inheritance (bad)
or duplication (worse). HOCs let you write the logic once, in a wrapper, and apply it to any
component. `connect()` from react-redux, `withRouter()` from React Router, `withStyles()` from
Material-UI v4 — the entire ecosystem ran on HOCs.

**How it works internally.** The HOC is a plain factory. It renders the wrapped component and
injects props:

```tsx
function withLogger<P extends object>(Wrapped: React.ComponentType<P>) {
  function WithLogger(props: P) {
    useEffect(() => {
      console.log(`${Wrapped.displayName ?? Wrapped.name} mounted`);
    }, []);
    return <Wrapped {...props} />;
  }
  // Without this, React DevTools shows "Anonymous" and your tree becomes unreadable.
  WithLogger.displayName = `withLogger(${Wrapped.displayName ?? Wrapped.name})`;
  return WithLogger;
}
```

Three mechanical details separate a correct HOC from a broken one:

1. **`displayName`.** Set it, or DevTools shows a tree of `Anonymous(Anonymous(Anonymous(...)))`.
2. **Static hoisting.** Statics on the wrapped component (`Page.getLayout`, `Page.fragments`)
   do **not** survive wrapping — the returned function is a different object. You have to copy
   them across (`hoist-non-react-statics` exists for exactly this).
3. **Ref forwarding.** `ref` is not a prop. `<Enhanced ref={r} />` gives you a ref to the *HOC*,
   not to the component inside it. You must forward it explicitly.

**THE classic bug — defining the wrapped component inside render.** This is the one worth
knowing cold, because it is catastrophic and silent.

**How this project uses it.** In the **application** code, it doesn't — and that is the point.
Every piece of cross-cutting logic in the shipping app is a custom hook instead:
`src/features/products/hooks/useAddToCart.ts`, `src/hooks/useDebounce.ts`,
`src/hooks/useWhyDidYouUpdate.ts`. The only HOC-shaped thing in the product code is the one React
itself still requires: `memo()` in `src/features/products/components/ProductCard.tsx:173`, which
is literally a HOC (`memo(ProductCardImpl)` takes a component and returns a component).

The Concepts Lab keeps **correct** HOC implementations for study, and they are worth reading
precisely because they show the three mechanical details above:

- `src/patterns/hoc/withAuth.tsx:74` — the case where an HOC is still genuinely right: it can
  **decline to render** the wrapped component and return `<Navigate>` instead. A hook cannot.
- `src/patterns/hoc/withLogger.tsx:43` — the plain "inject behaviour" HOC, with `displayName`.
- `src/patterns/hoc/hoistNonReactStatics.ts` — the static-hoisting problem, solved.
- `src/patterns/hoc/HocDemo.tsx` — the live demo, including the remount bug below.

**When an HOC is still the right answer** — be specific, this is what senior candidates get right:

- **You need to wrap the render itself, not just supply data.** An error boundary wrapper, a
  Suspense wrapper, a permissions gate that returns `<Forbidden />` *instead of* the component.
  A hook cannot decline to render its caller; an HOC can.
- **You are injecting props into a component you do not own** (a third-party component that
  cannot call your hook).
- **Class components.** Legacy code that can't use hooks at all.
- **`React.memo` and `forwardRef`** — both are HOCs, both are still current API.

### 🇮🇳 हिंदी

**Concept.** Higher-Order Component एक **function है जो component लेता है और नया component
return करता है**। `withAuth(ProfilePage)` — यानी ProfilePage को extra behaviour में लपेट कर
वापस दे दिया। ये React का कोई feature नहीं है, ये सिर्फ function composition है जो components
पर लगाया गया है। नाम "higher-order function" से आया है — वो function जो functions पर काम करे।

**ये exist क्यों करता है।** Hooks से पहले (React < 16.8) component की logic सिर्फ class के
अंदर रह सकती थी, और दो classes के बीच logic share करने का कोई साफ़ तरीका नहीं था — या तो
inheritance (गलत) या copy-paste (और भी गलत)। HOC ने रास्ता दिया: logic एक बार wrapper में
लिखो, किसी भी component पर लगा दो। react-redux का `connect()`, React Router का `withRouter()`
— पूरा ecosystem HOCs पर चलता था।

**अंदर कैसे काम करता है।** HOC एक साधारण factory है — wrapped component को render करता है और
props inject कर देता है। तीन mechanical बातें हैं जो सही HOC को टूटे हुए HOC से अलग करती हैं:

1. **`displayName`** — सेट नहीं किया तो DevTools में पूरा tree `Anonymous(Anonymous(...))` दिखेगा
   और debugging नर्क बन जाएगी।
2. **Static hoisting** — wrapped component पर लगे statics (`Page.getLayout` वग़ैरह) wrapping के
   बाद ग़ायब हो जाते हैं, क्योंकि returned function एक अलग object है। उन्हें manually copy करना
   पड़ता है (`hoist-non-react-statics` library इसी काम के लिए बनी है)।
3. **Ref forwarding** — `ref` prop नहीं है। `<Enhanced ref={r} />` लिखोगे तो ref *HOC* का मिलेगा,
   अंदर वाले component का नहीं। उसे explicitly forward करना पड़ेगा।

**सबसे classic bug — HOC-wrapped component को render के अंदर define करना।** यही वो bug है जो
हर interviewer पूछता है, और यही सबसे ख़तरनाक है क्योंकि ये चुपचाप होता है — कोई error नहीं आती,
बस app धीरे-धीरे टूटती जाती है (नीचे पूरा explanation है)।

**ये project इसे कैसे use करता है।** Logic reuse के लिए **बिल्कुल नहीं** — और यही असली सीख है।
इस codebase की हर cross-cutting logic एक custom hook है: `src/features/products/hooks/useAddToCart.ts`,
`src/hooks/useDebounce.ts`, `src/hooks/useWhyDidYouUpdate.ts`। बस वही HOC बचे हैं जिन्हें React
ख़ुद माँगता है — `memo()` in `src/features/products/components/ProductCard.tsx:173`. `memo(ProductCardImpl)`
technically एक HOC ही है: component लेता है, component देता है।

**HOC अब भी कब सही है** (ये answer senior candidates को अलग करता है):

- **जब render को ही wrap करना हो, सिर्फ़ data देना काफ़ी न हो।** Error boundary wrapper, Suspense
  wrapper, या permissions gate जो component की जगह `<Forbidden />` render कर दे। Hook अपने caller
  को render करने से मना नहीं कर सकता — HOC कर सकता है।
- **जब props किसी ऐसे component में inject करने हों जो तुम्हारा नहीं है** (third-party component
  जो तुम्हारा hook call नहीं कर सकता)।
- **Class components** — पुराना code जहाँ hooks चल ही नहीं सकते।
- **`React.memo` और `forwardRef`** — दोनों HOC हैं, दोनों आज भी current API हैं।

---

### Syntax / minimal example

```tsx
// Illustrative only — this file does not exist in the project, by design (see below).
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import type { ComponentType } from 'react';

export function withAuth<P extends object>(Wrapped: ComponentType<P>) {
  function WithAuth(props: P) {
    const { isAuthenticated, status } = useAuth();
    const location = useLocation();

    if (status === 'bootstrapping') return <PageSkeleton />;
    // THIS is the thing a hook cannot do: refuse to render the wrapped component.
    if (!isAuthenticated) {
      return <Navigate to="/login" state={{ from: location }} replace />;
    }
    return <Wrapped {...props} />;
  }

  WithAuth.displayName = `withAuth(${Wrapped.displayName ?? Wrapped.name ?? 'Component'})`;
  return WithAuth;
}
```

### Real-world e-commerce example

An `withAnalytics(ProductCard)` HOC that fires a `product_impression` event when the card
enters the viewport, applied to *every* card without touching the card's code. Notice that even
here, the honest 2024 answer is: use a hook (`useOnScreen` — `src/hooks/useOnScreen.ts`) inside
the card, or an `<Impression>` wrapper component. The HOC buys nothing.

### Common mistakes

#### ❌ BROKEN — the HOC applied inside render

```tsx
function CatalogPage() {
  const [query, setQuery] = useState('');

  // 🔥 A NEW component TYPE is created on every single render.
  const EnhancedGrid = withAnalytics(ProductGrid);

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <EnhancedGrid products={products} />
    </>
  );
}
```

**Why it is catastrophic.** React's reconciler compares elements by `type` — the *function
reference* itself. `withAnalytics(ProductGrid)` returns a **brand-new function object** on each
render, so `prevElement.type !== nextElement.type`. React's rule is: different type ⇒ **not the
same component** ⇒ unmount the old tree entirely and mount a fresh one. So on **every keystroke**:

- every `ProductGrid` and all 60 `ProductCard`s are **destroyed and recreated**,
- all their state is lost, all their effects re-run (re-firing network requests),
- every DOM node is thrown away and rebuilt,
- `React.memo` is completely irrelevant — memo compares *props*, and this doesn't even get that
  far, because the *type* changed first.

The input feels broken and nobody can explain why. This is the single worst HOC bug and it is
why interviewers ask about it.

#### ✅ FIXED — create the component once, at module scope

```tsx
// Module scope. Evaluated exactly once. Stable identity forever.
const EnhancedGrid = withAnalytics(ProductGrid);

function CatalogPage() {
  const [query, setQuery] = useState('');
  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <EnhancedGrid products={products} />
    </>
  );
}
```

> The exact same rule applies to any component defined inside another component's body — not
> just HOCs. `function Row() {...}` declared inside `Table`'s render is a new type every render
> and remounts on every render. Define components at module scope. Always.

#### ❌ BROKEN — statics and refs silently vanish

```tsx
const Enhanced = withAuth(ProfilePage);
Enhanced.getLayout;          // undefined — the static did not survive
<Enhanced ref={inputRef} />; // ref points at the HOC, not the input
```

#### ✅ FIXED

```tsx
import hoistNonReactStatics from 'hoist-non-react-statics';

export function withAuth<P extends object>(Wrapped: ComponentType<P>) {
  const WithAuth = forwardRef<unknown, P>((props, ref) => {
    const { isAuthenticated } = useAuth();
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return <Wrapped {...(props as P)} ref={ref} />;
  });
  WithAuth.displayName = `withAuth(${Wrapped.displayName ?? Wrapped.name})`;
  return hoistNonReactStatics(WithAuth, Wrapped);
}
```

### Performance considerations

- Every HOC adds a component to the tree. Five HOCs on one component = five extra fibers, five
  extra render passes, five extra entries in every DevTools trace. This is "wrapper hell" and it
  is a real, measurable cost on a deep tree.
- The remount bug above is not a performance issue, it is a **correctness** issue that *presents*
  as a performance issue. Rule out "is my component type stable?" before you profile anything.

### When to use / when NOT to use

| Use an HOC | Do NOT use an HOC |
|---|---|
| You must conditionally **replace** the render (auth gate, error boundary, feature flag) | You are sharing stateful logic — **use a hook**, this is settled |
| Wrapping a third-party component you cannot edit | You are injecting data a hook could return |
| `memo`, `forwardRef` — React's own | You are writing new code and reaching for HOCs out of habit |
| Class-component codebases | You would need three or more of them stacked |

**Blunt version:** hooks superseded HOCs for logic reuse in 2019. If you're writing a new HOC
whose only job is to pass props down, you have written a hook badly.

---

## 2. Render Props

### 🇬🇧 English

**Concept.** A **render prop** is a prop whose value is a **function that returns JSX**. The
component owns the *logic* and *state*; the caller owns the *rendering*. The component calls
`props.render(state)` (or `props.children(state)`) and puts whatever comes back into the tree.

**Why it exists.** The same reason as HOCs: pre-hooks logic reuse. But render props solved two
things HOCs couldn't:

- **No name collisions.** An HOC injects props into your namespace; two HOCs both injecting
  `data` silently clobber each other. A render prop hands you the value as a *function argument*
  and you name it whatever you like.
- **The relationship is visible.** You can see in the JSX exactly where the data comes from,
  rather than having to trace a chain of `compose(withA, withB, withC)`.

**How it works internally.** There is no mechanism. `children` is just a prop, and a function is
just a value. If you pass a function as `children`, `props.children` is a function, and calling
it is an ordinary function call that happens to return React elements.

**How this project uses it.** Three places, and each shows a different reason the pattern survives:

- `src/patterns/render-props/Toggle.tsx:38` — `children as a function`, the canonical form.
- `src/patterns/render-props/DataFetcher.tsx` — the pre-hooks data-fetching render prop, kept
  precisely so you can compare it with `useQuery` and see what hooks bought us.
- `src/patterns/render-props/MouseTracker.tsx` — the classic, and the one that stacks into the
  pyramid of doom below.
- `src/components/common/ErrorBoundary.tsx:33` — **a render prop that is still correct in 2024**,
  and the most instructive of the four.

Take that last one:

```tsx
interface Props {
  children: ReactNode;
  /** Render prop for the fallback, so the same boundary works for a page or a widget. */
  fallback: (error: Error, reset: () => void) => ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
  resetKeys?: unknown[];
}
```

and at `src/components/common/ErrorBoundary.tsx:90` the boundary calls it:

```tsx
render() {
  if (this.state.error) {
    return this.props.fallback(this.state.error, this.reset);
  }
  return this.props.children;
}
```

This is a render prop that is **still correct in 2024**, and the reason is instructive: the
boundary owns the *error state*, but the boundary has no business deciding whether a failed
product card should render a small inline "couldn't load" chip or a full-page error screen. Only
the consumer knows. So the consumer supplies the render.

**The problem hooks solved — wrapper hell / the pyramid of doom.**

```tsx
// The 2018 experience. This is not a strawman.
<AuthProvider>
  {(auth) => (
    <ThemeConsumer>
      {(theme) => (
        <DataFetcher url={`/products/${id}`}>
          {({ data, loading }) => (
            <MousePosition>
              {({ x, y }) => (
                <WindowSize>
                  {({ width }) => (
                    // Your actual component, eight levels deep and hard right.
                    <ProductCard product={data} theme={theme} user={auth.user} />
                  )}
                </WindowSize>
              )}
            </MousePosition>
          )}
        </DataFetcher>
      )}
    </ThemeConsumer>
  )}
</AuthProvider>
```

Five pieces of logic, five levels of nesting, and the component you care about is invisible.
With hooks it is five flat lines. That is the entire argument, and it is why hooks won.

```tsx
function ProductCard({ id }: { id: string }) {
  const auth = useAuth();
  const { theme } = useTheme();
  const { data, isPending } = useProduct(id);
  const { x, y } = useMousePosition();
  const { width } = useWindowSize();
  // ...
}
```

**Where render props still win.** Not everywhere — but genuinely:

- **Headless components** where the consumer must own the markup. React Table, Downshift,
  Formik's `<Field>`, Framer Motion's `<AnimatePresence>`: the library owns behaviour, you own
  every DOM node.
- **When the value is scoped to a subtree**, not to a component. A hook returns a value to *one*
  component; a render prop can hand a *different* value to each item in a list.
- **When the "component" needs to control whether the children render at all** — same argument as
  HOCs, and why `ErrorBoundary` uses one.
- **Virtualised lists**: `react-window` gives you `({ index, style }) => <Row />` because it must
  control the `style` (absolute positioning) while you control the content.

### 🇮🇳 हिंदी

**Concept.** **Render prop** एक ऐसा prop है जिसकी value **function होती है जो JSX return करता
है**। Component logic और state रखता है; caller rendering रखता है। Component `props.render(state)`
या `props.children(state)` call करता है और जो वापस आता है उसे tree में डाल देता है।

**ये exist क्यों करता है।** वही कारण जो HOC का था — hooks से पहले logic reuse। लेकिन render
props ने दो चीज़ें ठीक कीं जो HOC नहीं कर पाया:

- **Name collision नहीं होता।** HOC तुम्हारे namespace में props घुसा देता है; दो HOCs दोनों
  `data` inject करें तो एक दूसरे को चुपचाप overwrite कर देते हैं। Render prop value को *function
  argument* की तरह देता है — नाम तुम रखो।
- **रिश्ता दिखता है।** JSX में साफ़ दिखता है कि data कहाँ से आ रहा है। `compose(withA, withB, withC)`
  की chain trace नहीं करनी पड़ती।

**अंदर कैसे काम करता है।** कोई mechanism है ही नहीं। `children` भी एक साधारण prop है, और function
भी एक साधारण value है। अगर तुमने function को `children` की तरह pass कर दिया, तो `props.children`
एक function है — और उसे call करना एक normal function call है जो React elements return कर देता है।
बस इतना ही "जादू" है।

**ये project इसे कैसे use करता है।** `src/components/common/ErrorBoundary.tsx:33` में `fallback`
एक render prop है, और `:90` पर boundary उसे call करता है। ये वो render prop है जो **2024 में भी
सही है**, और कारण सीखने लायक है: boundary के पास *error state* है, लेकिन boundary को ये तय करने
का कोई हक़ नहीं कि एक टूटा हुआ product card छोटा-सा inline chip दिखाए या पूरा full-page error
screen। ये सिर्फ़ consumer जानता है। इसलिए consumer render देता है।

**Hooks ने जो problem हल की — wrapper hell / pyramid of doom.** ऊपर वाला 2018 का code देखो: पाँच
logic, पाँच nesting levels, और जो component तुम्हें चाहिए वो आठ level अंदर दिखता ही नहीं। Hooks
में यही पाँच flat lines हैं। बस यही पूरा argument है — और यही वजह है कि hooks जीत गए।

**Render props अब भी कहाँ जीतते हैं** (सब जगह नहीं, लेकिन कुछ जगह सच में):

- **Headless components** जहाँ markup पूरा consumer का हो — React Table, Downshift, Formik का
  `<Field>`। Library behaviour रखती है, तुम हर DOM node रखते हो।
- **जब value पूरे subtree के लिए हो, एक component के लिए नहीं।** Hook एक component को value देता
  है; render prop list के हर item को अलग value दे सकता है।
- **जब component को ये तय करना हो कि children render हों भी या नहीं** — वही argument जो HOC का था,
  और यही वजह है कि `ErrorBoundary` render prop use करता है।
- **Virtualised lists**: `react-window` तुम्हें `({ index, style }) => <Row />` देता है क्योंकि
  `style` (absolute positioning) उसे control करना है और content तुम्हें।

---

### Syntax / minimal example — `children as a function`

```tsx
interface MousePositionProps {
  children: (position: { x: number; y: number }) => React.ReactNode;
}

function MousePosition({ children }: MousePositionProps) {
  const [position, setPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => setPosition({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  // `children` is a FUNCTION here, not JSX. Calling it is the whole pattern.
  return <>{children(position)}</>;
}

// Usage
<MousePosition>
  {({ x, y }) => <Tooltip left={x} top={y} />}
</MousePosition>
```

### Real-world e-commerce example — the project's ErrorBoundary, used two ways

```tsx
// A whole page fails: full-screen recovery.
<ErrorBoundary
  resetKeys={[location.pathname]}
  fallback={(error, reset) => (
    <ErrorPage title="Checkout is unavailable" message={error.message} onRetry={reset} />
  )}
>
  <CheckoutPage />
</ErrorBoundary>

// One recommendation widget fails: the rest of the product page must survive.
<ErrorBoundary
  fallback={() => <p className="text-sm text-neutral-500">Recommendations unavailable.</p>}
>
  <RelatedProducts productId={product.id} />
</ErrorBoundary>
```

Same boundary. Two completely different renders. That is what the render prop bought.

### Common mistakes

#### ❌ BROKEN — an inline render prop defeats memoization on the child

```tsx
const MemoizedList = memo(List);

function Page() {
  return (
    // A new function identity every render. `MemoizedList` re-renders every time,
    // and now you pay the memo comparison for nothing.
    <MemoizedList renderItem={(item) => <Row item={item} />} />
  );
}
```

#### ✅ FIXED

```tsx
function Page() {
  const renderItem = useCallback((item: Item) => <Row item={item} />, []);
  return <MemoizedList renderItem={renderItem} />;
}
```

### Performance considerations

- A render prop is a function called **during the parent's render**. Everything it returns is
  reconciled as a child of the render-prop component, so a heavy render prop is a heavy render.
- The function identity problem above is the main one. If the render-prop component is memoized,
  the render prop itself must be stable.
- Render-prop components add a fiber to the tree, same as HOCs. Nesting five of them costs five
  extra render passes on every update.

### When to use / when NOT to use

| Use render props | Do NOT use render props |
|---|---|
| Headless components — consumer owns all markup | Sharing plain stateful logic — **use a hook** |
| The component must decide whether children render at all | You would nest more than two of them |
| Per-item values in a list (a hook can't do this) | You are just avoiding learning hooks |
| Class components (error boundaries) | Anything a `useX()` returning a value can do |

**Blunt version:** render props are alive and well inside *libraries*. In your own application
code, if you're passing a function as `children` to share logic, you probably want a hook.

---

## 3. Custom Hooks — the modern replacement

### 🇬🇧 English

**Concept.** A custom hook is a **function whose name starts with `use` and which calls other
hooks**. That's the entire definition. It has no special runtime; React just needs the naming
convention so the linter can enforce the Rules of Hooks.

**Why it exists.** It is the answer to the exact problem HOCs and render props were invented for:
**share stateful logic without changing the component tree**. That last clause is the whole win.
An HOC adds a component. A render prop adds a component. A custom hook adds **nothing** — your
tree is identical, your DevTools output is readable, and there is no wrapper hell because there
is no wrapper.

**How it works internally.** There is no magic and this is worth being able to say precisely:
hooks are stored in a **linked list on the component's fiber**, indexed by *call order*. When
`useProductFilters()` calls `useState`, `useTransition`, `useMemo`, `useCallback`, those calls
land in the *calling component's* hook list, in order. That is why the Rules of Hooks exist —
call them conditionally and the indices shift, and render N+1's `useState` reads render N's
`useMemo` slot. A custom hook is not a "thing"; it is an **inlined sequence of hook calls**.

Corollary that catches people out: **two components calling the same custom hook do NOT share
state.** Each gets its own slots. `useToggle()` in two places is two independent toggles. If you
want shared state, you need Context or a store — the hook alone gives you shared *logic*, not
shared *state*.

**How this project uses it.** Everywhere. Some worth reading:

- `src/features/products/hooks/useProductFilters.ts:79` — the whole catalogue's filter state,
  read from and written to the URL. ~280 lines of genuinely non-trivial logic, exposed as one
  hook returning a typed object. The page (`src/features/products/pages/CatalogPage.tsx:24`) is
  four hook calls and some JSX.
- `src/features/products/hooks/useAddToCart.ts:27` — the cart write path, returning a
  `useCallback`-stable `addToCart` and a derived `cartQuantities` map.
- `src/hooks/useDebounce.ts:26` — value debounce; `:68` — callback debounce.
- `src/hooks/useWhyDidYouUpdate.ts:35` — a debugging hook.
- `src/hooks/useControllableState.ts:55` — the controlled/uncontrolled duality.

### 🇮🇳 हिंदी

**Concept.** Custom hook एक ऐसा **function है जिसका नाम `use` से शुरू होता है और जो दूसरे hooks
call करता है**। परिभाषा बस इतनी है। इसका कोई special runtime नहीं है — React को बस naming
convention चाहिए ताकि linter Rules of Hooks लागू कर सके।

**ये exist क्यों करता है।** ठीक वही problem हल करने के लिए जिसके लिए HOC और render props बने थे:
**stateful logic share करो, बिना component tree बदले**। यही आख़िरी हिस्सा असली जीत है। HOC एक
component जोड़ता है। Render prop एक component जोड़ता है। Custom hook **कुछ नहीं जोड़ता** — tree
वैसा का वैसा, DevTools साफ़, और wrapper hell का सवाल ही नहीं क्योंकि wrapper है ही नहीं।

**अंदर कैसे काम करता है।** कोई जादू नहीं, और ये precisely बोल पाना interview में काम आता है:
hooks component के **fiber पर एक linked list में** store होते हैं, और index **call order** से तय
होता है। जब `useProductFilters()` अंदर `useState`, `useTransition`, `useMemo` call करता है, तो वो
सब *calling component* की hook list में, order से जाते हैं। इसीलिए Rules of Hooks हैं — conditionally
call करोगे तो indices खिसक जाएँगे, और render N+1 का `useState` render N के `useMemo` वाले slot से
पढ़ेगा। Custom hook कोई "चीज़" नहीं है; वो बस **hook calls का inline sequence** है।

इससे निकलने वाली एक बात जो लोग भूल जाते हैं: **एक ही custom hook को दो components call करें तो
state share नहीं होती।** दोनों को अपने-अपने slots मिलते हैं। दो जगह `useToggle()` = दो अलग toggles।
Shared state चाहिए तो Context या store चाहिए — hook अकेले shared *logic* देता है, shared *state* नहीं।

**ये project इसे कैसे use करता है।** हर जगह। ख़ास तौर पर `useProductFilters.ts:79` — पूरे catalogue
की filter state, URL से पढ़ी और URL में लिखी जाती है। ~280 lines की गंभीर logic, बाहर से एक hook
जो typed object देता है। और page (`CatalogPage.tsx:24`) सिर्फ़ चार hook calls और JSX है।

---

### Broken vs fixed — the same feature, three ways

#### The HOC way (2016)

```tsx
export default compose(
  withRouter,
  connect(mapStateToProps, mapDispatchToProps),
  withStyles(styles),
  withAuth,
)(CatalogPage);
// Four wrappers. Where does `classes` come from? Where does `dispatch`? Good luck.
```

#### The render-prop way (2018)

```tsx
<Router>{(router) => (
  <CartConsumer>{(cart) => (
    <AuthConsumer>{(auth) => <CatalogPage {...router} {...cart} {...auth} />}</AuthConsumer>
  )}</CartConsumer>
)}</Router>
```

#### ✅ The hook way (this project — `src/features/products/pages/CatalogPage.tsx:23`)

```tsx
export function CatalogPage() {
  const filters = useProductFilters();
  const { data, isPending, isFetching, isPlaceholderData, isError, error, refetch } =
    useProducts(filters.query);
  const categories = useCategories();
  const { addToCart, cartQuantities } = useAddToCart();
  // ...render
}
```

Four lines. Zero wrappers. Every source of every value is visible on the line that produces it.

### Common mistakes

#### ❌ BROKEN — a custom hook that returns an unstable object

```tsx
export function useAddToCart() {
  const dispatch = useAppDispatch();
  // 🔥 New function identity every render. Every memoized ProductCard re-renders.
  const addToCart = (product: Product) => dispatch(addItem({ product, quantity: 1 }));
  return { addToCart };
}
```

#### ✅ FIXED — exactly what the project does (`src/features/products/hooks/useAddToCart.ts:40`)

```tsx
const addToCart = useCallback(
  (product: Product) => {
    dispatch(addItem({ product, quantity: 1 }));
    dispatch(openCart());
    toast(`${product.title} added to cart`, 'success');
  },
  [dispatch, toast],   // both stable for the app's lifetime
);
```

The file's own comment says it best: *"`React.memo` on the child is worthless without a stable
handler from the parent."*

### Performance considerations

- A custom hook that returns a **new object literal** every render (`return { a, b }`) is fine
  *if* the consumer destructures it. It is a bug if the consumer passes the whole object to a
  memoized child. Prefer returning primitives and `useCallback`/`useMemo`-stable values.
- Custom hooks compose, and so do their costs. `useProductFilters` internally runs `useMemo` over
  the search params on every render — cheap, but not free. Know what your hook does.

### When to use / when NOT to use

**Use a custom hook** for essentially all logic reuse in modern React. That is not hedging; it
is the correct default.

**Do NOT** reach for one when:
- the logic is used exactly once and has no state — it's a **plain function**, not a hook. If it
  doesn't call a hook, don't name it `use*`.
- you need to *replace* the render → HOC.
- you need per-item scoped values in a list → render prop.

---

## 4. Compound Components

### 🇬🇧 English

**Concept.** A set of components designed to be used **together**, where the parent implicitly
shares state with its children — usually via Context — so the consumer never has to wire it up.
`<Tabs>` + `<Tabs.List>` + `<Tabs.Tab>` + `<Tabs.Panel>`. The parent knows which tab is active;
the children just ask.

**Why it exists.** To kill the **God component with 15 props**. Watch this happen in slow motion:

```tsx
// v1 — reasonable
<Card title="Order #1024" />
// v2 — a designer wants a status badge next to the title
<Card title="Order #1024" headerAction={<Badge>Shipped</Badge>} />
// v3 — and a footer
<Card title="…" headerAction={…} footer={<Button>Track</Button>} />
// v6 — six months later
<Card
  title="Order #1024" titleClassName="text-lg" headerAction={<Badge/>}
  headerAlign="between" hasDivider divider="dashed" footer={<Button/>}
  footerAlign="end" footerBg="muted" bodyPadding="sm" isCollapsible
  defaultCollapsed collapseIcon={<Chevron/>} onCollapse={fn} ...
/>
```

Fifteen props exist only to describe a layout the caller **could have just written in JSX**.
Every new consumer need adds a sixteenth. The props have become a bad, private
re-implementation of JSX. That is the disease compound components cure.

**How it works internally.** Two mechanisms, and it is worth knowing they are independent:

1. **Namespacing** — `Card.Header = CardHeader`, done with `Object.assign`. This is *purely
   ergonomic*: one import, and the relationship is obvious. It shares no state.
2. **Implicit state sharing** — the root creates a Context; the children `useContext` it. This is
   what lets `<Tabs.Panel value="reviews">` know whether it should render, without the consumer
   passing it `activeTab`.

**This project deliberately shows both, in the same folder, and the contrast is the lesson.**

**`Card` is compound WITHOUT context** (`src/components/ui/Card.tsx:85`):

```tsx
export const Card = Object.assign(CardRoot, {
  Header: CardHeader,
  Body: CardBody,
  Footer: CardFooter,
});
```

The file's own comment (`src/components/ui/Card.tsx:24`) explains why: *"Note this Card
deliberately does NOT use context: the parts share no state, only visual language, so context
would be ceremony with no payoff."* `Card.Header` doesn't need to know anything about `Card`. It
just needs to look like a card header.

**`Tabs` is compound WITH context** (`src/components/ui/Tabs.tsx:38`), because the parts
genuinely need shared state:

```tsx
interface TabsContextValue {
  value: string;
  setValue: (value: string) => void;
  baseId: string;
  registerTab: (value: string) => void;
  orderedValues: React.RefObject<string[]>;
}
const TabsContext = createContext<TabsContextValue | null>(null);
```

`Tabs.Tab` must know if it is active. `Tabs.Panel` must know whether to render. Both need a
shared id prefix so `aria-controls`/`aria-labelledby` line up. Without context, the consumer
would have to hand-thread `value`, `onChange` and `baseId` through every child at every call
site — i.e. maintain by hand the exact wiring the component exists to hide.

**The guard rail** (`src/components/ui/Tabs.tsx:40`) — every compound component needs this:

```tsx
function useTabsContext(component: string) {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error(`<Tabs.${component}> must be rendered inside a <Tabs> provider.`);
  }
  return context;
}
```

Without it, a stray `<Tabs.Tab>` outside a `<Tabs>` gets `null`, `aria-controls` becomes
`undefined`, and nothing visibly breaks — you find it in an accessibility audit six months later.
Fail loudly at first render instead.

`Accordion` (`src/components/ui/Accordion.tsx:24`) is the third case: context, but a *disclosure*
model rather than a tabs model — several items open at once, no roving tabindex, no `role="tab"`.
The comment at the top explains precisely why accordions are not tabs.

**And `src/patterns/compound/ProductFilterPanel.tsx` is the e-commerce case, end to end.** It is
the direct answer to the God component above: a filter panel exposed as
`<Filters.Search />`, `<Filters.Category />`, `<Filters.InStock />`, `<Filters.Reset />`,
`<Filters.ResultCount />` — each a slot the caller arranges freely — with the shared filter state
travelling implicitly through a context created at `src/patterns/compound/ProductFilterPanel.tsx:87`
and guarded by a `useFilters(part)` hook at `:90` that throws if a part is used outside the root.
Note it is also **controlled** (`value` + `onChange` at `:112`), which is what lets the catalogue
drive it from the URL.

### 🇮🇳 हिंदी

**Concept.** ऐसे components का set जो **साथ में** use होने के लिए बने हैं, जहाँ parent अपनी state
children के साथ implicitly share करता है — आम तौर पर Context से — ताकि consumer को wiring करनी ही
न पड़े। `<Tabs>` + `<Tabs.List>` + `<Tabs.Tab>` + `<Tabs.Panel>`। Parent को पता है कौन-सा tab
active है; children बस पूछ लेते हैं।

**ये exist क्यों करता है।** **15 props वाले God component** को मारने के लिए। ये बीमारी धीरे-धीरे
फैलती है: पहले `<Card title>`, फिर `headerAction`, फिर `footer`, छह महीने बाद पंद्रह props जो
सिर्फ़ एक layout describe कर रही हैं — वो layout जो caller **JSX में सीधे लिख ही सकता था**। हर नया
consumer एक और prop माँगता है। Props धीरे-धीरे JSX का घटिया, private re-implementation बन जाती हैं।
यही बीमारी compound components ठीक करते हैं।

**अंदर कैसे काम करता है।** दो mechanism हैं, और ये जानना ज़रूरी है कि दोनों अलग-अलग हैं:

1. **Namespacing** — `Card.Header = CardHeader`, `Object.assign` से। ये **सिर्फ़ ergonomic** है:
   एक import, और रिश्ता साफ़ दिखता है। इसमें कोई state share नहीं होती।
2. **Implicit state sharing** — root एक Context बनाता है; children उसे `useContext` करते हैं। यही
   वो चीज़ है जिससे `<Tabs.Panel value="reviews">` को पता चल जाता है कि render होना है या नहीं,
   बिना consumer के `activeTab` pass किए।

**ये project जान-बूझकर दोनों दिखाता है, एक ही folder में — और यही contrast असली सीख है।**

**`Card` context के *बिना* compound है** (`src/components/ui/Card.tsx:85`)। File का अपना comment
कहता है: parts के बीच कोई state share नहीं होती, सिर्फ़ visual language share होती है — तो context
सिर्फ़ ceremony होगा, फ़ायदा शून्य। `Card.Header` को `Card` के बारे में कुछ जानने की ज़रूरत ही नहीं।

**`Tabs` context के *साथ* compound है** (`src/components/ui/Tabs.tsx:38`), क्योंकि यहाँ parts को
सच में shared state चाहिए: `Tabs.Tab` को पता होना चाहिए कि वो active है या नहीं, `Tabs.Panel` को
पता होना चाहिए कि render करे या नहीं, और दोनों को shared id prefix चाहिए ताकि
`aria-controls`/`aria-labelledby` मैच करें। Context के बिना consumer को हर call site पर हर child
में `value`, `onChange`, `baseId` हाथ से threading करनी पड़ेगी — यानी वही wiring जो component छिपाने
के लिए बना था।

**Guard rail** (`src/components/ui/Tabs.tsx:40`) — हर compound component में ये होना चाहिए। अगर
`<Tabs.Tab>` `<Tabs>` के बाहर लिख दिया, तो context `null` आएगा, `aria-controls` `undefined` हो
जाएगा, और दिखने में कुछ नहीं टूटेगा — पता छह महीने बाद accessibility audit में चलेगा। इसलिए पहले
ही render पर ज़ोर से fail करो।

---

### Syntax / minimal example

```tsx
const CounterContext = createContext<{ count: number; inc: () => void } | null>(null);

function useCounterContext(part: string) {
  const ctx = useContext(CounterContext);
  if (!ctx) throw new Error(`<Counter.${part}> must be inside <Counter>`);
  return ctx;
}

function CounterRoot({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const inc = useCallback(() => setCount((c) => c + 1), []);
  const value = useMemo(() => ({ count, inc }), [count, inc]); // memoize or every child re-renders
  return <CounterContext.Provider value={value}>{children}</CounterContext.Provider>;
}

const Count = () => <span>{useCounterContext('Count').count}</span>;
const Button = () => <button onClick={useCounterContext('Button').inc}>+1</button>;

export const Counter = Object.assign(CounterRoot, { Count, Button });

// Usage — the consumer never sees `count` or `inc`.
<Counter>
  <Counter.Count />
  <Counter.Button />
</Counter>
```

### Real-world e-commerce example — the product detail page

```tsx
<Tabs defaultValue="details">
  <Tabs.List>
    <Tabs.Tab value="details">Details</Tabs.Tab>
    <Tabs.Tab value="specs">Specifications</Tabs.Tab>
    <Tabs.Tab value="reviews">Reviews ({product.ratingCount})</Tabs.Tab>
  </Tabs.List>

  <Tabs.Panel value="details"><ProductDescription product={product} /></Tabs.Panel>
  <Tabs.Panel value="specs"><SpecTable specs={product.specs} /></Tabs.Panel>
  <Tabs.Panel value="reviews"><ReviewList productId={product.id} /></Tabs.Panel>
</Tabs>
```

Now compare the God-component alternative:

```tsx
<Tabs
  tabs={[
    { id: 'details', label: 'Details', content: <ProductDescription /> },
    { id: 'specs', label: 'Specifications', content: <SpecTable /> },
  ]}
  activeTab={active} onTabChange={setActive} tabClassName="…" panelClassName="…"
  renderTabLabel={…} renderPanel={…}
/>
```

Every customisation the caller wants becomes a new prop, a new `render*` callback, or a fork.
The compound version needs none of them: the caller just writes JSX.

### Common mistakes

#### ❌ BROKEN — the context value is a fresh object every render

```tsx
function TabsRoot({ children }: { children: ReactNode }) {
  const [value, setValue] = useState('');
  // 🔥 New object identity every render → EVERY consumer re-renders, always.
  return (
    <TabsContext.Provider value={{ value, setValue, baseId }}>
      {children}
    </TabsContext.Provider>
  );
}
```

#### ✅ FIXED

```tsx
const contextValue = useMemo(
  () => ({ value, setValue, baseId, registerTab, orderedValues }),
  [value, baseId, registerTab],
);
return <TabsContext.Provider value={contextValue}>{children}</TabsContext.Provider>;
```

> Honest note about the project's own code: `src/components/ui/Tabs.tsx:87` passes the value
> inline. For a tabs widget with a handful of children whose only state change *is* the thing
> every child cares about, that is a defensible call — every consumer would re-render anyway
> when `value` changes. `src/context/AuthContext.tsx:195` **does** memoize, because there the
> consumers vastly outnumber the changes. Know the difference; don't cargo-cult either.

#### ❌ BROKEN — trying to inspect children with `React.Children.map` + `cloneElement`

```tsx
// The 2017 way to do implicit state sharing.
return React.Children.map(children, (child) =>
  cloneElement(child as ReactElement, { activeTab, onSelect }),
);
```

It breaks the moment anyone wraps a child in a `<div>`, a `<Fragment>`, or their own component —
because `Children.map` only sees *direct* children. Context works at any depth. Use Context.

### Performance considerations

- Every context consumer re-renders when the context value changes. In a compound component that
  is usually correct (they all care about `value`), but it means you should not put unrelated
  state in the same context. See **`ToastContext`'s split** in `docs/06-state-management.md`.
- The `Object.assign` namespacing has **zero** runtime cost.
- A compound component with a deep tree of context consumers is still cheaper than a God
  component that re-renders everything because one of its 15 props changed.

### When to use / when NOT to use

| Use compound components | Do NOT use compound components |
|---|---|
| The component has **parts** with a layout the caller should control (`Card`, `Tabs`, `Accordion`, `Select`, `Menu`) | The component is a leaf with no internal structure (`Button`, `Badge`, `Spinner`) |
| You catch yourself adding a 6th layout prop | The parts share no state AND no visual grouping — just export two components |
| Building a design system | You'd need context for parts that don't need shared state (see `Card` — namespacing alone was enough) |

---

## 5. Controlled vs Uncontrolled Components

### 🇬🇧 English

**Concept.**

- **Controlled**: the value lives in **React state**. The DOM node is a pure projection of it.
  `<input value={state} onChange={e => setState(e.target.value)} />`. React is the single source
  of truth.
- **Uncontrolled**: the value lives in the **DOM node**. React sets an initial value
  (`defaultValue`) and then stays out of the way; you read the value when you need it, via a
  `ref` or on form submit. The DOM is the source of truth.

**The real trade-off — and this is the interview answer.** It is **a render per keystroke** vs
**reading from the DOM when you need it**.

A controlled input in a component that renders 60 product cards means: keypress → `setState` →
re-render the component → re-render its whole subtree → reconcile → commit. On a 50-field form
where all fields live in one parent's state, **every keystroke in any field re-renders all 50
fields.** That is the actual, measurable reason "big forms in React are slow".

An uncontrolled input does none of that. The browser handles the keystroke natively (which it is
extremely good at — it has done nothing else for 30 years), React renders **zero times**, and you
read `inputRef.current.value` or the `FormData` when the user submits.

**"How do you make a 50-field form fast?"** — the answer is **make it uncontrolled**, and the
answer in practice is **react-hook-form**, which is uncontrolled by design. It registers each
input with a ref, subscribes to native DOM events, keeps values in a mutable store *outside*
React, and only re-renders the components that actually need to change (a field with a new error).
It is not "a nicer API for controlled forms" — its entire performance story *is* the fact that it
is uncontrolled. That is why it beats Formik (which was controlled) by an order of magnitude on
large forms.

**How this project uses it.**

**Controlled — `src/features/products/components/SearchBar.tsx:40`.** And the file justifies it,
because you should always be able to:

> *"THIS one must be controlled, for three independent reasons, any one of which is enough:*
> 1. *THE VALUE HAS TO FLOW BACKWARDS.* The URL is the source of truth. Back button, "clear all",
>    removing a filter chip — none of those happen inside the input, and an uncontrolled input
>    would never hear about them.
> 2. *THE CLEAR BUTTON.* A sibling has to blank the field.
> 3. *THE PARENT NEEDS THE VALUE ON EVERY KEYSTROKE*, because the debounce that feeds the URL is
>    downstream of it."

**Uncontrolled — `src/features/auth/pages/LoginPage.tsx:33`**, via react-hook-form:

```tsx
const {
  register,          // ← returns { ref, name, onChange, onBlur } — a REF, not a value
  handleSubmit,
  setError,
  formState: { errors, isSubmitting },
} = useForm<LoginFormValues>({
  resolver: zodResolver(loginSchema),
  mode: 'onBlur',
  reValidateMode: 'onChange',
  shouldFocusError: true,
  defaultValues: { email: '', password: '' },
});
```

`register('email')` spreads a **ref** onto the input. React never sees the keystrokes.

**The classic warning — uncontrolled → controlled.**

```
Warning: A component is changing an uncontrolled input to be controlled. This is likely caused
by the value changing from undefined to a defined value, which should not happen.
```

**Why it happens:** React decides which mode an input is in by checking whether `value` is
`undefined` **on the first render**. If your state starts as `undefined` (because the data is
still loading) and later becomes `"lamp"`, the input starts uncontrolled and becomes controlled
mid-life.

**Why it actually matters** (the part people can't explain): React manages the two kinds of node
differently. When it flips modes, it **re-attaches its value management to the DOM node**, and
setting `node.value` imperatively **resets the selection range to the end of the text**. So the
user is typing in the middle of a word, the async default arrives, and **their cursor jumps to
the end.** They then delete the wrong characters. That's the cursor-jump bug, and it is a real
bug report you will get from real users.

**The live demo** is `src/patterns/controlled-uncontrolled/ControlledUncontrolledDemo.tsx`, and
`src/patterns/controlled-uncontrolled/HybridInput.tsx:42` is the component that supports **both**
modes — the same duality `useControllableState` provides (§6).

`src/hooks/useControllableState.ts:66` freezes the decision in a ref and screams in dev:

```tsx
const isControlledRef = useRef(isControlled);

if (import.meta.env.DEV && isControlledRef.current !== isControlled) {
  console.error(
    `[useControllableState] ${name} is changing from ` +
      `${isControlledRef.current ? 'CONTROLLED to UNCONTROLLED' : 'UNCONTROLLED to CONTROLLED'}. ...`,
  );
}
```

The fix at the call site is always the same: **seed your state with `''`, never `undefined`.**

### 🇮🇳 हिंदी

**Concept.**

- **Controlled**: value **React state** में रहती है। DOM node उसका projection भर है।
  `<input value={state} onChange={...} />`. React ही single source of truth है।
- **Uncontrolled**: value **DOM node** में रहती है। React सिर्फ़ initial value (`defaultValue`)
  देता है और फिर हट जाता है; तुम ज़रूरत पड़ने पर `ref` से या submit पर value पढ़ लेते हो। DOM ही
  source of truth है।

**असली trade-off — और यही interview का जवाब है।** मुक़ाबला है: **हर keystroke पर एक render** बनाम
**ज़रूरत पड़ने पर DOM से पढ़ लेना**।

Controlled input अगर ऐसे component में है जो 60 product cards render करता है, तो हर keypress पर:
`setState` → component re-render → पूरा subtree re-render → reconcile → commit। और 50-field वाले
form में जहाँ सारी fields एक parent की state में हैं, **किसी भी एक field में एक keystroke पचासों
fields को re-render करता है।** यही असली, नापी जा सकने वाली वजह है कि "React में बड़े forms slow
होते हैं"।

Uncontrolled input में ये कुछ नहीं होता। Browser keystroke native तरीके से संभालता है (जिसमें वो
बेहद अच्छा है — 30 साल से यही कर रहा है), React **शून्य बार** render करता है, और submit पर तुम
`inputRef.current.value` या `FormData` पढ़ लेते हो।

**"50-field form को fast कैसे बनाओगे?"** — जवाब: **uncontrolled बनाओ**। और practice में जवाब है
**react-hook-form**, जो design से ही uncontrolled है। वो हर input को ref से register करता है,
native DOM events सुनता है, values को React के *बाहर* एक mutable store में रखता है, और सिर्फ़ उन्हीं
components को re-render करता है जिन्हें सच में बदलना है (जैसे जिस field पर नई error आई)। ये "controlled
forms का बेहतर API" नहीं है — इसकी पूरी performance story **यही है कि वो uncontrolled है**। इसीलिए
वो बड़े forms पर Formik (जो controlled था) से दस गुना तेज़ है।

**ये project इसे कैसे use करता है।** `SearchBar.tsx:40` **controlled** है, और file ख़ुद तीन कारण
गिनाती है (value को URL से पीछे की तरफ़ बहना है; clear button एक sibling है; parent को हर keystroke
चाहिए क्योंकि debounce उसके downstream है)। `LoginPage.tsx:33` **uncontrolled** है — react-hook-form
के ज़रिए। `register('email')` input पर एक **ref** फैलाता है, value नहीं। React को keystrokes दिखते
ही नहीं।

**वो classic warning — uncontrolled से controlled।** React पहले render पर देखता है कि `value`
`undefined` है या नहीं — उसी से mode तय होता है। अगर state शुरू में `undefined` है (क्योंकि data
अभी load हो रहा है) और बाद में `"lamp"` बन जाती है, तो input uncontrolled शुरू होकर बीच में
controlled बन जाता है।

**ये सच में क्यों मायने रखता है** (यही हिस्सा लोग explain नहीं कर पाते): React दोनों तरह के nodes
को अलग तरीके से manage करता है। Mode बदलते ही वो DOM node पर अपना value-management दोबारा जोड़ता
है, और `node.value` को imperatively set करने से **selection range text के आख़िर में चला जाता है**।
यानी user बीच शब्द में टाइप कर रहा था, async default आ गया, और **उसका cursor उछल कर आख़िर में चला
गया।** फिर वो ग़लत characters delete करता है। यही cursor-jump bug है, और ये असली users से आने वाली
असली bug report है।

`src/hooks/useControllableState.ts:66` इसी decision को ref में freeze कर देता है और dev में ज़ोर से
चीख़ता है। Call site पर fix हमेशा एक ही होता है: **state को `''` से seed करो, `undefined` से कभी नहीं।**

---

### Broken vs fixed

#### ❌ BROKEN — the async default value

```tsx
function EditProductForm({ slug }: { slug: string }) {
  const { data: product } = useProduct(slug);
  //  undefined on the first render, a string after the fetch resolves.
  const [title, setTitle] = useState(product?.title);

  // Renders as UNCONTROLLED (value === undefined), flips to CONTROLLED. Warning + cursor jump.
  return <input value={title} onChange={(e) => setTitle(e.target.value)} />;
}
```

#### ✅ FIXED (option A) — always have a value

```tsx
const [title, setTitle] = useState('');           // never undefined
useEffect(() => { if (product) setTitle(product.title); }, [product]);
return <input value={title} onChange={(e) => setTitle(e.target.value)} />;
```

#### ✅ FIXED (option B — better) — don't render until you have the data

```tsx
const { data: product, isPending } = useProduct(slug);
if (isPending || !product) return <FormSkeleton />;
return <EditForm defaultValues={product} />;   // mounts once, with real data
```

#### ✅ FIXED (option C — best for a big form) — go uncontrolled

```tsx
const { register, handleSubmit } = useForm({
  values: product,   // react-hook-form syncs this for you, no cursor jump
});
return <input {...register('title')} />;
```

#### ❌ BROKEN — `value` with no `onChange`

```tsx
<input value={query} />
// React logs: "You provided a `value` prop to a form field without an `onChange` handler."
// The input is now read-only. Every keypress is swallowed. Users think the site is broken.
```

#### ✅ FIXED

```tsx
<input value={query} onChange={(e) => setQuery(e.target.value)} />
// or, if it really is read-only, say so:
<input value={query} readOnly />
```

### Performance considerations

- **Controlled** = one React render per keystroke. On a small, isolated component, that is
  completely fine and you should not contort your code to avoid it. On a large subtree, it is the
  bottleneck.
- The fix is usually **not** memoization — it is **moving the state down**. If only the input
  cares about `query`, put `useState` in the input's own component, not in the page. State that
  lives high re-renders everything below it.
- `src/features/products/hooks/useProductFilters.ts:215` is the pragmatic middle ground: the raw
  keystrokes live in **local** `useState` (so the input is instant), and only the **debounced,
  settled** value is written to the URL (so the 60-card grid re-renders once, not once per
  character).

### When to use / when NOT to use

| Controlled | Uncontrolled |
|---|---|
| You need the value on every keystroke (search-as-you-type, live validation, character counter) | You only need the value on submit |
| The value must be settable from outside (URL, "clear all", a reset button) | The field is one of 50 and performance matters |
| You need to *transform* input (uppercase a coupon, mask a phone number, clamp a quantity) | You are integrating a non-React widget |
| Two widgets must agree on one value | File inputs (`<input type="file">` is **always** uncontrolled — you cannot set its value) |

**Blunt version:** React's docs pushed controlled inputs as the default for a decade, and the
whole community over-applied it. For a big form, uncontrolled is the correct engineering answer
and react-hook-form's popularity is the market agreeing.

---

## 6. `useControllableState` — how real design systems do it

### 🇬🇧 English

**Concept.** Every serious component library exposes the **same dual API**:

```tsx
<Select value={v} onChange={setV} />   // CONTROLLED   — the parent owns the state
<Select defaultValue="audio" />        // UNCONTROLLED — the component owns the state
```

Radix, Headless UI, MUI, Ant, react-aria — all of them. `useControllableState` is the ~20-line
hook that makes it work, and this project has it at `src/hooks/useControllableState.ts:55`.

**Why it exists.** Because picking one mode is wrong in both directions:

- **Controlled-only** forces every consumer to wire up `useState` even for a dropdown whose value
  they only read on submit. It is pure ceremony, and it is why people write wrapper components
  around your library.
- **Uncontrolled-only** makes it impossible to drive the component from outside — you cannot reset
  it on form clear, sync it to the URL, or make two widgets agree.

The dual API costs you one small hook and buys both.

**How it works internally.**

```tsx
export function useControllableState<T>({ value, defaultValue, onChange, name }) {
  const [uncontrolledValue, setUncontrolledValue] = useState<T>(defaultValue);

  // (1) `value !== undefined` decides the mode — NOT `value !== null`.
  const isControlled = value !== undefined;

  // (2) The mode is FROZEN on the first render.
  const isControlledRef = useRef(isControlled);
  // ...dev error if it ever changes

  const setValue = useCallback((next) => {
    const resolved = typeof next === 'function' ? next(currentRef.current) : next;
    if (Object.is(resolved, currentRef.current)) return;

    if (!isControlledRef.current) setUncontrolledValue(resolved);
    // (3) onChange fires in BOTH modes.
    onChangeRef.current?.(resolved);
  }, []);

  return [isControlled ? value : uncontrolledValue, setValue];
}
```

Three details separate a correct implementation from a broken one, and they are all in the
project's comments:

1. **`value !== undefined`, not `value !== null`.** `null` is a perfectly good controlled value
   ("nothing selected"). `undefined` is the only sentinel that can mean "the parent is not driving
   this."
2. **The mode is locked in on first render.** Anything else produces the cursor-jump bug from §5.
3. **`onChange` fires in both modes.** In controlled mode it is the only way the parent finds out.
   In uncontrolled mode the parent isn't *driving* the value, but it very often wants to *observe*
   it (analytics, an "unsaved changes" flag). A hook that only calls `onChange` when controlled is
   subtly, quietly broken.

**The fourth detail, and it's the subtle one** (`src/hooks/useControllableState.ts:100`):

> *"In controlled mode we do NOT setState locally as the source of truth — we tell the parent and
> wait for the new `value` prop to come back down. That round trip is what gives the parent the
> power to REJECT or TRANSFORM the change (clamp a quantity to stock, uppercase a coupon code).
> Optimistically updating local state here would break that, and is the bug that makes
> 'controlled' components feel uncontrollable."*

**How Radix / Headless UI actually compose this.** The full recipe is:

**Compound components** (the parts) **+ Context** (implicit state sharing) **+
`useControllableState`** (the dual API) **+ a headless core** (no styles).

```
<Select>                       ← root: owns useControllableState + provides Context
  <Select.Trigger />           ← reads value from Context
  <Select.Content>             ← reads open state from Context, portals itself
    <Select.Item value="a" />  ← reads value, calls setValue from Context
  </Select.Content>
</Select>
```

That is the entire architecture of a modern design system, and this project has every ingredient:
compound (`Tabs.tsx`), context (`Tabs.tsx:38`), controllable state (`useControllableState.ts`),
portals (`Modal.tsx:85`), and the a11y machinery (`useDialogA11y.ts`).

### 🇮🇳 हिंदी

**Concept.** हर गंभीर component library **एक ही dual API** देती है: `value` + `onChange` दो तो
component **controlled**; सिर्फ़ `defaultValue` दो तो **uncontrolled**। Radix, Headless UI, MUI,
Ant, react-aria — सब। `useControllableState` वही ~20 lines का hook है जो ये चलाता है, और इस project
में वो `src/hooks/useControllableState.ts:55` पर है।

**ये exist क्यों करता है।** क्योंकि किसी एक mode को चुनना दोनों तरफ़ से ग़लत है:

- **सिर्फ़ controlled** रखोगे तो हर consumer को `useState` लिखना पड़ेगा — यहाँ तक कि उस dropdown
  के लिए भी जिसकी value वो सिर्फ़ submit पर पढ़ता है। ये सिर्फ़ ceremony है, और यही वजह है कि लोग
  तुम्हारी library के ऊपर अपने wrapper components लिख लेते हैं।
- **सिर्फ़ uncontrolled** रखोगे तो component को बाहर से चलाना नामुमकिन हो जाएगा — form clear पर
  reset नहीं कर पाओगे, URL से sync नहीं कर पाओगे, दो widgets को एक-दूसरे से agree नहीं करा पाओगे।

Dual API की क़ीमत एक छोटा hook है, और फ़ायदा दोनों।

**अंदर कैसे काम करता है।** तीन बातें सही implementation को टूटे हुए से अलग करती हैं:

1. **`value !== undefined` mode तय करता है — `value !== null` नहीं।** `null` एक बिल्कुल valid
   controlled value है ("कुछ select नहीं है")। सिर्फ़ `undefined` ही वो sentinel है जिसका मतलब है
   "parent इसे नहीं चला रहा"।
2. **Mode पहले render पर freeze हो जाता है।** वरना §5 वाला cursor-jump bug आएगा।
3. **`onChange` दोनों modes में चलता है।** Controlled में तो वही parent तक ख़बर पहुँचाने का इकलौता
   रास्ता है। Uncontrolled में parent value *चला* नहीं रहा, लेकिन अक्सर उसे value *देखनी* होती है
   (analytics, "unsaved changes" flag)। जो hook सिर्फ़ controlled में `onChange` call करे, वो चुपचाप
   टूटा हुआ है।

**चौथी बात, और यही सबसे सूक्ष्म है** (`useControllableState.ts:100`): controlled mode में हम local
state को source of truth बनाकर set **नहीं** करते — हम parent को बताते हैं और नए `value` prop के
नीचे आने का इंतज़ार करते हैं। यही round trip parent को ताक़त देता है कि वो change को **reject या
transform** कर सके (quantity को stock पर clamp कर दे, coupon code को uppercase कर दे)। यहाँ
optimistically local state update कर दोगे तो वो ताक़त छीन लोगे — और यही वो bug है जिससे "controlled"
components "uncontrollable" महसूस होने लगते हैं।

**Radix / Headless UI असल में इसे कैसे compose करते हैं:** **Compound components** (parts) +
**Context** (implicit state sharing) + **`useControllableState`** (dual API) + **headless core**
(कोई styles नहीं)। यही पूरा architecture है एक modern design system का — और इस project में हर
ingredient मौजूद है।

---

### Real-world e-commerce example — the quantity stepper

```tsx
function QuantityStepper({ value, defaultValue = 1, onChange, max }: QuantityStepperProps) {
  const [quantity, setQuantity] = useControllableState({
    value,
    defaultValue,
    onChange,
    name: 'QuantityStepper',
  });

  return (
    <div className="flex items-center gap-2">
      <button onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
      <span>{quantity}</span>
      <button onClick={() => setQuantity((q) => q + 1)} disabled={quantity >= max}>+</button>
    </div>
  );
}
```

Now both of these work, and the *cart page* gets to clamp to stock:

```tsx
// Uncontrolled — the product page just wants a number on "Add to cart".
<QuantityStepper defaultValue={1} max={product.stock} />

// Controlled — the cart line is the source of truth, and it CLAMPS.
<QuantityStepper
  value={line.quantity}
  max={line.stock}
  onChange={(q) => dispatch(setQuantity({ productId: line.productId, quantity: q }))}
/>
```

That clamp is only possible because the controlled path round-trips through the parent — exactly
the point made in the hook's comment. And `src/store/cartSlice.ts:84` does the clamping:
`line.quantity = Math.min(action.payload.quantity, line.stock);`

### Common mistakes

#### ❌ BROKEN — optimistically setting local state in controlled mode

```tsx
const setValue = (next: T) => {
  setUncontrolledValue(next);  // 🔥 runs even when controlled
  onChange?.(next);
};
```

The parent tries to clamp `quantity` to 5, but the component already rendered 6 from its own
state. Now the display says 6, the store says 5, and they disagree until something else re-renders.

#### ✅ FIXED — `src/hooks/useControllableState.ts:97`

```tsx
if (!isControlledRef.current) {
  setUncontrolledValue(resolved);
}
onChangeRef.current?.(resolved);
```

### Performance considerations

- The returned `setValue` is `useCallback`'d with an **empty dep array** — it reads current values
  from refs. That means it is referentially stable forever and can be passed to a memoized child
  without breaking `React.memo`. This is deliberate and it is the whole reason for the ref dance
  at `src/hooks/useControllableState.ts:79-83`.
- The `Object.is(resolved, currentRef.current)` early-return at `:95` prevents a no-op change from
  churning a render.

### When to use / when NOT to use

**Use it** for every component in a shared design system that has a "value".

**Don't use it** for a one-off component inside one feature. If only one call site exists, pick a
mode and move on — the dual API is a *library* concern.

---

## 7. The State Reducer pattern

### 🇬🇧 English

**Concept.** Two related things travel under this name, and interviewers mean either. Be ready
for both.

**(a) The reducer as a state pattern (`useReducer`).** Instead of N `useState` calls that can
contradict each other, you have **one state object** and **one pure function** that maps
`(state, action) → newState`. All transitions are explicit and centralised.

**(b) The State Reducer pattern (Kent C. Dodds' inversion of control).** A component accepts a
`stateReducer` prop, letting the **consumer intercept and override** the component's internal
state transitions — without forking the component. This is the deepest level of customisation a
component can offer.

**Why (a) exists.** `src/context/AuthContext.tsx:14` states it exactly right, and it is the answer
interviewers are listening for:

> *"With useState you would carry `user`, `isLoading`, `error` and `isBootstrapping` as four
> independent pieces of state — and nothing stops them from contradicting each other.
> `isLoading: true` with a non-null `error` and a stale `user` is representable, and sooner or
> later an out-of-order response produces exactly that. A reducer makes the transitions explicit
> and the impossible states unreachable: the status is ONE value, and every action moves it
> deterministically. That 'make illegal states unrepresentable' argument is the answer
> interviewers are listening for when they ask 'when would you pick useReducer over useState?' —
> not 'when state is complex'."*

Say that, not "when state is complex". "Complex" is not a criterion; **"multiple values that must
change together, or must never contradict"** is.

**How it works internally.** `useReducer(reducer, initialState)` stores `state` in a hook slot.
`dispatch` is stable for the component's lifetime (this matters — it can be safely omitted from
dep arrays and passed to memoized children). On dispatch, React calls `reducer(currentState,
action)`, and if the result is `Object.is`-equal to the current state, **it bails out of the
re-render entirely**.

**How this project uses (a).**

`src/context/AuthContext.tsx:50` — one status, six actions, exhaustively typed:

```tsx
type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated' | 'submitting';

type AuthAction =
  | { type: 'BOOTSTRAP_SUCCESS'; user: User }
  | { type: 'BOOTSTRAP_FAILURE' }
  | { type: 'SUBMIT' }
  | { type: 'AUTH_SUCCESS'; user: User }
  | { type: 'AUTH_FAILURE'; error: string }
  | { type: 'LOGOUT' };

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'SUBMIT':
      // Clearing the error on submit matters: leaving the previous "wrong password"
      // visible while the next attempt is in flight is a small but real UX bug.
      return { ...state, status: 'submitting', error: null };
    // ...
    default: {
      // Exhaustiveness check. Add an action type without a case and this line stops
      // compiling — the switch cannot silently fall through to a no-op.
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}
```

Note the `const exhaustive: never = action` trick. Add a seventh action type without handling it
and **the build breaks**. That is a compile-time guarantee that your state machine is total.

`src/context/ToastContext.tsx:26` — a reducer over an array, with a cap:

```tsx
function toastReducer(state: Toast[], action: ToastAction): Toast[] {
  switch (action.type) {
    case 'PUSH':
      // Cap the stack. An unbounded toast list is a real production failure mode: a
      // retry loop that fires a toast per failure will paper over the entire viewport.
      return [...state, action.toast].slice(-3);
    case 'DISMISS':
      return state.filter((toast) => toast.id !== action.id);
    default:
      return state;
  }
}
```

And of course Redux Toolkit's `createSlice` (`src/store/cartSlice.ts:37`) is a reducer — see
`docs/06-state-management.md` for Immer.

### 🇮🇳 हिंदी

**Concept.** इस नाम से दो चीज़ें चलती हैं और interviewer कोई भी पूछ सकता है। दोनों के लिए तैयार रहो।

**(a) Reducer एक state pattern के तौर पर (`useReducer`)।** N अलग-अलग `useState` जो एक-दूसरे को
झुठला सकें, उनकी जगह **एक state object** और **एक pure function** जो `(state, action) → newState`
करे। सारे transitions साफ़ और एक जगह।

**(b) State Reducer pattern (Kent C. Dodds वाला inversion of control)।** Component एक `stateReducer`
prop लेता है, जिससे **consumer उसके internal state transitions को बीच में पकड़ कर override** कर सकता
है — बिना component को fork किए। ये customisation का सबसे गहरा स्तर है जो कोई component दे सकता है।

**(a) क्यों exist करता है।** `src/context/AuthContext.tsx:14` का comment बिल्कुल सही जवाब देता है:
`useState` के साथ तुम्हारे पास `user`, `isLoading`, `error`, `isBootstrapping` — चार अलग-अलग states
होंगी, और कोई चीज़ उन्हें एक-दूसरे का खंडन करने से नहीं रोकती। `isLoading: true` + non-null `error`
+ पुराना `user` — ये combination representable है, और देर-सवेर कोई out-of-order response ठीक यही बना
देगा। Reducer transitions को explicit बना देता है और **impossible states को unreachable**: status
**एक** value है, और हर action उसे deterministically आगे बढ़ाता है।

Interview में यही बोलो — "make illegal states unrepresentable"। ये मत बोलो कि "जब state complex हो
जाए"। "Complex" कोई criterion नहीं है; criterion है: **"कई values जिन्हें साथ बदलना है, या जिन्हें
कभी एक-दूसरे का खंडन नहीं करना चाहिए"**।

**अंदर कैसे काम करता है।** `useReducer(reducer, initialState)` state को एक hook slot में रखता है।
`dispatch` component की पूरी ज़िंदगी के लिए **stable** है (ये अहम है — इसे dep arrays से हटाया जा
सकता है और memoized children को pass किया जा सकता है)। Dispatch पर React `reducer(currentState,
action)` चलाता है, और अगर नतीजा current state के `Object.is`-बराबर हुआ तो **वो re-render ही skip
कर देता है**।

**ये project (a) को कैसे use करता है।** `AuthContext.tsx:50` में एक status, छह actions, और
`const exhaustive: never = action` वाला trick — सातवाँ action type जोड़ो और handle न करो, तो **build
ही टूट जाएगी**। ये compile-time guarantee है कि तुम्हारी state machine पूरी है।
`ToastContext.tsx:26` में array पर reducer, `.slice(-3)` के साथ — unbounded toast list production में
असली failure mode है (एक retry loop पूरी screen toasts से भर देगा)।

---

**How this project uses (b).** `src/patterns/state-reducer/QuantityStepper.tsx:113` is the full
implementation: an internal reducer (`:82`), a `defaultStateReducer` exported so consumers can
delegate to it (`:108`), and a `stateReducer` prop that lets the caller **intercept and override**
any transition. `src/patterns/state-reducer/StateReducerDemo.tsx` drives it. This is the
e-commerce version of the toy below — a quantity stepper the consumer can teach to clamp to stock,
refuse to go below 1, or jump in packs of 6, **without forking the component.**

### Syntax / minimal example — the State Reducer pattern (b)

```tsx
type ToggleAction = { type: 'toggle' } | { type: 'reset' };
type ToggleState = { on: boolean; toggleCount: number };

function defaultToggleReducer(state: ToggleState, action: ToggleAction): ToggleState {
  switch (action.type) {
    case 'toggle':
      return { on: !state.on, toggleCount: state.toggleCount + 1 };
    case 'reset':
      return { on: false, toggleCount: 0 };
  }
}

interface UseToggleOptions {
  /** THE INVERSION OF CONTROL: the consumer gets the default result AND the action,
      and can return whatever they like instead. */
  stateReducer?: (
    state: ToggleState,
    action: ToggleAction,
    defaultNext: ToggleState,
  ) => ToggleState;
}

export function useToggle({ stateReducer }: UseToggleOptions = {}) {
  const [state, dispatch] = useReducer(
    (s: ToggleState, a: ToggleAction) => {
      const defaultNext = defaultToggleReducer(s, a);
      return stateReducer ? stateReducer(s, a, defaultNext) : defaultNext;
    },
    { on: false, toggleCount: 0 },
  );

  return {
    on: state.on,
    toggle: () => dispatch({ type: 'toggle' }),
    reset: () => dispatch({ type: 'reset' }),
  };
}
```

### Real-world e-commerce example

The consumer wants a "Notify me when back in stock" toggle that **refuses to turn off** after the
user has clicked it 3 times (they've clearly made up their mind — stop letting them fat-finger it):

```tsx
const { on, toggle } = useToggle({
  stateReducer(state, action, defaultNext) {
    // Veto the default transition. The component author never imagined this rule and
    // never had to — that is the entire point of inversion of control.
    if (action.type === 'toggle' && state.toggleCount >= 3 && state.on) {
      return state;   // refuse to turn off
    }
    return defaultNext;
  },
});
```

Without the state reducer prop, the consumer's only options are: (1) beg the library maintainer
for a `maxToggles` prop, (2) fork the component, or (3) fight it with an effect. All three are
worse.

### Common mistakes

#### ❌ BROKEN — a reducer with a side effect

```tsx
function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM':
      localStorage.setItem('cart', JSON.stringify(state.lines));  // 🔥 side effect
      analytics.track('add_to_cart');                              // 🔥 side effect
      return { ...state, lines: [...state.lines, action.line] };
  }
}
```

Reducers must be **pure**. Under StrictMode React calls your reducer **twice** in development to
smoke out exactly this — so you'd get two analytics events. And with concurrent rendering, a
render can be **thrown away entirely**; the side effect already happened, the state change didn't.

#### ✅ FIXED — side effects belong in middleware or an effect

This project puts persistence in **middleware**, at `src/store/persistence.ts:67`:

```tsx
export const cartPersistenceMiddleware: Middleware = (store) => (next) => (action) => {
  const result = next(action);   // let the reducer run, purely
  const type = (action as { type?: string }).type;
  if (typeof type === 'string' && type.startsWith('cart/')) {
    // debounced write, OUTSIDE the reducer
  }
  return result;
};
```

The file's own justification (`src/store/persistence.ts:56`):

> *"A middleware — rather than a `useEffect` in a component — because persistence is a property of
> the STORE, not of any component's lifecycle. Doing it in an effect means the cart silently stops
> saving the moment that component unmounts, and it fires on renders that changed nothing."*

#### ❌ BROKEN — mutating state in a plain `useReducer` (no Immer!)

```tsx
case 'ADD_ITEM':
  state.lines.push(action.line);   // 🔥 same reference — React bails out, nothing re-renders
  return state;
```

The classic maddening bug: **the state changed but nothing re-rendered**, because
`Object.is(prev, next)` is `true`. Note this is *only* safe in Redux Toolkit, where Immer wraps
the reducer. In a raw `useReducer`, you must return a new object.

#### ✅ FIXED

```tsx
case 'ADD_ITEM':
  return { ...state, lines: [...state.lines, action.line] };
```

### Performance considerations

- `dispatch` is **referentially stable** for the component's lifetime. This is a real benefit over
  `useState` setters passed through many layers: you can pass `dispatch` to a memoized child and
  it will never break the memo.
- A reducer that returns the **same reference** when nothing changed lets React bail out of the
  re-render entirely. `ToastContext`'s `default: return state` (`src/context/ToastContext.tsx:34`)
  does exactly this.
- The state-reducer pattern (b) adds an extra function call per dispatch. Utterly negligible.

### When to use / when NOT to use

| useReducer | useState |
|---|---|
| Multiple values that must change **together** | One independent value |
| The next state depends on the previous in a non-trivial way | A boolean, a string, a number |
| You can name the **events** (`SUBMIT`, `AUTH_FAILURE`) more naturally than the setters | You'd name the action `SET_FOO` — that's just `setFoo` with extra steps |
| You want impossible states to be unrepresentable | Impossible states aren't a risk |

**Blunt version on (b):** the State Reducer pattern is a **library-author** tool. If you are
writing application code, you almost certainly do not need it, and reaching for it is
over-engineering. Know it for the interview; don't build it into your feature code.

---

## 8. Provider composition

### 🇬🇧 English

**Concept.** An app needs several context providers (theme, auth, toasts, store, query client).
Nesting them inline at the root turns `main.tsx` into a staircase. **Provider composition** means
collecting them into one component whose only job is to be that staircase, once, in a documented
place.

**Why it exists.** Two reasons, and only one of them is aesthetic:

1. **Readability.** `main.tsx` becomes `<AppProviders><RouterProvider /></AppProviders>`.
2. **The real one: ORDER IS SEMANTIC, and it needs a home where someone will document it.**
   A provider can only use what is **above** it. Get the order wrong and you get a runtime error
   that is baffling if you don't know the rule.

**How this project uses it** — `src/app/AppProviders.tsx:26`, with the order spelled out
explicitly:

```tsx
export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);   // note the LAZY initialiser

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              {children}
              {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ReduxProvider>
  );
}
```

The file's comment states the rule that makes the nesting non-arbitrary:

> *"If AuthProvider sat above QueryClientProvider, any `useQuery` inside it would throw 'No
> QueryClient set'. That class of runtime error is why the nesting is documented rather than left
> for the next person to rediscover."*

**Two details in that file worth stealing:**

**1. The `QueryClient` is created in `useState`, not at module scope** (`src/app/AppProviders.tsx:38`):

> *"Module scope would mean ONE client shared by every consumer of this module. In a browser SPA
> that happens to be fine — but in tests it means test A's cached products leak into test B, and
> under SSR it means one user's cache is served to another user."*

**2. The LAZY initialiser.** `useState(createQueryClient)` — **not** `useState(createQueryClient())`.
The latter constructs a throwaway `QueryClient` on **every single render** and immediately discards
it. This is the single most common `useState` mistake in real codebases, and it appears again in
`src/context/ThemeContext.tsx:49` (`useState<ThemePreference>(readPreference)` — a lazy
`localStorage` read, not a synchronous read per render).

### 🇮🇳 हिंदी

**Concept.** App को कई context providers चाहिए (theme, auth, toasts, store, query client)। उन्हें
root पर inline nest करोगे तो `main.tsx` एक सीढ़ी बन जाएगी। **Provider composition** का मतलब है उन
सबको एक component में इकट्ठा कर देना जिसका इकलौता काम वही सीढ़ी बनना है — एक बार, एक documented जगह पर।

**ये exist क्यों करता है।** दो कारण, और सिर्फ़ एक cosmetic है:

1. **पढ़ने में आसानी।** `main.tsx` बन जाता है `<AppProviders><RouterProvider /></AppProviders>`।
2. **असली कारण: ORDER का मतलब होता है, और उसे कहीं तो document होना चाहिए।** कोई provider सिर्फ़
   वही use कर सकता है जो उसके **ऊपर** है। Order ग़लत किया तो एक runtime error मिलेगा जो नियम न पता
   हो तो बिल्कुल समझ नहीं आएगा।

**ये project इसे कैसे use करता है** — `src/app/AppProviders.tsx:26`, और file का comment नियम साफ़
लिखता है: *अगर `AuthProvider`, `QueryClientProvider` के **ऊपर** होता, तो उसके अंदर का कोई भी
`useQuery` "No QueryClient set" फेंक देता।* इसी तरह की runtime errors से बचने के लिए nesting को
document किया गया है, अगले बंदे को दोबारा खोजने के लिए नहीं छोड़ा गया।

**उस file की दो चीज़ें चुराने लायक हैं:**

**1. `QueryClient` `useState` में बनता है, module scope पर नहीं** (`:38`)। Module scope पर बनाओगे
तो एक ही client हर जगह शेयर होगा — browser SPA में शायद चल जाए, लेकिन tests में test A का cached
data test B में लीक करेगा, और SSR में एक user का cache दूसरे user को परोस देगा।

**2. LAZY initialiser।** `useState(createQueryClient)` — **न कि** `useState(createQueryClient())`।
दूसरा वाला **हर render पर** एक बेकार `QueryClient` बनाता है और तुरंत फेंक देता है। ये असली codebases
में सबसे आम `useState` ग़लती है, और यही बात `ThemeContext.tsx:49` पर भी है
(`useState<ThemePreference>(readPreference)` — हर render पर एक synchronous `localStorage` read नहीं)।

---

The Concepts Lab also ships a generic composer for study —
`src/patterns/provider/composeProviders.tsx:97`, with a `provider()` helper at `:81` to attach
props — and `src/patterns/provider/ProviderDemo.tsx` demonstrates it. Read it, then read the
blunt opinion below about why `AppProviders`'s explicit staircase is still the better choice.

### The generic composer (when you have many providers)

```tsx
type ProviderEntry = [React.ComponentType<{ children: ReactNode }>, Record<string, unknown>?];

function composeProviders(entries: ProviderEntry[]) {
  return function Composed({ children }: { children: ReactNode }) {
    return entries.reduceRight(
      (acc, [Provider, props = {}]) => <Provider {...props}>{acc}</Provider>,
      children as React.ReactElement,
    );
  };
}
```

**Blunt opinion:** don't. `AppProviders.tsx`'s explicit staircase is **five lines longer and
infinitely clearer**, and — critically — the explicit version lets you write a comment explaining
*why* `AuthProvider` is inside `QueryClientProvider`. The clever version hides the one thing that
actually matters. This is a place where "DRY" makes the code worse.

### Common mistakes

#### ❌ BROKEN — wrong order

```tsx
<AuthProvider>          {/* calls useQuery internally */}
  <QueryClientProvider client={qc}>
    <App />
  </QueryClientProvider>
</AuthProvider>
// Error: No QueryClient set, use QueryClientProvider to set one
```

#### ❌ BROKEN — a new client on every render

```tsx
<QueryClientProvider client={new QueryClient()}>
// 🔥 A fresh, empty cache on every render of this component. Every query refetches, forever.
// The app appears to work and is inexplicably slow and network-hungry.
```

#### ✅ FIXED — `src/app/AppProviders.tsx:38`

```tsx
const [queryClient] = useState(createQueryClient);
```

### Performance considerations

- Providers are **components**. Each one that re-renders re-renders its children — unless the
  children are passed as `children` (see §12 — this is exactly why `AppProviders` takes `children`
  and doesn't render the app itself).
- A provider whose value is a new object each render re-renders **every consumer** in the app. See
  `src/context/AuthContext.tsx:195` for the `useMemo` fix and `docs/05-performance.md` for the
  full treatment.

---

## 9. Portals

### 🇬🇧 English

**Concept.** `createPortal(children, domNode)` renders `children` into a **different part of the
DOM** — typically `document.body` — while keeping the component **exactly where you wrote it in
the React tree**. Two trees, deliberately out of sync.

**Why it exists.** A modal must sit above everything. Rendered in place, it is at the mercy of
every ancestor it happens to have. `src/components/ui/Modal.tsx:50` lists the three ways this goes
wrong, and they are all worth being able to name:

1. **`overflow: hidden` (or `auto`) on any ancestor clips it.** A modal opened from inside a
   scrollable card gets its bottom half cut off — or worse, becomes scrollable *inside* the card.
2. **Stacking contexts.** Any ancestor with `transform`, `filter`, `opacity < 1`, `will-change`,
   `contain`, or a non-auto `z-index` on a positioned element creates a **new stacking context**.
   Inside one, `z-index: 9999` means *"9999 among my siblings"* — it **cannot climb out**. Your
   modal renders faithfully at z-index 9999 and still sits behind the sticky header, and **no
   amount of raising the number fixes it**, because the ceiling is the parent's. This is the
   single most common "my modal is behind the nav and I don't know why" bug.
3. **`position: fixed` is not an escape hatch either.** A transformed ancestor makes `fixed`
   positioning resolve against *that ancestor* rather than the viewport.

`createPortal` renders the nodes as a direct child of `<body>`, where none of those ancestors
exist.

**THE SURPRISING FACT — events bubble through the REACT tree, not the DOM tree.**

This is the portal question interviewers actually ask.

The portal moves the nodes in the **DOM tree** only. In the **React tree** the component is still
exactly where you wrote it. Therefore:

- **Context flows in normally.** `ThemeContext`, the router, a form provider — all still work
  inside a portal. This is what makes portals *usable at all*; if context didn't cross the portal,
  every modal would need its own providers.
- **Events bubble along the React tree.** A click inside a modal portalled to `<body>` will fire
  the `onClick` of the **React ancestor** the `<Modal>` is nested under — even though there is no
  DOM path between them.

`src/components/ui/Modal.tsx:70` spells out the consequence:

> *"Open a modal from inside a clickable card and clicking the modal's OK button also 'clicks the
> card'. React synthesises this deliberately (the portal should behave like a normal child), and
> it is the classic gotcha — the fix is `stopPropagation` at the portal's root, not a different
> portal."*

**How it works internally.** React attaches its event listeners at the **root container** (since
React 17; at `document` before that), then **synthesises** the propagation path by walking **the
fiber tree** — not by relying on native DOM bubbling. Because the portal's fiber is still a child
of your component's fiber, React's synthetic bubbling walks straight through it. That is not a bug
or an accident; it is the documented, deliberate behaviour, and knowing *why* is the difference
between a junior and a senior answer.

**How this project uses it.** `src/components/ui/Modal.tsx:85`:

```tsx
return createPortal(
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
    {/* backdrop is a SIBLING of the panel, not a parent */}
    <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-slate-950/60" />
    <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      {/* ... */}
    </div>
  </div>,
  document.body,
);
```

Note the **backdrop-as-sibling** trick (`src/components/ui/Modal.tsx:87`), which is a nice piece of
design:

> *"If the panel were nested inside the backdrop, every click on the panel would also be a click on
> the backdrop and we would need `e.stopPropagation()` on the panel to stop it closing — which then
> breaks anything outside relying on those events. Making them siblings means 'click the backdrop'
> is literally 'click the backdrop', with no propagation games."*

`src/components/ui/Drawer.tsx` does the same thing for the cart drawer and the mobile filter panel.

**What a portal does NOT give you.** A portal is **only** a DOM relocation. It gives you **none**
of the following, and you have to build all of them yourself — which is what
`src/components/ui/useDialogA11y.ts` is:

- **Focus trap.** `aria-modal="true"` tells a *screen reader* to ignore the rest of the page. It
  does **nothing whatsoever** to the browser's Tab order. A sighted keyboard user will Tab straight
  out of your dialog and into the page behind the backdrop, where they can activate things they
  cannot see. You must wrap the Tab cycle by hand
  (`src/components/ui/useDialogA11y.ts:149`).
- **Focus restoration.** When the dialog unmounts, the focused element goes with it and the browser
  resets focus to `<body>` — teleporting the keyboard user to the top of the document with no
  visual indication that it happened (`src/components/ui/useDialogA11y.ts:105`).
- **Escape to close** (`:126`).
- **Scroll lock** — and note it uses `useLayoutEffect`, not `useEffect`, at
  `src/components/ui/useDialogA11y.ts:57`, because locking the scroll removes the scrollbar and the
  whole page would visibly jump sideways one frame after the dialog appears.

### 🇮🇳 हिंदी

**Concept.** `createPortal(children, domNode)` `children` को **DOM के किसी और हिस्से में** render
करता है — आम तौर पर `document.body` में — जबकि component **React tree में ठीक वहीं रहता है जहाँ
तुमने लिखा था**। दो trees, जान-बूझकर अलग।

**ये exist क्यों करता है।** Modal को सबसे ऊपर बैठना है। अगर वो अपनी जगह पर render हुआ, तो वो अपने
हर ancestor की दया पर है। `src/components/ui/Modal.tsx:50` तीनों तरीक़े गिनाता है:

1. **किसी भी ancestor का `overflow: hidden`/`auto` उसे काट देगा।** Scrollable card के अंदर से खुला
   modal आधा कटा हुआ दिखेगा — या और बुरा, card के *अंदर* scroll होने लगेगा।
2. **Stacking contexts।** कोई भी ancestor जिस पर `transform`, `filter`, `opacity < 1`,
   `will-change`, `contain`, या positioned element पर non-auto `z-index` हो — वो **नया stacking
   context** बना देता है। उसके अंदर `z-index: 9999` का मतलब है *"अपने भाई-बहनों में 9999"* — वो
   बाहर नहीं निकल सकता। तुम्हारा modal ईमानदारी से z-index 9999 पर render होगा और फिर भी sticky
   header के पीछे बैठा रहेगा, और **नंबर बढ़ाते रहने से कभी ठीक नहीं होगा**, क्योंकि छत parent की है।
   यही वो सबसे आम bug है — "मेरा modal nav के पीछे क्यों है"।
3. **`position: fixed` भी बचाव नहीं है।** Transformed ancestor हो तो `fixed` viewport के बजाय *उसी
   ancestor* के relative resolve होता है।

`createPortal` nodes को सीधे `<body>` का child बना देता है, जहाँ ये ancestors हैं ही नहीं।

**चौंकाने वाली बात — events REACT tree से bubble होते हैं, DOM tree से नहीं।** यही portal का असली
interview सवाल है।

Portal nodes को सिर्फ़ **DOM tree** में हिलाता है। **React tree** में component वहीं है जहाँ तुमने
लिखा था। इसलिए:

- **Context normally बहता है।** `ThemeContext`, router, form provider — सब portal के अंदर काम करते
  हैं। यही चीज़ portals को *इस्तेमाल लायक* बनाती है; अगर context portal पार न करता, तो हर modal को
  अपने providers चाहिए होते।
- **Events React tree के रास्ते bubble होते हैं।** `<body>` में portal किए modal के अंदर click करोगे
  तो उस **React ancestor** का `onClick` चलेगा जिसके नीचे `<Modal>` लिखा है — भले ही उन दोनों के बीच
  DOM में कोई रास्ता ही न हो।

**नतीजा** (`Modal.tsx:70`): clickable card के अंदर से modal खोलो, और modal के OK button पर click करने
से **card भी "click" हो जाएगा**। React ये जान-बूझकर करता है (portal को normal child जैसा behave करना
चाहिए)। Fix है — portal के root पर `stopPropagation`, कोई दूसरा portal नहीं।

**अंदर कैसे काम करता है।** React अपने event listeners **root container** पर लगाता है (React 17 से;
उससे पहले `document` पर), और फिर propagation path को **fiber tree चलकर synthesise** करता है — native
DOM bubbling पर भरोसा नहीं करता। Portal का fiber अब भी तुम्हारे component के fiber का child है,
इसलिए React की synthetic bubbling सीधे उसमें से गुज़र जाती है। ये bug नहीं है, documented और
जान-बूझकर किया गया behaviour है — और *क्यों* पता होना ही junior और senior जवाब का फ़र्क़ है।

**Portal जो *नहीं* देता।** Portal सिर्फ़ एक DOM relocation है। ये चीज़ें तुम्हें ख़ुद बनानी पड़ेंगी,
और `src/components/ui/useDialogA11y.ts` यही है:

- **Focus trap।** `aria-modal="true"` सिर्फ़ *screen reader* से कहता है कि बाक़ी page को नज़रअंदाज़
  करो। Browser के Tab order पर उसका **ज़रा भी असर नहीं**। एक sighted keyboard user तुम्हारे dialog
  से Tab करके सीधे backdrop के पीछे वाले page में चला जाएगा, जहाँ वो ऐसी चीज़ें दबा सकता है जो उसे
  दिख भी नहीं रहीं। Tab cycle हाथ से wrap करनी ही पड़ेगी (`useDialogA11y.ts:149`)।
- **Focus restoration** (`:105`) — dialog unmount होते ही focused element भी चला जाता है और browser
  focus `<body>` पर reset कर देता है, यानी keyboard user को बिना बताए document के सबसे ऊपर पटक देता है।
- **Escape से बंद होना** (`:126`)।
- **Scroll lock** — और ध्यान दो, वो `useLayoutEffect` है, `useEffect` नहीं (`useDialogA11y.ts:57`),
  क्योंकि scroll lock scrollbar हटाता है और पूरा page dialog खुलने के एक frame बाद बग़ल में उछल जाता।

---

### Real-world e-commerce example — the events-bubble-through-React-tree gotcha

```tsx
// ❌ BROKEN
function ProductCard({ product }: { product: Product }) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    // The whole card navigates to the product page.
    <div onClick={() => navigate(`/products/${product.slug}`)}>
      <img src={product.imageUrl} alt="" />
      <button onClick={() => setConfirmOpen(true)}>Remove from wishlist</button>

      {/* This is portalled to <body>. There is NO DOM path from here to the card.
          But it is a REACT child of the card. */}
      <Modal isOpen={confirmOpen} onClose={() => setConfirmOpen(false)} title="Remove?">
        {/* 🔥 Clicking "Confirm" ALSO navigates to the product page. */}
        <Button onClick={handleRemove}>Confirm</Button>
      </Modal>
    </div>
  );
}
```

```tsx
// ✅ FIXED (option A) — stop propagation at the portal root
<Modal ... >
  <div onClick={(e) => e.stopPropagation()}>
    <Button onClick={handleRemove}>Confirm</Button>
  </div>
</Modal>

// ✅ FIXED (option B — better) — hoist the modal out of the clickable subtree entirely.
// Structure beats patching. The modal doesn't belong inside the card in the React tree either.
function ProductCard({ product, onRequestRemove }: Props) {
  return (
    <div onClick={() => navigate(...)}>
      <button onClick={() => onRequestRemove(product)}>Remove</button>
    </div>
  );
}
// The single modal lives in the LIST, not in each card. One modal, not sixty.
```

### Common mistakes

#### ❌ BROKEN — portalling to a node that doesn't exist yet

```tsx
// On the first render (or under SSR) `document.getElementById('modal-root')` is null.
createPortal(children, document.getElementById('modal-root')!);
// TypeError: Target container is not a DOM element.
```

#### ✅ FIXED — `document.body` always exists (which is what this project does), or guard it

```tsx
const [container, setContainer] = useState<HTMLElement | null>(null);
useEffect(() => setContainer(document.getElementById('modal-root')), []);
if (!container) return null;
return createPortal(children, container);
```

#### ❌ BROKEN — assuming a portal gives you accessibility

```tsx
return createPortal(<div className="modal">{children}</div>, document.body);
// No role, no aria-modal, no focus trap, no focus restore, no Escape, no scroll lock.
// It LOOKS like a modal and is unusable with a keyboard or a screen reader.
```

#### ✅ FIXED — see `src/components/ui/Modal.tsx` + `src/components/ui/useDialogA11y.ts`

### Performance considerations

- A portal costs essentially nothing extra — it's a normal fiber with a different host container.
- The real cost in a modal is the **scroll lock's layout thrash** if you do it wrong. Reading
  `window.innerWidth - documentElement.clientWidth` forces a layout; do it **once**, in a
  `useLayoutEffect`, as `src/components/ui/useDialogA11y.ts:72` does.
- `Modal` returns `null` when closed (`src/components/ui/Modal.tsx:48`), so a closed modal costs
  zero DOM nodes. If you render 60 product cards each with a hidden modal, you have 60 modals. See
  the "hoist the modal" fix above.

### When to use / when NOT to use

| Use a portal | Do NOT use a portal |
|---|---|
| Modals, drawers, dialogs | A dropdown that fits inside its container |
| Tooltips and popovers that must escape `overflow: hidden` | Anything that doesn't have a clipping/stacking problem |
| Toasts (`src/context/ToastContext.tsx` renders its viewport `fixed` — it *could* portal, and would need to if it were ever nested in a transformed ancestor) | Just to "clean up the DOM" — that's not a reason |

---

## 10. Error Boundaries

### 🇬🇧 English

**Concept.** A component that **catches JavaScript errors thrown during rendering anywhere in its
child tree**, logs them, and renders a fallback UI instead of crashing.

**Why it exists.** Since React 16, an **uncaught render error unmounts the entire tree**. Not the
broken widget — the *whole app*. The default is a blank white page. `src/components/common/ErrorBoundary.tsx:25`:

> *"WHY IT MATTERS: since React 16, an uncaught render error UNMOUNTS THE ENTIRE TREE. The default
> is a blank white page, not a broken widget. A boundary is what turns a crash in one product card
> into a crash in one product card."*

That design decision was deliberate: the React team judged that a **corrupted UI** (half-rendered,
inconsistent, possibly showing the wrong user's data) is worse than **no UI**. Error boundaries are
how you opt back in to graceful degradation.

**The one thing you still cannot do with hooks.** There is no `useErrorBoundary`, and there never
has been. Catching a render error requires `getDerivedStateFromError` / `componentDidCatch`, which
only exist on **class components**. `react-error-boundary` (which this project has as a dependency)
is a popular wrapper — **and it is a class internally, because it has to be.**

So: **"name something you still need a class component for"** has exactly one correct answer, and
this is it.

**WHAT IT CATCHES:**
- errors thrown during **rendering**
- errors in **lifecycle methods**
- errors in **constructors** of the tree below it

**WHAT IT DOES NOT CATCH** — and this is always the follow-up question:
- **event handlers** (an `onClick` that throws never reaches it — use `try/catch`)
- **asynchronous code** (`setTimeout`, `requestAnimationFrame`, a rejected promise)
- **server-side rendering**
- **errors thrown in the boundary itself**

**And precisely WHY**, because "it just doesn't" is not an answer. `src/components/common/ErrorBoundary.tsx:21`:

> *"The reason is mechanical, not arbitrary: React can only intercept what happens inside its own
> call stack during a render pass. An onClick handler runs in a browser event callback, long after
> React's stack has unwound, so there is nothing to unwind TO."*

Say it in one sentence: **React can only catch what throws inside its own render call stack.** A
render happens *inside* React's `try`. An event handler is invoked by the *browser*, from an empty
stack, minutes later. There is no `try` around it because there is no React frame on the stack at
all. Same for a `setTimeout` callback, and same for a promise rejection.

**How it works internally.**

```tsx
// src/components/common/ErrorBoundary.tsx:57
static getDerivedStateFromError(error: Error): State {
  return { error };
}
```
Runs during the **RENDER phase**, so it must be **pure** — no logging, no side effects. Its only
job is to map the error to the next state, which flips the boundary to its fallback on the next
render.

```tsx
// src/components/common/ErrorBoundary.tsx:67
componentDidCatch(error: Error, info: ErrorInfo) {
  this.props.onError?.(error, info);
  if (import.meta.env.DEV) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }
}
```
Runs during the **COMMIT phase**, so side effects are allowed and expected. This is where Sentry
gets called. **`info.componentStack` is the piece that makes a production stack trace usable** — it
tells you *which component* blew up, which the raw minified JS stack will not.

**The `resetKeys` prop** (`src/components/common/ErrorBoundary.tsx:37`) — the detail most
implementations miss:

> *"When any value in this array changes, the boundary resets itself. Without it, a boundary that
> has caught an error stays broken forever: the user navigates to a working page and still sees the
> error screen, because the boundary's `error` state never cleared. Keying it on the route pathname
> fixes that."*

**How this project also handles route-level errors.** `src/components/common/RouteErrorBoundary.tsx`
is React Router's `errorElement`, wired at `src/app/router.tsx:127`. It catches everything a React
error boundary catches inside the routed subtree, **plus** route-level failures, **plus** — the one
that actually happens in production — **a lazy chunk that failed to download**
(`src/components/common/RouteErrorBoundary.tsx:19`):

```tsx
const isChunkLoadError =
  error instanceof Error &&
  /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i
    .test(error.message);
```

The scenario: a user has the tab open, you deploy, the hashed chunk filenames change, their next
navigation requests a file that no longer exists on the CDN. A generic "Something went wrong"
leaves them stuck forever. A **hard reload** fetches the new `index.html` and fixes it — so the
boundary detects it and offers exactly that.

### 🇮🇳 हिंदी

**Concept.** एक ऐसा component जो अपने **child tree में render के दौरान फेंकी गई JavaScript errors
पकड़ लेता है**, उन्हें log करता है, और crash होने के बजाय एक fallback UI दिखा देता है।

**ये exist क्यों करता है।** React 16 से, **बिना पकड़ी गई render error पूरा tree unmount कर देती है**।
टूटा हुआ widget नहीं — *पूरी app*. Default नतीजा एक सफ़ेद ख़ाली page है। ये decision जान-बूझकर लिया
गया था: React team ने माना कि **corrupted UI** (आधा-render, inconsistent, शायद ग़लत user का data दिखाता
हुआ) **कोई UI न होने** से भी बुरा है। Error boundary वो तरीक़ा है जिससे तुम graceful degradation में
वापस opt-in करते हो।

**वो एक चीज़ जो आज भी hooks से नहीं होती।** कोई `useErrorBoundary` नहीं है, और कभी था भी नहीं। Render
error पकड़ने के लिए `getDerivedStateFromError` / `componentDidCatch` चाहिए, जो सिर्फ़ **class
components** पर हैं। `react-error-boundary` (जो इस project की dependency है) एक popular wrapper है —
**और वो अंदर से class ही है, क्योंकि उसे होना ही पड़ेगा।**

तो: **"कोई एक चीज़ बताओ जिसके लिए आज भी class component चाहिए"** — इसका बिल्कुल एक ही सही जवाब है, और
वो यही है।

**ये क्या पकड़ता है:** render के दौरान फेंकी errors, lifecycle methods की errors, नीचे के tree के
constructors की errors।

**ये क्या *नहीं* पकड़ता** — और यही हमेशा अगला सवाल होता है:
- **Event handlers** (`onClick` में throw करोगे तो boundary तक पहुँचेगा ही नहीं — `try/catch` लगाओ)
- **Async code** (`setTimeout`, rejected promise)
- **Server-side rendering**
- **ख़ुद boundary के अंदर फेंकी errors**

**और *क्यों* नहीं पकड़ता** — क्योंकि "बस नहीं पकड़ता" कोई जवाब नहीं है। कारण mechanical है, मनमाना
नहीं: **React सिर्फ़ वही पकड़ सकता है जो उसके अपने render call stack के अंदर throw हो।** Render React
के `try` के *अंदर* होता है। लेकिन `onClick` handler को **browser** call करता है, एक ख़ाली stack से,
कई मिनट बाद — उस वक़्त stack पर React का कोई frame है ही नहीं, तो `try` भी नहीं है। यही बात
`setTimeout` callback और promise rejection पर लागू है।

**अंदर कैसे काम करता है।** `getDerivedStateFromError` (`:57`) **RENDER phase** में चलता है, इसलिए उसे
**pure** होना चाहिए — कोई logging नहीं, कोई side effect नहीं। उसका इकलौता काम error को अगली state में
map करना है। `componentDidCatch` (`:67`) **COMMIT phase** में चलता है, इसलिए वहाँ side effects allowed
हैं और expected भी — यहीं Sentry को call करते हैं। **`info.componentStack` ही वो चीज़ है जो production
stack trace को इस्तेमाल लायक बनाती है** — वो बताती है कि *कौन-सा component* फटा, जो minified JS stack
कभी नहीं बताएगा।

**`resetKeys` prop** (`:37`) — वो detail जो ज़्यादातर implementations भूल जाती हैं। इसके बिना, एक बार
error पकड़ लेने के बाद boundary **हमेशा के लिए टूटा रहता है**: user किसी चलती हुई page पर चला जाता है
और उसे फिर भी error screen दिखती है, क्योंकि boundary की `error` state कभी clear ही नहीं हुई। Route
pathname पर key कर दो, समस्या ख़त्म।

**Route-level errors।** `src/components/common/RouteErrorBoundary.tsx` React Router का `errorElement`
है (`src/app/router.tsx:127` पर जुड़ा)। ये वो सब पकड़ता है जो React error boundary पकड़ता है, **साथ में**
route-level failures, **साथ में** — वो जो production में असल में होता है — **lazy chunk का download
fail हो जाना** (`:19`)। Scenario: user का tab खुला है, तुमने deploy कर दिया, hashed chunk filenames
बदल गए, अब उसकी अगली navigation एक ऐसी file माँगती है जो CDN पर है ही नहीं। साधारण "Something went
wrong" उसे हमेशा के लिए फँसा देता है। **Hard reload** नया `index.html` लाकर ठीक कर देता है — इसलिए
boundary उसे पहचानता है और ठीक वही offer करता है।

---

**The Concepts Lab demo** is `src/patterns/error-handling/ErrorHandlingDemo.tsx`, and
`src/patterns/hoc/withErrorBoundary.tsx` shows the boundary applied as an HOC — the composition of
two patterns from this document (§1 + §10).

### Syntax / minimal example

```tsx
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };            // PURE. Render phase.
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);   // SIDE EFFECTS OK. Commit phase.
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) return this.props.fallback(this.state.error, this.reset);
    return this.props.children;
  }
}
```

### Real-world e-commerce example — granular boundaries

```tsx
<ProductDetailPage>
  <ProductGallery />          {/* critical — no boundary; if this fails, the page IS broken */}
  <AddToCartPanel />          {/* critical */}

  <ErrorBoundary fallback={() => null}>
    <RecentlyViewed />        {/* nice-to-have. If it throws, silently omit it. */}
  </ErrorBoundary>

  <ErrorBoundary fallback={() => <p>Reviews are temporarily unavailable.</p>}>
    <ReviewList productId={product.id} />
  </ErrorBoundary>
</ProductDetailPage>
```

**The design principle:** one boundary at the **route** level (so a page crash doesn't white-screen
the app) plus boundaries around **independently-failable, non-critical widgets**. Wrapping every
component is noise; wrapping nothing means one bad review payload takes down checkout.

### Common mistakes

#### ❌ BROKEN — expecting a boundary to catch an event handler

```tsx
<ErrorBoundary fallback={() => <p>Oops</p>}>
  <button onClick={() => { throw new Error('boom'); }}>Buy</button>
</ErrorBoundary>
// The error escapes to window.onerror. The boundary never sees it. The button just... breaks.
```

#### ✅ FIXED — handle it where it happens

```tsx
<button
  onClick={async () => {
    try {
      await checkout(payload);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : 'Checkout failed', 'error');
    }
  }}
>
  Buy
</button>
```

Or, if you genuinely want the boundary to handle it, **re-throw it during render**:

```tsx
const [error, setError] = useState<Error | null>(null);
if (error) throw error;              // NOW it's in the render call stack — the boundary catches it.

<button onClick={() => { try { risky(); } catch (e) { setError(e as Error); } }}>Buy</button>
```

This is exactly what `react-error-boundary`'s `useErrorBoundary().showBoundary(error)` does
internally. It is not magic — it is "set state, then throw during render".

#### ❌ BROKEN — an async error, expecting the boundary to catch it

```tsx
useEffect(() => {
  fetch('/api/products').then((r) => r.json()).then(setData);
  // A network failure produces an unhandled promise rejection. Boundary: silent.
}, []);
```

#### ✅ FIXED — this is what React Query is for

`src/features/products/hooks/useProducts.ts` returns `isError` and `error`; the grid renders an
error state at `src/features/products/components/ProductGrid.tsx:45`. Async errors become **state**,
and state renders. (React Query also supports `throwOnError: true`, which re-throws during render
so an error boundary *does* catch it — that's how you route data errors to a boundary on purpose.)

#### ❌ BROKEN — a boundary that never resets

```tsx
<ErrorBoundary fallback={(e) => <ErrorPage error={e} />}>
  <Outlet />
</ErrorBoundary>
// The user hits an error on /checkout, navigates to /products, and STILL sees the error page.
```

#### ✅ FIXED — `src/components/common/ErrorBoundary.tsx:75`

```tsx
const location = useLocation();
<ErrorBoundary resetKeys={[location.pathname]} fallback={...}>
  <Outlet />
</ErrorBoundary>
```

### Performance considerations

- An error boundary that is **not** in an error state costs one extra fiber. Nothing.
- `getDerivedStateFromError` must be pure, so it costs one function call on the (rare) error path.
- Do **not** wrap every component. Sixty boundaries around sixty product cards = sixty extra fibers
  for a failure mode that would take down the whole grid anyway (they all render the same
  component with the same shape of data — if one throws, they all will).

### When to use / when NOT to use

| Use an error boundary | Do NOT use an error boundary |
|---|---|
| Route level (always) | Around every component |
| Around independently-failable widgets (recommendations, reviews, a third-party embed) | For event-handler errors — use `try/catch` |
| Around anything rendering third-party or user-generated content | For async/data errors — use React Query's `isError` (or `throwOnError` if you *want* the boundary) |
| Around a lazy chunk (`src/app/router.tsx:127`) | For validation — that's not an exception, that's a state |

---

## 11. Container / Presentational

### 🇬🇧 English

**Concept.** Split every feature into two components:

- **Container** ("smart"): fetches data, holds state, knows about Redux/the API. Renders no markup
  of its own.
- **Presentational** ("dumb"): takes props, returns JSX. No data fetching, no store access, easy to
  test and to put in Storybook.

**Why it existed.** Dan Abramov popularised it in 2015. In a class-component world, this was the
*only* way to make a component testable and reusable, because logic was welded to lifecycle methods
inside a class. Separating the two meant your presentational component was a pure function you
could render with fake props.

**The honest note.** Dan Abramov **himself added a disclaimer to that article in 2019**:

> *"I don't suggest splitting your components like this anymore. If you find it natural in your
> codebase, this pattern can be handy. But I've seen it enforced without any necessity and with
> almost dogmatic fervor far too many times. The main reason I found it useful was because it let
> me separate complex stateful logic from other aspects of the component. Hooks let me do the same
> thing without an arbitrary division."*

That is the answer. **Hooks made the split arbitrary.** A custom hook already separates the
stateful logic; you don't need a second component to hold it.

**What survived, and it's the part worth keeping.** The *underlying value* — "a component that only
takes props is trivially testable and Storybook-able" — is real and still true. What died is the
*mandatory 1:1 container/presentational pairing*.

**How this project handles it.** Look at the actual split in the catalogue — it is **not**
container/presentational, it is **hook/component**:

- `src/features/products/pages/CatalogPage.tsx:23` calls four hooks and renders. It *is* a
  container, in a sense — but it has no presentational twin. It renders the layout itself.
- `src/features/products/hooks/useProductFilters.ts` — the "container logic", as a hook. Testable
  with `renderHook`, no DOM required.
- `src/features/products/components/ProductGrid.tsx:32` and
  `src/features/products/components/ProductCard.tsx:23` are genuinely presentational: props in,
  JSX out, zero store access, zero fetching. And that is **deliberate**, for a performance reason
  spelled out in `src/features/products/hooks/useAddToCart.ts:20`:

  > *"THE QUANTITY LOOKUP IS SELECTED ONCE, HERE, AND PASSED DOWN AS A PROP. The tempting
  > alternative is for each card to call `useAppSelector(makeSelectLineFor(product.id))` itself —
  > but that subscribes 60 components to the store."*

  So `ProductCard` is "dumb" **not because a pattern says so**, but because making it "smart" would
  create 60 store subscriptions and defeat `React.memo`. That is the right reason to keep a
  component presentational: an **engineering** reason, not a **taxonomic** one.

`src/features/products/pages/CatalogPage.tsx:18` states the actual organising principle:

> *"The page itself is deliberately thin. It wires four hooks together and renders; every decision
> worth arguing about lives in the hook that owns it (`useProductFilters` owns the URL,
> `useProducts` owns the cache, `useAddToCart` owns the write path)."*

**Container/presentational, restated for 2024:** *hooks own the logic, components own the markup,
and leaf components take props.* Same benefits, no arbitrary component doubling.

### 🇮🇳 हिंदी

**Concept.** हर feature को दो components में बाँटो:

- **Container** ("smart"): data fetch करता है, state रखता है, Redux/API जानता है। ख़ुद कोई markup
  render नहीं करता।
- **Presentational** ("dumb"): props लेता है, JSX देता है। न fetching, न store — test करना आसान,
  Storybook में डालना आसान।

**ये exist क्यों करता था।** Dan Abramov ने इसे 2015 में popular किया। Class-component की दुनिया में
component को testable और reusable बनाने का यही *इकलौता* रास्ता था, क्योंकि logic class के lifecycle
methods से चिपकी होती थी। दोनों को अलग करने से presentational component एक pure function बन जाता था
जिसे नक़ली props देकर render किया जा सकता था।

**ईमानदार बात।** Dan Abramov ने **2019 में ख़ुद उसी article पर disclaimer लगा दिया**: *"अब मैं
components को इस तरह बाँटने की सलाह नहीं देता... मैंने इसे बिना किसी ज़रूरत के, लगभग धार्मिक जोश के
साथ लागू होते हुए कई बार देखा है। ये मुझे इसलिए उपयोगी लगता था क्योंकि इससे complex stateful logic
अलग हो जाती थी। Hooks मुझे वही चीज़ बिना किसी मनमाने बँटवारे के दे देते हैं।"*

यही जवाब है। **Hooks ने इस बँटवारे को मनमाना बना दिया।** Custom hook पहले से ही stateful logic अलग
कर देता है; उसे रखने के लिए दूसरे component की ज़रूरत नहीं।

**जो बचा रहा, और वही रखने लायक है।** *अंदर वाली value* — "जो component सिर्फ़ props लेता है, वो आसानी
से test और Storybook हो जाता है" — आज भी सच है। जो मरा वो था *अनिवार्य 1:1 container/presentational
जोड़ी*।

**ये project इसे कैसे संभालता है।** Catalogue में असली बँटवारा container/presentational नहीं, बल्कि
**hook/component** है। `CatalogPage.tsx:23` चार hooks call करके render कर देता है। असली logic
`useProductFilters.ts` में है — जिसे `renderHook` से बिना DOM के test किया जा सकता है। और
`ProductGrid`/`ProductCard` सच में presentational हैं — props अंदर, JSX बाहर, न store, न fetching।

लेकिन वजह ध्यान से देखो: `ProductCard` "dumb" इसलिए **नहीं** है कि किसी pattern ने कहा है, बल्कि
इसलिए कि उसे "smart" बनाने से **60 store subscriptions** बन जाएँगे और `React.memo` बेकार हो जाएगा
(`useAddToCart.ts:20` में पूरा तर्क लिखा है)। यही सही वजह है component को presentational रखने की:
एक **engineering** वजह, न कि कोई **taxonomy**।

**2024 का Container/Presentational:** *hooks logic रखें, components markup रखें, leaf components
props लें।* वही फ़ायदे, बिना बेवजह components दोगुने किए।

---

### Broken vs fixed

#### ❌ The dogmatic 2016 version — a container that exists for no reason

```tsx
// ProductCardContainer.tsx — a whole file and an extra fiber, to do... nothing.
function ProductCardContainer({ productId }: { productId: number }) {
  const product = useAppSelector((s) => selectProductById(s, productId));
  const dispatch = useAppDispatch();
  const handleAdd = () => dispatch(addItem({ product }));
  return <ProductCardView product={product} onAdd={handleAdd} />;
}
```

Two files, two components, one extra fiber, per card — and the `handleAdd` isn't even memoized, so
the `View` re-renders anyway.

#### ✅ The 2024 version — one component, one hook

```tsx
// The logic is a hook. The component is a component. No third file.
export function CatalogPage() {
  const { addToCart, cartQuantities } = useAddToCart();   // ← the "container"
  const { data } = useProducts(filters.query);
  return <ProductGrid products={data?.items ?? []} onAddToCart={addToCart} cartQuantities={cartQuantities} />;
}
```

### Performance considerations

- Every container is an extra fiber and an extra render pass. Two hundred containers = two hundred
  wasted fibers.
- The **real** performance argument for keeping leaves presentational is the one from
  `useAddToCart.ts:20`: a "smart" leaf that subscribes to the store means **N subscriptions** for N
  leaves, and N components that re-render on every dispatch. Select once at the top; pass down.
  That is a genuine, measurable reason — and it happens to look like container/presentational,
  which is why the pattern still has a good reputation it partly hasn't earned.

### When to use / when NOT to use

| Keep a component presentational | Don't force the split |
|---|---|
| It's a leaf rendered N times (avoid N store subscriptions) | You'd create a container that does nothing but forward props |
| You want it in Storybook (this project has `.storybook/`) | The "container" would be three lines |
| It's in a shared UI library (`src/components/ui/`) — it must not know about your store | Hooks already separate the logic |

**Blunt version:** if you are creating `FooContainer.tsx` in 2024 out of habit, stop. Write a hook.

---

## 12. Composition over prop drilling

### 🇬🇧 English

**Concept.** **Prop drilling** is passing a prop through components that don't use it, purely to
reach a descendant that does. Everyone's first instinct is to reach for **Context**. Very often the
correct fix is **composition** — restructure the tree so the prop doesn't have to travel.

**Why it matters.** Context is a **dependency-injection mechanism**, not a bandage for tree shape.
Reaching for it every time you pass a prop three levels leaves you with fifteen contexts, an
unreadable provider staircase, and a re-render problem (every consumer re-renders on every value
change, and Context has **no selector**).

**The key insight, and it's a great interview point:** **`children` is a prop.** An element passed
as `children` is created in the **parent's** render, with the **parent's** scope. When the
intermediate component re-renders, `children` is the **same element reference** as last time — so
React sees the same type and same props and **bails out of re-rendering that subtree entirely.**

That single fact solves both prop drilling *and* a whole class of performance problems. See
`docs/05-performance.md` §1 for the perf angle.

**How this project uses it.** `src/app/AppProviders.tsx:26` takes `children`:

```tsx
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ReduxProvider store={store}>
      {/* ... */}
      <AuthProvider>{children}</AuthProvider>
      {/* ... */}
    </ReduxProvider>
  );
}
```

It does not import and render `<App />` itself. It takes it as `children`. That means `AppProviders`
knows nothing about the app, and — the performance bonus — nothing inside `children` re-renders when
`AppProviders` re-renders.

Same in `src/components/ui/Card.tsx`: `Card.Body` takes `children` and renders it. The `Card` has no
idea what's inside it and doesn't need to.

**When Context IS the right answer.** Not never — just not *by default*:

- The value is **genuinely global** (theme, current user, locale, feature flags).
- It is read by **many components at many depths**.
- It changes **infrequently**.

`src/context/ThemeContext.tsx` and `src/context/AuthContext.tsx` are exactly this: read everywhere,
change almost never. `src/context/ToastContext.tsx` is the interesting one — see
`docs/06-state-management.md` for why it **splits into two contexts.**

### 🇮🇳 हिंदी

**Concept.** **Prop drilling** का मतलब है किसी prop को ऐसे components से गुज़ारना जो उसे इस्तेमाल ही
नहीं करते — बस इसलिए कि नीचे किसी descendant तक पहुँचाना है। सबका पहला instinct होता है **Context**।
लेकिन अक्सर सही fix **composition** है — tree को इस तरह बदलो कि prop को सफ़र करना ही न पड़े।

**ये क्यों मायने रखता है।** Context एक **dependency-injection mechanism** है, tree के आकार पर लगाने
वाली पट्टी नहीं। जब भी prop तीन level जाए तो Context उठा लोगे, तो अंत में तुम्हारे पास पंद्रह contexts
होंगे, एक अपठनीय provider सीढ़ी, और एक re-render समस्या (हर value change पर हर consumer re-render होता
है, और Context में **कोई selector नहीं है**)।

**असली insight, और ये बढ़िया interview point है:** **`children` भी एक prop है।** जो element `children`
की तरह pass होता है वो **parent** के render में, **parent** के scope में बनता है। जब बीच वाला component
re-render होता है, `children` **वही पुराना element reference** होता है — तो React वही type, वही props
देखकर **उस पूरे subtree का re-render skip कर देता है।**

बस यही एक बात prop drilling *और* performance problems के एक पूरे वर्ग — दोनों को हल कर देती है।
Performance वाला पहलू `docs/05-performance.md` §1 में है।

**ये project इसे कैसे use करता है।** `src/app/AppProviders.tsx:26` `children` लेता है — वो `<App />`
को ख़ुद import करके render नहीं करता। इसका मतलब: `AppProviders` को app के बारे में कुछ पता ही नहीं, और
performance bonus ये कि `AppProviders` के re-render होने पर `children` के अंदर कुछ भी re-render नहीं
होता। यही बात `src/components/ui/Card.tsx` में है — `Card.Body` `children` लेता है और render कर देता
है, उसे अंदर क्या है इससे कोई मतलब नहीं।

**Context कब सही जवाब है।** कभी नहीं — ऐसा नहीं; बस *by default* नहीं:

- Value सच में **global** हो (theme, current user, locale, feature flags)।
- उसे **कई components, कई गहराइयों पर** पढ़ते हों।
- वो **कम बदलती** हो।

`ThemeContext` और `AuthContext` ठीक यही हैं: हर जगह पढ़े जाते हैं, लगभग कभी नहीं बदलते।

---

### Broken vs fixed — the canonical example

#### ❌ BROKEN — prop drilling

```tsx
function CatalogPage() {
  const { addToCart } = useAddToCart();
  return <Layout onAddToCart={addToCart} />;           // Layout doesn't use it
}
function Layout({ onAddToCart }) {
  return <Main onAddToCart={onAddToCart} />;           // Main doesn't use it
}
function Main({ onAddToCart }) {
  return <ProductGrid onAddToCart={onAddToCart} />;    // finally
}
```

#### ❌ ALSO BAD — reaching for Context

```tsx
const AddToCartContext = createContext<((p: Product) => void) | null>(null);
// A whole context, a provider, a hook, and a re-render surface... to avoid two `props` lines.
```

#### ✅ FIXED — composition

```tsx
function CatalogPage() {
  const { addToCart, cartQuantities } = useAddToCart();
  const { data } = useProducts(filters.query);

  return (
    <Layout>
      <Main>
        {/* The element is created HERE, in the scope that has `addToCart`.
            Layout and Main never see it and never need to. */}
        <ProductGrid
          products={data?.items ?? []}
          onAddToCart={addToCart}
          cartQuantities={cartQuantities}
        />
      </Main>
    </Layout>
  );
}

function Layout({ children }: { children: ReactNode }) {
  return <div className="layout">{children}</div>;   // knows nothing
}
```

Zero props drilled. Zero contexts. And `Layout` re-rendering does **not** re-render `ProductGrid`.

### Real-world e-commerce example — the "slots" refinement

When one `children` isn't enough, use **named element props** — this is still composition, not
drilling:

```tsx
<AppLayout
  header={<Header cartCount={cartCount} onCartClick={openCart} />}
  sidebar={<ProductFilters {...filterProps} />}
  main={<ProductGrid products={products} onAddToCart={addToCart} />}
/>
```

Each slot's element is created in the parent's scope with the parent's data. `AppLayout` is a pure
layout component that knows about none of it.

### Common mistakes

#### ❌ BROKEN — Context to fix a re-render problem it will make worse

```tsx
// "ProductGrid re-renders when the search box changes, so I'll put the query in Context."
const SearchContext = createContext('');
// Now EVERY consumer of SearchContext re-renders on every keystroke, and Context has no
// selector so you cannot subscribe to part of it. You have moved the problem, not fixed it.
```

#### ✅ FIXED — move the state DOWN, or use composition

`src/features/products/hooks/useProductFilters.ts:215` keeps the raw keystrokes in local state and
only writes the **debounced** value upward. `src/features/products/pages/CatalogPage.tsx:68`
degrades the grid to a dim-in-place rather than a re-mount. Neither reaches for a new context.

### Performance considerations

- **The `children` trick is the single most underrated React performance technique.** A component
  that renders `{children}` does not re-render those children when its own state changes, because
  the child elements are the *same references* it received as props. Interviewers love this.
- Context, by contrast, re-renders **every** consumer on **every** value change. There is no
  `useContextSelector` in React (it's been an RFC for years). If you need selective subscription,
  you need Redux, Zustand, or split contexts.

### When to use / when NOT to use

| Composition (`children` / slots) | Context |
|---|---|
| The prop travels 2–4 levels through components that don't use it | The value is global, read at many depths, changes rarely |
| You control the tree | Theme, auth, locale, feature flags |
| You want the perf bail-out for free | You're building a compound component (§4) |
| **Default choice** | **When composition genuinely can't reach** |

**Blunt version:** "prop drilling" is not automatically a problem. Passing a prop two levels is
*fine* and is far cheaper than a context. Reach for composition first, Context second, and a store
only when Context's lack of a selector actually bites you.

---

## 13. Pattern decision table

| You want to… | Use | Not |
|---|---|---|
| Share stateful logic | **Custom hook** | HOC, render prop |
| Conditionally replace the render (auth gate) | **HOC** or a plain wrapper component | A hook (it can't) |
| Let the consumer own the markup | **Render prop** / headless component | A hook returning JSX |
| Give a component composable parts | **Compound components** | A 15-prop God component |
| Share state between those parts | **Context inside the compound root** | `cloneElement` |
| Support both `value` and `defaultValue` | **`useControllableState`** | Picking one and forcing wrappers |
| Make illegal states unrepresentable | **`useReducer`** | Five `useState`s |
| Let a consumer override internal transitions | **State reducer prop** | Forking the component |
| Render above everything | **Portal** + a real focus trap | `z-index: 999999` |
| Stop one crash from white-screening the app | **Error boundary** | `try/catch` (won't work in render) |
| Handle an `onClick` that throws | **`try/catch`** | An error boundary (won't work) |
| Stop passing a prop through 4 layers | **Composition (`children`)** | A new Context |
| Give 60 leaf components store data | **Select once in the parent, pass as props** | 60 `useSelector` calls |

---

## Further reading in this repo

- `docs/05-performance.md` — `React.memo`, the `children` bail-out, keys, virtualization,
  code splitting, concurrent features.
- `docs/06-state-management.md` — server vs client state, Redux Toolkit, React Query, Context's
  limits.
- `src/components/ui/` — the design-system components referenced throughout.
- `src/pages/ConceptsPage.tsx` — the app's live "Concepts Lab", a searchable index of pattern demos.
