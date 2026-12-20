# Handoff: document.io — In-Context Annotation Companion

## Overview
`document.io` is a docked side panel + on-page overlay that lets people leave **notes pinned to real UI elements** inside a live web app. It powers two audiences from the same data:

- **Readers** open the panel and step through notes ("Promoting a build to Production"). Selecting a note highlights the target element on the page and shows an in-context popover next to it.
- **Authors** switch to Annotate mode, click any element on the page, and write a note that stays anchored to that element's selector — even after the underlying design changes. If an anchored element disappears, the note goes **stale** and can be **re-anchored** to a new element.

The prototype is demoed on top of a fake deployment dashboard called **Halyard**. Halyard is only a realistic backdrop — it is **not** part of the deliverable.

## About the Design Files
The file in this bundle (`Companion v2.dc.html`) is a **design reference created in HTML** — a working prototype that shows the intended look, states, and interactions. It is **not** production code to copy line-for-line.

Your task is to **recreate the companion in the target codebase** using its existing framework, component library, and conventions (React, Vue, Svelte, native, etc.). If no environment exists yet, pick the framework that best fits the product and implement there. Port the *design and behavior*, not the prototype's `.dc.html` runtime.

The prototype was authored as a single component with an internal state machine and a "Prototype" switcher (bottom-left) that jumps between the **Reading / Authoring / Empty / Stale** states — use it to see every state. That switcher is a demo affordance and should not ship.

## Fidelity
**High-fidelity (hifi).** Colors, typography, spacing, radii, shadows, and interactions are final. Recreate the companion pixel-accurately using the values in `design-tokens.json` / `design-tokens.css`. Only the Halyard host chrome is throwaway.

---

## Design Tokens
Full machine-readable values are in **`design-tokens.json`** and **`design-tokens.css`** (CSS custom properties + keyframes). Summary:

- **Brand accent:** `#DD6234` (hover `#C9542A`, deep `#C4571F`). Ink-on-tint text `#7A3E1E` / `#8A4B26`; mono selector text `#9A5A34`.
- **Neutrals / text:** primary `#14171F`, body `#3A414D`, secondary `#5A6270`, tertiary `#7A8290`, muted `#9AA0AE`, faint `#AEB3BD`, chevron `#C6CAD2`.
- **Surfaces:** panel `#FFFFFF`; subtle fills `#F4F5F6`, `#F7F8FA`; orange tints `#FBF1EC` (composer target) / `#FBEEE7` (annotate banner); re-anchor tint `#FBE9E7`; dark pill `#14171F`.
- **Borders:** `#ECEDF0` (panel), `#F0F1F4` (hairline), `#EDEEF1` (fields), `#F2F3F5` (dividers).
- **Status:** success dot `#3FCF8E`; danger/stale text `#B03024` / `#C0392B` on `#FCEBEA` (border `#F1CFCB`); broken-card `#FEF9F8` bg + dashed `#EAC7C3` border.
- **Type:** UI = **Instrument Sans**; mono (selectors, brand wordmark, code) = **JetBrains Mono**. Both from Google Fonts, weights 400/500/600/700.
- **Type scale (px):** 16.5 panel title · 15.5 empty title · 14 card title · 13.5 body · 13 secondary · 12.5 meta/buttons · 12 small · 11.5 context · 11 mono labels. Line-heights 1.25 / 1.4 / 1.65.
- **Radii (px):** pill 26 · modal 18 · container 15 · card 13 · banner 12 · button 11 · control 9 · chip 8 · tab 7 · checkbox 5.
- **Spacing scale (px):** 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 18.
- **Shadows:** panel `-8px 0 30px rgba(20,23,31,.05)` · pill `0 10px 28px rgba(20,23,31,.3)` · popover `0 18px 46px rgba(20,23,31,.2)` · composer `0 24px 60px rgba(20,23,31,.3)` · toast `0 10px 30px rgba(20,23,31,.22)`.
- **Key dimensions:** docked panel **376px** wide (full height); popover **308px**; composer modal **436px**; on-page badge **min 22 × 22px**.

---

## Components

### 1. Docked Companion Panel
- **Container:** 376px wide, full viewport height, `#FFF`, left border `#ECEDF0`, shadow `--dio-shadow-panel`, `z-index:40`. Flex column: header (fixed) → scrolling body → (no footer — see note below).
- **Header:** brand row = 8×8px orange diamond (`#DD6234`, rotate 45°) + mono wordmark `document.io` (`#AEB3BD`, 11px) + minimize button (30×30, icon `#9AA0AE`, hover bg `#F4F5F6`). Below: the note title (16.5px/600, `#14171F`).
- **Controls row:** left = **Read / Annotate** segmented toggle; right (Read mode only) = **This page / All N** scope tabs.
- **Body:** vertical list of annotation cards, 4px gap, padded `4px 14px 18px`, scrolls.
- **NOTE:** an earlier build had a bottom "step 1/5" prev/next nav bar. It was **removed** on purpose — navigation is only via on-page badges + the card list. Do not re-add it.

