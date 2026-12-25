---
name: address-notes
description: Act on the user's document.io notes and replies on a live web app, then reply on each note with what was done. Use when the user asks to check, read, handle or address their notes (on a page, a tour or one note), or runs /docio:address-notes.
---

# Address notes

The user pins notes on their app, asking for changes or questions. Act on each one, then answer it on the note, where the user reads it.

## Steps

1. **Find the tour.** Take its id from the link the user gives (`documentation-id=…` in the URL) or the id they name. If neither, ask.
2. **Pick the notes waiting on the user's word.** `list_notes`, then keep the ones not resolved, with no replies or `lastReplyBy` `you`. If the user named a page or a note, keep only those.
3. **Read each one** with `get_note`: its body, its replies (the latest is what to act on), its page, element and source.
4. **Act on it.** Make the change in the code, or work out the answer. If it's unclear, don't guess: ask one question instead.
5. **Reply on every note you acted on** with `reply`, before moving to the next: what you changed (files, in a sentence or two), the answer, or your question. Keep it short; the user reads it on the page.
6. **Hand over** one line per note in chat: its title and what you did.

## Rules

- Always reply on the note, not only in chat.
- Never resolve a note; only the user does.
- Leave the other notes alone: resolved ones, and ones where your reply is the last.
