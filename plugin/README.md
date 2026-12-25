# docio plugin

Claude Code plugin: an MCP server plus two skills:

- `code-to-app`: explains a method or class as a numbered tour on the app.
- `address-notes`: acts on your notes and replies on each one.

1. Start document.io and load the extension (repo README, Quick start).
2. `cd plugin && npm install`
3. Load the plugin:
   - **VS Code:** type `/plugins` → **Marketplaces** → add the path to this repo → **Plugins** → install `docio`.
   - **CLI:** `claude --plugin-dir <path-to-document.io>/plugin`
4. In the app's repo, run `/docio:code-to-app` or `/docio:address-notes`.

The plugin loads in place, so `git pull` + `/reload-plugins` picks up changes. The MCP server calls `http://localhost:5001`; set `DOCIO_API` to change it.
