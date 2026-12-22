# docio plugin

Claude Code plugin: an MCP server plus the `explain-on-app` skill.

1. Start document.io and load the extension (repo README, Quick start).
2. `cd plugin && npm install`
3. Load the plugin:
   - **VS Code:** type `/plugins` → **Marketplaces** → add the path to this repo → **Plugins** → install `docio`.
   - **CLI:** `claude --plugin-dir <path-to-document.io>/plugin`
4. In the app's repo, run `/docio:explain-on-app`.

The plugin loads in place, so `git pull` + `/reload-plugins` picks up changes. The MCP server calls `http://localhost:5001`; set `DOCIO_API` to change it.
