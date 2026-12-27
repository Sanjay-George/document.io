---
name: notes-to-code
description: Act on the user's document.io notes and replies on a live web app, then reply on each note with what was done. Use when the user asks to check, read, handle or address their notes (on a page, a tour or one note), or runs /docio:notes-to-code.
---

# Notes to code

The user pins notes on their app, asking for changes or questions. Act on each one, then answer it on the note, where the user reads it.

## Steps

1. **Ask which documentation**, unless the user gave its id or link (`documentation-id=…` in the URL): "Which documentation should I work on? Paste its id or link."
2. **Ask which notes**, unless the user named them. From `list_notes`, keep the ones waiting for your reply: not resolved, and with no replies or the last one by the user (`lastReplyBy: "you"`). Offer, as a multi-select question if you can: all of them (with the count), the first three as `<step>. <title>`, or other (step numbers or a page). If only one is waiting, start on it; if none, say so and stop.
3. **Read each one** with `get_note`: its body, its replies (the latest is what to act on), its page, element and source.
4. **Act on it.** Make the change in the code, or work out the answer. If it's unclear, don't guess: ask one question instead.
5. **Reply on every note you acted on** with `reply`, before moving to the next: what you changed (files, in a sentence or two), the answer, or your question. Keep it short; the user reads it on the page. Reply once the work is done, not when it's only proposed. Before that, reply only to ask a question.
6. **Hand over** one line per note in chat: its title and what you did.

## Rules

- Always reply on the note, not only in chat.
- Never resolve a note; only the user does.
- Leave the other notes alone: resolved ones, and ones where your reply is the last.
