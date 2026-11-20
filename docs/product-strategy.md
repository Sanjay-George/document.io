# 🧭 Product strategy — who this is for, and why they'd use it

> **TL;DR** — the product is **colocated documentation**, not staleness-proof tutorials, and the audience is **enterprise-internal** (own dashboards, staging builds, internal tools), not the open web. That pivot dissolves the two structural killers — discovery and authoring incentive — and forces one decision we'd deferred: **auth**. §1–3 are the reasoning, §4 is where it landed, §5 is what to do next.

**Status:** discussion 2026-08-01. Nothing implemented; supersedes the audience and positioning sections of the product brief.

> ⚠️ **Parked.** A later reframe — [self-documentation](product-strategy-personal-notes.md) — replaces §4's audience and §5's ordering. §1–3 still hold as analysis. Read that doc first.

---

## 1 · The objections, and what survived

Nine reasons a user wouldn't adopt the product as briefed.

| # | Objection | Verdict |
|---|---|---|
| 1 | Reading requires installing an extension — we tax the N readers to help the 1 author | **Partly stands.** Fine for repeat users of a tool; fatal for one-time visitors. See §3.2 |
| 2 | "Docs that don't rot" is over-claimed — anchoring survives DOM drift, not flow redesign | **Conceded.** Durability is not the pitch. See §2.1 |
| 3 | Anchor scope config leaks DOM reasoning onto a non-technical persona | **Stands, unresolved.** Configurability vs. complexity, still open |
| 4 | Slower than Scribe for step-by-step guides | **Wrong premise.** Sequential how-tos aren't the goal. See §2.2 |
| 5 | Annotations are a set; how-tos are a sequence | **Partly stands** — data model needs rework, but as a *view*, not a restructure |
| 6 | No auth, no accounts — "collaborative" is aspirational | **Stands, and the pivot forces it.** See §4.2 |
| 7 | No distribution channel; `<all_urls>` blocks enterprise approval | **Stands.** Now the primary gate. See §4.1, §5 |
| 8 | An SDK would beat an extension | **Rejected for third-party sites.** See §2.3 |
| 9 | Being a guest on hostile pages is unbounded maintenance | **Stands, and worsens.** See §4.5 |

---

## 2 · What the brief got wrong

### 2.1 The value is proximity, not durability

The pitch is **learn while using the site** — small annotations on the real UI, read in the moment of need. Resilient anchoring is a quality bar that keeps that working, *not* the value proposition. The brief's "documentation that doesn't rot" claim over-promises: no resolver survives a flow redesign, because what's stale is the note's *content*, not its position.

### 2.2 How-to is a view mode

An existing documentation can be *viewed* in how-to mode. Sequence is an optional projection over a set of colocated notes — not the shape of the data. This removes the "you're a worse Scribe" problem: we aren't competing on step-guide capture.

### 2.3 The extension is load-bearing

An extension inherits the user's session; an SDK cannot. For any site behind login that we don't own, the extension is the **only** architecture that works. The SDK alternative is only valid for "documenting your own product" (see §4.6).

---

## 3 · Problems colocation creates

### 3.1 Discovery inverts

A stuck user searches Google. A colocated layer is **structurally invisible to search** — the content only exists on the page, for someone who already installed the extension. Value requires four conditionals: know the layer exists → install → someone covered this page → it's current.

This is what killed Google Sidewiki despite owning the browser. Hypothes.is survived by scoping to an institution that mandates the layer — coverage and installs arrive together.

### 3.2 Need and install-willingness are inversely correlated

> The value of colocation is highest exactly where willingness to install is lowest.

Someone filing a one-time government form will never install an extension for it. The person who would install — the daily user — already knows the site. Only a **repeat user of the same tool** escapes this, which is what §4 targets.

### 3.3 Public peer-help has no authoring incentive

| | Blog / Reddit post | Colocated note |
|---|---|---|
| Reach | anyone, forever, via search | extension users, on that page |
| Author gets | traffic, reputation | nothing |
| Cost | type in a box | install, hub account, pick elements |

Nobody rationally picks column two. Notion spreads because a doc is a URL; colocation removes exactly that. **Public peer-help is not viable without a link front door.**

### 3.4 Anchors capture page content — a real leak

`buildAnchor` persists the element's visible `text` (≤120 chars) and its `data-*` attributes into the annotation. On an authenticated page that's the *author's account data* — names, balances, case numbers, tenant ids — stored and shown to every reader. The self-contained HTML export is worse: it bakes the author's rendered authenticated page.

