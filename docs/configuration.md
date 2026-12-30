# Configuration

`make start` (Windows: `npm run start`) and `make dev` create `.env` and `ui/.env` from their `.env.example` files if they don't exist yet. Edit those files to change the defaults.

`make start` copies the settings into the Docker images, so run it again after each change. If you change the Hub or API port, also update `ports` in `docker-compose.yml`, and keep the `127.0.0.1:` in front: without it, anyone on your network can connect.

## Ports

| Service | Default | Change it in |
|---|---|---|
| Hub (UI) | `3000` | Next.js default |
| API | `5001` | `PORT` in `.env` |
| MongoDB | `27017` | `docker-compose.yml` and `MONGO_PORT` in `.env` |

**If you change the Hub port**, add the new address to:

- **API**: `CORS_ORIGINS` in `.env`.
- **Companion**: the `hub.js` entry in `companion/extensions/manifest.json`, then reload the extension. Without it, the Hub says the companion isn't installed.

**If you change the API port**, point both clients at the new one:

- **Hub**: set `NEXT_PUBLIC_API_URL` in `ui/.env`.
- **Companion**: click the extension icon to open the companion, then the gear, and update **Connect to**.

## MongoDB credentials

The defaults are `root` / `example`. To change the password, update both:

| File | Key |
|---|---|
| `docker-compose.yml` | `MONGO_INITDB_ROOT_PASSWORD` |
| `.env` | `MONGO_PASSWORD` |

To browse the database, connect [MongoDB Compass](https://www.mongodb.com/products/tools/compass) to `mongodb://root:example@localhost:27017`.

## Environment variables

### `.env` (API)

| Key | Default | Purpose |
|---|---|---|
| `PORT` | `5001` | API port |
| `LISTEN_HOST` | `127.0.0.1` | Address the API listens on. The Docker image sets its own |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Sites that may call the API from a browser, comma-separated: the Hub, and the companion's dev server if you use it |
| `MONGO_HOST` / `MONGO_PORT` | `localhost` / `27017` | MongoDB address |
| `MONGO_DB` | `documenter` | Database name |
| `MONGO_USER` / `MONGO_PASSWORD` | `root` / `example` | MongoDB credentials |

### `ui/.env` (Hub)

| Key | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:5001` | API the Hub talks to |