### 2. Read / Annotate segmented control
- Track: `#F4F5F6`, radius 9px, 3px padding, 2px gap.
- Active segment: `#FFF`, `#14171F` text, shadow `0 1px 2px rgba(20,23,31,.12)`, height 30px, 12.5px/600.
- Idle segment: transparent, `#8A93A0` text.

### 3. Scope tabs ("This page" / "All 7")
- Plain text buttons. Active `#14171F`/600; idle `#AEB3BD`/500. `All` shows the total annotation count.

### 4. On-page annotation badge + highlight ring
Rendered as an overlay on the target element (host page must expose stable hooks — see State/Anchoring).
- **Badge:** absolutely positioned numbered pin, min 22×22px, radius 11px, 12px/600, `z-index:9`. Position offset per element (e.g. top/left corner).
  - *Idle:* `#FFF` bg, `#DD6234` text, 1.5px `#DD6234` border, shadow `0 1px 3px rgba(20,23,31,.16)`.
  - *Selected / flashing:* `#DD6234` bg, white text, 2px white border, shadow `0 3px 10px rgba(221,98,52,.5)`, scaled ~1.1.
  - *Flash on select:* `dio-pulse` 1.3s.
- **Ring:** inset box-shadow tracing the element, matching its radius. Idle `inset 0 0 0 1.5px rgba(221,98,52,.3)`; selected `inset 0 0 0 2.5px rgba(221,98,52,.9)` + `rgba(221,98,52,.05)` fill. `pointer-events:none`.
- **Author pick target (Annotate mode):** transparent hit-area over each element, `cursor:crosshair`, hover reveals `inset 0 0 0 2px #DD6234` + `rgba(221,98,52,.09)` wash.

