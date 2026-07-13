# 09 — Forms & API Integration

> **Is document mein / In this document:** react-hook-form, zod, file upload, the axios
> layer, and React Query in depth — keys, staleTime, invalidation, optimistic updates with
> rollback, infinite queries, and pagination's dirty secret. Har topic Hindi aur English
> dono mein.

---

## Table of contents

1. [Controlled vs uncontrolled — from the form angle](#1-controlled-vs-uncontrolled--from-the-form-angle)
2. [react-hook-form: register, handleSubmit, formState](#2-react-hook-form-register-handlesubmit-formstate)
3. [`Controller` — and when you actually need it](#3-controller--and-when-you-actually-need-it)
4. [Validation modes — the UX trade-off nobody thinks about](#4-validation-modes--the-ux-trade-off-nobody-thinks-about)
5. [Server errors, `setError`, and focusing the first invalid field](#5-server-errors-seterror-and-focusing-the-first-invalid-field)
6. [Multi-step forms](#6-multi-step-forms)
7. [Zod: schema-first validation, `z.infer`, and `.refine`](#7-zod-schema-first-validation-zinfer-and-refine)
8. [Sharing the schema between client and server](#8-sharing-the-schema-between-client-and-server)
9. [File upload: FormData, progress, cancellation, and the object-URL leak](#9-file-upload-formdata-progress-cancellation-and-the-object-url-leak)
10. [The axios layer: instance, interceptors, error normalisation](#10-the-axios-layer-instance-interceptors-error-normalisation)
11. [Retries, backoff, cancellation, and the out-of-order response race](#11-retries-backoff-cancellation-and-the-out-of-order-response-race)
12. [React Query: keys and the key factory](#12-react-query-keys-and-the-key-factory)
13. [staleTime vs gcTime](#13-staletime-vs-gctime)
14. [Invalidation](#14-invalidation)
15. [Optimistic updates with rollback](#15-optimistic-updates-with-rollback)
16. [Pagination: offset vs cursor, and `keepPreviousData`](#16-pagination-offset-vs-cursor-and-keeppreviousdata)
17. [Infinite queries and infinite scroll](#17-infinite-queries-and-infinite-scroll)
18. [Debounced search](#18-debounced-search)

---

## 1. Controlled vs uncontrolled — from the form angle

### 🇬🇧 English

**Concept.**

- **Controlled**: React owns the value. `value={state}` + `onChange={e => setState(e.target.value)}`.
  Every keystroke is a state update, and therefore **a re-render**.
- **Uncontrolled**: the **DOM** owns the value. You attach a `ref` and read `ref.current.value` when
  you need it. React does not re-render on typing at all.

**Why this matters for forms, specifically.** In a controlled form, **every keystroke in any field
re-renders the entire form component** — and everything under it. A 30-field checkout form with a
controlled `useState` per field re-renders 30 inputs, their labels, their validation messages, and any
memo-less children, on every single character.

Do the arithmetic: a user types a 40-character address line. That is 40 renders of the whole subtree.
On a mid-range Android phone, with a slightly heavy form, that is exactly the "why is typing laggy"
bug — and the cause is not the input, it is the tree that re-renders around it.

**react-hook-form's core insight: keep the form UNCONTROLLED, and subscribe only where you must.**

`register('email')` returns `{ name, onChange, onBlur, ref }` and spreads them onto the input. The
input keeps its own value in the DOM, exactly like a plain HTML form. RHF holds a `ref` to it. **Typing
causes zero React renders.** The component re-renders only when something *observable* changes — an
error appears, `isDirty` flips, the form submits — and even then, RHF uses a **Proxy over `formState`**
to know which of those you actually read, and skips the render if you did not read the thing that
changed.

That is the whole performance story, and it is why RHF is the default for big forms.

**The trade-off, stated honestly.** Uncontrolled means you cannot easily *derive* UI from the current
value on every keystroke — a live password-strength meter, a character counter, a "show this section if
the country is India" branch. For those, you opt back in per-field with `watch('field')` (which
subscribes *this component* to *that field*) or `useWatch({ name, control })` (which subscribes a
*child* component, so only the child re-renders). The default is fast; you pay for observability only
where you asked for it.

**This project.**
- `src/features/checkout/pages/CheckoutPage.tsx` uses `register` for all eight address fields. Nothing re-renders while the user types.
- The draft-persistence effect uses `watch(callback)` — **the subscription form**, not `const values = watch()`. The comment says exactly why: *"using `const values = watch()` here would subscribe this component to every field and undo react-hook-form's entire reason for existing."*
- `src/features/auth/components/PasswordStrengthMeter.tsx` is the legitimate case for subscribing to a value on every keystroke — and it is a *separate component*, so only it re-renders.

### 🇮🇳 हिंदी

**Concept.**

- **Controlled**: value React ke paas hai. `value={state}` + `onChange`. Har keystroke ek state update
  hai — yaani **ek re-render**.
- **Uncontrolled**: value **DOM** ke paas hai. Aap `ref` lagate ho aur zaroorat par `ref.current.value`
  padh lete ho. Typing par React re-render karta hi nahi.

**Forms ke liye yeh kyun matter karta hai.** Controlled form mein **kisi bhi field ka har keystroke
poore form component ko re-render karta hai** — aur uske neeche ka sab kuch. 30-field wale checkout form
mein, har field par apna `useState`, matlab har akshar par 30 inputs, unke labels, unke error messages,
aur bina memo wale saare children — sab dobara render.

Hisaab lagaiye: user 40 akshar ka address line likhta hai. Yaani poore subtree ke 40 renders. Mid-range
Android par thode bhaari form ke saath, yahi "typing lag kyun ho rahi hai" wali bug hai — aur wajah
input nahi, uske aas-paas re-render hota tree hai.

**react-hook-form ki asli soch: form ko UNCONTROLLED rakho, aur sirf wahin subscribe karo jahan zaroori
ho.**

`register('email')` `{ name, onChange, onBlur, ref }` deta hai jo aap input par spread kar dete ho.
Input apni value DOM mein rakhta hai, bilkul plain HTML form ki tarah. RHF uska `ref` pakde rehta hai.
**Typing par zero React renders.** Component tabhi re-render hota hai jab kuch *dikhne layak* badle — koi
error aaye, `isDirty` palte, form submit ho — aur tab bhi RHF `formState` par **Proxy** lagakar jaanta
hai ki aapne kya-kya sach mein padha hai, aur jo nahi padha uske badalne par render skip kar deta hai.

**Trade-off, imaandari se.** Uncontrolled ka matlab hai har keystroke par current value se UI derive
karna aasan nahi — live password-strength meter, character counter, "country India hai to yeh section
dikhao". Un cases mein aap per-field wapas opt-in karte ho: `watch('field')` (yeh component us field ko
subscribe karta hai) ya `useWatch({ name, control })` (child component subscribe hota hai, to sirf child
re-render hota hai). Default tez hai; observability ka daam sirf wahan dena padta hai jahan aapne maanga.

**Is project mein.** `CheckoutPage.tsx` ke aatho address fields `register` par hain. Draft persist karne
wala effect `watch(callback)` — **subscription wala roop** — use karta hai, `const values = watch()` nahi,
aur comment wajah bilkul saaf likhta hai. `PasswordStrengthMeter.tsx` woh jaayaz case hai jahan har
keystroke par value chahiye — aur woh **alag component** hai, to sirf wahi re-render hota hai.

---

### Common mistake — `watch()` at the top of the form

```tsx
// ❌ BROKEN PERFORMANCE — this subscribes the whole form component to EVERY field.
// You have just rebuilt a fully controlled form with extra steps, and thrown away
// the only reason you installed react-hook-form.
const values = watch();
useEffect(() => { saveDraft(values); }, [values]);

// ✅ FIXED — the callback form returns a subscription; the component never re-renders.
useEffect(() => {
  const subscription = watch((values) => setDraft(values as AddressFormInput));
  return () => subscription.unsubscribe();
}, [watch, setDraft]);
// -> src/features/checkout/pages/CheckoutPage.tsx (the draft-persistence effect)
```

---

### Interview questions — §1

**Basic — "Controlled or uncontrolled inputs?"**
> Controlled: React holds the value, every keystroke re-renders. Uncontrolled: the DOM holds it, you read it with a ref. React Hook Form is uncontrolled by default, which is why it scales to large forms.

**Intermediate — "Why is react-hook-form faster than a `useState`-per-field form?"**
> Because typing does not touch React state at all. The inputs are uncontrolled; RHF holds refs. The form component re-renders only when something you *subscribed to* changes — and `formState` is a Proxy, so RHF knows which fields you read and skips renders for the ones you did not.

**Advanced — "When would a controlled form still be the right call?"**
> When almost every keystroke *must* drive UI anyway: a live-preview markdown editor, a search-as-you-type box, a form where most fields conditionally reveal others. At that point you are re-rendering regardless, and the uncontrolled machinery buys you nothing but indirection. The honest rule is: uncontrolled by default; opt into observation per-field with `useWatch` in a *child* component so the re-render is scoped to the thing that actually needs the value.

---

## 2. react-hook-form: register, handleSubmit, formState

### 🇬🇧 English

**The four things you use.**

```tsx
const {
  register,      // wires an input to the form: {...register('email')}
  handleSubmit,  // validates, then calls YOUR handler with the parsed values
  formState,     // { errors, isSubmitting, isDirty, isValid, touchedFields, ... }
  setError,      // inject an error programmatically (server-side errors!)
} = useForm<LoginFormValues>({
  resolver: zodResolver(loginSchema),   // validation comes from the schema
  mode: 'onBlur',
  reValidateMode: 'onChange',
  shouldFocusError: true,
  defaultValues: { email: '', password: '' },
});
```

**`register(name)`** returns `{ name, onChange, onBlur, ref }`. Spreading it onto an `<input>` is what
connects the DOM node to RHF's internal store. The `ref` is how RHF reads the value, sets the value, and
**focuses the field** on an error.

**`handleSubmit(onValid, onInvalid?)`** returns an event handler. It:
1. calls `preventDefault()`,
2. reads every registered field's value out of the DOM,
3. runs the resolver (zod),
4. if valid → calls `onValid(parsedValues)` and tracks `isSubmitting` around your promise,
5. if invalid → populates `formState.errors` and (with `shouldFocusError`) **focuses the first invalid
   field**.

Note step 4: **if your handler returns a promise, RHF awaits it and `isSubmitting` is true for its
duration.** That is why the login button can just do `isLoading={isSubmitting}` and be correct — you do
not need your own `useState(false)` for "submitting".

**`formState` is a Proxy.** Reading `formState.errors` subscribes you to error changes. *Not* reading
`isDirty` means RHF will not re-render you when `isDirty` flips. This is why you must **destructure it**
(`const { errors, isSubmitting } = formState`) rather than passing `formState` around — the Proxy can
only see what you touch.

**`defaultValues` is read ONCE, on mount.** This is a real source of bugs. If your data arrives async
(edit an existing product), the form was already initialised with empty strings and will not magically
update. The fix is `reset(data)` when the data arrives — and `reset` is also what clears `isDirty`,
`touchedFields` and `errors`, so it is the right tool for "load a record into this form".

**This project.**
- `src/features/auth/pages/LoginPage.tsx:27-39` — the full `useForm` config, with a comment on every option.
- `src/features/admin/components/ProductFormModal.tsx:79` — `if (isOpen) reset(product ? toFormValues(product) : emptyProduct);` — the async/edit case, solved with `reset`, keyed on the modal opening.
- `src/features/checkout/pages/CheckoutPage.tsx` — `defaultValues: draft`, read once from `localStorage`. The comment explains why it is not an effect: *"an effect would mean rendering an empty form and then repopulating it, which the user sees as a flash."*
- `LoginPage.tsx:163-167` — `isLoading={isSubmitting}` and `disabled={isSubmitting}`, with a comment on *why the disabled matters*: "A double-click on a login button is a real thing users do, and two concurrent POSTs to `/auth/login` means two refresh tokens issued, one of which is immediately orphaned."

### 🇮🇳 हिंदी

**Chaar cheezein jo aap use karte ho:** `register` (input ko form se jodta hai), `handleSubmit`
(validate karke aapke handler ko parsed values deta hai), `formState` (errors, isSubmitting, isDirty…),
`setError` (programmatically error daalna — server errors!).

**`register(name)`** `{ name, onChange, onBlur, ref }` deta hai. `ref` se hi RHF value padhta hai, value
set karta hai, aur error par **field ko focus** karta hai.

**`handleSubmit`** `preventDefault` karta hai, sab values DOM se padhta hai, resolver (zod) chalata hai,
valid ho to aapka handler bulaata hai — aur **agar aapka handler promise lautata hai to RHF uska intezaar
karta hai aur tab tak `isSubmitting` true rehta hai.** Isliye login button seedha
`isLoading={isSubmitting}` likh sakta hai; apna `useState(false)` rakhne ki zaroorat hi nahi.

**`formState` ek Proxy hai.** `formState.errors` padhne se aap errors ko subscribe karte ho. Agar
`isDirty` padha hi nahi, to `isDirty` badalne par RHF aapko re-render nahi karega. Isliye usko
**destructure** karo, poora `formState` object idhar-udhar mat bhejo — Proxy sirf wahi dekh sakta hai jo
aapne chhua.

**`defaultValues` sirf EK BAAR, mount par padha jaata hai.** Yeh asli bug ki jad hai. Agar data async
aata hai (kisi product ko edit karna), to form pehle hi khaali strings se initialise ho chuka hai aur
apne aap nahi badlega. Fix hai `reset(data)` jab data aa jaaye — aur `reset` `isDirty`, `touchedFields`,
`errors` bhi saaf karta hai.

**Is project mein.** `LoginPage.tsx:27-39`, `ProductFormModal.tsx:79` (`reset` se async/edit case),
`CheckoutPage.tsx` (`defaultValues: draft`, aur effect kyun nahi — "effect ka matlab hota pehle khaali
form render karna aur phir bharna, jo user ko flash dikhta hai"), `LoginPage.tsx:163-167`.

---

## 3. `Controller` — and when you actually need it

### 🇬🇧 English

**Concept.** `register` works by putting a `ref` on a DOM input and reading `.value` off it. That only
works if there **is** a DOM input with a `.value`.

A third-party component — a `react-select`, a date picker, a star-rating widget, a rich-text editor, a
custom slider — is a **controlled** component: it exposes `value` and `onChange` props and manages its
own internals. There is no `ref` to a native input to grab. `register()` has nothing to register.

**`Controller` is the bridge.** It subscribes to the field itself and hands you
`{ field: { value, onChange, onBlur, ref }, fieldState: { error } }` to wire into whatever prop shape the
component wants.

```tsx
<Controller
  name="rating"
  control={control}
  render={({ field }) => (
    <StarRating value={field.value} onChange={field.onChange} onBlur={field.onBlur} />
  )}
/>
```

**The cost, and this is the point of the section:** a `Controller`'d field **is** controlled — it
re-renders on every change. That is fine for *one* field. It is the whole reason RHF is fast that the
other twenty fields are not.

**So the rule is:** `register` for everything with a native input; `Controller` only for the component
that genuinely cannot be registered. Reaching for `Controller` on every field, because it "feels more
React", quietly rebuilds a fully controlled form.

**This project.**
- `src/features/admin/components/ProductFormModal.tsx:214` — a `Controller` around `<ImageUpload>`, because an image uploader has no native input value to register. The comment at `:205-212` states the rule precisely: *"Controller subscribes to the field and gives us `{ value, onChange }` to hand to the component, while the rest of the form stays uncontrolled. That is the correct use of Controller: a bridge for one field, not a default for all of them."*
- `src/features/reviews/components/ReviewForm.tsx:155` — a `Controller` around the star-rating widget, for the same reason: *"there is no native input for RHF to attach a ref to."*
- Every other field in both forms uses `register`.

### 🇮🇳 हिंदी

**Concept.** `register` DOM input par `ref` lagakar uski `.value` padhta hai. Yeh tabhi chalta hai jab
`.value` wala DOM input **maujood ho**.

Koi third-party component — `react-select`, date picker, star-rating, rich-text editor, custom slider —
**controlled** hota hai: woh `value` aur `onChange` props deta hai aur apna andar khud sambhaalta hai.
Wahan kisi native input ka `ref` hai hi nahi. `register()` ke paas register karne ko kuch hai hi nahi.

**`Controller` woh pul hai.** Woh khud field ko subscribe karta hai aur aapko
`{ field: { value, onChange, onBlur, ref }, fieldState: { error } }` deta hai, jise aap component ke prop
shape mein daal sakte ho.

**Cost, aur yahi is section ka point hai:** `Controller` wala field **controlled hi hai** — har change par
re-render hota hai. Ek field ke liye bilkul theek. RHF tez isliye hai kyunki baaki bees fields aisi nahi
hain.

**Niyam:** jahan native input hai wahan `register`; `Controller` sirf us component ke liye jo sach mein
register ho hi nahi sakta. Har field par `Controller` lagana — "zyada React lagta hai" isliye — chupchaap
poora controlled form wapas bana deta hai.

**Is project mein.** `ProductFormModal.tsx:214` (`<ImageUpload>` ke around), `ReviewForm.tsx:155`
(star-rating ke around). Baaki har field `register` par.

---

### Interview questions — §3

**Basic — "What does `Controller` do?"**
> Bridges react-hook-form to a controlled third-party component that has no native input to register. It gives you `field.value` / `field.onChange` to pass through.

**Intermediate — "Why not use `Controller` everywhere for consistency?"**
> Because a `Controller`'d field is controlled, and re-renders on every change. Using it everywhere reconstructs the exact performance problem RHF exists to avoid. Use `register` wherever there is a real input.

**Advanced — "You have a 40-field form and one `Controller`'d rich-text editor. Typing in the editor is janky. Why, and what do you do?"**
> The `Controller` re-renders the component that renders it — and if that is the form component, all 40 fields re-render on every keystroke in the editor, even though 39 of them are uncontrolled and did not change. React will still walk them. The fix is to **isolate the subscription**: extract the editor + its `Controller` into its own child component (or use `useController` inside that child), so only the child re-renders. The uncontrolled fields sit in the parent, which never re-renders at all. Same principle as `useWatch` in a child rather than `watch` in the parent.

---

## 4. Validation modes — the UX trade-off nobody thinks about

### 🇬🇧 English

This is asked more often than people expect, because it reveals whether you have actually *used* a form
or just configured one.

| `mode` | When it validates | The problem |
|---|---|---|
| `onSubmit` (default) | Only on submit | The user fills eight fields, hits submit, and *only then* learns three are wrong. Feedback arrives long after the mistake. |
| `onChange` | Every keystroke | **Hostile.** The user types `g` and is told "Enter a valid email address". Then `ga` — still wrong. Then `gav`… They are being scolded for the crime of **not having finished typing yet.** It is also the most expensive mode: a full schema parse per keystroke, per field. |
| `onBlur` | When the user **leaves** the field | They have declared themselves done with it. Feedback is per-field and immediate, but **never interrupts composition.** |
| `onTouched` | On first blur, then on change | Effectively the combination below, built in. |
| `all` | Blur *and* change | The cost of `onChange` with none of its benefit over `onTouched`. |

**The right default is `mode: 'onBlur'` + `reValidateMode: 'onChange'`.**

Read what that combination does:
- **Before a field has failed:** validate on blur. The user types freely; when they move on, they find
  out.
- **After a field has failed:** switch to validating on every keystroke. At that point the user is
  *actively fixing a known error*, and live feedback is **help**, not nagging — they see the error clear
  the moment they correct it, instead of having to blur again to find out.

That is the combination that feels correct, and being able to explain *why* is the answer.

**One more, and it is an accessibility point:** `shouldFocusError: true` (the default) means that on a
**failed submit, RHF focuses the first invalid field.** Without it, a keyboard or screen-reader user is
left standing at the submit button with an error message somewhere above them that they may never
discover — and on a long form, possibly off-screen. **Moving focus to the problem is how you tell them
*where* the problem is.** See doc 10, §a11y.

**This project.** `src/features/checkout/pages/CheckoutPage.tsx` — the `useForm` config carries a
25-line comment that is exactly this table, and lands on `mode: 'onBlur'`, `reValidateMode: 'onChange'`,
`shouldFocusError: true`, with the accessibility rationale spelled out. `LoginPage.tsx:35-37` uses the
same trio.

### 🇮🇳 हिंदी

Yeh sawaal socha se zyada poochha jaata hai, kyunki isse pata chalta hai ki aapne form sach mein
*istemaal* kiya hai ya sirf configure.

- **`onSubmit` (default)** — user aath field bharta hai, submit dabata hai, aur *tab* pata chalta hai ki
  teen galat hain. Galti ke bahut baad feedback.
- **`onChange`** — **dushmani wala mode.** User `g` likhta hai aur turant sunta hai "Enter a valid email
  address". Phir `ga` — abhi bhi galat. Phir `gav`… Usko is jurm ki saza mil rahi hai ki **usne abhi
  likhna khatam nahi kiya.** Aur yeh sabse mehnga mode bhi hai: har keystroke, har field par poora schema
  parse.
- **`onBlur`** — jab user field **chhod deta hai**, yaani jab woh khud keh chuka hai "main is field se
  fursat mein hoon". Feedback per-field aur turant, par likhne ke beech mein tokta nahi.

**Sahi default hai `mode: 'onBlur'` + `reValidateMode: 'onChange'`.** Field fail hone se pehle blur par
validate karo; fail hone ke **baad** har keystroke par — us waqt user ek maloom error theek kar raha hai,
aur live feedback **madad** hai, tokna nahi: jaise hi woh sudhar karta hai error gaayab ho jaata hai,
usko dobara blur karke pata karne ki zaroorat nahi.

**Ek aur, aur yeh accessibility ki baat hai:** `shouldFocusError: true` (default) ka matlab hai ki
**failed submit par RHF pehle invalid field ko focus kar deta hai.** Iske bina keyboard ya screen-reader
user submit button par khada reh jaata hai, aur error message kahin upar (lambe form mein shayad screen
se bahar) pada rehta hai jo usko mile hi na. **Focus ko problem par le jaana hi usko batata hai ki
problem *kahan* hai.**

**Is project mein.** `CheckoutPage.tsx` ka `useForm` config — 25-line comment jo bilkul yahi table hai,
aur `mode: 'onBlur'`, `reValidateMode: 'onChange'`, `shouldFocusError: true` par khatam hota hai.
`LoginPage.tsx:35-37` bhi wahi teen.

---

## 5. Server errors, `setError`, and focusing the first invalid field

### 🇬🇧 English

**Concept.** Client validation catches format mistakes. The server catches everything that only the
server can know: *this email is already registered*, *that SKU exists*, *the product went out of stock*,
*your password is wrong*. Those errors arrive as a **422 with field details**, and they must land **back
on the fields they belong to** — otherwise a server error feels like a mysterious banner, and client
validation feels like a different, better system.

**The contract.** The server returns:

```json
{ "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted data is invalid.",
    "details": { "email": ["An account with that email already exists."] }
} }
```

`details` is keyed **by field name** — deliberately, so the client can map it straight onto the form with
no remapping. That shape is produced by `zodDetails()` in
`server/src/middleware/errorHandler.ts:57`, and the comment there says so: *"exactly the shape the
frontend's form components consume, so a 422 can be rendered inline under each input without any
client-side remapping."*

**The client side.**

```tsx
catch (error) {
  if (error instanceof ApiError) {
    // 1. Field-level errors go back onto their fields.
    if (error.details) {
      for (const [field, messages] of Object.entries(error.details)) {
        if (field === 'email' || field === 'password') {
          setError(field, { type: 'server', message: messages[0] });
        }
      }
    }
    // 2. Anything without a field home becomes a FORM-level error.
    setError('root.serverError', { type: String(error.code), message: error.message });
    return;
  }
  setError('root.serverError', { message: 'Something went wrong. Please try again.' });
}
```

**`root.serverError` is the detail worth knowing.** RHF has a `root` namespace **precisely for errors
that belong to the FORM, not to a field.** "Invalid credentials" is not the email's fault or the
password's — it is about the *pair*. Putting it on `email` is a lie that will confuse the user into
retyping a perfectly good address. `root` is where it belongs, and it renders as a banner above the form.

**And it must be announced.** The banner is injected into the DOM *after* the user acted. Without
`role="alert"` (which carries an implicit `aria-live="assertive"`), a screen-reader user submits, hears
**nothing**, and has no idea the attempt failed. They will press the button again.

**Errors set with `setError` are cleared on the next validation pass** (unless you pass
`{ shouldFocus: false }` and manage them yourself) — which is correct: once the user edits the email, the
server's "already registered" is no longer necessarily true.

**This project.**
- `src/features/auth/pages/LoginPage.tsx:52-81` — the whole pattern, with the `root.serverError` reasoning in a comment at `:68-70`.
- `LoginPage.tsx:105-114` — the banner, wrapped in `<div role="alert">`, with a comment explaining the a11y consequence of omitting it.
- `src/features/checkout/pages/CheckoutPage.tsx` — an `errorRef` that is **focused** when the checkout mutation fails: *"so a failed 'Place order' does not leave the user staring at an unchanged screen."* Same principle as `shouldFocusError`, applied to a form-level error.
- `server/src/middleware/errorHandler.ts:89-94` — the server returns **422, not 400**, for a schema failure: "the request was syntactically fine JSON, it just failed the rules."

### 🇮🇳 हिंदी

**Concept.** Client validation format ki galtiyan pakadta hai. Server woh sab pakadta hai jo sirf server
jaanta hai: *yeh email pehle se registered hai*, *yeh SKU maujood hai*, *product out of stock ho gaya*,
*password galat hai*. Woh errors **422 + field details** ki tarah aate hain, aur unko **wapas usi field
par** girna chahiye jiske woh hain — warna server error ek rahasyamay banner lagta hai aur client
validation ek alag, behtar system.

**Contract.** Server `details` ko **field ke naam se** key karta hai — jaan-boojhkar, taaki client bina
kisi remapping ke usko seedha form par map kar sake. Yeh shape `errorHandler.ts:57` ka `zodDetails()`
banata hai.

**`root.serverError` woh detail hai jo jaanni chahiye.** RHF mein `root` namespace **theek un errors ke
liye hai jo FORM ke hain, kisi field ke nahi.** "Invalid credentials" na email ki galti hai na password
ki — woh dono ke *jode* ki baat hai. Usko `email` par daal dena ek jhooth hai jo user ko apna bilkul sahi
address dobara type karne par majboor kar dega.

**Aur usko announce hona chahiye.** Banner user ke action ke *baad* DOM mein aata hai. `role="alert"`
(jiske saath implicit `aria-live="assertive"` aata hai) ke bina, screen-reader user submit karta hai,
**kuch nahi sunta**, aur usko pata hi nahi chalta ki koshish fail hui. Woh button dobara dabayega.

**Is project mein.** `LoginPage.tsx:52-81` (poora pattern), `:105-114` (`role="alert"` wala banner),
`CheckoutPage.tsx` (`errorRef` jo checkout mutation fail hone par **focus** hota hai),
`errorHandler.ts:89-94` (schema fail par **422, 400 nahi**).

---

### Interview questions — §5

**Basic — "The server returns a validation error. How do you show it on the form?"**
> `setError(fieldName, { type: 'server', message })` for field-level errors, keyed off a `details` object the API returns per field. Form-level errors go on `root`.

**Intermediate — "Why does react-hook-form have a `root` error namespace?"**
> For errors that belong to the form rather than any single field — "invalid credentials", "your session expired", "this order could not be placed". Attaching them to an arbitrary field misattributes the blame and sends the user to fix something that is not broken.

**Advanced — "A screen-reader user submits your form, it fails, and they think nothing happened. Why, and what are the two fixes?"**
> Two separate failures, and you need both fixes. (1) **Field errors:** RHF's `shouldFocusError` moves focus to the first invalid field on a failed submit — without it, focus stays on the submit button and the user never encounters the error text. (2) **Form-level errors:** the banner is inserted into the DOM after the interaction, so it is never announced unless it is a live region. Wrap it in `role="alert"` (implicit `aria-live="assertive"`) — `LoginPage.tsx:109` — or move focus to it explicitly, as `CheckoutPage.tsx` does with its `errorRef`. Visual proximity is not an accessibility API.

---

## 6. Multi-step forms

### 🇬🇧 English

**The design decisions, in order:**

1. **Where does the step live?** Local state is fine for a wizard the user completes in one sitting. The
   URL (`?step=review`) is better if the user might refresh, bookmark, or Back — and Back *should* go to
   the previous step, not out of the flow. Trade-off: URL state means you must guard against someone
   pasting `?step=confirmation` without having done steps 1 and 2.
2. **One `useForm` or one per step?** One per step is simpler (each validates only its own schema), but
   you must accumulate the values yourself. One shared form with a per-step schema is DRY-er but harder
   to type. Either is defensible; be able to say why you picked yours.
3. **Validate each step before advancing.** `trigger(['field1','field2'])` validates a subset. Do not let
   the user reach step 3 with a broken step 1 — they will fail at the end and have to hunt for it.
4. **Do not lose the data.** A half-typed address destroyed by an accidental refresh is one of the
   cheapest, most infuriating ways to lose a sale.
5. **Guard the steps.** An empty cart at the address step is a dead end. A user who lands on
   `/checkout?step=confirmation` with no order is a crash.

**This project.** `src/features/checkout/pages/CheckoutPage.tsx`:
- `const [step, setStep] = useState<CheckoutStep>('address')` — `'address' | 'review' | 'confirmation'`, a **union**, not a number, so an invalid step is unrepresentable.
- The address form is one `useForm`; advancing calls `handleSubmit(onAddressSubmit)`, which **validates before it advances** and stores the parsed values in `useState`.
- **Draft persistence:** `useLocalStorage(DRAFT_KEY, emptyAddress)` feeds `defaultValues`, and a `watch(callback)` subscription writes each change back. The comment names what is *not* persisted: *"An address is fine in localStorage; a card number, a CVV or a password never is — localStorage is plaintext, unencrypted, origin-wide, and readable by any script that gets injected into the page."*
- **The guards are `<Navigate>` during render**, not effects — so no protected content flashes. And there is a subtlety worth stealing: the empty-cart guard must **not** fire on the confirmation step, because at that point the cart is *supposed* to be empty — we just cleared it. `if (lines.length === 0 && step !== 'confirmation')`.
- `src/features/checkout/components/CheckoutSteps.tsx` — the step indicator is a `<nav>` + `<ol>`, with **`aria-current="step"`** on the active one. A row of `<div>`s conveys nothing; a list announces "list, 3 items" and gives the user their position. Colour alone marks the active step for sighted users — `aria-current` is that same information exposed to assistive tech.

### 🇮🇳 हिंदी

**Design ke faisle, kram mein:** (1) **Step kahan rahega?** Local state theek hai agar user ek hi baithak
mein poora karta hai; URL (`?step=review`) behtar hai agar refresh/bookmark/Back ka sawaal hai — aur Back
ko pichhle **step** par jaana chahiye, flow se bahar nahi. (2) **Ek `useForm` ya har step ka apna?** Dono
theek hain — bas apni pasand ki wajah bata sako. (3) **Aage badhne se pehle har step validate karo**
(`trigger([...])`). (4) **Data mat khona** — aadha likha address ek galti se hue refresh mein ud jaana
sale khone ka sabse sasta aur sabse chidhaane wala tareeka hai. (5) **Steps ko guard karo.**

**Is project mein.** `CheckoutPage.tsx` — `step` ek **union** hai (`'address' | 'review' | 'confirmation'`),
number nahi, to galat step represent ho hi nahi sakta. Address form ek `useForm` hai; aage badhna
`handleSubmit(onAddressSubmit)` se hota hai, jo **pehle validate karta hai**. Draft `useLocalStorage` +
`watch(callback)` se bachta hai — aur comment yeh bhi likhta hai ki **kya save nahi hota**: address theek
hai, par card number/CVV/password kabhi nahi. Guards render ke dauraan `<Navigate>` hain. Aur ek baareek
baat: empty-cart guard confirmation step par **nahi** chalna chahiye, kyunki wahan cart ka khaali hona hi
sahi hai — humne abhi khud clear kiya hai. `CheckoutSteps.tsx` mein `<nav>` + `<ol>` + `aria-current="step"`.

---

## 7. Zod: schema-first validation, `z.infer`, and `.refine`

### 🇬🇧 English

**Concept.** A zod schema is **one object that is simultaneously a runtime validator and a TypeScript
type.**

```ts
export const loginSchema = z.object({
  email: z.email('Enter a valid email address, e.g. you@example.com.').trim().toLowerCase(),
  password: z.string().min(1, 'Enter your password.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
// -> { email: string; password: string }   — DERIVED, not declared
```

**Why schema-first, and not a hand-written interface + a separate validator.** Because the two **will**
drift. You add a field to the interface, forget the validator, and ship a form that silently accepts
garbage. Or you tighten the validator and the type still says the old thing. `z.infer` makes the type a
**consequence** of the validator — they cannot disagree, because there is only one of them.

**`z.input` vs `z.output` — the distinction that causes real type pain with RHF.** If your schema has a
`.transform()`, the type *going in* and the type *coming out* are different:

```ts
line2: z.string().trim().max(120).optional().transform((v) => (v === '' ? undefined : v)),

export type AddressFormInput  = z.input<typeof addressSchema>;   // what the FIELDS hold ('' allowed)
export type AddressFormValues = z.output<typeof addressSchema>;  // what onSubmit RECEIVES (undefined)
```

Inputs are never `undefined` — an empty text field is `''`. So you normalise `'' → undefined` in the
schema rather than sending the server an empty string it has to special-case. Which means the form's
value type and the submit handler's value type genuinely differ, and RHF models this with three generics:
`useForm<TInput, TContext, TOutput>`.

**`.refine` / `.superRefine` — and why a confirm-password check CANNOT be a field-level rule.**

This is the question, and the answer is mechanical, not stylistic:

> **Zod validates each key of an object in isolation. The validator attached to `confirmPassword` is
> handed ONLY the value of `confirmPassword`. It has no access to `password`** — because at that point in
> the parse, the object is being built up field by field and **there is no "whole object" to look at
> yet.**

Any rule that relates two fields must therefore run **after** the object shape has been validated. That
is exactly what `.refine` (one predicate over the parsed object) and `.superRefine` (many issues, with
fine-grained control over which path each attaches to) do.

**The `path` is the other half of the trick.** Without it, the issue is reported at the object's **root**,
react-hook-form maps it to `errors['']`, and the message renders **nowhere** — the form just silently
refuses to submit, and you spend twenty minutes wondering why. Naming the path pins the error to the
confirm field, where the user's eyes and their focus already are.

```ts
.refine((values) => values.password === values.confirmPassword, {
  message: 'Those passwords don’t match.',
  path: ['confirmPassword'],          // <- without this, the error renders nowhere
})
```

**Also worth knowing:** refinements only run **if the base object parsed successfully**, so you never get
"passwords do not match" stacked on top of "password is too short". The ordering is free.

**`.coerce` is not validation.** `z.coerce.number()` runs `Number(value)`. And `Number('')` is **`0`** —
so a blank price field **silently validates as a free product.** This is a real, shipped bug class.

**This project.**
- `src/features/auth/schema/authSchema.ts:74-88` — two chained `.refine`s (passwords match; the password must not contain the user's first name), each with a `path`. The comment at `:54-73` is the explanation above, in full.
- `src/features/checkout/schema/checkoutSchema.ts:69-70` — `z.input` vs `z.output`, and why they differ here.
- `src/features/admin/schema/productSchema.ts:9-21` — **the coercion trap, avoided.** Every numeric field is modelled as a **string that transforms to a number**, not as `z.coerce.number()`. The comment: *"With `z.coerce.number()`, `Number('')` is 0, so a blank price field silently validates as a FREE PRODUCT. Coercion is not validation. Parsing the string ourselves lets 'empty' and 'zero' stay two different things, which they very much are when the field is a price."*
- `src/features/checkout/schema/checkoutSchema.ts:26` — `.trim()` runs **before** `.min(2)`, so a field containing only spaces fails as *empty* rather than passing a length check on whitespace. **Order of operations matters.**
- `src/features/auth/schema/authSchema.ts:14-20` — `email` is `.trim().toLowerCase()` **in the schema**, so every consumer of the inferred type gets the normalised value and nobody has to remember to do it. *"A user who registered as `Alice@x.com` will absolutely try to sign in as `alice@x.com`."*

### 🇮🇳 हिंदी

**Concept.** Zod schema **ek hi object hai jo ek saath runtime validator bhi hai aur TypeScript type
bhi** (`z.infer`).

**Schema-first kyun, haath se likhi interface + alag validator kyun nahi.** Kyunki woh dono **drift
karenge hi**. Aap interface mein field jodoge, validator bhoolo ge, aur aisa form ship kar doge jo
chupchaap kachra accept karta hai. `z.infer` type ko validator ka **nateeja** bana deta hai — dono alag
baat keh hi nahi sakte, kyunki hai to ek hi.

**`z.input` vs `z.output`.** Agar schema mein `.transform()` hai, to andar jaane wala type aur bahar aane
wala type alag hain. Inputs kabhi `undefined` nahi hote — khaali text field `''` hai. To `'' → undefined`
schema mein hi normalise karo. Isliye RHF ke teen generics hain:
`useForm<TInput, TContext, TOutput>`.

**`.refine` / `.superRefine` — aur confirm-password check field-level rule kyun ho hi NAHI sakta.**

> **Zod object ki har key ko alag-alag validate karta hai. `confirmPassword` par laga validator ko SIRF
> `confirmPassword` ki value milti hai. Usko `password` dikhta hi nahi** — kyunki parse ke us pal object
> field-by-field ban raha hota hai aur **"poora object" naam ki cheez abhi hai hi nahi.**

Isliye do fields ko jodne wala koi bhi rule object ki shape validate hone ke **baad** chalna hi padega.
Yahi `.refine` (ek predicate) aur `.superRefine` (kai issues, har ek ka apna path) karte hain.

**`path` is jugaad ka doosra aadha hissa hai.** Uske bina issue object ke **root** par report hota hai,
RHF usko `errors['']` par map karta hai, aur message **kahin render hi nahi hota** — form bas chupchaap
submit hone se mana kar deta hai, aur aap bees minute sochte reh jaate ho ki hua kya.

**`.coerce` validation nahi hai.** `z.coerce.number()` `Number(value)` chalata hai. Aur `Number('')`
**`0`** hai — to khaali price field **chupchaap free product ban jaata hai.** Yeh asli, ship ho chuki bug
class hai.

**Is project mein.** `authSchema.ts:74-88` (do chained `.refine`, dono mein `path`), `:54-73` (poori
wajah), `checkoutSchema.ts:69-70` (`z.input` vs `z.output`), **`productSchema.ts:9-21` (coercion ka jaal,
bacha hua)**, `checkoutSchema.ts:26` (`.trim()` `.min()` se **pehle**), `authSchema.ts:14-20`
(`email` schema mein hi `.toLowerCase()`).

---

### Common mistake — the field-level confirm-password

```ts
// ❌ IMPOSSIBLE — `password` is not in scope. Zod hands this validator only
// the value of `confirmPassword`.
confirmPassword: z.string().refine((v) => v === password, 'Passwords must match'),

// ❌ ALSO BROKEN — the refine is right, but with no `path` the issue lands on
// the object root. RHF maps it to errors[''], nothing renders, and the form
// just refuses to submit with no visible reason.
.refine((values) => values.password === values.confirmPassword, {
  message: 'Passwords must match',
})

// ✅ CORRECT — object-level refine, with the path that pins it to the field.
.refine((values) => values.password === values.confirmPassword, {
  message: 'Those passwords don’t match.',
  path: ['confirmPassword'],
})
// -> src/features/auth/schema/authSchema.ts:74
```

---

## 8. Sharing the schema between client and server

### 🇬🇧 English

**Concept.** The same zod schema validates the form **and** the API request. One definition, two
enforcement points.

**Why this is the big one.** Without it, you have two validators for one rule, in two languages'
worth of code, maintained by two people, and **they will drift.** The client says a SKU may be 40
characters; the server says 32. The client trims whitespace; the server does not. The client added a
field last sprint; the server rejects it. Every one of those is a bug where **the form says everything is
fine and the API says no**, and the user is left staring at an error they cannot act on because *the form
already told them it was valid.*

Sharing the schema makes drift **structurally impossible**: there is one rule, and both sides `import`
it.

**And the security point, which must be said in the same breath:** sharing the schema does **not** mean
the client is validating on the server's behalf. **The server must still run it.** Client validation is a
UX feature — it tells honest users about a mistake in 5ms instead of after a round trip. The attacker
never runs your JavaScript. If your server trusts the client because "the schema is shared", you have
shared the schema and deleted the validation.

> **Same schema, two enforcements. Never one enforcement.**

**How it works in a monorepo:**

```
packages/shared/src/schemas/product.ts     <- the single source of truth
apps/web/src/features/admin/ProductForm.tsx    imports it -> zodResolver(productSchema)
apps/api/src/modules/products/routes.ts        imports it -> validate({ body: productSchema })
```

You get, for free: one set of error messages, one set of rules, and — because `z.infer` gives you the
type — **one TypeScript type flowing across the wire.** Change the schema and *both* sides fail to
compile until they agree. That is the actual payoff.

**This project — and this is not a hypothetical, because the drift actually happened here.**

The server and client are separate packages (`/` and `/server/`), so the schemas are **parallel rather
than literally shared**. And writing this document is what found the bug.

**The SKU rule had drifted:**

| | Client (`src/features/admin/schema/productSchema.ts`) | Server (`server/src/modules/products/product.schema.ts:70-75`) |
|---|---|---|
| Max length | **32** | **40** |
| Character class | `/^[A-Z0-9-]+$/`**`i`** — case-**in**sensitive | `/^[A-Z0-9-]+$/` — **uppercase only** |

Read what that produces. An admin types `abc-123`. The form's schema is **case-insensitive**, so it
validates cleanly — no error, the submit button is enabled, and the UI has now **made a promise**. The
request goes out. The server's schema is **uppercase-only**, so it comes straight back as a **422 the UI
had already told the user could not happen.**

**Client-side validation that is *looser* than the server's is not a nicety that occasionally annoys
someone — it is a promise the client cannot keep.** It surfaces as a "the save button is broken" bug
report that takes an afternoon to reproduce, because the person reproducing it types `ABC-123` out of
habit and cannot make it fail.

**The fix, now in the repo** (`src/features/admin/schema/productSchema.ts:47-52`):

```ts
sku: z
  .string()
  .trim()
  .toUpperCase()                       // <- normalise, don't scold
  .min(3, 'A SKU needs at least 3 characters.')
  .max(40, 'Keep the SKU under 40 characters.')          // mirrors the server
  .regex(/^[A-Z0-9-]+$/, 'A SKU can only contain letters, numbers and hyphens.'),
```

Two things happened, and the second one is the more interesting:

1. **The bounds now mirror the server exactly** — 40, uppercase-only. The client can no longer accept
   something the server will refuse.
2. **`.toUpperCase()` was added**, so `abc-123` is *normalised* to `ABC-123` rather than *rejected*. The
   principle, and it is worth stealing: **validation should reject what is genuinely invalid and quietly
   fix what is merely unconventional.** Tightening the client to match the server would have "fixed" the
   bug by making the form *reject* lowercase — technically correct, and a worse product. The user's SKU
   was never wrong; its casing was.

**But note what the fix does NOT do: it does not make drift impossible.** It re-synchronises two
definitions by hand, and two definitions maintained by hand will drift again — the next person to raise
the server's limit to 60 has no reason to know this file exists. **That is exactly the failure mode a
shared schema eliminates structurally.** In a production monorepo the answer is one schema in
`packages/shared/schemas`, imported by both sides, and the possibility deleted rather than patched. The
duplication here is a deliberate concession to keeping the client and server independently runnable —
and the comment at `src/features/admin/schema/productSchema.ts:25-46` says so, in the code, where the
next person will actually read it.

*(This is worth telling as a story in an interview. "We had a shared-schema convention, we didn't
actually share the schema, and the two drifted — here is what the user saw, here is the fix, and here is
why the fix is a mitigation rather than a solution." That is a far stronger signal than a claim that your
validation is perfect.)*

### 🇮🇳 हिंदी

**Concept.** Wahi zod schema form ko bhi validate karta hai **aur** API request ko bhi. Ek definition, do
enforcement points.

**Yeh sabse badi baat kyun hai.** Iske bina ek hi rule ke do validators hain, do jagah, do log maintain
karte hain, aur **woh drift karenge hi.** Client kehta hai SKU 40 akshar tak; server kehta hai 32. Client
whitespace trim karta hai; server nahi. Har ek aisi bug woh hai jahan **form kehta hai sab theek hai aur
API kehti hai nahi** — aur user aise error ko dekhta reh jaata hai jispar woh kuch kar hi nahi sakta,
kyunki *form usko pehle hi bata chuka hai ki sab valid hai.*

**Aur security wali baat, usi saans mein:** schema share karne ka matlab yeh **nahi** hai ki client server
ki taraf se validate kar raha hai. **Server ko woh khud chalana hi hai.** Client validation ek UX feature
hai. Attacker aapka JavaScript chalata hi nahi.

> **Ek schema, do enforcement. Kabhi ek enforcement nahi.**

**Is project mein — aur yeh kaalpanik nahi hai, kyunki drift yahan sach mein hui thi.**

Server aur client alag packages hain, to schemas **parallel hain, literally shared nahi.** Aur yeh
document likhte waqt hi bug pakdi gayi.

**SKU ka rule drift kar chuka tha:** client par `.max(32)` aur `/^[A-Z0-9-]+$/`**`i`** (case-**in**sensitive);
server par `.max(40)` aur `/^[A-Z0-9-]+$/` (**sirf uppercase**).

Ab dekhiye iska nateeja. Admin `abc-123` type karta hai. Form ka schema **case-insensitive** hai, to woh
saaf-saaf valid ho jaata hai — koi error nahi, submit button chaalu, aur UI ne ab ek **vaada kar liya.**
Request jaati hai. Server ka schema **sirf uppercase** maangta hai, to seedha **422 wapas aata hai — wahi
422 jiske baare mein UI pehle hi keh chuka tha ki yeh ho hi nahi sakta.**

**Client-side validation jo server se *dheeli* ho, woh koi chhoti si pareshaani nahi hai — woh ek vaada hai
jise client nibha hi nahi sakta.** Woh "save button toot gaya hai" wali bug report banti hai jise reproduce
karne mein poori dopahar lagti hai, kyunki reproduce karne wala aadat se `ABC-123` type karta hai aur usse
fail hota hi nahi.

**Fix, jo ab repo mein hai** (`src/features/admin/schema/productSchema.ts:47-52`): bounds ab server se
**bilkul mel khaate hain** (40, uppercase-only), **aur `.toUpperCase()` juda hai** — to `abc-123` *reject*
nahi, *normalise* hota hai. Niyam churane layak hai: **validation ko wahi reject karna chahiye jo sach mein
galat hai, aur jo bas gair-rivaayati hai use chupchaap theek kar dena chahiye.** Sirf client ko sakht karke
lowercase reject kar dena bhi "fix" hota — technically sahi, aur product ke liye bura. User ka SKU galat tha
hi nahi; uski casing thi.

**Par dhyaan do ki yeh fix drift ko *namumkin* nahi banata.** Yeh do definitions ko haath se dobara sync
karta hai, aur haath se maintain hone wali do definitions phir drift karengi — jo agla banda server ki limit
60 karega usko yeh file ki khabar hi nahi hogi. **Bilkul yahi woh failure mode hai jise shared schema
structurally khatam kar deta hai.** Production monorepo mein jawab hai `packages/shared/schemas` mein ek hi
schema, dono taraf import — sambhavna ko patch nahi, mita do.

---

### Interview questions — §8

**Basic — "Why validate on both the client and the server?"**
> The client for UX (instant feedback, no round trip). The server for security (the client is under the attacker's control). They are different jobs; neither replaces the other.

**Intermediate — "How do you keep the two validators in sync?"**
> Share one zod schema from a common package and import it on both sides. `z.infer` then gives you a single type across the wire too, so a schema change fails the build on both sides until they agree.

**Advanced — "What can't you share, and where does the shared-schema idea break down?"**
> Anything that needs server-only knowledge: *is this email already registered*, *is this SKU unique*, *is there stock*, *is this password in a breach corpus*, *does the caller own this row*. Those are not schema rules; they are database queries and authorization checks, and they can only run server-side. So the shared schema covers **shape and format**, and the server layers **business and security rules** on top — which is exactly why this project's server does the compare-at-price cross-field check in the *service* (`product.service.ts`, `updateProduct`) rather than the schema: a PATCH schema only sees the *delta*, not the resulting row, so it cannot enforce a rule that depends on the current value in the database.

---

## 9. File upload: FormData, progress, cancellation, and the object-URL leak

### 🇬🇧 English

**`multipart/form-data`, not base64-in-JSON.** Base64 inflates the payload by ~33% and forces the whole
file through `JSON.stringify` and the JSON parser on both ends. `FormData` streams the raw bytes.

```ts
const formData = new FormData();
formData.append('image', file);       // 'image' is the contract with multer on the server
```

**Do NOT set `Content-Type` yourself.** Axios detects the `FormData` body and lets the **browser** set
`multipart/form-data; boundary=----WebKitFormBoundaryXyZ`. Setting it by hand **omits the boundary**, and
the server cannot parse a multipart body whose part separator it was never told. This is a classic
half-hour of confusion.

**Progress.** `onUploadProgress` is axios's wrapper over XHR's `upload.onprogress`. **This is one of the
few remaining places where XHR genuinely beats `fetch()`** — `fetch` has **no upload-progress event at
all** (the request-body `ReadableStream` API that would enable it is still not usable in practice). If
someone asks "why not just use fetch?", *this* is the answer.

```ts
onUploadProgress: (event) => {
  // `event.total` can be undefined when the size is not computable. `loaded / undefined`
  // is NaN, and a NaN% progress bar renders at `width: NaN%` — i.e. nothing — with no error.
  const total = event.total ?? file.size;
  const progress = total > 0 ? Math.round((event.loaded / total) * 100) : 0;
  setState({ phase: 'uploading', progress });
}
```

**Cancellation.** `AbortController` + `{ signal }`. Two reasons you need it:
1. **The user changes their mind** — a Cancel button on a slow upload.
2. **The user picks a second file while the first is still going.** Without an abort, two responses race,
   and the **loser may land last** — the admin ends up with the image they replaced. (This is the same
   out-of-order race as §11, in a different costume.)

And an abort is **not a failure**. Rendering "upload failed" for a cancellation the user themselves
triggered is a lie. Check `controller.signal.aborted` before showing an error.

**THE MEMORY LEAK — and it is a favourite interview question.**

`URL.createObjectURL(file)` does **not** "make a string". It registers a **strong reference from the
document to the underlying Blob** and hands you a handle. **That Blob is the whole file, held in memory.**
The reference lives until the document is unloaded **or** you call `URL.revokeObjectURL`.

**Garbage collection will NOT reclaim it.** From the GC's point of view the document is still pointing at
it, and it is doing exactly what you asked.

So in an admin panel where someone edits forty products in one session, previewing a 2MB image each time
and never revoking, **you have leaked 80MB into a tab that is never reloaded** — and it is **invisible in a
JS heap snapshot**, because the Blob is not on the JS heap. That last detail is why the leak survives so
long in production: the tooling you would reach for does not show it.

```tsx
// The effect is keyed on `previewUrl`, so it revokes the PREVIOUS url when a new file is
// picked, and the last one on unmount. Revoking eagerly inside the change handler would be
// wrong — the <img> may not have finished decoding it yet.
useEffect(() => {
  if (!previewUrl) return;
  return () => URL.revokeObjectURL(previewUrl);
}, [previewUrl]);
```

**The accessible file input — never `display: none`.** This is the detail almost every hand-rolled file
picker gets wrong:

- **`display: none` / `visibility: hidden`** remove the element from the accessibility tree **and from the
  tab order**. A keyboard user tabbing through the form **skips straight past it**. There is then **no way
  to attach a file without a mouse** — the pretty `<div>` you drew is not focusable and not a control.
  **You have built a form a keyboard user cannot complete.**
- **`sr-only`** (clipped to a 1px box) keeps the input rendered, **focusable and announced** ("Choose
  file, button"). It is merely painted outside the viewport.
- **The `<label>` is what makes the visible text a click target** — clicking a label forwards activation to
  its input, so the styled label **is** the button, for free, with correct semantics and no JS.
- **`focus-within` on the label** gives the visible focus ring, because the focus is really on the
  invisible input. Without it, a keyboard user tabs to a control whose focus they cannot see — **WCAG
  2.4.7**.

A `<div role="button" onClick={() => inputRef.current.click()}>` is the popular alternative and it is
**strictly worse**: you now have to reimplement Enter/Space activation, focus, and the accessible name by
hand, **and you still need the real input in the DOM anyway.**

**Client validation is UX, not security. Always.** See doc 08, §14.

**This project.** `src/features/admin/components/ImageUpload.tsx` is all of the above, and the comments are
worth reading in place:
- `:13-14` — `MAX_BYTES`, `ACCEPTED`.
- `:16-36` — the "these checks are a UX FEATURE, NOT A SECURITY CONTROL" comment, in full.
- `:87` — `abortRef`, in a ref "because cancelling must not re-render, and because the value must survive re-renders (a `let` inside the component body would be reset on every one)".
- `:108-111` — **the revoke effect.**
- `:116-118` — abort any in-flight upload on unmount.
- `:130-132` — abort the *previous* upload when a second file is picked.
- `:140-141` — `FormData`.
- `:154-157` — the "do not set Content-Type" comment.
- `:172-176` — `onUploadProgress` with the `event.total ?? file.size` fallback.
- `:190-194` — an abort is not a failure.
- `:204-214` — `handleDrop`: **both** `preventDefault()` calls are mandatory. The browser's *default* behaviour for a dropped file is to **navigate the tab to it** — the SPA is simply gone, unsaved form and all. And you must also `preventDefault` on `dragOver`, or the drop event **never fires at all**: the element is not a valid drop target until it says so by cancelling `dragover`.
- `:260-263` — resetting `input.value` after removal, because **picking the SAME file again fires no change event** (the value did not change) and the user thinks the control is broken. A genuinely surprising bit of DOM behaviour.
- `:287-293` — a real `role="progressbar"` with `aria-valuenow`. "A styled div with a width is invisible to a screen reader, and an upload with no perceivable progress is indistinguishable from a hang."
- `:318-361` — the `sr-only` input + `<label>` + `focus-within`, with the 25-line comment that is the section above.

### 🇮🇳 हिंदी

**`multipart/form-data`, base64-in-JSON nahi.** Base64 payload ko ~33% bada kar deta hai aur poori file ko
dono taraf `JSON.stringify` aur JSON parser se guzaarta hai.

**`Content-Type` khud mat set karo.** Axios `FormData` pehchaan leta hai aur **browser** ko
`multipart/form-data; boundary=...` set karne deta hai. Haath se set karne par **boundary chhoot jaati
hai**, aur server aise multipart body ko parse nahi kar sakta jiska separator usko bataya hi nahi gaya.

**Progress.** `onUploadProgress` XHR ke `upload.onprogress` ka axios wrapper hai. **Yeh un giney-chuney
jagahon mein se ek hai jahan XHR sach mein `fetch()` se jeet jaata hai** — `fetch` mein **upload-progress
event hai hi nahi**. Agar koi poochhe "fetch kyun nahi?", *yahi* jawab hai.

**Cancellation.** `AbortController` + `{ signal }`. Do wajah: (1) user apna iraada badal de; (2) pehli
upload chalte hue user doosri file chun le — bina abort ke do responses race karte hain aur **haarne wala
baad mein aa sakta hai**, yaani admin ke paas wahi purani image reh jaati hai jo usne badli thi. Aur **abort
failure nahi hai** — user ke khud rad karne par "upload failed" dikhana jhooth hai.

**MEMORY LEAK — aur yeh pasandeeda interview sawaal hai.**

`URL.createObjectURL(file)` "string banata" **nahi** hai. Woh **document se us Blob tak ek strong reference
register** karta hai aur aapko handle deta hai. **Woh Blob poori file hai, memory mein.** Reference tab tak
zinda hai jab tak document unload na ho **ya** aap `URL.revokeObjectURL` na bulao.

**Garbage collection usko wapas NAHI legi.** GC ki nazar mein document abhi bhi usko point kar raha hai, aur
woh wahi kar raha hai jo aapne kaha.

To admin panel mein jahan koi ek session mein chaalis products edit karta hai, har baar 2MB image preview
karta hai aur revoke kabhi nahi — **aapne us tab mein 80MB leak kar diya jo kabhi reload hota hi nahi** — aur
woh **JS heap snapshot mein dikhta bhi nahi**, kyunki Blob JS heap par hai hi nahi.

**Accessible file input — `display: none` kabhi nahi.** `display: none`/`visibility: hidden` element ko
accessibility tree **aur tab order dono** se hata dete hain. Keyboard user Tab dabate hue **uske upar se
seedha nikal jaata hai** — ab **bina mouse ke file lagane ka koi raasta hai hi nahi.** `sr-only` input ko
rendered, **focusable aur announced** rakhta hai; `<label>` dikhne wale text ko click target bana deta hai;
`focus-within` label par focus ring deta hai (warna **WCAG 2.4.7** fail).

**Is project mein.** `src/features/admin/components/ImageUpload.tsx` — `:16-36` (UX vs security), `:87`
(`abortRef`), **`:108-111` (revoke effect)**, `:130-132` (purani upload abort), `:154-157` (Content-Type mat
set karo), `:172-176` (`event.total ?? file.size`), `:190-194` (abort failure nahi hai), `:204-214` (dono
`preventDefault` zaroori — warna browser tab ko us file par **navigate** kar dega aur SPA gaayab),
`:260-263` (**wahi file dobara chunne par change event fire hi nahi hota**), `:287-293`
(`role="progressbar"`), `:318-361` (`sr-only` + `<label>` + `focus-within`).

---

### Interview questions — §9

**Basic — "How do you upload a file from React?"**
> `FormData` + `POST` with `multipart/form-data`. Do not set the `Content-Type` header yourself — the browser must set it, because it has to include the boundary.

**Intermediate — "How do you show upload progress?"**
> `onUploadProgress` on an axios (XHR) request. `fetch` cannot do it — there is no upload-progress event. That is one of the few reasons left to prefer XHR.

**Advanced — "You show an image preview with `URL.createObjectURL`. What's the bug?"**
> It leaks. `createObjectURL` registers a strong reference from the document to the Blob — the entire file, in memory — and GC will never reclaim it, because the document is still holding it. You must call `URL.revokeObjectURL` when the preview changes and on unmount. Worse, it is invisible in a JS heap snapshot, because the Blob is not on the JS heap — so it survives the exact profiling session you would run to find it. The fix is a five-line effect keyed on the URL (`ImageUpload.tsx:108`). And revoke in the *cleanup*, not eagerly in the change handler — the `<img>` may not have finished decoding it yet.

---

## 10. The axios layer: instance, interceptors, error normalisation

### 🇬🇧 English

**One instance, configured once.**

```ts
export const http: AxiosInstance = axios.create({
  baseURL: '/api',
  withCredentials: true,       // send the httpOnly refresh cookie
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});
```

**Request interceptor** — attach the token from memory:

```ts
http.interceptors.request.use((config) => {
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  return config;
});
```

**Response interceptor** — the 401 refresh flow (doc 08, §5) and then **error normalisation**.

**Error normalisation is the part people skip, and it is the part that pays.** Without it, every consumer
downstream — React Query, forms, the toast layer — has to sniff at:

```ts
error.response?.data?.error?.message ?? error.message ?? 'Something went wrong'
```

…and each one gets it subtly differently. **Collapse every failure mode into one type at the boundary**,
and everything above it handles exactly one error shape:

```ts
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: Record<string, string[]>;   // <- keyed by FIELD NAME, for setError()

  /** True when retrying could plausibly succeed — the query layer keys its retry policy off this. */
  get isRetryable() {
    return this.status >= 500 || this.status === 0;
  }
}
```

The four failure modes it collapses: an HTTP error envelope, a **timeout** (`ECONNABORTED`), a **network
drop** (`!error.response`), and anything unrecognised. Each gets a human message. Status `0` means "never
reached the server", which is why `isRetryable` includes it.

**And an envelope-unwrapping layer**, so no hook in the app ever writes `res.data.data`:

```ts
export const api = {
  get:  async <T>(url, config?): Promise<T> => (await http.get<ApiSuccess<T>>(url, config)).data.data,
  getPage: async <T>(url, config?) => { /* ...also returns `meta` for list endpoints */ },
  post: async <T>(url, body?, config?): Promise<T> => (await http.post<ApiSuccess<T>>(url, body, config)).data.data,
  // ...
};
```

**Why the whole app talks to the network through one file.** Because auth, retries, cancellation, error
shape, base URL and the envelope are **cross-cutting concerns**. Scatter them and each one is
*almost*-consistently applied — which is worse than not applied, because the exceptions are invisible.

**This project.** `src/lib/apiClient.ts` — `:40-62` (`ApiError` + `isRetryable`), `:88-95` (the instance),
`:97-102` (request interceptor), `:141-173` (response interceptor), `:181-205` (`normalizeError`),
`:216-254` (the `api` envelope helpers). `src/lib/queryClient.ts:44` then keys the **retry policy** off
`error.isRetryable` — the two files are designed as a pair.

**One deliberate exception, worth understanding:** `src/features/admin/components/ImageUpload.tsx:148`
uses **`http` directly**, not `api.post`. The comment says why: *"the wrapper unwraps the envelope but does
not expose the per-request axios config we need for `onUploadProgress` and `signal`. Reaching for the
underlying instance here (and unwrapping by hand) is the right call; widening `api.post`'s signature for
one caller is not."* Knowing when to *not* use your own abstraction is a senior instinct.

### 🇮🇳 हिंदी

**Ek instance, ek baar configure.** `baseURL`, `withCredentials: true` (httpOnly refresh cookie ke liye),
`timeout`.

**Request interceptor** memory se token lagata hai. **Response interceptor** 401 refresh flow (doc 08, §5)
aur phir **error normalisation** karta hai.

**Error normalisation woh hissa hai jise log chhod dete hain, aur wahi faayda deta hai.** Uske bina har
downstream consumer — React Query, forms, toast — ko
`error.response?.data?.error?.message ?? error.message ?? 'Something went wrong'` sungh-sungh kar dekhna
padta hai, aur har koi thoda alag tareeke se karta hai. **Boundary par har failure ko ek hi type mein
badal do** (`ApiError`), aur upar ka poora code sirf ek error shape se nipatta hai.

Chaar failure modes ek jagah aate hain: HTTP error envelope, **timeout** (`ECONNABORTED`), **network drop**
(`!error.response`), aur anjaan kuch bhi. Status `0` ka matlab hai "server tak pahunchi hi nahi" — isliye
`isRetryable` usko shaamil karta hai.

**Poora app ek hi file se network se baat kyun kare.** Kyunki auth, retries, cancellation, error shape, base
URL aur envelope — yeh sab **cross-cutting concerns** hain. Bikhraa do to har ek *lagbhag* consistently lagta
hai — jo na lagne se bhi bura hai, kyunki apwaad dikhte hi nahi.

**Is project mein.** `src/lib/apiClient.ts:40-62`, `:88-95`, `:97-102`, `:141-173`, `:181-205`, `:216-254`.
`src/lib/queryClient.ts:44` retry policy ko `error.isRetryable` se jodta hai.

**Ek jaan-boojhkar rakha apwaad:** `ImageUpload.tsx:148` seedha **`http`** use karta hai, `api.post` nahi —
kyunki wrapper `onUploadProgress` aur `signal` wali per-request config expose nahi karta. **Kab apne hi
abstraction ko use nahi karna, yeh senior instinct hai.**

---

## 11. Retries, backoff, cancellation, and the out-of-order response race

### 🇬🇧 English

**Retry — but only what a retry could fix.**

```ts
retry: (failureCount, error) => {
  // Never retry a 4xx: a 404 will still be a 404, and retrying a 401 three times
  // just slows the redirect to the login page. Only retry what a retry could fix —
  // 5xx and network failures.
  if (error instanceof ApiError && !error.isRetryable) return false;
  return failureCount < 2;
},
```

**Exponential backoff — and *why*, not just *what*.**

```ts
retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),   // 1s, 2s, 4s, 8s, 8s…
```

A fixed-interval retry against a struggling server is how **a partial outage becomes a full one**: the
server is slow *because* it is overloaded, and a thousand clients retrying every 500ms is precisely the
load that keeps it that way. Backoff gives it room to recover. (In production, add **jitter** — a random
±20% — or every client retries in lockstep and you have simply moved the thundering herd to a later
timestamp.)

**Mutations must NOT retry by default.**

```ts
mutations: { retry: false }
```

A mutation is a **side effect** — charge a card, place an order. Retrying it automatically **risks doing
it twice.** React Query gets this right by defaulting mutations to no retries, and this project states it
explicitly. Retries on a write must be an explicit, **idempotency-key-backed** decision, never a default.

**Cancellation, and the race it prevents — this is the one to be able to explain.**

The user types `a`. You fire a request. They type `b` (now `ab`). You fire another. **The response for
`a` is slow — it took 800ms. The response for `ab` was fast — 100ms.**

```
t=0    request("a")   ──────────────────────────────────────────► 800ms
t=50   request("ab")  ───────────► 100ms  ✅ lands first, renders "ab" results
t=850                                     ❌ "a" lands SECOND and overwrites them
```

**The user's search box says `ab`. The results on screen are for `a`.** They are stale, they are wrong,
and nothing on the page indicates it. This is not rare — it happens on any network with variable latency,
which is every mobile network.

**Two fixes, and they are complementary:**
1. **Abort the superseded request.** React Query passes an `AbortSignal` into every `queryFn`; thread it
   into axios and the old request is **actually cancelled on the wire**, not merely ignored on arrival.
2. **Key the cache by the query.** React Query's cache is keyed by `queryKey`, so the response for `a`
   lands in the `a` entry and the response for `ab` lands in `ab`. The component is subscribed to `ab`, so
   `a`'s late arrival **cannot** overwrite what is on screen. **This is the structural fix**, and it is why
   "just use React Query" is a legitimate answer to the race question — the cache key makes the race
   *unrepresentable*, rather than merely handled.

If you are hand-rolling this in a `useEffect`, you need the classic ignore-flag:

```ts
useEffect(() => {
  let ignore = false;
  const controller = new AbortController();
  fetchResults(q, controller.signal).then((r) => { if (!ignore) setResults(r); });
  return () => { ignore = true; controller.abort(); };
}, [q]);
```

**This project.**
- `src/lib/queryClient.ts:40-50` — the retry predicate and the backoff, both commented.
- `src/lib/queryClient.ts:52-57` — `mutations: { retry: false }`, with the "you might place the order twice" reasoning.
- `src/features/checkout/hooks/useCheckout.ts:26` — `retry: false` **again**, locally and explicitly, on the checkout mutation: "`POST /orders` is not idempotent."
- `src/features/products/api/productApi.ts:96-103` — `fetchProducts(query, signal)` threads React Query's `signal` into axios: *"a superseded request (the user typed another character) is actually aborted on the wire, not merely ignored on arrival."*
- `src/features/products/hooks/useProducts.ts:41` — `queryFn: ({ signal }) => fetchProducts(canonical, signal)`.
- `src/features/admin/components/ImageUpload.tsx:130` — the same race in the upload path, solved with an explicit `AbortController`.

### 🇮🇳 हिंदी

**Retry — par sirf woh jo retry se theek ho sakta hai.** 4xx kabhi retry mat karo: 404 phir bhi 404 rahega,
aur 401 ko teen baar try karne se sirf login page ka redirect dheema hota hai. 5xx aur network failures hi
retry ke laayak hain.

**Exponential backoff — aur *kyun*, sirf *kya* nahi.** Sanghursh kar rahe server par fixed-interval retry
hi **aadhi outage ko poori outage** bana deta hai: server dheema hai *kyunki* woh overloaded hai, aur hazaar
clients ka har 500ms par retry karna bilkul wahi load hai jo usko waisa hi rakhta hai. Backoff usko saans
lene deta hai. (Production mein **jitter** bhi daalo — random ±20% — warna sab clients ek saath, ek hi taal
mein retry karte hain.)

**Mutations default mein retry NAHI honi chahiye.** Mutation ek **side effect** hai — card charge karna,
order place karna. Apne aap retry karne ka matlab hai **do baar ho jaane ka khatra.**

**Cancellation, aur woh race jo yeh rokta hai — yahi samjhaana aana chahiye.**

User `a` likhta hai; request jaati hai. Phir `b` (ab `ab`); doosri request jaati hai. **`a` ka response
dheema — 800ms. `ab` ka tez — 100ms.** `ab` ka result pehle aata hai aur render ho jaata hai; phir `a` ka
response **baad mein** aakar usko mita deta hai.

**Search box mein `ab` likha hai. Screen par `a` ke results hain.** Purane, galat, aur page par koi ishaara
tak nahi. Yeh durlabh nahi hai — kisi bhi variable-latency network par hota hai, yaani har mobile network par.

**Do fix, dono ek doosre ke poorak:** (1) purani request ko **abort** karo — React Query har `queryFn` mein
`AbortSignal` deta hai, usko axios tak pahunchao, to purani request **taar par sach mein cancel** hoti hai.
(2) **Cache ko query se key karo** — React Query ka cache `queryKey` se key hota hai, to `a` ka response `a`
wali entry mein girta hai aur `ab` ka `ab` mein. Component `ab` ko subscribe kar raha hai, to `a` ka der se
aana screen par kuch **badal hi nahi sakta**. **Yeh structural fix hai** — cache key race ko *handle* nahi
karti, use *namumkin* bana deti hai.

**Is project mein.** `queryClient.ts:40-50`, `:52-57`, `useCheckout.ts:26`, `productApi.ts:96-103`,
`useProducts.ts:41`, `ImageUpload.tsx:130`.

---

### Interview questions — §11

**Basic — "Should you retry a failed request?"**
> Only if a retry could plausibly succeed: 5xx and network errors, yes; 4xx, no. And never retry a non-idempotent mutation by default — you might place the order twice.

**Intermediate — "What is exponential backoff and why does it matter?"**
> Doubling the delay between retries (1s, 2s, 4s…). A struggling server is struggling *because* of load; a thousand clients retrying at a fixed interval is what keeps it down. Add jitter, or every client retries in lockstep and you have just rescheduled the stampede.

**Advanced — "A user types in a search box. Describe the race, and the two levels at which you fix it."**
> The response for `"a"` can arrive *after* the response for `"ab"` — different latencies, no ordering guarantee — so the slow, stale result overwrites the fast, correct one, and the UI shows results that do not match the input. **Fix one:** cancel the superseded request with an `AbortSignal`, so it never lands. **Fix two, and this is the real one:** key the cache by the query, so the late response for `"a"` is written into the `"a"` cache entry, which nothing is rendering. The component is subscribed to `"ab"`. The race stops being something you handle and becomes something that cannot happen. That is the difference between defensive code and a correct data model — and it is the strongest argument for a cache library over hand-rolled `useEffect` fetching.

---

## 12. React Query: keys and the key factory

### 🇬🇧 English

**Concept.** The `queryKey` is the **cache key**, and it is **hashed structurally** — deterministically, so
`['products', { page: 1, q: 'lamp' }]` and `['products', { q: 'lamp', page: 1 }]` are the **same** key
(object key order does not matter), but `['products', { q: '' }]` and `['products', {}]` are **different**.

**The mental model:** *the key is the question.* Different question, different cache entry. If two
components ask the same question, they share one entry and one request — that is deduplication, and it is
free.

**Why a key factory rather than inline keys.** Because **invalidation is prefix-based**:
`invalidateQueries({ queryKey: ['products'] })` matches every key that **starts with** `['products']`.
That only works if the keys are built consistently. Inline keys drift — one file writes `['product', id]`,
another writes `['products', 'detail', id]` — and then a mutation **silently fails to refresh half the
screen.** No error. No warning. Just stale data that "sometimes" appears.

**Centralising them makes the hierarchy an enforced contract:**

```
['products']                          -> everything product-related
['products', 'list']                  -> every list, any filter
['products', 'list', { ...filters }]  -> one specific filtered list
['products', 'detail', slug]          -> one product
```

So after editing a product in the admin panel, invalidating `keys.products.all` refreshes **the catalogue,
the detail page, and the admin table in one call.**

**And the keys must be canonical.** `{ q: '' }` and `{}` are two different cache entries that describe the
**identical** result set. Without canonicalisation, clearing the search box (`q: 'abc'` → `q: ''`) mints a
**brand-new key**, misses the cache that already holds exactly this data, and fires a redundant request that
**blanks the grid.** Same story for `page: 1` vs no page. **The rule: one canonical representation per
logical request. Canonicalise once, at the boundary — never leave it to each call site to remember.**

**This project.**
- `src/lib/queryKeys.ts:21-47` — the factory, with the hierarchy documented in the comment above it.
- `src/features/products/api/productApi.ts:34-54` — `canonicalizeQuery`, and the comment that explains it is a **cache-correctness** concern, not a cosmetic one. Note the `!= null` checks: *"`minPrice: 0` is a legitimate filter value that a truthiness check would silently swallow."*
- `src/features/products/hooks/useProducts.ts:37` — canonicalise **before** the key is built.
- `src/features/products/hooks/useInfiniteProducts.ts:38` — `const { page: _ignoredPage, ...filters } = canonical;` — **`page` is owned by the infinite query's `pageParam` machinery, not by the caller.** If a stray `page` leaked into the key, changing it would silently restart the accumulation.

### 🇮🇳 हिंदी

**Concept.** `queryKey` hi **cache key** hai, aur woh **structurally hash** hota hai — deterministically. To
`{ page: 1, q: 'lamp' }` aur `{ q: 'lamp', page: 1 }` **ek hi** key hain (object key order maayne nahi
rakhta), par `{ q: '' }` aur `{}` **alag** hain.

**Mental model:** *key hi sawaal hai.* Alag sawaal, alag cache entry. Do components ek hi sawaal poochhein
to ek hi entry aur ek hi request — yeh deduplication muft mein milti hai.

**Inline keys ki jagah key factory kyun.** Kyunki **invalidation prefix-based hai**:
`invalidateQueries({ queryKey: ['products'] })` un sab keys se match karta hai jo `['products']` **se shuru**
hoti hain. Yeh tabhi chalega jab keys ek jaise bane. Inline keys drift karti hain — ek file `['product', id]`
likhti hai, doosri `['products', 'detail', id]` — aur phir ek mutation **chupchaap aadhi screen refresh karna
bhool jaata hai.** Na error, na warning. Bas purana data jo "kabhi-kabhi" dikh jaata hai.

**Aur keys canonical honi chahiye.** `{ q: '' }` aur `{}` do alag cache entries hain jo **bilkul ek jaisa**
result set batati hain. Canonicalisation ke bina, search box clear karne par (`q: 'abc'` → `q: ''`) ek
**bilkul nayi key** ban jaati hai, jo cache miss karti hai aur ek bekaar request bhejkar **grid ko khaali kar
deti hai.**

**Is project mein.** `src/lib/queryKeys.ts:21-47`, `productApi.ts:34-54` (`canonicalizeQuery` — cache
correctness ki baat hai, saj-dhaj ki nahi; `!= null` par dhyaan do, kyunki `minPrice: 0` jaayaz filter hai
jise truthiness check chupchaap kha jaata), `useProducts.ts:37`, `useInfiniteProducts.ts:38`.

---

## 13. staleTime vs gcTime

### 🇬🇧 English

**These two are constantly confused, and the distinction is simple once stated:**

| | `staleTime` | `gcTime` (was `cacheTime`) |
|---|---|---|
| Answers | *"Is this data fresh enough to use without refetching?"* | *"How long do I keep this data after nothing is using it?"* |
| Default | **`0`** — everything is stale immediately | `5 * 60_000` (5 min) |
| While it applies | A mount with the same key uses the cache with **zero network requests** | The entry survives with **no observers**, so a return visit renders instantly |
| When it expires | The next mount/focus/reconnect triggers a **background refetch** | The entry is **deleted** from memory |

**The default `staleTime: 0` is why so many apps "feel slow".** Every mount of every component refetches,
even if you loaded that exact data 200ms ago. Setting a `staleTime` is often the single highest-impact
one-line change in a React Query app.

**And they interact.** `gcTime > staleTime` is what makes back-navigation feel instant: the data is still in
the cache (not garbage-collected), so it **renders immediately from cache**, and *then* revalidates in the
background because it is stale. The user sees content in 0ms and fresh content in 200ms. That is
**stale-while-revalidate**, and it is the whole reason a cache library exists.

**How to choose a `staleTime`:** *how long can this data be wrong without anyone caring?*
- A product catalogue: 30–60 seconds. Nobody is harmed by a 30-second-old price.
- A stock count on a checkout page: shorter, or refetch on focus — but note that the **server** is the thing
  that actually enforces stock (doc 08, §12), so a stale count is a UX wrinkle, not a correctness bug.
- A trading terminal, a live dashboard: `staleTime: 0` and `refetchInterval`.
- A list of countries: `staleTime: Infinity`. It is not going to change while the tab is open.

**This project.** `src/lib/queryClient.ts:29-38`:
- `staleTime: 60_000` — "Within this window, remounting a component that uses the same key serves the cache with ZERO network requests. The default is 0 — meaning every mount refetches — which is why apps that 'feel slow' so often just need a staleTime."
- `gcTime: 5 * 60_000` — "Longer than staleTime so back-navigation is instant: the data renders from cache immediately, then revalidates in the background."
- `refetchOnWindowFocus: false` — "Refetching on every window focus is noisy for a catalogue; it makes sense for a dashboard. Turned off here and enabled per-query where it earns its keep."
- Per-query overrides: `useProducts.ts:46` uses `staleTime: 30_000` ("The catalogue is not a trading terminal").

### 🇮🇳 हिंदी

**Yeh do hamesha gadd-madd hote hain, aur farak ek baar bol dene par bilkul saaf hai:**

- **`staleTime`** — *"kya yeh data itna taaza hai ki bina refetch ke use kar lein?"* Default **`0`** — sab
  kuch turant baasi. Is window ke andar wahi key wala component dobara mount ho to **zero network request**.
- **`gcTime`** — *"jab koi is data ko use nahi kar raha, to main use kitni der rakhoon?"* Default 5 minute.
  Uske baad entry memory se **delete** ho jaati hai.

**Default `staleTime: 0` hi wajah hai ki itne saare apps "dheeme lagte hain".** Har component ka har mount
refetch karta hai, chahe aapne wahi data 200ms pehle hi laaya ho. `staleTime` set karna aksar React Query
app ka sabse asardaar ek-line change hota hai.

**Aur dono milkar kaam karte hain.** `gcTime > staleTime` hi back-navigation ko instant banata hai: data ab
bhi cache mein hai, to **turant cache se render** hota hai, aur *phir* background mein revalidate hota hai
kyunki woh stale hai. User ko 0ms mein content dikhta hai aur 200ms mein taaza content. Yahi
**stale-while-revalidate** hai, aur cache library ka poora maqsad yahi hai.

**`staleTime` kaise chuno:** *yeh data kitni der galat reh sakta hai bina kisi ko farak pade?* Catalogue:
30–60 second. Trading terminal: `staleTime: 0` + `refetchInterval`. Countries ki list: `staleTime: Infinity`.

**Is project mein.** `src/lib/queryClient.ts:29-38`, aur `useProducts.ts:46` (per-query override).

---

### Interview questions — §13

**Basic — "staleTime vs cacheTime?"**
> `staleTime` = how long data is considered fresh (no refetch on mount). `gcTime` = how long an *unused* entry survives before deletion. Fresh vs retained. They answer different questions.

**Intermediate — "Why does my component refetch on every mount?"**
> Because the default `staleTime` is 0, so the data is stale the instant it arrives. Set a `staleTime` that reflects how long the data can be wrong without anyone caring.

**Advanced — "Explain stale-while-revalidate in terms of these two options."**
> `gcTime` keeps the entry alive after the last observer unmounts, so a back-navigation finds data in the cache and renders it in the same frame — no spinner, no layout shift. `staleTime` having *expired* is what then triggers a background refetch, which swaps in fresh data when it lands. The user gets instant content **and** correct content. Set `gcTime < staleTime` and you get the worst of both: the data is still considered fresh but the entry has been deleted, so you refetch *and* show a spinner. That is the misconfiguration to watch for.

---

## 14. Invalidation

### 🇬🇧 English

**Concept.** `invalidateQueries` marks matching queries **stale** and refetches the ones that are currently
**active** (have a mounted observer). Inactive ones are simply marked, and refetch next time they mount.

**Matching is by prefix**, which is the whole reason the key hierarchy matters:

```ts
queryClient.invalidateQueries({ queryKey: ['products'] });
// matches ['products'], ['products','list',{...}], ['products','detail','blue-lamp'], ...
```

**The skill is knowing *what else* is now wrong.** This is the question that separates people who have
shipped a React Query app from people who have read the docs. After a mutation, ask: **what did the server
just change that I am also holding a copy of?**

**This project's checkout is the perfect example.** `src/features/checkout/hooks/useCheckout.ts:28-41`:

```ts
onSuccess: (order) => {
  // Seed the detail cache with the order the server just handed us. The confirmation page
  // renders instantly instead of firing GET /orders/:id for data we are already holding.
  queryClient.setQueryData(keys.orders.detail(order.id), order);

  // Two invalidations, two DISTINCT reasons:
  //  - orders.all: the user has a new order; every list of orders is now wrong.
  //  - products.all: placing an order DECREMENTED STOCK on the server. The catalogue, the
  //    product detail page and the admin table are all holding stale stock counts.
  //    Forgetting this is how a user adds a now-sold-out item straight back to the cart.
  void queryClient.invalidateQueries({ queryKey: keys.orders.all });
  void queryClient.invalidateQueries({ queryKey: keys.products.all });
},
```

**That second invalidation is the whole lesson.** The obvious one (`orders`) is the one everybody writes.
The one that matters (`products`, because checkout *decremented stock*) is the one that gets forgotten — and
the bug it causes ("I added it to my cart and it said out of stock at checkout") is baffling to debug from
the outside.

**`setQueryData` vs `invalidateQueries`:**
- **`setQueryData`** — "I already have the server's answer; put it in the cache." No network request. Use it
  when a mutation *returns* the updated resource (as `POST /orders` does).
- **`invalidateQueries`** — "I do not know the new value; go and ask." A network request.
- Both, together, is often right: seed what you know, invalidate what you do not.

**This project.**
- `useCheckout.ts:32` — `setQueryData` for the order the server just returned.
- `src/features/admin/hooks/useAdminProducts.ts:79-80` — an update mutation seeds the detail cache with the returned product **and** invalidates the lists (which it cannot reconstruct — pagination and sort order may have changed).
- `src/features/orders/hooks/useUpdateOrderStatus.ts:65-69` — `onSettled` invalidates **both** the detail *and* the lists, because "the lists show the status column too, so they are stale as well."

### 🇮🇳 हिंदी

**Concept.** `invalidateQueries` matching queries ko **stale** mark karta hai aur jo abhi **active** hain
(mounted observer hai) unko refetch kar deta hai. **Matching prefix se hoti hai** — isliye key hierarchy
itni matter karti hai.

**Asli hunar yeh jaanna hai ki *aur kya* ab galat ho gaya hai.** Mutation ke baad poochho: **server ne abhi
kya badla jiski ek copy mere paas bhi padi hai?**

**Is project ka checkout perfect example hai** (`useCheckout.ts:28-41`): do invalidations, do alag wajah —
`orders.all` (naya order aaya) **aur `products.all` (order lagne se server par STOCK ghat gaya)**. Doosri
wali hi asli sabak hai. Pehli sab likhte hain. Doosri bhool jaate hain — aur usse jo bug aati hai ("maine cart
mein daala tha, checkout par out of stock bol raha hai") bahar se debug karna bahut mushkil hai.

**`setQueryData` vs `invalidateQueries`:** `setQueryData` = "server ka jawab mere paas hai, cache mein daal
do" (koi request nahi). `invalidateQueries` = "mujhe nayi value pata nahi, jaakar poochho" (request). Aksar
dono saath sahi hote hain: jo pata hai woh seed karo, jo nahi pata woh invalidate.

**Is project mein.** `useCheckout.ts:32`, `useAdminProducts.ts:79-80`, `useUpdateOrderStatus.ts:65-69`.

---

## 15. Optimistic updates with rollback

### 🇬🇧 English

**Concept.** Update the UI **as if the mutation succeeded**, before it has. If it fails, **put everything
back.**

**Why.** The row disappears in the **same frame** the admin clicks, instead of 300ms later. On a table where
you are cleaning up twenty stale SKUs, that is the difference between a tool that feels like a native app and
one that feels like a website from 2009.

**The four-phase pattern, and what each phase is actually for:**

```ts
useMutation({
  mutationFn: (product) => api.delete(`/products/${product.id}`),

  // 1. onMutate — runs BEFORE the request. Cancel, snapshot, write.
  onMutate: async (product) => {
    // (a) CANCEL — and this is genuinely load-bearing, not ceremony.
    await queryClient.cancelQueries({ queryKey: keys.products.all });

    // (b) SNAPSHOT — every cache entry we are about to touch.
    const previousLists = queryClient.getQueriesData({ queryKey: keys.products.lists() });

    // (c) OPTIMISTIC WRITE — immutably.
    queryClient.setQueriesData({ queryKey: keys.products.lists() }, (page) => ({
      ...page,
      items: page.items.filter((item) => item.id !== product.id),
      meta: { ...page.meta, total: Math.max(0, page.meta.total - 1) },
    }));

    return { previousLists };   // becomes `context` below
  },

  // 2. onError — put it back, exactly as it was.
  onError: (error, product, context) => {
    context?.previousLists.forEach(([key, page]) => queryClient.setQueryData(key, page));
    toast(`Couldn't delete "${product.title}": ${error.message}`, 'error');
  },

  // 3. onSuccess — confirm.
  onSuccess: (_data, product) => toast(`"${product.title}" deleted.`, 'success'),

  // 4. onSettled — reconcile with the server, on BOTH paths.
  onSettled: () => queryClient.invalidateQueries({ queryKey: keys.products.all }),
});
```

**The four details that make it correct, each of which is a bug if you skip it:**

**(a) `cancelQueries` FIRST.** Suppose a background refetch of the product list is **already in flight** when
the admin hits delete. You optimistically remove the row. Then that in-flight `GET` — which **left the server
BEFORE the delete** — resolves, and React Query writes its response into the cache. **The response still
contains the deleted product. The row reappears on screen**, for no reason the admin can see, and vanishes
again a second later when the invalidation lands. Cancelling the outstanding queries is what stops a stale
response from clobbering your optimistic write. **Skipping this line is the single most common bug in
hand-written optimistic updates.**

**(b) Snapshot ALL the affected entries, not "the current one".** There is not **one** product list in the
cache — there is **one per filter combination the admin has visited** (page 1, page 2, `?q=lamp`, sorted by
price…). `getQueriesData` with a prefix grabs all of them. Snapshotting only the current list would leave the
**other cached pages permanently missing a row.**

**(c) Write IMMUTABLY.** Build new objects; do not splice the cached array in place. Mutating it would change
the object React already rendered, `Object.is` would still say "same reference", and **the component would
not re-render: state changed, screen didn't.** (And decrement `meta.total` too — forget it and the footer
says "41 products" over a table showing 40. A small lie that erodes trust in the tool.)

**(d) `onSettled` invalidates on BOTH paths.** It is tempting to skip it on success — "the cache already looks
right" — but **your optimistic write was a GUESS at what the server would do, and a guess is not the truth.**
Deleting a product may have shifted every subsequent page by one row, changed a category's product count, or
been a **soft delete** that the server represents as `isActive: false` rather than an absence. Only the server
knows. The invalidation converts your guess back into fact — and on the error path it guarantees you re-sync
even if the rollback and a concurrent refetch interleaved badly.

**WHEN NOT TO BE OPTIMISTIC — and this is as much of a design decision as when to be.**

Optimism is for writes that are **cheap, reversible, and near-certain to succeed** (toggling a like, checking
a checkbox, reordering a list). **Placing an order is none of those.** It can fail on stock, on payment, on
validation. Rendering a fake "order placed!" screen that you then have to **snatch back** is far worse than a
two-second spinner.

> **"Your payment went through (it didn't)" is not an acceptable worst case.
> "The row came back and a red toast explained why" is.**

**This project — and it does both, deliberately:**
- `src/features/admin/hooks/useAdminProducts.ts:112-206` (`useDeleteProduct`) — the **full** four-phase optimistic pattern, with all four details above, each with the comment that explains it.
- `src/features/orders/hooks/useUpdateOrderStatus.ts:26-70` — **optimistic**, and the comment says why: "the write is a single enum column, the admin already knows what the value should be, the failure rate is near zero, and rolling back is trivial. Making an admin wait 400ms and watch a spinner to change a dropdown they will change forty more times in the next hour is a worse experience than the vanishingly rare rollback."
- `src/features/checkout/hooks/useCheckout.ts:9-19` — **deliberately NOT optimistic**, and it says so: "Choosing NOT to be optimistic is as much of a design decision as choosing to be, and knowing the difference is the actual interview answer."

### 🇮🇳 हिंदी

**Concept.** UI ko **aisa update karo jaise mutation safal ho gaya**, hone se pehle. Fail ho jaaye to **sab
kuch wapas rakh do.**

**Why.** Admin ke click karte hi **usi frame mein** row gaayab ho jaati hai, 300ms baad nahi. Bees purane SKU
saaf karte waqt yahi farak hai ek native-jaise tool aur 2009 ki website mein.

**Chaar phase, aur har phase asal mein hai kis liye:**

**(a) Pehle `cancelQueries`.** Maan lo product list ka ek background refetch **pehle se chal raha hai** jab
admin delete dabata hai. Aap optimistically row hata dete ho. Phir woh chalta hua `GET` — jo **delete se
PEHLE server se nikla tha** — resolve hota hai, aur React Query uska response cache mein likh deta hai.
**Response mein delete kiya hua product ab bhi hai. Row wapas screen par aa jaati hai** — bina kisi dikhne
wali wajah ke — aur ek second baad invalidation aate hi phir gaayab. **Yeh line chhod dena haath se likhe
optimistic updates ki sabse aam bug hai.**

**(b) SAARI affected entries ka snapshot lo, sirf "current" ka nahi.** Cache mein **ek** product list nahi hai
— **har filter combination ki apni** hai. Sirf current ka snapshot lene se **baaki cached pages hamesha ke
liye ek row kam** reh jaate hain.

**(c) IMMUTABLY likho.** Naye objects banao; cached array ko jagah par mat chhedo. Chhedne se woh object badal
jaayega jo React pehle hi render kar chuka hai, `Object.is` phir bhi "same reference" kahega, aur **component
re-render karega hi nahi: state badla, screen nahi.**

**(d) `onSettled` DONO raaston par invalidate karta hai.** Success par chhodne ka mann karta hai — "cache to
theek dikh raha hai" — par **aapka optimistic write ek ANUMAAN tha, aur anumaan sach nahi hota.** Product
delete karne se har agla page ek row khisak sakta hai, category ka count badal sakta hai, ya woh **soft
delete** ho sakta hai jise server `isActive: false` ki tarah dikhata hai. Sirf server jaanta hai.

**OPTIMISTIC KAB NAHI HONA — aur yeh utna hi bada design faisla hai jitna hona.**

Optimism un writes ke liye hai jo **saste, ulte kiye ja sakne wale, aur lagbhag pakka safal** hain (like
toggle karna, checkbox). **Order place karna inmein se koi nahi hai.** Woh stock par fail ho sakta hai,
payment par, validation par. Nakli "order lag gaya!" screen dikhakar phir **usko chheen lena** do second ke
spinner se kahin bura hai.

> **"Aapka payment ho gaya (nahi hua)" sweekar karne layak worst case nahi hai.
> "Row wapas aa gayi aur laal toast ne wajah bata di" hai.**

**Is project mein.** `useAdminProducts.ts:112-206` (poora four-phase pattern), `useUpdateOrderStatus.ts:26-70`
(**optimistic**, aur kyun), `useCheckout.ts:9-19` (**jaan-boojhkar optimistic NAHI**, aur kyun).

---

### Interview questions — §15

**Basic — "What is an optimistic update?"**
> Update the cache as if the mutation succeeded, before the response arrives, and roll back if it fails. The UI responds in the same frame as the click.

**Intermediate — "Walk me through the four callbacks."**
> `onMutate`: cancel in-flight queries for the key, snapshot the cache, write the optimistic value, return the snapshot as context. `onError`: restore from the context. `onSuccess`: confirm to the user. `onSettled`: invalidate on both paths, so the server's truth replaces your guess.

**Advanced — "Why must you `cancelQueries` in `onMutate`? What breaks without it?"**
> A background refetch that was already in flight — issued *before* your mutation — resolves *after* your optimistic write, and React Query writes its (pre-mutation) response into the cache. The deleted row reappears, then vanishes again when the invalidation lands. The user sees a flicker with no explanation, and it is intermittent, so it survives QA and reaches production. `cancelQueries` is what prevents a stale in-flight response from clobbering an optimistic write. It is the single most-skipped line in hand-rolled optimistic updates (`useAdminProducts.ts:133`).

---

## 16. Pagination: offset vs cursor, and `keepPreviousData`

### 🇬🇧 English

**`placeholderData: keepPreviousData` — the single most important line in a paginated list.**

**Without it:** every page change produces a **new query key**. The new key has no cached data, so `data` is
`undefined` and `isPending` is `true` — **the list unmounts and is replaced by skeletons on every page
click.** The layout collapses to the height of a spinner, the scroll position jumps, and the page flickers.
On a filter that changes as you type, this happens **on every keystroke.**

**With it:** React Query keeps serving the **previous** key's data while the new key loads, and flags it as
`isPlaceholderData`. The list **stays on screen**; you dim it to ~60% opacity to signal "this is stale,
fresher data is coming"; it swaps in place when it lands.

**`keepPreviousData` vs `initialData` — a favourite interview distinction:**
- **`initialData`** is **seed data for the cache**. React Query treats it as **real, cached data** for that
  key: it is persisted, it **participates in `staleTime`** (so with a `staleTime > 0` it can **suppress the
  fetch entirely**), and `isPlaceholderData` is `false`. Use it when you genuinely already have the server's
  answer — an SSR payload, or a list item you can seed a detail page from.
- **`placeholderData`** is **display-only data**. It **never enters the cache**, it **never suppresses the
  fetch**, and it is **flagged** so the UI can tell the difference. Use it when you want something on screen
  that you know is **not the answer to THIS key**.

Getting these backwards is how you end up with "why does my list show the wrong page's data even after a
refetch?" — `initialData` told React Query the stale page **was** the fresh data for the new key.

---

**OFFSET vs CURSOR — and offset's dirty secret.**

**Offset** (`?page=3&pageSize=12` → `LIMIT 12 OFFSET 24`): easy to build, lets you jump to an arbitrary page,
and gives you a real `totalPages` for a pager. Its cost shows up when **the list mutates underneath you** —
which, in an accumulating infinite scroll, it constantly does:

- **DUPLICATES.** You load page 1 (items 1–12). Someone inserts a new product that sorts to the top. Page 2 is
  now items 13–24 **of a list that shifted down by one** — so the old item 12 is served **again** and appears
  **twice** in your accumulated array.
- **SKIPPED ITEMS.** The mirror image. A product is deleted (or filtered out) between the two requests, the
  window slides up, and **one item is never returned at all.** Nobody ever notices this one in QA — it just
  quietly under-reports.
- **COST.** `OFFSET 10000 LIMIT 12` still makes the database **walk and discard 10,000 rows.** Deep pagination
  gets linearly slower.

**Cursor** (`?after=<opaque-token>` encoding the last row's sort key + id): a stable *"everything after THIS
row"*. Concurrent inserts and deletes shift **nothing**, and the database can **seek straight to it via the
index** — O(log n) instead of O(offset).

**What you give up:** **random page access.** You cannot ask a cursor API for "page 7". Which is exactly why a
paginated catalogue (which wants a pager) and an infinite catalogue (which wants stability) can genuinely want
**different backends** — a point worth making, because most people present cursor pagination as strictly
better.

**And the detail that fixes half of offset's problems for free:** a **deterministic total order**. Every clause
in this project's `SORT_WHITELIST` ends with `p.id DESC` as a tiebreaker
(`server/src/modules/products/product.schema.ts:25`). **Without it, rows with an identical sort key have no
defined order, and MySQL is free to return them differently on page 1 and page 2 — so a product can appear
twice, or never, as you page through.** Deterministic pagination requires a total order, and only a **unique**
column gives you one. Half the "duplicate rows in my paginated table" bug reports are this, not a race.

**This project.**
- `src/features/products/hooks/useProducts.ts:42` — `placeholderData: keepPreviousData`, with the full `initialData` comparison in the comment at `:9-33`.
- `src/features/orders/hooks/useOrders.ts` — the same, with a comment on the visual consequence: "the difference between paginated tables that feel solid and ones that flicker."
- `src/features/products/hooks/useInfiniteProducts.ts:9-31` — the **entire offset-vs-cursor comparison**, including the honest admission that this API is offset-based and why that is a real cost.
- `server/src/modules/products/product.schema.ts:25` — the tiebreaker.
- `server/src/modules/products/product.service.ts` — `COUNT(*) OVER()`: the total rides along on every row of the page you already fetched. A separate `SELECT COUNT(*)` would re-run the whole `WHERE` clause — **including the FULLTEXT match** — a second time.

### 🇮🇳 हिंदी

**`placeholderData: keepPreviousData` — paginated list ki sabse zaroori ek line.**

**Iske bina:** har page change ek **nayi query key** banati hai. Nayi key ke paas cached data nahi hai, to
`data` `undefined` aur `isPending` `true` — **har page click par list unmount hokar skeletons se badal jaati
hai.** Layout spinner ki oonchai tak sikud jaata hai, scroll position uchhal jaati hai. Type-karte-hue filter
par yeh **har keystroke** hota hai.

**Iske saath:** React Query **pichhli** key ka data dikhata rehta hai jab tak nayi key load ho, aur usko
`isPlaceholderData` se flag karta hai. List **screen par bani rehti hai**; aap use 60% opacity par dim kar dete
ho ("yeh purana hai, naya aa raha hai"); aane par jagah par swap ho jaata hai.

**`keepPreviousData` vs `initialData`:** `initialData` cache ka **asli seed data** hai — woh persist hota hai,
**`staleTime` mein bhaag leta hai** (yaani fetch ko **poori tarah rok** sakta hai), aur `isPlaceholderData`
`false` rehta hai. `placeholderData` **sirf dikhane ka data** hai — **cache mein jaata hi nahi**, fetch rokta
nahi, aur flagged hota hai. Inko ulta karne se hi "refetch ke baad bhi mera list galat page ka data kyun dikha
raha hai" wali bug aati hai.

**OFFSET vs CURSOR — aur offset ka gandaa raaz.**

**Offset** aasan hai, kisi bhi page par kood sakte ho, aur asli `totalPages` deta hai. Uska nuksaan tab dikhta
hai jab **list aapke neeche se badalti hai**:
- **DUPLICATES:** page 1 (items 1–12) load hua. Koi naya product upar aa gaya. Ab page 2 items 13–24 hai **us
  list ka jo ek se neeche khisak chuki hai** — to purana item 12 **dobara** aata hai aur array mein **do baar**
  dikhta hai.
- **SKIPPED ITEMS:** ulta. Do requests ke beech ek product delete hota hai, window upar khisak jaati hai, aur
  **ek item kabhi lauta hi nahi.** QA mein yeh kisi ko dikhta hi nahi.
- **COST:** `OFFSET 10000 LIMIT 12` mein database ab bhi **10,000 rows chalkar phenkta hai.**

**Cursor** (`?after=<token>`) — sthir "IS row ke baad ka sab kuch". Concurrent insert/delete se kuch khiskta
nahi, aur DB index se **seedha seek** kar leta hai. **Kya chhodna padta hai:** kisi bhi page par koodne ki
suvidha. Isiliye paginated catalogue aur infinite catalogue sach mein **alag backends** chah sakte hain.

**Aur woh detail jo offset ki aadhi problem muft mein theek kar deti hai:** **deterministic total order.**
Is project ke `SORT_WHITELIST` ka har clause `p.id DESC` par khatam hota hai
(`server/src/modules/products/product.schema.ts:25`). Uske bina ek jaise sort key wali rows ka koi tay kram
nahi hota, aur MySQL page 1 aur page 2 par unko alag laut sakta hai.

**Is project mein.** `useProducts.ts:42`, `useOrders.ts`, `useInfiniteProducts.ts:9-31` (poora offset-vs-cursor
comparison), `product.schema.ts:25`.

---

## 17. Infinite queries and infinite scroll

### 🇬🇧 English

**`useInfiniteQuery`** keeps an array of **pages** in one cache entry, and gives you `fetchNextPage`,
`hasNextPage` and `isFetchingNextPage`.

```ts
useInfiniteQuery({
  queryKey: keys.products.infinite(filters),
  queryFn: ({ pageParam, signal }) => fetchProducts({ ...filters, page: pageParam }, signal),
  initialPageParam: 1,
  // Returning `undefined` is how you say "there is no next page" — that is what flips
  // `hasNextPage` to false. Derive it from the SERVER's `hasNextPage` rather than from
  // `items.length === pageSize`, which has a classic off-by-one: a final page that happens
  // to be exactly full makes the UI fetch one more, empty page.
  getNextPageParam: (lastPage) => (lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined),
  maxPages: 20,
});
```

**`maxPages` — the under-discussed cost of infinite queries.** A **background refetch re-fetches EVERY page
currently held, sequentially.** Scroll to page 40, tab away, tab back, and you fire **40 requests** and hold 40
pages of products in memory. `maxPages` caps the window (old pages are dropped from the far end), bounding both
the memory and the refetch.

**Flattening the pages is DERIVED STATE.** This is exactly where people reach for the anti-pattern:

```tsx
// ❌ WRONG, three ways.
const [allProducts, setAllProducts] = useState<Product[]>([]);
useEffect(() => {
  setAllProducts(data?.pages.flatMap((p) => p.items) ?? []);
}, [data]);
```

(a) It renders once with the **old** list, commits, fires the effect, sets state, and renders **again** —
double work on every page load, and a guaranteed frame where the new items exist in `data` but not on screen.
(b) It creates a **second, lagging copy** of a truth that already lives in the React Query cache, and the two
**will** drift the first time something invalidates the query. (c) It quietly becomes the "why do my items
duplicate on refetch?" bug when someone "fixes" it by *appending* instead of replacing.

```tsx
// ✅ RIGHT — the list is a pure function of `data`. Compute it during render.
const products = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);
```

The `useMemo` here is a **performance detail** (skip the flatMap when only the cart changed), **not
correctness** — and the correctness is what matters.

**IntersectionObserver, not a scroll listener.** The scroll-listener version is bad in three specific, nameable
ways:

1. **It runs on the main thread, on every scroll tick.** Scroll events fire at (or faster than) frame rate.
   Every one now has to wait for your JS callback before the browser can paint the next frame. Miss the 16ms
   budget and the scroll **visibly janks** — on the one interaction where jank is most obvious.
2. **`getBoundingClientRect()` forces a synchronous layout.** Reading it flushes any pending style/layout
   invalidation so the browser can hand you an accurate number. Doing that on every scroll tick is
   **layout thrashing**.
3. **IntersectionObserver does none of that.** Visibility is computed **off the main thread** by the browser's
   compositor, and your callback runs only when the answer actually **changes**.

`rootMargin: '400px'` makes the sentinel "visible" 400px before it enters the viewport, so the next page is
**already loading** by the time the user gets there. That is the difference between infinite scroll that feels
seamless and infinite scroll that stutters at every page boundary.

**THE ACCESSIBILITY PROBLEM WITH INFINITE SCROLL — and it is a real one.**

1. **The footer is unreachable.** Every time the user nears the bottom, more content loads and pushes it away.
   If your privacy policy, contact link or "load more" is down there, a keyboard user can literally never reach
   it. This is not theoretical; it is why several large sites quietly reverted infinite scroll.
2. **A keyboard user cannot trigger a scroll-based load** if they are tabbing rather than scrolling — focus
   moves, the viewport follows, but a sentinel below the last *focusable* element may never come into view in a
   way that triggers the observer.
3. **New content is not announced.** Items appear silently; a screen-reader user has no idea the list grew.
4. **The scroll position is not restorable.** Navigate to item 200's detail page, press Back, and you are at
   the top with pages 1–17 gone.

**So: always ship a real "Load more" button too.** It is not a fallback; it is the accessible control, and the
sentinel is a convenience layered on top for people who scroll. Announce the new count with an `aria-live`
region.

**This project.** `src/features/products/pages/InfiniteCatalogPage.tsx`:
- `:41-56` — the derived-state comment, in full, naming all three failure modes of the effect version.
- `:64-93` — the "why IntersectionObserver, not a scroll listener" comment.
- `:95` — `useIntersectionObserver(sentinelRef, { rootMargin: '400px' })`.
- `:126` — an `aria-live="polite"` region for the result count.
- `:196` — **a real "Load more products" button**, always rendered.
- `src/features/products/hooks/useInfiniteProducts.ts:44-56` — `getNextPageParam` (server-driven, no off-by-one) and `maxPages: 20`.

### 🇮🇳 हिंदी

**`useInfiniteQuery`** ek hi cache entry mein **pages ka array** rakhta hai aur `fetchNextPage`,
`hasNextPage`, `isFetchingNextPage` deta hai.

**`maxPages` — infinite queries ki woh cost jispar kam baat hoti hai.** **Background refetch abhi rakhe hue
HAR page ko, ek-ek karke, dobara laata hai.** Page 40 tak scroll karo, tab badlo, wapas aao — **40 requests**
chal padti hain aur 40 pages memory mein hain. `maxPages` window ko cap kar deta hai.

**Pages ko flatten karna DERIVED STATE hai.** Yahin log anti-pattern uthate hain
(`useState` + `useEffect(() => setAll(data.pages.flatMap(...)))`). Woh teen tareeke se galat hai: (a) pehle
**purani** list render, phir effect, phir state, phir **dobara** render — har page par dugna kaam aur ek pakka
frame jahan naye items `data` mein hain par screen par nahi; (b) React Query cache mein pehle se maujood sach
ki **doosri, peechhe chalti copy**, jo drift karegi hi; (c) jab koi ise "theek" karne ke liye replace ki jagah
**append** kar dega, to "refetch par items duplicate kyun ho rahe hain" wali bug. **Sahi tareeka: render ke
dauraan `useMemo` se compute karo.**

**IntersectionObserver, scroll listener nahi.** Scroll listener (1) **main thread par, har scroll tick par**
chalta hai — 16ms ka budget chooka to scroll **dikhta hua janks** karta hai; (2) `getBoundingClientRect()`
**synchronous layout** force karta hai — layout thrashing; (3) IntersectionObserver yeh kuch nahi karta —
visibility browser ka compositor **main thread se bahar** nikalta hai aur aapka callback tabhi chalta hai jab
jawab sach mein **badle**. `rootMargin: '400px'` se agla page pehle hi load hone lagta hai.

**INFINITE SCROLL KI ACCESSIBILITY PROBLEM — aur yeh asli hai.** (1) **Footer kabhi pahunch mein nahi aata** —
har baar neeche pahunchte hi aur content aakar usko dhakel deta hai; (2) keyboard user scroll-based load
trigger nahi kar paata; (3) naya content **announce nahi hota**; (4) scroll position restore nahi hoti.

**Isliye: hamesha ek asli "Load more" button bhi do.** Woh fallback nahi hai — wahi accessible control hai, aur
sentinel uske upar scroll karne walon ke liye suvidha hai. Naye count ko `aria-live` se announce karo.

**Is project mein.** `InfiniteCatalogPage.tsx:41-56`, `:64-93`, `:95`, `:126` (`aria-live`), **`:196` (asli
"Load more products" button)**, `useInfiniteProducts.ts:44-56`.

---

### Interview questions — §17

**Basic — "How do you build infinite scroll in React?"**
> `useInfiniteQuery` for the data, `IntersectionObserver` on a sentinel element at the bottom to call `fetchNextPage`. And a "Load more" button, because scroll is not an accessible control.

**Intermediate — "Why IntersectionObserver rather than a scroll handler?"**
> A scroll handler runs on the main thread at frame rate, and `getBoundingClientRect()` forces a synchronous layout on every tick. IntersectionObserver computes visibility off the main thread and calls you only when the answer changes. On the one interaction where jank is most visible, that is the difference between smooth and stuttering.

**Advanced — "What is wrong with infinite scroll, and what do you ship alongside it?"**
> Four things, and they are all real. The footer becomes unreachable — content keeps loading and pushing it down, so a keyboard user can never reach the privacy link. New items are not announced, so a screen-reader user does not know the list grew. Scroll position is not restorable across navigation. And a keyboard user tabbing rather than scrolling may never trigger the sentinel. So you always ship a real **"Load more" button** (`InfiniteCatalogPage.tsx:196`) — that is the accessible control, and the sentinel is a convenience layered on top — plus an `aria-live="polite"` region announcing the count (`:126`). And you cap `maxPages`, or a background refetch after the user has scrolled to page 40 will fire 40 sequential requests.

---

## 18. Debounced search

### 🇬🇧 English

**Debounce vs throttle — they are not interchangeable, and the distinction is the answer:**

- **DEBOUNCE** fires **once, after the input goes QUIET for N ms.** It gives you the **final** value and
  nothing in between. Correct for **search-as-you-type, autosave, resize → re-layout**: the intermediate values
  are worthless; you only want the settled one.
- **THROTTLE** fires **at most once per N ms DURING a continuous stream.** It gives you a **steady sample** of
  the intermediate values. Correct for **scroll position, mousemove, drag, a live progress readout**: the
  intermediate values **are** the point; you just cannot afford all of them.

> **Rule of thumb: "only the last one matters" → debounce. "I need a regular sample, and it must not stall
> while the user keeps going" → throttle.**
>
> Debouncing a scroll handler means **nothing renders until the user STOPS scrolling.** Throttling a search box
> means you **fire a request for `l`, `la`, `lam` as well as `lamp`.** Both are the wrong tool, loudly.

**WHERE to debounce — and this is the part people get backwards.**

Debounce the **URL write**, not the fetch. Debouncing inside the fetch layer only fixes **the network**. The
URL would still churn (one history mutation per character), the React Query key would still churn (**one cache
entry, one request, one gc'd object per character**), and the grid would still re-render per keystroke.

**Debouncing at the source means every downstream consumer gets the benefit for free.** Fix it at the highest
layer where the problem exists.

**And keep the input instant.** A controlled input whose value only updates after a 300ms debounce would
**drop characters and move the caret** — a genuinely broken-feeling input. So the raw keystrokes live in local
state, and only the **settled** value is written to the URL:

```tsx
const [qInput, setQInput] = useState(urlQ);          // instant, local
const debouncedQ = useDebounce(qInput, 300);         // settled

useEffect(() => {
  if (debouncedQ === urlQRef.current) return;
  // `replace: true` — pushing a history entry per typed character would mean
  // 20 presses of Back to escape one search.
  update((params) => setParam(params, 'q', debouncedQ.trim()), { replace: true });
}, [debouncedQ, update, setParam]);
```

**And the reverse direction**, which is the bug people ship: the URL changed from somewhere that is **not** this
input — Back, a removed filter chip, "clear all", a pasted link. The input must catch up. Do it **during
render** (React's documented "derive state from props" escape hatch), not in an effect — React re-runs the
component immediately with the corrected state **without ever painting the stale frame**, so there is no flash
of the old search term.

**This project.** `src/features/products/hooks/useProductFilters.ts`:
- `:184-214` — the debounce-vs-throttle comment, and the "debounce the URL write, not the fetch" argument, in full.
- `:216-217` — `qInput` + `useDebounce(qInput, 300)`.
- `:222-231` — the URL write, with `{ replace: true }`, and a `urlQRef` so that an **external** URL change does not re-run the effect and write the stale search term back — "the classic two-way-sync fight".
- `:240-245` — the reverse sync, during render.
- `:345` — `isSearchSettling: qInput !== debouncedQ`, which drives a spinner in the input so the user knows something is coming.
- The hook is tested: `src/hooks/__tests__/useDebounce.test.ts`.

### 🇮🇳 हिंदी

**Debounce vs throttle — yeh badle ja sakne wali cheezein nahi hain, aur yahi farak hi jawab hai:**

- **DEBOUNCE** tab **ek baar** chalta hai jab input **N ms ke liye SHAANT** ho jaaye. Aapko **aakhri** value
  milti hai, beech ka kuch nahi. Sahi hai: **search-as-you-type, autosave, resize → re-layout** — beech ki
  values bekaar hain, sirf settled value chahiye.
- **THROTTLE** ek chalte hue stream ke **dauraan, har N ms mein zyada se zyada ek baar** chalta hai. Aapko
  beech ki values ka **regular sample** milta hai. Sahi hai: **scroll, mousemove, drag, live progress** — beech
  ki values **hi** to point hain; bas aap saari afford nahi kar sakte.

> **Yaad rakhne ka niyam: "sirf aakhri wali matter karti hai" → debounce. "Mujhe regular sample chahiye, aur
> user ke chalte rehne par ruk nahi sakta" → throttle.**
>
> Scroll handler ko debounce karoge to **jab tak user scroll BAND nahi karta, kuch render hi nahi hoga.** Search
> box ko throttle karoge to `lamp` ke saath `l`, `la`, `lam` ki bhi request jaayegi.

**KAHAN debounce karna hai — yahi log ulta karte hain.** **URL write** ko debounce karo, fetch ko nahi. Fetch
layer mein debounce sirf **network** theek karta hai. URL phir bhi har akshar par badlega, React Query key phir
bhi har akshar par badlegi (**har akshar par ek cache entry, ek request, ek gc'd object**), aur grid phir bhi
har keystroke par re-render karega.

**Aur input ko instant rakho.** Aisa controlled input jiski value 300ms baad update hoti hai, **akshar gira dega
aur caret hila dega.** To kaccha keystroke local state mein, aur sirf **settled** value URL mein.

**Aur ulti disha**, jahan log bug ship karte hain: URL kahin **aur** se badla — Back, filter chip hatna, "clear
all", paste kiya hua link. Input ko catch up karna hai. Yeh **render ke dauraan** karo, effect mein nahi — React
turant sahi state ke saath component dobara chalata hai, **purana frame paint kiye bina.**

**Is project mein.** `useProductFilters.ts:184-214`, `:216-217`, `:222-231` (`replace: true` + `urlQRef` — taaki
**bahari** URL change effect ko dobara chalakar purana search term wapas na likh de: "classic two-way-sync
fight"), `:240-245`, `:345` (`isSearchSettling`). Test: `src/hooks/__tests__/useDebounce.test.ts`.

---

## When to use / when not to — at a glance

| Tool | Use it when | Don't when |
|---|---|---|
| `register` | Any field with a native input | The component has no input to attach a ref to |
| `Controller` | One controlled third-party component | Every field — you just rebuilt a controlled form |
| `mode: 'onBlur'` + `reValidateMode: 'onChange'` | Almost every form | — |
| `mode: 'onChange'` | A field where every keystroke genuinely changes the answer | An email field. Please. |
| `.refine` | Any rule that relates two or more fields | A rule about one field (put it on the field) |
| `z.coerce.number()` | The value is genuinely never empty (a query param with a default) | A form input — `Number('')` is `0`, and a blank price becomes a free product |
| Optimistic update | Cheap, reversible, near-certain writes (toggle, reorder, status change) | Payments, orders, anything irreversible or likely to fail |
| `keepPreviousData` | Any paginated or filtered list | A one-shot query |
| Offset pagination | You need a pager with page numbers and a total | An accumulating infinite list over a mutating dataset |
| Cursor pagination | Infinite scroll, feeds, deep pagination, mutating lists | You need "jump to page 7" |
| Debounce | Search, autosave — only the final value matters | Scroll, drag — you need the intermediate values |
| Throttle | Scroll, mousemove, progress | Search — you would fire a request per prefix |
| Infinite scroll | Discovery feeds | Anything with a footer, or content users must be able to return to. And never *without* a Load more button. |

---

## Related docs

- **doc 07 — Routing**: `useSearchParams` as the source of truth for filters.
- **doc 08 — Auth & Security**: the refresh interceptor, and why the server re-validates everything.
- **doc 10 — Testing & a11y**: testing forms by role and label, mocking the network with MSW.
