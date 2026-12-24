# document.io

Leave notes on any website, pinned to the element they're about.

![The companion: reading notes pinned to a GitHub page, then adding a new one](docs/assets/companion-demo.gif)

## How it works

- **Read**: numbered badges mark the notes on a page. Pick one in the side panel to jump to its element.
- **Annotate**: switch to Annotate, click any element and write a Markdown note.
- **Organize**: the Hub groups notes into projects and docs. Open a doc from the Hub to bring up the companion on its page.

## Quick start

Requires **Node.js 24+** and **Docker** (running).

1. **Start the Hub and API**

   ```bash
   git clone https://github.com/Sanjay-George/document.io.git
   cd document.io
   make setup      # Windows: npm run setup
   make dev        # Windows: npm run dev
   ```

   `make setup` creates the `.env` files and installs dependencies in every package. Rerun it whenever dependencies change.

2. **Build the companion** (Chrome or Edge), in a second terminal:

   ```bash
   make companion  # Windows: npm run companion
   ```

   Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and select `companion/extensions`. After each rebuild, reload extension.

3. **Annotate a page**: open http://localhost:3000, create a project, add a documentation with the page URL, then click **Open**.

`Ctrl+C` stops the dev servers and `make stop` stops MongoDB. To change ports or credentials, see [Configuration](docs/configuration.md).

## Known limitations and risks

- **Page text is stored locally.** Each note keeps up to 60 characters of the text on either side of its element, so a note on a table row stores that row's data (names, order numbers) in your local database.
- **No notes inside iframes.** A note on framed content can only ring the whole frame.
