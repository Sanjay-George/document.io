# 🗺️ Roadmap — notes close to the source

> **TL;DR** — document.io is a note-taking app whose notes live on the web pages they are about. **Phase 1** makes notes richer (images, files, voice). **Phase 2** tries handing notes to a coding agent (Claude Code, Codex) over MCP, so the app gains agent power without building its own harness. KISS / YAGNI.

**Fixed rules**
- **Companion loads only from the Hub** (`?documentation-id`). No auto-loading by domain: everyday browsing stays quiet.
- **Projects and documentations stay visible.** The user arranges notes there; removal is a later call.

---

## 📎 Phase 1 — richer notes (build now)

**Status:** next up.

### 😖 Today

```mermaid
flowchart LR
    hub["Hub → Open"] --> page["Page with companion"] --> composer["Composer<br/>textarea only"] --> db[("annotations<br/>text")]
    upload["Hub 'Upload assets'<br/>🚫 stub: console.log only"]
```

### 🎯 Target

```mermaid
flowchart LR
    subgraph write["Write"]
        composer["Composer<br/>text · pick file · paste image · 🎙 record"] -->|"POST /media<br/>base64 JSON via extension proxy"| media
    end
    media[("Mongo GridFS")]
    subgraph read["Read"]
        media -->|"GET /media/:id"| card["Note card / popover<br/>image · audio player · link"]
    end
    composer -->|"attachments: ids"| ann[("annotation")]
```

### 🥊 Decisions

| | **Option A** | **Option B** | Pick |
|---|---|---|---|
| Where media lives | S3 / local disk | **Mongo GridFS** (in the `mongodb` driver) | 👉 B — no new infra or dependency |
| Transfer | Multipart + `<img src=localhost>` | **Base64 in JSON via the extension proxy** | 👉 B — page↔extension messages are JSON-only; host CSP and Chrome local-network rules block direct localhost loads |
| Shape | Embedded in Markdown body | **`attachments` field** | 👉 B — fits audio/files, body stays plain text |
| Audio | Upload only | **Record in page (`MediaRecorder`)**, upload as fallback | 👉 B — mic prompt names the host site; some sites block the mic |

### 🔧 What we touch

- ✨ `libs/controllers/media.ts` — `POST /media {name, contentType, base64} → {id}`, `GET /media/:id → {contentType, base64}`. 20 MB JSON limit on this route only.
- ✏️ `libs/models/annotation.ts` + DB update allowlist — `attachments?: {id, name, contentType, size}[]`; valid with text **or** attachments.
- ✏️ `companion/ui/src/companion/Composer.tsx` — pick, paste, record; upload on add, show chips.
- ✨ `companion/ui/src/companion/Attachments.tsx` + story — thumbnails, `<audio controls>`, download link; via `useMedia(id)`.
- ✏️ `types.ts`, `adapter.ts` — pass `attachments` through.

**Not in Phase 1:** proxy lockdown (#11, #15 — see [security-hardening.md](security-hardening.md)), orphaned-media cleanup, Hub changes, export, auth. Strict-CSP sites may block `data:` media → fall back to a filename link.

### ✅ Done when

- [ ] Hub link with `?documentation-id` behaves exactly as today.
- [ ] Pasted screenshot shows as a thumbnail in the card and popover.
- [ ] A 10 s voice note plays back after reload.
- [ ] `cd companion/ui && npm test` passes; new tests in `tests/`, new components have stories.

---

## 🤖 Phase 2 — try the MCP route (draft, not agreed)

**Status:** open points below get settled before anything is built.

```mermaid
flowchart LR
    note["📌 Note on element<br/>(companion)"] --> be[("backend")]
    mcp["MCP server<br/>list_open_notes · get_note · reply_to_note"] --> be
    agent["Claude Code / Codex"] --> mcp
    agent -.edits code.-> repo["repo"]
    be -->|"reply + resolved"| note
```

- **Note status + replies** — `status: open | resolved`, `replies[]`, shown under the note.
- **MCP server** (`mcp/`, ~150 lines over the REST API) — works with any MCP-capable agent; no harness of our own.
- **More element context at capture** — trimmed `outerHTML` next to Phase 1 screenshots.

### Example flows

| Flow | Loop | Verdict |
|---|---|---|
| 1. Product owner + Codex | Notes on a running site → runs Codex locally → fixes land | ✅ Same build as flow 2. Two machines would need a shared backend — out of scope |
| 2. Developer + Claude Code | Notes on `localhost` → agent fixes them; notes follow to staging (relative URLs) | ⭐ Strongest; testable on this repo |
| 3. Developer reading MS Learn | Questions while reading → agent answers next to the paragraph | ⚠️ Browser AI panels already do this; only persistence differs |

### Why it might work
- **Context, not capability, limits agents.** A note pinned to an element carries what screenshots lose. We own that layer; agent improvements are free.
- **Notes persist, chats don't.** Ideas pile up over days and go to the agent in one batch.
- **The resolver re-finds the element after the agent's change** — verify the fix where you asked.

### Open points to settle first
1. **Agents can increasingly see the page themselves** — the moat is the user's attention kept on the page, not context passing.
2. **Two jobs** — personal notes (retrieval) vs agent work (status, batching); the pitch leads with one.
3. **Ideating close to the source vs Hub-only loading** — a note needs project + documentation + Open first.
4. **Rendered page ≠ source** — generated class names may not grep; text, test ids and routes usually do. Untested.
5. **Setup cost** — Docker + Mongo + extension + MCP config.

### How we'd test it
- [ ] ~15 real notes on the Hub at `localhost:3000`; Claude Code fixes them over MCP.
- [ ] Fixed without extra explanation? Faster than pasting screenshots?
- [ ] Same task with an agent that drives the browser itself — if equal, the value is only persistence.
- [ ] Count captures the Hub-only flow blocked.
