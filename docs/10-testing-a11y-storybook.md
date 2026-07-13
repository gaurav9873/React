# 10 — Testing, Accessibility & Storybook

> **Is document mein / In this document:** what to test and what not to; Vitest + React
> Testing Library; MSW; accessibility from semantics up to a working focus trap; and
> Storybook as a development environment, a living spec, **and a test runner**. Har topic
> Hindi aur English dono mein.

---

## Table of contents

**Testing**
1. [The testing trophy — what to write, and how much](#1-the-testing-trophy--what-to-write-and-how-much)
2. [Vitest + React Testing Library setup](#2-vitest--react-testing-library-setup)
3. [Test behaviour, not implementation](#3-test-behaviour-not-implementation)
4. [Queries: `getByRole` and the priority order](#4-queries-getbyrole-and-the-priority-order)
5. [`userEvent` vs `fireEvent`](#5-userevent-vs-fireevent)
6. [`findBy*` vs `waitFor` vs `getBy*`](#6-findby-vs-waitfor-vs-getby)
7. [Testing hooks with `renderHook`](#7-testing-hooks-with-renderhook)
8. [Mocking the network with MSW](#8-mocking-the-network-with-msw)
9. [The custom `render` wrapper (React Query + Redux + Router)](#9-the-custom-render-wrapper-react-query--redux--router)
10. [What NOT to test — and why snapshots rot](#10-what-not-to-test--and-why-snapshots-rot)

**Accessibility**
11. [Semantic HTML first, and ARIA's first rule](#11-semantic-html-first-and-arias-first-rule)
12. [Labels, `aria-describedby`, and error announcement](#12-labels-aria-describedby-and-error-announcement)
13. [`role="alert"` / `aria-live` — polite vs assertive](#13-rolealert--aria-live--polite-vs-assertive)
14. [Focus management: modals, and SPA route changes](#14-focus-management-modals-and-spa-route-changes)
15. [Keyboard operability and visible focus](#15-keyboard-operability-and-visible-focus)
16. [Skip links, contrast, `prefers-reduced-motion`, sr-only](#16-skip-links-contrast-prefers-reduced-motion-sr-only)
17. [How to actually TEST accessibility](#17-how-to-actually-test-accessibility)

**Storybook**
18. [What Storybook is for](#18-what-storybook-is-for)
19. [CSF3, args, argTypes, autodocs](#19-csf3-args-argtypes-autodocs)
20. [Decorators — providers and the theme toolbar](#20-decorators--providers-and-the-theme-toolbar)
21. [Play functions: stories as interaction tests](#21-play-functions-stories-as-interaction-tests)
22. [Running stories as tests, and the a11y addon that FAILS the build](#22-running-stories-as-tests-and-the-a11y-addon-that-fails-the-build)

---

# TESTING

## 1. The testing trophy — what to write, and how much

### 🇬🇧 English

**Concept.** The old **testing pyramid** says: lots of unit tests, some integration, few E2E. Kent C.
Dodds' **testing trophy** reshapes it for frontend work:

```
        /‾‾‾‾‾‾‾‾\        E2E          — few. Slow, flaky, but they test the real thing.
       /  E2E     \
      /────────────\
     /              \     INTEGRATION  — MOST OF YOUR TESTS LIVE HERE.
    /  INTEGRATION   \                   Render a component with its real children,
   /                  \                  its real store, and a mocked network.
  /────────────────────\
 /        UNIT          \  UNIT         — pure functions, hooks, reducers.
/________________________\
|      STATIC (TS)       |  STATIC      — TypeScript + lint. Free, instant, catches typos.
```

**Why integration, and not units, is the fat part.** Because **a React component's units are not
independently meaningful.** A test that asserts "when `setIsOpen(true)` is called, `isOpen` is `true`"
tests React, not you. The thing that can actually break — and the thing a user notices — is *"clicking the
button opens the dialog, the dialog has a name, and Escape closes it."* That is an integration test, and it
gives you **far more confidence per line** than ten unit tests around it.

**The guiding number:** *confidence per unit of maintenance cost.* A test that fails when you rename an
internal variable has **negative value** — it costs you time and tells you nothing. A test that fails when
the checkout button stops working has enormous value. Write the second kind.

**This project.** `package.json:13-16` and `vite.config.ts:43-71` define **two Vitest projects**:
- `unit` — jsdom, for hooks, reducers, utils and component integration tests (`src/**/*.{test,spec}.{ts,tsx}`).
- `storybook` — **every story, run as a real browser test** through Playwright + `@storybook/addon-vitest`.

That second project is the interesting one: it means the component library's stories are **not just docs,
they are the integration test suite** — see §22.

### 🇮🇳 हिंदी

**Concept.** Purana **testing pyramid** kehta hai: bahut saare unit tests, thode integration, bahut kam E2E.
Kent C. Dodds ka **testing trophy** isko frontend ke liye badal deta hai: sabse zyada **integration**, phir
unit, upar E2E, aur neeche **static** (TypeScript + lint, jo muft aur turant hai).

**Integration hi mota hissa kyun hai, unit kyun nahi.** Kyunki **React component ki "units" apne aap mein
koi matlab nahi rakhtin.** Aisa test jo kehta hai "`setIsOpen(true)` bulaya to `isOpen` `true` ho gaya" —
woh React ko test kar raha hai, aapko nahi. Jo cheez sach mein toot sakti hai — aur jo user ko dikhti hai —
woh hai *"button click karne par dialog khulta hai, dialog ka naam hai, aur Escape usko band karta hai."*
Woh integration test hai, aur woh **har line par kahin zyada bharosa** deta hai.

**Guiding number:** *maintenance cost ke badle kitna bharosa.* Jo test tab fail hota hai jab aap koi
internal variable ka naam badalte ho, uski value **negative** hai — woh aapka waqt leta hai aur bataata kuch
nahi. Jo test tab fail hota hai jab checkout button kaam karna band kar de, uski value bahut hai. **Doosri
tarah ke test likho.**

**Is project mein.** `vite.config.ts:43-71` mein **do Vitest projects** hain: `unit` (jsdom) aur `storybook`
(har story ek **asli browser test**, Playwright se). Doosra wala dilchasp hai: component library ki stories
sirf docs nahi, **integration test suite** hain — §22 dekhiye.

---

## 2. Vitest + React Testing Library setup

### 🇬🇧 English

**Vitest** is Jest's API with Vite's transform pipeline — so it uses **your existing `vite.config.ts`**
(aliases, plugins, env) with no duplicate configuration, and it is fast because it uses esbuild + native ESM.

**React Testing Library** renders your component into a real DOM (jsdom) and gives you queries that find
elements **the way a user would**.

**The setup file is where the environment lies get patched.** jsdom is not a browser — it has **no layout
engine**, so anything that measures or observes the page simply does not exist there.

`src/test/setup.ts`:
- `:1` — `import '@testing-library/jest-dom/vitest'` → the matchers (`toBeInTheDocument`, `toHaveFocus`, `toHaveAccessibleName`…).
- `:7-9` — `afterEach(cleanup)`. **Without an explicit unmount, the next test inherits the previous test's tree and queries start matching stale nodes.** This is the source of the maddening "my test passes alone and fails in the suite" bug.
- `:14-26` — `window.matchMedia` is **not implemented in jsdom**, and `useMediaQuery` uses it.
- `:28-38` — `IntersectionObserver` — same, and the infinite-scroll sentinel needs it.
- `:39-43` — `ResizeObserver`.
- `:46` — `scrollTo` — "jsdom has no layout engine, so `scrollTo` is undefined and router navigations throw." (That is `AppLayout.tsx:27`, from doc 07.)

Stubbing these **once, centrally** rather than per test is the right call: they are properties of the
*environment*, not of any one test.

**`vite.config.ts:43-71`** — the two projects. Note `extends: true` on both, which is what inherits the
aliases (`@/`) and plugins from the main config.

### 🇮🇳 हिंदी

**Vitest** = Jest ki API + Vite ka transform pipeline. Yaani **aapka maujooda `vite.config.ts`** (aliases,
plugins, env) hi chalta hai, alag config nahi banani padti.

**React Testing Library** component ko asli DOM (jsdom) mein render karti hai aur aisi queries deti hai jo
elements ko **waise dhoondti hain jaise user dhoondta hai**.

**Setup file wahan hai jahan environment ke jhooth patch hote hain.** jsdom browser nahi hai — usme **layout
engine hai hi nahi**, to jo bhi cheez page ko naapti ya observe karti hai, wahan hoti hi nahi.

`src/test/setup.ts:7-9` — `afterEach(cleanup)`. **Bina explicit unmount ke agla test pichhle test ka tree
inherit kar leta hai aur queries purane nodes se match karne lagti hain.** Yahi "akela chalta hai, suite mein
fail hota hai" wali pagal kar dene wali bug ki jad hai. `:14-46` — `matchMedia`,
`IntersectionObserver`, `ResizeObserver`, `scrollTo` — sab jsdom mein nahi hain, isliye **ek jagah, centrally**
stub kiye gaye hain: yeh *environment* ki property hain, kisi ek test ki nahi.

---

## 3. Test behaviour, not implementation

### 🇬🇧 English

**The guiding principle, and it is the sentence RTL was built around:**

> **The more your tests resemble the way your software is used, the more confidence they can give you.**
> — Kent C. Dodds

**Implementation details** are things the **user cannot observe**: the name of a state variable, whether you
used `useState` or `useReducer`, a CSS class, a component's internal method, the shape of a prop you pass to a
child. Testing them means:

- **False negatives.** You refactor `useState` → `useReducer`, change nothing a user sees, and **twelve tests
  go red.** The tests are now an obstacle to improving the code — which is the exact opposite of their job.
- **False positives.** The class `is-open` is present, so the test passes. But `display: none` is also set, so
  the user sees **nothing**. The test is green and the feature is broken.

**Behaviour** is what the user can observe: text on screen, a control that is enabled or disabled, focus
position, an announcement, a request that was sent.

```tsx
// ❌ IMPLEMENTATION — brittle and misleading.
expect(wrapper.find('.modal-overlay')).toHaveLength(1);          // a class name
expect(component.state('isOpen')).toBe(true);                    // internal state
expect(mockSetIsOpen).toHaveBeenCalledWith(true);                // an internal callback

// ✅ BEHAVIOUR — survives every refactor that keeps the app working.
await userEvent.click(screen.getByRole('button', { name: /remove from cart/i }));
expect(await screen.findByRole('dialog', { name: /remove from cart\?/i })).toBeVisible();
await userEvent.keyboard('{Escape}');
expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
```

**The test to run in your head:** *"If I rewrote this component from scratch with the same behaviour, would my
test still pass?"* If no, you tested the implementation.

### 🇮🇳 हिंदी

**Guiding principle:**

> **Aapke tests jitna asli istemaal se milte-julte honge, utna zyada bharosa denge.**

**Implementation details** woh cheezein hain jo **user ko dikhti hi nahi**: state variable ka naam, `useState`
use kiya ya `useReducer`, koi CSS class, component ka internal method. Unko test karne ka nateeja:

- **False negatives.** Aap `useState` ko `useReducer` mein badalte ho, user ko kuch farak nahi padta, aur
  **baarah tests laal ho jaate hain.** Ab tests code sudhaarne ke raaste ka rodha hain — bilkul ulta kaam.
- **False positives.** `is-open` class maujood hai, to test paas. Par `display: none` bhi laga hai, to user ko
  **kuch dikh hi nahi raha.** Test hara hai aur feature toota hua.

**Behaviour** woh hai jo user dekh sakta hai: screen par text, enabled/disabled control, focus kahan hai, kya
announce hua, kaunsi request gayi.

**Dimaag mein chalane wala test:** *"Agar main is component ko shuru se dobara likhoon, wahi behaviour ke saath,
to kya mera test phir bhi paas hoga?"* Agar nahi — aapne implementation test kiya hai.

---

## 4. Queries: `getByRole` and the priority order

### 🇬🇧 English

**The priority order, and it is not arbitrary:**

1. **`getByRole`** — `getByRole('button', { name: /add to cart/i })`. **Use this first, always.**
2. `getByLabelText` — form fields.
3. `getByPlaceholderText` — only if there is genuinely no label (there almost always should be).
4. `getByText` — non-interactive content.
5. `getByDisplayValue`, `getByAltText`, `getByTitle`.
6. **`getByTestId`** — **the escape hatch.** Use when nothing else works, and know that it is a compromise.

**Why role queries are the accessible-by-default choice — and this is the point of the whole section.**

`getByRole('button', { name: 'Save' })` asks the **accessibility tree**: *is there an element that a screen
reader would announce as a button named "Save"?*

**That is exactly the question a screen-reader user's software asks.** So:

- If your `<div onClick>` is not a button, **the query fails** — and it fails for the same reason a screen
  reader user cannot use it. **The test failure IS an accessibility bug report.**
- If your icon-only button has no accessible name, **the query fails.** Same.
- If your input has no label, `getByRole('textbox', { name: /email/i })` **fails.** Same.

**Querying by role means your test suite is also, for free, a partial accessibility audit.** That is the single
best argument for it, and it is the one to give.

Contrast `getByTestId('submit-btn')`: it will happily find a `<div>` with no role, no name, no keyboard
handler, and no way for anyone using assistive tech to activate it. The test passes. **The button does not
work.**

**`{ name: ... }` is the accessible name**, computed from the content, `aria-label`, `aria-labelledby` or the
associated `<label>` — following the same algorithm the browser uses. It is not `element.name`.

**This project.** `src/components/ui/Modal.stories.tsx:168-171` queries `findByRole('dialog')` and asserts
`toHaveAccessibleName('Remove from cart?')` — a single assertion that verifies both that the dialog rendered
and that it is **named**, which is a WCAG requirement for a dialog.

### 🇮🇳 हिंदी

**Priority order:** `getByRole` (**hamesha pehle**) → `getByLabelText` → `getByPlaceholderText` →
`getByText` → … → **`getByTestId` (escape hatch, aur woh ek samjhauta hai)**.

**Role queries "accessible-by-default" kyun hain — aur yahi is section ka poora point hai.**

`getByRole('button', { name: 'Save' })` **accessibility tree** se poochhta hai: *kya koi aisa element hai jise
screen reader "Save" naam ka button batayega?*

**Bilkul yahi sawaal screen-reader user ka software poochhta hai.** To:

- Agar aapka `<div onClick>` button nahi hai, to **query fail** ho jaayegi — aur usi wajah se fail hogi jis
  wajah se screen-reader user usko istemaal nahi kar sakta. **Test ka failure hi ek accessibility bug report
  hai.**
- Icon-only button ka accessible name nahi hai? **Fail.** Input ka label nahi hai? **Fail.**

**Role se query karne ka matlab hai ki aapka test suite muft mein ek aadha accessibility audit bhi hai.** Yahi
sabse achhi dalil hai.

Iske ulta `getByTestId('submit-btn')` khushi-khushi ek aisa `<div>` dhoondh lega jiska na role hai, na naam, na
keyboard handler. **Test paas. Button kaam nahi karta.**

**Is project mein.** `Modal.stories.tsx:168-171` — `findByRole('dialog')` aur `toHaveAccessibleName(...)`.

---

### Common mistake — testId instead of role

```tsx
// ❌ Passes for a broken button. The div has no role, is not focusable,
// does not respond to Enter/Space, and is invisible to a screen reader.
<div data-testid="submit" onClick={handleSubmit}>Submit</div>
expect(screen.getByTestId('submit')).toBeInTheDocument();

// ✅ Fails until the button is a real, named, keyboard-operable button.
<button type="submit">Submit</button>
await userEvent.click(screen.getByRole('button', { name: /submit/i }));
```

---

## 5. `userEvent` vs `fireEvent`

### 🇬🇧 English

| | `fireEvent` | `userEvent` |
|---|---|---|
| What it does | Dispatches **one** DOM event | Simulates **what a real user does**, which is many events |
| `click` | `click` | `pointerover`, `pointerenter`, `pointerdown`, `mousedown`, **`focus`**, `pointerup`, `mouseup`, `click` |
| `type` | you dispatch `change` yourself | `keydown`, `keypress`, `input`, `keyup` — **per character** |
| Respects `disabled`? | **No — it fires anyway** | **Yes — a disabled button does not click** |
| Respects `pointer-events: none`? | No | Yes |
| Async? | No | **Yes — always `await` it** |

**Use `userEvent`. Nearly always.**

**The failures `fireEvent` hides:**
- **It does not focus.** `fireEvent.click(button)` fires a click *without* focusing the element. So a test for
  "clicking Save then pressing Tab moves to Cancel" passes in the test and fails in the browser, because in the
  browser the click **also** moved focus and your assumption about where Tab starts is wrong.
- **It clicks disabled buttons.** Your test proves the submit handler runs on a button the user **cannot
  press**. That is a green test for a broken feature — the worst possible outcome.
- **It skips the events real code listens for.** A component with `onPointerDown` or `onKeyDown` simply never
  hears from `fireEvent.click`.

`userEvent` is `async` because it awaits between events (a real user is not instantaneous). **Forgetting the
`await` is the number-one cause of "my test is flaky"** — the assertion runs before React has processed the
event.

```tsx
// ✅
const user = userEvent.setup();
await user.click(screen.getByRole('button', { name: /add to cart/i }));
await user.type(screen.getByRole('textbox', { name: /email/i }), 'a@b.com');
await user.keyboard('{Escape}');
await user.tab();     // <- the real way to test tab order
```

`fireEvent` still has a place: firing an event the user cannot produce directly (a `scroll` on a container, a
synthetic `animationend`, a `storage` event from another tab).

**This project.** `src/components/ui/Modal.stories.tsx:158-185` — the play function uses `userEvent.keyboard`
and `userEvent.tab()` throughout, because it is testing **keyboard behaviour**, which `fireEvent` cannot
meaningfully do at all.

### 🇮🇳 हिंदी

**`userEvent` use karo. Lagbhag hamesha.**

`fireEvent` **ek** DOM event bhejta hai. `userEvent` woh sab karta hai jo **asli user karta hai** — ek click
mein `pointerdown`, **`focus`**, `mouseup`, `click`… ek `type` mein har akshar par `keydown`/`input`/`keyup`.

**`fireEvent` jo failures chhupa deta hai:**
- **Woh focus nahi karta.** `fireEvent.click(button)` click to karta hai par element ko focus nahi. To "Save
  click karke Tab dabao to Cancel par jaana chahiye" wala test test mein paas aur browser mein fail — kyunki
  browser mein click ne focus **bhi** move kiya tha.
- **Woh disabled buttons ko bhi click kar deta hai.** Aapka test sabit kar raha hai ki submit handler us button
  par chalta hai jise user **daba hi nahi sakta.** Toote hue feature par hara test — sabse bura nateeja.

`userEvent` `async` hai kyunki woh events ke beech intezaar karta hai. **`await` bhoolna hi "mera test flaky
hai" ki sabse badi wajah hai.**

**Is project mein.** `Modal.stories.tsx:158-185` — poori play function `userEvent.keyboard` aur `userEvent.tab()`
par chalti hai, kyunki woh **keyboard behaviour** test kar rahi hai, jo `fireEvent` se ho hi nahi sakta.

---

## 6. `findBy*` vs `waitFor` vs `getBy*`

### 🇬🇧 English

| Query | Sync/Async | Throws if not found? | Use for |
|---|---|---|---|
| `getBy*` | sync | **Yes** (immediately) | It should be there **now** |
| `queryBy*` | sync | **No** — returns `null` | Asserting **absence**: `expect(queryByRole('dialog')).not.toBeInTheDocument()` |
| `findBy*` | **async** | Yes (after a timeout) | It will appear **soon** (after a fetch, a transition) |
| `waitFor(cb)` | async | Retries the callback | Waiting for a **non-query** condition |

**The three rules:**

1. **`getBy*` throws when it finds nothing.** So `expect(screen.getByRole('dialog')).toBeNull()` **can never
   pass** — the query throws before your assertion runs. **For absence, you must use `queryBy*`.** This is the
   single most common RTL beginner mistake.

2. **`findBy*` is `getBy*` + `waitFor`, in one call.** Prefer it. It has a better failure message (it prints the
   DOM), and it retries on the DOM mutation, not a fixed poll.

3. **`waitFor` is for conditions that are not queries** — `expect(mockFn).toHaveBeenCalled()` after an async
   effect, say. **Do not put a `getBy` inside a `waitFor`** — that is exactly `findBy`, written the long way.

```tsx
// ❌ Cannot pass — getByRole throws before the assertion.
expect(screen.getByRole('alert')).not.toBeInTheDocument();

// ✅
expect(screen.queryByRole('alert')).not.toBeInTheDocument();

// ❌ Verbose reimplementation of findBy, with a worse failure message.
await waitFor(() => expect(screen.getByText('Order placed')).toBeInTheDocument());

// ✅
expect(await screen.findByText('Order placed')).toBeInTheDocument();

// ✅ waitFor for a genuinely non-query condition
await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ email: 'a@b.com' }));
```

**And never `await new Promise(r => setTimeout(r, 500))`.** An arbitrary sleep is either too short (flaky) or
too long (slow), and it is *always* both eventually. Wait for the **condition**, not for the clock.

### 🇮🇳 हिंदी

**Teen niyam:**

1. **`getBy*` kuch na milne par throw karta hai.** To `expect(screen.getByRole('dialog')).toBeNull()` **kabhi
   paas ho hi nahi sakta** — assertion chalne se pehle query throw kar deti hai. **Gair-maujoodgi ke liye
   `queryBy*` use karo.** Yeh RTL ki sabse aam shuruaati galti hai.
2. **`findBy*` = `getBy*` + `waitFor`, ek hi call mein.** Isko pasand karo — failure message behtar hai (DOM
   print karta hai) aur woh DOM mutation par retry karta hai.
3. **`waitFor` un conditions ke liye hai jo query nahi hain.** **`waitFor` ke andar `getBy` mat rakho** — woh
   `findBy` hi hai, lamba likha hua.

**Aur `await new Promise(r => setTimeout(r, 500))` kabhi nahi.** Mann-maana sleep ya to bahut chhota hai (flaky)
ya bahut bada (dheema) — aur aakhir mein hamesha dono. **Ghadi ka nahi, condition ka intezaar karo.**

---

## 7. Testing hooks with `renderHook`

### 🇬🇧 English

**Concept.** A hook cannot be called outside a component. `renderHook` mounts a tiny throwaway component that
calls it, and gives you `{ result, rerender, unmount }`.

- `result.current` — the hook's current return value. **Always read it fresh**; it is a getter, and a snapshot
  you took earlier is stale.
- Wrap every state update in **`act()`**, or React warns and — more importantly — the update may not have been
  flushed when your assertion runs.
- `rerender(newProps)` — simulate the consumer re-rendering with new props. **This is how you test the
  latest-ref pattern and stale-closure bugs.**
- `unmount()` — **test the cleanup.** A hook that sets a timer and does not clear it is a leak, and this is the
  only place you will catch it.

**This project.** `src/hooks/__tests__/useDebounce.test.ts` is a model of what a good hook test looks like:

- **Fake timers** (`vi.useFakeTimers()`), so a 300ms debounce test takes 0ms and is **deterministic** — no
  `setTimeout(..., 350)` in the test, no flake.
- `:88-102` — **"clears its timer on unmount (no setState into a dead component)"**. It spies on `clearTimeout`
  and then runs all timers to prove nothing is pending.
- `:129-157` — **"always calls the LATEST callback, without changing identity (the latest-ref pattern)"**. This
  is the best test in the file, and it tests *two* things at once:
  - the debounced function's **identity is stable** across a re-render with a brand-new inline arrow ("had it
    changed, memoized children would re-render and, worse, **the pending timer would have been reset**"),
  - and yet the **fresh** callback is the one that eventually runs — **no stale closure**.

  That is a genuine, subtle bug being pinned down by a test, which is exactly what a hook test is for.
- `:159-188` — `cancel()` and `flush()`.

`src/hooks/__tests__/useLocalStorage.test.ts:5-30` shows the other half of good hook testing: **installing a
controllable fake for the environment.** It replaces `window.localStorage` with an in-memory `Storage` — and the
comment says why this is not a hack: *"you want a store you can corrupt, blow the quota on, and spy on, which the
real one does not let you do."*

### 🇮🇳 हिंदी

**Concept.** Hook component ke bahar call nahi ho sakta. `renderHook` ek chhota sa throwaway component mount
karta hai jo usko call karta hai, aur `{ result, rerender, unmount }` deta hai.

- `result.current` — **hamesha taaza padho**; pehle liya hua snapshot baasi hai.
- Har state update ko **`act()`** mein lapeto.
- `rerender(newProps)` — **isi se latest-ref pattern aur stale-closure bugs test hote hain.**
- `unmount()` — **cleanup test karo.** Jo hook timer lagata hai aur clear nahi karta, woh leak hai, aur woh
  yahin pakda jaayega.

**Is project mein.** `src/hooks/__tests__/useDebounce.test.ts` achhe hook test ka namuna hai: **fake timers**
(300ms ka test 0ms mein, **deterministic**, koi flake nahi), `:88-102` (unmount par timer clear hota hai ya
nahi), aur `:129-157` — file ka sabse achha test, jo do cheezein ek saath sabit karta hai: debounced function ki
**identity sthir** rehti hai (warna memoized children re-render karte aur, us se bhi bura, **pending timer reset
ho jaata**) **aur** phir bhi **taaza** callback hi chalta hai (**koi stale closure nahi**).

---

## 8. Mocking the network with MSW

### 🇬🇧 English

**Concept.** **MSW (Mock Service Worker)** intercepts requests at the **network layer** — a Service Worker in the
browser, a request interceptor in Node — and answers them from handlers you write. **Your app code is
untouched.** It calls `axios.get('/api/products')` exactly as it does in production.

**Why this beats mocking `fetch` or axios directly — and this is the argument to be able to make:**

| | `vi.mock('axios')` | MSW |
|---|---|---|
| What you are testing | Your component **plus a fake axios** | Your component **plus your real axios instance** |
| Does your **interceptor** run? | **No** — you mocked it away | **Yes** |
| Does your **error normalisation** run? | **No** | **Yes** |
| Does your **auth header** get attached? | **No** | **Yes** |
| Does the **URL** get built correctly? | Untested — you asserted on the mock's args | **Yes** — a wrong URL gets no handler and fails |
| Reusable in the browser / Storybook / E2E? | No | **Yes — the same handlers** |
| Survives a switch from axios to fetch? | **No — every test breaks** | **Yes — zero changes** |

Look at that "interceptor" row against doc 08. **The single-flight refresh queue, the 401 retry, the
`ApiError` normalisation — all of that lives in `src/lib/apiClient.ts` and is the most security-critical code on
the client.** `vi.mock('axios')` mocks **all of it away**, and you can no longer test any of it. With MSW you can
return a 401 with `TOKEN_EXPIRED`, let the *real* interceptor fire the *real* refresh (which MSW also answers),
and assert the original request was retried. **That is a test worth having, and it is impossible without MSW.**

**This project.** The setup is real, and it is two files.

**`src/test/msw/handlers.ts`** — the fake API. `:97` is the `handlers` array:

| Handler | What it models |
|---|---|
| `:98` `GET /api/categories` | the category list |
| `:103` `GET /api/products` | reads `q`, `category` and `sort` **off the real query string** and filters the fixtures accordingly — so a test can assert that *typing actually filters the grid*, not merely that a request was made |
| `:126` `GET /api/products/:slug` | the detail page |
| `:137` `GET /api/products/:id/related` | |
| `:141` `GET /api/products/:id/reviews` | |
| `:148` `POST /api/auth/refresh` | **401s by default** — i.e. the *logged-out* case is the default state of the world, which is what a fresh test should start from. A test that wants a session overrides it (see below). |

The fixtures at `:23-95` are chosen, not random: `testProducts[1]` has **`stock: 0`** deliberately, with the
comment *"the out-of-stock path is a real branch and needs a fixture."*

The doc comment at `handlers.ts:4-21` makes the MSW argument in the code itself:

> *"`vi.mock('@/lib/apiClient')` replaces our own module. The test now proves that the component calls a
> function **we invented**, with arguments **we invented**. It would keep passing after someone breaks the axios
> interceptor, changes the URL, or ships a response shape the server never sends. **It tests the mock.**
> MSW leaves apiClient, axios, the interceptors and the envelope-unwrapping entirely alone… **Only the server is
> fake.**"*

**`src/test/msw/server.ts:23`** — `export const server = setupServer(...handlers)`. Test files opt in
themselves (it is deliberately **not** wired globally in `src/test/setup.ts`, so a pure hook test pays nothing
for it):

```ts
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
// -> src/features/products/pages/CatalogPage.test.tsx:27-29
```

The comment at `server.ts:13-21` says why two of those three lines matter more than they look:

- **`onUnhandledRequest: 'error'`** — *"makes an un-mocked request FAIL the test instead of silently hitting the
  real network. Without it, a typo'd URL just… hangs, and you spend twenty minutes wondering why `findByText`
  timed out."* **A request you did not mock is a request you did not know your component made.**
- **`resetHandlers()`** — *"undoes any per-test override (`server.use(...)` for a 500, say). Skip it and one
  test's simulated outage leaks into the next, producing a suite that passes alone and fails in CI — the worst
  possible failure mode."*

**Per-test overrides** for the unhappy paths — which is where the bugs are.
`src/features/products/pages/CatalogPage.test.tsx:104-121`:

```ts
it('surfaces a retryable error state when the API fails', async () => {
  // Overriding a handler for ONE test is the pattern for exercising a failure path.
  // `server.resetHandlers()` in afterEach puts the happy path back, so this simulated
  // outage cannot leak into the next test.
  server.use(
    http.get('/api/products', () =>
      HttpResponse.json(
        { error: { code: 'INTERNAL_ERROR', message: 'Database is on fire' } },
        { status: 500 },
      ),
    ),
  );

  renderWithProviders(<CatalogPage />, { route: '/products' });

  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /try again|retry/i })).toBeInTheDocument();
});
```

**And the same file is the testing trophy, argued in practice.** `CatalogPage.test.tsx:7-25`:

> *"The valuable thing about the catalogue is not any single component; it is that **the URL, the filter hook,
> React Query, the API client and the grid all agree with one another.** A unit test of `<SearchBar>` that
> asserts 'onChange fires with the typed text' tells you nothing about whether typing actually filters the
> products — which is the only behaviour a user has ever cared about. So this test drives the real components
> through real user actions (`userEvent`), lets a real axios request go out, and answers it with MSW at the
> network boundary. **Nothing in the app under test is mocked.**"*

Its five tests (`:32`, `:47`, `:69`, `:85`, `:104`) cover: the grid renders; **debounced search actually filters
it** (through the real URL → real query key → real request); the empty state; **add-to-cart hits the real Redux
reducer** (`:101` asserts on `store.getState().cart.lines[0]`, not on a spy); and the 500 path.

And note the query discipline, which the comment calls out at `:21-24`: **every query is `getByRole` /
`getByLabelText`, never a class or a test id** — *"if `getByRole('button', { name: /add to cart/i })` cannot find
your button, then neither can a screen reader, and the test has caught a real bug rather than a cosmetic one."*
That is §4, enforced in practice.

### 🇮🇳 हिंदी

**Concept.** **MSW** requests ko **network layer** par pakadta hai — browser mein Service Worker, Node mein
request interceptor — aur aapke likhe handlers se jawab deta hai. **Aapka app code chhua tak nahi jaata.** Woh
`axios.get('/api/products')` bilkul waise hi call karta hai jaise production mein.

**Yeh `fetch`/axios ko seedha mock karne se behtar kyun hai — aur yahi dalil aani chahiye:**

`vi.mock('axios')` ke saath aap apne component + **ek nakli axios** ko test kar rahe ho. Aapka **interceptor
chalta hi nahi**. Aapki **error normalisation chalti hi nahi**. **Auth header lagta hi nahi**. URL sahi bana ya
nahi — **pata hi nahi chalta**.

Ab doc 08 ko dekho: **single-flight refresh queue, 401 retry, `ApiError` normalisation — yeh sab
`src/lib/apiClient.ts` mein hai aur client ka sabse security-critical code hai.** `vi.mock('axios')` **us sab ko
mock karke uda deta hai.** MSW ke saath aap `TOKEN_EXPIRED` wala 401 laut sakte ho, *asli* interceptor ko *asli*
refresh chalane de sakte ho (jiska jawab bhi MSW deta hai), aur sabit kar sakte ho ki original request retry
hui. **Aisa test rakhne layak hai, aur MSW ke bina namumkin hai.**

**Is project mein.** Setup asli hai, aur do files hai.

**`src/test/msw/handlers.ts:97`** — nakli API. `:103` wala `GET /api/products` handler asli query string se `q`,
`category` aur `sort` **padhta hai** aur fixtures ko usi hisaab se filter karta hai — to test yeh assert kar sakta
hai ki *typing sach mein grid filter karti hai*, sirf yeh nahi ki koi request gayi. `:148` wala
`POST /api/auth/refresh` **default mein 401** deta hai — yaani duniya ki default haalat *logged-out* hai, jahan se
har taaza test ko shuru hona chahiye. Fixtures (`:23-95`) soch-samajh kar chune gaye hain: doosre product ka
**`stock: 0`** jaan-boojhkar hai — *"out-of-stock path ek asli branch hai aur usko fixture chahiye."*

`handlers.ts:4-21` ka comment MSW ki dalil khud code mein likh deta hai:

> *"`vi.mock('@/lib/apiClient')` hamare hi module ko badal deta hai. Ab test yeh sabit karta hai ki component ek
> aisa function bulaata hai **jo humne gadha**, un arguments ke saath **jo humne gadhe**. Koi axios interceptor tod
> de, URL badal de, ya aisa response shape ship kar de jo server kabhi bhejta hi nahi — test phir bhi paas hi
> rahega. **Woh mock ko test kar raha hai.** MSW apiClient, axios, interceptors aur envelope-unwrapping ko haath
> tak nahi lagata… **sirf server nakli hai.**"*

**`src/test/msw/server.ts:23`** — `setupServer(...handlers)`. Test files khud opt-in karti hain (yeh
jaan-boojhkar `src/test/setup.ts` mein globally wired **nahi** hai, taaki koi pure hook test iski keemat na
chukaye):

```ts
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
// -> src/features/products/pages/CatalogPage.test.tsx:27-29
```

`server.ts:13-21` ka comment batata hai ki teen mein se do line dikhne se zyada zaroori kyun hain:

- **`onUnhandledRequest: 'error'`** — *"bina mock ki gayi request test ko FAIL karti hai, bajaye chupchaap asli
  network par jaane ke. Iske bina galat-type kiya hua URL bas… latak jaata hai, aur aap bees minute sochte reh
  jaate ho ki `findByText` timeout kyun hua."* **Jo request aapne mock nahi ki, woh request aapko pata hi nahi thi
  ki aapka component bhejta hai.**
- **`resetHandlers()`** — *"har test ke override (`server.use(...)` se 500, maan lijiye) ko wapas hata deta hai.
  Chhod do to ek test ki nakli outage agli mein leak ho jaati hai — suite akeli chalti hai aur CI mein fail hoti
  hai, jo sabse buri failure hai."*

**Har test ka apna override**, unhappy paths ke liye — jahan bugs rehti hain:
`CatalogPage.test.tsx:104-121` mein `server.use(...)` se 500 laut kar `role="alert"` aur "Try again" button test
hote hain.

**Aur wahi file testing trophy ki dalil, amal mein hai.** `CatalogPage.test.tsx:7-25`:

> *"Catalogue ki keemti cheez koi ek component nahi hai; keemti yeh hai ki **URL, filter hook, React Query, API
> client aur grid — sab ek doosre se sehmat hain.** `<SearchBar>` ka unit test jo kehta hai 'onChange typed text ke
> saath fire hua', woh yeh bilkul nahi bataata ki typing se products sach mein filter hue ya nahi — aur user ne
> hamesha sirf usi ki parwaah ki hai. **App ke andar kuch bhi mock nahi hai.**"*

Uske paanch tests (`:32`, `:47`, `:69`, `:85`, `:104`): grid render hota hai; **debounced search sach mein use
filter karti hai** (asli URL → asli query key → asli request se); empty state; **add-to-cart asli Redux reducer tak
pahunchta hai** (`:101` par assertion `store.getState().cart.lines[0]` par hai, kisi spy par nahi); aur 500 wala
raasta. Aur **har query `getByRole` / `getByLabelText` hai — koi class ya test id nahi** (`:21-24`).

---

## 9. The custom `render` wrapper (React Query + Redux + Router)

### 🇬🇧 English

**The problem.** A component that uses `useQuery`, `useAppSelector` and `<Link>` will throw the moment you render
it bare — "No QueryClient set", "could not find react-redux context", "useLocation() may be used only in the
context of a Router". You cannot test a real component without its providers.

**The wrong fix** is to wrap every test by hand. Twenty tests, twenty wrappers, and the day you add a provider you
edit twenty files.

**The right fix** is one custom `render` that re-exports everything from RTL — **and it exists here:
`src/test/renderWithProviders.tsx`.**

```tsx
// src/test/renderWithProviders.tsx:37
export function renderWithProviders(
  ui: ReactElement,
  { cartLines = [], route = '/', path, ...renderOptions }: Options = {},
) {
  const store: AppStore = makeStore(cartLines);          // FRESH store, seeded per test

  const queryClient = new QueryClient({                  // FRESH QueryClient, per test
    defaultOptions: {
      queries: {
        // Retries turn a deliberate "the API returned 500" test into a 3-attempt,
        // exponentially-backed-off wait that eventually times out and fails for the
        // wrong reason. Off in tests, always.
        retry: false,
        // Keep every query fresh so a test never reads another test's cached data.
        staleTime: 0,
        gcTime: Infinity,
      },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ReduxProvider store={store}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <MemoryRouter initialEntries={[route]}>
                {path ? <Routes><Route path={path} element={children} /></Routes> : children}
              </MemoryRouter>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </ReduxProvider>
    );
  }

  return {
    user: userEvent.setup(),   // so a test never has to remember to call it
    store,                     // so a test can assert on the REAL reducer's state
    queryClient,
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
  };
}

// Re-export everything from RTL so a test file has a single import site.
export * from '@testing-library/react';
```

**Four decisions in that file, and each one is an interview answer:**

1. **Real providers, not mocks.** `renderWithProviders.tsx:16-20`: *"Without this, any component that calls
   `useSelector`, `useQuery` or `Link` throws the moment you render it — and the usual reaction is to reach for a
   mock. **That is the wrong instinct**: mocking the store means you are no longer testing the component's real
   integration with it, and **the test passes while the app is broken.**"* Which is why
   `CatalogPage.test.tsx:101` can assert on `store.getState().cart.lines[0]` — the **real reducer** ran.
2. **Fresh store + fresh QueryClient per test** (`:41`, `:43`). *"Sharing them across tests is a classic source of
   the flakiest bugs there are: test A adds an item to the cart, test B asserts the cart is empty, and B passes or
   fails **depending on the order the runner happened to pick.**"*
3. **`retry: false` and `staleTime: 0`** (`:46-52`). Without `retry: false`, a test that deliberately returns a 500
   sits through three exponentially-backed-off attempts and then **fails for the wrong reason** — a 10ms test
   becomes a 7-second timeout.
4. **`user: userEvent.setup()` is returned** (`:86`), so no test can forget it — and the comment at `:82-85` uses
   the return value to make the `userEvent`-vs-`fireEvent` argument (§5) at the point of use.

The `route` and `path` options (`:31-34`) are how you test a component that reads route params: `path` mounts it
under a `<Route path=...>` so `useParams()` actually resolves.

**And the Storybook twin.** `.storybook/preview.tsx:23-38` — `withProviders` does the same job for stories, with
the same comment: **"each story gets a FRESH store and query client, so one story's cart or cache can never leak
into the next."** Same isolation requirement, same failure mode, two entry points.

### 🇮🇳 हिंदी

**Problem.** Jo component `useQuery`, `useAppSelector` aur `<Link>` use karta hai, woh khaali render karte hi throw
karega — "No QueryClient set", "could not find react-redux context", "useLocation() may be used only in the context
of a Router".

**Galat fix** hai har test mein haath se wrapper likhna. Bees test, bees wrapper, aur jis din naya provider aaya —
bees files edit.

**Sahi fix** hai ek custom `render` jo RTL ka sab kuch re-export kare.

**Sahi fix** hai ek custom `render` jo RTL ka sab kuch re-export kare — **aur woh yahan maujood hai:
`src/test/renderWithProviders.tsx`.**

**Us file ke chaar faisle, aur har ek apne aap mein ek interview jawab hai:**

1. **Asli providers, mocks nahi.** `renderWithProviders.tsx:16-20`: *"Iske bina jo bhi component `useSelector`,
   `useQuery` ya `Link` bulaata hai woh render karte hi throw karta hai — aur aam pratikriya hoti hai mock uthana.
   **Yeh galat instinct hai**: store mock karne ka matlab hai ki ab aap component ka usse asli integration test kar
   hi nahi rahe, aur **test paas ho jaata hai jabki app toota hua hai.**"* Isiliye `CatalogPage.test.tsx:101`
   `store.getState().cart.lines[0]` par assert kar sakta hai — **asli reducer chala.**
2. **Har test ke liye NAYA store aur NAYA QueryClient** (`:41`, `:43`). *"Unko tests ke beech share karna sabse
   flaky bugs ki jad hai: test A cart mein item daalta hai, test B assert karta hai ki cart khaali hai, aur B paas
   ya fail hota hai **is baat par ki runner ne kram kaunsa chuna.**"*
3. **`retry: false` aur `staleTime: 0`** (`:46-52`). `retry: false` ke bina, jo test jaan-boojhkar 500 laut raha
   hai woh teen exponential-backoff attempts jhelta hai aur phir **galat wajah se fail** hota hai — 10ms ka test
   7 second ka timeout ban jaata hai.
4. **`user: userEvent.setup()` return hota hai** (`:86`), taaki koi test usko bhool hi na sake.

`route` aur `path` options (`:31-34`) se aap woh component test karte ho jo route params padhta hai.

**Aur Storybook wala judwaan.** `.storybook/preview.tsx:23-38` — `withProviders`, wahi comment: **"har story ko
NAYA store aur query client milta hai, taaki ek story ka cart ya cache agli mein leak na ho."** Wahi isolation,
wahi failure mode, do entry points.

---

### Rendering in `<StrictMode>` — and the bug that only appears there

#### 🇬🇧 English

**`src/context/AuthContext.test.tsx` is a regression test for a bug that shipped and had to be dug out of a
browser — and it only catches it because it renders inside `<StrictMode>`.**

**The symptom was not an error. It was silence.** Every protected route sat on *"Restoring your session…"*
**forever**, on every page load, with a **clean console**.

**The cause was two individually-correct guards that are jointly fatal** (`AuthContext.test.tsx:7-27`; the full
autopsy is in the code, at `AuthContext.tsx:103-135`):

- a **`useRef` dedupe** (`AuthContext.tsx:136`), so StrictMode's double-mount cannot fire **two** refresh calls —
  which, against a server that **rotates refresh tokens**, would look like **token theft** and revoke the family
  (doc 08, §4);
- **plus the reflex `let cancelled = false` cleanup flag**, so a response landing after unmount is ignored.

Each is textbook. Together, under StrictMode:

```
mount #1   -> ref guard is clear, fires POST /auth/refresh, request in flight
             (fake) unmount -> cleanup runs -> cancelled = true
remount    -> ref guard is ALREADY SET (a ref survives the fake remount) -> fires nothing
             the one in-flight request resolves -> `if (!cancelled)` -> FALSE -> throws the result away

Nothing ever dispatches. status stays 'bootstrapping'. Forever.
```

**The two guards only contradict each other *after* StrictMode:** one says *"only run once"*, the other says
*"ignore the result of the run that was thrown away"* — and after StrictMode, **those are the same run.**

**The fix was to keep the dedupe and drop the cancel**, which is why there is no `cancelled` flag in
`AuthContext.tsx` today. Dispatching into a genuinely unmounted component is a **harmless no-op in React 18+** —
the old *"can't perform a state update on an unmounted component"* warning was removed **precisely because it
drove people to write exactly this bug.** One request, one dispatch, no deadlock.

**And here is the part that makes it a testing lesson rather than just a war story:**

> ***"This test MUST render inside `<StrictMode>`. Without it, the component mounts once, no cleanup runs, the
> dispatch lands, and the test passes against code that is completely broken in the real app — which renders in
> StrictMode."*** — `AuthContext.test.tsx:24-26`

A test that renders `<AuthProvider>` bare is **green on a deadlocked application.** That is the worst possible
outcome from a test suite: not a missed bug, but **active false confidence.**

**The rule:** **if your app renders under `<StrictMode>` — and in development it does — then your tests must too.**
StrictMode's double-invocation is not a nuisance to be worked around; it is a *free bug detector* that React runs
for you, and switching it off in tests is switching off the detector precisely where it is cheapest to act on.

The file's helper makes it impossible to forget (`AuthContext.test.tsx:43-50`):

```tsx
const renderInStrictMode = () =>
  render(
    <StrictMode>
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    </StrictMode>,
  );
```

Its three tests (`:53`, `:64`, `:98`) pin **both halves** of the guard, which is what makes it a real regression
test rather than half of one:
- **`:53`** — with no refresh cookie (the MSW default 401), the provider **leaves** `bootstrapping` and lands on
  `unauthenticated`. *This is the deadlock test.*
- **`:64`** — with a valid cookie (`server.use(...)` overriding `/auth/refresh` to 200), the session is restored.
- **`:98`** — *"fires exactly **one** refresh request despite StrictMode double-mounting."* Because the fix for
  the deadlock must not reintroduce the double-refresh — which, with rotation, logs the user out. **The two tests
  hold each other honest: remove either guard and one of them fails.**

#### 🇮🇳 हिंदी

**`src/context/AuthContext.test.tsx` ek asli bug ka regression test hai — aur woh usko sirf isliye pakadta hai
kyunki woh `<StrictMode>` ke andar render karta hai.**

**Lakshan koi error nahi tha. Khamoshi thi.** Har protected route *"Restoring your session…"* par **hamesha ke
liye** atka rehta tha, har page load par, aur **console bilkul saaf.**

**Wajah thi do alag-alag bilkul sahi guards, jo saath mein jaanleva hain** (poora post-mortem code mein hi hai,
`AuthContext.tsx:103-135`):

- ek **`useRef` dedupe** (`AuthContext.tsx:136`), taaki StrictMode ka double-mount **do** refresh calls na bheje —
  jo **rotating refresh token** wale server ke saamne **token theft** jaisa dikhta aur poori family revoke kar deta
  (doc 08, §4);
- **aur uske saath aadat wala `let cancelled = false` cleanup flag**, taaki unmount ke baad aaya response ignore ho
  jaaye.

Dono kitaabi hain. Saath mein, StrictMode ke neeche: pehla mount request bhejta hai; (nakli) unmount `cancelled`
ko `true` kar deta hai; remount par ref guard **pehle se laga hai** (ref nakli remount se bach jaata hai), to kuch
bhejta hi nahi; aur woh ek chalti hui request jab resolve hoti hai to `if (!cancelled)` **false** hai aur nateeja
phenk diya jaata hai. **Kuch bhi kabhi dispatch nahi hota. Status hamesha `bootstrapping`.**

**Dono guards ek doosre se sirf StrictMode ke *baad* takraate hain:** ek kehta hai "sirf ek baar chalo", doosra
kehta hai "jo run phenk diya gaya uska nateeja ignore karo" — aur StrictMode ke baad **woh dono ek hi run hain.**

**Fix tha dedupe rakho aur cancel hatao** — isiliye aaj `AuthContext.tsx` mein `cancelled` flag hai hi nahi. Sach
mein unmount ho chuke component par dispatch karna React 18+ mein **nuksaan-rahit no-op** hai; purani
*"can't perform a state update on an unmounted component"* warning **theek isliye hataayi gayi thi kyunki woh logon
se yahi bug likhwa rahi thi.**

**Aur yeh baat isko sirf ek kissa nahi, testing ka sabak banati hai:**

> ***"Yeh test `<StrictMode>` ke andar render hona hi CHAHIYE. Uske bina component ek baar mount hota hai, koi
> cleanup nahi chalta, dispatch pahunch jaata hai, aur test us code par PAAS ho jaata hai jo asli app mein poori
> tarah toota hua hai — kyunki asli app StrictMode mein render karta hai."*** — `AuthContext.test.tsx:24-26`

Jo test `<AuthProvider>` ko khaali render karta hai, woh ek **deadlock ho chuke app par bhi hara** hai. Test suite
ka sabse bura nateeja yahi hai: bug chhoot jaana nahi, balki **jhootha bharosa dena.**

**Niyam: agar aapka app `<StrictMode>` mein render karta hai — aur development mein karta hai — to aapke tests bhi
karne chahiye.** StrictMode ka double-invocation koi jhanjhat nahi hai jise bypass karna hai; woh ek **muft bug
detector** hai jo React aapke liye chalata hai, aur usko tests mein band karna theek wahan detector band karna hai
jahan uspar amal karna sabse sasta hai.

Uske teen tests (`:53`, `:64`, `:98`) guard ke **dono aadhe hisse** pakadte hain: bina cookie ke provider
`bootstrapping` **chhod deta hai** (yahi deadlock test hai); valid cookie ke saath session restore hota hai; aur
**"StrictMode ke double-mount ke bawajood theek EK refresh request jaati hai."** Kyunki deadlock ka fix
double-refresh wapas nahi la sakta — jo rotation ke saath user ko log out kar deta hai. **Dono tests ek doosre ko
imaandar rakhte hain: koi bhi ek guard hatao, aur unmein se ek fail ho jaata hai.**

---

## 10. What NOT to test — and why snapshots rot

### 🇬🇧 English

**Do not test:**

1. **Implementation details.** State variable names, hook choice, CSS classes, internal callbacks. (§3.)
2. **Third-party libraries.** React Router's matching, React Query's caching, zod's parsing — these have their
   own test suites, written by people who know them better than you. Test **your** use of them.
3. **Types.** TypeScript already did. A test asserting a prop is a string is a test of `tsc`.
4. **Trivial rendering.** `expect(<Button/>).toBeInTheDocument()` tells you React works.
5. **Every permutation of a pure formatter.** One or two representative cases plus the edge cases (zero, negative,
   null) is the whole value; forty is maintenance.

**SNAPSHOT TESTS — and why they rot.**

```tsx
expect(container.firstChild).toMatchSnapshot();   // ← the beginning of the problem
```

Four failure modes, and they compound:

1. **They assert on everything, so they break on nothing.** Change a class name, add a `data-*` attribute, bump
   a library that adds a wrapper div — **the snapshot fails.** The failure carries **no information about whether
   anything is actually broken.**
2. **So people stop reading them.** `-u` becomes muscle memory. `jest -u && git commit`. Now the snapshot is
   accepting **whatever the code currently does** — including the bug you just introduced. **A test that always
   passes after `-u` is not a test; it is a diff you have agreed not to look at.**
3. **They review badly.** A 400-line snapshot diff in a PR is scrolled past. Nobody has ever caught a bug in a
   snapshot review, and everybody has approved one.
4. **They test the DOM, not the behaviour.** A snapshot passes on a form that is perfectly serialised and
   completely unusable.

**When a snapshot IS the right tool:** small, stable, **serialisable output where the exact shape is the contract.**
A design-token export. A generated SQL string. A reducer's next state (`expect(next).toMatchInlineSnapshot()`).
Note the pattern — those are **data**, not markup, and they are **inline**, so the diff is in the test file where a
reviewer will actually see it.

**The better tool for components is Storybook + visual regression** (Chromatic), which snapshots the **rendered
pixels** rather than the DOM string. That catches "the button is now invisible" — which a DOM snapshot cheerfully
passes — and it produces a review artefact a human can actually *look at*. `@chromatic-com/storybook` is in this
project's addons (`.storybook/main.ts:9`).

**The heuristic for everything above:** *would this test fail if the feature broke, and pass if I rewrote the
implementation?* If it is "no" to either, delete it.

### 🇮🇳 हिंदी

**Yeh mat test karo:** implementation details; third-party libraries (React Router ki matching, React Query ki
caching — unke apne test suites hain); types (TypeScript kar chuka); trivial rendering; kisi pure formatter ke saare
permutations.

**SNAPSHOT TESTS — aur woh sad kyun jaate hain.**

Chaar failure modes, aur woh ek doosre ko badhaate hain:

1. **Woh sab kuch assert karte hain, isliye kisi bhi cheez par toot jaate hain.** Class name badla, `data-*`
   attribute joda, library ne ek wrapper div daal diya — **snapshot fail.** Aur us failure mein **yeh jaankari hai
   hi nahi ki sach mein kuch toota bhi hai ya nahi.**
2. **To log unko padhna band kar dete hain.** `-u` muscle memory ban jaata hai. Ab snapshot **jo bhi code abhi kar
   raha hai** usko accept kar raha hai — us bug samet jo aapne abhi daali hai. **Jo test `-u` ke baad hamesha paas
   ho jaata hai woh test nahi, woh ek diff hai jise na dekhne par aap sehmat ho chuke ho.**
3. **Review mein bekaar hain.** PR mein 400-line ka snapshot diff scroll karke chhod diya jaata hai.
4. **Woh DOM test karte hain, behaviour nahi.** Aisa form jo perfectly serialise hota hai aur bilkul use nahi hota,
   snapshot paas kar deta hai.

**Snapshot kab sahi tool hai:** chhota, sthir, **serialisable output jahan exact shape hi contract hai** —
design-token export, generated SQL string, reducer ka next state. Dhyaan do: woh **data** hai, markup nahi, aur woh
**inline** hai, taaki diff usi test file mein dikhe.

**Components ke liye behtar tool hai Storybook + visual regression** (Chromatic) — jo DOM string nahi, **rendered
pixels** ka snapshot leta hai. Woh "button ab invisible hai" pakad leta hai — jo DOM snapshot khushi-khushi paas kar
deta hai.

---

# ACCESSIBILITY

## 11. Semantic HTML first, and ARIA's first rule

### 🇬🇧 English

**THE FIRST RULE OF ARIA:**

> **Do not use ARIA if a native HTML element or attribute already provides the semantics and behaviour you
> need.**

A `<button>` gives you, **for free**, and correctly, on every browser and every AT:
- the `button` role,
- focusability and a place in the tab order,
- **activation on both Enter and Space** (and they are *different* events — Enter fires on keydown, Space on
  keyup; getting that right by hand is fiddly),
- the `disabled` attribute (which also removes it from the tab order),
- form submission if `type="submit"`,
- the browser's default focus ring,
- and correct behaviour with voice control ("click Save"), switch access, and every AT you have never tested with.

A `<div role="button" tabIndex={0} onKeyDown={...}>` gives you **the parts you remembered.** And the second
corollary of ARIA: **bad ARIA is worse than no ARIA** — a wrong role actively lies to the user, whereas a missing
one merely fails to help.

**The semantic elements that do real work:**

| Element | What it buys |
|---|---|
| `<button>` | Everything above |
| `<a href>` | Link role, Ctrl+click, middle-click, "open in new tab", and it appears in a screen reader's **link list** |
| `<nav>`, `<main>`, `<header>`, `<footer>`, `<aside>` | **Landmark navigation** — a screen-reader user jumps between them with one key |
| `<h1>`–`<h6>` | The **heading outline**, which is how most screen-reader users navigate a page. Skipping levels breaks it. |
| `<ul>`/`<ol>`/`<li>` | "list, 5 items" — position and count, announced |
| `<label>` | Clicking the label focuses the input, and the input gets an accessible name |
| `<fieldset>`/`<legend>` | Groups radios/checkboxes so the *group's* question is announced with each option |
| `<table>` with `<th scope>` | Cell-by-cell navigation with the row and column headers announced |
| `<dialog>` / `role="dialog"` + `aria-modal` | Announced as a dialog; the rest of the page is hidden from AT |

**`<a>` vs `<button>` — the rule.** **Does it navigate (change the URL)?** `<a>`. **Does it do something?**
`<button>`. A "button" that is really a link breaks Ctrl+click and the link list; a "link" that is really a button
breaks Space and misrepresents itself.

**This project.** `src/features/checkout/components/CheckoutSteps.tsx` is a small, perfect example: *"The markup is
an ordered list inside a `<nav>`, because that is what this IS: an ordered sequence of destinations. A row of
`<div>`s conveys nothing to a screen reader; a list announces 'list, 3 items' and gives the user their position."*
And `aria-current="step"` is the load-bearing attribute — *"Colour alone marks the active step for sighted users;
`aria-current` is the same information exposed to assistive tech, and `step` is the specific token for exactly this
widget (vs `page` for nav links). Without it, all three steps read identically and the user has no idea where they
are."*

### 🇮🇳 हिंदी

**ARIA KA PEHLA NIYAM:**

> **Agar koi native HTML element ya attribute pehle se wahi semantics aur behaviour deta hai jo aapko chahiye, to
> ARIA mat use karo.**

`<button>` aapko **muft mein**, sahi tareeke se, har browser aur har AT par deta hai: `button` role, focusability,
tab order mein jagah, **Enter aur Space dono par activation** (aur woh *alag* events hain — Enter keydown par, Space
keyup par; haath se yeh sahi karna jhanjhat hai), `disabled` attribute, `type="submit"` par form submission, default
focus ring, aur voice control/switch access ke saath sahi behaviour.

`<div role="button" tabIndex={0} onKeyDown={...}>` aapko **utna hi deta hai jitna aapko yaad raha.** Aur ARIA ka
doosra nateeja: **galat ARIA, ARIA na hone se bura hai** — galat role user se seedha jhooth bolta hai, jabki
gair-maujood role sirf madad nahi karta.

**`<a>` vs `<button>` — niyam.** **Kya woh navigate karta hai (URL badalta hai)?** `<a>`. **Kya woh kuch karta
hai?** `<button>`.

**Is project mein.** `CheckoutSteps.tsx` — `<nav>` + `<ol>` + `aria-current="step"`, aur comment mein poori wajah.

---

## 12. Labels, `aria-describedby`, and error announcement

### 🇬🇧 English

**Every input needs a label. Not a placeholder — a label.**

A placeholder **disappears when the user starts typing**, so it is not a label; it is a hint that abandons the user
at the exact moment they might need it (halfway through a long form, coming back after a distraction). It also
typically fails colour contrast, and several screen readers do not announce it at all.

```tsx
<label htmlFor={id}>Email</label>
<input id={id} type="email" />
```

**`useId()`, not `Math.random()` and not an index.** Random ids differ between an SSR render and hydration, so React
throws a mismatch and the `for`/`id` pair can end up broken. Index ids (`input-0`) **collide** the moment two forms
render on one page — and a duplicate `id` means `<label for>` silently binds to the **first** match, i.e. **the
wrong field.**

**`aria-describedby` is the load-bearing line for errors, and it is the one people miss.**

Visually, the red text under the box **is** the error — **proximity does the work.** A screen reader has **no
proximity.** Focus lands on the input; it reads the accessible name and the value; and then it **stops**. The error
text is just some other paragraph, somewhere on the page, and the user is **told nothing.**

`aria-describedby` is the only thing that **welds** the two together, so the description is read **as part of the
field itself**. It takes a **space-separated list of ids**, which is why a hint and an error can both be attached —
the user hears *"At least 8 characters. Password is too short."*

**And you must filter out ids you did not render.** Pointing `aria-describedby` at a **non-existent id** is a
dangling reference, and some AT will announce **nothing at all** — worse than not having it.

**`aria-invalid`** puts the field into the invalid state in the a11y tree. **A red border alone is invisible to AT
*and* fails WCAG 1.4.1** ("use of colour") for colour-blind sighted users. Colour must never be the only carrier of
meaning.

**This project.** `src/components/ui/Input.tsx`:
- `:24-35` — `useId()`, with the full "why not random, why not an index" comment.
- `:39-53` — **the `describedBy` line**, and the comment above it is the paragraph above, verbatim: *"This is the load-bearing line of the whole component… `aria-describedby` is the only thing that welds the two together."* Note `.filter(Boolean)` — the dangling-reference guard.
- `src/features/auth/pages/LoginPage.tsx:125` and `:137` — `aria-invalid={Boolean(errors.email)}`.
- `src/components/ui/Input.stories.tsx:20` — the story documents it: *"`aria-invalid` puts the field into the invalid state in the a11y tree. A red border alone is invisible to AT and fails WCAG 1.4.1 for colour-blind sighted users."*

### 🇮🇳 हिंदी

**Har input ko label chahiye. Placeholder nahi — label.** Placeholder **type shuru karte hi gaayab ho jaata hai**,
to woh label hai hi nahi; woh ek hint hai jo user ko theek us pal chhod deta hai jab usko zaroorat pad sakti hai.

**`useId()`, `Math.random()` nahi aur index nahi.** Index ids (`input-0`) do form ek page par aate hi **takra jaate
hain** — aur duplicate `id` ka matlab hai `<label for>` chupchaap **pehle** match se jud jaata hai, yaani **galat
field** se.

**`aria-describedby` errors ke liye woh line hai jo poora bhaar uthaati hai, aur yahi log bhool jaate hain.**

Dekhne mein, box ke neeche ka laal text **hi** error hai — **nazdeeki apna kaam kar deti hai.** Screen reader ke paas
**nazdeeki hoti hi nahi.** Focus input par aata hai; woh accessible name aur value padhta hai; aur **ruk jaata hai.**
Error text bas ek aur paragraph hai, kahin page par, aur user ko **kuch bataya hi nahi jaata.**

`aria-describedby` hi woh cheez hai jo dono ko **jodti** hai, taaki description **field ka hissa banke** padha jaaye.
Woh **space se alag ki gayi ids ki list** leta hai — isliye hint aur error dono jud sakte hain.

**Aur jo ids aapne render nahi kiye unko filter karna zaroori hai.** Gair-maujood id par `aria-describedby` point
karna ek dangling reference hai, aur kuch AT phir **kuch bhi announce nahi** karte — na hone se bhi bura.

**`aria-invalid`** field ko a11y tree mein invalid kar deta hai. **Sirf laal border AT ko dikhta hi nahi *aur* WCAG
1.4.1 fail karta hai** colour-blind users ke liye. **Rang kabhi bhi matlab ka akela vaahak nahi hona chahiye.**

**Is project mein.** `src/components/ui/Input.tsx:24-35` (`useId`), **`:39-53` (`describedBy` + `.filter(Boolean)`)**,
`LoginPage.tsx:125,137` (`aria-invalid`).

---

## 13. `role="alert"` / `aria-live` — polite vs assertive

### 🇬🇧 English

**Concept.** A **live region** tells the screen reader: *"when the content inside this element changes, announce it —
even though the user's focus is somewhere else entirely."*

**Without one, dynamically-inserted content is silent.** The user submits the form, an error banner appears, and they
hear **nothing.** They have no idea the attempt failed. **They will press the button again.**

| | `aria-live="polite"` | `aria-live="assertive"` / `role="alert"` |
|---|---|---|
| Behaviour | Announces when the user is **idle** — waits for a pause | **Interrupts immediately**, cutting off whatever is being read |
| Use for | Status: "12 results", "Draft saved", "Loading more…" | Errors, and only errors: "We couldn't sign you in", a session timeout |
| Overuse cost | Announcements queue up and lag | **The user cannot finish a sentence.** Genuinely hostile. |

**Default to `polite`.** `assertive` interrupts, and a page that interrupts you constantly is unusable. Reserve it
for things the user must know **right now** — which is almost exclusively errors.

**`role="alert"` = `aria-live="assertive"` + `aria-atomic="true"`**, in one attribute. That is the idiomatic way to
mark an error banner.

**The gotcha that costs people an afternoon:** **the live region must exist in the DOM *before* the content changes.**
Screen readers register live regions when they are added to the accessibility tree. If you mount the whole
`<div role="alert">Error!</div>` at once, some AT (historically JAWS and NVDA in certain modes) miss the
announcement entirely, because the region did not exist to be watched. The robust pattern is an **empty live region
that is always rendered**, into which you write the message:

```tsx
// Robust: the region is always in the DOM; only its text content changes.
<div role="alert" aria-live="assertive" className="sr-only">{errorMessage}</div>
```

In practice, mounting a `role="alert"` works in most modern combinations, and both patterns appear in real
codebases — but if an announcement is mysteriously not happening, **this is the first thing to check.**

**This project.**
- `src/features/auth/pages/LoginPage.tsx:105-114` — the server-error banner is wrapped in `<div role="alert">`, and the comment states the consequence of omitting it: *"it is injected into the DOM after the user acted, so without the role a screen-reader user would submit, hear nothing, and have no idea the attempt failed."*
- `src/features/admin/components/ImageUpload.tsx:369` — `<div role="alert">` for the upload error.
- `src/features/admin/components/ImageUpload.tsx:376-380` — an **always-rendered, `sr-only`, `aria-live="polite"`** region for the success case: *"A polite announcement of the outcome. The visual change (a preview appearing) is not perceivable to a screen-reader user; this is."* That is the robust pattern, right there.
- `src/features/products/pages/InfiniteCatalogPage.tsx:126` — `aria-live="polite"` on the result count, so a screen-reader user knows the list grew.

### 🇮🇳 हिंदी

**Concept.** **Live region** screen reader ko kehta hai: *"is element ke andar ka content badle to announce kar dena
— chahe user ka focus kahin aur ho."*

**Uske bina, dynamically daala gaya content chup rehta hai.** User form submit karta hai, error banner aata hai, aur
usko **kuch sunai nahi deta.** Usko pata hi nahi ki koshish fail hui. **Woh button dobara dabayega.**

- **`polite`** — jab user **shaant** ho tab announce karta hai. Status ke liye: "12 results", "Draft saved".
- **`assertive` / `role="alert"`** — **turant tokta hai**, jo padha ja raha hai usko kaat kar. **Sirf errors ke
  liye.** Iska zyada istemaal seedha dushmani hai — user ek vaakya poora nahi kar paata.

**Default `polite` rakho.**

**Woh jaal jo ek dopahar kha jaata hai:** **live region content badalne se *pehle* DOM mein hona chahiye.** Screen
readers live regions ko tab register karte hain jab woh accessibility tree mein aate hain. Agar aap poora
`<div role="alert">Error!</div>` ek saath mount karte ho, kuch AT announcement bilkul miss kar dete hain. Mazboot
pattern hai **hamesha rendered, khaali live region**, jisme aap message likh dete ho.

**Is project mein.** `LoginPage.tsx:105-114` (`role="alert"` banner), `ImageUpload.tsx:369` (error),
**`ImageUpload.tsx:376-380` (hamesha rendered `sr-only` `aria-live="polite"` — yahi mazboot pattern hai)**,
`InfiniteCatalogPage.tsx:126`.

---

## 14. Focus management: modals, and SPA route changes

### 🇬🇧 English

**Focus is the keyboard user's cursor.** If you move content and do not move focus, they are lost.

### The modal: trap, then restore

**On open:**
1. **Save `document.activeElement`** — the element to come back to.
2. **Move focus into the dialog** (the first focusable node, falling back to the panel itself, which carries
   `tabIndex={-1}` for exactly that case). **If focus stayed on the trigger behind the backdrop, the user's next Tab
   would walk straight into the page they were supposed to be blocked from.**

**While open:**
3. **Trap Tab and Shift+Tab inside the dialog.** And here is the part almost everyone gets wrong:

> **`aria-modal="true"` tells a *screen reader* to ignore the rest of the page. It does NOTHING to the browser's tab
> order.** A sighted keyboard user will still Tab straight out of the dialog and into content they cannot see, behind
> the backdrop, with no visible focus indicator anywhere on screen. **The trap must be written by hand.**

4. **Escape closes it.**

**On close:**
5. **Restore focus to the saved element.** **Skipping this is the single most common modal bug.** When the dialog
   unmounts, the focused element goes with it, and the browser resets focus to `<body>`. So the keyboard user who
   pressed "Edit address" halfway down a long checkout is **silently teleported to the top of the document**, with
   nothing on screen telling them it happened. Restoring focus makes the dialog a **round trip**.

**And the scroll lock belongs in `useLayoutEffect`, not `useEffect`.** `useEffect` runs *after paint*, so the dialog
is painted once with the page still scrollable — and because locking scroll removes the scrollbar gutter, **the whole
page visibly jumps sideways a frame later.** `useLayoutEffect` runs synchronously before paint, so the first frame is
already correct. *(The rule: layout effects are for DOM mutations whose intermediate state would be visible.)*

### The SPA route change — the one almost everyone misses

Covered in doc 07 §11, and it belongs here too. In a multi-page site the browser resets focus on every navigation. In
an SPA **nothing navigates** — so a screen-reader user's focus **stays on the link they just clicked**, inside a nav
that no longer describes the page. **Nothing is announced. From their point of view, the click did nothing.**

The fix: `tabIndex={-1}` on `<main>` and `.focus({ preventScroll: true })` in an effect keyed on
`location.pathname`.

**This project.**
- `src/components/ui/useDialogA11y.ts` — **one** implementation, shared by `Modal` and `Drawer`, because *"identical code that gets copy-pasted is code where one copy quietly rots"*. `:40` — `restoreFocusRef`, in a ref because it must survive the close without causing a render. `:57` — `useLayoutEffect` for the scroll lock, with the full explanation. `:62-66` — it **saves and restores the previous `overflow` value** rather than blindly resetting to `''`, because *"if a Drawer opens a Modal, the Modal's cleanup would unlock the page while the Drawer is still open"*. `:21-27` — the focusable-node query filters out `display:none` branches, because focusing one is a no-op and the Tab cycle would appear to "stick".
- `src/components/layout/AppLayout.tsx:26-33` — the route-change focus move.
- `src/components/ui/Modal.stories.tsx:158-185` — **and all of it is tested**, in a real browser, by a play function: opening from the keyboard, asserting the dialog has an accessible name and `aria-modal`, asserting focus **moved inside**, and asserting that Escape closes it **and focus returns to the trigger**.

### 🇮🇳 हिंदी

**Focus keyboard user ka cursor hai.** Agar aap content hilate ho aur focus nahi hilate, to woh kho jaata hai.

**Modal — trap, phir restore:**
1. **`document.activeElement` bacha lo.**
2. **Focus dialog ke andar le jao.** **Agar focus backdrop ke peeche trigger par hi rehta, to user ka agla Tab seedha
   us page mein chala jaata jise block karna hi maqsad tha.**
3. **Tab aur Shift+Tab ko dialog ke andar trap karo.** Aur yahin lagbhag sab galti karte hain:

> **`aria-modal="true"` sirf *screen reader* ko kehta hai ki baaki page ko ignore kare. Woh browser ke tab order ka
> kuch nahi bigadta.** Dekhne wala keyboard user phir bhi Tab dabakar dialog se bahar, backdrop ke peeche us content
> mein chala jaayega jo usko dikh hi nahi raha. **Trap haath se likhna padta hai.**

4. **Escape band kare.**
5. **Band hone par focus wapas bachaye hue element par.** **Yeh chhodna modal ki sabse aam bug hai.** Dialog unmount
   hote hi focused element uske saath chala jaata hai aur browser focus `<body>` par reset kar deta hai. To jis
   keyboard user ne lambe checkout ke beech "Edit address" dabaya tha, woh **chupchaap document ke sabse upar
   pahuncha diya jaata hai**, aur screen par kuch bhi nahi jo yeh bataye ki hua kya.

**Aur scroll lock `useLayoutEffect` mein**, `useEffect` mein nahi — warna page ek frame ke liye **saaf-saaf bagal
mein khisak jaata hai.**

**Is project mein.** `src/components/ui/useDialogA11y.ts` — **ek** implementation, Modal aur Drawer dono ke liye
(`:40` `restoreFocusRef`, `:57` `useLayoutEffect`, `:62-66` purana `overflow` bachakar restore — kyunki Drawer se
khula Modal band hote hi page ko unlock nahi karna chahiye), `AppLayout.tsx:26-33` (route change par focus), aur
**`Modal.stories.tsx:158-185` — yeh sab asli browser mein test bhi hota hai.**

---

## 15. Keyboard operability and visible focus

### 🇬🇧 English

**The test that takes 60 seconds and finds most of your bugs: unplug your mouse.**

Then: can you reach every control with Tab? Can you *see* where you are, at every step? Can you activate everything
with Enter/Space? Can you escape every trap?

**The rules:**

1. **Everything interactive must be reachable with Tab.** A `<div onClick>` is not. Use a `<button>`.
2. **Everything must be operable with the keyboard.** A native `<button>` handles Enter *and* Space for you.
3. **Never remove the focus ring without replacing it.**

```css
/* ❌ WCAG 2.4.7 failure. The single most damaging line of CSS in existence.
   The keyboard user is now navigating a page with no cursor. */
*:focus { outline: none; }

/* ✅ Replace it with something better, not with nothing. */
:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}
```

**`:focus-visible` is the modern answer to the reason people write `outline: none` in the first place.** The
complaint was always *"the ring shows up when I click a button with the mouse, and it looks ugly"*. `:focus-visible`
applies **only when the browser heuristically decides the user needs it** — keyboard navigation, yes; a mouse click on
a button, no. So you get the clean look **and** the accessible one. There is no longer any excuse.

4. **Never put a positive `tabIndex`.** `tabIndex={1}` does not mean "first"; it means "**before every element with
   tabIndex 0**", i.e. before the entire natural document order. One positive tabindex anywhere on the page reorders
   the whole tab sequence into something nobody can predict. `tabIndex={0}` (in natural order) and `tabIndex={-1}`
   (programmatically focusable, not in the tab order) are the only two you should ever write.
5. **`disabled` vs `aria-disabled` — a real trade-off, not a style choice.** A `disabled` element is **not focusable**,
   so a screen-reader user tabbing a form **never lands on it and never learns why it is unavailable.** When the
   disabled state carries information the user must discover ("Checkout — fix 2 errors first"), the correct pattern is
   the inverse: **keep it enabled and focusable, set `aria-disabled="true"`, and no-op the handler.**

**This project.**
- `src/components/ui/Button.stories.tsx:18` — that exact trade-off, documented in the component's own docs: *"We use the real `disabled` attribute, not `aria-disabled`. That removes the button from the tab order — acceptable here because a loading button already has focus (the user just pressed it). The trade-off matters though… When the disabled state carries information the user must discover, the correct pattern is the inverse."*
- `Button.stories.tsx:17` — `isLoading` sets **both** `disabled` **and `aria-busy`**: *"The spinner is a purely visual signal; `aria-busy` is what tells assistive tech 'this control is working'. Without it a screen-reader user presses Save and hears nothing at all."*
- `Button.stories.tsx:19` — `type` defaults to `"button"`, because **a `<button>` inside a `<form>` with no `type` is a submit button and will silently submit it.**
- `src/components/ui/Rating.stories.tsx:30` — the star rating's inputs are **`sr-only`, not `display: none`** — *"a hidden input is not focusable, which would silently destroy the exact keyboard behaviour we came here for."*
- `src/features/admin/components/ImageUpload.tsx:318-361` — the same principle for the file input, with `focus-within` on the label so the focus ring is **visible** even though focus is really on the clipped input.

### 🇮🇳 हिंदी

**Woh test jo 60 second leta hai aur aapki zyadatar bugs pakad leta hai: mouse nikal do.** Phir: kya har control Tab se
pahunch mein hai? Kya har kadam par **dikhta** hai ki aap kahan ho? Kya sab kuch Enter/Space se chalta hai?

**Focus ring kabhi bhi bina badle mat hatao.** `*:focus { outline: none; }` **WCAG 2.4.7 fail** hai — keyboard user ab
bina cursor ke page chala raha hai.

**`:focus-visible` us shikayat ka aadhunik jawab hai jiski wajah se log `outline: none` likhte hain.** Shikayat hamesha
yeh thi ki *"mouse se button click karne par ring aa jaati hai, badsurat lagti hai"*. `:focus-visible` **tabhi lagta hai
jab browser ko lagta hai ki user ko iski zaroorat hai** — keyboard par haan, mouse click par nahi. Ab koi bahana nahi
bachta.

**Positive `tabIndex` kabhi mat lagao.** `tabIndex={1}` ka matlab "pehla" nahi, "**har tabIndex-0 element se pehle**"
hai — yaani poore natural document order se pehle. Page par kahin ek positive tabindex poore tab sequence ko aisa kar
deta hai jo koi predict nahi kar sakta.

**`disabled` vs `aria-disabled` — asli trade-off hai, style ki pasand nahi.** `disabled` element **focusable nahi**
hota, to screen-reader user form Tab karte hue **uspar aata hi nahi aur usko pata hi nahi chalta ki woh kyun band hai.**
Jab disabled hone mein khud koi jaankari chhupi ho ("Checkout — pehle 2 errors theek karo"), to sahi pattern ulta hai:
**usko enabled aur focusable rakho, `aria-disabled="true"` lagao, aur handler ko no-op kar do.**

**Is project mein.** `Button.stories.tsx:17-19`, `Rating.stories.tsx:30` (`sr-only`, `display:none` nahi),
`ImageUpload.tsx:318-361`.

---

## 16. Skip links, contrast, `prefers-reduced-motion`, sr-only

### 🇬🇧 English

**Skip link.** The **first focusable element on the page**, invisible until focused. A keyboard user can jump straight
past the nav instead of tabbing through thirty links **on every single page**. **WCAG 2.4.1.**

```css
.skip-link { position: absolute; left: -9999px; }
.skip-link:focus { left: 1rem; top: 1rem; /* now visible */ }
```

`src/components/layout/Header.tsx:65` — `<a href="#main-content" className="skip-link">`, targeting the same
`<main id="main-content" tabIndex={-1}>` that the route-change focus effect uses. One target, two uses.

**Colour contrast (WCAG 1.4.3).** Normal text: **4.5:1**. Large text (18pt+, or 14pt bold): **3:1**. UI components and
graphical objects (a focus ring, an input border, an icon that carries meaning): **3:1** — this last one is routinely
missed, and it means your placeholder grey and your disabled-button grey are probably failing.

**And colour must never be the only carrier of meaning (WCAG 1.4.1).** A red border on an invalid field is invisible to
a colour-blind user (~8% of men) **and** to a screen reader. Pair it with `aria-invalid` **and** a text message. That is
exactly why `Input.tsx` does all three.

**`prefers-reduced-motion`.** For users with vestibular disorders, a parallax scroll or a large sliding transition can
cause genuine nausea and dizziness. This is not a preference; it is a medical accommodation.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

Note `scroll-behavior: auto` — `smooth` scrolling is motion too. (And in JS: `window.scrollTo({ behavior: 'instant' })`,
which is what `AppLayout.tsx:27` uses for its route-change scroll reset.)

**Screen-reader-only text (`sr-only`).** Visually hidden, but **present in the accessibility tree**:

```css
.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
}
```

**Never `display: none` or `visibility: hidden` for this** — those remove the element from the accessibility tree **and
the tab order** entirely, which is the opposite of what you want. That distinction is the whole reason the file input in
`ImageUpload.tsx:352` is `sr-only` and not hidden (doc 09, §9), and why the star-rating inputs are too
(`Rating.stories.tsx:30`).

**And the reverse: `aria-hidden="true"`** hides an element from AT while leaving it **visible**. That is for **decorative**
content — an icon that merely restates the label next to it. `Button.stories.tsx:20`: *"Icons are `aria-hidden`. They
restate the label; announcing them would duplicate it. **An icon-only button therefore still needs its own
`aria-label`.**"*

**One accessible name, not five.** `Rating.stories.tsx:59` shows the payoff: a read-only rating renders as **a single
`role="img"` with `aria-label="Rated 4.5 out of 5, 128 reviews"`** — *"Five stars on screen, one node in the a11y tree."*
Five separately-announced star icons is noise, not information.

### 🇮🇳 हिंदी

**Skip link.** Page ka **pehla focusable element**, focus hone tak invisible. Keyboard user seedha nav ke aage kood
sakta hai, bajaye **har page par** tees links Tab karne ke. **WCAG 2.4.1.** — `Header.tsx:65`.

**Colour contrast (WCAG 1.4.3).** Normal text **4.5:1**; bada text **3:1**; **UI components aur graphical objects
(focus ring, input border, matlab batane wala icon) 3:1** — yeh aakhri wala aksar chhoot jaata hai.

**Aur rang kabhi bhi matlab ka akela vaahak nahi hona chahiye (WCAG 1.4.1).** Invalid field par laal border
colour-blind user (~8% purush) ko dikhta hi nahi **aur** screen reader ko bhi nahi. Uske saath `aria-invalid` **aur**
text message dono do.

**`prefers-reduced-motion`.** Vestibular disorder wale users ke liye parallax ya bada sliding transition sach mein
matli aur chakkar la sakta hai. **Yeh pasand nahi, medical accommodation hai.** (`scroll-behavior: auto` bhi — `smooth`
scrolling bhi motion hi hai; isliye `AppLayout.tsx:27` `behavior: 'instant'` use karta hai.)

**`sr-only`** — dikhta nahi, par **accessibility tree mein maujood hai**. **Iske liye `display: none` ya
`visibility: hidden` kabhi nahi** — woh element ko a11y tree **aur tab order dono** se hata dete hain, jo bilkul ulta
hai. Isi wajah se `ImageUpload.tsx:352` ka file input `sr-only` hai, hidden nahi.

**Aur ulta: `aria-hidden="true"`** element ko AT se chhupata hai par **dikhta rehta hai** — **sajaawati** cheezon ke
liye. `Button.stories.tsx:20`: *"Icons `aria-hidden` hain. Woh label hi dohraate hain… **isliye icon-only button ko apna
`aria-label` chahiye hi.**"*

---

## 17. How to actually TEST accessibility

### 🇬🇧 English

**The four layers, and none of them replaces the others:**

**1. Automated — `axe`.** Catches missing labels, bad contrast, invalid ARIA, duplicate ids, missing landmarks, empty
buttons.

```tsx
import { axe } from 'vitest-axe';
it('has no axe violations', async () => {
  const { container } = render(<CheckoutForm />);
  expect(await axe(container)).toHaveNoViolations();
});
```

**Be honest about its limits: axe catches roughly 30–40% of WCAG issues.** It is a **linter**, not an audit. It cannot
tell you that your focus order is illogical, that your `aria-label` says "button" (technically a name; practically
useless), that your modal does not restore focus, or that your carousel is unusable. **A page with zero axe violations
can be completely unusable.** Anyone who claims automated testing "covers accessibility" has not tried to use their own
product with a keyboard.

**2. Storybook's a11y addon.** Runs axe on **every story**, in the browser, on every render. Because your components are
already in Storybook, this is the cheapest possible coverage — you get it for free.

**3. Keyboard-only walkthrough.** **Unplug the mouse.** Tab through the whole flow. This finds, in about a minute, the
things axe structurally cannot: an unreachable control, an invisible focus ring, a modal you cannot escape, a focus
order that jumps around the page, an infinite-scroll footer you can never reach.

**4. Screen readers.** VoiceOver (macOS/iOS, built in — Cmd+F5), NVDA (Windows, free), TalkBack (Android). Nothing else
tells you that your form announces *"edit text, blank"* five times in a row because none of your inputs have labels.
**Ten minutes with VoiceOver will change how you write JSX permanently.**

**This project.** The a11y addon is not merely installed — **it is configured to FAIL the build.**
`.storybook/preview.tsx:86-88`:

```ts
a11y: { test: 'error' },
```

with the comment: *"`'error'` fails the Vitest/CI run on any axe violation. That is the entire point of wiring up the
a11y addon: **a warning nobody reads is not a quality gate.** Accessibility regressions should break the build like any
other bug."*

Combined with the `storybook` Vitest project (`vite.config.ts:56-69`) that runs every story in a real Chromium via
Playwright, this means: **any story with an axe violation turns CI red.** That is layers 1 and 2, automated, on every
component, on every commit. Layers 3 and 4 remain human work — and the play functions (§21) automate a slice of layer 3
by driving the keyboard.

### 🇮🇳 हिंदी

**Chaar parat, aur koi bhi doosri ki jagah nahi le sakti:**

**1. Automated — `axe`.** Missing labels, contrast, galat ARIA, duplicate ids, khaali buttons — yeh sab pakadta hai.
**Par imaandari se: axe lagbhag 30–40% WCAG issues hi pakadta hai.** Woh ek **linter** hai, audit nahi. Woh nahi bata
sakta ki aapka focus order bewakoofi bhara hai, ki aapka modal focus restore nahi karta, ki aapka carousel istemaal hi
nahi ho sakta. **Zero axe violations wala page poori tarah unusable ho sakta hai.**

**2. Storybook ka a11y addon.** **Har story** par, browser mein, har render par axe chalata hai. Components pehle se
Storybook mein hain, to yeh sabse sasti coverage hai — muft mein milti hai.

**3. Keyboard-only walkthrough.** **Mouse nikal do.** Poore flow ko Tab karo. Ek minute mein woh sab mil jaata hai jo axe
structurally pakad hi nahi sakta.

**4. Screen readers.** VoiceOver (Cmd+F5), NVDA, TalkBack. **VoiceOver ke saath das minute aapka JSX likhne ka tareeka
hamesha ke liye badal denge.**

**Is project mein.** a11y addon sirf install nahi hai — **woh build FAIL karne ke liye configure hai.**
`.storybook/preview.tsx:86-88` — `a11y: { test: 'error' }`, aur comment: *"**jo warning koi padhta hi nahi, woh quality
gate hai hi nahi.** Accessibility regressions ko baaki bugs ki tarah build todni chahiye."* `vite.config.ts:56-69` ke
`storybook` project ke saath milkar iska matlab hai: **jis bhi story mein axe violation hai, CI laal.**

---

# STORYBOOK

## 18. What Storybook is for

### 🇬🇧 English

Storybook renders your components **in isolation**, outside the app. Four distinct jobs, and it is worth naming all
four, because people usually only know the first:

1. **Isolated development.** Build the empty state, the error state, the loading state, the 40-character-product-name
   state — **without** logging in, adding three items to a cart, and forcing a 500 from the API. The states you develop
   in isolation are the states you actually *develop*; the ones you have to set up by hand are the ones that ship
   broken.
2. **Living documentation.** A component's props, variants and **the decisions behind them**, next to a live, playable
   instance. A design system that lives in a Figma file and a Confluence page is a design system nobody reads.
3. **Visual regression.** Snapshot the **rendered pixels** of every story and diff them on each PR (Chromatic). Catches
   "the button is now invisible on dark mode", which no DOM assertion ever will.
4. **Accessibility auditing.** axe on every story, every render (§17, §22).

**And in this project, a fifth: it is the integration test suite.** Stories run as real browser tests through the Vitest
addon (§22). A story is not a demo — it is a **fixture**, and a fixture that is already written is a test that is
almost free.

### 🇮🇳 हिंदी

Storybook aapke components ko **alag-thalag**, app ke bahar render karta hai. Chaar alag kaam — aur chaaron ka naam lena
chahiye, kyunki log aksar sirf pehla jaante hain:

1. **Isolated development.** Empty state, error state, loading state, 40-akshar wale product naam ka state — **bina**
   login kiye, bina cart mein teen cheezein daale, bina API se 500 nikalwaye. Jo states aap isolation mein banate ho,
   wahi states aap sach mein *banate* ho; jinko haath se set up karna padta hai wahi toote hue ship hote hain.
2. **Living documentation.** Component ke props, variants aur **unke peeche ke faisle**, ek zinda, chalne wale instance
   ke saath. Jo design system Figma file aur Confluence page mein rehta hai, use koi nahi padhta.
3. **Visual regression.** Har story ke **rendered pixels** ka snapshot aur har PR par diff (Chromatic). "Dark mode mein
   button ab invisible hai" — jo koi DOM assertion kabhi nahi pakadti.
4. **Accessibility auditing.** Har story, har render par axe.

**Aur is project mein, paanchwa kaam: yeh integration test suite hai.** Story demo nahi hai — woh ek **fixture** hai, aur
jo fixture pehle se likha hai woh lagbhag muft ka test hai.

---

## 19. CSF3, args, argTypes, autodocs

### 🇬🇧 English

**Component Story Format 3** — a default export (the `meta`) and named exports (the stories).

```tsx
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';

const meta = {
  title: 'UI/Button',
  component: Button,
  tags: ['autodocs'],          // <- generates a docs page from the props + argTypes
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'outline', 'ghost', 'danger'],
      description: 'Visual weight. `danger` is reserved for destructive, irreversible actions.',
    },
    isLoading: {
      control: 'boolean',
      description: 'Swaps the leading icon for a spinner, and sets `disabled` + `aria-busy`.',
    },
  },
  args: {                       // <- DEFAULT args, inherited by every story below
    children: 'Add to cart',
    variant: 'primary',
    size: 'md',
  },
} satisfies Meta<typeof Button>;   // <- `satisfies`, not `:`, so `StoryObj<typeof meta>` infers arg types

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};                          // inherits every default arg
export const Loading: Story = { args: { isLoading: true } };  // overrides one
```

- **`args`** are the component's props, as **live, editable data**. Storybook renders a Controls panel from them
  automatically, so a designer or a PM can change `variant` in the browser without touching code.
- **`argTypes`** describe *how* to control each arg, and **document it**. That `description` string is what appears in
  the autodocs props table.
- **`tags: ['autodocs']`** generates a documentation page from the component's TypeScript types + your `argTypes` + the
  `docs.description` blocks. **The docs cannot drift from the component, because they are generated from it.**
- **`satisfies Meta<typeof Button>`** rather than `: Meta<...>` is what preserves the literal types, so
  `StoryObj<typeof meta>` knows exactly which args exist and typos in a story's `args` are compile errors.

**The `docs.description.component` block is where the real value is**, and this project uses it properly: not "this is a
button", but **the decisions and their trade-offs**. Read `src/components/ui/Button.stories.tsx:12-21` — it explains why
`isLoading` sets `aria-busy`, why the real `disabled` attribute was chosen over `aria-disabled` *and what that costs*,
why `type` defaults to `"button"`, and why icons are `aria-hidden`. **That is documentation that teaches; a props table
alone is documentation that merely lists.**

`src/components/ui/Modal.stories.tsx:14-52` goes further and is worth reading in full: it documents **why a portal** (the
stacking-context trap: *"`z-index: 9999` means '9999 among my siblings' — it cannot climb out"*), **the portal event
gotcha** (*"events bubble along the React tree, not the DOM tree"*), the full **focus-management** contract, why the
scroll lock is a `useLayoutEffect`, and why the backdrop is a **sibling** of the panel rather than its parent.

### 🇮🇳 हिंदी

**Component Story Format 3** — ek default export (`meta`) aur named exports (stories).

- **`args`** component ke props hain, **zinda, badalne layak data** ki tarah. Storybook unse Controls panel khud bana
  deta hai, to designer ya PM browser mein hi `variant` badal sakta hai, bina code chhuye.
- **`argTypes`** batate hain ki har arg ko *kaise* control karna hai, **aur usko document karte hain**.
- **`tags: ['autodocs']`** component ke TypeScript types + aapke `argTypes` + `docs.description` se documentation page
  bana deta hai. **Docs component se drift kar hi nahi sakti, kyunki woh usi se bani hai.**
- **`satisfies Meta<typeof Button>`** (na ki `: Meta<...>`) literal types bacha leta hai, to story ke `args` mein typo
  compile error banta hai.

**Asli value `docs.description.component` block mein hai**, aur yeh project usko theek se istemaal karta hai: "yeh button
hai" nahi, balki **faisle aur unke trade-offs**. `Button.stories.tsx:12-21` padhiye. `Modal.stories.tsx:14-52` to aur aage
jaata hai — portal kyun (stacking-context ka jaal: *"`z-index: 9999` ka matlab hai '9999 mere bhai-behno ke beech' — woh
bahar nikal hi nahi sakta"*), portal ka event gotcha (*"events React tree par bubble karte hain, DOM tree par nahi"*),
poora focus-management contract, scroll lock `useLayoutEffect` mein kyun, aur backdrop panel ka **bhai** kyun hai, baap
kyun nahi.

---

## 20. Decorators — providers and the theme toolbar

### 🇬🇧 English

**Concept.** A **decorator** wraps every story (or every story in a file) in extra markup. It is where the environment
lives.

**The provider decorator.** Components under test reach for context — router links, query hooks, the cart store, toasts.
Rather than making **every story wrap itself**, one decorator provides the whole environment once.

**Two details in this project's decorator are exactly right, and both are the same lessons as the test wrapper in §9:**

1. **A FRESH store and query client per story.** *"Each story gets a fresh store and query client, so one story's cart or
   cache can never leak into the next."* Without this, opening the "Cart with items" story and then the "Empty cart" story
   shows you… items.
2. **`MemoryRouter`, not `BrowserRouter`.** *"A story must not push onto the real browser history, or clicking a link
   inside the preview iframe navigates the entire Storybook UI."* Anyone who has done this once remembers it.

```tsx
// .storybook/preview.tsx:23
const withProviders: Decorator = (Story) => {
  const store = makeStore([]);              // fresh, per story
  const queryClient = createQueryClient();  // fresh, per story

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ToastProvider>
            <Story />
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </ReduxProvider>
  );
};
```

**The theme toolbar.** `globalTypes` adds a dropdown to Storybook's toolbar; a decorator reads
`context.globals.theme` and drives the app's class-based dark mode from it. **Every story is now instantly checkable in
both themes** — which is how you catch the dark-mode contrast failure that would otherwise ship.

```tsx
// .storybook/preview.tsx:41
const withTheme: Decorator = (Story, context) => {
  const theme = context.globals.theme as 'light' | 'dark';
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  return <div className="bg-slate-50 p-6 dark:bg-slate-950">{<Story />}</div>;
};
```

**And do not forget the stylesheet.** `.storybook/preview.tsx:12` — `import '../src/index.css'`. *"Without this import
every story renders unstyled — Storybook builds its own bundle and knows nothing about the app's entry point."* That is
the first ten minutes of everybody's first Storybook setup.

**Decorator order matters:** `decorators: [withTheme, withProviders]` (`:57`) — the array is applied so that the **first
is outermost**. Theme wraps providers wraps the story.

### 🇮🇳 हिंदी

**Concept.** **Decorator** har story ko extra markup mein lapetta hai. Environment wahin rehta hai.

**Is project ke decorator ki do baatein bilkul sahi hain, aur dono §9 wale test wrapper ke hi sabak hain:**

1. **Har story ke liye NAYA store aur query client.** *"Har story ko naya store aur query client milta hai, taaki ek
   story ka cart ya cache agli mein leak na ho."* Iske bina "Cart with items" story kholne ke baad "Empty cart" story
   mein bhi… items dikhenge.
2. **`MemoryRouter`, `BrowserRouter` nahi.** *"Story ko asli browser history par push nahi karna chahiye, warna preview
   iframe ke andar link click karne se poora Storybook UI navigate ho jaayega."*

**Theme toolbar.** `globalTypes` Storybook ke toolbar mein dropdown daal deta hai; decorator `context.globals.theme`
padhkar app ka class-based dark mode chalata hai. **Ab har story dono themes mein turant check ho sakti hai** — aur isi
tarah woh dark-mode contrast failure pakdi jaati hai jo warna ship ho jaati.

**Aur stylesheet mat bhoolna.** `.storybook/preview.tsx:12` — `import '../src/index.css'`. *"Iske bina har story bina
style ke render hoti hai — Storybook apna alag bundle banata hai aur app ke entry point ke baare mein kuch nahi jaanta."*

---

## 21. Play functions: stories as interaction tests

### 🇬🇧 English

**Concept.** A `play` function runs **after the story renders**, in the **real browser**, and drives the component with
`userEvent` — then asserts with the same `expect` you use in Vitest.

**This is the payoff of Storybook.** The story already sets the component up. Adding a play function turns that fixture
into an **interaction test for free**, and — because it runs in a real browser rather than jsdom — it can test the things
jsdom **cannot**: real focus, real Tab order, real layout, real `IntersectionObserver`.

**This project.** `src/components/ui/Modal.stories.tsx:158-185`:

```tsx
play: async ({ canvasElement, step }) => {
  const canvas = within(canvasElement);

  await step('Open the modal from the keyboard', async () => {
    const trigger = canvas.getByRole('button', { name: /remove from cart/i });
    trigger.focus();
    await userEvent.keyboard('{Enter}');

    // `screen`, not `canvas` — the dialog is PORTALLED to <body>, so it is
    // outside canvasElement entirely. This trips people up constantly.
    const dialog = await screen.findByRole('dialog');
    await expect(dialog).toBeInTheDocument();
    await expect(dialog).toHaveAccessibleName('Remove from cart?');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  await step('Focus has moved inside the dialog', async () => {
    await expect(dialog.contains(document.activeElement)).toBe(true);
  });

  await step('Escape closes it, and focus returns to the trigger', async () => {
    await userEvent.keyboard('{Escape}');
    await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await expect(trigger).toHaveFocus();
  });
},
```

**Read what that test actually proves**, because it is a complete accessibility contract for a dialog, asserted in a real
browser:
- the dialog can be **opened from the keyboard** (not just clicked);
- it has an **accessible name** (a WCAG requirement for a dialog);
- it is marked `aria-modal`;
- **focus moved inside it** (so the next Tab does not walk into the page behind the backdrop);
- **Escape closes it**;
- and **focus was restored to the trigger** — the single most-forgotten modal behaviour (§14).

That is six real bugs, prevented, by one story that you were going to write anyway.

**Two details worth stealing:**
- **`step()`** groups the assertions and labels them in Storybook's Interactions panel, so a failure tells you *which
  phase* broke — and you can **replay it visually**, step by step, in the browser. Debugging a failing test by *watching*
  it is a genuinely different experience from reading a stack trace.
- **`screen` vs `within(canvasElement)`** — a portalled dialog is rendered to `<body>`, **outside** the story's canvas
  element. `within(canvas).getByRole('dialog')` will **never** find it. This catches everyone once.

Other play functions in this project: `Accordion`, `Drawer`, `QuantityStepper`, `Pagination`, `Rating`, `Tabs` — i.e.
**every component whose value is in its interaction**, which is exactly the right selection criterion.

### 🇮🇳 हिंदी

**Concept.** `play` function story render hone ke **baad**, **asli browser** mein chalti hai, `userEvent` se component ko
chalati hai — aur wahi `expect` se assert karti hai jo aap Vitest mein use karte ho.

**Yahi Storybook ka asli faayda hai.** Story pehle hi component set up kar chuki hai. Us fixture par play function laga
dene se woh **muft mein ek interaction test** ban jaati hai — aur kyunki woh asli browser mein chalti hai, jsdom mein na
ho sakne wali cheezein test kar sakti hai: **asli focus, asli Tab order, asli layout, asli `IntersectionObserver`.**

**Is project mein.** `Modal.stories.tsx:158-185` — aur dekhiye ki woh test **sach mein kya sabit karta hai**: dialog
**keyboard se khulta hai**; uska **accessible name** hai; `aria-modal` laga hai; **focus uske andar chala gaya** (to agla
Tab backdrop ke peeche ke page mein nahi jaayega); **Escape band karta hai**; aur **focus wapas trigger par aa gaya** —
modal ka sabse zyada bhoola jaane wala behaviour. **Chhe asli bugs, ek hi story se roki gayin — woh story jo aap waise
bhi likhne wale the.**

**Do cheezein churane layak:**
- **`step()`** assertions ko group aur label karta hai, to failure batata hai ki **kaunsa phase** toota — aur aap usko
  browser mein **dikh-dikh kar, kadam-dar-kadam replay** kar sakte ho.
- **`screen` vs `within(canvasElement)`** — portalled dialog `<body>` par render hota hai, story ke canvas element ke
  **bahar**. `within(canvas).getByRole('dialog')` usko **kabhi nahi** dhoondh payega. Yeh sabko ek baar pakadta hai.

---

## 22. Running stories as tests, and the a11y addon that FAILS the build

### 🇬🇧 English

**The setup that ties everything together.** `vite.config.ts:43-71` defines **two Vitest projects**:

```ts
test: {
  projects: [
    {
      // 1. Unit / integration tests, in jsdom: components, hooks, reducers, utils.
      extends: true,
      test: {
        name: 'unit',
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./src/test/setup.ts'],
        include: ['src/**/*.{test,spec}.{ts,tsx}'],
      },
    },
    {
      // 2. Every Storybook story, run as a REAL BROWSER TEST via Playwright.
      extends: true,
      plugins: [storybookTest({ configDir: path.join(dirname, '.storybook') })],
      test: {
        name: 'storybook',
        browser: {
          enabled: true,
          headless: true,
          provider: playwright({}),
          instances: [{ browser: 'chromium' }],
        },
      },
    },
  ],
}
```

`npm test` runs the unit project; `npm run test:ui` (`package.json:15`) runs **every story as a browser test.**

**What that second project actually does for you, per story:**
1. **Renders it.** A story that throws is a failing test — so a component that crashes on an edge-case prop is caught
   without anybody writing a "renders without crashing" test.
2. **Runs its `play` function**, if it has one — a full interaction test, in Chromium, with real focus and a real tab
   order.
3. **Runs `axe` on it**, via the a11y addon.

**And the line that makes point 3 matter:** `.storybook/preview.tsx:86-88`

```ts
a11y: { test: 'error' },
```

> *"`'error'` fails the Vitest/CI run on any axe violation. That is the entire point of wiring up the a11y addon: **a
> warning nobody reads is not a quality gate.** Accessibility regressions should break the build like any other bug."*

**This is the whole argument, and it is the right one.** An a11y addon set to `warn` produces a yellow badge in a panel
nobody opens. Set to `'error'`, **an accessibility regression turns CI red and blocks the merge — exactly like a type
error or a failing unit test.** That is the difference between *caring about* accessibility and *enforcing* it, and it is
one line of configuration.

**The economics are the point.** You were going to write the story anyway — for development, for the design review, for
the docs. That single artefact now gives you:
- a **development environment** (isolated states),
- **documentation** that cannot drift (autodocs),
- a **smoke test** (it renders),
- an **interaction test** (the play function, in a real browser),
- an **accessibility gate** (axe, at `error`),
- and a **visual-regression baseline** (Chromatic — `.storybook/main.ts:9`).

**Six deliverables from one file.** That is why Storybook earns its place in the build, and it is a much better answer to
"why Storybook?" than "so designers can see the components".

### 🇮🇳 हिंदी

**Woh setup jo sab kuch jodta hai.** `vite.config.ts:43-71` mein **do Vitest projects** hain: `unit` (jsdom) aur
`storybook` (Playwright ke zariye **har story ek asli browser test**).

**Woh doosra project har story par kya karta hai:**
1. **Usko render karta hai.** Jo story throw karti hai, woh fail test hai — to koi bhi component jo kisi edge-case prop
   par crash karta hai, pakda jaata hai, bina "renders without crashing" test likhe.
2. **Uska `play` function chalata hai** — poora interaction test, Chromium mein, asli focus aur asli tab order ke saath.
3. **Uspar `axe` chalata hai.**

**Aur woh line jo point 3 ko matlab deti hai:** `.storybook/preview.tsx:86-88` — `a11y: { test: 'error' }`.

> *"`'error'` kisi bhi axe violation par Vitest/CI run fail kar deta hai. a11y addon lagane ka poora maqsad yahi hai:
> **jo warning koi padhta hi nahi, woh quality gate hai hi nahi.** Accessibility regressions ko baaki bugs ki tarah build
> todni chahiye."*

**Yahi poori dalil hai, aur yeh sahi hai.** `warn` par set a11y addon ek peela badge banata hai us panel mein jise koi
kholta hi nahi. `'error'` par set, **accessibility regression CI ko laal kar deta hai aur merge rok deta hai — bilkul
type error ya fail hue unit test ki tarah.** Yahi farak hai accessibility ki *parwaah karne* aur usko *lagoo karne* mein
— aur woh ek line ki configuration hai.

**Asli baat arthashastra ki hai.** Story to aap waise bhi likhne wale the. Wahi ek file ab deti hai: **development
environment**, **documentation jo drift nahi kar sakti**, **smoke test**, **interaction test** (asli browser mein),
**accessibility gate** (axe, `error` par), aur **visual-regression baseline** (Chromatic).

**Ek file se chhe deliverables.** Isliye Storybook build mein apni jagah kamaata hai — aur "Storybook kyun?" ka yeh jawab
"taaki designers components dekh sakein" se kahin behtar hai.

---

## When to use / when not to — at a glance

| Tool | Use it when | Don't when |
|---|---|---|
| `getByRole` | Always, first | You genuinely cannot — then ask why the element has no role |
| `getByTestId` | Nothing else can identify it | You are avoiding fixing a missing role or label |
| `userEvent` | Every user interaction | You need an event a user cannot produce (`scroll`, `storage`) |
| `fireEvent` | Exactly those events | Clicks, typing, keyboard — it lies about focus and disabled |
| `findBy*` | Something appears asynchronously | It is already there (→ `getBy*`) |
| `queryBy*` | **Asserting absence** | Anything else — you lose the good error message |
| `waitFor` | A non-query condition | Wrapping a `getBy` — that is `findBy` |
| `renderHook` | Testing a reusable hook in isolation | Testing a hook that only one component uses — test the component |
| MSW | Any test that touches the network | A pure function |
| `vi.mock('axios')` | Basically never | You want your interceptors, auth and error normalisation tested |
| Snapshot | Small, stable, serialisable **data** where the shape is the contract | Component markup — it rots, and `-u` becomes muscle memory |
| ARIA | The native element genuinely cannot do it | A native element can (→ use it) |
| `aria-live="assertive"` | Errors | Status updates (→ `polite`) |
| `disabled` | The control is unavailable and the user already knows why | The reason is information they must discover (→ `aria-disabled` + focusable) |
| Play function | The component's value is in its interaction | A pure presentational component (the render + axe is enough) |
| Storybook | Any reusable component | A one-off page section used in exactly one place |

---

## Related docs

- **doc 07 — Routing**: focus management on route change; `MemoryRouter` in tests.
- **doc 08 — Auth & Security**: why MSW (which keeps your interceptors) matters more than mocking axios.
- **doc 09 — Forms & API**: the components and hooks these tests are testing.
