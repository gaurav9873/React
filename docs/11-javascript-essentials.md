# 11 — JavaScript & TypeScript Essentials

> **Why this file exists.** Nobody fails a senior React interview on `useState`. They fail on
> closures, on `this`, on the event loop, on value-vs-reference. Every "weird React bug" you
> have ever debugged is a JavaScript fact wearing a React costume. This document teaches the
> JavaScript, then names the React bug it causes.
>
> **यह फ़ाइल क्यों है।** कोई भी senior React interview `useState` पर fail नहीं होता। लोग fail होते हैं
> closures पर, `this` पर, event loop पर, value-vs-reference पर। आपने आज तक जितने भी "अजीब React bugs"
> debug किए हैं, वो असल में JavaScript का ही कोई fact था जो React का costume पहने हुए था। यह document
> पहले JavaScript सिखाता है, फिर बताता है कि उससे कौन-सा React bug पैदा होता है।

---

## Table of Contents

1. [Closures](#1-closures)
2. [`this` binding, call/apply/bind, arrow functions](#2-this-binding-callapplybind-arrow-functions)
3. [The Event Loop](#3-the-event-loop)
4. [Prototypes and the prototype chain](#4-prototypes-and-the-prototype-chain)
5. [Hoisting, TDZ, `var`/`let`/`const`](#5-hoisting-tdz-varletconst)
6. [Value vs Reference, shallow vs deep copy](#6-value-vs-reference-shallow-vs-deep-copy)
7. [Equality: `==` vs `===` vs `Object.is`](#7-equality--vs--vs-objectis)
8. [Array methods & the mutating/non-mutating split](#8-array-methods--the-mutatingnon-mutating-split)
9. [Promises, `async`/`await`](#9-promises-asyncawait)
10. [Destructuring, spread/rest, `?.`, `??`](#10-destructuring-spreadrest---)
11. [Debounce & throttle from scratch](#11-debounce--throttle-from-scratch)
12. [`Map`, `Set`, `WeakMap`, generators, modules](#12-map-set-weakmap-generators-modules)
13. [The "implement this" round](#13-the-implement-this-round)
14. [TypeScript](#14-typescript)

---

## 1. Closures

### 🇬🇧 English

A **closure** is a function bundled together with the lexical environment (the scope) it was
created in. When a function is created, JavaScript captures a *reference to the scope chain*
that was live at that moment. That scope stays alive for as long as the function does — even
if the outer function that created it has already returned.

Two words matter: **lexical** (the scope is decided by *where the code is written*, not where
it is called from) and **reference** (the closure does not copy the variables; it points at
the same bindings, so if the outer scope mutates them, the closure sees the new value).

Internally: a function object has an internal `[[Environment]]` slot pointing at the
Environment Record it was created in. The garbage collector cannot reclaim that record while
any function referencing it is still reachable. That is the whole mechanism — closures are not
magic, they are "this object holds a pointer to that scope."

### 🇮🇳 हिंदी

**Closure** का मतलब है: एक function + वो lexical environment (scope) जिसमें वो बना था — दोनों एक साथ
bundle हो जाते हैं। जब function create होता है, JavaScript उस वक़्त के scope chain का एक *reference*
पकड़ लेता है। वो scope तब तक ज़िंदा रहता है जब तक function ज़िंदा है — चाहे outer function कब का return
हो चुका हो।

दो शब्द ध्यान से समझिए:

- **Lexical** — scope इस बात से तय होता है कि code *कहाँ लिखा* है, इस बात से नहीं कि उसे *कहाँ से call*
  किया गया।
- **Reference** — closure variables की copy नहीं बनाता, वो उन्हीं bindings को point करता है। इसलिए अगर
  outer scope में value बदल गई, closure को नई value दिखेगी।

अंदर से: हर function object में एक internal `[[Environment]]` slot होता है जो उस Environment Record को
point करता है जिसमें वो बना था। जब तक कोई function उस record को reference कर रहा है, garbage collector
उसे clean नहीं कर सकता। बस इतना ही mechanism है — closure कोई जादू नहीं, बस "यह object उस scope का
pointer पकड़े बैठा है।"

### How it works — the classic demo

```ts
function makeCounter() {
  let count = 0;               // lives in makeCounter's Environment Record
  return {
    inc: () => ++count,        // both arrows close over the SAME `count` binding
    get: () => count,
  };
}

const a = makeCounter();
const b = makeCounter();       // a fresh Environment Record — a fresh `count`

a.inc(); a.inc();
console.log(a.get()); // 2
console.log(b.get()); // 0  ← b has its own closure, not a shared one
```

`count` is genuinely private. There is no way to reach it except through `inc`/`get`. That is
the module pattern, and it is why closures are the original JavaScript privacy mechanism.

### The classic interview trap

```ts
// ❌ var — ONE binding shared by all three closures
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
// 3, 3, 3

// ✅ let — a NEW binding per iteration
for (let i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
// 0, 1, 2
```

`var` is function-scoped: there is exactly one `i`, and by the time the timers run, the loop
has finished and `i === 3`. `let` is block-scoped and the spec says the `for` loop creates a
**fresh binding per iteration** and copies the value across — so each closure captures a
different `i`.

Pre-ES6, the fix was an IIFE, which is worth knowing because it shows you understand *why*
`let` works:

```ts
for (var i = 0; i < 3; i++) {
  (function (j) {                       // j is a new binding per call
    setTimeout(() => console.log(j), 0);
  })(i);
}
// 0, 1, 2
```

---

### 🔥 The React connection: **the stale closure**

This is the single most valuable paragraph in this document.

**A React component is a function. Every render calls it again. Every render therefore creates
brand-new closures over brand-new `props` and `state` values.** A `useEffect` callback, an
event handler, a `setInterval` callback — each one is a closure that captured the `state` of
*the render it was created in*. If that closure outlives its render (a timer, a subscription,
an effect with `[]` deps), it is still looking at the old value. That is a **stale closure**.

**React connection — हिंदी:** React component एक function है। हर render पर वो function दोबारा call होता
है, यानी हर render पर नए closures बनते हैं जो उस render के `props`/`state` को capture करते हैं। अब अगर
कोई closure अपने render से ज़्यादा जी गया — जैसे कोई `setInterval` callback, या `[]` deps वाला effect —
तो वो अब भी *पुरानी* value देख रहा है। यही **stale closure** है। React का 90% "मेरा state update क्यों
नहीं हो रहा" इसी की वजह से है।

#### ❌ Broken: the counter that gets stuck at 1

```tsx
function BrokenCounter() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      // This closure was created during the FIRST render, where `count` was 0.
      // It will forever compute setCount(0 + 1) === setCount(1).
      setCount(count + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []); // ← [] means "create this closure once, never refresh it"

  return <p>{count}</p>; // 0 → 1 → 1 → 1 → 1 …
}
```

The interval fires every second, and every second it calls `setCount(0 + 1)`. React sees the
next state is `1`, which is `Object.is`-equal to the current state `1`, and bails out. The UI
freezes at 1. Nothing is "broken" — the code is doing exactly what you wrote.

#### ✅ Fix 1 — the functional update (best, when you only need the previous state)

```tsx
useEffect(() => {
  const id = setInterval(() => {
    // No closure over `count` at all. React hands us the freshest state as an argument.
    setCount((prev) => prev + 1);
  }, 1000);
  return () => clearInterval(id);
}, []); // [] is now genuinely correct — the effect depends on nothing
```

This is the right answer 90% of the time. The updater function is called by React *at the
moment the update is processed*, with the current state — so there is no captured value to go
stale. **Rule: if the next state is derived from the previous state, use the updater form.**

#### ✅ Fix 2 — a ref (when you need a value you cannot express as "previous state")

```tsx
function RefCounter({ step }: { step: number }) {
  const [count, setCount] = useState(0);
  const stepRef = useRef(step);

  // A ref is a stable box. Mutating `.current` does not re-render, and every closure that
  // holds the ref object reads the LATEST value through it.
  useEffect(() => { stepRef.current = step; }, [step]);

  useEffect(() => {
    const id = setInterval(() => setCount((c) => c + stepRef.current), 1000);
    return () => clearInterval(id);
  }, []); // the interval is never torn down, yet always uses the current `step`

  return <p>{count}</p>;
}
```

This is exactly the "latest ref" pattern, and this project uses it in production:
`src/hooks/useInterval.ts` keeps the callback in `savedCallback` precisely so the interval is
not recreated on every render but still calls the latest function.
`src/hooks/useDebounce.ts` (`useDebouncedCallback`) and `src/hooks/useThrottle.ts`
(`useThrottledCallback`) do the same for the debounced/throttled callback — without it,
passing an inline arrow would reset the timer every render and the debounce would *never fire*.

#### ✅ Fix 3 — correct dependencies (honest, but re-creates the interval every second)

```tsx
useEffect(() => {
  const id = setInterval(() => setCount(count + 1), 1000);
  return () => clearInterval(id);
}, [count]); // now the closure IS refreshed whenever `count` changes
```

This works and it is *correct*, but it tears down and rebuilds the interval on every tick, so
the timing drifts. Use it when the dependency genuinely changes rarely; do not use it for a
1-second timer. **Never** "fix" a stale closure by deleting the dependency from the array — the
lint rule is not being annoying, it is telling you the closure is stale.

### Common mistakes

| Mistake | What actually happens |
|---|---|
| Removing a dep to "stop the loop" | You did not stop the loop, you froze the closure. The bug is now silent. |
| `useCallback(fn, [])` that reads state | Same stale-closure bug, one level up. The memoized function captured render #1's state. |
| Reading `count` in a `setTimeout` inside an event handler | The handler closed over the state at click time. Two clicks in one tick both see the old value. |
| Assuming `useRef` fixes rendering | It fixes *reads*. It does not re-render. If the UI must reflect the value, it is state, not a ref. |

### Interview Q&A

**Q: What is a closure? (Basic)**
A function together with the lexical scope it was defined in. The function keeps a live
reference to that scope, so the variables survive after the outer function returns. It is the
mechanism behind private variables, the module pattern, currying, memoization, and every
callback that "remembers" something.

**Q: What is a stale closure in React and how do you fix it? (Intermediate)**
A callback created in one render that outlives that render, and therefore still reads that
render's `props`/`state`. Three fixes, in order of preference: (1) the functional updater
`setX(prev => ...)` if the value you need is just the previous state; (2) a "latest ref" — keep
the changing value in `useRef` and read `ref.current` inside the long-lived callback; (3) add
the value to the dependency array so the closure is recreated, accepting that the effect
re-runs. Never delete a dependency to silence the lint rule.

**Q: Why does `for (var i…) setTimeout(…)` print `3,3,3`? (Basic)**
`var` is function-scoped, so all three closures share one `i` binding. The timers run after the
loop finishes, when `i` is 3. `let` creates a fresh binding per iteration, so each closure
captures a distinct `i` and you get `0,1,2`.

**Q: Do closures leak memory? (Advanced)**
They can. A closure keeps its entire Environment Record alive, not just the variables it uses
(engines optimise this, but you cannot rely on it). A long-lived subscription that closes over
a large object keeps that object out of GC's reach for the life of the subscription. That is why
`src/hooks/useIntersectionObserver.ts` calls `observer.disconnect()` in its cleanup: the
observer holds a strong reference to the observed node *and* to the callback closure, so an
undisconnected observer leaks a detached DOM subtree.

---

## 2. `this` binding, call/apply/bind, arrow functions

### 🇬🇧 English

In a normal function, `this` is **not** decided by where the function was written. It is decided
by **how the function is called** — at call time, every time. There are exactly four rules, and
they are checked in this order:

1. **`new` binding** — `new Foo()` → `this` is the newly created object.
2. **Explicit binding** — `fn.call(obj)`, `fn.apply(obj)`, `fn.bind(obj)` → `this` is `obj`.
3. **Implicit binding** — `obj.fn()` → `this` is `obj` (the thing left of the dot).
4. **Default binding** — a bare `fn()` → `this` is `undefined` in strict mode / ES modules, or
   `globalThis` in sloppy mode.

**Arrow functions have no `this` of their own at all.** They do not participate in these rules.
An arrow function's `this` is looked up the scope chain exactly like any other variable — it is
whatever `this` was in the enclosing lexical scope, decided when the arrow was *written*, and it
can never be changed by `call`/`apply`/`bind`.

### 🇮🇳 हिंदी

Normal function में `this` इस बात से तय नहीं होता कि function कहाँ लिखा है। वो इस बात से तय होता है कि
function को **कैसे call किया गया** — हर call पर, नए सिरे से। चार rules हैं, और इसी order में check होते हैं:

1. **`new` binding** — `new Foo()` → `this` = नया बना हुआ object.
2. **Explicit binding** — `fn.call(obj)` / `fn.apply(obj)` / `fn.bind(obj)` → `this` = `obj`.
3. **Implicit binding** — `obj.fn()` → `this` = `obj` (dot के बाईं तरफ़ जो है).
4. **Default binding** — सीधा `fn()` → strict mode / ES modules में `this` = `undefined`, sloppy mode
   में `globalThis`.

**Arrow function का अपना `this` होता ही नहीं।** वो इन rules में हिस्सा ही नहीं लेता। Arrow का `this`
scope chain से उठाया जाता है — बिल्कुल किसी normal variable की तरह। यानी जिस lexical scope में arrow
लिखा गया, वहाँ का `this`. और इसे `call`/`apply`/`bind` से बदला भी नहीं जा सकता।

सबसे ज़रूरी बात जो interview में पूछी जाती है: **"function किसने call किया, dot के बाएँ कौन था"** — यही
`this` का असली जवाब है।

### The bug everyone hits

```ts
const user = {
  name: 'Aarav',
  greet() {
    console.log(`Hi, ${this.name}`);
  },
};

user.greet();                 // "Hi, Aarav"     — implicit binding, `user` is left of the dot

const greet = user.greet;     // the function is EXTRACTED from the object
greet();                      // "Hi, undefined" — default binding; there is no dot any more

setTimeout(user.greet, 100);  // "Hi, undefined" — same thing: setTimeout calls it bare
```

`this` was never "attached" to `greet`. `user.greet()` is not "call greet, which belongs to
user" — it is "look up `greet` on `user`, then call it *with `user` as the receiver*." Pull the
function out and the receiver is gone.

### `call` / `apply` / `bind`

```ts
function introduce(greeting: string, punctuation: string) {
  return `${greeting}, I'm ${this.name}${punctuation}`;
}

const dev = { name: 'Priya' };

introduce.call(dev, 'Hello', '!');    // args spread out    → "Hello, I'm Priya!"
introduce.apply(dev, ['Hello', '!']); // args in an Array   → "Hello, I'm Priya!"

const bound = introduce.bind(dev, 'Hey'); // returns a NEW function, permanently bound
bound('!!');                              // "Hey, I'm Priya!!"
bound.call({ name: 'Someone else' }, '?'); // still Priya — bind wins, permanently
```

Mnemonic: **C**all = **C**omma-separated args. **A**pply = **A**rray of args. **B**ind = returns
a **B**ound function for later. `bind` also does partial application (currying) — see §13.

### Arrow vs `function`, the full table

| | `function` | arrow `=>` |
|---|---|---|
| `this` | dynamic, set at call time | lexical, from the enclosing scope, fixed forever |
| `arguments` | has its own | none — use rest `(...args)` |
| `new` | constructible | **not** constructible, `new (() => {})` throws |
| `prototype` property | yes | no |
| hoisting | declarations fully hoisted | `const f = () =>` is in the TDZ (§5) |
| as an object method | ✅ `this` is the object | ❌ `this` is the *outer* scope, usually `undefined` |
| as a callback | ❌ loses `this` | ✅ keeps `this` — this is the point |

```ts
// ❌ arrow as an object method — the classic misapplication
const counter = {
  count: 0,
  inc: () => {
    this.count++; // `this` is module scope (undefined), NOT `counter`
  },
};

// ✅ method shorthand
const counter2 = {
  count: 0,
  inc() {
    this.count++; // `this` is counter2
  },
};
```

---

### 🔥 The React connection: why class components needed `.bind(this)` — and why hooks deleted the problem

**English.** In a class component, `render()` passes `this.handleClick` to `onClick`. React then
calls that function from its event system — as a bare call, with no receiver. Rule 4 kicks in,
`this` is `undefined`, and `this.setState` throws
`Cannot read properties of undefined (reading 'setState')`. This is not a React bug; it is rule
4 of the JavaScript language.

**हिंदी.** Class component में `render()` `this.handleClick` को `onClick` को दे देता है। React उस function
को अपने event system से बुलाता है — बिना किसी receiver के, सीधा। तो rule 4 लागू होता है, `this` बन जाता
है `undefined`, और `this.setState` crash कर जाता है। यह React का bug नहीं है — यह JavaScript का rule 4
है। Hooks ने इस पूरी समस्या को इसलिए ख़त्म कर दिया क्योंकि function component में `this` है ही नहीं।

```tsx
// ❌ BROKEN
class Broken extends React.Component<{}, { count: number }> {
  state = { count: 0 };

  handleClick() {
    this.setState({ count: this.state.count + 1 }); // 💥 `this` is undefined
  }

  render() {
    return <button onClick={this.handleClick}>{this.state.count}</button>;
  }
}
```

Three historical fixes:

```tsx
class Fixed extends React.Component<{}, { count: number }> {
  state = { count: 0 };

  constructor(props: {}) {
    super(props);
    // FIX 1: bind in the constructor. Verbose, but it binds ONCE — the function identity is
    // stable across renders, so a PureComponent child does not re-render for free.
    this.handleClick = this.handleClick.bind(this);
  }

  handleClick() {
    this.setState((s) => ({ count: s.count + 1 }));
  }

  // FIX 2 (the one people actually shipped): a class field holding an arrow function.
  // The arrow is created inside the constructor's scope, so its lexical `this` IS the
  // instance. No bind needed.
  handleClickArrow = () => {
    this.setState((s) => ({ count: s.count + 1 }));
  };

  render() {
    return (
      <>
        <button onClick={this.handleClick}>ok</button>
        <button onClick={this.handleClickArrow}>also ok</button>
        {/* FIX 3: inline arrow in render. Works, but creates a NEW function every render,
            which defeats React.memo / PureComponent on the child. Avoid on hot paths. */}
        <button onClick={() => this.handleClick()}>works, but allocates per render</button>
      </>
    );
  }
}
```

**And then hooks made all of it vanish:**

```tsx
function Counter() {
  const [count, setCount] = useState(0);
  // No `this`. There is nothing to bind. The problem does not exist.
  return <button onClick={() => setCount((c) => c + 1)}>{count}</button>;
}
```

That is genuinely one of the strongest arguments for hooks, and a great thing to say out loud in
an interview: *hooks did not solve the `this` problem, they deleted the category.* This project
has exactly **one** class component left — `src/components/common/ErrorBoundary.tsx` — because
`getDerivedStateFromError` / `componentDidCatch` still have no hook equivalent.

### Interview Q&A

**Q: What is `this` in JavaScript? (Basic)**
A runtime binding decided by *how a function is called*, not where it is defined. Four rules,
in precedence order: `new`, explicit (`call`/`apply`/`bind`), implicit (`obj.fn()`), default
(`undefined` in strict mode). Arrow functions opt out entirely and take `this` lexically.

**Q: Difference between `call`, `apply` and `bind`? (Basic)**
`call` and `apply` invoke immediately, differing only in how arguments are passed (comma-separated
vs an array). `bind` invokes nothing — it returns a new function with `this` (and optionally some
leading arguments) permanently fixed.

**Q: Can you `bind` an arrow function? (Intermediate)**
You can *call* `.bind()` on it — it returns a function — but it has no effect on `this`, because
an arrow has no own `this` to rebind. The lexical `this` wins. This trips people up constantly.

**Q: Why did class components need `this.handleClick = this.handleClick.bind(this)`? (Intermediate)**
Because passing `this.handleClick` as a prop extracts the function from the instance. React then
invokes it bare, so the default binding applies and `this` is `undefined`. Binding in the
constructor (or using a class-field arrow) pins `this` to the instance. Hooks removed the need
entirely: function components have no `this`.

---

## 3. The Event Loop

### 🇬🇧 English

JavaScript has one thread and one call stack. It cannot do two things at once. Concurrency comes
from the **event loop**, which is a scheduler sitting between the runtime (Node, or the browser)
and your code.

The pieces:

- **Call stack** — synchronous execution. Frames push and pop. While the stack is non-empty,
  *nothing else can run*. This is why a long `for` loop freezes the whole page.
- **Web APIs / host environment** — `setTimeout`, `fetch`, DOM events, `IntersectionObserver`.
  These are **not** JavaScript. The browser runs them off-thread and, when they complete, pushes
  a callback into a queue.
- **Macrotask queue** (a.k.a. the *task* queue / callback queue) — `setTimeout`, `setInterval`,
  `setImmediate`, I/O, and **each individual DOM event callback**.
- **Microtask queue** — `Promise.then/catch/finally`, `await` continuations, `queueMicrotask`,
  and `MutationObserver`.

**The algorithm, and this is the part you must be able to recite:**

1. Run all synchronous code until the call stack is empty.
2. **Drain the microtask queue completely** — including any new microtasks that get added while
   draining. Only when it is fully empty do we move on.
3. (Browser) render if needed.
4. Take **one** macrotask, run it, then **go back to step 2**.

The asymmetry in step 2 vs step 4 is the whole answer: microtasks are drained *exhaustively*,
macrotasks are taken *one at a time*. Therefore **every microtask runs before the next macrotask**,
which is why `Promise.then` always beats `setTimeout(fn, 0)` — even though the timeout says zero.

### 🇮🇳 हिंदी

JavaScript के पास एक ही thread है और एक ही call stack. वो एक बार में दो काम नहीं कर सकता। Concurrency
आती है **event loop** से — जो एक scheduler है, आपके code और runtime (browser/Node) के बीच बैठा हुआ।

हिस्से:

- **Call stack** — synchronous execution. जब तक stack खाली नहीं होता, *कुछ और चल ही नहीं सकता*। इसीलिए
  एक लंबा `for` loop पूरा page freeze कर देता है।
- **Web APIs** — `setTimeout`, `fetch`, DOM events. ये JavaScript हैं ही नहीं; browser इन्हें अलग thread
  पर चलाता है और पूरा होने पर callback को एक queue में डाल देता है।
- **Macrotask queue** (task queue) — `setTimeout`, `setInterval`, I/O, और हर एक DOM event callback।
- **Microtask queue** — `Promise.then/catch/finally`, `await` के बाद का code, `queueMicrotask`,
  `MutationObserver`।

**Algorithm — यही रटने वाली चीज़ है:**

1. सारा synchronous code चलाओ, जब तक call stack खाली न हो जाए।
2. **microtask queue को पूरा खाली करो** — बीच में जो नए microtasks add हुए, वो भी। पूरी तरह खाली होने पर
   ही आगे बढ़ो।
3. (Browser) ज़रूरत हो तो render करो।
4. **एक** macrotask उठाओ, चलाओ, और फिर **step 2 पर वापस जाओ**।

Step 2 और step 4 का यह फ़र्क़ ही पूरा जवाब है: microtasks *पूरे के पूरे* निकाले जाते हैं, macrotasks
*एक-एक करके*। इसलिए **अगले macrotask से पहले हर microtask चल चुका होता है** — और यही वजह है कि
`Promise.then` हमेशा `setTimeout(fn, 0)` से जीत जाता है, चाहे timeout ने 0 ही क्यों न कहा हो।

### The canonical output question

```ts
console.log('1  script start');

setTimeout(() => console.log('2  setTimeout 0'), 0);

Promise.resolve()
  .then(() => console.log('3  promise 1'))
  .then(() => console.log('4  promise 2'));

queueMicrotask(() => console.log('5  queueMicrotask'));

(async () => {
  console.log('6  async fn body (SYNCHRONOUS up to the first await)');
  await null;                       // everything after this line is a microtask
  console.log('7  after await');
})();

console.log('8  script end');
```

**Output:**

```
1  script start
6  async fn body (SYNCHRONOUS up to the first await)
8  script end
3  promise 1
5  queueMicrotask
7  after await
4  promise 2
2  setTimeout 0
```

Walk it: `1`, then the async function body runs *synchronously* until its first `await` (`6`) —
this is the detail people get wrong; `async` does not mean "run later", it means "the function
returns a promise and can be suspended at an `await`". Then `8`. Stack is empty → drain
microtasks in FIFO order of when they were queued: `3` (queued first), `5`, `7`. `.then(#4)` was
only queued *when #3 resolved*, so it lands at the back and runs after `7`. Only when the
microtask queue is completely empty does the loop take a macrotask: `2`.

### Starvation — the follow-up question

```ts
// This freezes the tab FOREVER. The microtask queue is drained exhaustively, and this
// microtask enqueues another one, so the loop NEVER reaches step 3 (render) or step 4.
function starve() { queueMicrotask(starve); }
starve();

// This does NOT freeze the tab. Each macrotask yields back to the loop, so the browser
// renders and handles input between iterations. It is a busy tab, not a dead one.
function polite() { setTimeout(polite, 0); }
polite();
```

That contrast is the cleanest possible proof that you actually understand the two queues.

---

### 🔥 The React connection: batching, and why `setState` "looks" async

**English.** `setState` is not asynchronous in the `Promise`/`setTimeout` sense. React does not
put your update on a queue and go home. What React does is **batch**: it collects every state
update triggered within a single event / tick into one *work loop*, then performs a *single*
re-render at the end. The state variable in your handler is a `const` from the current render's
closure (§1), so it cannot change under you — which is *why* it "looks" async.

**हिंदी.** `setState` asynchronous नहीं है — कम से कम `Promise`/`setTimeout` वाले अर्थ में नहीं। React
आपकी update queue में डालकर चला नहीं जाता। React जो करता है वो है **batching**: एक ही event/tick में जो
भी state updates हुए, सबको इकट्ठा करता है और आख़िर में **एक ही** re-render करता है। और आपके handler में
`count` तो उस render के closure का `const` है (§1 देखिए) — वो बदल ही नहीं सकता। इसीलिए वो "async लगता है"।

```tsx
function Batching() {
  const [count, setCount] = useState(0);

  function handleClick() {
    console.log(count);      // 0
    setCount(count + 1);
    console.log(count);      // STILL 0 — `count` is a const in THIS render's closure
    setCount(count + 1);     // schedules "set to 1" again, not "increment twice"
    console.log(count);      // STILL 0
  }
  // After the handler returns: React re-renders ONCE, with count === 1. Not 2.

  function handleClickFixed() {
    setCount((c) => c + 1);  // queue: c => c + 1
    setCount((c) => c + 1);  // queue: c => c + 1   (applied to the result of the first)
  }
  // After the handler returns: ONE re-render, count === 2. Updater functions COMPOSE.

  return <button onClick={handleClick}>{count}</button>;
}
```

**React 18's automatic batching** is the important upgrade to know. In React 17, batching only
happened inside React's own synthetic event handlers. Anything outside — a promise callback, a
`setTimeout`, a native `addEventListener` — was **not** batched, so two `setState` calls meant two
renders.

```tsx
// React 17: TWO renders.  React 18+: ONE render.
fetch('/api/products').then(() => {
  setLoading(false);
  setProducts(data);
});

// React 17: TWO renders.  React 18+: ONE render.
setTimeout(() => {
  setA(1);
  setB(2);
}, 0);
```

React 18 batches **everywhere**, because updates are now scheduled through the concurrent
scheduler rather than a synthetic-event-only flag. The escape hatch is `flushSync`, which forces
a synchronous re-render + DOM commit before it returns — necessary when you must *read layout*
right after an update (e.g. measure a newly-rendered element to scroll to it). See
`docs/12-react-internals.md`.

The microtask/macrotask distinction also explains why `src/store/persistence.ts` in this project
debounces its `localStorage.setItem` with a `setTimeout` — a synchronous localStorage write on
every stepper click blocks the main thread, so it is deferred to a macrotask.

### Interview Q&A

**Q: Explain the event loop. (Intermediate)**
One thread, one call stack. Async work is handed to the host (browser/Node), which pushes
completed callbacks into queues. The loop runs sync code to completion, then drains the *entire*
microtask queue (promises, `await` continuations, `queueMicrotask`), then optionally renders,
then takes exactly *one* macrotask (`setTimeout`, I/O, a DOM event) — and repeats from the
microtask drain.

**Q: Why does `Promise.resolve().then(f)` run before `setTimeout(f, 0)`? (Intermediate)**
Different queues with different drain policies. The microtask queue is emptied completely before
the loop is allowed to pick up the next macrotask, so any promise continuation queued in the
current tick beats any timer, regardless of the timer's delay. (Separately, `setTimeout(fn, 0)`
is clamped to ~4ms after five nested timers — but even at a true 0 it would still lose.)

**Q: Is `setState` asynchronous? (Intermediate — this is a trap)**
No, not in the promise sense. It is *batched*. React collects all updates from one event, then
re-renders once. The reason `count` does not change on the line after `setCount` is closures:
`count` is a `const` captured by the current render. React 18 batches in *all* contexts
(promises, timeouts, native handlers), where React 17 only batched inside its synthetic events.
`flushSync` opts out.

**Q: What is starvation? (Advanced)**
A microtask that recursively queues another microtask never lets the loop reach the render step
or the macrotask queue — the tab hangs. The same recursion with `setTimeout` does not hang,
because each macrotask yields control back to the loop.

---

## 4. Prototypes and the prototype chain

### 🇬🇧 English

JavaScript has no classical inheritance. It has **prototypal delegation**. Every object has an
internal `[[Prototype]]` link (exposed as `Object.getPrototypeOf(obj)`, historically `__proto__`)
pointing to *another object*. When you read `obj.foo` and `obj` does not have `foo` as an own
property, the engine follows the `[[Prototype]]` link and looks there, then on *that* object's
prototype, and so on — until it finds it or hits `null`. That path is the **prototype chain**.

The confusing part is that `prototype` (a property on *functions*) and `[[Prototype]]` (the link
on *every object*) are different things. `Foo.prototype` is the object that will *become* the
`[[Prototype]]` of instances created by `new Foo()`. That is the entire relationship.

Writes never walk the chain: `obj.foo = 1` always creates an **own** property on `obj`, shadowing
anything further up. Only *reads* delegate.

### 🇮🇳 हिंदी

JavaScript में classical inheritance है ही नहीं। यहाँ **prototypal delegation** है। हर object के अंदर एक
`[[Prototype]]` link होता है (`Object.getPrototypeOf(obj)` से मिलता है, पुराने दिनों में `__proto__`) जो
किसी *दूसरे object* को point करता है। जब आप `obj.foo` पढ़ते हैं और `obj` पर `foo` अपनी own property नहीं
है, तो engine `[[Prototype]]` link पकड़कर आगे वाले object पर देखता है, फिर उसके prototype पर, और ऐसे ही
— जब तक मिल न जाए या `null` न आ जाए। यही रास्ता **prototype chain** है।

गड़बड़ यहाँ होती है: `prototype` (जो *functions* की property है) और `[[Prototype]]` (जो *हर object* का link
है) — ये दोनों अलग चीज़ें हैं। `Foo.prototype` वो object है जो `new Foo()` से बने instances का
`[[Prototype]]` *बनेगा*। बस इतना ही रिश्ता है।

और एक अहम बात: **write कभी chain पर नहीं चलता।** `obj.foo = 1` हमेशा `obj` पर एक **own** property बनाता
है, जो ऊपर वाली किसी भी property को shadow कर देगी। सिर्फ़ *read* delegate होता है।

```ts
const animal = {
  speak() { return `${this.name} makes a sound`; },
};

const dog = Object.create(animal);   // dog.[[Prototype]] === animal
dog.name = 'Bruno';

dog.speak();                          // "Bruno makes a sound"
//   ↑ not an own property of `dog`. Found on `animal` via the chain.
//   `this` is still `dog`, because `this` is set by the CALL SITE (§2), not by where
//   the method was found. That interaction is a favourite follow-up question.

Object.hasOwn(dog, 'speak');          // false
Object.hasOwn(dog, 'name');           // true
Object.getPrototypeOf(dog) === animal; // true

// The full chain for a plain array:
// [] → Array.prototype → Object.prototype → null
```

### `class` is sugar — and you should be able to prove it

```ts
// ES6 class
class Animal {
  constructor(public name: string) {}
  speak() { return `${this.name} makes a sound`; }
  static create(name: string) { return new Animal(name); }
}

class Dog extends Animal {
  speak() { return `${super.speak()} — a bark`; }
}

// The ES5 it (roughly) desugars to
function AnimalES5(name) {
  this.name = name;                                  // instance (own) property
}
AnimalES5.prototype.speak = function () {            // METHODS LIVE ON THE PROTOTYPE,
  return this.name + ' makes a sound';               // shared by every instance — ONE
};                                                   // function object, not one per instance
AnimalES5.create = function (name) {                 // static → on the constructor itself
  return new AnimalES5(name);
};

function DogES5(name) {
  AnimalES5.call(this, name);                        // `super(name)`
}
DogES5.prototype = Object.create(AnimalES5.prototype); // extends
DogES5.prototype.constructor = DogES5;
DogES5.prototype.speak = function () {
  return AnimalES5.prototype.speak.call(this) + ' — a bark'; // `super.speak()`
};
```

**Where `class` is NOT just sugar** (say this and you sound like you've read the spec):

- Class bodies are always in **strict mode**.
- Class declarations are **not hoisted** in a usable way — they sit in the TDZ (§5).
- A class **cannot be called without `new`** (`Animal()` throws `TypeError`).
- Class methods are **non-enumerable** (a `for...in` over an instance will not list them; ES5
  prototype methods *are* enumerable).
- `new.target`, private `#fields`, and proper `super` in object literals only exist in the class
  syntax.

### 🔥 The React connection

`React.Component` is a real class, and `class Foo extends React.Component` is real prototypal
inheritance — that is where `this.setState` and `this.props` come from (they live on
`React.Component.prototype` and on the instance respectively). `React.PureComponent` differs from
`React.Component` by exactly one prototype flag (`isPureReactComponent`), which React reads to
decide whether to shallow-compare props.

But in a hooks codebase the practical relevance is small, and honesty scores points: modern React
is function components + closures, and the only place this project uses a class is
`src/components/common/ErrorBoundary.tsx`, because error boundaries still require
`getDerivedStateFromError`/`componentDidCatch`.

Where prototypes *do* still bite you: `instanceof` checks. This project defines
`class ApiError extends Error` in `src/lib/apiClient.ts` and does `error instanceof ApiError` in
`src/lib/queryClient.ts`. That works because `instanceof` walks the prototype chain. It would
silently break if the error crossed a realm boundary (an iframe, a worker) — which is why
production code often prefers a discriminant field over `instanceof`.

### Interview Q&A

**Q: What is the prototype chain? (Basic)**
The linked list of objects that a property lookup walks. Every object has a `[[Prototype]]` link;
if a property is not an own property, the engine follows the link, and keeps going until it
finds the property or reaches `null`.

**Q: Difference between `__proto__` and `prototype`? (Intermediate)**
`prototype` is a property of *constructor functions* — the object that will become the
`[[Prototype]]` of instances they create. `__proto__` (properly: `Object.getPrototypeOf`) is the
actual `[[Prototype]]` link that every object has. So
`Object.getPrototypeOf(new Foo()) === Foo.prototype`.

**Q: Is `class` just syntactic sugar? (Advanced)**
Mostly, but not entirely. It compiles to constructor functions + `prototype` assignment, so the
mechanism is identical. But classes are strict-mode-only, TDZ'd rather than hoisted, throw if
called without `new`, have non-enumerable methods, and support `#private` fields and `new.target`
— none of which the function form gives you.

---

## 5. Hoisting, TDZ, `var`/`let`/`const`

### 🇬🇧 English

**Hoisting** is a description, not a mechanism. Nothing physically moves. What actually happens is
that when the engine enters a scope, it does a **creation phase** in which it registers every
declaration in that scope's Environment Record *before* running a single line. The difference
between `var`, `let`/`const`, and `function` is what value each is registered with:

- `function` declarations are registered **fully initialised** — the whole function object exists.
  You can call it before its line.
- `var` is registered and **initialised to `undefined`**. You can read it before its line; you
  just get `undefined`.
- `let` / `const` / `class` are registered but left **uninitialised**. Touching them before the
  declaration line throws `ReferenceError: Cannot access 'x' before initialization`. The window
  between entering the scope and the declaration executing is the **Temporal Dead Zone (TDZ)**.

The TDZ is a *feature*. `var`'s silent `undefined` turns a typo into a mystery bug three functions
away; `let`'s TDZ turns it into a stack trace pointing at the exact line.

### 🇮🇳 हिंदी

**Hoisting** एक description है, mechanism नहीं। असल में कुछ ऊपर "उठता" नहीं है। होता ये है कि engine जब
किसी scope में घुसता है, तो पहले एक **creation phase** चलाता है — जिसमें उस scope के सारे declarations
Environment Record में register हो जाते हैं, एक भी line चलने से *पहले*। फ़र्क़ सिर्फ़ इतना है कि किसे
कौन-सी value के साथ register किया जाता है:

- `function` declarations **पूरी तरह initialised** register होते हैं — पूरा function object तैयार। आप
  उसकी line से पहले भी call कर सकते हैं।
- `var` register होता है और **`undefined` से initialise** होता है। Line से पहले पढ़ोगे तो `undefined`
  मिलेगा, crash नहीं होगा।
- `let` / `const` / `class` register तो होते हैं पर **uninitialised** रहते हैं। Declaration line से पहले
  छुओगे तो `ReferenceError: Cannot access 'x' before initialization` फेंकेगा। Scope में घुसने और
  declaration चलने के बीच का वो gap ही **Temporal Dead Zone (TDZ)** है।

TDZ एक *feature* है, bug नहीं। `var` का चुपचाप `undefined` दे देना एक typo को तीन functions दूर जाकर एक
रहस्यमय bug बना देता है; `let` का TDZ उसी typo को एक साफ़ stack trace बना देता है जो exact line पर उंगली
रखता है।

```ts
console.log(fn());     // ✅ "works"  — function declarations are fully hoisted
console.log(v);        // ✅ undefined — var is hoisted and initialised to undefined
console.log(l);        // 💥 ReferenceError — `l` is in the TDZ
console.log(arrowFn);  // 💥 ReferenceError — `const arrowFn` is in the TDZ too!

function fn() { return 'works'; }
var v = 1;
let l = 2;
const arrowFn = () => 'nope';
```

Note the fourth line carefully. **A function *expression* assigned to `const` is not hoisted like
a function declaration** — the *binding* is hoisted into the TDZ, but the function object does not
exist until the assignment runs. This is the most common real-world hoisting bug.

### The comparison table

| | `var` | `let` | `const` |
|---|---|---|---|
| Scope | **function** | block `{}` | block `{}` |
| Hoisted? | yes, as `undefined` | yes, into the **TDZ** | yes, into the **TDZ** |
| Redeclare in same scope | ✅ allowed (!) | ❌ `SyntaxError` | ❌ `SyntaxError` |
| Reassign | ✅ | ✅ | ❌ `TypeError` |
| Creates a `window` property (top level, script) | ✅ (!) | ❌ | ❌ |
| Fresh binding per loop iteration | ❌ | ✅ | n/a (`for...of` yes) |

**`const` does not mean immutable.** It means *the binding cannot be reassigned*. The object it
points to is fully mutable — and this is the bridge into §6:

```ts
const cart = { items: [] };
cart.items.push('mug');  // ✅ totally legal — we never reassigned `cart`
cart = { items: [] };    // 💥 TypeError: Assignment to constant variable
```

### 🔥 The React connection

- `const [count, setCount] = useState(0)` — the `const` is correct precisely because the binding is
  never reassigned within a render. React gives you a *new* `count` on the *next* render, which is a
  new invocation of the function, hence a new binding. This is the same closure fact from §1 seen
  from the other side.
- TDZ errors show up when you define a helper *below* the effect that uses it in the dependency
  array. `useEffect(() => {…}, [handler])` with `const handler = …` declared afterwards is a
  `ReferenceError`, not a lint warning.
- `var` in a component body is a live bug factory: function-scoped `var` inside an `if` block leaks
  to the whole component, and it does not get a per-iteration binding in loops.

### Interview Q&A

**Q: What is hoisting? (Basic)**
Declarations are registered in the scope's Environment Record before any code in that scope runs.
`function` declarations are fully initialised; `var` is initialised to `undefined`; `let`/`const`/
`class` are left uninitialised in the TDZ and throw if accessed early.

**Q: What is the Temporal Dead Zone? (Intermediate)**
The region from entering a scope until a `let`/`const`/`class` declaration is evaluated. The
binding exists but has no value, so any access throws `ReferenceError`. It exists to turn
use-before-declare from a silent `undefined` into a loud, immediate error.

**Q: `const` makes it immutable, right? (Basic — trap)**
No. It makes the *binding* immutable. `const obj = {}` still allows `obj.x = 1`. For actual
immutability you need `Object.freeze` (shallow!) or a discipline of never mutating — which is
exactly what React state requires (§6).

---

## 6. Value vs Reference, shallow vs deep copy

> **This section is the highest-value one in the file. If you learn nothing else, learn this.**

### 🇬🇧 English

JavaScript has two categories of value:

- **Primitives** — `string`, `number`, `boolean`, `null`, `undefined`, `symbol`, `bigint`. These are
  copied **by value**. Assigning one to a new variable copies the value itself; the two variables
  are thereafter completely independent.
- **Objects** — including arrays, functions, `Date`, `Map`, class instances. These are copied
  **by reference**. The variable holds a *pointer* to a location in the heap. Assigning it to a
  new variable copies the *pointer*, not the object. Now two variables point at **one** object,
  and mutating through either is visible through both.

A **shallow copy** (`{...obj}`, `Object.assign({}, obj)`, `arr.slice()`, `[...arr]`) creates a new
top-level container, but the values inside are copied *by the same rules* — so nested objects are
still shared references. A **deep copy** recursively clones everything, so nothing is shared.

### 🇮🇳 हिंदी

JavaScript में values दो तरह की हैं:

- **Primitives** — `string`, `number`, `boolean`, `null`, `undefined`, `symbol`, `bigint`. ये
  **by value** copy होती हैं। किसी नए variable को assign करो तो value ख़ुद copy हो जाती है; दोनों
  variables उसके बाद पूरी तरह अलग हैं।
- **Objects** — arrays, functions, `Date`, `Map`, class instances — सब। ये **by reference** copy होते
  हैं। Variable में असली object नहीं होता, heap की एक जगह का *pointer* होता है। नए variable को assign
  करो तो *pointer* copy होता है, object नहीं। अब दो variables **एक ही** object को point कर रहे हैं, और
  किसी एक से mutate करो तो दूसरे को भी दिख जाएगा।

**Shallow copy** (`{...obj}`, `Object.assign`, `[...arr]`) एक नया top-level container बनाती है, पर अंदर
की values उन्हीं rules से copy होती हैं — यानी nested objects अब भी shared references ही रहते हैं।
**Deep copy** सब कुछ recursively clone करती है, तो कुछ भी shared नहीं रहता।

**यही समझ लीजिए तो React का आधा confusion ख़त्म।**

```ts
// --- Primitives: independent copies ---
let a = 1;
let b = a;
b = 2;
console.log(a); // 1 — untouched

// --- Objects: a shared pointer ---
const user1 = { name: 'Aarav' };
const user2 = user1;       // copies the POINTER
user2.name = 'Priya';
console.log(user1.name);   // "Priya"  ← the same object. There is only one.
console.log(user1 === user2); // true

// --- Shallow copy: new container, shared insides ---
const original = { name: 'Aarav', address: { city: 'Pune' } };
const shallow  = { ...original };

shallow.name = 'Priya';           // ✅ only `shallow` changes — name is a primitive
console.log(original.name);       // "Aarav"

shallow.address.city = 'Mumbai';  // ⚠️ `address` is a SHARED reference
console.log(original.address.city); // "Mumbai"  ← we just mutated the "original" too

console.log(original.address === shallow.address); // true — the same object
```

### Deep copy, three ways

```ts
// 1. structuredClone — the modern, correct, built-in answer (Node 17+, all modern browsers)
const deep = structuredClone(original);
deep.address.city = 'Delhi';
console.log(original.address.city); // unchanged ✅
// Handles: Date, Map, Set, RegExp, ArrayBuffer, Blob, File, TypedArrays, and CYCLIC references.
// Throws on:  functions, DOM nodes, class prototypes (you get a plain object back), Symbols.

// 2. JSON round-trip — the one everybody reaches for, and it is a trap
const jsonDeep = JSON.parse(JSON.stringify(original));
// SILENTLY DESTROYS: functions, `undefined` values, Symbols (all dropped from objects)
//                    Date        → an ISO string, not a Date
//                    Map / Set   → {}
//                    NaN, ±Infinity → null
//                    class instances → plain objects (prototype gone)
// THROWS on:  circular references ("Converting circular structure to JSON")
// It is fine for JSON-shaped data — which, to be fair, most API responses are. Just know
// exactly what you are giving up, and say so in the interview.

// 3. Structural sharing — what you ACTUALLY want in React (see below)
```

### 🔥 The React connection: **why `state.push(x); setState(state)` does nothing**

**English.** React decides whether to re-render by comparing the *new* state to the *old* state
with `Object.is` (§7). That is a **reference** comparison for objects. If you mutate an array in
place and hand React the same array back, `Object.is(oldArray, newArray)` is `true` — React
concludes nothing changed and **bails out of the render entirely**. Your data changed. Your UI did
not. This is not a React quirk; it is §6 of the JavaScript language, and React's bail-out is the
whole reason React is fast.

**हिंदी.** React यह तय करने के लिए कि re-render करना है या नहीं, नई state और पुरानी state की तुलना
`Object.is` से करता है (§7) — यानी objects के लिए **reference** comparison। अब अगर आपने array को
जगह-पर-ही mutate करके वही array वापस React को दे दिया, तो `Object.is(old, new)` `true` निकलेगा — React
मान लेगा कि कुछ बदला ही नहीं, और **render ही skip कर देगा**। आपका data बदल गया, आपका UI नहीं बदला। ये
React की कोई अजीब हरकत नहीं है — ये JavaScript का §6 है। और React का यही bail-out उसकी सारी speed की
वजह है।

**इसीलिए immutable updates optional नहीं हैं — वो शर्त हैं।**

```tsx
// ❌ BROKEN — nothing re-renders, and you will stare at this for an hour
function BrokenCart() {
  const [lines, setLines] = useState<CartLine[]>([]);

  function addItem(line: CartLine) {
    lines.push(line);   // mutates the array IN PLACE. `lines` is the same reference.
    setLines(lines);    // Object.is(lines, lines) === true  →  React bails out. No render.
  }

  // The array genuinely has the new item in it. The screen shows nothing. Both are "correct".
  return <ul>{lines.map((l) => <li key={l.productId}>{l.title}</li>)}</ul>;
}
```

```tsx
// ✅ FIXED — a NEW array reference every time
function FixedCart() {
  const [lines, setLines] = useState<CartLine[]>([]);

  function addItem(line: CartLine) {
    setLines((prev) => [...prev, line]);   // new array → new reference → React re-renders
  }

  function removeItem(productId: number) {
    setLines((prev) => prev.filter((l) => l.productId !== productId)); // filter RETURNS a new array
  }

  function setQuantity(productId: number, quantity: number) {
    setLines((prev) =>
      prev.map((l) =>
        l.productId === productId
          ? { ...l, quantity }   // new OBJECT for the changed line…
          : l,                   // …and the SAME reference for every unchanged line
      ),
    );
  }

  return <ul>{lines.map((l) => <li key={l.productId}>{l.title} ×{l.quantity}</li>)}</ul>;
}
```

Look closely at `setQuantity`. Unchanged lines keep their **original reference**. That is
**structural sharing**, and it is the point: you create the *minimum* number of new references
needed to signal "this changed". A `React.memo`'d `<CartLineItem line={l} />` for an unchanged
line receives the identical `l` object, its shallow prop compare passes, and it does not re-render.
Deep-cloning the whole array would create new references for *every* line and re-render *every*
item — you would have paid the immutability tax and gotten none of the benefit.

**The nested-update trap:**

```ts
// ❌ Spread is SHALLOW. This mutates the original's nested address.
setUser((prev) => {
  const next = { ...prev };
  next.address.city = 'Mumbai';  // `next.address` IS `prev.address`
  return next;                    // React sees a new top-level ref and re-renders, but
});                               // you have corrupted the previous state too — which
                                  // breaks time-travel debugging, and breaks any memo
                                  // that captured the old address.

// ✅ Spread at EVERY level you are changing
setUser((prev) => ({
  ...prev,
  address: { ...prev.address, city: 'Mumbai' },
}));
```

**And the answer everybody wants to hear: use Immer.** This project does, via Redux Toolkit —
see `src/store/cartSlice.ts`:

```ts
addItem(state, action: PayloadAction<{ product: Product; quantity?: number }>) {
  const existing = state.lines.find((line) => line.productId === product.id);
  if (existing) {
    existing.quantity = Math.min(existing.quantity + quantity, product.stock); // "mutation"!
    return;
  }
  state.lines.push({ /* … */ });                                               // "mutation"!
}
```

That looks like the broken code above — and it is not, because RTK runs every reducer inside
**Immer**. Immer hands the reducer a `Proxy` **draft**, records your mutations as a patch set, and
produces a brand-new immutable state from them, with structural sharing for free. The reducer
stays pure; the store never sees the object you mutated. **The one rule: never both mutate the
draft and return a value.** Being able to explain this crisply is worth real points, because
"aren't reducers supposed to be pure?" is the follow-up in every Redux interview.

### Interview Q&A

**Q: Difference between shallow and deep copy? (Basic)**
A shallow copy duplicates the top level only — nested objects are still shared references
(`{...obj}`). A deep copy recursively duplicates everything, so nothing is shared
(`structuredClone(obj)`).

**Q: Why doesn't `state.push(x); setState(state)` re-render? (Intermediate — asked constantly)**
Because `push` mutates in place and returns the *same* array reference. React compares next-state
to current-state with `Object.is`, sees the same reference, and bails out of the re-render. The
data changed but React was never told. The fix is a new reference: `setState(prev => [...prev, x])`.

**Q: `structuredClone` vs `JSON.parse(JSON.stringify(x))`? (Intermediate)**
`structuredClone` is a real deep clone: it preserves `Date`, `Map`, `Set`, `RegExp`, typed arrays,
and handles circular references. The JSON round-trip silently drops functions, `undefined` and
symbols, turns `Date` into a string, `Map`/`Set` into `{}`, `NaN`/`Infinity` into `null`, strips
prototypes, and throws outright on a cycle. Use `structuredClone`.

**Q: If immutability requires new objects, isn't that slow? (Advanced)**
No, because of **structural sharing**. You only create new references along the *path* that
changed; every untouched branch keeps its original reference. So an update to one item in a
1000-item list allocates one new array and one new object — not 1000. And the payoff is that a
cheap `Object.is` reference check is now a *sound* change detector, which is what lets React and
`React.memo` skip enormous subtrees. Mutation makes the change *cheap* and the *detection*
impossible; immutability inverts that trade, and detection is the expensive half.

---

## 7. Equality: `==` vs `===` vs `Object.is`

### 🇬🇧 English

- **`==`** (loose / abstract equality) performs **type coercion** before comparing. The coercion
  table is long, non-obvious, and a genuine source of bugs. Do not use it. The single exception
  worth keeping is `x == null`, which is a concise, correct check for "`null` or `undefined`".
- **`===`** (strict equality) compares without coercion: different types → `false`. For objects it
  compares **references**, not contents.
- **`Object.is`** is `===` with two corrections: `Object.is(NaN, NaN)` is `true` (whereas
  `NaN === NaN` is `false`), and `Object.is(0, -0)` is `false` (whereas `0 === -0` is `true`).

### 🇮🇳 हिंदी

- **`==`** (loose equality) तुलना से पहले **type coercion** करता है। इसका coercion table लंबा है,
  गैर-सहज है, और असली bugs की जड़ है। मत इस्तेमाल कीजिए। एक ही exception रखने लायक है — `x == null`,
  जो "`null` या `undefined`" का छोटा और सही check है।
- **`===`** (strict equality) बिना coercion के तुलना करता है: अलग type → `false`. Objects के लिए वो
  **reference** compare करता है, content नहीं।
- **`Object.is`** असल में `===` ही है, बस दो सुधारों के साथ: `Object.is(NaN, NaN)` → `true` (जबकि
  `NaN === NaN` → `false`), और `Object.is(0, -0)` → `false` (जबकि `0 === -0` → `true`)।

**यह जानना क्यों ज़रूरी है? क्योंकि React state-change detection और dependency-array comparison — दोनों
के लिए `Object.is` इस्तेमाल करता है।** इसका सीधा नतीजा नीचे लिखा है, और वही असली interview जवाब है।

```ts
// == coercion: memorise these, they get asked
0 == '';           // true  (both → 0)
0 == '0';          // true
0 == false;        // true
'' == false;       // true
null == undefined; // true   ← the only useful one
null == 0;         // FALSE  (null only loosely equals undefined, nothing else)
NaN == NaN;        // false
[] == false;       // true  ([] → '' → 0)
[] == ![];         // true  (!!) — ![] is false, [] == false is true

// === : no coercion
0 === '';          // false
NaN === NaN;       // false  ← NaN is not equal to itself. It is the only such value.
0 === -0;          // true

// Object.is
Object.is(NaN, NaN);   // true   ✅ the sane answer
Object.is(0, -0);      // false  ← distinguishes the two zeros
Object.is({}, {});     // false  — different references, same as ===

// The correct way to test for NaN:
Number.isNaN(x);       // ✅ only true for the actual NaN value
isNaN(x);              // ❌ COERCES first: isNaN('hello') is true. Never use it.
```

---

### 🔥 The React connection: `Object.is` decides everything

React uses `Object.is` in two places that govern your entire app's behaviour:

1. **State-change bail-out.** When you call `setState(next)`, React compares `Object.is(next, current)`.
   If they match, React may skip the re-render entirely. (This is the mechanism behind the broken
   `setCount(count + 1)` interval in §1 and the broken `push` in §6.)
2. **Dependency-array comparison.** `useEffect`, `useMemo`, `useCallback` compare each dep against
   the previous render's dep with `Object.is`.

**Now derive the consequence, because *this* is the interview answer:**

> **An object or array literal written inline in a dependency array has a new reference on every
> render, so `Object.is` always says "changed", so the dep array is useless.**

**हिंदी:** dependency array में inline लिखा गया object/array literal हर render पर नया reference होता है,
इसलिए `Object.is` हमेशा "बदल गया" कहता है, इसलिए वो dep array बेकार है — effect हर render पर चलेगा।

```tsx
// ❌ Infinite loop. `options` is a new object every render → deps always "changed"
//    → effect runs → setState → re-render → new `options` → effect runs → …
function Broken({ userId }: { userId: number }) {
  const [data, setData] = useState(null);
  const options = { headers: { 'X-User': String(userId) } };  // 🔴 new object EVERY render

  useEffect(() => {
    fetch('/api/me', options).then((r) => r.json()).then(setData);
  }, [options]); // Object.is(prevOptions, options) === false. Always. Forever.

  return <pre>{JSON.stringify(data)}</pre>;
}

// ✅ Fix A — useMemo, so the reference is stable while its own deps are
const options = useMemo(
  () => ({ headers: { 'X-User': String(userId) } }),
  [userId],
);
useEffect(() => { /* … */ }, [options]);

// ✅ Fix B — depend on the PRIMITIVE, and build the object inside the effect.
//    Simpler, and almost always the right call. Primitives compare by value.
useEffect(() => {
  const options = { headers: { 'X-User': String(userId) } };
  fetch('/api/me', options).then((r) => r.json()).then(setData);
}, [userId]);

// ✅ Fix C — serialise it. This project uses exactly this trick when the value is a small
//    config object whose identity genuinely cannot be controlled by the caller:
//    src/hooks/useIntersectionObserver.ts  →  const thresholdKey = JSON.stringify(threshold)
//    src/hooks/useFetch.ts                 →  const initKey      = JSON.stringify(init ?? null)
//    Callers pass `{ threshold: [0, 0.5, 1] }` inline; without this, the observer would be
//    torn down and rebuilt on every single render.
```

The same fact explains the most-asked "why is my child re-rendering" question:

```tsx
// ❌ React.memo does NOTHING here.
const MemoChild = memo(Child);

function Parent() {
  return <MemoChild style={{ margin: 8 }} onClick={() => save()} />;
  //                       ^^^^^^^^^^^^^^^  new object every render
  //                                        ^^^^^^^^^^^^^^^^^ new function every render
  // memo does a SHALLOW compare with Object.is on each prop. Both fail. Every render.
}

// ✅
const STYLE = { margin: 8 };                       // hoisted out — one reference, forever
function Parent() {
  const handleClick = useCallback(() => save(), []); // stable identity
  return <MemoChild style={STYLE} onClick={handleClick} />;
}
```

`src/hooks/useWhyDidYouUpdate.ts` in this project exists precisely to *print* which prop changed
by reference-but-not-by-value, because that is the twenty-minute bug everyone stares at going
"but it's the SAME object".

The same rule governs Redux selectors — `src/store/cartSlice.ts` uses `createSelector` because
`useSelector(state => state.cart.lines.map(...))` returns a **new array every call**, and
`useSelector` compares with `Object.is`, so the component would re-render on *every dispatch
anywhere in the app*.

### Interview Q&A

**Q: `==` vs `===`? (Basic)**
`==` coerces types before comparing; `===` does not. Always use `===`. The one defensible use of
`==` is `x == null` to catch both `null` and `undefined` in one check.

**Q: What comparison does React use for state and deps? (Intermediate)**
`Object.is` — essentially `===`, except `NaN` equals itself and `+0` does not equal `-0`. It is a
*reference* comparison for objects, which is why immutable updates are mandatory and why an inline
object in a dep array always counts as changed.

**Q: `NaN === NaN` is false. How do you check for NaN? (Basic)**
`Number.isNaN(x)`. The global `isNaN(x)` coerces first, so `isNaN('hello')` is `true` — almost
never what you want.

**Q: I wrapped my child in `React.memo` and passed `useCallback`, and it still re-renders. Why? (Intermediate)**
Some *other* prop is a new reference. Most often an inline object (`style={{…}}`), an inline array,
or children (`<Memo><span/></Memo>` creates a new element object every render). `memo` shallow-compares
*every* prop with `Object.is`; one unstable prop defeats it. Also check that `useCallback`'s own
dependency array is not itself unstable.

---

## 8. Array methods & the mutating/non-mutating split

### 🇬🇧 English

The split is the entire point. Some array methods **mutate the array in place and return something
else** (or the same array); others **return a new array and leave the original alone**. In React,
only the second group is safe in state.

### 🇮🇳 हिंदी

पूरा मामला इसी बँटवारे का है। कुछ array methods array को **जगह-पर-ही mutate करती हैं** और कुछ और return
करती हैं; कुछ methods **नया array return करती हैं** और original को हाथ नहीं लगातीं। React में state के
लिए सिर्फ़ दूसरी वाली सुरक्षित हैं। पहली वाली इस्तेमाल की तो §6 वाला bug — data बदल गया, screen नहीं बदली।

### The table you must know cold

| ❌ MUTATES (never on React state) | ✅ RETURNS A NEW ARRAY (safe) |
|---|---|
| `push` / `pop` | `[...arr, x]` / `arr.slice(0, -1)` |
| `shift` / `unshift` | `arr.slice(1)` / `[x, ...arr]` |
| `splice` | `arr.filter(...)` / `arr.toSpliced(...)` |
| `sort` | `arr.toSorted(cmp)` *or* `[...arr].sort(cmp)` |
| `reverse` | `arr.toReversed()` *or* `[...arr].reverse()` |
| `fill`, `copyWithin` | `arr.map(...)` |
| `arr[i] = x` | `arr.with(i, x)` *or* `arr.map((v, j) => j === i ? x : v)` |

The `toSorted` / `toReversed` / `toSpliced` / `with` family is ES2023 — supported in all current
browsers and Node 20+. This project targets `es2023` (see `tsconfig.app.json`), so they are
available and you should prefer them: they say what they mean, and they cannot be misused.

### The non-mutating workhorses

```ts
const products = [
  { id: 1, title: 'Lamp',   price: 1200, tags: ['home', 'light'], inStock: true },
  { id: 2, title: 'Chair',  price: 4500, tags: ['home'],          inStock: false },
  { id: 3, title: 'Mug',    price: 300,  tags: ['kitchen'],       inStock: true },
];

// map     — transform each element 1:1. Returns an array of the SAME length.
products.map((p) => p.title);                        // ['Lamp', 'Chair', 'Mug']

// filter  — keep elements passing a predicate. Length ≤ original.
products.filter((p) => p.inStock);                   // [Lamp, Mug]

// reduce  — fold the array into ANY single value. map and filter are both special cases of it.
products.reduce((sum, p) => sum + p.price, 0);       // 6000
products.reduce<Record<number, Product>>(            // the "index by id" idiom
  (acc, p) => ({ ...acc, [p.id]: p }), {},
);
// ⚠️ that spread-in-reduce is O(n²) — it rebuilds the whole accumulator each step.
//    For >1000 items, mutate a LOCAL accumulator (it never escapes, so it stays pure):
products.reduce<Record<number, Product>>((acc, p) => { acc[p.id] = p; return acc; }, {});

// find / findIndex / findLast — the FIRST match, or undefined / -1
products.find((p) => p.id === 2);                    // the Chair object
products.findIndex((p) => p.id === 2);               // 1

// some / every — booleans, and both SHORT-CIRCUIT
products.some((p) => !p.inStock);                    // true  — stops at the first `true`
products.every((p) => p.price > 100);                // true  — stops at the first `false`

// flatMap — map, then flatten ONE level. The clean way to expand or drop items.
products.flatMap((p) => p.tags);                     // ['home','light','home','kitchen']
products.flatMap((p) => (p.inStock ? [p] : []));     // filter + map in one pass; [] drops it

// flat — flatten n levels
[1, [2, [3, [4]]]].flat(2);                          // [1, 2, 3, [4]]
[1, [2, [3, [4]]]].flat(Infinity);                   // [1, 2, 3, 4]

// Object.groupBy (ES2024) — the one people write by hand every interview
Object.groupBy(products, (p) => (p.inStock ? 'available' : 'sold-out'));
```

---

### 🔥 The React connection: `array.sort()` in render is a bug

**English.** `sort` sorts **in place** and returns *the same array*. If that array is props, state,
or React Query's cached data, you have just mutated something you do not own — during render, which
is supposed to be pure. In dev, StrictMode double-invokes render, so it sorts twice; the "already
sorted" array sorts fine the second time and everything *looks* okay. In production, the mutated
cache is now the source of truth for every other component reading it, and the bug shows up
somewhere else entirely.

**हिंदी.** `sort` array को **जगह-पर-ही** sort करती है और *वही array* लौटाती है। अगर वो array props है,
state है, या React Query का cached data है — तो आपने render के दौरान किसी और की चीज़ mutate कर दी है,
जबकि render pure होना चाहिए। Dev में StrictMode render दो बार चलाता है, तो दो बार sort होगा, और "पहले से
sorted" array दोबारा ठीक ही sort होगा — सब सामान्य *लगेगा*। Production में वो mutated cache अब बाक़ी हर
component के लिए source of truth है, और bug कहीं और जाकर फूटेगा।

```tsx
// ❌ BROKEN — mutates the prop, in render
function ProductList({ products }: { products: Product[] }) {
  const sorted = products.sort((a, b) => a.price - b.price);
  //             ^^^^^^^^^^^^^ mutates `products` IN PLACE and returns the same array.
  //             `sorted` and `products` are the SAME array. The parent's array is now
  //             reordered. If it came from React Query's cache, every other consumer of
  //             that key now sees a reordered list they never asked for.
  return <ul>{sorted.map((p) => <li key={p.id}>{p.title}</li>)}</ul>;
}

// ✅ FIXED — copy first (ES2023 `toSorted` is the clearest), and memoize the sort
function ProductList({ products }: { products: Product[] }) {
  const sorted = useMemo(
    () => products.toSorted((a, b) => a.price - b.price),  // returns a NEW array
    [products],
  );
  return <ul>{sorted.map((p) => <li key={p.id}>{p.title}</li>)}</ul>;
}
// Pre-ES2023 equivalent: useMemo(() => [...products].sort(cmp), [products])
```

The same applies to `reverse()`, `splice()`, and direct index assignment. And note the *second*
bug in the broken version even if you copy: sorting a 500-item array on **every render** is
wasted work — hence the `useMemo`. But do not reach for `useMemo` reflexively; measure. A 20-item
sort is free.

**A sorting gotcha that gets asked on its own:** `[10, 9, 1].sort()` gives `[1, 10, 9]`, because
the default comparator converts elements to **strings** and sorts lexicographically. Numbers
always need an explicit comparator: `.sort((a, b) => a - b)`.

### Interview Q&A

**Q: Which array methods mutate? (Basic)**
`push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`, and direct
index assignment. Everything else — `map`, `filter`, `slice`, `concat`, `reduce`, `flat`,
`flatMap`, and the ES2023 `toSorted`/`toReversed`/`toSpliced`/`with` — returns a new array.

**Q: `map` vs `forEach`? (Basic)**
`map` returns a new array of the transformed values; `forEach` returns `undefined` and exists only
for side effects. Using `forEach` and pushing into an outer array is `map` with extra steps — and
you cannot chain it.

**Q: Implement `map` with `reduce`. (Intermediate)**
```ts
const map = <T, U>(arr: T[], fn: (v: T, i: number) => U): U[] =>
  arr.reduce<U[]>((acc, v, i) => { acc.push(fn(v, i)); return acc; }, []);
```
The accumulator is local and never escapes, so mutating it is pure.

**Q: Why is `array.sort()` in a React render a bug? (Intermediate)**
`sort` mutates in place and returns the same reference. Sorting props or cached data mutates state
you do not own, during a phase (render) that must be pure. Use `toSorted()` (or `[...arr].sort()`),
and wrap it in `useMemo` if the array is large.

---

## 9. Promises, `async`/`await`

### 🇬🇧 English

A **Promise** is an object representing a value that is not available yet. It has exactly three
states: `pending`, `fulfilled` (with a value), or `rejected` (with a reason). It is a **one-way
latch** — once it settles it can never change, and any handler you attach afterwards fires
immediately (on the microtask queue).

`async`/`await` is syntax over promises, nothing more. An `async` function **always returns a
promise**, even if you `return 1`. `await p` suspends the function and schedules the rest of it as
a **microtask** to run when `p` settles — it does not block the thread.

### 🇮🇳 हिंदी

**Promise** एक object है जो ऐसी value को represent करता है जो अभी उपलब्ध नहीं है। तीन ही states हैं:
`pending`, `fulfilled` (एक value के साथ), या `rejected` (एक reason के साथ)। यह एक **one-way latch** है
— एक बार settle हो गया तो कभी नहीं बदलेगा, और बाद में जो भी handler लगाओगे वो तुरंत (microtask queue पर)
चल जाएगा।

`async`/`await` promises के ऊपर सिर्फ़ syntax है, इससे ज़्यादा कुछ नहीं। `async` function **हमेशा एक
promise return करता है**, चाहे आपने `return 1` ही क्यों न लिखा हो। और `await p` function को रोक देता है
और बाक़ी हिस्से को **microtask** के तौर पर schedule कर देता है — thread block नहीं होता।

### The combinators — know all four

```ts
const p1 = fetch('/api/products');
const p2 = fetch('/api/categories');
const p3 = fetch('/api/user');

// Promise.all — ALL-OR-NOTHING. Rejects on the FIRST rejection (fail-fast), and you lose
// the results of the ones that succeeded. Use when you genuinely need every piece.
const [products, categories, user] = await Promise.all([p1, p2, p3]);

// Promise.allSettled — NEVER rejects. Always resolves with a status per promise.
// Use when partial success is acceptable — a dashboard where one broken widget must not
// blank the whole page.
const results = await Promise.allSettled([p1, p2, p3]);
for (const r of results) {
  if (r.status === 'fulfilled') console.log(r.value);
  else                          console.error(r.reason);
}

// Promise.race — settles with the FIRST to settle, fulfilled OR rejected.
// The canonical use is a timeout:
const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([
    p,
    new Promise<never>((_, rej) =>
      setTimeout(() => rej(new Error('Timed out')), ms),
    ),
  ]);
// ⚠️ race does NOT cancel the loser. The slow fetch keeps running in the background.
//    For a real cancel you need an AbortController — see below.

// Promise.any — the first to FULFIL. Ignores rejections unless ALL reject, in which case
// it throws an AggregateError. Use for "try three CDN mirrors, take whichever answers".
const fastest = await Promise.any([mirrorA(), mirrorB(), mirrorC()]);
```

### Sequential vs parallel — the performance question

```ts
// ❌ SEQUENTIAL — 3 × 300ms = 900ms. Each await blocks the NEXT line.
const products   = await fetchProducts();
const categories = await fetchCategories();   // waits for products for no reason
const user       = await fetchUser();

// ✅ PARALLEL — max(300, 300, 300) = 300ms. All three start immediately.
const [products, categories, user] = await Promise.all([
  fetchProducts(),
  fetchCategories(),
  fetchUser(),
]);
// The key insight: calling the function STARTS the work. `await` only decides when you
// COLLECT it. Start everything, then await.
```

Only serialise when there is a real data dependency (you need `user.id` to fetch the orders).

### Error handling

```ts
// try/catch only catches what you AWAIT
async function load() {
  try {
    const res = await fetch('/api/products');
    // ⚠️ fetch does NOT reject on 4xx/5xx — only on a NETWORK failure. A 500 is a
    //    "successful" fetch with ok === false. Forgetting this is why so many hand-rolled
    //    hooks happily set `data` to an HTML error page. (See src/hooks/useFetch.ts.)
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
    //     ^^^^^ `return await` inside a try IS meaningful: without the `await`, the promise
    //           is returned before it settles and a rejection escapes THIS try/catch.
  } catch (err) {
    // `err` is `unknown` in TS with `useUnknownInCatchVariables` (on by default in strict).
    if (err instanceof Error) report(err);
    throw err;                      // re-throw, or you have silently swallowed the failure
  } finally {
    setLoading(false);              // runs on both paths
  }
}

// An unhandled rejection in a floating promise is invisible until it crashes something.
someAsyncThing();                   // ❌ floating — a rejection here becomes an
                                    //    "unhandledrejection" event nobody is listening for
void someAsyncThing().catch(report); // ✅ explicit
```

### Cancellation with `AbortController`

```ts
const controller = new AbortController();
fetch('/api/products', { signal: controller.signal });
controller.abort();  // the fetch rejects with a DOMException named 'AbortError'

// An abort is NOT a failure — it is us cancelling on purpose. Surfacing it as an error
// would flash "Something went wrong" every time the user types another character.
catch (error) {
  if (error instanceof DOMException && error.name === 'AbortError') return; // swallow
  throw error;
}
```

This is exactly what `src/hooks/useFetch.ts` does, and it also carries a **monotonic request id**
as a second line of defence against the classic race: the user types "a", then "ab"; the "a"
request hits a cold cache and takes 800ms, "ab" hits a warm one and takes 60ms, so the responses
land in the order `ab → a` and the *last* one wins — showing results for "a" while "ab" is in the
box. Aborting the previous request fixes it; the request id guarantees it.

---

### 🔥 The React connection: **you cannot make a `useEffect` callback `async`**

**English.** `useEffect(fn)` inspects `fn`'s **return value**. If it returns a function, React
treats it as the **cleanup**. An `async` function *always* returns a **Promise** — so React
receives a Promise where it expected a cleanup function. React 19 warns; older React silently
ignores it. Either way **your cleanup never runs**: no `clearTimeout`, no `abort()`, no
`removeEventListener`. Every subscription leaks.

**हिंदी.** `useEffect(fn)` `fn` की **return value** देखता है। अगर वो function return करता है, तो React
उसे **cleanup** मान लेता है। अब `async` function *हमेशा* एक **Promise** return करता है — तो React को
cleanup function की जगह एक Promise मिल जाता है। React 19 warn करता है, पुराने React चुपचाप ignore कर देते
हैं। नतीजा दोनों हाल में एक ही: **आपका cleanup कभी चलता ही नहीं** — न `clearTimeout`, न `abort()`, न
`removeEventListener`. हर subscription leak करेगा।

```tsx
// ❌ BROKEN
useEffect(async () => {
  const data = await fetchProducts();
  setProducts(data);
  return () => controller.abort();   // ← this is now inside a Promise. React never sees it.
}, []);

// ✅ FIX 1 — an IIFE inside a normal (sync) effect. The effect returns the real cleanup.
useEffect(() => {
  const controller = new AbortController();
  let cancelled = false;

  (async () => {
    try {
      const data = await fetchProducts({ signal: controller.signal });
      if (!cancelled) setProducts(data);   // do not setState after unmount
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!cancelled) setError(err as Error);
    }
  })();

  return () => {
    cancelled = true;
    controller.abort();
  };
}, []);

// ✅ FIX 2 — a named async function, called from the sync effect. Same thing, more readable.
useEffect(() => {
  const controller = new AbortController();

  async function load() {
    const data = await fetchProducts({ signal: controller.signal });
    setProducts(data);
  }
  void load();

  return () => controller.abort();
}, []);

// ✅ FIX 3 — the real answer in this codebase: don't hand-roll it.
//    React Query owns fetching, caching, dedup, retries, and cancellation (it passes you a
//    `signal` for free). See src/features/products/hooks/useProducts.ts and
//    src/features/products/hooks/useInfiniteProducts.ts, which does
//        queryFn: ({ pageParam, signal }) => fetchProducts({ ...filters, page: pageParam }, signal)
const { data, isPending, error } = useProducts(filters);
```

### Interview Q&A

**Q: `Promise.all` vs `Promise.allSettled` vs `Promise.race` vs `Promise.any`? (Intermediate)**
`all` — resolves with every value, rejects on the *first* rejection (you lose the successes).
`allSettled` — never rejects; resolves with a `{status, value|reason}` per promise. `race` — settles
with the first to settle, *including a rejection*. `any` — the first to *fulfil*; rejects with an
`AggregateError` only if all reject.

**Q: Can you use `async` directly on a `useEffect` callback? (Intermediate — asked constantly)**
No. `useEffect` expects the return value to be a cleanup function or `undefined`, and an `async`
function always returns a Promise. React will not run your cleanup, so timers, listeners and
in-flight requests leak. Define an async function *inside* the effect and call it, and return the
real cleanup from the effect itself.

**Q: Does `await` block the thread? (Intermediate)**
No. It suspends *the async function* and schedules its continuation as a microtask. The call stack
unwinds and the event loop carries on — other code, rendering and events all proceed normally.

**Q: How do you cancel a fetch, and why does it matter in React? (Intermediate)**
`AbortController` — pass `signal` to `fetch` and call `abort()` in the effect cleanup. It matters
for two reasons: the "setState on an unmounted component" leak, and the out-of-order-response race
where a slow request for an old query resolves *after* a fast one for the new query and overwrites
it. `src/hooks/useFetch.ts` guards against both (abort + a monotonic request id).

---

## 10. Destructuring, spread/rest, `?.`, `??`

### 🇬🇧 English

- **Destructuring** unpacks values from arrays (positionally) or objects (by key) into bindings.
- **Spread** (`...` on the *right* of `=`, or in a call) expands an iterable/object *out*.
- **Rest** (`...` on the *left* of `=`, or in a parameter list) collects the remainder *in*.
  Same three dots, opposite directions — that is the whole distinction, and it is a real question.
- **Optional chaining** `?.` short-circuits to `undefined` if the left side is `null` or `undefined`.
- **Nullish coalescing** `??` returns the right side only when the left is `null` or `undefined`.

### 🇮🇳 हिंदी

- **Destructuring** — arrays से (position के हिसाब से) या objects से (key के हिसाब से) values निकालकर
  सीधे bindings बना देना।
- **Spread** (`=` के *दाईं* तरफ़, या function call में) — किसी iterable/object को *खोल* देता है।
- **Rest** (`=` के *बाईं* तरफ़, या parameter list में) — बची हुई चीज़ों को *इकट्ठा* कर लेता है।
  तीन dots वही हैं, बस दिशा उलटी है — यही पूरा फ़र्क़ है, और यह सवाल असल में पूछा जाता है।
- **Optional chaining** `?.` — बाईं तरफ़ `null`/`undefined` हुआ तो चुपचाप `undefined` लौटा देता है।
- **Nullish coalescing** `??` — दाईं वाली value सिर्फ़ तब देता है जब बाईं `null` या `undefined` हो।

```ts
// Destructuring — with renaming, defaults, and nesting
const { title, price: priceInPaise, meta: { rating = 0 } = {} } = product;
//              ^^^^^^^^^^^^^^^^^^ rename          ^^^^^^^^^ default   ^^^^ guard against
//                                                                          meta being undefined

// Array destructuring is POSITIONAL — which is why useState returns a tuple, not an object:
const [products, setProducts] = useState<Product[]>([]);
const [user, setUser]         = useState<User | null>(null);
// You get to NAME them whatever you like. If useState returned { value, setValue } you would
// have to rename on every single call: `const { value: products, setValue: setProducts }`.
// That freedom is the entire reason for the array. It is a real interview question.

// Swap, skip, rest
let [a, b] = [1, 2];
[a, b] = [b, a];                              // swap, no temp variable
const [, , third] = ['a', 'b', 'c'];          // skip with holes → 'c'
const [first, ...others] = [1, 2, 3, 4];      // first = 1, others = [2, 3, 4]

// Rest in objects — the canonical way to strip a prop before spreading the rest to the DOM
function Input({ label, className, ...rest }: InputProps) {
  return <input className={cn('base', className)} {...rest} />;
  //                                              ^^^^^^^^ everything the caller passed that
  //                                                       we did not explicitly consume
}

// Optional chaining — on properties, calls, and index access
user?.address?.city;          // undefined instead of "Cannot read properties of undefined"
onChange?.(value);            // only calls if onChange exists — great for optional callbacks
items?.[0]?.title;
// ⚠️ It guards null/undefined ONLY. `''?.length` is 0, not undefined. It is not a truthiness check.
```

### 🔥 `??` vs `||` — the `0` / `''` bug

**This one has shipped in every codebase on earth.**

`||` falls back on any **falsy** value: `false`, `0`, `-0`, `0n`, `''`, `null`, `undefined`, `NaN`.
`??` falls back **only** on `null` and `undefined`. If `0` or `''` is a *legitimate value* in your
domain — and in an e-commerce app it always is — `||` will silently destroy it.

**हिंदी:** `||` किसी भी **falsy** value पर fallback ले लेता है — `0`, `''`, `false`, `NaN`, सब पर। `??`
सिर्फ़ `null` और `undefined` पर fallback लेता है। अब अगर आपके domain में `0` या `''` एक *जायज़* value है
— और e-commerce में तो हमेशा होती है — तो `||` उसे चुपचाप मिटा देगा।

```ts
// ❌ Every one of these is a real production bug
const stock    = product.stock || 10;        // stock is 0 (SOLD OUT) → shows "10 in stock" 💥
const discount = coupon.percent || 5;        // a 0% coupon becomes a 5% coupon 💥
const page     = Number(params.page) || 1;   // ok-ish, but page 0 is also 1 (usually fine)
const name     = user.displayName || 'Guest'; // user deliberately set '' → forced to "Guest"
const qty      = line.quantity || 1;         // quantity 0 (about to be removed) → springs back to 1 💥

// ✅ Use ?? whenever 0 / '' / false are valid values
const stock    = product.stock    ?? 10;     // only falls back if stock is genuinely absent
const discount = coupon.percent   ?? 5;
const name     = user.displayName ?? 'Guest';

// `||` is still correct when you genuinely mean "any falsy value":
const label = trimmedInput || 'Untitled';    // '' SHOULD become 'Untitled' here — this is fine
```

**In React specifically**, `||` in JSX has a second failure mode — the famous `0` leak:

```tsx
// ❌ When items.length is 0, React renders the NUMBER 0 into the DOM. A stray "0" appears.
{items.length && <ItemList items={items} />}

// ✅ Force a boolean, or use a ternary
{items.length > 0 && <ItemList items={items} />}
{items.length ? <ItemList items={items} /> : null}
// (Note: `&&` with `false`, `null` or `undefined` renders nothing — only 0 and '' leak,
//  because React renders them as text. NaN leaks too.)
```

### Interview Q&A

**Q: `??` vs `||`? (Basic — and everybody gets asked)**
`||` falls back on *any* falsy value (`0`, `''`, `false`, `NaN`, `null`, `undefined`). `??` falls
back only on `null`/`undefined`. Use `??` for defaults whenever `0`, `''` or `false` are legitimate
values — which for `stock`, `quantity`, `price`, `discount` and any user-entered text they are.

**Q: Why does `useState` return an array and not an object? (Basic — a favourite)**
So you can name both elements freely at the destructuring site. Array destructuring is positional,
so `const [products, setProducts] = useState([])` and `const [user, setUser] = useState(null)` both
work with zero ceremony. With an object you would have to rename on every call
(`const { value: products, setValue: setProducts }`), which is noise. Conversely, hooks that return
*many* values — `useQuery`, `useForm` — return objects precisely because you rarely want all of
them and order would be unmemorable.

**Q: What's the difference between spread and rest? (Basic)**
Same syntax, opposite direction. Spread *expands* on the right-hand side / in a call. Rest
*collects* on the left-hand side / in a parameter list.

---

## 11. Debounce & throttle from scratch

> Interviewers ask for **exactly this**, on a whiteboard, with no libraries. Learn both, and be
> able to say when you would use each.

### 🇬🇧 English

- **Debounce** — "wait until the user *stops*." Every new event **resets** the timer. The callback
  fires **once**, `delay` ms after the **last** event. Canonical use: **search-as-you-type**. You do
  not want a request per keystroke; you want one request once they pause.
- **Throttle** — "at most once every N ms, no matter what." The callback keeps firing on a fixed
  cadence *while* events keep coming. Canonical use: **scroll / resize / mousemove**. You must keep
  reacting *during* the gesture, and a debounce would give you nothing at all until the user stopped.

**Rule of thumb:** if dropping the intermediate events is fine → **debounce**. If you must keep
reacting *during* the burst → **throttle**.

### 🇮🇳 हिंदी

- **Debounce** — "जब तक user रुक न जाए, इंतज़ार करो।" हर नया event timer को **reset** कर देता है।
  Callback **एक बार** चलता है — **आख़िरी** event के `delay` ms बाद। Classic उदाहरण: **search-as-you-type**।
  आपको हर keystroke पर request नहीं चाहिए; आपको एक request चाहिए, जब user रुके।
- **Throttle** — "चाहे कुछ भी हो, हर N ms में ज़्यादा से ज़्यादा एक बार।" Events आते रहें, callback एक तय
  rhythm पर चलता रहता है। Classic उदाहरण: **scroll / resize / mousemove**। यहाँ आपको gesture के *दौरान*
  react करना है, और debounce तो तब तक कुछ देगा ही नहीं जब तक user रुक न जाए।

**अंगूठे का नियम:** बीच वाले events छोड़ देना ठीक है → **debounce**। burst के *दौरान* भी react करना ज़रूरी
है → **throttle**।

### Plain-JS debounce

```ts
function debounce<Args extends unknown[]>(
  fn: (...args: Args) => void,
  delay: number,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingArgs: Args | null = null;

  function debounced(this: unknown, ...args: Args) {
    pendingArgs = args;
    if (timer !== null) clearTimeout(timer);   // ← THE mechanism: every call cancels the last
    timer = setTimeout(() => {
      timer = null;
      pendingArgs = null;
      fn.apply(this, args);                    // `apply` preserves `this` (§2)
    }, delay);
  }

  // The two extras that separate a good answer from a passing one.
  debounced.cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pendingArgs = null;
  };

  debounced.flush = () => {                    // "run the pending call NOW" — e.g. on blur
    if (timer === null || pendingArgs === null) return;
    clearTimeout(timer);
    const args = pendingArgs;
    timer = null;
    pendingArgs = null;
    fn(...args);
  };

  return debounced;
}
```

**Follow-up they *will* ask: add a leading edge.**

```ts
function debounce<Args extends unknown[]>(
  fn: (...args: Args) => void,
  delay: number,
  { leading = false, trailing = true } = {},
) {
  let timer: ReturnType<typeof setTimeout> | null = null;

  return function (this: unknown, ...args: Args) {
    const shouldCallNow = leading && timer === null;   // idle → this is the leading edge

    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      // Don't fire the trailing edge if we already fired the leading one for a SINGLE event.
      if (trailing && !shouldCallNow) fn.apply(this, args);
    }, delay);

    if (shouldCallNow) fn.apply(this, args);
  };
}
```

### Plain-JS throttle (leading + trailing)

```ts
function throttle<Args extends unknown[]>(
  fn: (...args: Args) => void,
  interval: number,
) {
  let lastRan = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  return function (this: unknown, ...args: Args) {
    const now = Date.now();
    const elapsed = now - lastRan;

    if (elapsed >= interval) {
      lastRan = now;
      fn.apply(this, args);                 // LEADING edge: fire immediately
      return;
    }

    // TRAILING edge — the part most candidates forget, and the one interviewers look for.
    // Without it, the LAST value of a burst is dropped: for a scroll handler that means the
    // UI freezes a few hundred pixels from where the user actually stopped scrolling.
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      lastRan = Date.now();
      timer = null;
      fn.apply(this, args);
    }, interval - elapsed);
  };
}
```

### The React versions — and the one detail that breaks naive implementations

The naive React port is broken:

```tsx
// ❌ BROKEN — a new debounced function on EVERY render
function Search() {
  const [q, setQ] = useState('');
  const debouncedSearch = debounce((value: string) => fetchResults(value), 300);
  //    ^^^ new function object, new internal `timer` variable, every single render.
  //        Each keystroke re-renders → new debounce instance → the previous timer is
  //        orphaned (never cleared, and its closure still fires) → it debounces NOTHING.
  return <input value={q} onChange={(e) => { setQ(e.target.value); debouncedSearch(e.target.value); }} />;
}
```

The fix requires **two** things: a stable function identity (`useCallback`/`useMemo`) *and* a
latest-callback ref, because callers pass inline arrows whose identity changes every render — and
if the identity is in the deps, you are back to recreating the debounce.

```tsx
// ✅ This project's implementation — src/hooks/useDebounce.ts
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
): DebouncedCallback<Args> {
  const callbackRef   = useRef(callback);
  const timerRef      = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingArgsRef = useRef<Args | null>(null);

  // Assigned in an effect, NOT during render: mutating a ref during render is a side effect,
  // and under StrictMode / concurrent rendering a render pass can be thrown away entirely.
  useEffect(() => { callbackRef.current = callback; }, [callback]);

  const cancel = useCallback(() => { /* clearTimeout, reset refs */ }, []);
  const flush  = useCallback(() => { /* fire the pending call now */ }, []);

  useEffect(() => cancel, [cancel]);   // clear timers on unmount, or the callback fires
                                       // into a component that no longer exists

  const debounced = useCallback((...args: Args) => {
    pendingArgsRef.current = args;
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      callbackRef.current(...args);    // ← always the LATEST callback, never a stale closure
    }, delay);
  }, [delay]);                         // identity only changes when `delay` does

  return Object.assign(debounced, { cancel, flush }) as DebouncedCallback<Args>;
}
```

**The other half of the question — value vs function debouncing:**

- `useDebounce(value, delay)` lags a piece of *state*. Use it when the debounced thing is an input
  to render/effects: `const q = useDebounce(search, 300)`, then fetch on `q`.
- `useDebouncedCallback(fn, delay)` debounces an *action*. Use it when there is no value to lag —
  autosave, an analytics ping, a "check if this SKU exists" call fired from a change handler.

Both live in `src/hooks/useDebounce.ts` for exactly that reason. Throttle's two forms live in
`src/hooks/useThrottle.ts`. `src/features/products/hooks/useProductFilters.ts` uses the value form
with a 300 ms delay to debounce the search box before it writes to the URL.

---

## 12. `Map`, `Set`, `WeakMap`, generators, modules

### 🇬🇧 English — `Map` vs object

| | `Object` | `Map` |
|---|---|---|
| Key types | `string` \| `symbol` only (numbers are coerced!) | **any** value — objects, functions, `NaN` |
| Order | integer-like keys first (ascending), then insertion order | **insertion order**, always |
| Size | `Object.keys(o).length` — O(n) | `map.size` — O(1) |
| Iteration | needs `Object.entries` / `for...in` (which walks the prototype chain!) | directly iterable |
| Inherited keys | yes — `{}.toString` exists, so `o['toString']` is truthy | none. A `Map` has no prototype pollution surface |
| Perf for frequent add/delete | worse (hidden-class churn) | designed for it |

**`Set`** is a collection of unique values with O(1) `has`. Deduping is `[...new Set(arr)]`.

**`WeakMap` / `WeakSet`** hold their **keys weakly**: if nothing else references a key object, the
entry is garbage-collected automatically. They are not iterable and have no `.size` — *because* the
contents can vanish at any moment, so exposing them would be non-deterministic. The use case is
**metadata attached to objects you do not own** and whose lifetime you do not control (e.g. caching
a computed value per DOM node — when the node is removed, the cache entry goes with it, with zero
cleanup code).

### 🇮🇳 हिंदी

`Map` बनाम plain object — असली फ़र्क़:

- **Keys**: Object में key सिर्फ़ `string` या `symbol` हो सकती है (number भी चुपचाप string बन जाता है!)।
  `Map` में **कोई भी** value key बन सकती है — object, function, `NaN`, कुछ भी।
- **Order**: `Map` हमेशा **insertion order** में रहता है। Object में integer-जैसी keys पहले (बढ़ते क्रम में)
  आ जाती हैं — `{2:'b', 1:'a'}` में `1` पहले आएगा।
- **Size**: `map.size` — O(1). Object में `Object.keys(o).length` — O(n).
- **Prototype**: plain object में inherited keys होती हैं (`o['toString']` truthy है!)। `Map` में यह
  ख़तरा है ही नहीं — यही prototype-pollution से बचाव है।

**`Set`** — unique values का collection, O(1) `has`. Dedupe: `[...new Set(arr)]`.

**`WeakMap` / `WeakSet`** — अपनी **keys को कमज़ोर (weak) पकड़ते** हैं। अगर उस key object को और कोई
reference नहीं कर रहा, तो entry अपने आप garbage-collect हो जाती है। ये iterate नहीं होते और इनका `.size`
भी नहीं होता — *क्योंकि* content कभी भी ग़ायब हो सकता है, तो उसे expose करना non-deterministic होता।
Use case: **ऐसे objects पर metadata रखना जो आपके नहीं हैं** और जिनकी lifetime आपके हाथ में नहीं (जैसे हर
DOM node के लिए कोई computed value cache करना — node हटा, cache entry अपने-आप गई, zero cleanup code)।

```ts
// Map with object keys — impossible with a plain object
const productMeta = new Map<Product, { viewedAt: number }>();
productMeta.set(lamp, { viewedAt: Date.now() });   // the OBJECT is the key, not its id

// Set — dedupe + O(1) membership
const uniqueTags = [...new Set(products.flatMap((p) => p.tags))];
const selected = new Set<number>([1, 5, 9]);
selected.has(5);                                   // O(1) — vs arr.includes(5), which is O(n)

// WeakMap — a memoization cache that cannot leak
const layoutCache = new WeakMap<HTMLElement, DOMRect>();
function getRect(el: HTMLElement) {
  let rect = layoutCache.get(el);
  if (!rect) { rect = el.getBoundingClientRect(); layoutCache.set(el, rect); }
  return rect;
}
// When the element is removed from the DOM and dereferenced, its cache entry is collected
// automatically. With a Map, the cache would hold the element alive forever — a real leak.
```

### Generators (briefly)

A generator function (`function*`) can **pause** at each `yield` and resume where it left off. It
returns an iterator. The value is lazy sequences and infinite ones — you compute only what is
consumed.

```ts
function* idGenerator(): Generator<number> {
  let id = 1;
  while (true) yield id++;      // an INFINITE sequence that costs nothing until you pull from it
}
const ids = idGenerator();
ids.next().value;               // 1
ids.next().value;               // 2

function* take<T>(iter: Iterable<T>, n: number): Generator<T> {
  let i = 0;
  for (const v of iter) { if (i++ >= n) return; yield v; }
}
[...take(idGenerator(), 3)];    // [1, 2, 3]
```

In React you will almost never write one — but `redux-saga` is built entirely on generators (it
`yield`s *effect descriptions* and the middleware runs them, which is what makes sagas so testable),
and `async/await` is itself generators + a promise-driven trampoline under the hood. Knowing that
connection is the whole reason the question gets asked.

### Modules: ESM vs CJS, and tree shaking

| | **ESM** (`import`/`export`) | **CJS** (`require`/`module.exports`) |
|---|---|---|
| Resolution | **static** — the import graph is known before any code runs | **dynamic** — `require()` is a function call, evaluated at runtime |
| Binding | **live** bindings — the importer sees later mutations to an exported `let` | a **copy** of the value at require time |
| Loading | asynchronous, hoisted | synchronous |
| Top-level `await` | ✅ | ❌ |
| Tree-shakeable | ✅ | ❌ (not reliably) |

**Tree shaking** is dead-code elimination that is only possible *because* ESM is static. The bundler
can build the import graph without executing anything, see that `formatPrice` is imported and
`formatDate` is not, and drop the latter. `require()` cannot be analysed this way —
`require(someVariable)` is legal — so the bundler must keep everything.

**What kills tree shaking, in practice:**

1. **Side effects.** If a module does anything at import time (`window.foo = 1`, registering a
   polyfill, injecting CSS), the bundler cannot prove that dropping it is safe. Declare
   `"sideEffects": false` in `package.json` (or list the files that *do* have them) to tell it.
2. **CJS dependencies.** A library published only as CJS cannot be shaken. Check for an `"module"` /
   `"exports"` field before you add a dependency.
3. **`import * as X`** followed by dynamic access `X[key]` — the bundler cannot know which member
   you need.
4. **Barrel files** — see `docs/14-best-practices.md`. `export * from './Button'` in an
   `index.ts` (this project has one at `src/components/ui/index.ts`) is great DX and a real hazard:
   importing one component makes the bundler pull in and analyse the entire barrel, and if *any*
   module in it has a side effect, none of it can be dropped.

---

## 13. The "implement this" round

> Every one of these has been asked in a real 5-year React interview. Write them out until they
> are muscle memory.

### Currying

```ts
// Manual currying — the shape they want to see
const add = (a: number) => (b: number) => (c: number) => a + b + c;
add(1)(2)(3);   // 6
// Each arrow CLOSES OVER the previous argument (§1). Currying is closures, nothing else.

// Generic curry: collect args until you have enough, then call
function curry<T extends (...args: any[]) => any>(fn: T) {
  return function curried(this: unknown, ...args: unknown[]): unknown {
    if (args.length >= fn.length) return fn.apply(this, args);   // fn.length = arity
    return (...more: unknown[]) => curried.apply(this, [...args, ...more]);
  };
}

const volume = curry((l: number, w: number, h: number) => l * w * h);
volume(2)(3)(4);     // 24
volume(2, 3)(4);     // 24  — partial application in any grouping
volume(2)(3, 4);     // 24
```

### Memoize from scratch

```ts
function memoize<Args extends unknown[], R>(
  fn: (...args: Args) => R,
  keyFn: (...args: Args) => string = (...args) => JSON.stringify(args),
) {
  const cache = new Map<string, R>();

  return (...args: Args): R => {
    const key = keyFn(...args);
    if (cache.has(key)) return cache.get(key)!;   // `.has`, not `if (cache.get(key))` —
    const result = fn(...args);                   // otherwise a cached `undefined`/`0`/`''`
    cache.set(key, result);                       // is a cache MISS every time
    return result;
  };
}

const slowFib = (n: number): number => (n <= 1 ? n : slowFib(n - 1) + slowFib(n - 2));
const fib = memoize((n: number): number => (n <= 1 ? n : fib(n - 1) + fib(n - 2)));
//                                                       ^^^ recurse through the MEMOIZED
//                                                       version, or you memoize nothing
```

**Follow-ups they will ask:**
- *Unbounded cache = memory leak.* Cap it (LRU) or use a `WeakMap` keyed on an object argument.
- *`JSON.stringify` is not a sound key.* `{a:1,b:2}` and `{b:2,a:1}` stringify differently;
  functions and `undefined` vanish. For single-object args, `WeakMap` is strictly better.
- *This is what `useMemo` is,* with a cache size of exactly 1 and the dep array as the key.

### Deep clone from scratch

```ts
function deepClone<T>(value: T, seen = new WeakMap<object, unknown>()): T {
  // Primitives and functions: return as-is.
  if (value === null || typeof value !== 'object') return value;

  // CYCLES. `const a = {}; a.self = a;` — without this, infinite recursion → stack overflow.
  // A WeakMap of already-cloned objects is the standard fix, and mentioning it unprompted is
  // most of the point of the question.
  if (seen.has(value as object)) return seen.get(value as object) as T;

  if (value instanceof Date)   return new Date(value.getTime()) as T;
  if (value instanceof RegExp) return new RegExp(value.source, value.flags) as T;

  if (value instanceof Map) {
    const out = new Map();
    seen.set(value, out);
    for (const [k, v] of value) out.set(deepClone(k, seen), deepClone(v, seen));
    return out as T;
  }
  if (value instanceof Set) {
    const out = new Set();
    seen.set(value, out);
    for (const v of value) out.add(deepClone(v, seen));
    return out as T;
  }

  if (Array.isArray(value)) {
    const out: unknown[] = [];
    seen.set(value, out);                 // register BEFORE recursing — that's what breaks cycles
    value.forEach((item, i) => { out[i] = deepClone(item, seen); });
    return out as T;
  }

  // Preserve the prototype, so a class instance clones as an instance, not a plain object.
  const out = Object.create(Object.getPrototypeOf(value)) as Record<string, unknown>;
  seen.set(value as object, out);
  for (const key of Reflect.ownKeys(value as object)) {   // ownKeys includes Symbols
    const desc = Object.getOwnPropertyDescriptor(value, key)!;
    if ('value' in desc) desc.value = deepClone(desc.value, seen);
    Object.defineProperty(out, key, desc);                 // preserves getters, enumerability
  }
  return out as T;
}
```

**Then say:** "in real code I'd use `structuredClone` — it does all of this natively, in C++, and
handles `ArrayBuffer`/`Blob`/`File` too. I'd only hand-roll it if I needed to clone functions or
control the behaviour."

### Flatten from scratch

```ts
// Recursive
function flatten<T>(arr: unknown[], depth = 1): T[] {
  return arr.reduce<T[]>((acc, item) => {
    if (Array.isArray(item) && depth > 0) acc.push(...flatten<T>(item, depth - 1));
    else acc.push(item as T);
    return acc;
  }, []);
}

// Iterative — no recursion, so no stack overflow on a 100k-deep array.
// Mention this; it is the follow-up.
function flattenIterative<T>(input: unknown[]): T[] {
  const stack = [...input];
  const out: T[] = [];
  while (stack.length) {
    const next = stack.pop();
    if (Array.isArray(next)) stack.push(...next);   // push back to re-process
    else out.push(next as T);
  }
  return out.reverse();                             // `pop` walked it backwards
}

flatten([1, [2, [3, [4]]]], Infinity);              // [1, 2, 3, 4]
```

### A Promise polyfill (sketch)

Nobody expects a spec-compliant implementation in 20 minutes. They want to see that you understand
the **state machine**, that handlers registered on an *already-settled* promise still fire, and that
`.then` returns a **new** promise for chaining.

```ts
type State = 'pending' | 'fulfilled' | 'rejected';

class MyPromise<T> {
  private state: State = 'pending';
  private value?: T;
  private reason?: unknown;
  // Handlers registered BEFORE settlement. This queue is the whole trick.
  private callbacks: Array<() => void> = [];

  constructor(executor: (resolve: (v: T) => void, reject: (e: unknown) => void) => void) {
    const resolve = (v: T) => this.settle('fulfilled', () => { this.value  = v; });
    const reject  = (e: unknown) => this.settle('rejected',  () => { this.reason = e; });
    // A throw inside the executor is an implicit rejection.
    try { executor(resolve, reject); } catch (e) { reject(e); }
  }

  private settle(state: State, assign: () => void) {
    if (this.state !== 'pending') return;   // ONE-WAY LATCH: settle exactly once, ever
    this.state = state;
    assign();
    this.callbacks.forEach((cb) => queueMicrotask(cb));   // ← MICROTASK, not setTimeout (§3)
    this.callbacks = [];
  }

  then<U>(onFulfilled?: (v: T) => U, onRejected?: (e: unknown) => U): MyPromise<U> {
    // .then returns a NEW promise — that is what makes chaining work.
    return new MyPromise<U>((resolve, reject) => {
      const run = () => {
        try {
          if (this.state === 'fulfilled') {
            // No handler? Pass the value straight through (that's why `.then(null).then(f)` works).
            resolve(onFulfilled ? onFulfilled(this.value as T) : (this.value as unknown as U));
          } else {
            // No rejection handler? Propagate the rejection down the chain.
            if (onRejected) resolve(onRejected(this.reason));
            else reject(this.reason);
          }
        } catch (e) {
          reject(e);   // a throw inside a handler rejects the NEXT promise in the chain
        }
      };

      // Already settled → schedule immediately. Still pending → queue for later.
      // Either way it runs as a MICROTASK, never synchronously. That guarantee is the spec.
      if (this.state === 'pending') this.callbacks.push(run);
      else queueMicrotask(run);
    });
  }

  catch<U>(onRejected: (e: unknown) => U) { return this.then(undefined, onRejected); }
  finally(onFinally: () => void) {
    return this.then(
      (v) => { onFinally(); return v; },
      (e) => { onFinally(); throw e; },
    );
  }

  static resolve<T>(v: T) { return new MyPromise<T>((res) => res(v)); }
  static reject(e: unknown) { return new MyPromise<never>((_, rej) => rej(e)); }

  static all<T>(promises: MyPromise<T>[]): MyPromise<T[]> {
    return new MyPromise((resolve, reject) => {
      const results: T[] = new Array(promises.length);
      let remaining = promises.length;
      if (remaining === 0) return resolve([]);
      promises.forEach((p, i) => {
        p.then((v) => {
          results[i] = v;           // index, not push — ORDER must match the input
          if (--remaining === 0) resolve(results);
        }, reject);                 // the first rejection rejects the whole thing (fail-fast)
      });
    });
  }
}
```

The three things a good answer hits: **the one-way latch** (settle once), **the pending-callbacks
queue** (so `.then` on a not-yet-settled promise works, and `.then` on an *already*-settled one
still fires asynchronously), and **microtask scheduling** (never `setTimeout`, never synchronous).

---

## 14. TypeScript

### `interface` vs `type`

### 🇬🇧 English

They overlap almost completely. The real differences:

- **`interface` supports declaration merging** — declare it twice and the members merge. This is
  how you augment a third-party library's types. `type` throws a duplicate-identifier error.
- **`type` can express things `interface` cannot**: unions, intersections, tuples, mapped types,
  conditional types, template literal types, and aliases of primitives.
- `interface` uses `extends`; `type` uses `&`. `extends` gives better error messages and is
  slightly faster for the compiler on large hierarchies, because it caches the resolved shape.

**Practical rule:** `interface` for object shapes that something might want to extend or augment
(component props, API models). `type` for everything else — unions, function types, utility
compositions.

### 🇮🇳 हिंदी

दोनों लगभग एक जैसे हैं। असली फ़र्क़ सिर्फ़ ये:

- **`interface` में declaration merging होता है** — एक ही नाम से दो बार declare करो, members merge हो
  जाते हैं। किसी third-party library के types को augment करने का यही तरीक़ा है। `type` इसमें
  duplicate-identifier error देगा।
- **`type` वो चीज़ें express कर सकता है जो `interface` नहीं कर सकता**: unions, intersections, tuples,
  mapped types, conditional types, template literal types, और primitives के aliases।
- `interface` `extends` इस्तेमाल करता है, `type` `&`. बड़े hierarchies पर `extends` के error messages
  बेहतर होते हैं और compiler के लिए थोड़ा तेज़ भी।

**व्यावहारिक नियम:** object shapes के लिए `interface` (component props, API models)। बाक़ी सब के लिए
`type` — unions, function types, utility compositions।

```ts
// interface: merges. This is how you add a field to Express's Request, or to Window.
interface Window { __APP_VERSION__: string; }   // merged with the DOM lib's Window

// type: expresses what interface cannot
type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'rating_desc' | 'title_asc';
type Handler = (e: React.MouseEvent<HTMLButtonElement>) => void;
type Nullable<T> = T | null;
```

(`ProductSort` above is real — it is defined in `src/types/api.ts` and parsed defensively in
`src/features/products/hooks/useProductFilters.ts`, because the URL is untrusted input.)

### Generics

```ts
// A generic is a TYPE PARAMETER — the function works for any T and PRESERVES it.
function first<T>(arr: T[]): T | undefined { return arr[0]; }
first([1, 2, 3]);        // number | undefined  — T was INFERRED as number

// Constraints: "T must have at least these members"
function byId<T extends { id: number }>(items: T[], id: number): T | undefined {
  return items.find((item) => item.id === id);   // ✅ .id is guaranteed to exist
}

// keyof + generic constraint: the classic type-safe property getter
function get<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}
const price = get(product, 'price');   // number — not `any`, not `unknown`
get(product, 'nope');                  // 💥 compile error: not a key of Product

// This project's real generic hooks:
//   useDebounce<T>(value: T, delay: number): T                  — src/hooks/useDebounce.ts
//   useLocalStorage<T>(key: string, initial: T)                 — src/hooks/useLocalStorage.ts
//   api.get<T>(url): Promise<T>                                 — src/lib/apiClient.ts
```

### Unions, intersections, and **discriminated unions**

> Discriminated unions are the single most useful TypeScript feature for React, and they are a
> *perfect* fit for a reducer's action type. Learn this one properly.

**English.** A **discriminated union** is a union of object types that all share a **literal**
property (the *discriminant*, conventionally `type` or `kind`). Because the discriminant is a
literal type, TypeScript can narrow the whole union from a single `switch` on it — inside each
`case`, the object is narrowed to exactly that member, and its payload is fully typed. Add
`never`-exhaustiveness and the compiler will *force* you to handle every new action you add.

**हिंदी.** **Discriminated union** का मतलब है — object types का ऐसा union जिनमें एक common **literal**
property हो (`type` या `kind`), जिसे discriminant कहते हैं। चूँकि वो property literal type है, TypeScript
सिर्फ़ उसी पर `switch` करके पूरे union को narrow कर देता है — हर `case` के अंदर object उसी एक member तक
सिमट जाता है और उसका payload पूरी तरह typed हो जाता है। ऊपर से `never`-exhaustiveness जोड़ दो, तो compiler
आपको **मजबूर** करेगा कि नया action जोड़ने पर उसे handle भी करें। **यही reducer के लिए perfect fit है।**

```ts
// ❌ The un-typed reducer everybody writes first
interface BadAction {
  type: string;
  payload?: any;      // 🔴 `any`. The compiler now protects nothing.
}
// In the reducer, `action.payload` is `any` in EVERY branch. Typo `action.paylod` compiles.

// ✅ A discriminated union
type CartAction =
  | { type: 'ADD_ITEM';     product: Product; quantity: number }
  | { type: 'REMOVE_ITEM';  productId: number }
  | { type: 'SET_QUANTITY'; productId: number; quantity: number }
  | { type: 'CLEAR' };                                    // note: no payload at all

function cartReducer(state: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case 'ADD_ITEM':
      // ✅ action is narrowed to the ADD_ITEM member. `action.product` and `action.quantity`
      //    exist and are typed. `action.productId` is a COMPILE ERROR here.
      return [...state, toLine(action.product, action.quantity)];

    case 'REMOVE_ITEM':
      return state.filter((l) => l.productId !== action.productId);

    case 'SET_QUANTITY':
      return state.map((l) =>
        l.productId === action.productId ? { ...l, quantity: action.quantity } : l,
      );

    case 'CLEAR':
      return [];

    default: {
      // EXHAUSTIVENESS CHECK. If every case is handled, `action` is narrowed to `never`
      // here and this compiles. Add a new member to CartAction and forget to handle it, and
      // `action` is that member, which is not assignable to `never` → COMPILE ERROR, at the
      // exact spot, before it ever runs. This is the whole payoff.
      const _exhaustive: never = action;
      return state;
    }
  }
}
```

`src/context/ToastContext.tsx` uses exactly this shape:
`type ToastAction = { type: 'PUSH'; toast: Toast } | { type: 'DISMISS'; id: string }`.
Redux Toolkit gives you the same guarantee for free via `PayloadAction<T>` — see
`src/store/cartSlice.ts`.

**The other everyday use: modelling async state so impossible states are unrepresentable.**

```ts
// ❌ Four booleans = 16 combinations, 12 of which are nonsense (loading AND error?)
interface BadState { data?: Product[]; loading: boolean; error?: Error; }

// ✅ Four states, and only four. `data` literally does not exist unless status is 'success'.
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error';   error: Error };

function ProductList({ state }: { state: AsyncState<Product[]> }) {
  if (state.status === 'idle')    return null;
  if (state.status === 'loading') return <Skeleton />;
  if (state.status === 'error')   return <ErrorState error={state.error} />;   // ✅ .error typed
  return <Grid products={state.data} />;    // ✅ .data typed — you CANNOT reach here otherwise
}
```

### `unknown` vs `any` vs `never`

| | `any` | `unknown` | `never` |
|---|---|---|---|
| Means | "turn off the compiler" | "I don't know yet — narrow me first" | "this cannot happen" |
| Assign *to* it | anything | anything | nothing |
| Assign it *to* something else | ✅ anything (this is the danger) | ❌ only after narrowing | ✅ anything |
| Call/index it | ✅ (crashes at runtime) | ❌ compile error | n/a |

```ts
// `any` is contagious. It spreads through your codebase and silently disables every check.
const data: any = await res.json();
data.products.map((p) => p.titel.toUpperCase());   // compiles. crashes. twice.

// `unknown` is honest. It forces you to prove the shape before you use it.
const data: unknown = await res.json();
data.products;                                     // 💥 compile error — good!

if (isProductList(data)) {                         // a type guard
  data.forEach((p) => console.log(p.title));       // ✅ narrowed to Product[]
}

function isProductList(v: unknown): v is Product[] {   // ← the `v is T` return type IS the guard
  return Array.isArray(v) && v.every((x) => typeof x === 'object' && x !== null && 'id' in x);
}

// `never` — a function that never returns normally, and the exhaustiveness check above.
function assertNever(x: never): never { throw new Error(`Unexpected: ${JSON.stringify(x)}`); }
```

`src/store/persistence.ts` in this project is a live example: it parses `localStorage` into
`unknown`, then runs every entry through an `isCartLine(value: unknown): value is CartLine` guard
before it reaches the reducer — because the user can hand-edit localStorage and a malformed entry
would otherwise be a white-screen crash on next boot. **Any data crossing a trust boundary
(network, localStorage, the URL, `postMessage`) is `unknown` until proven otherwise.** For real
schemas, use **Zod** — this project does, in `src/features/checkout/schema/checkoutSchema.ts` and
`src/features/auth/schema/authSchema.ts`, and derives the TS type from the schema with
`z.infer<typeof schema>` so there is exactly one source of truth.

### Type narrowing — every mechanism

```ts
function render(value: string | number | Product[] | null | undefined) {
  if (value == null) return null;                  // narrows out BOTH null and undefined
  if (typeof value === 'string') return value.toUpperCase();   // typeof guard
  if (typeof value === 'number') return value.toFixed(2);
  if (Array.isArray(value))      return value.length;          // Array.isArray is a guard
  return null;
}

// `in` operator
function area(shape: { radius: number } | { width: number; height: number }) {
  if ('radius' in shape) return Math.PI * shape.radius ** 2;   // narrowed
  return shape.width * shape.height;
}

// instanceof
if (error instanceof ApiError) console.log(error.code);   // src/lib/queryClient.ts does this

// Truthiness — but beware: it does NOT narrow out 0 or ''
if (product.stock) { /* stock is number, but 0 was silently excluded — often a bug! */ }
if (product.stock !== undefined) { /* ✅ explicit */ }

// Assertion functions
function assertIsProduct(v: unknown): asserts v is Product {
  if (typeof v !== 'object' || v === null || !('id' in v)) throw new Error('Not a Product');
}
assertIsProduct(raw);
raw.title;   // ✅ narrowed for the rest of the scope
```

### Utility types

```ts
interface Product {
  id: number; title: string; slug: string; price: number;
  stock: number; imageUrl: string; description: string;
}

Partial<Product>              // every field optional   — a PATCH body, a form draft
Required<Product>             // every field required
Readonly<Product>             // every field readonly
Pick<Product, 'id' | 'title'> // { id: number; title: string }        — a list-view projection
Omit<Product, 'description'>  // everything EXCEPT description        — a card view
Record<string, Product>       // { [k: string]: Product }             — a lookup table
Record<ProductSort, string>   // ✅ keys are EXHAUSTIVE over the union — add a sort and this
                              //    object is a compile error until you handle it. Great for
                              //    label maps and CSS-class maps.
Exclude<ProductSort, 'newest'>       // the union minus 'newest'
Extract<ProductSort, `price_${string}`>  // 'price_asc' | 'price_desc' (template literal!)
NonNullable<Product | null>          // Product
ReturnType<typeof createQueryClient> // QueryClient — infer a type instead of writing it
Parameters<typeof api.get>           // [url: string, config?: AxiosRequestConfig]
Awaited<ReturnType<typeof fetchProducts>>  // unwraps the Promise

// `ReturnType` in the wild — src/store/index.ts derives the store types instead of hand-writing
// them, so they can NEVER drift from the actual reducer map:
export type AppStore  = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
```

### `as const`

```ts
// ❌ Without it, TypeScript WIDENS literals to their base type
const sorts = ['newest', 'price_asc'];              // string[]  — the literals are lost
const config = { retries: 3, mode: 'strict' };      // { retries: number; mode: string }

// ✅ `as const` makes everything deeply readonly and keeps the literal types
const SORTS = ['newest', 'price_asc', 'price_desc'] as const;
// readonly ['newest', 'price_asc', 'price_desc']
type Sort = typeof SORTS[number];                   // 'newest' | 'price_asc' | 'price_desc'
// ← Deriving the UNION from the ARRAY means the runtime list and the type can never disagree.
//   Add a sort to the array and the type updates itself. This is the pattern to reach for.

// Also: `as const` is how you return a TUPLE from a custom hook instead of an array.
function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = useCallback(() => setOn((v) => !v), []);
  return [on, toggle] as const;   // readonly [boolean, () => void]
}                                 // Without `as const`: (boolean | (() => void))[]  — useless.
const [isOpen, toggleOpen] = useToggle();   // ✅ isOpen: boolean, toggleOpen: () => void
// src/hooks/useLocalStorage.ts returns `[stored, setValue, remove] as const` for exactly this.
```

### Typing React properly

```tsx
import type {
  ReactNode, ComponentPropsWithoutRef, ComponentPropsWithRef,
  ChangeEvent, FormEvent, MouseEvent, KeyboardEvent, Ref,
} from 'react';

/* ---------- Props: extend the underlying element ---------- */

// ✅ This is the pattern. The consumer gets `disabled`, `onClick`, `aria-label`, `type`,
//    `form`, and every other real <button> attribute — for free, correctly typed, forever.
interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export function Button({ variant = 'primary', size = 'md', isLoading, className, children, ...rest }: ButtonProps) {
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} disabled={isLoading || rest.disabled} {...rest}>
      {isLoading ? <Spinner size="sm" /> : children}
    </button>
  );
}
// See the real one: src/components/ui/Button.tsx

/* ---------- children ---------- */

interface CardProps {
  children: ReactNode;          // ✅ anything renderable: elements, strings, numbers,
                                //    arrays, fragments, null, undefined, booleans
  // ❌ NOT React.FC<Props> — it is not wrong any more (the implicit `children` was removed
  //    in @types/react 18), but it adds nothing and it makes generic components awkward.
  //    Just annotate the props parameter.
  // ❌ NOT JSX.Element — that rejects strings, arrays and null.
}

/* ---------- refs (React 19: `ref` is a normal prop, no forwardRef needed) ---------- */

interface InputProps extends ComponentPropsWithoutRef<'input'> {
  label: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;   // React 19 — `ref` is just a prop now
}

// The two flavours of useRef, and the difference matters:
const inputRef  = useRef<HTMLInputElement>(null);  // DOM ref → RefObject<HTMLInputElement | null>
const timerRef  = useRef<number | null>(null);     // mutable instance variable
const countRef  = useRef(0);                       // MutableRefObject<number> — inferred

/* ---------- events: let React infer, or annotate the ELEMENT ---------- */

// ✅ Inline — React infers the event type from the element. Zero annotation needed.
<input onChange={(e) => setQuery(e.target.value)} />        // e: ChangeEvent<HTMLInputElement>

// ✅ Extracted — you must annotate, and you annotate the ELEMENT, not the event name
function handleChange(e: ChangeEvent<HTMLInputElement>)  { setQuery(e.target.value); }
function handleSubmit(e: FormEvent<HTMLFormElement>)     { e.preventDefault(); }
function handleClick(e: MouseEvent<HTMLButtonElement>)   { e.stopPropagation(); }
function handleKey(e: KeyboardEvent<HTMLInputElement>)   { if (e.key === 'Escape') clear(); }

// ⚠️ `e.target` vs `e.currentTarget`:
//    currentTarget = the element the handler is ATTACHED to (correctly typed)
//    target        = the element that was actually CLICKED (could be a child — typed as
//                    EventTarget, so you have to narrow it)

/* ---------- generic components ---------- */

interface ListProps<T> {
  items: T[];
  renderItem: (item: T) => ReactNode;
  getKey: (item: T) => string | number;
}

export function List<T>({ items, renderItem, getKey }: ListProps<T>) {
  return <ul>{items.map((item) => <li key={getKey(item)}>{renderItem(item)}</li>)}</ul>;
}
// <List items={products} renderItem={(p) => p.title} getKey={(p) => p.id} />
//                                     ^ p is inferred as Product. No annotation at the call site.
```

**A note on `verbatimModuleSyntax`.** This project has it on (see `tsconfig.app.json`), which means
type-only imports **must** be written `import type { Foo } from '…'`. It is not stylistic: with the
flag on, a value-import that only carries types is a compile error, because the bundler cannot know
to erase it. You will see `import type { ReactNode } from 'react'` everywhere in this codebase for
exactly that reason.

### Interview Q&A

**Q: `interface` vs `type`? (Basic)**
Nearly interchangeable for object shapes. `interface` supports declaration merging (needed to
augment third-party types) and uses `extends`. `type` can do unions, intersections, tuples, mapped
and conditional types, which `interface` cannot. Use `interface` for extensible object shapes and
`type` for everything else.

**Q: `unknown` vs `any`? (Intermediate)**
`any` disables type checking and is *assignable to anything*, so it silently spreads. `unknown` is
the type-safe top type: anything is assignable *to* it, but it is assignable *to nothing* until you
narrow it with a guard. Use `unknown` for every value crossing a trust boundary — API responses,
`localStorage`, URL params, `catch` clauses.

**Q: What's a discriminated union and why is it perfect for a reducer? (Intermediate/Advanced)**
A union of object types sharing a literal discriminant property (`type`). A `switch` on the
discriminant narrows the whole union, so each branch sees exactly the payload that action carries.
Combined with a `never` exhaustiveness check in the `default`, the compiler *forces* you to handle
every action you add — turning "I forgot a case" from a runtime bug into a compile error.
`src/context/ToastContext.tsx` is a live example.

**Q: How do you type a component that wraps a `<button>`? (Intermediate)**
`interface Props extends ComponentPropsWithoutRef<'button'>` and spread `...rest` onto the element.
You inherit every real button attribute, correctly typed, and you never have to add
`onFocus`/`aria-*`/`form` by hand. See `src/components/ui/Button.tsx`.

**Q: What does `as const` do? (Intermediate)**
It prevents literal widening and makes the value deeply `readonly`. Two everyday uses: deriving a
union type from a runtime array (`type Sort = typeof SORTS[number]`), so the list and the type can
never drift apart; and returning a **tuple** from a custom hook so destructuring gives you the right
type per position instead of a union.

---

## Where to go next

- **`docs/12-react-internals.md`** — the VDOM, Fiber, reconciliation, how hooks are actually stored,
  batching, concurrent rendering, Suspense, RSC.
- **`docs/13-interview-question-bank.md`** — the full question bank with model answers.
- **`docs/14-best-practices.md`** — architecture, folder structure, code review, and an honest list
  of what this project would do differently in production.
</content>
</invoke>
