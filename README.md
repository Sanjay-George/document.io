# Document.io

Annotate and document any website, right on the page. Right-click an element, write a Markdown note, and share it with your team.

<img width="1440" height="775" alt="Document.io Hub" src="https://github.com/user-attachments/assets/7c57177f-fc9f-48ad-8c85-777512b4b5d9" />

Annotations are added and viewed through the [companion](./companion) ([setup](./companion/README.md#-quick-start)).

## Quick start

Requires **Node.js 24+** and **Docker** (running).

```bash
git clone https://github.com/Sanjay-George/document.io.git
cd document.io
make dev        # Windows: npm run dev
```

Open http://localhost:3000. `Ctrl+C` stops the dev servers; `make stop` stops MongoDB.

`make dev` creates missing `.env` files, installs dependencies, starts MongoDB via Docker Compose, then runs the backend and UI.

## Configuration

- **Ports:** backend uses `PORT` in `.env` (default `5001`), UI uses `3000`. If you change `PORT`, update `NEXT_PUBLIC_API_URL` in `ui/.env`.
- **MongoDB:** `root` / `example`. To change it, edit `MONGO_INITDB_ROOT_PASSWORD` in `docker-compose.yml` and `MONGO_PASSWORD` in `.env`. Mongo Express runs at http://localhost:8081.
