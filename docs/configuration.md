# Configuration

The defaults work out of the box. To change one, edit the file, then run `make start` again (Windows: `npm run start`).

## Settings

| Setting | File | Default | What it is |
|---|---|---|---|
| `PORT` | `.env` | `5001` | API port |
| `CORS_ORIGINS` | `.env` | `http://localhost:3000,http://127.0.0.1:3000` | Hub addresses allowed to call the API |
| `MONGO_HOST`, `MONGO_PORT` | `.env` | `localhost`, `27017` | MongoDB address |
| `MONGO_DB` | `.env` | `documenter` | Database name |
| `MONGO_USER`, `MONGO_PASSWORD` | `.env` | `root`, `example` | MongoDB login |
| `NEXT_PUBLIC_API_URL` | `ui/.env` | `http://localhost:5001` | API address the Hub uses |
| `DOCIO_API` | Your agent's MCP config (`env`) | `http://localhost:5001` | API address your coding agent uses |

## Change the API port

| Where | Example |
|---|---|
| `.env` | `PORT=5002` |
| `docker-compose.yml`, `backend` | `"127.0.0.1:5002:5002"` |
| `ui/.env` | `NEXT_PUBLIC_API_URL=http://localhost:5002` |
| Companion: gear icon, **Connect to** | `http://localhost:5002` |
| Coding agent, if you use one | `DOCIO_API=http://localhost:5002` |

## Change the Hub port

| Where | Example |
|---|---|
| `docker-compose.yml`, `frontend` | `"127.0.0.1:4000:3000"` |
| `.env` | `CORS_ORIGINS=http://localhost:4000,http://127.0.0.1:4000` |
| `companion/extensions/manifest.json`, `hub.js` entry | Replace `3000` with `4000`, then reload the extension |

## Change the MongoDB password

Do this before the first start, because MongoDB only sets the password when it creates the database.

| Where | Example |
|---|---|
| `.env` | `MONGO_PASSWORD=secret` |
| `docker-compose.yml`, `mongo` | `MONGO_INITDB_ROOT_PASSWORD: secret` |

> Keep `127.0.0.1:` in front of the ports. There is no login, so without it anyone on your network can connect.
