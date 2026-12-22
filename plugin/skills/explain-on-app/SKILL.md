---
name: explain-on-app
description: Explain a method or class as a numbered tour of notes pinned on the running web app, using document.io. Use when the user asks to explain code "on the app", "on the website" or "as a tour", or runs /docio:explain-on-app.
---

# Explain code on the app

Turn a piece of code into a numbered tour on the live app: each step is a note pinned on the element the user sees, explaining what the code does there.

## Steps

1. **Pick the code.** Use the method or class the user selected in the editor, or the one they named. If neither, ask.
2. **Ask for the app URL** of the page where the flow starts, e.g. `http://localhost:8080/orders` or `http://localhost:8080/#/orders`. Ask every time; never guess it.
3. **Trace the flow** from that code to what the user sees: the pages it touches and, on each, the elements that trigger it or show its result. Follow the code (routes, templates, handlers, API calls, queries); don't assume a framework.
4. **Plan 3–10 steps** in the order a user meets them, **at most 3 per page**. Fold smaller points into a nearby step's body.
   - **Walk the user between pages.** Whenever the flow moves to another page, the last step on the current page is a navigation step, pinned on the link, button or menu item that leads there. Title it `Go to <page name>`; in the body, say what to click and what the next page shows. This includes the start: if the flow begins deeper than the app URL, the first steps lead the user there. Navigation steps count toward the 3 per page.
5. **Create the tour** with `create_tour` (`repo` = the repo folder's name).
6. **Add each step** with `create_note`, in order:
   - `page`: the path as it appears in the browser, without origin or query, including a hash route (`/#/orders`; the root of a hash-routed app is `/#/`, not `/`). Write `*` for a segment that varies, such as an id (`/#/scenarios/*/plan`), never `:id`.
   - `element`: a **stable** element (see Rules), described **as rendered**, not as written in source. `tag`, and the visible `text`, plus any `id`, `ariaLabel`, `role` and stable attributes (`data-testid`, `name`, `placeholder`, `href`) you can see the code render. Give `selector` only when it's stable in the rendered HTML (an id or test id). Skip generated or styling class names.
   - `title`: what happens at this step, in a few words.
   - `body`: short Markdown. What the code does here, and the data behind it (endpoint, table, query, rule). Name functions in backticks.
   - `source`: absolute path of the file and the line where this step's code starts.
7. **Hand over** the tour's `openUrl` and the step titles in one short list. Say that notes the companion can't place show as broken in its panel, where one click re-pins them.

## Rules

- **Pin to stable elements only:** ones on screen whenever the page is in its normal, idle state. Headings, nav items, tabs, form fields and labels, primary buttons, table headers, panel titles.
- **`text` must be static:** text written in the code (a label, heading, button caption) that the element's whole visible text starts with. Elements whose text comes from data (cards, list items, table rows) can't be matched by text: pin to a static element next to them, such as the list's heading, and say in the body what to click.
- **Never pin to state-only elements:** loading or progress text, spinners, toasts, status icons, error or empty-state messages, or controls that appear only during a state (such as Stop while a job runs). For a step about such a state, pin it to the stable element nearest to where that state appears, such as the button that starts it or the panel's heading, and describe the state in the body.
- Only describe what the code shows. If no stable element fits a step, fold the step into a neighbour's body.
- Don't open or drive a browser; the tour is built from code alone.