### 5. Annotation card (list item) — three states
- **Collapsed (idle):** transparent bg/border. Row = number circle (24px, `#FFF`, accent text, 1.5px `rgba(221,98,52,.5)` border) + title (14px/600) + optional "other page" link glyph + chevron (`#C6CAD2`). One-line snippet (`#9AA0AE`, clamped) indented 36px.
- **Expanded (selected):** `#FFF` bg, 1px `#EDEEF1` border, radius 13px, shadow `0 3px 14px rgba(20,23,31,.06)`. Number circle filled accent/white. Shows a **context line** (target icon + the element's **CSS selector** in muted text — e.g. `#build-4210 button.promote`; page-scoped notes show `halyard.app/deployments`), the rendered markdown body (13.5px/1.65, `#3A414D`), then **Edit** / **Delete** text buttons.
- **Broken / stale:** dashed `#EAC7C3` border on `#FEF9F8`, number becomes a `!` in a `#FCEBEA` circle (`#C0392B`). Inline warning "This element isn't on the page anymore." + **Re-anchor** (`#C0392B`) and **Dismiss** (`#B79A93`) buttons.

### 6. In-context popover (Read mode)
- 308px, `#FFF`, 1px `#ECEDF0`, radius 15px, shadow `--dio-shadow-popover`, `dio-pop` in. Positioned next to the selected element, flipping above/below based on available space and clamped to avoid the docked panel.
- Header: accent number circle (24px) + title + close (×). Body: selector context line + markdown + Edit/Delete.

### 7. Composer modal (New / Edit note)
- 436px card, radius 18px, shadow `--dio-shadow-composer`, over a `rgba(20,23,31,.25)` + `blur(1.5px)` scrim. The scrim is right-padded 400px so the docked panel stays visible.
- **Anchor target block** (top): orange-tint `#FBF1EC` pill showing the **real CSS selector** in JetBrains Mono (`#9A5A34`) with a component/page glyph. *(This replaced an earlier natural-language "On the Deploy button" label, which a rule-based system can't actually produce — always surface the selector, or the page URL when "Whole page" is checked.)*
- Title input (16px/600, bottom border `#EDEEF1`, focus border `#DD6234`).
- Body textarea (14px/1.6). Optional Markdown format toolbar (H, B, i, list, quote, code) toggled by a **Format** button.
- Footer: **Whole page** checkbox (5px radius; checked = accent fill + white check → note scoped to the page/URL instead of an element) and a **Save** button (`#DD6234`, hover `#C9542A`, radius 11px).

### 8. Minimized pill
- Fixed bottom-right (`right:22px; bottom:22px`), `z-index:50`. Dark `#14171F`, radius 26px, 6px padding, shadow `--dio-shadow-pill`, `dio-pop` in.
- **Leading brand chip:** 26×26px `#DD6234` rounded square (radius 8px) containing a 9×9px white rotated-diamond. *(This replaced a wide `document.io` wordmark to keep the pill compact — brand glyph only.)*
- Count badge `rgba(255,255,255,.12)`, white. Divider. Mini **Read / Annotate** toggle (accent active pill). Expand button (circular, `rgba(255,255,255,.06)`).

### 9. Toast
- Fixed top-center, `dio-toast` in. Default dark `#14171F`/white with `#3FCF8E` dot (auto-dismiss ~2.6s). Warn variant `#FCEBEA` bg, `#B03024` text, 1px `#F1CFCB` border, `#C0392B` dot (persists until state change).

### 10. Empty state
- Centered, `dio-fade` in: 52px `#F7F8FA` rounded-square icon, "Nothing here yet" (15.5px/600), one-line explainer, and a dark **Add a note** CTA (`#14171F`, radius 11px).

---

## Interactions & Behavior
- **Modes:** `view` (Read) ↔ `edit` (Annotate). Annotate shows the pick banner + crosshair hit-areas over every anchorable element.
- **Select a note:** clicking a card or an on-page badge selects it → expands the card, flashes + rings the element (`dio-pulse`), and opens the popover beside it. Clicking the selected note again deselects. Popover repositions on scroll/resize (listeners on capture-phase `scroll` + `resize`).
- **Create:** in Annotate mode, click an element → composer opens pre-filled with that element's selector/URL/type. Save appends the note, returns to Read, selects + flashes it, toast "Note saved".
- **Edit / Delete:** from card or popover. Edit reuses the composer (title "Edit note"). Delete removes it, toast "Note deleted".
- **Whole-page notes:** `type:'Page'`. Anchored to the URL, not an element — no badge/ring/popover; context line shows the page path.
- **Stale + Re-anchor flow (important):**
  1. A note whose `selector` no longer matches becomes `broken:true` → renders as the stale card; entering the Stale state shows the persistent warn toast "1 note couldn't be placed on this page".
  2. Clicking **Re-anchor** enters a dedicated pick mode: switches to Annotate, shows a re-anchor banner ("Re-anchoring "<title>" — tap its new element on the page.") with a **Cancel** action, and toast "Pick the element this note should point to".
  3. Clicking any element re-points the note (new `selector`/`url`/`type`, clears `broken`), returns to Read, selects + flashes it, toast "Note re-anchored".
  4. **Dismiss** removes the stale note without re-anchoring.
- **Minimize / restore:** collapses the panel to the pill and back. Pill still shows page count and mode toggle.

## State Management
Per-instance state used by the prototype:
- `mode`: `'view' | 'edit'`
- `tab`: `'page' | 'all'` (scope filter)
- `min`: boolean (panel minimized → pill)
- `popupOpen`: boolean (composer open)
- `editingId`: id | null (composer in edit vs create)
- `reanchorId`: id | null (re-anchor pick mode active)
- `selectedId`: id | null (highlighted note)
- `flashKey`: element key | null (transient pulse, ~1.3s)
- `pop`: `{ key, x, y, place }` | null (popover position)
- `toast`: `{ text, tone: 'ok' | 'warn' }` | null
- `annotations[]`: `{ id, n, type:'Page'|'Component', elKey, selector, url, title, body(markdown), onPage:boolean, broken?:boolean }`

Derived: on-page-healthy list, page vs all filtering, per-element badge map, markdown → HTML.

### Anchoring model (the core engineering piece)
The prototype fakes anchoring by tagging demo elements with `data-dio="<key>"` and mapping keys → CSS selectors. In production you need a real strategy:
- On **create**, capture a robust locator for the clicked element (stable `id`/`data-*` if present, else a generated CSS/XPath path, ideally with a text/attribute fallback) plus the page URL.
- On **load**, resolve each note's locator against the live DOM. Matched → render badge/ring/popover at the element's `getBoundingClientRect()`. Unmatched → mark `broken` (stale).
- Reposition overlays on scroll/resize/layout changes.
- **Re-anchor** replaces a note's stored locator with a freshly captured one.

## Interactions — timing/easing
- Badge pulse `dio-pulse` 1.3s ease · popover/pill/composer entrance `dio-pop` 0.18–0.25s ease · empty state `dio-fade` 0.4s · toast `dio-toast` 0.3s · card hover `background/border-color .15s` · step dots `all .2s`.

## Markdown
Note bodies are Markdown. Supported inline: `**bold**`, `*italic*`, `` `code` ``, `[link](url)`. Block: `## heading`, `- list`, `> quote`, paragraphs. Render `code` in JetBrains Mono on `#F4F5F6` with `#C4571F` text; links in accent with a subtle underline. Sanitize on output.

## Assets
- **Fonts:** Google Fonts — Instrument Sans (400/500/600/700) + JetBrains Mono (400/500).
- **Icons:** all inline stroked SVG (Feather-style, `stroke-width` ~2). No raster assets. Swap for the codebase's existing icon set where equivalents exist (minimize, expand, close, target/crosshair, alert-triangle, edit, trash, chevrons, list, quote, code, format).
- The orange **diamond** brand glyph is the only bespoke mark — reproduce as a rotated square, no SVG file needed.

## Files
- `Companion v2.dc.html` — the current, canonical prototype (all states via the bottom-left Prototype switcher). **Build from this one.**
- `design-tokens.json` — machine-readable tokens.
- `design-tokens.css` — CSS custom properties + keyframes, ready to import.

> The project also contains `Companion.dc.html` and `Companion v2-print-*.dc.html` (older / print variants) — ignore them; `Companion v2.dc.html` supersedes both.