Related: `text` as a strong signal breaks on multilingual and per-tenant UIs, where author and reader see different strings.

---

## 4 · Where it landed — enterprise-internal

**Audience:** internal dashboards and admin tools, staging builds for design/product feedback, internal onboarding. General/public users are a minority case, deferred.

### 4.1 Why this shape works

It's the Hypothes.is answer: a bounded population, an institution that can push the install, and — decisively — **the reader is a repeat user of the same tool**.

- **Discovery (§3.1):** solved. Coverage is bounded to N internal tools people use daily.
- **Authoring incentive (§3.3):** solved. The author is paid to write it; it reduces their own ticket volume.
- **Install (§3.2):** solved by policy force-install — *if* we clear security review, which becomes the new gate.
- **Self-hosting flips from liability to asset:** "annotations never leave your VPC" sells to this buyer.

### 4.2 The pivot makes auth mandatory

Annotations *describe internal systems* — sensitive even with no data in them. An unauthenticated hub link is a leak by construction.

But this does **not** mean building accounts/SSO/orgs. The v1 answer is to **declare a deployment model**: single-tenant, self-hosted, inside the customer's perimeter. Auth is inherited from the network, not implemented. Zero code, defensible in a security review.

### 4.3 The front door is a link to the live page — not export

Reversal of an earlier position. A no-install fallback mattered only for the cold public reader, who doesn't exist here.

- **Build:** a link that opens the target URL with the layer active, degrading to "install the extension" if absent. Cheap, safe.
- **Shelve:** page export. A self-contained bake of an authenticated internal page is internal data leaving the perimeter as a file — the artifact that gets the tool banned. It is the front door for the *public* case, which is now deferred.

### 4.4 Docs vs. feedback is a fork, not a roadmap

| | Colocated docs | Product feedback |
|---|---|---|
| Lifespan | months–years | days |
| Shape | 1 author → N readers | N authors → few readers |
| Needs | coverage, durability, page scope | threads, replies, status, resolve |
| Incumbents | weak | BugHerd, Pastel, Markup.io, Figma |

**The trap:** feedback is the easier wedge *and* the one where our hardest engineering matters least — a three-day-old comment doesn't need a resilient anchor. Bolting threads and resolve-state onto the model turns this into a worse BugHerd. If colocated documentation is the north star, pick it and decline feedback.

### 4.5 Internal dashboards are the most anchor-hostile pages we could have picked

Validate before committing further anchoring work:

- **Retool / Metabase / Grafana / PowerBI** — generated DOM, hashed class names that churn every deploy
- **Virtualized grids** — the anchored row unmounts on scroll; resolver correctly returns broken, user reads it as broken product
- **Canvas charts** — no elements to anchor to at all
- **Per-tenant content** — the `text` signal doesn't transfer between author and reader

**The counterweight, and it's real:** internal-first means we can ask the host team to add `data-testid`. We can't do that to GitHub. A documented "make your app annotatable" contract is a genuine feature of this audience.

### 4.6 SDK is a later, different product

For *external* users of an enterprise's app, the enterprise embeds an SDK — no install, works for customers. Different buyer, and the Pendo/Appcues market. Don't let it shape v1; just keep the store and resolver free of extension-specific assumptions so it stays possible.

### 4.7 One tension to hold

Enterprise-internal is the best product answer and the worst *portfolio* answer — no evaluator can experience it. Cheap fix: a **public demo instance over a fake internal dashboard we control**, so the core loop is visible without install or auth being the first wall. Protects the "lands on the repo and gets it" goal without distorting the product.

---

## 5 · Next, in order

1. **Scope host permissions** to a configured domain allowlist instead of `<all_urls>`, settable by enterprise policy. Cheapest win on the biggest gate.
2. **Fix anchor content capture** (§3.4) — internal dashboards mean customer and employee data in our DB.
3. **Declare the deployment model** (§4.2) and let it answer auth for v1.
4. **Validate the resolver against a real Retool/Metabase page** (§4.5) before more anchoring work.
5. **Pick docs or feedback** (§4.4). Not both.
6. **Build the link front door**; gate or shelve export (§4.3).

---

## 6 · Still open

- **Anchor scope config** — configurability vs. complexity, unresolved (§1 #3). The [scope editor work](anchor-scope-ux.md) should stay out of the capture path and live in a "this note broke" flow.
- **Data model rework** for how-to-as-a-view (§2.2).
- **Public / general use case** — parked, not rejected. Needs the link front door and a public-safe export to ever work.
