# 05 — Performance / परफ़ॉर्मेंस

> Bilingual reference. Every concept appears in **English** and in **हिंदी**.
> Every example cites **real code from this repository**.
>
> The single most important sentence in this document: **most React apps are not slow because
> they re-render too much. They are slow because they ship too much JavaScript and render too many
> DOM nodes.** Memoization is the third thing to try, not the first. This document is ordered by
> leverage, and the [checklist](#14-the-checklist-ordered-by-leverage) at the end is the summary.

---

## Table of contents

1. [How React actually re-renders](#1-how-react-actually-re-renders)
2. [Reconciliation, the diffing algorithm, and keys](#2-reconciliation-the-diffing-algorithm-and-keys)
3. [React.memo / useMemo / useCallback](#3-reactmemo--usememo--usecallback)
4. [Virtualization / windowing](#4-virtualization--windowing)
5. [Code splitting & lazy loading](#5-code-splitting--lazy-loading)
6. [Concurrent features: useTransition vs useDeferredValue](#6-concurrent-features-usetransition-vs-usedeferredvalue)
7. [Context performance](#7-context-performance)
8. [Redux selector performance](#8-redux-selector-performance)
9. [Bundle size, tree shaking, vendor chunking](#9-bundle-size-tree-shaking-vendor-chunking)
10. [Web Vitals: LCP, CLS, INP](#10-web-vitals-lcp-cls-inp)
11. [Images](#11-images)
12. [Debounce vs throttle](#12-debounce-vs-throttle)
13. [Profiling](#13-profiling)
14. [The checklist, ordered by leverage](#14-the-checklist-ordered-by-leverage)

---

## 1. How React actually re-renders

### 🇬🇧 English

**Concept.** When a component's state changes, React re-renders **that component and every
descendant below it**, by default. Not just the components whose props changed — *all* of them.
"Re-render" means: call the component function again, produce a new element tree, diff it against
the previous one, and commit only the DOM changes that are actually different.

Two things people conflate, and separating them is half the battle:

- **Render** = calling your function. Cheap-ish. Produces JS objects.
- **Commit** = touching the DOM. Expensive.

A re-render that produces an identical tree costs you the render but **not** the commit. That is
why "my component re-rendered" is not automatically a bug.

**Why it works this way.** React has no idea which parts of your JSX depend on which state. It
cannot know that `<ExpensiveChart />` doesn't read `searchQuery`. So it takes the safe option:
re-run everything below the state change, then let the diff throw away the work that didn't matter.
Predictable and correct, at the cost of some wasted renders.

**THE #1 MISCONCEPTION.** *"If the parent re-renders, the child must re-render."*

**It does not have to.** And this is the single best performance point you can make in an
interview, because most candidates don't know it.

A child re-renders when the parent re-renders **only if the parent creates a new element for it**.
If the child arrives as `children` (or any element prop), the element was created in the
*grandparent's* render. When the parent re-renders, `props.children` is the **same object
reference** as before. React compares the old and new element: same `type`, same `props` object,
`Object.is` equal → **it bails out and skips the entire subtree.** No `memo` required.

```tsx
// ❌ SLOW — ExpensiveTree is re-created on every keystroke, and re-renders.
function Page() {
  const [query, setQuery] = useState('');
  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <ExpensiveTree />          {/* new element every render */}
    </div>
  );
}

// ✅ FAST — zero memo, zero useCallback. ExpensiveTree NEVER re-renders on a keystroke.
function Page() {
  return (
    <SearchShell>
      <ExpensiveTree />          {/* created HERE, in Page's render — Page doesn't re-render */}
    </SearchShell>
  );
}

function SearchShell({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState('');   // the state now lives BELOW ExpensiveTree's creation
  return (
    <div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      {children}                 {/* same reference every render → React bails out */}
    </div>
  );
}
```

Two techniques, one idea:
- **Move state down** — put the state in the smallest component that needs it.
- **Lift content up / pass as `children`** — so the expensive subtree is created outside the
  component that re-renders.

Both are **structural** fixes. They cost nothing at runtime, they cannot rot, and they beat
memoization every time. Memoization is what you reach for when you can't restructure.

**How this project uses it.** `src/app/AppProviders.tsx:26` takes `children` rather than importing
and rendering `<App />` itself — so a re-render of any provider does not re-render the app tree.
`src/components/ui/Card.tsx` and every layout component in `src/components/layout/` do the same.

### 🇮🇳 हिंदी

**Concept.** जब component की state बदलती है, React **उस component और उसके नीचे के हर descendant**
को by default re-render करता है। सिर्फ़ उन्हें नहीं जिनके props बदले — *सबको*। "Re-render" का मतलब:
component function दोबारा call करो, नया element tree बनाओ, पुराने से diff करो, और DOM में सिर्फ़ वही
बदलाव commit करो जो सच में अलग हैं।

दो चीज़ें लोग गड्डमड्ड कर देते हैं, और इन्हें अलग करना ही आधी लड़ाई है:

- **Render** = तुम्हारा function call होना। सस्ता-सा। JS objects बनाता है।
- **Commit** = DOM को छूना। महँगा।

जो re-render वही पुराना tree बनाता है, उसमें render की क़ीमत लगती है, **commit की नहीं**। इसीलिए
"मेरा component re-render हुआ" अपने आप में bug नहीं है।

**ऐसा क्यों है।** React को पता ही नहीं कि तुम्हारे JSX का कौन-सा हिस्सा किस state पर निर्भर है। उसे
नहीं पता कि `<ExpensiveChart />` `searchQuery` पढ़ता ही नहीं। तो वो सुरक़्षित रास्ता लेता है: state
change के नीचे सब कुछ दोबारा चलाओ, फिर diff में जो बेकार था उसे फेंक दो। भरोसेमंद और सही — क़ीमत है
कुछ बेकार renders।

**सबसे बड़ी ग़लतफ़हमी।** *"Parent re-render हुआ तो child को re-render होना ही पड़ेगा।"*

**नहीं पड़ेगा।** और यही वो एक point है जो interview में सबसे ज़्यादा असर करता है, क्योंकि ज़्यादातर
candidates को ये पता ही नहीं होता।

Child तभी re-render होता है जब parent उसके लिए **नया element बनाता है**। अगर child `children` की
तरह (या किसी element prop की तरह) आया है, तो वो element *grandparent* के render में बना था। Parent
के re-render पर `props.children` **वही पुराना object reference** होता है। React पुराने और नए element
की तुलना करता है: वही `type`, वही `props` object, `Object.is` बराबर → **वो पूरा subtree skip कर देता
है।** कोई `memo` नहीं चाहिए।

दो तकनीक, एक ही विचार:
- **State को नीचे ले जाओ** — state उस सबसे छोटे component में रखो जिसे वो चाहिए।
- **Content को ऊपर उठाओ / `children` की तरह भेजो** — ताकि महँगा subtree उस component के *बाहर* बने
  जो re-render हो रहा है।

दोनों **structural** fix हैं। Runtime पर मुफ़्त हैं, सड़ नहीं सकते, और memoization से हमेशा बेहतर हैं।
Memoization तब उठाओ जब restructure कर ही न सको।

**ये project इसे कैसे use करता है।** `src/app/AppProviders.tsx:26` `children` लेता है — `<App />`
को ख़ुद import करके render नहीं करता — तो किसी भी provider के re-render पर पूरा app tree re-render
नहीं होता।

---

### Common mistakes

#### ❌ BROKEN — state at the top of the page

```tsx
function CatalogPage() {
  const [isCartOpen, setCartOpen] = useState(false);   // 🔥 only the drawer cares
  return (
    <>
      <Header onCartClick={() => setCartOpen(true)} />
      <ProductGrid products={products} />              {/* 60 cards re-render on every drawer toggle */}
      <CartDrawer isOpen={isCartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
```

#### ✅ FIXED — this project puts it in the store, subscribed only where it's read

`src/store/cartSlice.ts:29` keeps `isOpen` in the cart slice, and `src/store/cartSlice.ts:119`
exposes `selectCartIsOpen`. Only `CartDrawer` subscribes to it. The grid never hears about it:

```tsx
// The drawer subscribes. Nobody else does. Toggling it re-renders exactly one component.
const isOpen = useAppSelector(selectCartIsOpen);
```

The slice's own comment (`src/store/cartSlice.ts:28`) says why it lives there:
*"Drawer visibility lives here so 'add to cart' can open the drawer in one dispatch."*

### Performance considerations

- A re-render that produces an identical tree costs a function call and a diff — typically
  microseconds. **Do not optimise it.**
- A re-render of 60 components that each build a 30-node subtree costs milliseconds. **Do optimise
  that** — first structurally, then with `memo`.
- Rendering is **not** the same as committing. React DevTools Profiler shows both; learn to read
  the difference.

### When to care / when NOT to care

**Care** when: a list is long, a subtree is deep, or the render blocks an input.
**Do NOT care** when: a `<div>` re-rendered. That is not a bug, and "fixing" it with `memo` makes
the app strictly slower (you added a comparison to avoid work that was cheaper than the comparison).

---

## 2. Reconciliation, the diffing algorithm, and keys

### 🇬🇧 English

**Concept.** **Reconciliation** is how React decides what to change in the DOM. It compares the new
element tree against the previous one and produces a minimal set of DOM operations.

A general tree-diff is **O(n³)**. React ships an **O(n)** heuristic by making two assumptions:

1. **Two elements of different `type` produce entirely different trees.**
   If `type` changes (`<div>` → `<span>`, or `ComponentA` → `ComponentB`), React does **not** try to
   match children. It **unmounts the entire old subtree** (running every cleanup, destroying all
   state) and **mounts a fresh one.** This is why defining a component inside another component's
   render is catastrophic — see `docs/04-design-patterns.md` §1.

2. **The developer can hint at which children are stable across renders, via `key`.**
   Without keys, React diffs children **by index**. With keys, it diffs **by identity**.

**Why keys exist.** Consider a list going from `[B, C]` to `[A, B, C]` — one insert at the front.

**Diffing by index (no key, or `key={index}`):**

| slot | before | after | React's conclusion |
|---|---|---|---|
| 0 | B | A | "slot 0's content changed B → A" → **mutate the DOM node** |
| 1 | C | B | "slot 1's content changed C → B" → **mutate the DOM node** |
| 2 | — | C | "a new item appeared" → **mount** |

React mutated two nodes and mounted one. Three operations for what should have been **one insert**.

**Diffing by identity (`key={item.id}`):**

React sees keys `[b, c]` → `[a, b, c]`. Keys `b` and `c` still exist → **reuse those exact DOM
nodes and their state**, unchanged. Key `a` is new → **insert one node.** One operation.

**THE REAL BUG IS NOT PERFORMANCE — IT IS STATE.** This is what interviewers are actually testing.

With `key={index}`, React reuses the **component instance at that index**. State is attached to the
instance, not to your data. So on an insert at the front:

- The DOM node that held B's `<input>` now renders A's data — but **keeps B's input value**, B's
  `useState`, B's focus, B's scroll position, B's CSS transition.
- Everything shifts by one, and every stateful child is now attached to the **wrong item**.

**How this project uses it.** `src/features/products/components/ProductGrid.tsx:120`:

```tsx
{products.map((product) => (
  <ProductCard
    key={product.id}                       // ← stable, unique, tied to the DATA
    product={product}
    onAddToCart={onAddToCart}
    quantityInCart={cartQuantities?.[product.id] ?? 0}
  />
))}
```

`product.id` is a server-assigned primary key. It is stable across refetches, across sorts, across
filter changes. That is exactly the contract a key needs.

**Where the project uses `key={i}` — and why it's fine.**
`src/features/products/components/ProductGrid.tsx:89`:

```tsx
{Array.from({ length: skeletonCount }, (_, i) => (
  <ProductCardSkeleton key={i} />
))}
```

This is **correct**, and knowing *why* is the mark of someone who actually understands keys rather
than having memorised "index keys bad":

- The list is **static** — it never reorders, never inserts, never deletes.
- The items are **identical and interchangeable** — swapping skeleton 3 and skeleton 7 is a no-op.
- The items are **stateless** — there is no input value, no focus, nothing to attach to the wrong
  item.

`key={index}` is only a bug when the list can **reorder, insert, or delete** AND the children have
**state or DOM identity** (focus, an input value, an animation, a scroll position). Otherwise it is
fine and the "never use index as key" rule is cargo cult.

### 🇮🇳 हिंदी

**Concept.** **Reconciliation** वो प्रक्रिया है जिससे React तय करता है कि DOM में क्या बदलना है। वो
नए element tree की तुलना पुराने से करता है और सबसे कम DOM operations निकालता है।

आम tree-diff **O(n³)** होता है। React **O(n)** heuristic चलाता है, दो मान्यताओं पर:

1. **अलग `type` वाले दो elements पूरी तरह अलग tree बनाते हैं।** `type` बदला (`<div>` → `<span>`, या
   `ComponentA` → `ComponentB`) तो React children को match करने की कोशिश ही नहीं करता। वो **पूरा
   पुराना subtree unmount कर देता है** (हर cleanup चलाकर, सारी state नष्ट करके) और **नया mount करता
   है।** इसीलिए किसी component के render के अंदर component define करना विनाशकारी है — देखो
   `docs/04-design-patterns.md` §1.

2. **Developer `key` से बता सकता है कि कौन-से children renders के बीच वही हैं।** Key के बिना React
   children को **index से** diff करता है। Key के साथ **identity से**।

**Keys क्यों हैं।** मान लो list `[B, C]` से `[A, B, C]` हुई — आगे एक insert।

**Index से diff (कोई key नहीं, या `key={index}`):** React सोचता है slot 0 का content B से A हो गया
(node mutate करो), slot 1 का C से B (node mutate करो), और slot 2 नया है (mount करो)। **तीन operations**
— जबकि होना सिर्फ़ **एक insert** चाहिए था।

**Identity से diff (`key={item.id}`):** React देखता है keys `[b, c]` → `[a, b, c]`। `b` और `c` अब भी
मौजूद हैं → **वही DOM nodes और वही state जस की तस reuse करो।** `a` नया है → **एक node insert करो।**
एक operation।

**असली bug performance नहीं, STATE है।** यही interviewer असल में जाँच रहा होता है।

`key={index}` के साथ React **उस index पर बैठे component instance** को reuse करता है। State instance
से चिपकी होती है, तुम्हारे data से नहीं। तो आगे insert होते ही:

- जिस DOM node में B का `<input>` था, वो अब A का data दिखाएगा — लेकिन **B की input value**, B की
  `useState`, B का focus, B की scroll position सब अपने पास रखे रहेगा।
- सब कुछ एक खिसक जाएगा, और हर stateful child **ग़लत item** से चिपक जाएगा।

**ये project इसे कैसे use करता है।** `src/features/products/components/ProductGrid.tsx:120` पर
`key={product.id}` — server का primary key: refetch, sort, filter — हर हाल में stable। यही contract
एक key को चाहिए।

**Project `key={i}` कहाँ इस्तेमाल करता है — और वो सही क्यों है।**
`ProductGrid.tsx:89` पर skeletons में `key={i}` है, और वो **सही** है। *क्यों* पता होना ही उसे "index
key बुरी है" रट लेने वाले से अलग करता है:

- List **static** है — न reorder, न insert, न delete।
- Items **एक जैसे और आपस में बदले जा सकने वाले** हैं — skeleton 3 और 7 अदल-बदल दो, कुछ नहीं होगा।
- Items **stateless** हैं — कोई input value नहीं, कोई focus नहीं, ग़लत item से चिपकने के लिए कुछ है ही नहीं।

`key={index}` तभी bug है जब list **reorder/insert/delete** हो सकती हो **और** children में **state या
DOM identity** हो (focus, input value, animation, scroll)। वरना वो ठीक है, और "index key कभी मत
इस्तेमाल करो" एक cargo cult नियम है।

---

**The live demo is `src/patterns/performance/KeyDemo.tsx`**, and it is built to make the *state*
bug visible, not just the performance one. `GiftNoteRow` (`src/patterns/performance/KeyDemo.tsx:68`)
holds a gift-note string in its **own `useState`** — *"exactly like a real cart row with a quantity
input, a checkbox or a focused field. That state lives in the FIBER, and the key is what decides
which fiber a row gets."* Toggle the demo between `key={index}` and `key={id}`, type a note, then
insert a row at the top: with index keys the note jumps to the wrong product; with id keys it stays
put. The header comment (`:41`) also enumerates exactly when `key={index}` **is** safe.

### The stateful-children demo — broken vs fixed

```tsx
// ❌ BROKEN — index keys + stateful children
function CartLines({ lines, onRemove }: { lines: CartLine[]; onRemove: (id: number) => void }) {
  return (
    <ul>
      {lines.map((line, i) => (
        <li key={i}>                                   {/* 🔥 */}
          <span>{line.title}</span>
          {/* An UNCONTROLLED input — its value lives in the DOM node, attached to the INSTANCE. */}
          <input type="text" defaultValue={String(line.quantity)} aria-label="Quantity" />
          <button onClick={() => onRemove(line.productId)}>Remove</button>
        </li>
      ))}
    </ul>
  );
}
```

**Reproduce the bug in four steps:**
1. Cart is `[Lamp, Desk, Chair]`. You type `5` into Lamp's quantity box.
2. You click **Remove** on **Lamp**.
3. Lines become `[Desk, Chair]`. React diffs by index: slot 0 was Lamp, is now Desk.
4. React **reuses** the `<li>` at index 0 — including its `<input>` DOM node. **Desk's quantity box
   now shows `5`.** You deleted the lamp and the desk inherited its quantity.

The user sees a number they never typed, on a product they never touched. And your `defaultValue`
did nothing, because the input was never remounted.

```tsx
// ✅ FIXED
{lines.map((line) => (
  <li key={line.productId}>                           {/* stable identity */}
    <span>{line.title}</span>
    <input type="text" defaultValue={String(line.quantity)} aria-label="Quantity" />
    <button onClick={() => onRemove(line.productId)}>Remove</button>
  </li>
))}
```

Now removing Lamp removes **Lamp's** `<li>` and its input node with it. Desk keeps its own.

### `key` as a remount tool

`key` isn't only for lists. Changing a `key` on **any** element is how you tell React *"this is a
different thing — throw away the old instance and its state."*

```tsx
// Reset the entire edit form when the user switches to a different product.
<EditProductForm key={product.id} product={product} />
```

Without the key, switching products keeps the old form instance and its half-typed state. With it,
React unmounts and remounts. This is the **correct** alternative to a `useEffect` that resets ten
fields, and it is a great answer to "how do you reset a component's state from the parent?"

### Performance considerations

- Keys are effectively free. `key={product.id}` costs a `Map` lookup during the diff.
- A **non-unique** key is worse than no key: React warns, and the behaviour is undefined-ish
  (duplicate keys collide in the lookup map).
- A key that changes every render (`key={Math.random()}`) **remounts the element every render** —
  destroying and rebuilding the DOM node, running every effect's cleanup and setup, losing focus.
  It is the slowest possible thing you can do and people genuinely ship it.

### When to use / when NOT to use

| `key={stableId}` | `key={index}` |
|---|---|
| Any list that can reorder, insert, or delete | A static list that never changes |
| Any list whose children have state, focus, inputs, or animations | Skeleton placeholders (`ProductGrid.tsx:89`) |
| **Default. Always.** | Only when you can prove the list is static AND the children are stateless |

Never: `key={Math.random()}`, `key={JSON.stringify(item)}` (slow, and changes on any edit).

---

## 3. React.memo / useMemo / useCallback

### 🇬🇧 English

**Concept — three different tools, constantly confused.**

| | Memoizes | Returns | Prevents |
|---|---|---|---|
| `React.memo(Component)` | a **component** | a component | a re-render caused by the **parent** |
| `useMemo(fn, deps)` | a **value** | the value | a **recomputation** |
| `useCallback(fn, deps)` | a **function** | the function | a **new function identity** |

`useCallback(fn, deps)` is literally `useMemo(() => fn, deps)`. That's it. That is the whole
difference, and it's a common interview question.

**How `React.memo` works.** It wraps a component and, before re-rendering it, runs a **shallow
comparison** of the new props against the old (`Object.is` on each key). If every prop is equal, it
**skips the render** and reuses the last output.

Two things it is **not**, both spelled out in `src/features/products/components/ProductCard.tsx:158`:

- **It is NOT free.** Every render costs a shallow comparison of every prop. On a small, cheap,
  rarely-re-rendered component that comparison is *more expensive than the render it is trying to
  avoid.*
- **It does NOT stop a re-render caused by the component's own state, or by a context it consumes.**
  `memo` only intercepts renders that come from the **parent**. A memoized component that calls
  `useContext(CartContext)` re-renders on every cart change, no matter what `memo` says.

**HOW memo IS DEFEATED — and it is defeated constantly.**

Shallow comparison uses `Object.is`. For objects, arrays and functions that means **reference
identity**. Every one of these creates a **brand-new reference on every parent render**, so the
comparison fails on the first prop it checks:

```tsx
<MemoizedCard onClick={() => add(p)} />          {/* new function every render */}
<MemoizedCard style={{ margin: 8 }} />           {/* new object every render */}
<MemoizedCard items={products.filter(inStock)} />{/* new array every render */}
<MemoizedCard config={{ ...defaults }} />        {/* new object every render */}
<MemoizedCard>{<Icon />}</MemoizedCard>          {/* new element every render */}
```

And this is the cruel part: **the memoized component is now strictly SLOWER than the un-memoized
one.** You pay the comparison, you fail it, and you re-render anyway. `ProductCard`'s comment says
exactly this:

> *"Shallow-equal fails on the first prop it checks, memo re-renders anyway, and you have bought
> yourself a props comparison per card per render for exactly zero benefit — the memoised component
> is now strictly SLOWER than the un-memoised one. This is the single most common way memo is
> silently defeated in real codebases, and it is why the two (`memo` on the child, `useCallback` on
> the handler) are a package deal: **neither one is worth anything alone.**"*

**The live demo is `src/patterns/performance/MemoDemo.tsx`.** It renders the same row twice —
`PlainRow` (`:39`) and `MemoRow` (`:67`, `memo(...)`) — and gives you two switches: one that flips
the handler between a **stable** `useCallback` (`src/patterns/performance/MemoDemo.tsx:101`) and an
**unstable** inline arrow (`:106`), and one for an unrelated piece of parent state. Watching the
render counts as you toggle them is the entire lesson in one screen: `memo` + stable handler = the
rows never re-render; `memo` + unstable handler = they re-render anyway, *plus* you now pay the
comparison. `src/patterns/performance/UseMemoDemo.tsx` does the same for `useMemo`.

**How the real product code uses it — and note that it only works because of what the PARENT does.**

`src/features/products/components/ProductCard.tsx:173`:

```tsx
export const ProductCard = memo(ProductCardImpl);
ProductCard.displayName = 'ProductCard';
```

That is worthless on its own. It works because:

1. **`product` is a stable reference** — it comes straight out of the React Query cache. Map over
   the same `data.items` twice and you get the **same objects**, so `Object.is` holds. If the parent
   did `products.map(p => ({ ...p, foo: 1 }))` in its render body, every `product` prop would be a
   fresh object and memo would **never once** bail out.
2. **`onAddToCart` is a `useCallback`** in `src/features/products/hooks/useAddToCart.ts:40`, with
   deps `[dispatch, toast]` — both stable for the lifetime of the app (Redux's `dispatch` never
   changes; `ToastContext` deliberately splits its dispatch into its own context for exactly this
   reason — see §7). So the identity is effectively permanent.
3. **`quantityInCart` is a number.** `Object.is(3, 3)` is `true`. Had the parent passed the whole
   cart line object, it would churn.

That is the discipline `memo` demands, and it is why `memo` on its own is cargo cult.

**THE HONEST ACCOUNTING — memoizing everything is a known anti-pattern.**

Every `useMemo`/`useCallback` costs you:
- **Memory** — the cached value and the dep array are retained for the component's lifetime.
- **Time on every render** — comparing the dep array (`Object.is` per dep). This is not zero.
- **Complexity** — a dep array is a thing that can be wrong, and a stale closure is a real bug class
  that `useMemo` introduces and plain code does not have.

`useMemo(() => a + b, [a, b])` is **slower than `a + b`**. Comparing two deps and reading a cache
costs more than an addition. Wrapping every value in `useMemo` makes your app measurably slower and
your code measurably worse.

**The React Compiler changes this.** React's compiler (`babel-plugin-react-compiler`, stable as of
React 19) analyses your components at build time and **inserts the memoization for you** — it can
prove which values depend on which, so it memoizes precisely and correctly, with no dep arrays to
get wrong. When it is enabled, `memo`/`useMemo`/`useCallback` become **largely redundant**, and the
project's own comment acknowledges this
(`src/features/products/components/ProductCard.tsx:170`):

> *"(React Compiler, once enabled, memoises this automatically and the explicit `memo` +
> `useCallback` pair becomes redundant. Until then, this is the manual equivalent.)"*

What it does **not** change: virtualization, bundle size, network waterfalls, and CLS. The compiler
fixes wasted renders. Wasted renders were never your biggest problem.

### 🇮🇳 हिंदी

**Concept — तीन अलग औज़ार, जिन्हें लोग लगातार गड्डमड्ड करते हैं।**

- `React.memo(Component)` — **component** को memoize करता है; **parent की वजह से होने वाला
  re-render** रोकता है।
- `useMemo(fn, deps)` — **value** को memoize करता है; **दोबारा गणना** रोकता है।
- `useCallback(fn, deps)` — **function** को memoize करता है; **नई function identity** रोकता है।

`useCallback(fn, deps)` शाब्दिक रूप से `useMemo(() => fn, deps)` है। बस इतना ही फ़र्क़ है — और यही
अक्सर पूछा जाता है।

**`React.memo` कैसे काम करता है।** वो component को लपेटता है और re-render से पहले नए props की पुराने
से **shallow comparison** करता है (हर key पर `Object.is`)। सब props बराबर हुए तो **render skip** कर
देता है और पिछला output दोबारा इस्तेमाल कर लेता है।

दो चीज़ें जो वो **नहीं** है (`ProductCard.tsx:158` में साफ़ लिखा है):

- **वो मुफ़्त नहीं है।** हर render पर हर prop की shallow comparison की क़ीमत लगती है। छोटे, सस्ते,
  कम re-render होने वाले component पर वो comparison *उस render से भी महँगी है जिसे वो बचाने चली थी।*
- **वो component की अपनी state या उसके consume किए context से होने वाला re-render नहीं रोकता।**
  `memo` सिर्फ़ **parent** से आने वाले renders को रोकता है। जो memoized component
  `useContext(CartContext)` call करता है, वो हर cart change पर re-render होगा — `memo` कुछ नहीं कर
  सकता।

**Memo कैसे हारता है — और वो लगातार हारता है।**

Shallow comparison `Object.is` इस्तेमाल करती है। Objects, arrays, functions के लिए इसका मतलब है
**reference identity**। ऊपर दिए हर उदाहरण (inline arrow, inline object, inline array, inline element)
में **हर parent render पर एक बिल्कुल नया reference** बनता है, तो comparison पहले ही prop पर fail हो
जाती है।

और ये सबसे क्रूर हिस्सा है: **अब memoized component बिना memo वाले से सख़्ती से धीमा है।** तुमने
comparison की क़ीमत भी चुकाई, वो fail भी हुई, और re-render भी हुआ। इसीलिए `memo` (child पर) और
`useCallback` (handler पर) एक **package deal** हैं: **अकेले दोनों में से कोई किसी काम का नहीं।**

**ये project इसे कैसे use करता है — और ध्यान दो कि ये सिर्फ़ इसलिए काम करता है क्योंकि PARENT सही काम
कर रहा है।** `ProductCard.tsx:173` पर `memo(ProductCardImpl)` अकेले बेकार होता। वो काम करता है
क्योंकि:

1. **`product` एक stable reference है** — सीधे React Query cache से आता है। वही `data.items` दो बार
   map करो, वही objects मिलेंगे। अगर parent ने render में `products.map(p => ({ ...p }))` कर दिया
   होता, तो हर `product` prop नया object होता और memo **एक बार भी** bail out न करता।
2. **`onAddToCart` एक `useCallback` है** (`useAddToCart.ts:40`), deps `[dispatch, toast]` — दोनों
   app की पूरी ज़िंदगी stable (Redux का `dispatch` कभी नहीं बदलता; `ToastContext` जान-बूझकर अपने
   dispatch को अलग context में बाँटता है, ठीक इसीलिए — §7 देखो)।
3. **`quantityInCart` एक number है।** `Object.is(3, 3)` सच है। अगर parent पूरा cart line object भेज
   देता, तो हर बार churn होता।

**ईमानदार हिसाब — हर चीज़ memoize करना एक जाना-माना anti-pattern है।**

हर `useMemo`/`useCallback` की क़ीमत:
- **Memory** — cached value और dep array component की पूरी उम्र तक रखे रहते हैं।
- **हर render पर समय** — dep array की तुलना (हर dep पर `Object.is`)। ये शून्य नहीं है।
- **जटिलता** — dep array एक ऐसी चीज़ है जो ग़लत हो सकती है, और stale closure एक असली bug class है जो
  `useMemo` लाता है और सादा code नहीं लाता।

`useMemo(() => a + b, [a, b])` **`a + b` से धीमा है।** दो deps की तुलना और cache पढ़ना एक जोड़ से महँगा
है। हर value को `useMemo` में लपेटने से app नापने लायक धीमी और code नापने लायक बदतर हो जाता है।

**React Compiler इसे बदल देता है।** React का compiler (React 19 के साथ stable) build time पर तुम्हारे
components को analyse करता है और **memoization ख़ुद डाल देता है** — वो साबित कर सकता है कि कौन-सी value
किस पर निर्भर है, तो वो सटीक और सही memoize करता है, बिना किसी dep array के जिसे तुम ग़लत लिख सको।
जब वो चालू होगा, `memo`/`useMemo`/`useCallback` **काफ़ी हद तक बेमानी** हो जाएँगे।

जो वो **नहीं** बदलेगा: virtualization, bundle size, network waterfalls, और CLS। Compiler बेकार renders
ठीक करता है। बेकार renders कभी तुम्हारी सबसे बड़ी समस्या थे ही नहीं।

---

### Broken vs fixed

#### ❌ BROKEN — memo defeated by an inline arrow

```tsx
const ProductCard = memo(ProductCardImpl);

function ProductGrid({ products }: { products: Product[] }) {
  const dispatch = useAppDispatch();
  return (
    <div>
      {products.map((p) => (
        // 🔥 A new function per card, per render. All 60 memo comparisons fail.
        // You now pay 60 shallow comparisons AND 60 re-renders. Worse than no memo.
        <ProductCard key={p.id} product={p} onAddToCart={() => dispatch(addItem({ product: p }))} />
      ))}
    </div>
  );
}
```

#### ✅ FIXED — the project's version

```tsx
// src/features/products/hooks/useAddToCart.ts:40 — ONE stable function for all 60 cards.
const addToCart = useCallback((product: Product) => {
  dispatch(addItem({ product, quantity: 1 }));
  dispatch(openCart());
  toast(`${product.title} added to cart`, 'success');
}, [dispatch, toast]);

// src/features/products/components/ProductGrid.tsx:120 — passed straight through.
{products.map((product) => (
  <ProductCard
    key={product.id}
    product={product}
    onAddToCart={onAddToCart}                                {/* stable */}
    quantityInCart={cartQuantities?.[product.id] ?? 0}       {/* a number */}
  />
))}
```

Note the handler takes the `product` as an **argument** rather than closing over it. That is what
lets one function serve sixty cards. If you find yourself needing a per-item closure, that is the
signal to pass the item to the handler instead.

#### ❌ BROKEN — memo defeated by a derived array

```tsx
function CatalogPage() {
  const { data } = useProducts(query);
  // 🔥 New array AND new objects on every render. `memo` on ProductCard is now pure overhead.
  const products = (data?.items ?? []).map((p) => ({ ...p, isNew: isRecent(p.createdAt) }));
  return <ProductGrid products={products} onAddToCart={addToCart} />;
}
```

#### ✅ FIXED — derive inside the child, or memoize the derivation

```tsx
// Option A (best): don't derive at all. `isRecent(product.createdAt)` inside ProductCard is free
// and keeps `product` as the cache's stable reference.

// Option B: if the derivation is genuinely expensive, memoize it.
const products = useMemo(
  () => (data?.items ?? []).map((p) => ({ ...p, isNew: isRecent(p.createdAt) })),
  [data?.items],
);
// But note: this preserves the ARRAY identity, not the OBJECT identities. Each `product` is still
// a new object whenever `data.items` changes — which is fine, because that's when it SHOULD change.
```

#### ❌ BROKEN — `useMemo` on something trivial

```tsx
const total = useMemo(() => price * quantity, [price, quantity]);   // 🔥 slower than `price * quantity`
const label = useMemo(() => `${count} items`, [count]);             // 🔥 slower than the template literal
const isEmpty = useMemo(() => items.length === 0, [items]);         // 🔥 come on
```

#### ✅ FIXED

```tsx
const total = price * quantity;
const label = `${count} items`;
const isEmpty = items.length === 0;
```

### When `useMemo` genuinely earns its place

Exactly three cases:

1. **The computation is actually expensive.** Sorting 10,000 rows, a heavy `reduce`, parsing.
   `src/features/products/hooks/useAddToCart.ts:35` builds a `productId → quantity` map with
   `Object.fromEntries(lines.map(...))`, keyed on `[lines]` — *"the O(n) pass runs only when the cart
   actually changes, not on every keystroke in the search box."*
2. **The result is a prop to a memoized child.** You're preserving *reference identity*, not saving
   computation. This is by far the most common legitimate use.
3. **The result is a dependency of another hook.** An unstable object in a `useEffect` dep array is
   an infinite loop.

`src/features/products/hooks/useProductFilters.ts:115` is case 3 + case 2: the `query` object is
memoized on `[searchParams]` because it is fed straight into React Query's `queryKey`, and a fresh
object every render would... well, React Query hashes keys structurally, so it would survive — but it
is also fed to `ProductFilters` as a prop, and it feeds `activeFilters` at `:319`.

### Performance considerations — the honest numbers

- A shallow prop comparison over 3 props: on the order of **tens of nanoseconds**.
- A render of a trivial component: on the order of **microseconds**.
- So `memo` on a trivial component with 3 props: you're spending 10ns to *maybe* save 1µs. That
  sounds like a win — until you notice it fails 90% of the time because of an unstable prop, in
  which case you spent 10ns to save nothing, 60 times per keystroke.
- The real wins are where the render is genuinely expensive: a card with 30 DOM nodes, a chart, a
  table row with formatting logic. `ProductCard` qualifies (it renders ~15 elements and calls
  `formatDiscount`). A `<Badge>` does not.

**Measure. Then memoize. Not the other way round.**

### When to use / when NOT to use

| Use `memo` | Do NOT use `memo` |
|---|---|
| A component rendered **many times** in a list, whose parent re-renders often | A component that renders once |
| An **expensive** subtree (chart, table, editor) | A `<Button>`, a `<Badge>`, a `<div>` |
| You have **verified** all its props are referentially stable | Any prop is an inline object/array/function/element |
| You have **measured** the win | "It might help" |

| Use `useCallback` | Do NOT use `useCallback` |
|---|---|
| The function is a prop to a memoized child | The function is only used in an `onClick` on a plain DOM element |
| The function is a dep of `useEffect`/`useMemo` | Nothing depends on its identity |
| The function is returned from a custom hook (you don't know who'll consume it) | You're wrapping every handler out of habit |

**Blunt version:** the community over-memoizes by an enormous margin. A codebase where every handler
is a `useCallback` and every value is a `useMemo` is slower, harder to read, and has more bugs than
one with none. Structural fixes (§1) beat memoization. Fewer DOM nodes (§4) beats both. And the
React Compiler is coming to make most of this argument moot.

---

## 4. Virtualization / windowing

### 🇬🇧 English

**Concept.** Render only the items **currently visible in the viewport** (plus a small overscan
buffer), not the whole list. As the user scrolls, recycle: unmount what left, mount what entered.
The scroll container is given the full height via a spacer, so the scrollbar still behaves correctly.

**Why it exists — and why memoization cannot fix this.** This is the key point.

With 10,000 product rows, `React.memo` on the row can prevent 10,000 *re-renders*. It cannot prevent
the **10,000 DOM nodes from existing**. And those nodes cost you:

- **Memory** — 10,000 rows × ~20 nodes = 200,000 DOM nodes. Each is a heavyweight C++ object with
  style, layout and paint state. Hundreds of MB. On a mid-range Android phone, the tab gets killed.
- **Layout** — the browser must compute geometry for every node. A single `offsetHeight` read
  anywhere on the page forces a **full-document reflow** over all 200,000.
- **Paint & composite** — even offscreen nodes participate in layout and in the browser's internal
  bookkeeping.
- **The initial mount** — you have to create all 200,000 nodes *once*, and that alone is seconds of
  blocked main thread. `memo` doesn't help: nothing has re-rendered yet.

**No amount of memoization fixes a DOM-size problem.** `memo` optimises *renders*. Virtualization
optimises *nodes*. They solve orthogonal problems, and people constantly reach for the wrong one.

**How it works internally.**

1. Know (or estimate) each item's height.
2. Read `scrollTop` from the container.
3. `startIndex = floor(scrollTop / itemHeight)`, `endIndex = startIndex + ceil(viewportHeight / itemHeight)`.
4. Render `items.slice(startIndex - overscan, endIndex + overscan)`.
5. Position them with `transform: translateY(startIndex * itemHeight)` (or absolute positioning)
   inside a spacer of height `items.length * itemHeight`, so the scrollbar is the right size.

The hard parts are **variable heights** (you must measure and cache, and re-measure on resize) and
**scroll anchoring** (keeping the user's position stable when heights change above them). That is why
you use `@tanstack/react-virtual` or `react-window` rather than hand-rolling it in production.

**How this project relates to it.** The catalogue is **paginated**
(`src/features/products/pages/CatalogPage.tsx:176` renders a `Pagination`), so the grid never holds
more than one page — `DEFAULT_PAGE_SIZE` items. **Pagination is virtualization's boring, effective
cousin**, and it's the right call for a catalogue: it gives you shareable URLs
(`src/features/products/hooks/useProductFilters.ts:282` puts `page` in the URL), SEO-crawlable pages,
and a bounded DOM, for free.

The infinite variant (`src/features/products/hooks/useInfiniteProducts.ts:40`) is where the DOM grows
without bound — and it caps that explicitly at `:56`:

```tsx
// The under-discussed cost of infinite queries: a background refetch re-fetches EVERY
// page currently held, sequentially. Scroll to page 40, tab away, tab back, and you
// fire 40 requests and hold 40 pages of products in memory. `maxPages` caps the window
// (old pages are dropped from the far end), bounding both the memory and the refetch.
maxPages: 20,
```

`maxPages: 20` is a **data-layer** bound on the same problem virtualization solves at the **DOM
layer**. Twenty pages × 12 items = 240 cards — large, but survivable. Beyond that you would need
real windowing, and the honest answer in an interview is: *"I'd cap the pages, and if the product
requires unbounded scroll, I'd reach for `@tanstack/react-virtual` rather than hand-rolling it,
because variable heights and scroll anchoring are where hand-rolled implementations break."*

`src/hooks/useIntersectionObserver.ts` and `src/hooks/useInfiniteScroll.ts` provide the sentinel
machinery that triggers the next page fetch.

**And the hand-rolled windowing implementation is `src/patterns/performance/VirtualizedList.tsx`.**
It renders a `NaiveList` (`:171`) and a `VirtualList` (`:90`) side by side and **measures the actual
DOM node count of each** with a layout effect (`:115`) — *"so the claim is a measurement and not a
boast."* The three lines that *are* virtualization are flagged at `:103`. Two details from it worth
lifting: the scroll handler is **throttled, not debounced** (`:95` — *"A debounced scroll handler
updates nothing until the user STOPS scrolling — the list would stay blank mid-gesture"*, the exact
§12 distinction), and the header comment (`:40`) covers the a11y traps a virtualized list creates.

### 🇮🇳 हिंदी

**Concept.** सिर्फ़ **वही items render करो जो अभी viewport में दिख रहे हैं** (साथ में थोड़ा overscan
buffer), पूरी list नहीं। User scroll करे तो recycle करो: जो बाहर गया unmount, जो अंदर आया mount।
Scroll container को एक spacer से पूरी ऊँचाई दे दो ताकि scrollbar सही बर्ताव करे।

**ये क्यों है — और memoization इसे ठीक क्यों नहीं कर सकता।** यही असली बात है।

10,000 product rows पर `React.memo` 10,000 *re-renders* रोक सकता है। वो **10,000 DOM nodes के वजूद
में होने** को नहीं रोक सकता। और उन nodes की क़ीमत है:

- **Memory** — 10,000 rows × ~20 nodes = 2,00,000 DOM nodes। हर एक एक भारी-भरकम C++ object है, जिसमें
  style, layout, paint state है। सैकड़ों MB। मध्यम दर्जे के Android फ़ोन पर tab मार दिया जाएगा।
- **Layout** — browser को हर node की geometry निकालनी है। Page पर कहीं भी एक `offsetHeight` पढ़ लो, और
  पूरे document का reflow — दो लाख nodes पर।
- **Paint और composite** — offscreen nodes भी layout और browser की internal bookkeeping में शामिल हैं।
- **पहला mount** — दो लाख nodes एक बार तो बनाने ही हैं, और अकेले वही main thread को कई seconds ब्लॉक
  करेगा। `memo` यहाँ बेकार है: अभी तक कुछ re-render हुआ ही नहीं।

**DOM-size की समस्या को कितना भी memoization ठीक नहीं करेगा।** `memo` *renders* optimise करता है।
Virtualization *nodes* optimise करती है। दोनों अलग समस्याएँ हैं, और लोग लगातार ग़लत वाला उठा लेते हैं।

**अंदर कैसे काम करता है।** हर item की ऊँचाई जानो, container का `scrollTop` पढ़ो, `startIndex` और
`endIndex` निकालो, बस वही slice render करो, और उन्हें `transform: translateY(...)` से एक ऐसे spacer
के अंदर बिठा दो जिसकी ऊँचाई `items.length × itemHeight` है — ताकि scrollbar सही size का रहे।

मुश्किल हिस्से हैं **variable heights** (मापो और cache करो, resize पर दोबारा मापो) और **scroll
anchoring** (ऊपर वाली ऊँचाइयाँ बदलें तो user की जगह स्थिर रखो)। इसीलिए production में
`@tanstack/react-virtual` या `react-window` इस्तेमाल करते हैं, हाथ से नहीं लिखते।

**इस project का इससे रिश्ता।** Catalogue **paginated** है (`CatalogPage.tsx:176`), तो grid कभी एक page
से ज़्यादा नहीं रखता। **Pagination virtualization की उबाऊ लेकिन कारगर चचेरी बहन है** — और catalogue के
लिए यही सही फ़ैसला है: shareable URLs, SEO-crawlable pages, और bounded DOM — तीनों मुफ़्त।

Infinite variant (`useInfiniteProducts.ts:40`) में DOM बेतहाशा बढ़ता है — और वो उसे `:56` पर साफ़-साफ़
cap करता है: `maxPages: 20`। ये उसी समस्या पर **data-layer** की सीमा है जिसे virtualization **DOM-layer**
पर हल करती है। बीस pages × 12 items = 240 cards — बड़ा, लेकिन झेलने लायक। उससे आगे सच में windowing
चाहिए, और interview में ईमानदार जवाब यही है: *"मैं pages cap करूँगा, और अगर product को सच में unbounded
scroll चाहिए तो `@tanstack/react-virtual` उठाऊँगा — हाथ से नहीं लिखूँगा, क्योंकि variable heights और
scroll anchoring पर ही hand-rolled implementations टूटती हैं।"*

---

### Minimal implementation — fixed-height windowing

```tsx
interface VirtualListProps<T> {
  items: readonly T[];
  itemHeight: number;
  height: number;                      // the viewport height
  overscan?: number;
  renderItem: (item: T, index: number) => React.ReactNode;   // ← render prop (see doc 04 §2)
}

export function VirtualList<T>({
  items,
  itemHeight,
  height,
  overscan = 3,
  renderItem,
}: VirtualListProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);

  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const visibleCount = Math.ceil(height / itemHeight) + overscan * 2;
  const endIndex = Math.min(items.length, startIndex + visibleCount);

  const visible = items.slice(startIndex, endIndex);
  const offsetY = startIndex * itemHeight;

  return (
    <div
      style={{ height, overflowY: 'auto' }}
      // NOT debounced: a debounce would leave the list blank until the user STOPS scrolling.
      // Throttle it if it's hot, or rely on React's own batching. See §12.
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      {/* The spacer gives the scrollbar the right size for the FULL list. */}
      <div style={{ height: items.length * itemHeight, position: 'relative' }}>
        {/* One transform for the whole window — not one per item. GPU-composited, no layout. */}
        <div style={{ transform: `translateY(${offsetY}px)` }}>
          {visible.map((item, i) => (
            <div key={startIndex + i} style={{ height: itemHeight }}>
              {renderItem(item, startIndex + i)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

Even this toy version renders **~15 rows** instead of 10,000 — a 99.85% reduction in DOM nodes. No
memoization achieves anything remotely like that.

### Real-world e-commerce example

An admin **orders table** with 50,000 rows. The naive version freezes the tab for eight seconds on
mount and then makes every scroll janky. The virtualized version mounts in ~40ms and scrolls at
60fps, because there are never more than 30 `<tr>`s in the document.

### Common mistakes

#### ❌ BROKEN — using the array index as the key in a virtualized list

```tsx
{visible.map((item, i) => <Row key={i} item={item} />)}
// 🔥 `i` here is the index within the WINDOW (0..15), not within the list. Scroll down and
// row key 0 is now a completely different product — React reuses the instance and its state.
```

#### ✅ FIXED

```tsx
{visible.map((item, i) => <Row key={item.id} item={item} />)}
// Or, if there's no id: key={startIndex + i} — the ABSOLUTE index, which is stable per item.
```

#### ❌ BROKEN — virtualizing and then reading layout in a scroll handler

```tsx
onScroll={() => {
  const h = containerRef.current!.offsetHeight;   // 🔥 forces a synchronous reflow, every scroll event
  setScrollTop(containerRef.current!.scrollTop);
}}
```

#### ✅ FIXED — read the value you already have from the event, and measure once

```tsx
onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
// Measure `height` once with a ResizeObserver, not in the scroll handler.
```

### Performance considerations

- Virtualization **breaks Ctrl+F**, breaks the browser's native find-in-page, and breaks SEO
  (crawlers see 15 rows). For a public product catalogue, **pagination is often the better answer**
  — which is exactly why `CatalogPage` paginates.
- It also breaks **anchor links to items far down the list**, and complicates keyboard navigation.
- Variable-height virtualization requires measuring, which requires a layout pass, which is the
  thing you're trying to avoid. Libraries handle this with a measurement cache. Hand-rolled versions
  usually don't, and it shows.
- `content-visibility: auto` in CSS gives you a chunk of the benefit (the browser skips layout and
  paint for offscreen content) with **zero JavaScript**. It's underused, and it's a great thing to
  mention.

### When to use / when NOT to use

| Virtualize | Don't virtualize |
|---|---|
| Lists of **hundreds to thousands** of rows | Under ~100 items — you're adding complexity for nothing |
| Admin tables, chat logs, message lists, data grids | A public catalogue where SEO and Ctrl+F matter → **paginate** |
| The list is unbounded by nature (a feed) | The list is naturally bounded (a cart, a filter panel) |
| You have measured a slow mount or janky scroll | You have a re-render problem — that's `memo`, not this |

---
## 5. Code splitting & lazy loading

### 🇬🇧 English

**Concept.** Split the bundle into chunks that are fetched **on demand** instead of shipping one
giant `main.js`. `React.lazy(() => import('./Page'))` + `<Suspense fallback={...}>`.

**Why it exists.** `src/app/router.tsx:9` states it plainly:

> *"CODE SPLITTING — the single highest-leverage performance change in most React apps. Without it,
> every user downloads, parses and executes the ENTIRE app before they can see the home page —
> including the admin dashboard that 99% of them will never open, and the checkout flow they have
> not reached yet."*

And **parse + execute** is the part people forget. A 1MB JS bundle is not "1MB of download". On a
mid-range phone it is ~1s of download on 4G **plus ~1.5s of parse and compile on the main thread**,
during which the page is completely unresponsive. Bytes of JavaScript are the most expensive bytes
you can ship — far more expensive per byte than an image, which decodes off-thread and never blocks
interaction.

**HOW IT ACTUALLY WORKS — throwing a promise.** This is the mechanism question.

`import('./Page')` returns a **promise**. `lazy()` wraps it in a component that, while the promise is
pending, **throws the promise**. Not an error — the promise itself. React catches it, walks up the
tree to the nearest `<Suspense>` boundary, renders that boundary's `fallback`, and attaches a
`.then()` to the thrown promise so it can retry the render when it resolves.

`src/app/router.tsx:17`:

> *"How it works: `import()` returns a promise. `lazy()` wraps it in a component that THROWS that
> promise while it is pending — which is precisely the signal `<Suspense>` catches to show a
> fallback. This is the same throw-a-promise mechanism React Query and `use()` rely on;
> understanding it is what turns Suspense from magic into machinery."*

Once you know that, everything else about Suspense follows: it is `try/catch` for *asynchrony*, using
the only control-flow mechanism JavaScript gives you to abort a synchronous function — `throw`.

**How this project uses it.** `src/app/router.tsx:37`:

```tsx
/* Eager: the landing page is the most likely first paint, so bundling it with the shell
   avoids a pointless waterfall of shell -> chunk on the most common entry point. */
import { HomePage } from '@/pages/HomePage';

const CatalogPage = lazy(() =>
  import('@/features/products/pages/CatalogPage').then((m) => ({ default: m.CatalogPage })),
);
// ...every other route

/* The entire admin area is one chunk. A customer never downloads a byte of it. */
const AdminDashboardPage = lazy(() => import('@/features/admin/pages/AdminDashboardPage')...);
```

Note two deliberate decisions:
- **`HomePage` is eager.** Lazy-loading the most likely first route creates a **waterfall**: download
  the shell → parse it → *then* discover you need another chunk → download that. Two round trips for
  the page every user sees first. Bundling it with the shell is strictly better.
- **`.then(m => ({ default: m.CatalogPage }))`** — `React.lazy` requires a module with a **default
  export**. This project uses named exports (correctly — they're refactor-safe and tree-shakeable),
  so each import maps the named export onto `default`.

**WHERE TO PUT THE SUSPENSE BOUNDARY — and why the wrong placement blanks your app shell.**

This is the part interviewers probe, and `src/app/router.tsx:103` nails it:

> *"One Suspense boundary wrapping the ROUTE outlet, rather than one per lazy component. Placement is
> the whole game with Suspense. Put the boundary too high (around the entire app, including the
> header) and every navigation blanks the chrome — the user loses the nav bar and the cart badge for
> 200ms and the app feels like it reloaded. Put it here, inside the layout, and the shell stays
> perfectly stable while only the page content swaps. That is the difference between an app that
> feels like an SPA and one that feels like a website from 2009."*

```tsx
// src/app/router.tsx:113
function SuspenseOutlet() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Outlet />                        {/* ONLY the page content suspends */}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,             // ← the header, nav and cart badge live HERE, above Suspense
    errorElement: <RouteErrorBoundary />,
    children: [{ element: <SuspenseOutlet />, children: [ /* routes */ ] }],
  },
]);
```

**The rule:** a Suspense boundary defines *the region that goes blank*. Draw it around the smallest
region that can honestly be replaced by a loading state.

**THE CHUNK-LOAD-FAILURE-AFTER-DEPLOY PROBLEM.** `src/app/router.tsx:27`:

> *"The catch nobody mentions until it bites them in production: a lazy chunk can FAIL to load (the
> user's session is open across a deploy and the hashed filename no longer exists). That is a
> render-time throw, which is why every route below sits under an error boundary that offers a
> reload."*

The sequence: user loads your app at 10:00. You deploy at 10:05 — `CatalogPage.a3f2b1.js` becomes
`CatalogPage.7d9e04.js` and the old file is purged from the CDN. At 10:06 the user clicks
"Products". The browser requests `a3f2b1` → **404** → the dynamic import rejects → `lazy` throws →
white screen.

`src/components/common/RouteErrorBoundary.tsx:19` detects exactly this and offers the one thing that
fixes it — a hard reload, which fetches the new `index.html` with the new chunk names:

```tsx
const isChunkLoadError =
  error instanceof Error &&
  /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i
    .test(error.message);

if (isChunkLoadError) {
  title = 'A new version is available';
  description = 'This page could not be loaded because the app was updated while your tab was open.';
}
```

**PRELOADING ON HOVER.** Lazy loading trades bundle size for a **delay at navigation time**. You can
get both by starting the fetch **before the click**:

```tsx
const preloadCatalog = () => void import('@/features/products/pages/CatalogPage');

<Link to="/products" onMouseEnter={preloadCatalog} onFocus={preloadCatalog}>
  Products
</Link>
```

The gap between hover and click is typically **100–300ms** — usually enough to have the chunk in
flight or already cached by the time the click lands. `onFocus` covers keyboard users. The dynamic
`import()` is **idempotent**: the module registry caches it, so hovering ten times fetches once.

For a more aggressive version, preload on **viewport entry** using
`src/hooks/useIntersectionObserver.ts`, or on **idle** with `requestIdleCallback`.

### 🇮🇳 हिंदी

**Concept.** Bundle को ऐसे chunks में बाँटो जो **ज़रूरत पड़ने पर** आएँ, एक विशालकाय `main.js` भेजने के
बजाय। `React.lazy(() => import('./Page'))` + `<Suspense fallback={...}>`.

**ये क्यों है।** `src/app/router.tsx:9` साफ़ कहता है: इसके बिना हर user **पूरी app** download, parse
और execute करता है — home page देखने से पहले — जिसमें वो admin dashboard भी शामिल है जिसे 99% लोग कभी
नहीं खोलेंगे।

और **parse + execute** वाला हिस्सा लोग भूल जाते हैं। 1MB का JS bundle सिर्फ़ "1MB download" नहीं है।
मध्यम फ़ोन पर वो 4G पर ~1s download **plus main thread पर ~1.5s parse और compile** है, जिस दौरान page
पूरी तरह जड़ है। **JavaScript के bytes सबसे महँगे bytes हैं** जो तुम भेज सकते हो — एक image से कहीं
ज़्यादा महँगे, क्योंकि image off-thread decode होती है और interaction कभी block नहीं करती।

**असल में कैसे काम करता है — promise को throw करके।** यही mechanism वाला सवाल है।

`import('./Page')` एक **promise** देता है। `lazy()` उसे एक ऐसे component में लपेटता है जो, जब तक
promise pending है, **उस promise को throw कर देता है**। Error नहीं — promise ख़ुद। React उसे पकड़ता है,
tree में ऊपर चलकर सबसे नज़दीकी `<Suspense>` तक जाता है, उसका `fallback` render करता है, और throw की गई
promise पर `.then()` लगा देता है ताकि resolve होते ही render दोबारा चला सके।

एक बार ये समझ आ गया तो Suspense का बाक़ी सब अपने-आप समझ आ जाता है: वो *asynchrony* के लिए `try/catch`
है, और JavaScript में synchronous function को बीच में रोकने का इकलौता control-flow औज़ार है — `throw`.

**ये project इसे कैसे use करता है।** `router.tsx:37` — हर route lazy, **सिवाय `HomePage` के**। दो
जान-बूझकर लिए गए फ़ैसले:
- **`HomePage` eager है।** सबसे संभावित पहली route को lazy करना एक **waterfall** बनाता है: shell
  download → parse → *तब* पता चले कि एक और chunk चाहिए → उसे download। जो page हर user पहले देखता है,
  उसके लिए दो round trips। उसे shell के साथ ही भेज देना सख़्ती से बेहतर है।
- **`.then(m => ({ default: m.CatalogPage }))`** — `React.lazy` को **default export** वाला module
  चाहिए। ये project named exports इस्तेमाल करता है (सही ही करता है — वो refactor-safe और tree-shakeable
  हैं), तो हर import named export को `default` पर map कर देता है।

**SUSPENSE BOUNDARY कहाँ रखो — और ग़लत जगह रखने से app shell ख़ाली क्यों हो जाता है।** यही interviewer
कुरेदते हैं, और `router.tsx:103` इसे बिल्कुल सही पकड़ता है: boundary बहुत ऊपर रखोगे (पूरी app के आसपास,
header समेत) तो हर navigation पर chrome ग़ायब हो जाएगा — user 200ms के लिए nav bar और cart badge खो
देगा और लगेगा कि page reload हुआ। Boundary layout के **अंदर** रखो, तो shell बिल्कुल स्थिर रहेगा और
सिर्फ़ page content बदलेगा।

**नियम:** Suspense boundary *उस इलाक़े* को परिभाषित करता है *जो ख़ाली होगा*। उसे सबसे छोटे उस इलाक़े के
आसपास खींचो जिसे ईमानदारी से loading state से बदला जा सकता है।

**DEPLOY के बाद CHUNK-LOAD-FAILURE की समस्या।** User ने 10:00 बजे app खोली। तुमने 10:05 पर deploy किया
— `CatalogPage.a3f2b1.js` अब `CatalogPage.7d9e04.js` है और पुरानी file CDN से हट गई। 10:06 पर user
"Products" दबाता है। Browser `a3f2b1` माँगता है → **404** → dynamic import reject → `lazy` throw →
सफ़ेद screen।

`RouteErrorBoundary.tsx:19` ठीक इसी को पहचानता है और वही एक चीज़ offer करता है जो इसे ठीक करती है —
**hard reload**, जो नया `index.html` नए chunk names के साथ ले आता है।

**HOVER पर PRELOAD।** Lazy loading bundle size के बदले **navigation पर देरी** देता है। दोनों चाहिए तो
click से **पहले** fetch शुरू कर दो — `onMouseEnter` और `onFocus` पर `import()` call कर दो। Hover और
click के बीच आम तौर पर **100–300ms** होते हैं, जो chunk को रास्ते में डालने के लिए काफ़ी है। `onFocus`
keyboard users को कवर करता है। Dynamic `import()` **idempotent** है — module registry उसे cache कर लेता
है, तो दस बार hover करने पर fetch एक ही बार होगा।

---

### Common mistakes

#### ❌ BROKEN — the Suspense boundary is too high

```tsx
<Suspense fallback={<FullPageSpinner />}>
  <AppLayout>          {/* header, nav, cart badge — ALL of it goes blank on every navigation */}
    <Outlet />
  </AppLayout>
</Suspense>
```

#### ✅ FIXED — `src/app/router.tsx:113`

```tsx
<AppLayout>              {/* stays mounted, never suspends */}
  <Suspense fallback={<PageSkeleton />}>
    <Outlet />           {/* only this region shows a fallback */}
  </Suspense>
</AppLayout>
```

#### ❌ BROKEN — `lazy()` called inside a component

```tsx
function App() {
  const Page = lazy(() => import('./Page'));   // 🔥 a NEW lazy component type every render
  return <Suspense fallback={<Spinner />}><Page /></Suspense>;
}
// New type → React unmounts and remounts → refetches the chunk (well, hits the module cache,
// but still remounts the entire subtree and destroys its state) → infinite Suspense flicker.
```

#### ✅ FIXED — module scope, always

```tsx
const Page = lazy(() => import('./Page'));     // evaluated once
function App() {
  return <Suspense fallback={<Spinner />}><Page /></Suspense>;
}
```

Same rule as the HOC bug in `docs/04-design-patterns.md` §1: **component types must be stable.**

#### ❌ BROKEN — splitting something tiny

```tsx
const Badge = lazy(() => import('./Badge'));   // a 2KB component
// You just traded 2KB of bundle for a full network round-trip (~100ms+ RTT) and a layout shift
// as the fallback is replaced. `router.tsx:22` calls this out explicitly.
```

`src/app/router.tsx:22`:
> *"Split at ROUTE boundaries first (biggest win, zero UX cost). Splitting deeper — a modal, a chart
> library, a rich-text editor — pays off only for genuinely heavy, conditionally-rendered code.
> Splitting a 2KB component adds a network round-trip to save nothing, and that trade-off is exactly
> what an interviewer is probing."*

#### ❌ BROKEN — a lazy route with no error boundary

The chunk 404s after a deploy, `lazy` throws, and there is nothing above it to catch the throw. React
unmounts the entire tree. White screen.

#### ✅ FIXED — `src/app/router.tsx:127` puts `errorElement: <RouteErrorBoundary />` above every route.

### Performance considerations

- **Route-level splitting is the 80/20.** Do it first, everywhere, always.
- **Component-level splitting** pays off for: a rich-text editor, a charting library, a date picker,
  a PDF viewer, a map — heavy dependencies behind a conditional render.
- **Preloading defeats the main downside** of lazy loading. Hover-preload every nav link; it costs
  four lines.
- Watch out for **shared chunks**: if `CatalogPage` and `ProductDetailPage` both import a 200KB
  library, your bundler may emit it twice, or (better) hoist it into a shared chunk. Check the
  bundle analyser (§9).

### When to use / when NOT to use

| Split | Don't split |
|---|---|
| Every route (except the most likely first one) | The landing page — bundle it with the shell |
| The admin area (customers never download it) | Anything under ~20KB |
| Heavy conditional deps (editor, charts, map) | Something on the critical render path |
| The "Concepts Lab" — a large educational surface that must never be in the shopping bundle (`src/app/router.tsx:91`) | A component used on every page |

---

## 6. Concurrent features: useTransition vs useDeferredValue

### 🇬🇧 English

**Concept.** React 18 introduced **concurrent rendering**: React can begin rendering an update,
**pause it**, handle something more urgent, and then **resume or discard and restart** the paused
work. Renders became **interruptible**.

**What "interruptible rendering" actually means.** Before React 18, rendering was a synchronous,
uninterruptible loop. Once React started rendering a 60-card grid, it ran to completion — for however
many milliseconds that took — and the main thread was blocked. Your keystroke sat in the event queue
waiting.

With concurrent rendering, React renders in **units of work** (fibers) and periodically checks
"has something more urgent arrived?" via a scheduler. If yes, it **throws away the partial render**
(nothing was committed to the DOM — the render phase is pure, which is *why* it can be discarded),
handles the urgent update, and **restarts the low-priority render from scratch with the newest
state**.

That "throws away and restarts" is the key detail, and it explains why **the render phase must be
pure**: React may run your component function two, three, five times for a single visible update. If
your component has a side effect in its body, that side effect now happens five times.

**The two priorities:**
- **Urgent** (default): typing, clicking, pressing. Must feel instant.
- **Transition** (opt-in): everything else — filtering a list, switching a tab, navigating.

**`useTransition` vs `useDeferredValue` — THE PRECISE DIFFERENCE.**

They use **the exact same scheduler**. The difference is purely ergonomic — *what you have a handle
on*:

| | `useTransition` | `useDeferredValue` |
|---|---|---|
| You wrap | the **setter** | the **value** |
| Use when | **you own the update** | the value arrives as a **prop** or from a hook you don't control |
| Gives you | `[isPending, startTransition]` | a lagging copy of the value |
| Mechanism | marks the state update as low-priority | React renders **twice**: once with the old value (fast), then again with the new one at low priority |
| Detecting staleness | `isPending` | compare yourself: `value !== deferredValue` |

`src/features/products/hooks/useProductFilters.ts:96`:

> *"vs `useDeferredValue`: same scheduler, opposite ergonomics. `startTransition` wraps the *setter*
> — you use it when you own the update. `useDeferredValue` wraps the *value* — you use it when the
> value arrives as a prop and you cannot reach the setter. Here we own the setter, so `useTransition`
> is the right tool, and it gives us `isPending` for free."*

**BE PRECISE ABOUT WHAT A TRANSITION DOES NOT DO.** This is where candidates fall apart.
`src/features/products/pages/CatalogPage.tsx:49`:

> *"BE PRECISE ABOUT WHAT IT DOES NOT DO. A transition is a RENDER-SCHEDULING primitive:
> - it does NOT make the HTTP request faster, or fewer;
> - it does NOT debounce anything (the debounce above is a separate mechanism doing a separate job —
>   one limits how often we ASK, the other limits how urgently we PAINT);
> - it does NOT help at all if the bottleneck is the network. If the grid is slow because the API
>   takes 800ms, `startTransition` changes nothing.
>
> Its only lever is re-render priority. Reach for it when a large, non-urgent RE-RENDER is competing
> with a small, urgent one."*

**The side-by-side demo is `src/patterns/performance/TransitionDemo.tsx`** — it renders both hooks
against the same 10k-item list, and its header comment (`:9`) gives the one-line answer verbatim:
*"if the setState is yours, use useTransition. If the value is handed to you, use useDeferredValue.
They are the same mechanism approached from the two possible sides."*

**How the real product code uses both.**

**`useTransition`** — `src/features/products/hooks/useProductFilters.ts:102`, wrapping every URL write:

```tsx
const [isPending, startTransition] = useTransition();

const update = useCallback((mutate, options = {}) => {
  const { resetPage = true, replace = false } = options;
  startTransition(() => {
    setSearchParams((prev) => { /* ... */ }, { replace });
  });
}, [setSearchParams]);
```

The concrete problem it solves (`src/features/products/pages/CatalogPage.tsx:38`):

> *"this grid renders up to 60 memoised cards. Typing a character sets state, which (via the
> debounce) eventually changes the URL, which re-renders the grid. Do that SYNCHRONOUSLY at default
> priority and React must finish the whole 60-card commit before it can process the next keypress —
> on a mid-range phone that is a visible stutter and, at speed, dropped characters. Marked as a
> transition, that render is INTERRUPTIBLE."*

**`useDeferredValue`** — `src/pages/ConceptsPage.tsx:32`:

```tsx
const [query, setQuery] = useState('');

const deferredQuery = useDeferredValue(query);
const isStale = query !== deferredQuery;

const grouped = useMemo(() => {
  const needle = deferredQuery.trim().toLowerCase();   // filter on the DEFERRED value
  // ...
}, [deferredQuery]);
```

The input is driven by `query` (instant). The expensive filtered list is driven by `deferredQuery`
(low priority). The input **never** waits for the list. And `isStale` gives you the same signal
`isPending` would.

**How the project surfaces pending state — and why it's not a spinner.**
`src/features/products/pages/CatalogPage.tsx:64`:

> *"We surface `isPending` as a subtle opacity — not a spinner. A spinner announces 'your data is
> gone, wait'; a 70%-opacity grid announces 'this is a hair out of date and is being refreshed',
> which is exactly what is true."*

```tsx
// src/features/products/pages/CatalogPage.tsx:68
const isDimmed = isPlaceholderData || filters.isPending;
```

Two sources of "stale-but-showing": React Query's `keepPreviousData` and React's transition. Both mean
the same thing to the user, so both drive the same visual.

### 🇮🇳 हिंदी

**Concept.** React 18 ने **concurrent rendering** दिया: React किसी update का render शुरू करके उसे
**रोक सकता है**, कोई ज़्यादा ज़रूरी काम निपटा सकता है, और फिर रुका हुआ काम **दोबारा शुरू या फेंक कर
नए सिरे से** कर सकता है। Renders **interruptible** हो गए।

**"Interruptible rendering" का असल में मतलब क्या है।** React 18 से पहले rendering एक synchronous,
न रुकने वाला loop था। एक बार 60-card grid का render शुरू हुआ, तो वो पूरा होकर ही माना — चाहे जितने
milliseconds लगें — और main thread ब्लॉक रहा। तुम्हारा keystroke event queue में इंतज़ार करता रहा।

Concurrent rendering में React **units of work** (fibers) में render करता है और बीच-बीच में scheduler
से पूछता है "कुछ ज़्यादा ज़रूरी आया क्या?" अगर हाँ, तो वो **अधूरा render फेंक देता है** (DOM में कुछ
commit हुआ ही नहीं था — render phase pure है, *इसीलिए* उसे फेंका जा सकता है), ज़रूरी update निपटाता है,
और **low-priority render को नई state के साथ शून्य से दोबारा** शुरू करता है।

वो "फेंक कर दोबारा" वाली बात ही असली है, और यही समझाती है कि **render phase pure क्यों होना चाहिए**:
React एक ही दिखने वाले update के लिए तुम्हारा component function दो, तीन, पाँच बार चला सकता है। अगर
तुम्हारे component के body में कोई side effect है, तो वो अब पाँच बार होगा।

**दो priorities:**
- **Urgent** (default): typing, clicking। तुरंत महसूस होना चाहिए।
- **Transition** (opt-in): बाक़ी सब — list filter करना, tab बदलना, navigate करना।

**`useTransition` बनाम `useDeferredValue` — सटीक फ़र्क़।** दोनों **बिल्कुल एक ही scheduler** इस्तेमाल
करते हैं। फ़र्क़ सिर्फ़ ergonomic है — *तुम्हारे हाथ में क्या है*:

- `useTransition` — **setter** को लपेटो। तब जब **update तुम्हारा है**। साथ में `isPending` मुफ़्त मिलता है।
- `useDeferredValue` — **value** को लपेटो। तब जब value **prop** की तरह आ रही हो और setter तुम्हारे हाथ
  में हो ही नहीं। React दो बार render करता है: पहले पुरानी value के साथ (तेज़), फिर नई के साथ कम
  priority पर।

**Transition जो *नहीं* करता — यहीं candidates बिखर जाते हैं।** Transition एक **RENDER-SCHEDULING**
primitive है:
- वो HTTP request को **तेज़ या कम नहीं** करता;
- वो **debounce नहीं** करता (debounce एक अलग तंत्र है जो अलग काम कर रहा है — एक तय करता है कि हम कितनी
  बार **पूछें**, दूसरा कि हम कितनी जल्दी **पेंट करें**);
- अगर bottleneck **network** है तो वो **कुछ भी नहीं** करता। Grid इसलिए धीमी है कि API 800ms लेती है? तो
  `startTransition` से कुछ नहीं बदलेगा।

उसका इकलौता lever है **re-render priority**। उसे तब उठाओ जब एक बड़ा, ग़ैर-ज़रूरी RE-RENDER एक छोटे,
ज़रूरी update से होड़ कर रहा हो।

**ये project दोनों को कैसे use करता है।** `useProductFilters.ts:102` हर URL write को `startTransition`
में लपेटता है (क्योंकि setter उसका अपना है)। `ConceptsPage.tsx:32` `useDeferredValue` इस्तेमाल करता है
— input `query` से चलता है (instant), महँगी filtered list `deferredQuery` से (कम priority)। Input कभी
list का इंतज़ार नहीं करता।

**Project pending state कैसे दिखाता है — और spinner क्यों नहीं।** `CatalogPage.tsx:64`: spinner कहता है
*"तुम्हारा data ग़ायब है, रुको"*; 70%-opacity वाली grid कहती है *"ये ज़रा-सा पुराना है और refresh हो रहा
है"* — और यही सच है।

---

### Broken vs fixed

#### ❌ BROKEN — a transition used to fix a network problem

```tsx
startTransition(() => {
  setSearchQuery(value);   // triggers a fetch that takes 800ms
});
// The grid still takes 800ms to update. `isPending` is true the whole time. You have changed
// NOTHING except that the input no longer stutters — which, if the render was cheap, it never did.
```

**The actual fix for a slow network** is `placeholderData: keepPreviousData`
(`src/features/products/hooks/useProducts.ts:42`) so the old data stays on screen, plus a debounce
(`src/features/products/hooks/useProductFilters.ts:216`) so you make fewer requests. Different
problem, different tool.

#### ❌ BROKEN — wrapping the input's own state in a transition

```tsx
const [isPending, startTransition] = useTransition();
const [text, setText] = useState('');

<input
  value={text}
  onChange={(e) => startTransition(() => setText(e.target.value))}   // 🔥
/>
// The input value itself is now LOW PRIORITY. React can delay it. The user types and characters
// appear late, or out of order. You have made the exact thing you were trying to protect slow.
```

#### ✅ FIXED — the urgent update stays urgent; only the *derived, expensive* update is deferred

```tsx
const [text, setText] = useState('');
const deferredText = useDeferredValue(text);

<input value={text} onChange={(e) => setText(e.target.value)} />   {/* urgent — instant */}
<ExpensiveList filter={deferredText} />                            {/* deferred — can lag */}
```

Or, with two state variables (the two-state pattern React's docs recommend):

```tsx
const [text, setText] = useState('');            // urgent
const [filter, setFilter] = useState('');        // transition

const onChange = (e) => {
  setText(e.target.value);                                    // urgent: the input
  startTransition(() => setFilter(e.target.value));           // transition: the list
};
```

#### ❌ BROKEN — assuming `isPending` means "loading data"

```tsx
{isPending && <Spinner />}   // It means "React is rendering a low-priority update", not "fetching".
```

They often coincide, but they are different signals. `src/features/products/pages/CatalogPage.tsx:68`
deliberately ORs them together (`isPlaceholderData || filters.isPending`) *because both mean the same
thing to the user*, and names the combined result `isDimmed` — not `isLoading`.

### Performance considerations

- A transition **costs an extra render** in the common case (React renders once at low priority; if
  interrupted, it renders again). `useDeferredValue` explicitly renders twice. This is a real cost you
  are paying to keep the input responsive — it is a **latency vs responsiveness** trade, not a free win.
- Transitions only help if the **render** is the bottleneck. Profile first: if your flame graph shows
  a 40ms commit, a transition helps. If it shows 5ms of render and a 900ms network wait, it does nothing.
- `useDeferredValue` **lags one render behind by design.** For a value the user is actively typing,
  that's exactly right. For a value they need immediately, it's a bug.
- Transitions do **not** batch or dedupe network requests. That's what React Query's cache and a
  debounce are for.

### When to use / when NOT to use

| `useTransition` | `useDeferredValue` |
|---|---|
| You own the `setState` | The value comes in as a prop |
| Tab switching, filter application, route navigation | Filtering a list from a value you can't intercept |
| You want `isPending` for free | You'll compute staleness with `value !== deferred` |
| **`src/features/products/hooks/useProductFilters.ts:102`** | **`src/pages/ConceptsPage.tsx:32`** |

**Do NOT use either when:**
- the bottleneck is the **network** (use a cache, a debounce, `keepPreviousData`);
- the render is already fast (you're adding a scheduler hop for nothing);
- the update is **urgent** (typing, clicking) — never defer what the user is doing right now.

---

## 7. Context performance

### 🇬🇧 English

**Concept.** When a Context's `value` changes, **every component that consumes that context
re-renders** — every single one, at any depth. `React.memo` **does not** help: memo intercepts
renders that come from the *parent*, and a context update does not come from the parent. It is
delivered directly to the consumer.

**Why.** Context has **no selector.** There is no `useContextSelector(ctx, s => s.count)` in React
(it has been an open RFC for years). A consumer subscribes to the **whole value**, and React's only
bail-out check is `Object.is(prevValue, nextValue)` on that whole value. Subscribe to a context
whose value is `{ user, cart, theme, toasts }`, and a change to `toasts` re-renders every component
that only wanted `user`.

This is **the** reason "Context is not a state manager" — see `docs/06-state-management.md`.

**The two fixes.**

**Fix 1 — memoize the value.** The canonical Context bug is passing an object literal inline:

```tsx
// ❌ A NEW object every render → Object.is fails → EVERY consumer re-renders, every time,
//    even the ones that only read `logout`, which never changed.
<AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
```

`src/context/AuthContext.tsx:188`:

> *"THE canonical Context performance bug: passing `{ user, login, logout }` inline creates a new
> object every render, so every consumer re-renders every time this provider renders — even the ones
> that only read `logout`, which never changed. `useMemo` keeps the value referentially stable, and
> the callbacks above are wrapped in `useCallback` so they are stable inputs to that memo."*

```tsx
// ✅ src/context/AuthContext.tsx:195
const value = useMemo<AuthContextValue>(
  () => ({
    user: state.user,
    status: state.status,
    error: state.error,
    isAuthenticated: state.status === 'authenticated',
    isAdmin: state.user?.role === 'admin',
    login,
    register,
    logout,
  }),
  [state.user, state.status, state.error, login, register, logout],
);
```

Note this only works because `login`, `register` and `logout` are themselves `useCallback`'d
(`src/context/AuthContext.tsx:164`, `:169`, `:174`). A `useMemo` whose deps churn is a `useMemo` that
never hits.

**Fix 2 — SPLIT the context.** This is the more powerful fix, and it's the one interviewers reward.

The insight: a "state + updaters" context has **two kinds of consumer**:
- components that **read** the state (few, and they *should* re-render);
- components that only **write** (many, and they should **never** re-render).

If they share one context, the writers re-render every time the state changes — for nothing.

`src/context/ToastContext.tsx:44` does exactly this split, and the comment is the whole argument:

> *"SPLIT CONTEXTS — an important optimisation, and a great interview talking point.
>
> If the toast list and the `toast()` function shared one context, every component that only wants to
> FIRE a toast (a product card's 'Add to cart', the checkout button, ...) would re-subscribe to the
> toast *list*, and would therefore re-render every time any toast appeared or disappeared anywhere
> in the app.
>
> Splitting them means the dispatch context's value is referentially stable forever (dispatch identity
> never changes), so firing a toast re-renders only the viewport that actually renders the list — not
> the 60 product cards that merely might fire one. The same pattern applies to any 'state + updaters'
> context."*

**The isolated, measurable demo is `src/patterns/performance/ContextSplitDemo.tsx`.** It puts a
`NaiveProvider` (`:60`, one context holding `count` + `theme` + `add`) next to a `SplitProvider`
(`:138`, separate `CartStateContext`/`ThemeStateContext`/`CartActionsContext` at `:122`–`:136`),
with render counters on each consumer. Even though every consumer is wrapped in `memo`, the naive
`NaiveThemeLabel` (`:94`) re-renders every time the **cart** count changes — because it consumes a
context whose value changed — while the split `SplitThemeLabel` (`:183`) does not. It is the
`memo`-can't-save-you point made visible.

The production version is `src/context/ToastContext.tsx:57`:

```tsx
const ToastStateContext = createContext<Toast[] | undefined>(undefined);
const ToastDispatchContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(toastReducer, []);
  // ...
  const dispatchValue = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastDispatchContext value={dispatchValue}>   {/* STABLE FOREVER */}
      <ToastStateContext value={toasts}>           {/* changes on every toast */}
        {children}
        <ToastViewport />                          {/* the ONLY consumer of the state context */}
      </ToastStateContext>
    </ToastDispatchContext>
  );
}

/** The only component that subscribes to the toast LIST. */
function ToastViewport() {
  const toasts = use(ToastStateContext);
  const { dismiss } = useToast();
  // ...
}

export function useToast(): ToastContextValue {   // ← the hook 60 product cards call
  const context = use(ToastDispatchContext);      // ← the STABLE one
  if (context === undefined) throw new Error('useToast must be used within a <ToastProvider>.');
  return context;
}
```

**The payoff, concretely.** 60 `ProductCard`s call `useAddToCart()`, which calls `useToast()`. If the
contexts weren't split, adding **any** item to the cart would fire a toast → change the toast list →
re-render all 60 cards. With the split, `useToast()` returns the **dispatch** context, whose value is
memoized on two stable `useCallback`s and therefore **never changes** — so the cards never re-render
from a toast. Only `ToastViewport` does.

And it compounds: this is precisely what makes `useAddToCart`'s `useCallback([dispatch, toast])`
stable, which is what makes `memo(ProductCard)` actually work (§3). The whole chain depends on the
split.

### 🇮🇳 हिंदी

**Concept.** जब किसी Context की `value` बदलती है, तो **उस context को consume करने वाला हर component
re-render होता है** — हर एक, किसी भी गहराई पर। `React.memo` यहाँ **कोई मदद नहीं** करता: memo *parent*
से आने वाले renders रोकता है, और context update parent से नहीं आता — वो सीधे consumer तक पहुँचाया जाता है।

**क्यों।** Context में **कोई selector नहीं है।** React में `useContextSelector(ctx, s => s.count)` है
ही नहीं (सालों से एक खुला RFC है)। Consumer **पूरी value** को subscribe करता है, और React का इकलौता
bail-out check है उस पूरी value पर `Object.is(prev, next)`। अगर value `{ user, cart, theme, toasts }`
है, तो सिर्फ़ `toasts` बदलने पर वो हर component भी re-render होगा जिसे सिर्फ़ `user` चाहिए था।

यही **वो** वजह है कि "Context state manager नहीं है" — देखो `docs/06-state-management.md`.

**दो fix।**

**Fix 1 — value को memoize करो।** Context का classic bug है inline object literal pass करना — हर render
पर नया object, `Object.is` fail, हर consumer re-render। `src/context/AuthContext.tsx:188` इसे "THE
canonical Context performance bug" कहता है, और `:195` पर `useMemo` से ठीक करता है। ध्यान दो: ये सिर्फ़
इसलिए काम करता है क्योंकि `login`, `register`, `logout` ख़ुद `useCallback`'d हैं। जिस `useMemo` की deps
हर render पर बदलें, वो `useMemo` कभी hit ही नहीं करता।

**Fix 2 — Context को बाँट दो।** ये ज़्यादा ताक़तवर fix है, और यही interviewer को प्रभावित करता है।

Insight: "state + updaters" वाले context के **दो तरह के consumers** होते हैं:
- जो state **पढ़ते** हैं (कम, और उन्हें re-render होना *चाहिए*);
- जो सिर्फ़ **लिखते** हैं (बहुत सारे, और उन्हें **कभी** re-render नहीं होना चाहिए)।

एक ही context में रहेंगे तो writers हर state change पर बेवजह re-render होंगे।

`src/context/ToastContext.tsx:44` ठीक यही बँटवारा करता है। अगर toast list और `toast()` function एक ही
context में होते, तो हर वो component जो सिर्फ़ toast **दागना** चाहता है (product card का "Add to cart",
checkout button…) toast *list* को subscribe कर बैठता — और app में कहीं भी कोई toast आने-जाने पर
re-render होता।

बाँट देने से dispatch context की value **हमेशा के लिए referentially stable** है (dispatch की identity
कभी नहीं बदलती), तो toast दागने पर सिर्फ़ वो viewport re-render होता है जो सच में list render करता है
— वो 60 product cards नहीं जो *शायद* कभी toast दाग सकते हैं।

**ठोस फ़ायदा।** 60 `ProductCard` `useAddToCart()` call करते हैं, जो `useToast()` call करता है। Contexts
न बँटे होते, तो cart में **कोई भी** item डालने पर toast → toast list बदली → 60 cards re-render। बँटवारे
के साथ `useToast()` **dispatch** context देता है, जिसकी value दो stable `useCallback` पर memoized है और
इसलिए **कभी नहीं बदलती** — तो toast से cards कभी re-render नहीं होते। सिर्फ़ `ToastViewport` होता है।

और ये सिलसिला आगे जुड़ता है: यही चीज़ `useAddToCart` के `useCallback([dispatch, toast])` को stable रखती
है, और वही `memo(ProductCard)` को सच में काम करने लायक बनाती है (§3)। पूरी कड़ी इस बँटवारे पर टिकी है।

---

### Broken vs fixed — the full picture

#### ❌ BROKEN — one big context, inline value

```tsx
function AppContextProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // 🔥🔥 New object every render. And even if you memoized it, ANY of these four changing
  //      re-renders EVERY consumer — because there is no selector.
  return (
    <AppContext.Provider value={{ user, setUser, cart, setCart, toasts, setToasts, theme, setTheme }}>
      {children}
    </AppContext.Provider>
  );
}
```

A single toast re-renders every component in the app that reads the theme. This is the "God context"
and it is genuinely common.

#### ✅ FIXED — separate contexts by *change frequency*, and split state from dispatch

This project's actual architecture:

| Concern | Where it lives | Why |
|---|---|---|
| Theme | `src/context/ThemeContext.tsx` — its own context, memoized value | Read everywhere, changes ~never |
| Auth | `src/context/AuthContext.tsx` — its own context, memoized value | Read widely, changes on login/logout |
| Toasts | `src/context/ToastContext.tsx` — **two** contexts (state + dispatch) | Many writers, one reader |
| Cart | **Redux** (`src/store/cartSlice.ts`) — **not** context | High-frequency, and needs *selectors* |

`src/store/cartSlice.ts:8` explains the last row, which is the most important one:

> *"Why Redux and not Context for this? Context has no built-in way to subscribe to a *slice* of its
> value — every consumer re-renders when any part of the value changes. The cart is read by the header
> badge, the drawer, the cart page and every product card. With Context, adding an item re-renders all
> of them. With Redux + `useSelector`, each component subscribes to exactly the derived value it
> reads, and React-Redux bails out of the re-render when that value is referentially equal to last
> time."*

That is the honest "Redux vs Context" answer, and it has nothing to do with "Redux is for big apps".

### Common mistakes

#### ❌ BROKEN — `memo` to "fix" a context re-render

```tsx
const ExpensiveWidget = memo(function ExpensiveWidget() {
  const { theme } = useTheme();     // 🔥 memo is IRRELEVANT — this subscribes directly
  return <Chart theme={theme} />;
});
// It still re-renders on every theme context change, because the update is delivered to the
// consumer, not passed down from the parent. memo only intercepts the parent path.
```

#### ✅ FIXED — pass the context value in as a prop from a component *above* the memo boundary

```tsx
const ExpensiveWidget = memo(function ExpensiveWidget({ theme }: { theme: string }) {
  return <Chart theme={theme} />;   // no context subscription — memo now works
});

function Parent() {
  const { theme } = useTheme();
  return <ExpensiveWidget theme={theme} />;   // Parent re-renders; memo bails out if theme is equal
}
```

#### ❌ BROKEN — a new provider value from a derived object

```tsx
const value = useMemo(
  () => ({ user, permissions: user?.roles.map(toPermission) ?? [] }),  // new array
  [user],                                                             // deps are fine...
);
// ...but `permissions` is a new array whenever `user` changes, which is correct. The bug would be
// listing `user?.roles` (a new reference each render if `user` is recreated) as the dep.
```

The rule: **every dep in a `useMemo` must itself be referentially stable**, or the memo is theatre.

### Performance considerations

- Context propagation is **not** free even when the value is stable — React still walks the tree to
  find consumers. But it *is* cheap, and a bailed-out consumer costs nothing.
- Nesting 8 providers costs 8 fibers. Irrelevant.
- The cost is entirely in **unnecessary consumer re-renders**, and that is controlled by (a) value
  stability and (b) how many concerns share one context.
- If you find yourself wanting `useContextSelector`, you have outgrown Context. Use Redux, Zustand, or
  Jotai — all three give you selective subscription. See `docs/06-state-management.md`.

### When to use / when NOT to use

| Context is right | Context is wrong |
|---|---|
| Low-frequency, widely-read values: theme, auth, locale, feature flags | High-frequency updates (a cart, a form, a live counter) |
| Dependency injection (a query client, a design-system config) | Anything where consumers need to subscribe to a *slice* |
| Compound-component internals (`src/components/ui/Tabs.tsx:38`) | As a Redux replacement "because Redux is boilerplate" |
| **Split into state + dispatch when there are many writers** | One "God context" holding everything |

---

## 8. Redux selector performance

### 🇬🇧 English

**Concept.** `useSelector(fn)` runs `fn(state)` after **every dispatched action anywhere in the app**,
compares the result to the previous result with **`Object.is`**, and re-renders the component **only
if the result changed.**

Read that again, because the whole section follows from it: **the selector runs on every dispatch.
The re-render is gated on `Object.is` of its return value.**

**THE BUG.** An unmemoized selector that returns a **new object or array** returns a **new reference
every time it runs**. `Object.is(newArray, oldArray)` is **always false**. So the component re-renders
on **every dispatch in the entire application** — including ones that never touched the slice it reads.

`src/features/cart/components/CartBadge.tsx:18` lays out the three tiers precisely:

> *"Contrast with the naive `useAppSelector((s) => s.cart.lines)` and computing the count in the
> component: that returns the array, which is a NEW reference on every cart mutation, so the badge
> re-renders when a quantity changes even though the number it displays did not. And the truly bad
> version — `useAppSelector((s) => ({ count: ... }))` — returns a fresh object literal on every call,
> so `Object.is` is always false and the badge re-renders on EVERY dispatch in the entire application.
> That is the 'why is my component re-rendering?' bug, and `createSelector` is the answer."*

**Three tiers, worst to best:**

```tsx
// 💀 TIER 3 — re-renders on EVERY dispatch in the app, forever.
const { count } = useAppSelector((s) => ({ count: s.cart.lines.length }));
//                                        ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ new object, every call

// 😐 TIER 2 — re-renders on every CART mutation, even ones that don't change the count.
const lines = useAppSelector((s) => s.cart.lines);
const count = lines.reduce((n, l) => n + l.quantity, 0);
//    ^ `lines` is a new array reference whenever Immer produces a new state.

// ✅ TIER 1 — re-renders ONLY when the number changes.
const count = useAppSelector(selectCartCount);   // returns a NUMBER
```

**How `createSelector` works.** It memoizes on its **inputs**. Given input selectors
`[selectCartLines]` and a result function, it:

1. runs the input selectors,
2. compares each result to the last run's, with `Object.is`,
3. if **all** inputs are reference-equal, **returns the cached output without running the result
   function at all**,
4. otherwise, runs the result function and caches the new output.

So the expensive `reduce` runs only when `lines` is genuinely a new reference — and critically, the
*returned reference is stable* between those runs, so `useSelector`'s `Object.is` check passes and the
component doesn't re-render.

**How this project uses it.** `src/store/cartSlice.ts:132`:

```tsx
export const selectCartLines = (state: RootStateShape) => state.cart.lines;   // cheap, returns a slice
export const selectCartIsOpen = (state: RootStateShape) => state.cart.isOpen; // returns a boolean

export const selectCartCount = createSelector([selectCartLines], (lines) =>
  lines.reduce((sum, line) => sum + line.quantity, 0),
);

export const selectCartSubtotal = createSelector([selectCartLines], (lines) =>
  lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
);

// Composed from other memoized selectors — this is the pattern that scales.
export const selectCartTotals = createSelector(
  [selectCartSubtotal, selectCartCount],
  (subtotal, count) => {
    const shipping = subtotal > 999 || subtotal === 0 ? 0 : 79;
    const tax = Math.round(subtotal * 0.18);
    return { subtotal, shipping, tax, total: subtotal + shipping + tax, count };
  },
);
```

`selectCartTotals` returns an **object**, so it *must* be memoized — and it is, and it is composed
from two other memoized selectors, so the object identity only changes when the subtotal or count
actually change. `CartTotals` re-renders when the money changes, and at no other time.

And `src/features/cart/components/CartBadge.tsx:27` is the payoff — one line, and it is provably
minimal:

```tsx
const count = useAppSelector(selectCartCount);
```

| Dispatch | Selector result | Re-render? |
|---|---|---|
| `ui/toggleMobileNav` | same number | **no** |
| `cart/openCart` | same number | **no** |
| a quantity object churning under Immer | same number | **no** |
| `cart/addItem` | **new number** | **yes** |

**THE OTHER BUG — a factory selector called during render.**

`src/store/cartSlice.ts:152` provides `makeSelectLineFor(productId)`, a **selector factory**. Used
carelessly it is a disaster, and `src/features/products/hooks/useAddToCart.ts:20` explains why the
project deliberately does **not** use it in the grid:

> *"THE QUANTITY LOOKUP IS SELECTED ONCE, HERE, AND PASSED DOWN AS A PROP. The tempting alternative is
> for each card to call `useAppSelector(makeSelectLineFor(product.id))` itself — but that subscribes
> 60 components to the store, and `makeSelectLineFor` creates a NEW memoised selector on every render,
> so its memoisation never hits and every card recomputes on every dispatch anywhere in the app.
> Selecting the lines array once and deriving a map is one subscription and one pass."*

Two independent bugs in one line of tempting code:
1. **60 store subscriptions** instead of 1.
2. **A brand-new `createSelector` instance on every render**, whose cache is therefore always empty —
   memoization that never once hits.

If you genuinely need a factory selector per component, you must memoize the *factory call*:
`const selectLine = useMemo(() => makeSelectLineFor(id), [id]);`. But in this case the better fix was
structural: **select once at the top, pass down as a prop.**

### 🇮🇳 हिंदी

**Concept.** `useSelector(fn)` **app में कहीं भी dispatch होने वाले हर action के बाद** `fn(state)`
चलाता है, नतीजे की तुलना पिछले नतीजे से **`Object.is`** से करता है, और component को **तभी re-render**
करता है जब नतीजा बदला हो।

इसे दोबारा पढ़ो, क्योंकि पूरा section इसी से निकलता है: **selector हर dispatch पर चलता है। Re-render
उसकी return value के `Object.is` पर टिका है।**

**असली BUG।** जो selector memoized नहीं है और **नया object या array** लौटाता है, वो **हर बार नया
reference** लौटाता है। `Object.is(newArray, oldArray)` **हमेशा false** है। तो component **पूरी app में
होने वाले हर dispatch पर** re-render होगा — उन पर भी जिन्होंने उस slice को छुआ तक नहीं जिसे वो पढ़ रहा है।

**तीन स्तर, बुरे से बेहतर:**
- 💀 `useAppSelector((s) => ({ count: ... }))` — हर call पर नया object → **हर dispatch पर re-render**।
- 😐 `useAppSelector((s) => s.cart.lines)` — हर cart mutation पर नया array reference → count न बदलने पर
  भी re-render।
- ✅ `useAppSelector(selectCartCount)` — **number** लौटाता है → सिर्फ़ number बदलने पर re-render।

**`createSelector` कैसे काम करता है।** वो अपने **inputs** पर memoize करता है: input selectors चलाओ, हर
नतीजे की `Object.is` से पिछली बार से तुलना करो, **सारे inputs reference-equal** हों तो **result function
चलाए बिना ही cached output लौटा दो**; वरना result function चलाकर नया output cache कर लो।

तो महँगा `reduce` तभी चलता है जब `lines` सच में नया reference हो — और सबसे अहम, उन runs के बीच
*लौटाया गया reference stable रहता है*, तो `useSelector` का `Object.is` pass हो जाता है और component
re-render नहीं होता।

**ये project इसे कैसे use करता है।** `src/store/cartSlice.ts:132` पर `selectCartCount` (number),
`:136` पर `selectCartSubtotal` (number), और `:140` पर `selectCartTotals` — जो एक **object** लौटाता है,
इसलिए उसे memoized होना ही **पड़ेगा**, और वो दो दूसरे memoized selectors से बना है। नतीजा: `CartTotals`
तभी re-render होता है जब पैसा बदलता है, वरना कभी नहीं।

और `CartBadge.tsx:27` उसका इनाम है — एक line, और वो साबित करने लायक न्यूनतम है: unrelated slice का
dispatch → वही number → **कोई render नहीं**। Immer के नीचे quantity object का churn → वही number →
**कोई render नहीं**। सच में item जुड़ा → **नया number → render**।

**दूसरा BUG — render के दौरान factory selector call करना।**

`cartSlice.ts:152` एक **selector factory** देता है, `makeSelectLineFor(productId)`। लापरवाही से इस्तेमाल
करो तो आपदा है, और `useAddToCart.ts:20` बताता है कि project उसे grid में जान-बूझकर इस्तेमाल **नहीं** करता।
एक लुभावनी line में दो अलग-अलग bugs:

1. **60 store subscriptions**, एक की जगह।
2. **हर render पर बिल्कुल नया `createSelector` instance**, जिसका cache इसलिए हमेशा ख़ाली — यानी ऐसी
   memoization जो एक बार भी hit नहीं करती।

अगर सच में per-component factory selector चाहिए, तो **factory call को memoize करो**:
`const selectLine = useMemo(() => makeSelectLineFor(id), [id]);`। लेकिन यहाँ बेहतर fix structural था:
**ऊपर एक बार select करो, नीचे prop की तरह भेज दो।**

---

### Broken vs fixed

#### ❌ BROKEN — new array from a selector

```tsx
// Re-renders on EVERY dispatch in the app. Every one. Forever.
const inStockLines = useAppSelector((s) => s.cart.lines.filter((l) => l.stock > 0));
```

#### ✅ FIXED — memoize it

```tsx
export const selectInStockLines = createSelector([selectCartLines], (lines) =>
  lines.filter((l) => l.stock > 0),
);
const inStockLines = useAppSelector(selectInStockLines);
```

#### ✅ ALSO FIXED — or don't return an array at all

```tsx
// If you only need the count, select the count. A number compares by value.
export const selectInStockCount = createSelector([selectCartLines], (lines) =>
  lines.filter((l) => l.stock > 0).length,
);
```

**The best selector returns a primitive.** Reach for `createSelector` when you *must* return an
object or array.

#### ❌ BROKEN — factory selector in the render body

```tsx
function ProductCard({ product }: { product: Product }) {
  // 🔥 New selector instance every render → its memo cache is always cold →
  //    recomputes on every dispatch, in all 60 cards.
  const line = useAppSelector(makeSelectLineFor(product.id));
}
```

#### ✅ FIXED (option A) — memoize the factory call

```tsx
const selectLine = useMemo(() => makeSelectLineFor(product.id), [product.id]);
const line = useAppSelector(selectLine);
```

#### ✅ FIXED (option B — what this project actually does, and it's better)

`src/features/products/hooks/useAddToCart.ts:35` — **one** subscription, **one** O(n) pass, passed down
as a plain prop:

```tsx
const lines = useAppSelector(selectCartLines);          // ONE subscription

const cartQuantities = useMemo(
  () => Object.fromEntries(lines.map((line) => [line.productId, line.quantity])),
  [lines],
);
// ProductGrid.tsx:125 → quantityInCart={cartQuantities?.[product.id] ?? 0}  ← a NUMBER prop
```

A number prop passes `memo`'s shallow check. Sixty subscriptions become one. This is a **structural**
fix beating a memoization fix — the recurring theme of this document.

### Performance considerations

- Selectors run on **every** dispatch. Keep them cheap. A selector that does an O(n log n) sort should
  be `createSelector`'d, always.
- `createSelector` (Reselect) has a **cache size of 1** by default. Call the same selector with two
  different components' arguments and it thrashes — every call is a cache miss. That is what
  `createSelector.withTypes` / `weakMapMemoize` (the RTK 2.x default) address, and it's why RTK
  switched to `weakMapMemoize`, which caches per-argument.
- React-Redux batches: multiple dispatches in one event handler produce **one** re-render pass
  (React 18 auto-batching).
- `useSelector` also accepts a custom equality function (`shallowEqual` from `react-redux`) — useful
  when a selector must return an object, but you'd usually rather memoize it properly.

### When to use / when NOT to use

| `createSelector` | Plain selector |
|---|---|
| The selector returns an **object or array** | The selector returns a **primitive** |
| The computation is **expensive** (sort, filter, reduce over a big list) | It's `state.cart.isOpen` |
| The result feeds a memoized component | Nothing depends on its identity |
| **`src/store/cartSlice.ts:132`, `:136`, `:140`** | **`src/store/cartSlice.ts:118`, `:119`** |

**Blunt version:** the single most common Redux performance bug in the wild is an inline selector
returning an object literal. If a component "re-renders for no reason", look at its selector first,
before you look at anything else.

---
## 9. Bundle size, tree shaking, vendor chunking

### 🇬🇧 English

**Concept.** The bytes of JavaScript you ship are the **most expensive bytes on the page**. Not
because of download time (though that matters on 3G), but because JS must be **parsed, compiled and
executed on the main thread**, and while that happens the page is frozen — no scrolling, no tapping,
nothing.

Rough numbers on a mid-range Android phone:
- **1MB of JS** ≈ 1s to download on 4G + **~1.5–2s to parse and execute**.
- **1MB of JPEG** ≈ 1s to download and ~50ms to decode, **off the main thread**, blocking nothing.

Same bytes. Wildly different cost. This is why "ship less JavaScript" outranks every memoization
trick in this document.

**How to analyse it.** Do this **before** you optimise anything:

```bash
npx vite-bundle-visualizer            # or: rollup-plugin-visualizer in vite.config.ts
npm run build -- --sourcemap && npx source-map-explorer 'dist/assets/*.js'
```

You are looking for: (1) anything unexpectedly large, (2) a library included twice at two versions,
(3) something in the main chunk that should be lazy, (4) moment.js/lodash-sized dependencies you could
replace.

**TREE SHAKING — and why `import _ from 'lodash'` is a disaster.**

Tree shaking is **dead-code elimination based on ES module static analysis**. The bundler can *only*
do it when the imports are **statically analysable**:

```ts
// ✅ Static. The bundler can SEE that only `debounce` is used and drop the other 300 functions.
import debounce from 'lodash/debounce';        // ~2KB
import { debounce } from 'lodash-es';          // ~2KB — lodash-es is ESM, so named imports shake

// 💀 A DISASTER. `lodash` (the classic package) is CommonJS.
import _ from 'lodash';                        // ~72KB minified, ~25KB gzipped — ALL of it
_.debounce(fn, 300);
```

**Why the CommonJS one can't be shaken.** CommonJS exports are computed **at runtime**
(`module.exports.debounce = ...`). `module.exports` could be reassigned in a loop, conditionally,
from a variable. The bundler **cannot prove** which properties you use without executing the code —
so it must, conservatively, include everything. ES modules are **static by specification**: `import`
and `export` are declarations, hoisted, analysable at compile time. That is *the* reason ESM enabled
tree shaking and CJS never could.

**Side effects break tree shaking too.** If a package doesn't declare `"sideEffects": false` in its
`package.json`, the bundler assumes importing any part of it might do something important (register a
polyfill, mutate a prototype) and refuses to drop the rest.

**The same trap, other libraries:**

```ts
import * as Icons from 'lucide-react';         // 💀 every icon in the library
import { ShoppingCart } from 'lucide-react';   // ✅ lucide-react is ESM + sideEffects:false → shakes
                                               //    (this is exactly what ProductCard.tsx:3 does)

import moment from 'moment';                   // 💀 ~70KB, and its locales are dynamic requires
                                               //    → bundlers pull in EVERY locale. Use date-fns or
                                               //    Intl.DateTimeFormat (free, in the browser).
```

**VENDOR CHUNKING — and why it's about caching, not size.**

`vite.config.ts:29`:

```ts
build: {
  rollupOptions: {
    output: {
      // Vendor chunks stay in cache across app deploys: shipping a feature must not
      // invalidate the React / query / redux bundles for returning users.
      manualChunks: {
        'react-vendor': ['react', 'react-dom', 'react-router-dom'],
        'query-vendor': ['@tanstack/react-query'],
        'state-vendor': ['@reduxjs/toolkit', 'react-redux'],
        'form-vendor': ['react-hook-form', 'zod', '@hookform/resolvers'],
      },
    },
  },
},
```

**The point is not to make the bundle smaller — it doesn't.** It's the same bytes, in different files.
The point is **cache invalidation granularity.**

Without vendor chunks, you have `main.a3f2b1.js` containing your app **and** React **and** Redux.
Fix one typo, redeploy, the hash changes, and **every returning user re-downloads React**. React did
not change. You made them download it again anyway.

With vendor chunks, `react-vendor.7d9e04.js` keeps its hash across every app deploy. A returning user
downloads only the small app chunk that actually changed and serves React from the HTTP cache. Over a
year of weekly deploys, that is an enormous amount of bandwidth and startup time saved — for four
lines of config.

**The trade-off worth naming:** too many chunks means too many HTTP requests. With HTTP/2 multiplexing
that is much less costly than it used to be, but it is not free — each chunk has its own request,
header overhead, and (crucially) its own compression dictionary, so many tiny chunks compress worse
than one big one. Four to six vendor chunks is a sensible ceiling, which is exactly what this config has.

### 🇮🇳 हिंदी

**Concept.** तुम जो JavaScript bytes भेजते हो, वो **page के सबसे महँगे bytes** हैं। Download time की
वजह से नहीं (हालाँकि 3G पर वो भी मायने रखता है), बल्कि इसलिए कि JS को **main thread पर parse, compile
और execute** होना पड़ता है — और उस दौरान page जमा हुआ है: न scroll, न tap, कुछ नहीं।

मध्यम Android फ़ोन पर मोटे आँकड़े:
- **1MB JS** ≈ 4G पर 1s download + **~1.5–2s parse और execute**।
- **1MB JPEG** ≈ 1s download और ~50ms decode, **main thread के बाहर**, कुछ भी block किए बिना।

वही bytes। ज़मीन-आसमान का फ़र्क़। इसीलिए **"कम JavaScript भेजो"** इस पूरे document की हर memoization
चाल से ऊपर है।

**Analyse कैसे करो।** ये **optimise करने से पहले** करो: `npx vite-bundle-visualizer`, या sourcemaps के
साथ `source-map-explorer`। तुम ढूँढ रहे हो: (1) कुछ अप्रत्याशित रूप से बड़ा, (2) कोई library दो
versions में दो बार, (3) main chunk में कुछ जो lazy होना चाहिए था, (4) moment.js/lodash जैसी भारी
dependencies जिन्हें बदला जा सकता है।

**TREE SHAKING — और `import _ from 'lodash'` आपदा क्यों है।**

Tree shaking **ES module की static analysis पर आधारित dead-code elimination** है। Bundler ये *सिर्फ़*
तब कर सकता है जब imports **statically analysable** हों:

- ✅ `import debounce from 'lodash/debounce'` — ~2KB। Bundler **देख** सकता है कि सिर्फ़ `debounce` चाहिए।
- 💀 `import _ from 'lodash'` — ~72KB minified, **पूरा का पूरा**।

**CommonJS वाला shake क्यों नहीं हो सकता।** CommonJS exports **runtime पर** बनते हैं
(`module.exports.debounce = ...`)। `module.exports` को loop में, condition में, किसी variable से — कभी
भी reassign किया जा सकता है। Bundler code चलाए बिना **साबित नहीं कर सकता** कि तुम कौन-सी properties
इस्तेमाल करते हो — तो वो एहतियातन **सब कुछ** शामिल कर लेता है। ES modules **specification से ही static**
हैं: `import`/`export` declarations हैं, hoisted हैं, compile time पर analysable हैं। **यही** वजह है कि
ESM ने tree shaking मुमकिन किया और CJS कभी नहीं कर सका।

**Side effects भी tree shaking तोड़ते हैं।** अगर package अपने `package.json` में `"sideEffects": false`
घोषित नहीं करता, तो bundler मान लेता है कि उसका कोई भी हिस्सा import करने से कुछ ज़रूरी हो सकता है
(polyfill register, prototype mutate) और बाक़ी हिस्से हटाने से मना कर देता है।

**VENDOR CHUNKING — और ये size के बारे में नहीं, caching के बारे में है।**

`vite.config.ts:29` देखो। **मक़सद bundle छोटा करना नहीं है — वो होता ही नहीं।** वही bytes, बस अलग
files में। मक़सद है **cache invalidation की granularity**।

Vendor chunks के बिना तुम्हारे पास `main.a3f2b1.js` है जिसमें तुम्हारी app **और** React **और** Redux —
सब है। एक typo ठीक करो, redeploy करो, hash बदल जाता है, और **हर लौटता हुआ user React दोबारा download
करता है**। React बदला नहीं था। तुमने फिर भी उसे दोबारा उतरवा दिया।

Vendor chunks के साथ `react-vendor.7d9e04.js` का hash हर app deploy पर वही रहता है। लौटता हुआ user
सिर्फ़ वो छोटा app chunk उतारता है जो सच में बदला, और React HTTP cache से ले लेता है। साल भर के
साप्ताहिक deploys पर ये bandwidth और startup time की भारी बचत है — चार lines के config के बदले।

**Trade-off भी नाम लेने लायक है:** बहुत ज़्यादा chunks = बहुत ज़्यादा HTTP requests। HTTP/2 multiplexing
से ये पहले जितना महँगा नहीं रहा, लेकिन मुफ़्त भी नहीं है — हर chunk की अपनी request, header overhead,
और (अहम बात) अपनी compression dictionary होती है, तो बहुत सारे छोटे chunks एक बड़े से बदतर compress होते
हैं। चार से छह vendor chunks समझदार सीमा है — और यही इस config में है।

---

### Common mistakes

#### ❌ BROKEN — barrel-file re-exports killing tree shaking

```ts
// src/components/ui/index.ts
export * from './Button';
export * from './Modal';        // pulls in react-dom/createPortal
export * from './Tooltip';
// ...20 more

// A page that only needs a Button:
import { Button } from '@/components/ui';
// With a good bundler + sideEffects:false, this shakes fine.
// With a package that has side effects, or a bundler config that can't prove purity,
// you just pulled in every UI component and everything they import.
```

`src/components/ui/index.ts` exists in this project and is convenient. It is **fine here** because
Vite/Rollup do proper ESM tree shaking and none of these modules have side effects. But it's worth
knowing that barrel files are a classic tree-shaking footgun, and if your bundle analyser shows a
page pulling in `Modal` when it only renders a `Button`, the barrel is your first suspect. The fix is
to import from the leaf: `import { Button } from '@/components/ui/Button'`.

#### ❌ BROKEN — a heavy dependency on the critical path

```tsx
import Chart from 'recharts';    // ~150KB, and it's on the admin dashboard only
```

#### ✅ FIXED — lazy it

```tsx
const Chart = lazy(() => import('./SalesChart'));   // its own chunk, fetched only on /admin
```

Which is exactly the strategy `src/app/router.tsx:75` applies to the entire admin area:
*"The entire admin area is one chunk. A customer never downloads a byte of it."*

#### ❌ BROKEN — `import * as`

```ts
import * as dateFns from 'date-fns';    // 💀 namespace import — the bundler must keep everything
```

#### ✅ FIXED

```ts
import { format, parseISO } from 'date-fns';    // ✅ named imports, shakes to just those two
```

### Performance considerations — a practical budget

| Budget | Target |
|---|---|
| Initial JS (gzipped) | **< 170KB** — Google's recommendation for a 5s TTI on a mid-range phone over 3G |
| Any single route chunk | < 50KB gzipped |
| Largest vendor chunk | React + ReactDOM is ~45KB gzipped and unavoidable — budget around it |

Other levers:
- **`import.meta.env.DEV` is a compile-time constant** in Vite. `{import.meta.env.DEV && <ReactQueryDevtools />}`
  (`src/app/AppProviders.tsx:47`) has the **entire branch eliminated** from the production build — the
  devtools package is never even in the bundle. The comment says so explicitly.
- **Replace, don't optimise.** `moment` → `date-fns` or `Intl`. `lodash` → native methods or
  `lodash/x` deep imports. `axios` → `fetch` (though this project uses axios deliberately, for
  interceptors — see `src/lib/apiClient.ts`).
- **Check for duplicates.** Two versions of the same library in the bundle is common and always a bug.

### When to use / when NOT to use

| Do | Don't |
|---|---|
| Analyse the bundle before optimising anything else | Guess |
| Deep-import from CJS packages (`lodash/debounce`) | `import _ from 'lodash'` |
| Vendor-chunk your stable dependencies (`vite.config.ts:34`) | Split into 30 chunks "for caching" |
| Lazy-load heavy, conditional deps | Lazy-load a 2KB component |
| Prefer ESM packages with `sideEffects: false` | Assume tree shaking "just works" — verify it |

---

## 10. Web Vitals: LCP, CLS, INP

### 🇬🇧 English

**Concept.** Google's **Core Web Vitals** are three field metrics that correlate with real user
experience — and, since they feed into search ranking, with revenue. As of 2024 they are:

| Metric | Measures | "Good" threshold |
|---|---|---|
| **LCP** — Largest Contentful Paint | How long until the **biggest visible element** renders | **< 2.5s** |
| **CLS** — Cumulative Layout Shift | How much the page **jumps around** after painting | **< 0.1** |
| **INP** — Interaction to Next Paint | How long from a **tap/click/keypress** to the next painted frame | **< 200ms** |

---

**LCP — Largest Contentful Paint.**

Usually the hero image or the biggest block of text. On this app's catalogue, it's the product grid's
first row of images.

What actually hurts it, in order:
1. **A slow server response (TTFB).**
2. **Render-blocking resources** — a synchronous `<script>` or a big CSS file in the `<head>`.
3. **A JS-rendered LCP element.** In a client-rendered SPA, the LCP element cannot paint until the
   bundle has downloaded, parsed, executed, hydrated *and* fetched its data. That's a long chain, and
   it's why **§5 (code splitting)** and **§9 (bundle size)** are the highest-leverage LCP fixes in a
   React app.
4. **The image itself** — not preloaded, not optimised, not correctly sized.

Fixes:
- Ship less JS (§9). This is the big one for SPAs.
- `<link rel="preload" as="image" href={heroSrc} fetchpriority="high">` for the hero.
- **Do NOT `loading="lazy"` your LCP image.** Lazy loading defers the fetch until layout determines
  it's near the viewport — which *delays* the very element LCP is measuring. This is a genuinely
  common own-goal. `ProductCard` lazy-loads its images, which is right for cards **below the fold**;
  the first row arguably should not be lazy.
- Server-render or pre-render the shell if you can.

---

**CLS — Cumulative Layout Shift.**

The metric that quantifies "the page moved while I was trying to tap something and I bought the wrong
thing." It is scored as `impact fraction × distance fraction`, summed over the session.

**Why it happens:** an element gets its final size **after** it has already been laid out, so
everything below it moves.

The three canonical causes, and this project's fixes for each:

**1. Images with no dimensions.** `src/features/products/components/ProductCard.tsx:42` explains it
better than most docs do:

> *"CUMULATIVE LAYOUT SHIFT (a Core Web Vital, and free marks in an interview). An `<img>` with no
> intrinsic size occupies ZERO height until the bytes arrive, then suddenly claims 300px and shoves
> every card below it down the page. The user, who was mid-tap, taps the wrong thing. That jump is
> CLS.
>
> The fix is to reserve the box BEFORE the image loads. `aspect-square` on the wrapper plus explicit
> width/height on the `<img>` gives the browser the aspect ratio up front, so it lays out the final
> geometry on the first pass and the image simply paints into a hole that is already the right
> shape. **Zero shift.**"*

```tsx
// src/features/products/components/ProductCard.tsx:57
<div className="relative aspect-square overflow-hidden bg-neutral-100 dark:bg-neutral-800">
  <img
    src={product.imageUrl}
    alt={`${product.title} — ${product.categoryName}`}
    width={400}                {/* ← the browser computes the aspect ratio from these */}
    height={400}               {/*    and reserves the box before a single byte arrives */}
    loading="lazy"
    decoding="async"
    className="h-full w-full object-cover ..."
  />
</div>
```

**2. A spinner replaced by content of a different size.** A 32px spinner becomes a 1,400px grid, and
the entire page below lurches. `src/features/products/components/ProductGrid.tsx:66` uses
**skeletons** instead, and gives two reasons — only one of which is aesthetic:

> *"1. PERCEIVED LATENCY. A spinner communicates 'something is happening, somewhere, for an unknown
> duration'. A skeleton communicates 'twelve product cards are arriving, in this arrangement,
> imminently'. The wait is identical in milliseconds and measurably shorter in the user's head...
>
> 2. **ZERO CLS.** The skeleton occupies the EXACT box the real card will occupy, so the swap from
> skeleton to content shifts nothing. Swap a centred 32px spinner for a 1,400px grid and the entire
> page below it lurches."*

**The rule this follows** (also from that file): *"use a skeleton wherever the layout is KNOWN ahead of
time; use a spinner only where it genuinely is not (an inline button, an unbounded modal)."*

**3. Content injected above existing content.** A cookie banner, an "app updated" bar, a late-arriving
ad. Reserve the space, or use `position: fixed` so it's out of flow.

**Bonus:** the project's `keepPreviousData` strategy is *also* a CLS fix.
`src/features/products/hooks/useProducts.ts:14`:

> *"WITHOUT IT: every filter change produces a new query key, the new key has no cached data, so `data`
> is `undefined` and `isPending` is true — the grid unmounts and is replaced by skeletons on EVERY
> KEYSTROKE. The page flickers, the scroll position jumps, and **the layout shifts twice per character
> typed.**"*

---

**INP — Interaction to Next Paint.** (Replaced **FID** as a Core Web Vital in March 2024.)

**What changed and why it matters.** FID measured only the **input delay** — how long the browser
waited before it could *start* running your handler. It ignored the handler itself and it ignored the
rendering. It was, frankly, a soft metric: an app could score a perfect FID and still feel awful.

INP measures the **whole interaction**: input delay + **your event handler** + **the rendering and
paint of the resulting update**. It reports (roughly) the *worst* interaction of the session. It is a
much harder, much more honest metric, and a lot of React apps got worse scores overnight.

**What actually causes bad INP in React** — this is the interview answer:

1. **A large synchronous re-render triggered by an interaction.** You click a filter; React
   synchronously re-renders 60 cards; that takes 120ms; the paint can't happen until it finishes. INP:
   ~150ms+. → **This is exactly what `useTransition` exists for** (§6), and exactly why
   `src/features/products/hooks/useProductFilters.ts:102` wraps every filter write in one.
2. **An expensive handler.** Sorting, filtering or serialising in an `onClick`. Move it out or defer it.
3. **A long task blocking the main thread** when the interaction arrives — often a third-party script
   or a huge JS parse (§9).
4. **Uncontrolled re-render cascades.** A context value that changes on every keystroke and re-renders
   200 components (§7). Or an unmemoized Redux selector re-rendering on every dispatch (§8).
5. **Layout thrash in the handler** — reading `offsetHeight` after a write, forcing a synchronous
   reflow.

**Every single one of those is a topic in this document.** INP is, for a React app, essentially a
score for how well you've done §1, §3, §6, §7 and §8.

**How to measure:** the `web-vitals` library, or Chrome DevTools' Performance panel (which now
highlights INP interactions directly). Field data (real users, CrUX) beats lab data every time —
your MacBook is not your user's phone.

### 🇮🇳 हिंदी

**Concept.** Google के **Core Web Vitals** तीन field metrics हैं जो असली user experience से — और search
ranking में जाने की वजह से, revenue से — जुड़ी हैं:

- **LCP** — सबसे बड़ा दिखने वाला element render होने में कितना समय लगा। **< 2.5s** अच्छा।
- **CLS** — paint के बाद page कितना उछला-कूदा। **< 0.1** अच्छा।
- **INP** — tap/click/keypress से अगले painted frame तक कितना समय। **< 200ms** अच्छा।

---

**LCP।** आम तौर पर hero image या text का सबसे बड़ा block। इस app के catalogue में वो product grid की
पहली row की images हैं।

इसे सबसे ज़्यादा क्या मारता है, क्रम से: slow server (TTFB); render-blocking `<script>`/CSS; **JS से
render होने वाला LCP element** (client-rendered SPA में LCP element तब तक paint ही नहीं हो सकता जब तक
bundle download, parse, execute, hydrate *और* data fetch न हो जाए — यही वजह है कि **§5 code splitting**
और **§9 bundle size** React app में LCP के सबसे बड़े fix हैं); और फिर image ख़ुद।

एक आम आत्मघाती ग़लती: **अपनी LCP image को `loading="lazy"` मत करो।** Lazy loading fetch को तब तक टालता
है जब तक layout ये तय न कर ले कि वो viewport के पास है — यानी वो ठीक उसी element को *देर* कराता है
जिसे LCP नाप रहा है।

---

**CLS।** वो metric जो इसे नापती है: "मैं कुछ tap करने जा रहा था, page हिल गया, और मैंने ग़लत चीज़ ख़रीद
ली।"

**होता क्यों है:** किसी element को उसका अंतिम size **तब** मिलता है जब वो पहले ही layout हो चुका होता है
— तो उसके नीचे का सब कुछ खिसक जाता है।

तीन classic कारण, और project के तीनों fix:

**1. बिना dimensions वाली images।** `ProductCard.tsx:42` इसे ज़्यादातर docs से बेहतर समझाता है: बिना
intrinsic size वाला `<img>` bytes आने तक **शून्य ऊँचाई** घेरता है, फिर अचानक 300px माँग लेता है और नीचे
के हर card को धकेल देता है। User, जो tap करने ही वाला था, ग़लत चीज़ दबा देता है। वही उछाल CLS है।

Fix: image load होने **से पहले** box reserve करो। Wrapper पर `aspect-square` + `<img>` पर explicit
`width`/`height` — browser को aspect ratio पहले ही मिल जाता है, वो पहले ही pass में अंतिम geometry
बना देता है, और image बस एक ऐसे गड्ढे में paint होती है जो पहले से सही आकार का है। **शून्य shift।**

**2. Spinner की जगह अलग size का content।** 32px का spinner 1,400px की grid बन जाता है, और नीचे का
पूरा page लुढ़क जाता है। `ProductGrid.tsx:66` इसीलिए **skeletons** इस्तेमाल करता है — skeleton ठीक वही
box घेरता है जो असली card घेरेगा, तो swap पर कुछ नहीं खिसकता।

**नियम:** *जहाँ layout पहले से पता हो वहाँ skeleton; spinner सिर्फ़ वहाँ जहाँ सच में पता न हो (एक inline
button, एक unbounded modal)।*

**3. मौजूदा content के ऊपर कुछ घुसा देना।** Cookie banner, "app updated" bar, देर से आया ad। जगह पहले
reserve करो, या `position: fixed` से उसे flow से बाहर रखो।

**Bonus:** project की `keepPreviousData` रणनीति *भी* एक CLS fix है — उसके बिना हर keystroke पर grid
unmount होकर skeletons बनती और **हर टाइप किए अक्षर पर layout दो बार shift होता** (`useProducts.ts:14`)।

---

**INP।** (मार्च 2024 में **FID** की जगह Core Web Vital बना।)

**क्या बदला और ये क्यों मायने रखता है।** FID सिर्फ़ **input delay** नापता था — browser को तुम्हारा
handler *शुरू* करने में कितनी देर लगी। वो handler को ख़ुद अनदेखा करता था और rendering को भी। सच कहें तो
वो एक नरम metric थी: app perfect FID ला सकती थी और फिर भी भयानक महसूस होती थी।

INP **पूरी interaction** नापता है: input delay + **तुम्हारा event handler** + **नतीजे के update का
rendering और paint**। और वो (मोटे तौर पर) session की *सबसे बुरी* interaction रिपोर्ट करता है। ये कहीं
ज़्यादा सख़्त और ईमानदार metric है, और बहुत सारी React apps के score रातोंरात गिर गए।

**React में बुरा INP असल में किससे होता है** — यही interview का जवाब है:

1. **Interaction से trigger हुआ बड़ा synchronous re-render।** Filter दबाया; React synchronously 60 cards
   re-render करता है; 120ms लगते हैं; तब तक paint हो ही नहीं सकता। → **`useTransition` इसी के लिए है**
   (§6), और इसीलिए `useProductFilters.ts:102` हर filter write को उसमें लपेटता है।
2. **महँगा handler।** `onClick` में sorting/filtering/serialising।
3. **Interaction आते वक़्त main thread पर चल रहा कोई long task** — अक्सर कोई third-party script या भारी
   JS parse (§9)।
4. **बेक़ाबू re-render cascades।** हर keystroke पर बदलने वाली context value जो 200 components re-render
   करे (§7)। या बिना memoize किया Redux selector जो हर dispatch पर re-render करे (§8)।
5. **Handler में layout thrash** — write के बाद `offsetHeight` पढ़ना, जो synchronous reflow मजबूर करता है।

**इनमें से हर एक इसी document का एक topic है।** React app के लिए INP असल में इस बात का score है कि
तुमने §1, §3, §6, §7 और §8 कितनी अच्छी तरह किए।

---

### Common mistakes

#### ❌ BROKEN — CLS from an unsized image

```tsx
<img src={product.imageUrl} alt={product.title} className="w-full" />
// Zero height until the bytes land. Then 400px. Everything below jumps.
```

#### ✅ FIXED — `src/features/products/components/ProductCard.tsx:57`

```tsx
<div className="aspect-square overflow-hidden bg-neutral-100">
  <img src={product.imageUrl} alt="..." width={400} height={400} className="h-full w-full object-cover" />
</div>
```

#### ❌ BROKEN — bad INP from a synchronous filter

```tsx
<button onClick={() => setCategory(slug)}>Lighting</button>
// setCategory → re-render 60 memoized cards synchronously → 120ms → paint → INP ~150ms
```

#### ✅ FIXED — `src/features/products/hooks/useProductFilters.ts:148`

```tsx
startTransition(() => {
  setSearchParams((prev) => { /* ... */ });
});
// The button's visual feedback paints immediately; the grid re-renders at low priority.
```

### When to care

| Metric | Care most if you are |
|---|---|
| **LCP** | Content-heavy, SEO-dependent (a catalogue, a blog, a landing page) |
| **CLS** | Anything with images, ads, async content, or a cookie banner — i.e. everything |
| **INP** | Interaction-heavy: filters, search-as-you-type, large tables, editors |

**Blunt version:** for a React SPA, the highest-leverage Web Vitals work is (1) ship less JS, (2) size
your images and use skeletons, (3) stop synchronously re-rendering huge trees on every click. All
three are in this document. None of them is `useMemo`.

---

## 11. Images

### 🇬🇧 English

**Concept.** Images are usually the **majority of a page's bytes** and a primary cause of both **LCP**
and **CLS** problems. They are also the easiest thing in this document to fix correctly, and the most
commonly got wrong.

**The four attributes that matter**, all present in
`src/features/products/components/ProductCard.tsx:58`:

```tsx
<img
  src={product.imageUrl}
  alt={`${product.title} — ${product.categoryName}`}   // (1) real alt text
  width={400}                                          // (2) intrinsic size → aspect ratio
  height={400}                                         //     → the box is reserved → ZERO CLS
  loading="lazy"                                       // (3) don't fetch what's below the fold
  decoding="async"                                     // (4) decode off the critical path
  className="h-full w-full object-cover ..."
/>
```

**1. `width` + `height` — the CLS fix.** These are the **intrinsic** dimensions, not the rendered size.
CSS still controls the rendered size (`h-full w-full`). What the browser does with them is compute the
**aspect ratio** (`400/400 = 1`) and **reserve a correctly-shaped box before a single byte of the image
arrives.** Combined with the `aspect-square` wrapper, the final geometry is laid out on the first pass
and the image paints into a hole that is already the right shape. This is the whole CLS story for
images and it costs two attributes.

Modern CSS alternative: `aspect-ratio: 1 / 1` on the image itself, which does the same job.

**2. `loading="lazy"` — the bandwidth fix.** The browser defers fetching until the image is near the
viewport. `ProductCard.tsx:53`:

> *"`loading='lazy'` keeps the 40 cards below the fold from competing for bandwidth with the 8 that
> are actually visible."*

**The critical caveat: do NOT lazy-load your LCP image.** If the largest visible element is
`loading="lazy"`, you have *deliberately delayed* the thing LCP measures. Lazy-load below the fold;
eagerly load (and ideally `fetchpriority="high"` + `<link rel="preload">`) the hero.

**3. `decoding="async"`.** Image decoding is CPU work. By default the browser may do it
**synchronously**, on the main thread, blocking the next paint. `decoding="async"` tells it to decode
off-thread and paint when ready. `ProductCard.tsx:54`:

> *"`decoding='async'` keeps image decode off the critical path so a heavy JPEG cannot block the main
> thread mid-scroll."*

**4. Real `alt` text.** Not a performance thing, but `ProductCard.tsx:60` makes the point too well to
skip:

> *"Real alt text. Not 'product image', not '' — a blind user shopping for a lamp needs the same
> information a sighted user gets from the photo, which is 'what is this thing'."*

**Beyond the four attributes:**

- **Modern formats.** AVIF is ~50% smaller than JPEG at equivalent quality; WebP ~30%. Serve them with
  a `<picture>` fallback:
  ```html
  <picture>
    <source srcset="/img/lamp.avif" type="image/avif" />
    <source srcset="/img/lamp.webp" type="image/webp" />
    <img src="/img/lamp.jpg" alt="…" width="400" height="400" />
  </picture>
  ```
- **Responsive images.** Don't ship a 2000px image to a 400px card:
  ```html
  <img
    srcset="/lamp-400.jpg 400w, /lamp-800.jpg 800w, /lamp-1600.jpg 1600w"
    sizes="(max-width: 640px) 50vw, 25vw"
    src="/lamp-800.jpg"
    width="400" height="400" alt="…"
  />
  ```
  This is the **single biggest byte saving available on most e-commerce sites** and it's routinely
  skipped.
- **A blurred/LQIP placeholder** (a tiny inline base64 image) to make the load feel instant.
- **A CDN with on-the-fly resizing** (Cloudinary, imgix, Vercel/Next Image) so you don't hand-generate
  five sizes of every product photo.

### 🇮🇳 हिंदी

**Concept.** Images आम तौर पर page के **ज़्यादातर bytes** होती हैं, और **LCP** और **CLS** दोनों की
मुख्य वजह। साथ ही ये इस पूरे document की सबसे आसानी से ठीक होने वाली चीज़ हैं — और सबसे ज़्यादा ग़लत की
जाने वाली भी।

**चार attributes जो मायने रखते हैं**, चारों `ProductCard.tsx:58` में मौजूद हैं:

**1. `width` + `height` — CLS का fix।** ये **intrinsic** dimensions हैं, rendered size नहीं। Rendered
size CSS ही तय करती है (`h-full w-full`)। Browser इनसे **aspect ratio** निकालता है (`400/400 = 1`) और
**image का एक भी byte आने से पहले सही आकार का box reserve कर देता है।** `aspect-square` wrapper के साथ
मिलकर अंतिम geometry पहले ही pass में बन जाती है और image एक ऐसे गड्ढे में paint होती है जो पहले से सही
आकार का है। Images के लिए CLS की पूरी कहानी यही है, और क़ीमत दो attributes।

**2. `loading="lazy"` — bandwidth का fix।** Browser fetch तब तक टालता है जब तक image viewport के पास
न आ जाए। `ProductCard.tsx:53`: *"fold के नीचे वाले 40 cards उन 8 से bandwidth की होड़ न करें जो सच में
दिख रहे हैं।"*

**बेहद ज़रूरी चेतावनी: अपनी LCP image को lazy मत करो।** अगर सबसे बड़ा दिखने वाला element `loading="lazy"`
है, तो तुमने जान-बूझकर उसी चीज़ को देर कराई है जिसे LCP नाप रहा है। Fold के नीचे lazy; hero को eager (और
आदर्श रूप से `fetchpriority="high"` + `<link rel="preload">`)।

**3. `decoding="async"`।** Image decoding CPU का काम है। Default में browser उसे **synchronously**, main
thread पर कर सकता है, और अगले paint को रोक सकता है। `decoding="async"` कहता है कि off-thread decode करो
— *"ताकि कोई भारी JPEG scroll के बीच में main thread ब्लॉक न कर सके।"*

**4. असली `alt` text।** ये performance की बात नहीं है, लेकिन `ProductCard.tsx:60` इसे इतनी अच्छी तरह
कहता है कि छोड़ा नहीं जा सकता: *"असली alt text। 'product image' नहीं, `''` नहीं — lamp ख़रीद रहे नेत्रहीन
user को वही जानकारी चाहिए जो देखने वाले को तस्वीर से मिलती है।"*

**चार attributes से आगे:**
- **आधुनिक formats** — AVIF बराबर quality पर JPEG से ~50% छोटा, WebP ~30%। `<picture>` से fallback दो।
- **Responsive images** (`srcset` + `sizes`) — 400px के card को 2000px की image मत भेजो। **ज़्यादातर
  e-commerce sites पर यही सबसे बड़ी byte बचत है**, और यही सबसे ज़्यादा छोड़ी जाती है।
- **Blurred/LQIP placeholder** — load तुरंत महसूस होता है।
- **On-the-fly resizing वाला CDN** — ताकि हर product photo के पाँच sizes हाथ से न बनाने पड़ें।

---

### Common mistakes

#### ❌ BROKEN — lazy-loading the hero

```tsx
<img src={hero} alt="" loading="lazy" width={1600} height={900} />
// You just told the browser to deprioritise the single element LCP is measuring.
```

#### ✅ FIXED

```tsx
<img src={hero} alt="" fetchPriority="high" width={1600} height={900} />
// and in index.html: <link rel="preload" as="image" href="/hero.avif" fetchpriority="high" />
```

#### ❌ BROKEN — no dimensions, "because CSS handles it"

```tsx
<img src={src} alt="" className="w-full h-auto" />
// CSS handles the RENDERED size. It does not tell the browser the ASPECT RATIO before load.
// Height is 0 → content below sits too high → image loads → everything jumps. CLS.
```

#### ✅ FIXED

```tsx
<img src={src} alt="" width={400} height={300} className="w-full h-auto" />
// The browser now knows it's 4:3 and reserves the right box immediately.
```

### Performance considerations

- Images decode **off the main thread** with `decoding="async"` — this is why 1MB of image is far
  cheaper than 1MB of JS (§9).
- `loading="lazy"` is **native** in every modern browser. You do not need an IntersectionObserver
  library for images. (You *do* need `src/hooks/useIntersectionObserver.ts` for other things — infinite
  scroll sentinels, impression tracking.)
- Every image below the fold that you *don't* lazy-load is bandwidth stolen from the images the user is
  actually looking at.

### When to use / when NOT to use

| Do | Don't |
|---|---|
| Always set `width` + `height` (or `aspect-ratio`) | Ever ship an unsized `<img>` |
| `loading="lazy"` below the fold | `loading="lazy"` on the LCP element |
| `decoding="async"` on content images | Bother with a lazy-load *library* — it's native now |
| `srcset` + `sizes` for anything responsive | Serve one 2000px image to every device |
| AVIF/WebP with a fallback | Ship PNGs of photographs |

---

## 12. Debounce vs throttle

### 🇬🇧 English

**Concept.** Both limit how often a function runs during a burst of events. They are **not
interchangeable**, and the difference is asked in essentially every frontend interview.

`src/hooks/useDebounce.ts:3` gives the canonical answer:

> ***DEBOUNCE:** "wait until the user STOPS." Every new event resets the timer; the callback fires
> once, `delay` ms after the LAST event. Canonical example: **SEARCH-AS-YOU-TYPE.** You do not want a
> request per keystroke — you want one request once they pause.*
>
> ***THROTTLE:** "at most once every N ms, no matter what." The callback keeps firing on a fixed cadence
> while events keep coming. Canonical example: a **SCROLL / RESIZE / mousemove** handler — you need to
> keep reacting *during* the gesture, and a debounce would give you nothing at all until the user
> stopped moving.*
>
> *Rule of thumb: if dropping the intermediate events is fine → **debounce**. If you must keep reacting
> *during* the burst → **throttle**.*

**Visualised.** Events arriving at 0, 50, 100, 150, 400ms, with a 200ms window:

```
events:     |  |  |  |           |
            0  50 100 150        400

debounce:                    ●              ●
                            350            600
            (fires 200ms after the LAST event of each burst — twice, with the FINAL value each time)

throttle:   ●        ●              ●
            0       200            400
            (fires immediately, then at most once per 200ms DURING the burst)
```

**The failure modes, stated bluntly** (`src/features/products/hooks/useProductFilters.ts:211`):

> *"Debouncing a **scroll** handler means nothing renders until the user STOPS scrolling; throttling a
> **search box** means you fire a request for 'l', 'la', 'lam' as well as 'lamp'."*

Both are visibly, obviously broken. That's why the distinction matters.

**VALUE debouncing vs FUNCTION debouncing** — the second half of the question, and this project ships
both (`src/hooks/useDebounce.ts:18`):

> - *`useDebounce(value, delay)` lags a piece of **state**. Use it when the debounced thing is an input
>   to render/effects: `const q = useDebounce(search, 300)`, then fetch on `q`.*
> - *`useDebouncedCallback(fn, delay)` debounces an **action**. Use it when there is no value to lag —
>   autosave, an analytics ping, a "check if this SKU exists" call fired from a change handler.*
> - *Both live here because interviewers routinely ask you to write the one you didn't.*

**How this project uses it.** `src/features/products/hooks/useProductFilters.ts:216`:

```tsx
const [qInput, setQInput] = useState(urlQ);              // instant, per-keystroke
const debouncedQ = useDebounce(qInput, SEARCH_DEBOUNCE_MS);   // 300ms

useEffect(() => {
  if (debouncedQ === urlQRef.current) return;
  update((params) => setParam(params, 'q', debouncedQ.trim()), { replace: true });
}, [debouncedQ, update, setParam]);
```

**And the design decision underneath it is the interesting part** — *what layer do you debounce at?*
(`src/features/products/hooks/useProductFilters.ts:191`):

> *"WHY DEBOUNCE THE URL WRITE AND NOT THE FETCH? Because the URL write is what has the expensive
> downstream consequences, and debouncing at the source means every consumer of the URL gets the benefit
> for free:
> - one history/URL mutation instead of one per character,
> - one React Query key instead of one per character (each of which would otherwise be a real cache
>   entry, a real request, and a real gc'd object),
> - one grid re-render instead of one per character.
>
> Debouncing inside the fetch layer only fixes the network. The URL would still churn, the key would
> still churn, and the grid would still re-render on every keystroke. **Fix it at the highest layer
> where the problem exists** — here, that is the write."*

That is a genuinely senior answer, and it generalises: *don't patch the symptom at the bottom of the
stack; fix it at the layer where the problem originates.*

**The mechanism — the cleanup IS the debounce.** `src/hooks/useDebounce.ts:32`:

```tsx
useEffect(() => {
  const timer = setTimeout(() => setDebounced(value), delay);
  // The cleanup IS the mechanism, not a tidy-up afterthought. It runs before EVERY re-run of the
  // effect, so a new keystroke (new `value`) cancels the pending timer from the previous one —
  // that "reset the clock" behaviour is precisely what debouncing is.
  return () => clearTimeout(timer);
}, [value, delay]);
```

**The throttle detail interviewers look for — the trailing edge.** `src/hooks/useThrottle.ts:10`:

> *"This is a leading-edge + trailing-edge throttle. The first value passes through immediately, and the
> LAST value of a burst is not dropped — it is scheduled for the moment the current window closes. A
> leading-edge-only throttle loses that final value, which for a scroll handler means **the UI freezes
> a few hundred pixels from where the user actually stopped.** That trailing edge is the bug
> interviewers look for."*

**Debounce vs `useTransition` — they are NOT alternatives.** People conflate these constantly.
`src/features/products/pages/CatalogPage.tsx:51`:

> *"it does NOT debounce anything (the debounce above is a separate mechanism doing a separate job —
> **one limits how often we ASK, the other limits how urgently we PAINT**)"*

- **Debounce** = fewer *requests*/updates. Solves a **network/work-volume** problem.
- **Transition** = the same number of renders, at a lower *priority*. Solves a **responsiveness** problem.

This project uses **both, together**, and they don't overlap: the debounce means one URL write per
pause; the transition means that write's 60-card re-render doesn't block the next keystroke.

### 🇮🇳 हिंदी

**Concept.** दोनों ये सीमित करते हैं कि events की झड़ी के दौरान कोई function कितनी बार चले। ये
**आपस में बदले नहीं जा सकते**, और ये फ़र्क़ लगभग हर frontend interview में पूछा जाता है।

`src/hooks/useDebounce.ts:3` का canonical जवाब:

- **DEBOUNCE:** *"जब तक user रुके नहीं, इंतज़ार करो।"* हर नया event timer reset कर देता है; callback
  **आख़िरी** event के `delay` ms बाद **एक बार** चलता है। मिसाल: **search-as-you-type**। तुम्हें हर
  keystroke पर request नहीं चाहिए — एक request चाहिए, जब वो रुक जाए।
- **THROTTLE:** *"हर N ms में ज़्यादा से ज़्यादा एक बार, चाहे कुछ भी हो।"* Events आते रहें तो callback
  एक तय rhythm पर चलता रहता है। मिसाल: **scroll / resize / mousemove** handler — तुम्हें gesture के
  *दौरान* प्रतिक्रिया देते रहना है, और debounce तो user के रुकने तक कुछ देगा ही नहीं।

**अंगूठे का नियम:** बीच वाली values फेंक देना ठीक है → **debounce**। झड़ी के *दौरान* प्रतिक्रिया देते
रहना ज़रूरी है → **throttle**।

**Failure modes, बेलाग:** *"Scroll handler को debounce करोगे तो user के scroll रोकने तक कुछ render ही
नहीं होगा; search box को throttle करोगे तो 'lamp' के साथ-साथ 'l', 'la', 'lam' के लिए भी request जाएगी।"*
दोनों साफ़-साफ़ टूटे हुए हैं। इसीलिए ये फ़र्क़ मायने रखता है।

**VALUE debounce बनाम FUNCTION debounce** — सवाल का दूसरा आधा हिस्सा, और ये project दोनों देता है:
`useDebounce(value, delay)` एक **state** को पीछे खींचता है; `useDebouncedCallback(fn, delay)` एक
**action** को debounce करता है (autosave, analytics ping)।

**ये project इसे कैसे use करता है।** `useProductFilters.ts:216` — raw keystrokes local state में, और
सिर्फ़ **settled** value URL में।

**और असली दिलचस्प फ़ैसला नीचे है** — *debounce किस layer पर करो?* (`useProductFilters.ts:191`):

> *"URL write को debounce क्यों, fetch को क्यों नहीं? क्योंकि महँगे downstream नतीजे URL write के हैं,
> और source पर debounce करने से URL के हर consumer को फ़ायदा मुफ़्त मिल जाता है: एक history mutation, एक
> React Query key, एक grid re-render — हर अक्षर पर एक-एक नहीं। Fetch layer में debounce करोगे तो सिर्फ़
> network ठीक होगा। URL फिर भी churn करेगा, key फिर भी churn करेगी, grid फिर भी हर keystroke पर
> re-render होगी। **समस्या को उस सबसे ऊपरी layer पर ठीक करो जहाँ वो मौजूद है** — यहाँ वो है write।"*

ये सच में senior जवाब है, और ये आम तौर पर लागू होता है: *stack के सबसे नीचे लक्षण पर पट्टी मत बाँधो;
उस layer पर ठीक करो जहाँ समस्या पैदा होती है।*

**Mechanism — cleanup ही debounce है।** `useDebounce.ts:32`: cleanup हर re-run से पहले चलता है, तो नया
keystroke (नई `value`) पिछला pending timer रद्द कर देता है — वही "घड़ी दोबारा शुरू" वाला बर्ताव ही
debouncing है।

**Throttle की वो detail जो interviewer ढूँढ़ते हैं — trailing edge।** `useThrottle.ts:10`: सिर्फ़
leading-edge वाला throttle झड़ी की **आख़िरी value खो देता है**, जिसका scroll handler में मतलब है कि
**UI वहाँ जम जाएगा जहाँ user असल में रुका था उससे कुछ सौ pixel पहले।**

**Debounce बनाम `useTransition` — ये विकल्प नहीं हैं।** *एक तय करता है कि हम कितनी बार **पूछें**, दूसरा
कि हम कितनी जल्दी **पेंट करें**।* Debounce = कम **requests** (network/work-volume की समस्या)। Transition
= उतने ही renders, कम **priority** पर (responsiveness की समस्या)। ये project **दोनों साथ** इस्तेमाल करता
है, और वो टकराते नहीं।

---

### Canonical use cases

| Use **debounce** | Use **throttle** |
|---|---|
| Search-as-you-type (`useProductFilters.ts:216`) | Scroll position / a scroll-linked progress bar |
| Autosave a draft | `mousemove` / drag |
| Validate a field on change (a "is this SKU taken?" API call) | `resize` → recompute a layout |
| Resize → recompute an expensive layout **once** | Infinite-scroll sentinel checks |
| Anything where **only the final value matters** | Anything where **the intermediate values ARE the point** |

### Common mistakes

#### ❌ BROKEN — a debounced callback recreated every render

```tsx
function SearchBar({ onSearch }: { onSearch: (q: string) => void }) {
  // 🔥 A NEW debounced function on every render → its internal timer is a new timer →
  //    the previous pending call is never cancelled → it fires on EVERY keystroke.
  //    The debounce does literally nothing.
  const debouncedSearch = debounce(onSearch, 300);
  return <input onChange={(e) => debouncedSearch(e.target.value)} />;
}
```

#### ✅ FIXED — `src/hooks/useDebounce.ts:68` explains the two things that make this correct

```tsx
const debouncedSearch = useDebouncedCallback(onSearch, 300);
```

> *"1. The latest `callback` lives in a **ref**. If we closed over `callback` directly, the returned
> function would have to be re-created whenever the callback's identity changed — which for the inline
> arrow that 95% of callers pass is *every render*. **Re-creating it resets the timer, so the debounce
> would never actually fire.** Ref ⇒ stable returned function + always-fresh callback.
>
> 2. Timers are cleared on unmount. Otherwise the callback fires into a component that no longer exists."*

#### ❌ BROKEN — throttling the search box

```tsx
const throttledQuery = useThrottle(query, 300);
useProducts({ q: throttledQuery });
// Types "lamp" → fires requests for "l", "lam", "lamp". Three requests where one would do,
// and the intermediate results flicker through the grid.
```

#### ❌ BROKEN — debouncing the scroll handler

```tsx
const debouncedScroll = useDebouncedCallback(() => setScrollTop(el.scrollTop), 200);
// The virtualized list doesn't update AT ALL until the user stops scrolling. They scroll
// through a blank void and the content snaps in 200ms after they stop.
```

### Performance considerations

- A debounce **adds latency by design** (300ms of it). For search, that's a good trade — you traded
  300ms of perceived lag for ~10× fewer requests. For a "like" button, it would be a terrible trade.
- Pick the delay deliberately: **200–400ms** is the sweet spot for typing (below ~150ms you're still
  firing per-keystroke; above ~500ms it feels broken).
- A throttle's interval should match the thing you're feeding: **~16ms** for anything animating
  (one frame), **~100–200ms** for analytics or a state update.
- Both should **cancel on unmount** (`src/hooks/useDebounce.ts:97`, `src/hooks/useThrottle.ts:71`).
  Forgetting this is a memory leak and a "setState on an unmounted component" warning.
- `useDebouncedCallback` exposes `cancel()` and `flush()` (`src/hooks/useDebounce.ts:48`) — `cancel` for
  when the user hits Escape or navigates away, `flush` for when they submit early and you need the
  pending value **now**.

---

## 13. Profiling

### 🇬🇧 English

**Concept.** **Measure before you optimise.** Every section above describes a *possible* problem. The
profiler tells you which one you *have*. Optimising without profiling is how you end up with a codebase
full of `useMemo` and no improvement.

**Tool 1 — React DevTools Profiler.**

1. Install React DevTools. Open the **Profiler** tab.
2. Click **record**, perform the interaction (type in the search box, click a filter), stop.
3. You get a **flame graph** per commit:
   - **width** = how long that component took to render;
   - **grey** = it didn't re-render (it bailed out — this is what you want to see);
   - **colour** = it re-rendered, and how expensively.
4. Switch to the **Ranked** chart to see the most expensive components, sorted.

**The "why did this render?" workflow** — this is the one to be able to describe:

1. In the Profiler settings, tick **"Record why each component rendered"**.
2. Record the interaction.
3. Click a component in the flame graph. The right panel now tells you one of:
   - *"Props changed: `onAddToCart`"* → **an unstable function identity.** Wrap it in `useCallback` in
     the parent.
   - *"Hook 3 changed"* → a `useState`/`useContext`/`useSelector` in that component changed. Count the
     hooks in the source to find which.
   - *"The parent component rendered"* → the child has no `memo`, or its `memo` is being defeated. This
     is the most common message and it is **usually not a bug** — see §1.
   - *"Context changed"* → §7.
4. Fix the top offender. **Re-record.** Confirm the win. If there's no win, revert the change.

**Tool 2 — `useWhyDidYouUpdate`.** The Profiler tells you *"props changed"*. It does not always tell you
that the culprit was `style={{ margin: 8 }}` — an object literal that is **deep-equal to the last one
and referentially different from it**, and therefore defeats `React.memo` on every single render.

`src/hooks/useWhyDidYouUpdate.ts:35` prints exactly that:

```tsx
export function ProductCard(props: ProductCardProps) {
  useWhyDidYouUpdate('ProductCard', props);   // DEV-only, tree-shakes to nothing in prod
  // ...
}
```

```
[why-did-you-update] ProductCard {
  onAddToCart: { from: ƒ, to: ƒ },      ← new function identity: needs useCallback
  filters:     { from: {…}, to: {…} },  ← new object identity: needs useMemo
}
[why-did-you-update] ProductCard: filters changed by REFERENCE only — the value is deep-equal.
                                  Memoize it in the PARENT.
```

That last warning (`src/hooks/useWhyDidYouUpdate.ts:82`) is the killer diagnostic, and the file explains
why:

> *"The killer diagnostic: same content, different reference. If you see this, the prop is being
> re-created on every parent render and **no amount of React.memo on the CHILD will help** — the fix
> belongs in the **PARENT** (useMemo / useCallback / hoist the literal out of the component / move it
> into a module constant)."*

That is the exact insight people stare at for twenty minutes going *"but it's the SAME object"*.

Note the hook uses **`Object.is`** to compare (`:57`), *"because that is what React itself uses to bail
out of a re-render, so it is the right comparison to instrument with."*

**THE ORDER OF OPERATIONS.** `src/hooks/useWhyDidYouUpdate.ts:26` states it, and it is the single most
important paragraph in this entire document:

> *"Sequence to fix a re-render problem, and **the order matters**:
>
> 1. **Is the component even expensive?** Profile first. Most re-renders are free — React re-rendering a
>    div is not a bug, and memoizing it is a net loss.
> 2. **If it is expensive:** can you render **FEWER** things (virtualize) or **move state DOWN** so the
>    expensive subtree is not under the state that changes? **Structure beats memoization.**
> 3. **Only then:** `React.memo` + stabilise the props this hook fingered."*

**Tool 3 — `useRenderCount`.** `src/hooks/useRenderCount.ts` — the crudest and often most useful
instrument. Render a counter in the component and watch it tick during an interaction. If a card's
counter goes up 60 times while you type one character, you have found your problem without opening a
single devtool.

**Tool 4 — Chrome DevTools Performance panel.** React DevTools shows you *React*. Chrome shows you
*everything*: the JS parse, long tasks, layout, paint, and (since 2024) **INP interactions highlighted
directly on the timeline**. Use it when the React profiler says everything is fine and the app still
feels slow — the culprit is then a long task, a layout thrash, or a third-party script.

**Tool 5 — the React Compiler's ESLint plugin.** `eslint-plugin-react-compiler` flags components the
compiler **cannot** optimise (usually because they mutate during render or break the Rules of Hooks).
Those components are also the ones most likely to have subtle bugs. Fixing its warnings is worthwhile
even if you never enable the compiler.

### 🇮🇳 हिंदी

**Concept.** **Optimise करने से पहले नापो।** ऊपर का हर section एक *संभावित* समस्या बताता है। Profiler
बताता है कि तुम्हारे पास *कौन-सी* है। बिना profile किए optimise करने का नतीजा यही होता है: `useMemo` से
भरा codebase और कोई सुधार नहीं।

**औज़ार 1 — React DevTools Profiler.** Record करो, interaction करो, रोको। हर commit का **flame graph**
मिलेगा: **चौड़ाई** = render में लगा समय; **धूसर** = re-render नहीं हुआ (bail out हुआ — यही देखना चाहते
हो); **रंगीन** = re-render हुआ, और कितना महँगा। **Ranked** chart सबसे महँगे components क्रम से दिखाता है।

**"ये render क्यों हुआ?" वाली workflow** — यही बता पाना ज़रूरी है:

1. Profiler settings में **"Record why each component rendered"** चालू करो।
2. Interaction record करो।
3. Flame graph में component पर click करो। दायाँ panel बताएगा:
   - *"Props changed: `onAddToCart`"* → **अस्थिर function identity।** Parent में `useCallback` लगाओ।
   - *"Hook 3 changed"* → उस component का कोई `useState`/`useContext`/`useSelector` बदला।
   - *"The parent component rendered"* → child पर `memo` नहीं है, या उसका `memo` हार रहा है। ये सबसे आम
     संदेश है और **आम तौर पर bug नहीं है** — §1 देखो।
   - *"Context changed"* → §7।
4. सबसे बड़े अपराधी को ठीक करो। **दोबारा record करो।** जीत की पुष्टि करो। जीत न हो तो बदलाव वापस लो।

**औज़ार 2 — `useWhyDidYouUpdate`.** Profiler कहता है *"props changed"*। वो हमेशा ये नहीं बताता कि
अपराधी `style={{ margin: 8 }}` था — एक object literal जो **पिछले वाले के बराबर है पर reference से अलग
है**, और इसीलिए हर render पर `React.memo` को हरा देता है। `src/hooks/useWhyDidYouUpdate.ts:35` ठीक यही
छापता है, और `:82` पर वो घातक चेतावनी देता है:

> *"वही content, अलग reference। ये दिखे तो समझो prop हर parent render पर दोबारा बन रहा है और **CHILD पर
> कितना भी React.memo लगाओ, कुछ नहीं होगा** — fix **PARENT** में है (useMemo / useCallback / literal को
> component से बाहर निकालो / module constant बना दो)।"*

यही वो चीज़ है जिसे लोग बीस मिनट तक घूरते रहते हैं — *"पर ये तो वही object है!"*

**कार्रवाई का क्रम।** `useWhyDidYouUpdate.ts:26` इसे बताता है, और यही इस पूरे document का सबसे ज़रूरी
पैराग्राफ़ है:

> 1. **Component महँगा है भी क्या?** पहले profile करो। ज़्यादातर re-renders मुफ़्त हैं — React का एक div
>    दोबारा render करना bug नहीं है, और उसे memoize करना शुद्ध नुक़सान है।
> 2. **अगर वो महँगा है:** क्या तुम **कम चीज़ें** render कर सकते हो (virtualize), या **state नीचे ले जा**
>    सकते हो ताकि महँगा subtree बदलती हुई state के नीचे रहे ही नहीं? **Structure, memoization से बेहतर है।**
> 3. **तभी:** `React.memo` + उन props को stable करो जिन्हें इस hook ने पकड़ा।

**औज़ार 3 — `useRenderCount`.** (`src/hooks/useRenderCount.ts`) सबसे भोंडा और अक्सर सबसे काम का। एक
counter component में render कर दो और interaction के दौरान देखो। एक अक्षर टाइप करने पर card का counter
60 बार बढ़े — तो बिना कोई devtool खोले तुम्हें अपनी समस्या मिल गई।

**औज़ार 4 — Chrome DevTools Performance panel.** React DevTools तुम्हें *React* दिखाता है। Chrome
तुम्हें *सब कुछ* दिखाता है: JS parse, long tasks, layout, paint, और (2024 से) **timeline पर सीधे
highlighted INP interactions**। तब इस्तेमाल करो जब React profiler कहे सब ठीक है और app फिर भी धीमी लगे
— तब अपराधी कोई long task, layout thrash, या third-party script है।

---

### Common mistakes

#### ❌ BROKEN — profiling a development build

Development React is **2–5× slower** than production: it runs extra checks, double-invokes components
under StrictMode, and keeps dev-only bookkeeping. A component that takes 30ms in dev may take 6ms in
prod. **Profile a production build** (`npm run build && npm run preview`) before you conclude anything.
Use the React DevTools *profiling* build if you need component names in prod.

#### ❌ BROKEN — optimising what you didn't measure

```tsx
// "This list might be slow, let me memo everything."
const MemoRow = memo(Row);
const MemoCell = memo(Cell);
const MemoBadge = memo(Badge);
// Three weeks later: the app is slower (all those comparisons), harder to read, and the actual
// bottleneck was a 400KB date library in the main bundle.
```

#### ✅ FIXED — the order from `useWhyDidYouUpdate.ts:26`

1. Profile. 2. Is it expensive? 3. Can I render fewer things / move state down? 4. *Then* memoize.

### Performance considerations

- The Profiler itself **adds overhead** (it instruments every render). Times in the profiler are
  *relatively* meaningful, not absolutely.
- `useWhyDidYouUpdate` runs a `JSON.stringify` comparison to detect the deep-equal case
  (`src/hooks/useWhyDidYouUpdate.ts:75`). That's fine for a dev-only debugging hook and would be
  unacceptable in production — which is why it is gated on `import.meta.env.DEV` and tree-shakes away.
- **Field data beats lab data.** Your MacBook renders 60 cards in 8ms. A ₹12,000 Android phone takes
  120ms. Use Chrome's CPU throttling (4× or 6× slowdown) and network throttling, or you are optimising
  for a user who doesn't exist.

---

## 14. The checklist, ordered by leverage

### 🇬🇧 English

Work **top to bottom**. Do not skip to the bottom, which is where everyone starts.

#### Tier 0 — Measure (always first)
- [ ] Profile a **production** build, with **CPU throttling** on. (§13)
- [ ] Run a **bundle analysis**. Look at what's actually in the main chunk. (§9)
- [ ] Check **real** Web Vitals (field data, not your laptop). (§10)
- [ ] Identify **the** bottleneck. There is usually exactly one, and it is usually not what you guessed.

#### Tier 1 — Ship less JavaScript (the biggest win in most React apps)
- [ ] **Route-level code splitting.** (`src/app/router.tsx:37`) (§5)
- [ ] The Suspense boundary is **inside** the layout, not around it. (`src/app/router.tsx:113`) (§5)
- [ ] An **error boundary** above every lazy route, handling **chunk-load failure**.
      (`src/components/common/RouteErrorBoundary.tsx:19`) (§5)
- [ ] **Preload on hover** for nav links. (§5)
- [ ] No `import _ from 'lodash'`, no `import * as`. (§9)
- [ ] **Vendor chunks** for stable deps. (`vite.config.ts:34`) (§9)
- [ ] Dev-only code behind `import.meta.env.DEV`. (`src/app/AppProviders.tsx:47`) (§9)

#### Tier 2 — Render fewer DOM nodes
- [ ] **Paginate** (`src/features/products/pages/CatalogPage.tsx:176`) or **virtualize** long lists. (§4)
- [ ] Cap infinite queries (`maxPages`). (`src/features/products/hooks/useInfiniteProducts.ts:56`) (§4)
- [ ] Unmount, don't just hide, expensive offscreen trees.
      (`src/components/ui/Accordion.tsx:150` renders `{isOpen && ...}`)

#### Tier 3 — Fix the structure (free, permanent, beats memoization)
- [ ] **Move state DOWN** to the smallest component that needs it. (§1)
- [ ] **Pass expensive subtrees as `children`** so a parent re-render skips them. (§1)
      (`src/app/AppProviders.tsx:26`)
- [ ] **Stable `key`s** — `key={product.id}`, never `key={index}` on a reorderable, stateful list.
      (`src/features/products/components/ProductGrid.tsx:120`) (§2)
- [ ] **Select once in the parent, pass down as props** — don't subscribe 60 leaves to the store.
      (`src/features/products/hooks/useAddToCart.ts:35`) (§8)
- [ ] **Split "state + dispatch" contexts.** (`src/context/ToastContext.tsx:57`) (§7)

#### Tier 4 — Fix the data layer
- [ ] `staleTime` set deliberately (the default of `0` refetches on every mount).
      (`src/lib/queryClient.ts:29`)
- [ ] `placeholderData: keepPreviousData` on paginated/filtered lists — kills the flicker **and** the CLS.
      (`src/features/products/hooks/useProducts.ts:42`)
- [ ] **Memoized Redux selectors** — never return a fresh object/array from an unmemoized selector.
      (`src/store/cartSlice.ts:132`) (§8)
- [ ] **Debounce at the highest layer where the problem exists.**
      (`src/features/products/hooks/useProductFilters.ts:191`) (§12)

#### Tier 5 — Fix perceived performance
- [ ] **Skeletons, not spinners**, wherever the layout is known.
      (`src/features/products/components/ProductGrid.tsx:66`) (§10)
- [ ] **Explicit image dimensions** + `aspect-ratio`. Zero CLS.
      (`src/features/products/components/ProductCard.tsx:57`) (§11)
- [ ] `loading="lazy"` + `decoding="async"` below the fold; **NOT** on the LCP image. (§11)
- [ ] `srcset`/`sizes`, and AVIF/WebP. (§11)
- [ ] **`useTransition`** for large, non-urgent re-renders competing with input.
      (`src/features/products/hooks/useProductFilters.ts:102`) (§6)
- [ ] **Dim, don't unmount**, stale content. (`src/features/products/pages/CatalogPage.tsx:68`) (§6)

#### Tier 6 — Memoize (last, and only what you measured)
- [ ] `React.memo` on components rendered **many times** whose renders are **expensive**.
      (`src/features/products/components/ProductCard.tsx:173`) (§3)
- [ ] `useCallback` on **every** handler passed to those memoized components — otherwise the `memo`
      is worse than useless. (`src/features/products/hooks/useAddToCart.ts:40`) (§3)
- [ ] `useMemo` **only** for: genuinely expensive computations, props to memoized children, and deps of
      other hooks. (§3)
- [ ] **Re-profile.** If there's no measurable win, **revert it.** (§13)

#### Tier 7 — Consider the React Compiler
- [ ] It makes most of Tier 6 automatic and correct. It makes **none** of Tiers 1–5 unnecessary. (§3)

### 🇮🇳 हिंदी

**ऊपर से नीचे** काम करो। सीधे नीचे मत कूदो — और सब वहीं से शुरू करते हैं।

**Tier 0 — नापो (हमेशा पहले)।** **Production** build को **CPU throttling** के साथ profile करो। **Bundle
analysis** चलाओ। असली **Web Vitals** (field data) देखो। **वो एक** bottleneck पहचानो — आम तौर पर एक ही
होता है, और आम तौर पर वो नहीं होता जो तुमने सोचा था।

**Tier 1 — कम JavaScript भेजो** (ज़्यादातर React apps में सबसे बड़ी जीत)। Route-level code splitting;
Suspense boundary layout के **अंदर**; हर lazy route के ऊपर error boundary जो **chunk-load failure**
संभाले; nav links पर **hover preload**; कोई `import _ from 'lodash'` नहीं; stable deps के लिए **vendor
chunks**; dev-only code `import.meta.env.DEV` के पीछे।

**Tier 2 — कम DOM nodes render करो।** लंबी lists को **paginate** या **virtualize** करो। Infinite queries
को `maxPages` से cap करो। महँगे offscreen trees को **unmount** करो, सिर्फ़ छिपाओ मत।

**Tier 3 — structure ठीक करो** (मुफ़्त, स्थायी, memoization से बेहतर)। **State नीचे ले जाओ।** महँगे
subtrees को **`children`** की तरह भेजो। **Stable `key`s**। Store से **ऊपर एक बार select करो, नीचे props
भेजो** — 60 leaves को subscribe मत कराओ। **"state + dispatch" contexts बाँटो।**

**Tier 4 — data layer ठीक करो।** `staleTime` सोच-समझकर सेट करो। Paginated/filtered lists पर
`placeholderData: keepPreviousData` — flicker **और** CLS दोनों ख़त्म। **Memoized Redux selectors** — बिना
memoize वाले selector से कभी नया object/array मत लौटाओ। **Debounce उस सबसे ऊपरी layer पर करो जहाँ समस्या
मौजूद है।**

**Tier 5 — महसूस होने वाली performance ठीक करो।** जहाँ layout पता है वहाँ **skeletons, spinners नहीं**।
Images पर **explicit dimensions** + `aspect-ratio` → शून्य CLS। Fold के नीचे `loading="lazy"` +
`decoding="async"`, **LCP image पर नहीं**। `srcset`/`sizes`, AVIF/WebP। Input से होड़ करते बड़े,
ग़ैर-ज़रूरी re-renders के लिए **`useTransition`**। पुराने content को **धुँधला करो, unmount मत करो**।

**Tier 6 — Memoize (सबसे आख़िर में, और सिर्फ़ वही जो नापा है)।** `React.memo` उन components पर जो **कई
बार** render होते हैं और जिनका render **महँगा** है। उन memoized components को जाने वाले **हर** handler पर
`useCallback` — वरना `memo` बेकार से भी बदतर है। `useMemo` **सिर्फ़**: सच में महँगी गणना, memoized children
के props, और दूसरे hooks की deps के लिए। **दोबारा profile करो। नापने लायक जीत न हो तो बदलाव वापस लो।**

**Tier 7 — React Compiler पर विचार करो।** वो Tier 6 का ज़्यादातर हिस्सा अपने-आप और सही तरीक़े से कर देता
है। वो Tier 1–5 में से **कुछ भी** ग़ैर-ज़रूरी नहीं बनाता।

---

## The one-sentence summary

**English:** Measure first; ship less JavaScript; render fewer DOM nodes; fix the structure; and only
then, memoize — because a `useMemo` you didn't measure is a `useMemo` that made your app slower.

**हिंदी:** पहले नापो; कम JavaScript भेजो; कम DOM nodes render करो; structure ठीक करो; और **तभी**
memoize करो — क्योंकि जो `useMemo` तुमने नापा नहीं, उसने तुम्हारी app को धीमा ही किया है।

---

## Further reading in this repo

- `docs/04-design-patterns.md` — the `children` bail-out, compound components, HOC remount bug, portals.
- `docs/06-state-management.md` — server vs client state, why the cart is in Redux and the products are
  not, React Query's cache.
- `src/hooks/useWhyDidYouUpdate.ts` — the debugging hook, and the fix-order that matters.
- `src/hooks/useRenderCount.ts` — the crudest, most useful instrument.
- `vite.config.ts` — vendor chunking.
