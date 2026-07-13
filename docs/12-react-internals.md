# 12 — React Internals

> **Why this file exists.** Anyone can list the hooks. What separates a senior candidate is being
> able to explain *why the API is shaped the way it is* — why hooks cannot be conditional, why
> render must be pure, why `key={index}` breaks, what "concurrent" actually means. Every one of
> those answers is a fact about React's internal machinery. This file is that machinery.
>
> **यह फ़ाइल क्यों है।** Hooks की list तो कोई भी गिना देगा। Senior candidate वो है जो बता सके कि
> *API का shape ऐसा क्यों है* — hooks conditional क्यों नहीं हो सकते, render pure क्यों होना ज़रूरी है,
> `key={index}` क्यों टूटता है, "concurrent" का असल मतलब क्या है। इन सबका जवाब React की अंदरूनी machinery
> में है। यह file वही machinery है।
>
> **Be honest about accuracy.** React's internals are implementation details, not a public contract.
> Everything below is accurate for **React 19** (this project is on `react@^19.2`), but the point of
> knowing it is to reason about the API, not to depend on it.

---

## Table of Contents

1. [JSX → `createElement` → element objects](#1-jsx--createelement--element-objects)
2. [The Virtual DOM — and the honest correction](#2-the-virtual-dom--and-the-honest-correction)
3. [Reconciliation and the diffing heuristics](#3-reconciliation-and-the-diffing-heuristics)
4. [Keys — and what actually breaks with `key={index}`](#4-keys--and-what-actually-breaks-with-keyindex)
5. [Fiber](#5-fiber)
6. [Render phase vs commit phase — and why render must be pure](#6-render-phase-vs-commit-phase--and-why-render-must-be-pure)
7. [How hooks are actually stored](#7-how-hooks-are-actually-stored)
8. [Batching, and `flushSync`](#8-batching-and-flushsync)
9. [Concurrent rendering: lanes, interruption, tearing](#9-concurrent-rendering-lanes-interruption-tearing)
10. [Suspense: the throw-a-promise mechanism](#10-suspense-the-throw-a-promise-mechanism)
11. [The React Compiler](#11-the-react-compiler)
12. [SSR, hydration, RSC](#12-ssr-hydration-rsc)

---

## 1. JSX → `createElement` → element objects

### 🇬🇧 English

JSX is not part of JavaScript. It is syntax that a compiler (Babel, SWC, esbuild — in this project,
`@vitejs/plugin-react`) transforms into ordinary function calls before the browser ever sees it.

With the **classic transform**, `<Button variant="primary">Buy</Button>` became
`React.createElement(Button, { variant: 'primary' }, 'Buy')` — which is why every file had to
`import React from 'react'` even when it never mentioned `React`.

With the **automatic JSX transform** (React 17+, and what this project uses — see
`"jsx": "react-jsx"` in `tsconfig.app.json`), the compiler instead emits
`import { jsx as _jsx } from 'react/jsx-runtime'` and calls `_jsx(Button, { variant: 'primary', children: 'Buy' })`.
Hence: **no more `import React` at the top of every file.** That is the entire user-visible change,
and it is a common "what's new in React 17" question.

Either way, the *output* is the same thing: a **plain JavaScript object**. That object is a **React
element**. Nothing more.

### 🇮🇳 हिंदी

JSX JavaScript का हिस्सा है ही नहीं। यह एक syntax है जिसे compiler (Babel, SWC, esbuild — इस project में
`@vitejs/plugin-react`) browser तक पहुँचने से *पहले* ही साधारण function calls में बदल देता है।

**Classic transform** में `<Button variant="primary">Buy</Button>` बन जाता था
`React.createElement(Button, { variant: 'primary' }, 'Buy')` — इसीलिए हर file में `import React from 'react'`
लिखना पड़ता था, चाहे उस file में `React` कहीं इस्तेमाल ही न हुआ हो।

**Automatic JSX transform** (React 17+, और यही यह project इस्तेमाल करता है — `tsconfig.app.json` में
`"jsx": "react-jsx"` देखिए) में compiler `react/jsx-runtime` से `jsx` function import करता है और सीधे
`_jsx(Button, { variant: 'primary', children: 'Buy' })` call करता है। नतीजा: **हर file में `import React`
लिखने की ज़रूरत ख़त्म।** यही उस बदलाव का पूरा user-visible असर है — और "React 17 में नया क्या था" का
सबसे आम जवाब।

दोनों ही सूरत में *output* एक ही चीज़ है: एक **साधारण JavaScript object**। उसी object को **React element**
कहते हैं। बस, इससे ज़्यादा कुछ नहीं।

```tsx
// You write:
const el = <ProductCard product={lamp} onAdd={handleAdd} />;

// The compiler emits (automatic transform):
import { jsx as _jsx } from 'react/jsx-runtime';
const el = _jsx(ProductCard, { product: lamp, onAdd: handleAdd });

// And `el` at runtime is literally this object:
{
  $$typeof: Symbol(react.transitional.element),  // a Symbol — see the security note below
  type: ProductCard,                             // the FUNCTION itself (or 'div' for a host element)
  key: null,
  props: { product: lamp, onAdd: handleAdd },
  // (plus internal fields: _owner, _store, ref in older versions)
}
```

Read that object again. **It is inert.** It is a *description*. Calling
`<ProductCard product={lamp} />` does **not** call `ProductCard`. It creates an object that says
"when you get around to it, render `ProductCard` with these props." React decides *whether* and
*when* to actually call it. That indirection is the foundation of everything else in this document
— it is what lets React batch, pause, prioritise, and discard work.

### Element vs Component vs Instance — a real interview question

| Term | What it is |
|---|---|
| **Component** | The **function** (or class). `function ProductCard(props) { … }`. A blueprint. Written once. |
| **Element** | The **plain object** produced by JSX. `{ type: ProductCard, props: {…} }`. A description of what you want on screen at one moment. Immutable, cheap, created and thrown away constantly. |
| **Instance** | The **live thing React keeps in memory** — for a function component, that is the **Fiber node**, which holds the hook list, the effects, and the reference to the real DOM node. React creates and manages these; you never touch them directly. (For a class component, it is also the `this` object.) |

```tsx
const Component = ProductCard;                  // the component  — a function
const element   = <ProductCard product={p} />;  // an element     — a plain object
// the instance is the Fiber node React creates when it actually mounts this element.
// You never hold a reference to it. `useRef` gives you a handle on the DOM node, not the Fiber.
```

**Why `$$typeof` is a Symbol** (a nice bonus fact): it is an **XSS defence**. If a server were
tricked into returning a user-controlled JSON blob shaped like a React element (`{type: 'div',
props: {dangerouslySetInnerHTML: …}}`), React would refuse to render it, because `JSON.parse` cannot
produce a `Symbol` and so `$$typeof` would not match. Symbols are not serialisable — that is the
whole trick.

---

## 2. The Virtual DOM — and the honest correction

### 🇬🇧 English

The Virtual DOM (VDOM) is **a tree of those plain JavaScript element objects**, held in memory,
describing what the UI should look like. That is all it is. There is no magic layer. It is objects.

When state changes, React builds a **new** VDOM tree by calling your components again, compares it
against the previous tree (**reconciliation** — §3), computes the minimal set of real DOM operations
needed to get from A to B, and applies them in one batch during the **commit phase**.

**Now the correction that wins interviews.** The usual answer — *"the VDOM is faster than the DOM"*
— is **wrong**, and interviewers love a candidate who says so.

- Hand-written, surgical, imperative DOM code is **always faster** than React. It has to be: React
  does everything that code does, *plus* it builds two object trees and diffs them first. You cannot
  beat direct manipulation by adding work in front of it.
- **The DOM is not slow.** `document.createElement` is fast. What is slow is **layout, style
  recalculation, and paint** — and what is catastrophic is **layout thrashing** (interleaving reads
  and writes so the browser is forced to recompute layout synchronously, over and over, in a loop).

So what is the VDOM actually *for*?

> **It is a mechanism for making DECLARATIVE code have acceptable performance.**

You get to write `render(state)` — a pure function from state to UI, with no manual DOM surgery
anywhere — and the VDOM is the machinery that stops that convenience from being ruinously slow. It
batches all your updates into one commit, and it mutates only the nodes that actually changed instead
of blowing away and rebuilding the subtree.

The trade is: **a bit of computation (diffing objects, which is cheap) in exchange for avoiding a lot
of layout thrash (which is expensive) — and, far more valuably, in exchange for never writing
imperative DOM code again.**

The correct one-liner: **"React is fast enough, and declarative. That is the deal."**

### 🇮🇳 हिंदी

Virtual DOM (VDOM) असल में **उन्हीं plain JavaScript element objects का एक tree** है, जो memory में रहता
है और बताता है कि UI कैसा दिखना चाहिए। बस इतना ही। कोई जादुई layer नहीं है। बस objects हैं।

State बदलने पर React आपके components को दोबारा call करके एक **नया** VDOM tree बनाता है, उसे पुराने tree से
compare करता है (**reconciliation** — §3), हिसाब लगाता है कि A से B तक पहुँचने के लिए कम से कम कौन-से असली
DOM operations चाहिए, और उन्हें **commit phase** में एक साथ लगा देता है।

**अब वो सुधार जो interview जिताता है।** जो आम जवाब दिया जाता है — *"VDOM DOM से तेज़ है"* — वो **ग़लत है**।
और interviewer को वो candidate बहुत पसंद आता है जो यह ख़ुद कहे।

- हाथ से लिखा हुआ, सटीक, imperative DOM code React से **हमेशा तेज़** होगा। होना ही है — क्योंकि React वही
  सब करता है जो वो code करता है, *ऊपर से* दो object trees बनाता है और उन्हें diff भी करता है। आप किसी चीज़
  के आगे और काम जोड़कर उससे तेज़ नहीं हो सकते।
- **DOM धीमा नहीं है।** `document.createElement` तेज़ है। धीमा है **layout, style recalculation, और paint**
  — और सबसे भयानक है **layout thrashing** (read और write को आपस में मिला देना, जिससे browser बार-बार
  synchronously layout recompute करने पर मजबूर हो जाए)।

तो फिर VDOM असल में है किसलिए?

> **वो एक mechanism है जो DECLARATIVE code की performance को स्वीकार्य बनाए रखता है।**

आपको `render(state)` लिखने की आज़ादी मिलती है — state से UI तक एक pure function, कहीं कोई manual DOM
surgery नहीं — और VDOM वो machinery है जो इस सुविधा को तबाही से बचाती है। वो आपकी सारी updates को एक commit
में batch करती है, और पूरे subtree को उजाड़कर दोबारा बनाने के बजाय सिर्फ़ उन्हीं nodes को छूती है जो सच में
बदले हैं।

सौदा यह है: **थोड़ी सी computation (objects को diff करना, जो सस्ता है) के बदले बहुत सारा layout thrash बच
जाना (जो महँगा है) — और उससे कहीं ज़्यादा क़ीमती: अब कभी imperative DOM code नहीं लिखना पड़ेगा।**

सही one-liner: **"React काफ़ी तेज़ है, और declarative है। सौदा यही है।"**

### The follow-up: "Then why is Svelte/SolidJS faster?"

Because they **remove the diff entirely**. Svelte compiles your template into imperative DOM
instructions at build time; Solid uses fine-grained signals so a state change updates *exactly the
one text node* that depends on it, with no component re-render and no tree diff at all. They pay a
compile-time / reactive-graph cost instead of a runtime-diff cost.

React's counter-argument is that the VDOM is what makes **time-slicing, priorities and interruption**
possible (§9): because React holds a complete description of the *next* UI as inert data, it can
build half of it, throw it away, and start again — which is exactly what a concurrent renderer needs.
A directly-mutating renderer has already touched the DOM and cannot take it back.

---

## 3. Reconciliation and the diffing heuristics

### 🇬🇧 English

A general tree-diff algorithm is **O(n³)**. For 1,000 nodes that is a billion operations — completely
unusable. React gets to **O(n)** by making **two assumptions** and accepting that they are heuristics,
not truths:

1. **Two elements of different types produce different trees.**
2. **The developer can hint at which children are stable across renders, via a `key` prop.**

Everything about React's reconciliation follows from those two lines. Learn them verbatim; they are
straight out of the docs and interviewers know them.

### 🇮🇳 हिंदी

एक आम tree-diff algorithm **O(n³)** होता है। 1,000 nodes के लिए यानी एक अरब operations — बिल्कुल
बेकार। React **O(n)** पर इसलिए पहुँच पाता है क्योंकि वो **दो मान्यताएँ** (assumptions) बना लेता है, और
खुलकर मानता है कि ये heuristics हैं, अटल सच नहीं:

1. **अलग type के दो elements अलग trees बनाएँगे।**
2. **Developer `key` prop से बता सकता है कि renders के बीच कौन-से children stable हैं।**

React का पूरा reconciliation इन्हीं दो lines से निकलता है। इन्हें शब्दशः याद कर लीजिए — ये सीधे docs से
हैं और interviewers को पता होता है।

### The algorithm, case by case

React walks the old tree and the new tree **in parallel, at the same position**, and asks:

**Case A — different element `type` at the same position → tear it all down.**

```tsx
// Render 1                    Render 2
<div>                          <span>
  <ExpensiveCounter />           <ExpensiveCounter />
</div>                         </span>
```

React does **not** try to be clever. `div !== span`, so it **unmounts the entire old subtree**
(running every cleanup and `componentWillUnmount` in it) and **mounts a completely fresh one**. The
`ExpensiveCounter` inside is destroyed and recreated. **Its state is gone**, even though it is
"obviously the same component". Same rule applies to `<Foo />` → `<Bar />`, and to any change from a
host element to a component or vice versa.

**Case B — same `type` → keep the DOM node, update the props in place.**

```tsx
<div className="before" title="x" />
<div className="after"  title="x" />
// React keeps the SAME DOM node. It sets className="after". It does NOT touch `title` (unchanged).
// Then it recurses into the children.
```

For a component of the same type, React keeps the Fiber (and therefore the hook state — §7) and
re-runs the function with the new props.

**Case C — children lists → matched by `key`, or by index if there is no key.**

This is where it gets interesting, and it is §4.

### The consequence people trip on: same JSX, different position

```tsx
// ❌ The counter RESETS whenever `isFancy` flips.
function App({ isFancy }: { isFancy: boolean }) {
  return isFancy
    ? <div className="fancy"><Counter /></div>
    : <section><Counter /></section>;
  // Position 0 in the tree is a `div` in one branch and a `section` in the other.
  // Rule 1: different type → destroy the subtree. The Counter's state dies with it.
}

// ✅ Same type at the same position → the Counter's state survives.
function App({ isFancy }: { isFancy: boolean }) {
  return <div className={isFancy ? 'fancy' : ''}><Counter /></div>;
}
```

And the deliberate use of the same rule — **`key` to force a remount**:

```tsx
// A form that must RESET when the user switches product. Without the key, React sees the same
// <ReviewForm> at the same position, keeps the Fiber, keeps the hook state, and the user's
// half-typed review for the last product is still sitting in the textarea.
<ReviewForm key={productId} productId={productId} />
// Changing the key changes the identity. React unmounts the old one and mounts a fresh one,
// with fresh state. This is the idiomatic "reset state when a prop changes" answer — far
// better than `useEffect(() => setDraft(''), [productId])`, which renders once with stale
// state before correcting itself.
```

---

## 4. Keys — and what actually breaks with `key={index}`

### 🇬🇧 English

When React diffs a list, it needs to answer: *"is the third item in the new list the same thing as
the third item in the old list?"* Without help, it can only compare **by position**. With a `key`, it
compares **by identity**.

**A key is not a hint for performance. A key is an identity claim.** When you write
`key={product.id}`, you are telling React: *"this Fiber, with its hook state and its DOM node, belongs
to product 5. If product 5 moves, move this Fiber with it. If product 5 disappears, unmount this
Fiber."* React trusts you completely.

`key={index}` makes a **different** claim: *"this Fiber belongs to **position 3**."* Which means: if
the list reorders, the Fiber stays put and **only the props change** — so the state that lives in
that Fiber (input values, `useState`, focus, CSS animations, uncontrolled DOM state) **stays with the
position and attaches to the wrong row.**

### 🇮🇳 हिंदी

जब React किसी list को diff करता है, तो उसे यह तय करना होता है: *"नई list का तीसरा item क्या वही चीज़ है जो
पुरानी list का तीसरा item थी?"* बिना मदद के वो सिर्फ़ **position से** तुलना कर सकता है। `key` देने पर वो
**identity से** तुलना करता है।

**Key performance का hint नहीं है। Key एक identity का दावा है।** जब आप `key={product.id}` लिखते हैं, तो आप
React से कह रहे हैं: *"यह Fiber — अपने hook state और अपने DOM node समेत — product 5 का है। product 5 खिसके,
तो इस Fiber को भी साथ खिसका देना। product 5 ग़ायब हो, तो इस Fiber को unmount कर देना।"* React आप पर पूरा
भरोसा कर लेता है।

`key={index}` एक **अलग** दावा करता है: *"यह Fiber **position 3** का है।"* मतलब: list reorder हुई तो Fiber
वहीं जमा रहेगा और **सिर्फ़ props बदलेंगे** — यानी उस Fiber में जो state बैठी है (input की value, `useState`,
focus, CSS animation, uncontrolled DOM state) वो **position के साथ चिपकी रहेगी और ग़लत row पर जा लगेगी।**

### The demo that makes it click

```tsx
function CartWithIndexKeys() {
  const [lines, setLines] = useState([
    { id: 'a', title: 'Lamp' },
    { id: 'b', title: 'Chair' },
    { id: 'c', title: 'Mug' },
  ]);

  return (
    <ul>
      {lines.map((line, index) => (
        // ❌ key={index}
        <li key={index}>
          {line.title}
          {/* An UNCONTROLLED input. Its value lives in the DOM node, which lives on the Fiber. */}
          <input type="text" placeholder="Gift note…" />
          <button onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}>
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}
```

**Type "For Mum" into the note next to Lamp. Now delete Lamp.**

What you expect: Lamp and its note disappear. Chair and Mug remain, with empty notes.

What actually happens:

| | before | after (React's view) |
|---|---|---|
| key=0 | Lamp — note "For Mum" | Chair — **note "For Mum"** 😱 |
| key=1 | Chair — note "" | Mug — note "" |
| key=2 | Mug — note "" | *(removed)* |

React looks at key `0`. It existed before, it exists now → **same element, just update the props.**
The `<li>` and its `<input>` DOM node are **reused**. The `title` prop changes from "Lamp" to
"Chair". But the input's value is **not a React prop** — it lives in the DOM node React just reused.
So the note you typed for the Lamp is now sitting next to the Chair. React removed key `2` (the
*last* one), not the item you clicked. **You deleted Lamp and React deleted Mug**, then relabelled
everything.

**The fix is one character:**

```tsx
<li key={line.id}>   {/* ✅ stable, unique identity */}
```

Now React sees key `'a'` is gone → it **unmounts that Fiber**, destroying its DOM node and the note
with it. Keys `'b'` and `'c'` still exist → their Fibers, their DOM nodes, and their input values move
with them. Correct.

This is why `src/features/cart/pages/CartPage.tsx` and `src/features/cart/components/CartLineItem.tsx`
key on `line.productId`, and `src/features/products/components/ProductGrid.tsx` keys on `product.id`.

### The rules

- **Keys must be stable** — the same item gets the same key on every render. `key={Math.random()}` or
  `key={crypto.randomUUID()}` is the worst possible option: it unmounts and remounts **every item on
  every render**, destroying all state and all DOM nodes. It looks like it "works" and it is a
  catastrophic performance bug.
- **Keys must be unique among siblings** — not globally. Two different lists can both use key `1`.
- **Keys must come from your data**, not from the render. If your data genuinely has no id, generate
  one **when you create the item** and store it *in the data*.
- **`key={index}` is fine if and only if** the list is (a) never reordered, (b) never filtered,
  (c) items are never inserted or removed except at the end, **and** (d) the items are stateless.
  A static list of footer links, for example. If you cannot guarantee all four, do not use it.
- Keys are **not** passed to the component. `props.key` is `undefined`. If you need the value, pass
  it again: `<Row key={id} id={id} />`.

---

## 5. Fiber

### 🇬🇧 English

**Fiber** (React 16+) is the rewrite of React's core reconciler. Two things to know:

**1. A Fiber is a unit of work.** It is a plain JavaScript object representing one node in the tree —
one component instance, one host element. It holds:

- `type` — the function/class, or `'div'`
- `stateNode` — the actual DOM node, or the class instance
- `pendingProps` / `memoizedProps` — the incoming props, and the props from the last committed render
- `memoizedState` — **for a function component, the head of the linked list of hooks** (§7)
- `child`, `sibling`, `return` — the tree links (see below)
- `alternate` — a pointer to this Fiber's counterpart in the *other* tree (see double buffering)
- `flags` (formerly `effectTag`) — what needs to happen at commit: `Placement`, `Update`, `Deletion`,
  `Passive` (an effect to run) …
- `lanes` — the priority of the pending work on this Fiber (§9)

**2. The tree is a linked list, not an array of children.** Each Fiber points to its **first child**,
its **next sibling**, and its **parent** (`return`). That is deliberate: a linked list can be walked
**iteratively**, with an explicit cursor, so React can **stop in the middle, save the cursor, and
resume later**.

The old (pre-Fiber) "stack reconciler" used **recursion**. Recursion cannot be paused — the work is
on the JavaScript call stack, and you cannot save and restore a call stack. So rendering a large tree
was one uninterruptible synchronous block, and if it took 300ms, the page was frozen for 300ms:
clicks, keystrokes, and animation frames all queued up behind it. **Fiber replaced the call stack
with a data structure React controls**, which is exactly what made **interruptible, prioritised
rendering** possible. That is the one-sentence answer to "what did Fiber enable?"

### 🇮🇳 हिंदी

**Fiber** (React 16+) React के core reconciler का नया लिखा हुआ रूप है। दो बातें जान लीजिए:

**1. Fiber एक unit of work है।** यह एक साधारण JavaScript object है जो tree के एक node को represent करता है
— एक component instance, या एक host element। इसमें रहता है:

- `type` — function/class, या `'div'`
- `stateNode` — असली DOM node, या class instance
- `pendingProps` / `memoizedProps` — आने वाले props, और पिछले committed render के props
- `memoizedState` — **function component के लिए, hooks की linked list का सिरा** (§7)
- `child`, `sibling`, `return` — tree के links
- `alternate` — दूसरे tree में इसी Fiber का जोड़ीदार (double buffering — नीचे देखिए)
- `flags` — commit पर क्या करना है: `Placement`, `Update`, `Deletion`, `Passive`…
- `lanes` — इस Fiber पर pending काम की priority (§9)

**2. Tree एक linked list है, children का array नहीं।** हर Fiber अपने **पहले child**, अपने **अगले sibling**,
और अपने **parent** (`return`) को point करता है। यह जानबूझकर है: linked list को **iteratively** — एक साफ़
cursor के साथ — चला जा सकता है, तो React **बीच में रुक सकता है, cursor बचा सकता है, और बाद में फिर से शुरू
कर सकता है।**

पुराना (Fiber से पहले का) "stack reconciler" **recursion** इस्तेमाल करता था। Recursion को रोका नहीं जा सकता
— काम JavaScript के call stack पर होता है, और call stack को save करके बाद में restore नहीं किया जा सकता।
इसलिए एक बड़े tree का render एक ही न-रुकने वाला synchronous block था; अगर उसमें 300ms लगे तो पूरा page
300ms के लिए जम गया — clicks, keystrokes, animations, सब उसके पीछे queue में खड़े रह गए।

**Fiber ने call stack की जगह एक ऐसी data structure रख दी जिसका control React के हाथ में है** — और यही वो
चीज़ है जिसने **interruptible, prioritised rendering** को मुमकिन बनाया। "Fiber ने क्या enable किया?" का
एक-वाक्य जवाब यही है।

### Double buffering: `current` and `workInProgress`

React holds **two** Fiber trees at once:

- **`current`** — what is on the screen right now. Committed. Sacred.
- **`workInProgress`** — the tree being built for the next render.

Each Fiber's `alternate` pointer links it to its twin in the other tree, and React **reuses** these
objects across renders instead of allocating fresh ones (that is the "buffering" — it is the same
technique as a graphics double-buffer).

React builds `workInProgress` off-screen. Because the user is not looking at it, React is free to
**pause it, abandon it entirely, or restart it from scratch** with no visible consequence. When the
tree is complete and committed, React simply **flips the pointer**: `workInProgress` *becomes*
`current`, in one atomic step. The user never sees a half-built UI.

**This is the mechanism behind everything in §6 and §9.** It is also *why* your render function must
be pure: React may call it, throw the result away, and call it again.

---

## 6. Render phase vs commit phase — and why render must be pure

### 🇬🇧 English

React's work splits into two phases with completely different rules.

**RENDER PHASE ("what should the UI look like?")**

- React calls your component functions and builds the `workInProgress` tree.
- It is **pure**: no DOM is touched, nothing is visible to the user.
- It is **interruptible**: React can **pause** it (to let a high-priority input through), **abandon**
  it (the state it was building for is already stale), or **restart** it from the beginning.
- It may be run **more than once** for a single visible update.
- Runs: the component body, `useState` initialisers, `useMemo` callbacks, `useReducer` reducers,
  `getDerivedStateFromProps`, `shouldComponentUpdate`.

**COMMIT PHASE ("make it so")**

- React applies the computed mutations to the real DOM.
- It is **synchronous and uninterruptible**. It must be — a half-applied DOM mutation is a broken
  screen.
- Runs: `useLayoutEffect` (synchronously, **before the browser paints**), the DOM mutations
  themselves, `componentDidMount`/`DidUpdate`, ref attachment, and then — **after paint**, on a
  separate scheduler pass — `useEffect`.

**Therefore: your render must be pure.** Not as a style preference. As a **correctness requirement**,
because React reserves the right to call it twice and discard one of the results.

A pure render means: given the same props, state and context, it returns the same JSX and **does
nothing else**. No mutating props. No mutating existing state or refs. No `fetch`. No
`localStorage.setItem`. No `Math.random()` / `Date.now()` used to build output you then depend on. No
`array.sort()` on a prop (see `docs/11-javascript-essentials.md` §8).

### 🇮🇳 हिंदी

React का काम दो phases में बँटा है, और दोनों के नियम बिल्कुल अलग हैं।

**RENDER PHASE ("UI कैसा दिखना चाहिए?")**

- React आपके component functions को call करता है और `workInProgress` tree बनाता है।
- यह **pure** है: DOM को हाथ नहीं लगाया जाता, user को कुछ दिखता नहीं।
- यह **interruptible** है: React इसे **रोक** सकता है (ताकि कोई ज़रूरी input पहले निपट जाए), पूरी तरह
  **छोड़** सकता है, या शुरू से **दोबारा** चला सकता है।
- एक ही दिखने वाले update के लिए यह **एक से ज़्यादा बार** चल सकता है।
- इसमें चलता है: component body, `useState` initialiser, `useMemo` callback, `useReducer` reducer।

**COMMIT PHASE ("अब कर डालो")**

- React हिसाब लगाई हुई mutations को असली DOM पर लगा देता है।
- यह **synchronous और न-रुकने वाला** है। होना ही चाहिए — आधी लगी हुई DOM mutation यानी टूटी हुई screen।
- इसमें चलता है: `useLayoutEffect` (synchronously, **paint से पहले**), असली DOM mutations, ref attachment,
  और फिर — **paint के बाद**, अलग scheduler pass पर — `useEffect`।

**इसलिए: आपका render pure होना ही चाहिए।** यह style की पसंद नहीं है। यह **correctness की शर्त** है —
क्योंकि React को हक़ है कि वो आपके component को दो बार call करे और एक नतीजा फेंक दे।

Pure render का मतलब: वही props, state, context दो — वही JSX मिले, और **और कुछ न हो**। Props mutate मत करो।
मौजूदा state या ref mutate मत करो। `fetch` मत करो। `localStorage.setItem` मत करो। ऐसा `Math.random()` /
`Date.now()` मत करो जिसके नतीजे पर आप निर्भर हों। किसी prop पर `array.sort()` मत चलाओ।

### 🔥 This is exactly why StrictMode double-invokes your render

In development, `<StrictMode>` deliberately calls your component function **twice** on every render,
and calls your `useState`/`useMemo`/`useReducer` initialisers twice, and mounts→unmounts→remounts
every component once (so every effect runs, cleans up, and runs again).

**It is not a bug. It is a linter that runs at runtime.** React is simulating what a concurrent
renderer is *allowed* to do to you, so that impure code fails **loudly in dev** instead of subtly in
production.

```tsx
// ❌ IMPURE — and StrictMode will make it obvious
let renderCount = 0;                      // module-level mutable state 🔴

function Broken({ items }: { items: Item[] }) {
  renderCount++;                          // 🔴 side effect during render
  items.sort((a, b) => a.price - b.price); // 🔴 MUTATES a prop, during render
  const id = Math.random();                // 🔴 different on every render → key churn, hydration
                                           //    mismatch, and a "new" prop every time
  return <List id={id} items={items} />;
}

// ✅ PURE
function Fixed({ items }: { items: Item[] }) {
  const id = useId();                                             // stable, SSR-safe
  const sorted = useMemo(() => items.toSorted((a, b) => a.price - b.price), [items]);
  //                            ^^^^^^^^ returns a NEW array; the prop is untouched
  return <List id={id} items={sorted} />;
}
```

**The double-mount is the more useful half.** It catches every missing cleanup:

```tsx
// ❌ Under StrictMode you get TWO intervals, and the count jumps by 2 each second.
//    That is the bug telling you: "in production, this leaks every time the user navigates
//    back to this page."
useEffect(() => {
  setInterval(() => setCount((c) => c + 1), 1000);
}, []);

// ✅ Cleanup makes the effect IDEMPOTENT: mount → cleanup → mount leaves you in the same
//    state as a single mount. That is the actual contract.
useEffect(() => {
  const id = setInterval(() => setCount((c) => c + 1), 1000);
  return () => clearInterval(id);
}, []);
```

**"Why does my `useEffect` run twice?"** — because you are in `<StrictMode>` in development. It does
**not** happen in production builds. It is showing you that your effect is not resilient to being
re-run, which it must be, because React 18+ reserves the right to unmount and remount a component
(preserving its state) for features like `<Offscreen>`. **Do not "fix" it with a ref guard.** Fix the
missing cleanup. If your effect is genuinely not idempotent (a POST that charges a card), it should
not be in an effect at all — it should be in an event handler.

---

## 7. How hooks are actually stored

> **This is the single best "do you actually understand React" question, and the answer is one
> sentence: hooks are a linked list on the Fiber, read in call order.**

### 🇬🇧 English

There is no magic. `useState` does not know its own name, its variable, or its position in your
source code. All it knows is: *"I am the next `useState` call for the component currently being
rendered."*

Here is the machinery:

1. Before calling your component function, React sets a module-level "currently rendering fiber"
   pointer and resets a cursor to the **head of that Fiber's hook list** (`fiber.memoizedState`).
2. **On mount**, each hook call **appends** a new hook object to the list:
   `{ memoizedState, queue, next }`, linked via `next`.
3. **On update**, each hook call **advances the cursor by one** and reads whatever hook object is
   there. It matches your `useState` to a stored hook **purely by position in the call sequence.**

So the association between "the third `useState` in my function" and "the third node in the linked
list" is **entirely positional**. It is index-based, not name-based. React never sees your variable
names — they are erased by the time the code runs.

### 🇮🇳 हिंदी

कोई जादू नहीं है। `useState` को न अपना नाम पता है, न आपके variable का, न source code में अपनी जगह का। उसे
सिर्फ़ इतना पता है: *"अभी जो component render हो रहा है, उसके लिए मैं अगला `useState` call हूँ।"*

Machinery यह है:

1. आपके component function को call करने से पहले, React एक module-level "अभी यह fiber render हो रहा है"
   pointer set करता है और एक cursor को **उस Fiber की hook list के सिरे** (`fiber.memoizedState`) पर रख देता
   है।
2. **Mount पर**, हर hook call list में एक नया hook object **जोड़ देता है**:
   `{ memoizedState, queue, next }` — `next` से जुड़ा हुआ।
3. **Update पर**, हर hook call **cursor को एक क़दम आगे बढ़ाता है** और वहाँ जो hook object पड़ा है उसे पढ़
   लेता है। यानी आपके `useState` का stored hook से match **पूरी तरह position के हिसाब से** होता है।

तो "मेरे function का तीसरा `useState`" और "linked list का तीसरा node" — इनका रिश्ता **सिर्फ़ position का**
है। Index-based, name-based नहीं। React को आपके variable names दिखते ही नहीं — code चलने तक वो मिट चुके
होते हैं।

**और यही वजह है कि hooks conditional नहीं हो सकते। बस यही, कोई और वजह नहीं।**

### A 30-line implementation that shows the whole idea

```ts
// A drastically simplified model of React's hook dispatcher. The real one is in
// react-reconciler/src/ReactFiberHooks.js, but the SHAPE is exactly this.

interface Hook {
  memoizedState: unknown;   // for useState: the value. for useEffect: {deps, destroy}. etc.
  next: Hook | null;        // ← THE LINKED LIST
}

let currentlyRenderingFiber: Fiber | null = null;
let workInProgressHook: Hook | null = null;
let isMount = true;

function renderComponent(fiber: Fiber, Component: Function, props: object) {
  currentlyRenderingFiber = fiber;
  workInProgressHook = null;              // reset the CURSOR to the head, every render
  isMount = fiber.memoizedState === null;

  const children = Component(props);      // ← your component runs; each hook call walks the list

  currentlyRenderingFiber = null;
  return children;
}

/** Get the hook object for THIS call — by position, and only by position. */
function nextHook(): Hook {
  if (isMount) {
    const hook: Hook = { memoizedState: undefined, next: null };
    if (workInProgressHook === null) {
      currentlyRenderingFiber!.memoizedState = hook;   // the FIRST hook — the list head
    } else {
      workInProgressHook.next = hook;                  // append
    }
    workInProgressHook = hook;
  } else {
    // UPDATE: just walk one step down the list. Nothing else. No names. No matching.
    workInProgressHook =
      workInProgressHook === null
        ? (currentlyRenderingFiber!.memoizedState as Hook)   // back to the head
        : workInProgressHook.next!;                          // the next one along
  }
  return workInProgressHook!;
}

function useState<T>(initial: T): [T, (v: T) => void] {
  const hook = nextHook();
  if (isMount) hook.memoizedState = initial;
  const setState = (v: T) => { hook.memoizedState = v; scheduleRerender(); };
  return [hook.memoizedState as T, setState];
}
```

### 🔥 What concretely breaks when you call a hook inside an `if`

```tsx
function BrokenProfile({ userId }: { userId: number | null }) {
  const [name, setName] = useState('');            // hook #1

  if (userId !== null) {
    const [email, setEmail] = useState('');        // 🔴 hook #2 — CONDITIONAL
  }

  const [theme, setTheme] = useState('light');     // hook #3 (or #2?!)
  const [count, setCount] = useState(0);           // hook #4 (or #3?!)
  // …
}
```

**Render 1, `userId = 5`.** The `if` is true. The linked list is built as:

```
head → [1: name='']  →  [2: email='']  →  [3: theme='light']  →  [4: count=0]  → null
```

**Render 2, `userId = null`.** The `if` is now false. React resets the cursor to the head and your
component runs again:

| Your call | Cursor lands on | What you get |
|---|---|---|
| `useState('')` for **name** | node 1 (`name: ''`) | ✅ correct, by luck |
| *(skipped — the `if` is false)* | — | — |
| `useState('light')` for **theme** | node **2** — which is **`email`** | 🔴 `theme` is now `''` |
| `useState(0)` for **count** | node **3** — which is **`theme`** | 🔴 `count` is now `'light'` — **a string** |

Your `count` is the string `'light'`. `count + 1` is `"light1"`. Your `theme` is `''`. And node 4
(`count: 0`) is now **orphaned** — the cursor never reaches it.

**Every hook after the conditional one is shifted by one and reads the wrong slot.** With
`useEffect` in the mix it is worse: the deps arrays are compared against the *wrong previous deps*,
so effects fire when they should not, cleanups run against the wrong subscription, and refs point at
the wrong DOM nodes. React 19 does detect the count changing and throws
`Rendered fewer hooks than expected`, but by then you have already reasoned about it wrong.

**The Rules of Hooks are not arbitrary:**

- ✅ Call hooks at the **top level** of a component or a custom hook — never inside `if`, `for`,
  `while`, `switch`, `try/catch`, a nested function, or after an early `return`.
- ✅ **Same hooks, same order, every single render.** That is the actual invariant. Everything else
  is a consequence.
- ✅ Custom hooks are fine, because their hooks are inlined into the caller's sequence — as long as
  the *custom hook itself* is called unconditionally.

**The fixes:**

```tsx
// ✅ Fix 1 — always call the hook; make the VALUE conditional, not the CALL.
const [email, setEmail] = useState('');
const showEmail = userId !== null;
// …
{showEmail && <EmailField value={email} onChange={setEmail} />}

// ✅ Fix 2 — split the component. This is usually the RIGHT answer, not a workaround:
//    the conditional branch has genuinely different state, so it is genuinely a different
//    component. And when `userId` goes null, the child unmounts and its state is correctly
//    destroyed — which is what you wanted anyway.
function Profile({ userId }: { userId: number | null }) {
  const [name, setName] = useState('');
  return (
    <>
      <NameField value={name} onChange={setName} />
      {userId !== null && <EmailSection userId={userId} />}
    </>
  );
}
function EmailSection({ userId }: { userId: number }) {
  const [email, setEmail] = useState('');   // unconditional in ITS OWN component ✅
  // …
}

// ✅ Fix 3 — an early return is fine ONLY if it is AFTER every hook.
function Guarded({ userId }: { userId: number | null }) {
  const [name, setName] = useState('');
  const { data } = useQuery({ queryKey: ['user', userId], enabled: userId !== null });
  //                                                       ^^^^^^^ this is the pattern:
  //    the hook is ALWAYS called; the hook itself is told to do nothing. React Query,
  //    useEffect (`if (!id) return;` inside), and IntersectionObserver all support this.
  if (userId === null) return <Empty />;   // ✅ every hook has already been called
  return <div>{data?.name}</div>;
}
```

`src/hooks/useIntersectionObserver.ts` in this project uses fix 3's shape — the hook is always
called, and it bails out *inside* the effect if the ref is not attached yet.

---

## 8. Batching, and `flushSync`

### 🇬🇧 English

**Batching** means React collects multiple state updates and performs **one** re-render for all of
them, instead of one render per `setState`. It is why `setA(1); setB(2)` renders once, not twice.

**React 17 and earlier batched only inside React's own synthetic event handlers.** Anything outside
that boundary — a promise `.then`, a `setTimeout`, a native `addEventListener`, a `requestAnimationFrame`
— was **not** batched, and every `setState` triggered its own synchronous render. This produced a real
class of bugs: an intermediate render where `loading` was already `false` but `data` was still `null`.

**React 18 introduced automatic batching everywhere.** The mechanism changed: updates are now
scheduled through the concurrent scheduler and flushed at the end of the tick, so *where* the update
originated no longer matters.

### 🇮🇳 हिंदी

**Batching** का मतलब है — React कई state updates को इकट्ठा करके उन सबके लिए **एक ही** re-render करता है,
हर `setState` पर अलग render नहीं। इसीलिए `setA(1); setB(2)` एक बार render होता है, दो बार नहीं।

**React 17 और उससे पुराने सिर्फ़ अपने synthetic event handlers के अंदर batch करते थे।** उस दायरे के बाहर —
promise `.then`, `setTimeout`, native `addEventListener`, `requestAnimationFrame` — कोई batching नहीं
होती थी, और हर `setState` अपना अलग synchronous render चला देता था। इससे एक असली तरह के bugs पैदा होते थे:
बीच में एक ऐसा render जहाँ `loading` तो `false` हो चुका है पर `data` अभी भी `null` है।

**React 18 ने हर जगह automatic batching ला दी।** Mechanism ही बदल गया: अब updates concurrent scheduler के
ज़रिए schedule होती हैं और tick के आख़िर में flush होती हैं — तो update कहाँ से आई, इससे अब कोई फ़र्क़ नहीं
पड़ता।

```tsx
function handleClick() {
  setLoading(false);
  setProducts(data);
  setError(null);
}
// React 17: 1 render (inside a synthetic handler)   React 18: 1 render

fetch('/api/products').then((data) => {
  setLoading(false);
  setProducts(data);
  setError(null);
});
// React 17: 3 RENDERS 😬   React 18: 1 render ✅

setTimeout(() => { setA(1); setB(2); }, 0);
// React 17: 2 renders   React 18: 1 render ✅

element.addEventListener('click', () => { setA(1); setB(2); });
// React 17: 2 renders   React 18: 1 render ✅
```

### `flushSync` — the escape hatch

`flushSync(fn)` runs `fn`, then **synchronously flushes** every update it scheduled — re-render and
DOM commit both — before `flushSync` returns. You opt out of batching, deliberately.

**You need it exactly when you must read the DOM immediately after a state update**, because the
state change *causes* the DOM change you want to measure or scroll to.

```tsx
import { flushSync } from 'react-dom';

function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const listRef = useRef<HTMLUListElement>(null);

  function send(text: string) {
    // ❌ WITHOUT flushSync: setState is batched, so the DOM has NOT been updated yet when the
    //    next line runs. scrollHeight is the height BEFORE the new message was added, so we
    //    scroll to just short of the bottom. Every single time.
    // setMessages((m) => [...m, { text }]);
    // listRef.current!.scrollTop = listRef.current!.scrollHeight;   // 🔴 one message short

    // ✅ WITH flushSync: React renders and commits the new <li> to the DOM before this call
    //    returns. `scrollHeight` on the next line reflects it.
    flushSync(() => {
      setMessages((m) => [...m, { text }]);
    });
    listRef.current!.scrollTop = listRef.current!.scrollHeight;   // ✅ correct
  }
}
```

**Use it sparingly.** It defeats batching, forces a synchronous render, and is precisely the kind of
blocking work that concurrent React exists to avoid. If you find yourself reaching for it often,
your architecture is fighting React. Legitimate uses: scrolling to a just-rendered element, measuring
a newly-mounted node, and integrating with a non-React library that needs the DOM to be current
before its next imperative call.

**Related — a genuine gotcha:** `useLayoutEffect` runs *before* paint, so it is the *other* correct
place to measure the DOM. Prefer it over `flushSync` when the measurement can happen after the
render rather than in the middle of an event handler. `src/components/ui/useDialogA11y.ts` in this
project uses `useLayoutEffect` for the modal's scroll-lock, because `useEffect` would run after the
paint and the whole page would visibly jump sideways for one frame as the scrollbar disappeared.

---

## 9. Concurrent rendering: lanes, interruption, tearing

### 🇬🇧 English

"Concurrent React" is not a feature you turn on. It is a **rendering model**: React can work on
**multiple versions of the UI at once**, and can **interrupt, prioritise, pause, and abandon** render
work in flight.

Recall the two enabling facts: the Fiber tree is a linked list walked with an explicit cursor (§5),
and the `workInProgress` tree is off-screen (§5), so throwing it away costs nothing visible.

**Lanes.** React 18 replaced the old numeric `expirationTime` priority with **lanes** — a **31-bit
bitmask**, where each bit is one priority "lane". `SyncLane`, `InputContinuousLane`, `DefaultLane`,
`TransitionLane1..16`, `RetryLane`, `IdleLane`, and so on. A bitmask is used because React needs to
ask *set* questions — "are there any pending lanes of higher priority than the one I'm working on?"
— and with a bitmask that is a single `&` and a compare. Every update is tagged with a lane, and
every Fiber carries the union of the lanes with pending work in its subtree, so React can skip whole
branches that have nothing to do at the current priority.

**Interruption.** React renders in a loop (`workLoopConcurrent`), and between every Fiber it checks
`shouldYield()` — "has the browser got something more important to do?" (this is roughly: has my
5ms time slice expired?). If so, React **stops mid-tree, saves the cursor, and yields to the
browser**, which is then free to paint a frame and handle the user's keystroke. React resumes on the
next scheduler tick. If a **higher-priority** update arrived while it was yielded (the user typed),
React **throws away the entire `workInProgress` tree** and starts over at the higher priority. The
discarded work cost nothing visible, because it was never committed.

### 🇮🇳 हिंदी

"Concurrent React" कोई feature नहीं है जिसे आप on करते हैं। यह एक **rendering model** है: React **UI के कई
versions पर एक साथ काम कर सकता है**, और चालू render work को **रोक, priority दे, pause कर, या फेंक** सकता
है।

दो बुनियादी बातें याद रखिए: Fiber tree एक linked list है जिसे एक साफ़ cursor से चलाया जाता है (§5), और
`workInProgress` tree screen से बाहर है (§5) — तो उसे फेंकने की कोई दिखने वाली क़ीमत नहीं।

**Lanes.** React 18 ने पुरानी numeric `expirationTime` priority की जगह **lanes** ले आया — एक **31-bit
bitmask**, जिसमें हर bit एक priority "lane" है। Bitmask इसलिए, क्योंकि React को *set* वाले सवाल पूछने होते
हैं — "क्या अभी जिस priority पर मैं काम कर रहा हूँ, उससे ऊँची कोई pending lane है?" — और bitmask के साथ यह
एक `&` और एक compare में हो जाता है। हर update को एक lane मिलती है, और हर Fiber अपने subtree की pending
lanes का union लेकर चलता है — तो React उन पूरी branches को छोड़ सकता है जिनमें इस priority पर कुछ करना ही
नहीं है।

**Interruption.** React एक loop में render करता है, और हर Fiber के बाद `shouldYield()` पूछता है — "क्या
browser के पास कोई ज़्यादा ज़रूरी काम है?" अगर हाँ, तो React **बीच tree में रुक जाता है, cursor बचा लेता है,
और browser को रास्ता दे देता है** — जो अब एक frame paint कर सकता है और user का keystroke handle कर सकता
है। React अगली scheduler tick पर वहीं से आगे बढ़ता है। और अगर इस बीच कोई **ऊँची priority** वाली update आ गई
(user ने type किया), तो React **पूरा `workInProgress` tree फेंक देता है** और ऊँची priority पर नए सिरे से
शुरू करता है। फेंके गए काम की कोई दिखने वाली क़ीमत नहीं थी, क्योंकि वो कभी commit ही नहीं हुआ था।

### The user-facing APIs

```tsx
import { useTransition, useDeferredValue, startTransition } from 'react';

// useTransition — mark an update as NON-URGENT and get an isPending flag.
function Catalog() {
  const [query, setQuery] = useState('');
  const [isPending, startTransition] = useTransition();

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setQuery(e.target.value);              // URGENT — the input must feel instant.
                                           // This gets SyncLane and is never interrupted.
    startTransition(() => {
      setFilters({ q: e.target.value });   // NON-URGENT — a TransitionLane. React may pause,
                                           // yield, or throw this away if the user keeps typing.
    });
  }

  return (
    <>
      <input value={query} onChange={handleChange} />
      {/* The old results stay on screen, dimmed, while the new ones render in the background.
          No spinner, no blank flash. That is the whole UX win. */}
      <div style={{ opacity: isPending ? 0.6 : 1 }}>
        <ProductGrid />
      </div>
    </>
  );
}

// useDeferredValue — the same idea, without control of the setter. Give it a value; it hands
// back a version that "lags" during urgent work.
function Results({ query }: { query: string }) {
  const deferredQuery = useDeferredValue(query);
  const isStale = query !== deferredQuery;
  // `list` re-renders against the LAGGING value, so the input never stutters.
  const list = useMemo(() => expensiveFilter(deferredQuery), [deferredQuery]);
  return <div style={{ opacity: isStale ? 0.6 : 1 }}>{list}</div>;
}
```

`src/features/products/hooks/useProductFilters.ts` in this project imports `useTransition` and
combines it with a debounced search value, so typing stays responsive while the (potentially heavy)
filtered grid renders at a lower priority.

**Transitions are not debounce.** A debounce *delays starting* the work. A transition *starts the
work immediately* at low priority and lets React interrupt it. Debounce wastes the pause; a
transition uses it. In practice you often want both: debounce the *network request*, transition the
*render*.

### 🔥 Tearing — and why `useSyncExternalStore` had to exist

**English.** **Tearing** is when two parts of the same screen, in the *same commit*, show data from
**two different versions of an external store**. It is a name borrowed from graphics ("screen
tearing"), and it is a bug that **literally could not happen before concurrent rendering**.

Here is how it happens. React starts rendering a low-priority tree. `<Header/>` reads
`store.getState().cart.count` → gets **3**. React then **yields** to the browser mid-render. During
that yield, some non-React code — a WebSocket message, a `setTimeout`, another tab via a `storage`
event — mutates the external store to **4**. React resumes. `<CartBadge/>` reads
`store.getState().cart.count` → gets **4**. Both are committed in the same frame.

**The screen now shows a header saying "3 items" next to a badge saying "4".** Neither is wrong.
Both are torn.

React's own state cannot tear, because React controls it: within one render pass, state is read from
the immutable Fiber tree and cannot change under you. But an **external store** — Redux, Zustand,
a browser API like `navigator.onLine` or `window.matchMedia`, a global variable — is outside React's
control and can mutate mid-render.

`useSyncExternalStore` is the fix. It is a hook whose entire purpose is to let React *know* it is
reading from an external source, so React can **force a synchronous, non-interruptible re-render** if
it detects the store changed during a concurrent render. It sacrifices concurrency for correctness,
which is exactly the right trade for a store subscription.

**हिंदी.** **Tearing** का मतलब है — एक ही screen के दो हिस्से, *एक ही commit* में, किसी external store के
**दो अलग versions** का data दिखा रहे हों। नाम graphics से आया है ("screen tearing"), और यह ऐसा bug है जो
concurrent rendering से पहले **मुमकिन ही नहीं था**।

होता ऐसे है: React low-priority tree render करना शुरू करता है। `<Header/>` store से `count` पढ़ता है → **3**
मिलता है। React बीच render में browser को **यield** कर देता है। उसी pause में कोई non-React code — एक
WebSocket message, एक `setTimeout`, दूसरे tab से आया `storage` event — store को **4** कर देता है। React
वापस चलता है। `<CartBadge/>` store से पढ़ता है → **4** मिलता है। दोनों एक ही frame में commit हो जाते हैं।

**अब screen पर header कह रहा है "3 items" और उसके ठीक बगल में badge कह रहा है "4"।** दोनों में से कोई ग़लत
नहीं है। दोनों torn हैं।

React की अपनी state tear नहीं हो सकती, क्योंकि वो React के क़ब्ज़े में है। पर **external store** — Redux,
Zustand, `navigator.onLine`, `window.matchMedia`, कोई global variable — React के बाहर है और render के बीच
में बदल सकता है। `useSyncExternalStore` का पूरा मक़सद यही है: React को बता देना कि यह value बाहर से आ रही
है, ताकि अगर concurrent render के दौरान store बदल जाए तो React एक **synchronous, न-रुकने वाला re-render**
ठोक दे। यह correctness के लिए concurrency क़ुर्बान करता है — और store subscription के लिए यही सही सौदा है।

```tsx
import { useSyncExternalStore } from 'react';

// The three arguments:
//   subscribe          — (cb) => unsubscribe.  React calls cb when the store changes.
//   getSnapshot        — () => value.  MUST return a value that is Object.is-STABLE if
//                        nothing changed, or you get an infinite render loop.
//   getServerSnapshot  — () => value, for SSR/hydration (optional in a pure CSR app)
function useOnlineStatus() {
  return useSyncExternalStore(
    (callback) => {
      window.addEventListener('online', callback);
      window.addEventListener('offline', callback);
      return () => {
        window.removeEventListener('online', callback);
        window.removeEventListener('offline', callback);
      };
    },
    () => navigator.onLine,   // ✅ a boolean — a primitive, so it is Object.is-stable
    () => true,               // the server has no navigator; assume online
  );
}

// ❌ THE classic useSyncExternalStore bug — an infinite loop:
//    () => ({ online: navigator.onLine })
//    A NEW OBJECT every call → Object.is says "changed" → re-render → getSnapshot → new object
//    → forever. Return primitives, or cache the object and only recreate it when it changes.
```

**You will almost never call this yourself.** You will use a library that calls it for you —
`react-redux` v8+ (which is what this project's `useAppSelector` in `src/store/index.ts` bottoms out
in), Zustand, Jotai, Valtio. That is exactly the right answer to "have you used
`useSyncExternalStore`?": *"Not directly — react-redux uses it internally, and that is the point. It
exists so store libraries can be concurrent-safe. I'd reach for it directly only when wrapping a
browser API like `matchMedia` or `navigator.onLine`."* (`src/hooks/useMediaQuery.ts` in this project
wraps exactly such an API.)

---

## 10. Suspense: the throw-a-promise mechanism

### 🇬🇧 English

`<Suspense fallback={…}>` catches "I am not ready yet" from anywhere in its subtree, and shows the
fallback until it is.

The mechanism is genuinely a hack, and it is beautiful:

> **A component that is not ready `throw`s a Promise.**

React's render loop wraps each component in a `try/catch`. If the thing caught is an `Error`, it
propagates to the nearest **error boundary**. If the thing caught is a **thenable** (an object with a
`.then` method), React knows it means "not ready": it discards the partially-built subtree, walks up
the Fiber tree to find the nearest `<Suspense>` boundary, and renders that boundary's `fallback`
instead. It also attaches a `.then()` to the thrown promise — so when the promise resolves, React
**re-renders the subtree from scratch**, and this time the component (whose data is now cached) does
not throw and renders normally.

Two consequences fall out immediately, and they are the interview follow-ups:

1. **A suspending component is called *twice*** (at least): once to throw, once after the promise
   resolves. So it must be **pure and idempotent** — which is exactly the §6 rule again.
2. **The data must be cached somewhere outside the component**, keyed, so the second call finds it
   instead of firing a fresh request and throwing again — which would be an infinite loop. That
   cache is the hard part, and it is precisely why you do not hand-roll Suspense data fetching. You
   use React Query, or a framework's loader, or `use()`.

### 🇮🇳 हिंदी

`<Suspense fallback={…}>` अपने subtree में कहीं से भी "मैं अभी तैयार नहीं हूँ" वाला संकेत पकड़ लेता है और तब
तक fallback दिखाता है।

Mechanism सचमुच एक जुगाड़ है — और बड़ा ख़ूबसूरत जुगाड़ है:

> **जो component तैयार नहीं है, वो एक Promise `throw` कर देता है।**

React का render loop हर component को `try/catch` में लपेटता है। पकड़ी गई चीज़ अगर `Error` है → पास वाली
**error boundary** तक जाती है। पकड़ी गई चीज़ अगर **thenable** है (यानी उसमें `.then` method है) → React समझ
जाता है कि "तैयार नहीं है": वो अधबना subtree फेंक देता है, Fiber tree में ऊपर चढ़कर सबसे पास वाली
`<Suspense>` boundary ढूँढ़ता है, और उसका `fallback` render कर देता है। साथ ही उस thrown promise पर एक
`.then()` लगा देता है — तो promise resolve होते ही React **subtree को नए सिरे से render** करता है, और इस
बार component (जिसका data अब cache में है) throw नहीं करता और सामान्य रूप से render हो जाता है।

इससे दो नतीजे तुरंत निकलते हैं, और यही interview के follow-ups हैं:

1. **Suspend करने वाला component कम से कम *दो बार* call होता है** — एक बार throw करने के लिए, एक बार
   promise resolve होने के बाद। तो वो **pure और idempotent** होना ही चाहिए — यानी §6 वाला नियम, दोबारा।
2. **Data component के बाहर, कहीं cache में, किसी key पर होना चाहिए** — ताकि दूसरी बार call होने पर वो
   मिल जाए, वरना component नई request मारेगा और फिर से throw करेगा — यानी infinite loop। यह cache ही असली
   मुश्किल है, और ठीक इसीलिए आप Suspense data-fetching हाथ से नहीं लिखते। आप React Query इस्तेमाल करते
   हैं, या framework का loader, या `use()`।

```tsx
// A deliberately naive illustration of the mechanism. DO NOT SHIP THIS — see the cache note.
const cache = new Map<string, { status: 'pending' | 'success' | 'error'; value?: unknown }>();

function readProduct(slug: string): Product {
  const entry = cache.get(slug);

  if (!entry) {
    const promise = fetch(`/api/products/${slug}`)
      .then((r) => r.json())
      .then((data) => { cache.set(slug, { status: 'success', value: data }); });
    cache.set(slug, { status: 'pending', value: promise });
    throw promise;                          // 🎯 THROW THE PROMISE. This is the entire API.
  }

  if (entry.status === 'pending') throw entry.value;   // still loading → suspend again
  if (entry.status === 'error')   throw entry.value;   // an Error → the ERROR BOUNDARY catches it
  return entry.value as Product;                       // ✅ ready — render normally
}

function ProductDetail({ slug }: { slug: string }) {
  const product = readProduct(slug);   // may throw a Promise. No `if (loading)` anywhere.
  return <h1>{product.title}</h1>;     // the component only ever sees the HAPPY path.
}

// Suspense and an error boundary are COMPLEMENTARY — one catches Promises, the other catches
// Errors. A real async surface needs both.
<ErrorBoundary fallback={(err, reset) => <ErrorState error={err} onRetry={reset} />}>
  <Suspense fallback={<ProductSkeleton />}>
    <ProductDetail slug={slug} />
  </Suspense>
</ErrorBoundary>
```

**The `use()` hook (React 19)** is the blessed version of this. `use(promise)` suspends if the promise
is pending, throws to the error boundary if it rejects, and returns the value if it is fulfilled.
Crucially, `use()` is **allowed inside conditionals and loops** — it is the one exception to §7's
rules — because it is not a stateful hook that occupies a slot in the linked list; it is a
render-time read. You still need a cache: `use(fetch(...))` inside a component body creates a *new*
promise every render, which suspends forever.

### 🔥 Where this project already uses it

**`React.lazy` is Suspense**, and the connection is not obvious until someone points it out:

```tsx
// src/app/router.tsx
const CatalogPage = lazy(() =>
  import('@/features/products/pages/CatalogPage').then((m) => ({ default: m.CatalogPage })),
);
```

`import()` returns a Promise. `lazy()` wraps it in a component that **throws that promise while it is
pending** — which is precisely the signal `<Suspense>` catches. It is the same mechanism, not an
analogy. That is why `src/app/router.tsx` wraps the route `<Outlet />` in a single `<Suspense>`:

```tsx
function SuspenseOutlet() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Outlet />
    </Suspense>
  );
}
```

**Boundary placement is the whole game.** Put the boundary too high (around the entire app, including
the header) and every navigation blanks the chrome — the user loses the nav bar and the cart badge
for 200ms and the app feels like it reloaded. Put it *inside* the layout, as above, and the shell
stays perfectly stable while only the page content swaps.

---

## 11. The React Compiler

### 🇬🇧 English

The **React Compiler** (formerly "React Forget") is a build-time optimising compiler for React. It
reads your components, understands React's semantics, and **automatically inserts memoization** —
so you stop writing `useMemo`, `useCallback` and `React.memo` by hand.

**How it works.** It is not a naive "wrap everything in `useMemo`" transform. It builds an HIR, runs
alias analysis and mutability inference, and works out — per value — exactly which inputs a piece of
computation actually depends on. It then emits code backed by a hidden **memo cache slot array** on
the Fiber (via a `useMemoCache` hook), caching every intermediate value, every JSX element, and every
callback, with **precisely correct dependencies**. Because it is derived from the code rather than
hand-written, the dep array cannot be wrong, and it can memoize at a **finer granularity than you can
express by hand** — for instance, memoizing a sub-expression inside a JSX tree.

**The catch, and it is the important part: it only works on code that follows the Rules of React.**
If your component mutates props, mutates state during render, reads a ref during render, or is
otherwise impure (§6), the compiler cannot prove its transformation is safe — so it **bails out and
leaves that component alone**. The ESLint plugin (`eslint-plugin-react-hooks` v5+, with the compiler
rules on) tells you exactly which components it had to skip and why. **Purity is no longer just good
practice; it is the price of admission to free performance.**

### 🇮🇳 हिंदी

**React Compiler** (पहले "React Forget") React के लिए एक build-time optimising compiler है। यह आपके
components को पढ़ता है, React की semantics समझता है, और **अपने आप memoization डाल देता है** — यानी अब आपको
हाथ से `useMemo`, `useCallback`, `React.memo` लिखने की ज़रूरत नहीं।

**कैसे काम करता है।** यह कोई भोला-भाला "सब कुछ `useMemo` में लपेट दो" वाला transform नहीं है। यह एक HIR
बनाता है, alias analysis और mutability inference चलाता है, और हर value के लिए ठीक-ठीक निकालता है कि वो
computation असल में किन inputs पर निर्भर है। फिर Fiber पर एक छुपे हुए **memo cache slot array** के सहारे
code emit करता है जो हर intermediate value, हर JSX element, और हर callback को **बिल्कुल सही dependencies**
के साथ cache करता है। चूँकि dependencies code से निकाली गई हैं, हाथ से लिखी नहीं गईं — वो ग़लत हो ही नहीं
सकतीं। और यह उस बारीकी पर memoize कर सकता है जो आप हाथ से लिख ही नहीं सकते।

**पेच यही है, और यही असली बात है: यह सिर्फ़ उसी code पर काम करता है जो Rules of React मानता है।** अगर आपका
component props mutate करता है, render के दौरान state बदलता है, render में ref पढ़ता है, या किसी और तरह से
impure है (§6) — तो compiler साबित नहीं कर सकता कि उसका transformation safe है, इसलिए वो **उस component को
छोड़ देता है**। ESLint plugin आपको साफ़ बता देता है कि उसने किस component को क्यों skip किया।

**अब purity सिर्फ़ अच्छी आदत नहीं रही — वो मुफ़्त performance की entry fee है।**

```tsx
// ✅ You write this — plain, readable React:
function ProductGrid({ products, onAdd }: Props) {
  const sorted = products.toSorted((a, b) => a.price - b.price);
  const handleAdd = (id: number) => onAdd(id);
  return (
    <ul>
      {sorted.map((p) => (
        <ProductCard key={p.id} product={p} onAdd={handleAdd} />
      ))}
    </ul>
  );
}

// The compiler emits (conceptually) this — every value cached against its real dependencies:
function ProductGrid({ products, onAdd }: Props) {
  const $ = useMemoCache(4);

  let sorted;
  if ($[0] !== products) {
    sorted = products.toSorted((a, b) => a.price - b.price);
    $[0] = products; $[1] = sorted;
  } else { sorted = $[1]; }

  let handleAdd;
  if ($[2] !== onAdd) {
    handleAdd = (id: number) => onAdd(id);
    $[2] = onAdd; $[3] = handleAdd;
  } else { handleAdd = $[3]; }
  // …and the JSX itself is cached too, so an unchanged <ProductCard> element is reused,
  // which means React can bail out of re-rendering it WITHOUT React.memo.
}
```

### What it means for `useMemo` / `useCallback` going forward

**Once the compiler is on:**

- You **stop writing `useMemo`/`useCallback` for referential stability.** That was always a
  workaround for a machine problem; the machine now solves it, better than you did, with dep arrays
  that cannot be stale or wrong.
- You **stop writing `React.memo`** for most components. The compiler caches the JSX element itself,
  so an unchanged child element is referentially identical and React bails out of re-rendering it
  anyway.
- **You still write `useMemo` for genuinely expensive computations** where the *cost of the
  computation* is the point, not the reference identity — the compiler optimises for reference
  stability and does not know that your function takes 200ms.
- **You still write `useCallback`** when a function's identity is part of an *external* contract —
  e.g. it goes into a `useEffect` dep array, or into `addEventListener`/`removeEventListener` where
  the identity must match exactly.
- **`key`, effect cleanups, immutable updates, and the Rules of Hooks are all unchanged.** The
  compiler removes a chore; it does not remove the model.

**Status and what to say in an interview.** The compiler is stable and shipping, and it is opt-in
(a Babel/SWC plugin). **This project does not use it** — `vite.config.ts` runs a plain
`@vitejs/plugin-react` — and the codebase memoizes by hand, which is honest for an interview-prep
repo: you need to be able to *demonstrate* `useMemo`/`useCallback`/`React.memo` and explain when they
help. The right thing to say is:

> *"The compiler makes manual memoization mostly obsolete, but it makes purity mandatory. The skill
> shifts from 'where do I put `useCallback`' to 'is my component actually pure, and can I read the
> compiler's bail-out report'. And you still need to know what memoization is for, because you have
> to know why the compiler is doing what it's doing when you're debugging it."*

---

## 12. SSR, hydration, RSC

> **Say this first, honestly: this project is a client-side SPA.** It is a Vite + React Router
> `createBrowserRouter` app (see `src/app/router.tsx`, `src/main.tsx`) served as a static bundle,
> talking to an Express API in `server/`. There is no SSR, no RSC, no hydration. That is a deliberate
> and defensible choice for an interview-prep learning app — but it is **the wrong choice for a real
> storefront**, and §12 of `docs/14-best-practices.md` says so out loud. A senior candidate is still
> expected to discuss all of this fluently.

### The rendering strategies

### 🇬🇧 English

| | **CSR** | **SSR** | **SSG** | **ISR** |
|---|---|---|---|---|
| HTML built | in the browser, by JS | on the server, **per request** | at **build time** | at build time, **re-generated in the background** on a schedule / on demand |
| First paint | slow — blank until the JS bundle downloads, parses, executes, *then* fetches | fast — real HTML arrives immediately | fastest — static file off a CDN | fastest, and can be fresh |
| SEO | poor-to-workable (crawlers execute JS, but slowly and unreliably) | good | good | good |
| Data freshness | always live | always live | **stale as of the last build** | stale up to `revalidate` seconds |
| Server cost | none | per request | none | amortised |
| Good for | dashboards, internal tools, anything behind a login | personalised pages, a logged-in storefront | docs, blogs, marketing pages | **a product catalogue** — exactly this app |

For a real e-commerce storefront the answer is usually a **mix**: SSG/ISR for the product catalogue
and detail pages (SEO + LCP, and the data changes rarely), SSR for personalised surfaces (the cart,
"recommended for you"), and CSR for everything behind the login (the account area, the admin panel —
which is why `src/app/router.tsx` puts the entire admin area in its own lazy chunk that a customer
never downloads).

### 🇮🇳 हिंदी

- **CSR (Client-Side Rendering)** — server एक ख़ाली `<div id="root">` भेजता है; browser JS download करता
  है, चलाता है, फिर data fetch करता है, तब जाकर कुछ दिखता है। तीन round-trips। SEO कमज़ोर, पहली झलक धीमी।
  Login के पीछे के dashboards के लिए बिल्कुल ठीक।
- **SSR (Server-Side Rendering)** — server हर request पर React चलाकर पूरा HTML भेजता है। User को तुरंत
  content दिखता है, फिर JS आकर उसे interactive बनाता है (hydration)। SEO अच्छा, LCP अच्छा, पर हर request
  पर server का ख़र्च।
- **SSG (Static Site Generation)** — HTML **build time** पर बन जाता है, CDN से सीधा serve होता है। सबसे
  तेज़। पर data उतना ही पुराना जितना पिछला build।
- **ISR (Incremental Static Regeneration)** — SSG, पर page background में तय समय पर (या माँगने पर) दोबारा
  बन जाता है। Product catalogue के लिए यही सबसे सही है — तेज़ भी, ताज़ा भी।

असली storefront में जवाब आमतौर पर **मिला-जुला** होता है: catalogue और product pages पर SSG/ISR (SEO + LCP),
personalised हिस्सों पर SSR (cart, recommendations), और login के पीछे सब CSR।

### Hydration

**English.** **Hydration** is the process of taking server-rendered HTML that is already in the DOM,
and **attaching React to it** — walking the existing DOM nodes, building the Fiber tree against them,
attaching event listeners, and running effects — **without recreating the DOM**. The user sees content
instantly (the HTML), but it is *not interactive* until hydration finishes. That gap is real and
measurable, and it is what INP/TBT are measuring.

`hydrateRoot(container, <App />)` instead of `createRoot(container).render(<App />)`.

**हिंदी.** **Hydration** का मतलब है — server से आया हुआ HTML जो पहले से DOM में मौजूद है, उस पर React को
**चिपका देना**: मौजूदा DOM nodes पर चलते हुए Fiber tree बनाना, event listeners लगाना, effects चलाना — और
**DOM को दोबारा बनाए बिना**। User को content तुरंत दिख जाता है (HTML), पर वो **interactive नहीं होता** जब
तक hydration पूरी न हो। यह gap असली है और नापा जा सकता है — INP/TBT यही नापते हैं।

### 🔥 Hydration mismatches

A **hydration mismatch** is when React's first client render produces different output than the HTML
the server sent. React 19 logs a detailed diff and **falls back to a full client re-render** of that
subtree — which is slow, can flash, and can silently discard server-rendered content.

**The rule is simple: the first client render must produce EXACTLY the HTML the server produced.**
Anything that differs between the two environments will break it.

| Cause | Why it breaks | Fix |
|---|---|---|
| `Date.now()`, `new Date()` | The server rendered at 10:00:00.123; the client hydrated at 10:00:01.456. Different string. | Render the timestamp in a `useEffect`, or pass the server's time down as a prop and format it deterministically. |
| `Math.random()` | Obviously different. | `useId()` for ids; otherwise generate on the server and pass down. |
| `window` / `document` / `localStorage` access during render | They do not exist on the server → either a crash, or `typeof window === 'undefined'` branches producing different output. | `useEffect` (which never runs on the server), or `useSyncExternalStore` with a `getServerSnapshot`. |
| `navigator.userAgent` sniffing | Server sees the request UA; client sees its own. Usually the same, until a CDN or a bot. | CSS media queries, not JS. |
| Locale / timezone formatting (`toLocaleString()`) | The server is in UTC; the user is in IST. Different string. | Format on the client in an effect, or pin the timezone explicitly. |
| Invalid HTML nesting (`<div>` inside `<p>`, `<p>` inside `<p>`) | The **browser silently reparents nodes** to make the HTML valid. React's tree and the DOM tree now genuinely differ. This one is maddening because your code looks fine. | Fix the nesting. Validate your markup. |
| Browser extensions injecting DOM | Grammarly, password managers, and ad-blockers add attributes and nodes before React hydrates. | Mostly unfixable; React 19 tolerates unknown attributes on the root much better than 18 did. |

**`useId` solves the id half of the problem specifically.** Before it existed, a component that
generated an id for `htmlFor`/`aria-describedby` (`id-${counter++}` or `Math.random()`) got a
*different* id on the server and the client, and every accessible form was a hydration mismatch.
`useId` generates an id **derived from the component's position in the Fiber tree**, which is
identical on both sides by construction. Note it is **not** for keys and **not** for DOM ids you look
up by hand — it is exactly for "I need a stable unique id to wire two elements together."

This project uses `useId` in `src/components/ui/Modal.tsx` (for `aria-labelledby` /
`aria-describedby`), `src/components/ui/Rating.tsx`, `src/features/products/components/SearchBar.tsx`
(for `<label htmlFor>`), and `src/context/ToastContext.tsx` (as a collision-free prefix for toast
ids — the comment there explicitly says `Math.random()` "would work but breaks hydration and makes
tests non-deterministic"). Even in a pure CSR app, `useId` is the right habit: it keeps the door open
to SSR and it makes tests deterministic.

The `typeof window === 'undefined'` guard in `src/hooks/useLocalStorage.ts` is the same discipline —
it returns the fallback on the server so the server render and the first client render agree, and the
persisted value arrives on the *second* client render. (That is unavoidable, and it is why "the
persisted theme flashes" is a real problem solved with a **blocking inline script in `<head>`**, not
with a hook.)

### React Server Components (RSC) — and how they differ from SSR

**English.** This is the one people conflate, so get the distinction crisp.

**SSR** renders your components **to an HTML string on the server**, sends it, and then **sends the
component's JavaScript too**, so the client can hydrate it and make it interactive. The component
runs **twice** — once on the server, once on the client. Its code is in your bundle.

**A React Server Component** runs **only on the server**, and its **JavaScript is never sent to the
client at all**. It does not render to HTML — it renders to a special serialised format (the "RSC
payload": a description of the UI tree, with holes where Client Components go). The client React
runtime consumes that payload and stitches it into the tree. Since the code never ships, an RSC can
`import` a 500KB markdown renderer, or a database client, and your bundle does not grow by a single
byte.

| | **SSR** | **RSC** |
|---|---|---|
| Runs on the server | ✅ | ✅ |
| Runs on the client too | ✅ (hydration) | ❌ **never** |
| Its JS is in the client bundle | ✅ | ❌ **zero bytes** |
| Output | an HTML string | a serialised RSC payload |
| Can use `useState` / `useEffect` / event handlers | ✅ | ❌ **cannot** |
| Can `await` directly in the component body | ❌ | ✅ |
| Can talk to a database / read the filesystem / use secrets | ❌ | ✅ |
| Re-renders on interaction | ✅ | ❌ (it must be re-fetched from the server) |

**They are not alternatives — they compose.** A typical Next.js App Router page is RSCs (the shell,
the data-fetching, the static content) with Client Components (`'use client'`) at the leaves, for the
interactive bits. And that whole tree is *also* SSR'd to HTML for the first paint.

**हिंदी.** यहीं सबसे ज़्यादा गड़बड़ होती है, तो फ़र्क़ साफ़ कर लीजिए।

**SSR** आपके components को **server पर HTML string में render** करता है, वो HTML भेजता है, और **साथ में
component की JavaScript भी भेजता है** — ताकि client उसे hydrate करके interactive बना सके। यानी component
**दो बार** चलता है: एक बार server पर, एक बार client पर। उसका code आपके bundle में है।

**React Server Component** **सिर्फ़ server पर** चलता है, और उसकी **JavaScript client तक जाती ही नहीं**। वो
HTML नहीं, एक ख़ास serialised format ("RSC payload") में render होता है — UI tree का एक description, जिसमें
Client Components की जगह ख़ाली छेद छोड़े होते हैं। Client का React runtime उस payload को पढ़कर tree में जोड़
देता है। चूँकि code कभी भेजा ही नहीं जाता, एक RSC 500KB का markdown renderer या सीधा database client
`import` कर सकता है और आपका bundle एक byte भी नहीं बढ़ेगा।

**ये आपस में विकल्प नहीं, साथी हैं।** एक आम Next.js App Router page RSCs का बना होता है (shell,
data-fetching, static content) और पत्तों पर Client Components (`'use client'`) होते हैं — interactive
हिस्सों के लिए। और वो पूरा tree पहली झलक के लिए **SSR भी** होता है।

```tsx
// A Server Component — no 'use client'. Runs on the server. Ships ZERO JS.
// app/products/[slug]/page.tsx  (Next.js App Router)
import { db } from '@/lib/db';
import { AddToCartButton } from './AddToCartButton';

export default async function ProductPage({ params }: { params: { slug: string } }) {
  // Directly awaiting in the component body. No useEffect, no loading state, no waterfall.
  // `db` is a database client — it is imported here and NEVER sent to the browser.
  const product = await db.product.findUnique({ where: { slug: params.slug } });
  if (!product) notFound();

  return (
    <article>
      <h1>{product.title}</h1>
      <p>{product.description}</p>
      {/* The ONLY interactive leaf. Only THIS component's JS is in the client bundle. */}
      <AddToCartButton product={product} />
    </article>
  );
}

// app/products/[slug]/AddToCartButton.tsx
'use client';                              // ← the boundary. Everything below ships to the browser.
import { useState } from 'react';

export function AddToCartButton({ product }: { product: Product }) {
  const [added, setAdded] = useState(false);   // ✅ state — only possible in a Client Component
  return <button onClick={() => { addToCart(product); setAdded(true); }}>{added ? 'Added' : 'Add to cart'}</button>;
}
```

**The rules that follow, and interviewers do ask for them:**

- A Server Component **cannot** use `useState`, `useEffect`, `useContext`, refs, or event handlers.
  It has no lifecycle on the client because it has no *existence* on the client.
- A Server Component **can** render a Client Component. A Client Component **cannot import** a Server
  Component — but it *can* receive one as **`children`** (or any prop), which is how you get a Server
  Component inside a client-side layout. That pattern (`<ClientProvider>{serverChildren}</ClientProvider>`)
  is worth knowing by name.
- Props crossing the server→client boundary **must be serialisable**. You cannot pass a function, a
  `Date` (well — you can now, but historically not), a class instance, or a `Symbol`. Server Actions
  are the escape hatch for "I need to call server code from a client event handler".
- `'use client'` marks a **boundary, not a file**. Everything imported *below* it is also client code.
  So you push the directive **as far down the tree as possible**, to keep the bundle small.

### The honest trade-off for this project

**Why this app is CSR, and what it costs.** A Vite SPA is the right vehicle for teaching hooks: there
is no server/client boundary to reason about, `npm run dev` starts in 200ms, and every concept in
`docs/01`–`docs/10` can be demonstrated in isolation. The `server/` directory is a plain Express +
MySQL API precisely so the *frontend* stays the subject.

**What we give up, stated plainly:**

- **SEO.** A storefront that Google has to execute JavaScript to read is a storefront that ranks
  worse. Google *does* render JS, but slowly, on a second pass, and other crawlers (and every social
  media link preview) largely do not. For an e-commerce product page, this is not a small cost — it
  is the business.
- **LCP.** The CSR waterfall is: HTML (empty) → JS bundle → parse+execute → API call → paint. That
  is three sequential round-trips before the user sees a product. SSR/SSG collapses it to one. The
  route-level code-splitting and `manualChunks` vendor-chunking in `vite.config.ts` mitigate this;
  they do not fix it.
- **A slow-network / low-end-device experience** that is measurably worse, because everything is
  gated behind executing a bundle.

**What a real storefront would do:** Next.js App Router (or Remix/React Router 7 in framework mode),
with **ISR** for the catalogue and product pages (fast, cached, SEO-visible, and revalidated when a
product changes), **RSC** for the data-fetching so the product query never ships to the browser,
Client Components only at the interactive leaves (add-to-cart, the filter panel, the cart drawer),
and CSR for everything behind the login. See `docs/14-best-practices.md` §12.

---

## The 60-second summary — what to actually say

- **VDOM** — a tree of plain JS objects. Not "faster than the DOM"; it is what makes **declarative**
  code fast *enough*, by batching and minimising real DOM mutations.
- **Reconciliation** — O(n) via two heuristics: different type → destroy the subtree; same type →
  update in place; children matched by **key**.
- **Keys** — an **identity claim**, not a performance hint. `key={index}` claims identity by
  *position*, so on reorder/delete the Fiber (and its state, its inputs, its focus) stays behind and
  attaches to the wrong row.
- **Fiber** — a unit of work + a linked-list tree, walked with an explicit cursor. It replaced the
  recursive stack reconciler, which is what made rendering **interruptible and prioritised**.
- **Render vs commit** — render is pure, off-screen, and can be paused/aborted/**re-run**; commit is
  synchronous and touches the DOM. **StrictMode double-invokes render to catch you** breaking that.
- **Hooks** — a **linked list on the Fiber, read positionally in call order**. That, and nothing else,
  is why they cannot be conditional.
- **Batching** — one render per event. React 18 made it **automatic everywhere** (promises, timeouts,
  native handlers), where React 17 only did it inside synthetic events. `flushSync` opts out.
- **Concurrent** — lanes (a bitmask of priorities), interruptible rendering, and **tearing** —
  which is why `useSyncExternalStore` had to exist.
- **Suspense** — a component that is not ready **throws a Promise**; React catches it, walks up to the
  nearest boundary, and shows the fallback. `React.lazy` is this exact mechanism.
- **The Compiler** — automatic, provably-correct memoization, **for code that obeys the Rules of
  React**. Purity is now the price of free performance.
- **RSC ≠ SSR** — SSR runs on the server *and* the client (and ships the JS). An RSC runs **only** on
  the server and ships **zero** JS — so it cannot have state or effects, and it can talk to a database.
</content>
