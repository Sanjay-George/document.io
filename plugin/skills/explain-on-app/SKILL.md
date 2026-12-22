---
name: explain-on-app
description: Explain a method or class as a numbered tour of notes pinned on the running web app, using document.io. Use when the user asks to explain code "on the app", "on the website" or "as a tour", or runs /docio:explain-on-app.
---

# Explain code on the app

Turn a piece of code into a numbered tour on the live app: each step is a note pinned on the element the user sees, explaining what the code does there.

## Steps

1. **Pick the code.** Use the method or class the user selected in the editor, or the one they named. If neither, ask.
2. **Ask for the app URL** of the page where the flow starts, e.g. `http://localhost:8080/orders`. Ask every time; never guess it.
3. **Trace the flow** from that code to what the user sees: the pages it touches and, on each, the elements that trigger it or show its result. Follow the code (routes, templates, handlers, API calls, queries); don't assume a framework.
4. **Plan 3–10 steps** in the order a user meets them. One step per element or page that matters.
5. **Create the tour** with `create_tour` (`repo` = the repo folder's name).
6. **Add each step** with `create_note`, in order:
   - `page`: the path as it appears in the browser, without origin or query.
   - `element`: describe it **as rendered**, not as written in source. `tag`, and the visible `text`, plus any `id`, `ariaLabel`, `role` and stable attributes (`data-testid`, `name`, `placeholder`, `href`) you can see the code render. Give `selector` only when it's stable in the rendered HTML (an id or test id). Skip generated or styling class names. Omit `element` for a note about the whole page.
   - `title`: what happens at this step, in a few words.
   - `body`: short Markdown. What the code does here, and the data behind it (endpoint, table, query, rule). Name functions in backticks.
   - `source`: absolute path of the file and the line where this step's code starts.
7. **Hand over** the tour's `openUrl` and the step titles in one short list. Say that notes the companion can't place show as broken in its panel, where one click re-pins them.

## Rules

- Only describe what the code shows. If a step's element is unclear, use a page note and say so in its body.
- Don't open or drive a browser; the tour is built from code alone.
