# ⚓ How a note finds its element

> **TL;DR** — a note shows only where **exactly one** element fits what was stored when it was pinned. None or several: it isn't placed, and its card says so. Nothing is scored or guessed. Code: [`anchor.ts`](../companion/ui/src/utils/anchor.ts).

## 📌 Pinning — `pinElement(el)`
Stores as little as it takes to be the only fit, in `anchor.match`:

1. **Id.** A test id, or an id made only of words (`btnSave`, not `pv_id_4`), that only this element has. It decides alone.
2. **Name.** Otherwise: tag, label, `name` attribute and first two texts, in the same labelled section. No text at all: its markup.
3. **Surroundings.** Only when several elements share that: the first two texts of the nearest box that sets this one apart ("the row that starts with Max"). Still several: the whole text, then its numbers too.

A box often starts with the same words as its heading row. The search finds the innermost one, so a pinned box also stores how many levels above it sits (`levelsUp`).

Numbers count as `#` ("Issues 5" is still "Issues 20"), unless only a number sets the element apart ("Order 12" and "Order 13").

Nothing sets it apart, such as a menu that is on the page twice: `match` is `null`. The composer warns before saving and offers the nearest parent that can be found.

## 🔍 Finding — `findElement(target, anchor)`

| The note has | It shows on |
|---|---|
| `match` | the only element that fits it |
| `match: null` | nothing |
| no `match` (old notes, harness notes) | the only match of `target` with the described text and label; an id or test id decides alone |

If one element contains another that fits too, the inner one counts, then `levelsUp` leads to the pinned box. **Re-anchor** outlines the elements with the same name, else the one at the saved spot (`findCandidates`).

## 🤖 For the harness
The rest of `anchor` describes the element for `get_note`; it doesn't place notes that have a `match`. `anchorAsLastSeen` is the same description, saved again on each page load where the note is placed.

## 🔗 Which page
`findElement` searches the whole page and doesn't know its URL. `pageMatches` in [`helpers.ts`](../companion/ui/src/companion/helpers.ts) decides first whether a note belongs to the page. Keep the two apart.

| Pattern | Matches |
|---|---|
| none | the exact path; a trailing slash, the query and `#section` are ignored |
| `/en/report/*` | any value in that one segment |
| `/docs/**` | `/docs` and anything below it |
| `/*?tab=repositories` | any top-level page, only on that tab |

`#/orders` and `#!/orders` are part of the path. Notes stored without a route match every route of their page.

## ⚠️ Known limits
- Lost until re-anchored: a renamed button or row, and a "Save" while an unlabelled dialog with another "Save" is open.
- Wrong element: an unlabelled tab replaced by one with the same button.
- One box too far in or out: a wrapper added or removed between a pinned box and its heading row.
