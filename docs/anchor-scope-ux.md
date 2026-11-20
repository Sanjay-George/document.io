# 🎚️ Anchor scope — the UX problem

> **TL;DR** — letting users control *how strictly* a note re-finds its element is not a controls problem, it's an information problem. Every editor we built asked the user to predict how the page would change, which nobody can do. The design that works instead **shows the outcome**: the plain-English description becomes the control, and under it sits a grid of what the note does when the page changes — computed by running the real resolver against mutated clones of the real page. See [`anchoring.md`](anchoring.md) for how resolution itself works.

**Status:** prototypes built and storybooked, nothing wired into the composer. Picking this up means starting at [Where it stands](#-where-it-stands).

---

## 🩻 Why the first two designs failed

Both are still in the repo, and both are worth reading before redesigning — they fail in instructive ways.

### `AnchorScopeEditor` — a chip per signal

Three presets (Exact / Smart / Loose) over a grid of chips, each cycling `required → hint → ignored`.

The presets are not three ideas, they're three stops on one axis: *how many signals are required*. Since the chips already expose that axis continuously, the presets add nothing but a vocabulary the user has to learn. As the user put it: **"there's no REAL control."** They were right — every control in that editor is the same control.

### `AnchorPathEditor` — the DOM chain

The deeper problem is upstream of the UI. [`buildAnchor`](../companion/ui/src/utils/anchor.ts) keeps at most three ancestors, only ones carrying a strong signal, and discards everything between them. `ancestorMatches` then tests them with `el.closest()` — *somewhere above me, at any depth, in any order*. So the stored `context` is a **set of facts, not a path**. No editor built on that data can offer anything but strictness dials over facts the capture already chose.

The path editor puts the tree back and makes it the control: each level cycles `exact → any (∗) → any depth (∗∗)`, and `⌖` re-pins the note to a different level.

It's a real improvement — retargeting in particular fixes a capture that grabbed the wrong wrapper, which nothing else could. But it still asks the same unanswerable question, now with more precision: *will `#repos-split-pane-content` survive the next redesign?*

### The shared flaw

Both are **configure now, find out later**. The user is making a prediction about the future with no information to make it with, and the UI is asking for that prediction to three decimal places.

---

## 💡 The design

Three layers. Almost every note stays in the first one.

### Layer 1 — the sentence is the control

In both earlier editors, the clearest thing on screen was the plain-English line at the bottom, and it was the only part that *wasn't* interactive. Invert that. Delete the widget, keep the sentence, make each phrase a switch:

> Find ~~the text "No description, website…"~~ · **sitting inside "About"** · ~~sitting inside #repos-split-pane-content~~

Structure (tag, role, position) is deliberately **not** in the sentence. It identifies nothing on its own, and naming it invites the user to reason about markup instead of about the page. It stays a tie-breaker (`hint`), never a gate — there's a test pinning this, because promoting `tag` into the gate would quietly break notes.

### Layer 2 — show the future instead of asking for a prediction

The companion runs *inside* the host page, so a plausible future is just a `cloneNode(true)` with one thing changed. Four of them, re-resolved live:

| Change | What it does to the clone |
|---|---|
| Nothing changes | control — is the anchor even right *today*? |
| The text is rewritten | replaces the element's copy |
| The section is renamed | strips `id`/`testid`/`aria-label`/`role` from the nearest named ancestor |
| The element moves | reparents it to the root |

```mermaid
flowchart LR
    live[["Live page"]] -->|mark element<br/>data-docio-probe| clone["cloneNode(true)"]
    clone --> mutate["Apply one change"]
    mutate --> resolve["resolveAnchoredElement<br/>(target, anchor, scope, clone)"]
    resolve --> cmp{"Is it the<br/>probed element?"}
    cmp -->|yes| found["✅ Finds it"]
    cmp -->|different element| wrong["🚨 Wrong element"]
    cmp -->|null| breaks["⚠️ Note breaks"]
```

The probe attribute is what makes **wrong element** distinguishable from **finds it** — without ground truth you can only detect a *broken* note, never a silently mis-anchored one. It's removed from the live element immediately; the mutation only ever exists on the clone.

**Why this is the whole idea:** nobody can answer "will this id survive?", but anyone can answer "does that still land on the right thing?". Turning a phrase off and watching a card go red teaches the trade-off with no explanation attached. It converts a prediction into a judgement.

Worked example — the same element, two different sentences:

| Sentence | Nothing changes | Text rewritten | Section renamed | Element moves |
|---|---|---|---|---|
| by the words | ✅ | ⚠️ breaks | ✅ | ✅ |
| by the section | ✅ | ✅ | ⚠️ breaks | ⚠️ breaks |
| by nothing | 🚨 **wrong** | 🚨 wrong | 🚨 wrong | 🚨 wrong |

That last row is the case the earlier editors could never show: not a broken note, a *silently wrong* one. It happens because the sidebar's "About" section is the second of three lookalikes, so document order hands the note to "Releases".

### Layer 3 — defer repair to when it matters *(not built)*

Don't fail silently, and don't drop the user into an editor. When an anchor drifts or breaks, ask **one** concrete question with both elements outlined on the page:

> This note was here. I think it's now here. Right? — **Yes** / **No, it's this one** / **It's gone**

Every answer is a training signal: a confirmation adds a fingerprint variant, a correction adds a negative example. The anchor improves with age instead of rotting. Pair it with a thumbnail of the element captured at pick time — people re-identify things visually far faster than they parse `#repos-split-pane-content`.

This is where nearly all the user value is, and it's the expensive layer: it needs drift *detection* (knowing you recovered rather than matched), somewhere to store confirmations, and a prompt that isn't annoying.

---

## 📍 Where it stands

| File | State | What it is |
|---|---|---|
| [`AnchorSentenceEditor.tsx`](../companion/ui/src/companion/AnchorSentenceEditor.tsx) | prototype | Layer 1 + 2. **The one to keep.** |
| [`futures.ts`](../companion/ui/src/companion/futures.ts) | prototype | The clone-and-perturb harness |
| [`AnchorPathEditor.tsx`](../companion/ui/src/companion/AnchorPathEditor.tsx) | prototype | Superseded; keep only until retargeting has a home |
| [`AnchorScopeEditor.tsx`](../companion/ui/src/companion/AnchorScopeEditor.tsx) | wired | The chip grid currently in the composer |

Nothing is wired. `AnchorScopeEditor` is still what `ScopeSection` renders.

**Wiring the sentence editor is a component swap**, not a migration. It writes the same `AnchorScope` that's already persisted end to end: switched-on phrases become `required`, switched-off become `ignored`, structural signals stay `hint`. Swap the component in [`ScopeSection.tsx`](../companion/ui/src/companion/ScopeSection.tsx) and pass `target={draft.selector}`. No storage change.

The resolver gained an optional `root` so it can run against a detached clone. Behaviour-preserving — all 61 pre-existing anchor tests pass unmodified.

### Defaults

With no stored scope the sentence starts on **the single strongest identity signal**, which is what resolution already does by default. Opening the editor never moves a note on its own, and an untouched note stores no scope at all (`undefined`, not a materialised copy) — the persistence design depends on that.

---

## ❓ Open questions

**What replaces retargeting.** The path editor's `⌖` is the only way to fix a capture that grabbed the wrong wrapper. It shouldn't come back as a tree — a tree is an abstraction of something the user can just *look at*. It should be `−`/`+` handles on the highlight ring on the page: grow to parent, shrink to child, watching the real box resize.

**Anchor by example.** No design so far can express "this note applies to every Delete button". Click a second element, infer what they share, show the other matches. The futures grid already reports match counts, so the machinery overlaps.

**The four futures are guesses.** They're reasonable, but a real page can rot in ways none of them model. The grid is *evidence*, not proof, and shouldn't be presented as a guarantee.

**Sentence layout.** In a 380px composer the phrases wrap to their own lines — a readable list, but not prose. Needs shorter phrasing or a wider composer.

**Carried over from the chip-grid work, still unresolved:** a hand-tuned scope that ignores every strong signal but leaves a context ancestor as a hint hits `ctx (25) + tag (5) = 30 = MIN_RECOVERY_SCORE`, so recovery can adopt a structural lookalike. Not reachable from any preset. Left as-is because blocking it would make the `ignored` chip lie about what it does. The sentence design makes this *visible* rather than fixing it — the futures grid says "wrong element" — which may be the right answer.

---

## 🚫 Rejected

- **Exact / Smart / Loose presets** — three names for one axis the chips already expose.
- **A tree view of the DOM** — abstracts something the user can see directly on the page.
- **Naming structure in the sentence** — invites reasoning about markup instead of about the page.
- **Asking at author time and never again** — the moment the user has the least information is the worst moment to ask.
