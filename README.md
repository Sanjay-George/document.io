# document.io

[![Security Audit](https://github.com/Sanjay-George/document.io/actions/workflows/security-audit.yml/badge.svg?branch=develop)](https://github.com/Sanjay-George/document.io/actions/workflows/security-audit.yml)
[![CodeQL](https://github.com/Sanjay-George/document.io/actions/workflows/github-code-scanning/codeql/badge.svg?branch=develop)](https://github.com/Sanjay-George/document.io/actions/workflows/github-code-scanning/codeql)
[![Tests](https://github.com/Sanjay-George/document.io/actions/workflows/test.yml/badge.svg?branch=develop)](https://github.com/Sanjay-George/document.io/actions/workflows/test.yml)

Notes on any website, pinned to the element they're about, written by you or your coding agent.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/agent-tour.png">
  <img src="docs/assets/agent-tour.gif" alt="document.io shows three numbered notes on a running shop, written by a coding agent asked to explain the refundOrder method. Each note sits next to the element it explains and shows its source line; Next leads from the order page to the stock page.">
</picture>

## How it works

- **Organize**: in the Hub, create a project and add a doc for the page you want to annotate. Open it from there, or click the extension icon on any page and pick a doc for that site.
- **Annotate**: switch to Annotate, click any element and write a Markdown note.
- **Read**: numbered badges mark the notes on a page. Pick one in the side panel to jump to its element.
- **Work with your agent**: ask it to explain code as a tour on the running app, or to act on your notes and reply on each one.

```mermaid
flowchart TB
  companion["Companion<br/>(browser extension)"] -->|notes on the page| api[API]
  hub["Hub<br/>(web app)"] -->|projects and docs| api
  agent[Coding agent] -->|MCP server| api
  api --> db[(DB)]
```

The Hub, API and database all run on your machine.

## Quick start

You need **Git**, **Node.js 24+**, **Docker** (running) and **Chrome or Edge**.

1. **Start the Hub and API**

   ```bash
   git clone https://github.com/Sanjay-George/document.io.git
   cd document.io
   make start      # Windows: npm run start
   ```

   The first start can take a few minutes. It's ready when http://localhost:3000 opens.

2. **Build the companion**, the browser extension

   ```bash
   make companion  # Windows: npm run companion
   ```

   Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and select `companion/extensions`. Reload any tab that was already open before you use the companion on it.

3. **Load the demos** (optional)

   ```bash
   make seed       # Windows: npm run seed
   ```

   This adds a **document.io demo** project to the Hub, with example notes on this GitHub page and a tour of the Hub itself. Click **Open** on either one.

4. **Pin your first note**

   - In the Hub (http://localhost:3000), click **New project**, then **Add documentation** with the address of the page you want to annotate.
   - Click **Open**. The page opens with the companion panel.
   - Switch to **Annotate**, click an element, write a note and save it.

5. **Connect your agent** (optional, but recommended!)

   Connect document.io to your agent with MCP to improve your workflows. There are [a few skills available today](plugin/README.md), with more coming.

   - **Claude Code**: [install the plugin](plugin/README.md#setup)
   - **Other agents**: add the MCP server to your agent's config, then copy the folders in `plugin/skills` to where it keeps its skills. Many agents use this format:

     ```json
     {
       "mcpServers": {
         "docio": {
           "command": "node",
           "args": ["/path/to/document.io/plugin/mcp/server.mjs"]
         }
       }
     }
     ```

To change ports or credentials, see [Configuration](docs/configuration.md).

## Known limitations and risks

- **No login.** It's built for one person: the API and database only accept connections from your own machine.
- **Scripts on a site can change its notes.** Any script running on a page you annotate can read, edit and delete the notes you keep for that site. It can't reach the notes of other sites.
- **Page text is stored locally.** Each note keeps up to 120 characters of its element's text, up to 60 on either side, and some from the box around it. So a note on a table row stores that row's data (names, order numbers) in your local database. An agent that reads the note sees that text too.
- **Pinning is still a bit fragile.** Notes survive small design changes, but after a major redesign you may need to re-anchor some of them.
- **Limited element support:**

  - Images, videos and canvas apps (such as Figma) can't be pinned.
  - Iframes: nothing inside them can be pinned.
  - Web components: only the whole component can be pinned, not its parts.

## Contributing

Bug reports and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).
