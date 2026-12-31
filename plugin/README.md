# Agent skills

## `code-to-notes`: start from the code

For workflows where you need to understand the product or user flows from the code. Your agent does the heavy lifting and uses document.io to leave notes on the app.

- **Understand a legacy flow:** "Explain `unknownMethodABC()` and its call flow as a tour on the app. Also mark the tables it uses"
- **Onboard a developer:** "Make a tour of the lead flow for the new hire!"
- **Optimize a page:** "For `AnalyticsDashboard`, write the queries used by each widget, so I can profile them later."

## `notes-to-code`: start from the app

Pin notes on your app, then ask your agent to check them by sharing the documentation ID. It addresses each note you specify.

- **Point and get code written:** pin "Also show the date when this was paid" on a card, and the agent makes the change in the code.
- **Ask about the logic:** pin "What's the business rule behind this discount?", and the agent answers from the code.

## Setup

Start document.io first ([Quick start](../README.md#quick-start)), then add the plugin:

- **Claude Code in VS Code:** type `/plugins`, add the path to this repo under **Marketplaces**, then install `docio` under **Plugins**
- **Claude Code CLI:** `claude --plugin-dir <path-to-document.io>/plugin`
- **Other agents:** step 5 of the [Quick start](../README.md#quick-start)
