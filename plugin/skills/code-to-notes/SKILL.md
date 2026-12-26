---
name: code-to-notes
description: Turn a method or class into notes pinned on the running web app, using document.io: a numbered tour for a flow, or one note per element. Use when the user asks to explain code "on the app", "on the website" or "as a tour", to note something on each element (such as the query behind each widget), or runs /docio:code-to-notes.
---

# Code to notes

Turn a piece of code into notes on the live app, usually a numbered tour: each step is a note pinned on the element the user sees, explaining what the code does there.

## Steps

1. **Pick the code.** Use the method or class the user selected in the editor, or the one they named. If neither, ask.
2. **Ask for the app URL** of the page where the flow starts, as the address bar shows it once the page has loaded (after any redirects), e.g. `http://localhost:8080/en/orders` or `http://localhost:8080/#/orders`. Ask every time; never guess it.
3. **Trace the flow** from that code to what the user sees: the pages it touches and, on each, the elements that trigger it or show its result. Follow the code (routes, templates, handlers, API calls, queries); don't assume a framework.
4. **Plan the steps as a first-time user would walk them.** Picture someone who has never used the app and isn't technical: what do they need to see and click, in order, to follow this flow from the app URL? Add every step they need and nothing more, up to 20. When the flow moves to another page, add a `Go to <page>` step on the link or button that leads there. If the user asks about each element rather than a flow (such as the query behind each widget), write one note per element, without `Go to` steps.
5. **Create the tour** with `create_tour` (`repo` = the repo folder's name).
6. **Add each step** with `create_note`, in order:
   - `page`: the path as it appears in the browser, without origin or query, including a hash route (`/#/orders`; the root of a hash-routed app is `/#/`, not `/`). Write `*` for a segment that varies, such as an id (`/#/scenarios/*/plan`), never `:id`. Keep prefixes the app adds outside its route definitions, such as a locale (`/en/orders`), the way the app URL shows them.
   - `element`: a **stable** element (see Rules), described **as rendered**, not as written in source. `tag`, and the visible `text`, plus any `id`, `ariaLabel`, `role` and stable attributes (`data-testid`, `name`, `placeholder`, `href`) you can see the code render. Give `selector` only when it's stable in the rendered HTML (an id or test id). Skip generated or styling class names.
   - `title`: what happens here, in a few plain words.
   - `body`: one to three short sentences, written the way a person explains it at their desk, readable in under 30 seconds. Say what the user does and what happens; add a code detail (a function, endpoint or table) only when it's the point of the step. The source link already points to the code.
   - `source`: absolute path of the file and the line where this step's code starts.
7. **Hand over** the tour's `openUrl` and the step titles in one short list. Say that notes the companion can't place show as broken in its panel, where one click re-pins them.

## Rules

- **Pin to stable elements only:** ones on screen whenever the page is in its normal, idle state. Headings, nav items, tabs, form fields and labels, primary buttons, table headers, panel titles.
- **`text` must be static:** text written in the code (a label, heading, button caption) that is the element's whole visible text (numbers may differ). Elements whose text comes from data (cards, list items, table rows) can't be matched by text: pin to a static element next to them, such as the list's heading, and say in the body what to click.
- **Never pin to state-only elements:** loading or progress text, spinners, toasts, status icons, error or empty-state messages, or controls that appear only during a state (such as Stop while a job runs). For a step about such a state, pin it to the stable element nearest to where that state appears, such as the button that starts it or the panel's heading, and describe the state in the body.
- Only describe what the code shows. If no stable element fits a step, fold the step into a neighbour's body.
- Don't open or drive a browser; the tour is built from code alone.
