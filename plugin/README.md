# docio plugin

Claude Code plugin: an MCP server plus the `explain-on-app` skill.

1. Start document.io and load the extension (repo README, Quick start).
2. `cd plugin && npm install`
3. In the app's repo: `claude --plugin-dir <path-to-document.io>/plugin`, then run `/docio:explain-on-app`.

The MCP server calls the API at `http://localhost:5001`; set `DOCIO_API` to change it.
