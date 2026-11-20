# 📌 Product strategy — self-documentation for the web

> **TL;DR** — the product is a **note-taking app where the page is the index**: notes filed by *where you were*, not by what you named them. Single user first, sharing as an outbound pipe, hobby scope. This reframe dissolves nearly every objection in [product-strategy.md](product-strategy.md) — which is hereby parked, not deleted — and replaces them with three concrete gaps we don't have yet (§4).

**Status:** discussion 2026-08-01. Supersedes the audience and roadmap sections of [product-strategy.md](product-strategy.md); enterprise and public use cases move to §7.

---

## 1 · The problem, restated

The original pain was never authoring. It was **retrieval**.

Notes about internal platforms and legacy tools went into Notion or videos, and then:

- couldn't be found again later, and
- couldn't be found *for the page you were on*.

Colocation is the answer to that, not a delivery gimmick. **Arriving at the page is the search.** You don't recall a title, pick a folder, or guess a keyword — you open the tool you were already opening and the note is there.

This is a different retrieval model from folders, tags and full-text search, and it's the only framing so far where the hardest thing already built — the [anchoring resolver](anchoring.md) — is load-bearing for the core value rather than for a marketing promise.

### 1.1 The evidence is already in

Built to scratch a real itch, and used for one: a performance-improvement project where findings were annotated per page/component and then drove the review meetings. That is dogfooding that already happened — not a hypothesis about a persona.

### 1.2 Scope

Personal, free, hobby. Goals are learning, craft, and a portfolio artifact. **No business, no users to acquire, no adoption metric.** Every decision below follows from that.

---

## 2 · What the reframe dissolves

| Objection (from [product-strategy.md](product-strategy.md)) | Under self-documentation |
|---|---|
| Reading requires an extension | **Gone** — the reader is the author |
| Durability over-claimed | **Moot** — you notice breakage, and you can re-anchor |
| Auth / deployment model | **Deleted from v1** — single user, local. Zero code |
| No distribution channel | **Gone** — a Web Store listing, no IT approval |
| Discovery inverts (§3.1) | **Inverted in our favour** — colocation *is* the retrieval |
| No authoring incentive (§3.3) | **Solved** — you write for future-you |
| Anchors capture PII (§3.4) | **Contained** — your data, your instance. Revisit only if sharing grows |
| Unbounded host-page maintenance | **Bounded** — your ~6 tools, not the open web |
| Anchor scope too complex (§1 #3) | **Tolerable** — the persona is a developer now, which is who that editor suited all along |

The last row of the table is the whole argument: **every cost that scaled with users now scales with the maintainer's own tool count.**

---

## 3 · Why a Notion web clipper doesn't kill this

Clippers already exist — Notion, Evernote, Obsidian all ship one. They run the pipe the other way.

| | Web clipper | This |
|---|---|---|
| Direction | page → app | app → page |
| Unit | captured content | a note bound to an element |
| Retrieval | search the notebook | be on the page |

Adding an extension doesn't close that gap, because the extension isn't the hard part — **resilient element anchoring on authenticated SPAs is**, and that's exactly what `buildAnchor` plus the recovery scorer do. Hypothes.is is the nearest real neighbour and it anchors *text ranges in articles*; elements in apps is a different problem.

And at hobby scope, "a big company could build this" is only a reason to stop if you're raising money.

---

## 4 · What this framing demands that we don't have

The three real gaps. None of them are on the current roadmap.

### 4.1 Retrieval when you don't remember the page

The page-as-index works right up until *"everything I wrote about the checkout flow,"* six months later, across pages. The `All (7)` tab is a list, not retrieval. **This is the one feature self-documentation genuinely requires** and the one we have least of.

### 4.2 The hierarchy is publishing-shaped, not notes-shaped

`Project → Documentation (pinned to a URL) → Annotation` means creating two containers before the first note exists. That's ceremony in exactly the place our own principle says a click matters most. Personal notes want: **capture instantly, organise later or never.**

### 4.3 Capture must beat a scratch file

If it's slower than ⌘-tab into a text file, it stops getting used. Currently in the way at the moment of capture: the Page/Component choice, and the full Markdown toolbar. Target: body-only, title optional, one keystroke in.

---

## 5 · Sharing is an outbound pipe, not collaboration

The origin story already defines the shape — the perf notes *drove meetings*, they didn't live in a shared workspace.

- **Build:** export a note, or a page's notes, to Markdown. Paste into Slack, Confluence, an agenda.
- **Don't build:** accounts, permissions, comments, threads, real-time anything.

This is also the only sharing model that can't leak what you didn't choose to send — it sidesteps §3.4 of the parked doc entirely.

---

## 6 · Next, in order

1. **Collapse the capture ceremony** (§4.2, §4.3) — a note without pre-creating a project and documentation; title optional; toolbar out of the capture moment.
2. **Retrieval across pages** (§4.1) — search/browse every note, not just the current page's.
3. **Scope host permissions** to a domain allowlist instead of `<all_urls>` — now for your own privacy and a clean Web Store review, not InfoSec.
4. **Validate the resolver against the real tools** — Retool/Metabase/legacy internal admin. More relevant here than ever: these *are* the target pages.
5. **Markdown export** of a note / a page's notes (§5).
6. **Ship it** — Web Store listing, README rewritten around the retrieval story, two-minute demo.

**Explicitly stopped:** auth, deployment models, export hardening, wiring the scope editor into the composer, feedback/threads, anything enterprise.

---

## 7 · Parked, not rejected

- **Enterprise-internal** — the full analysis stands in [product-strategy.md](product-strategy.md) §4. It's a real product; it needs a maintainer with more than hobby time. Revisit only with evidence.
- **Public / peer-help** — needs a link front door and a public-safe export. Blocked on §3.1–3.3 of the parked doc.
- **Local-first storage** — needing Docker + Mongo running to take a note is friction against §4.3. Real, but not worth a rewrite at this scope.
- **Anchor scope config** — still unresolved ([anchor-scope-ux.md](anchor-scope-ux.md)), now tolerable. Keep it out of the capture path; it belongs in a "this note broke" flow.
- **Do notes need tags or links at all,** or is page + search enough? Answer after §6.2 is in use.
