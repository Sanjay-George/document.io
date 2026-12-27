# UI

## 🚀 Quick Start

#### 1. Install all dependencies 

```bash
cd ui
npm install
```

#### 2. Environment variables

Copy `.env.example` and create `.env` file and replace the values as necessary.

The API only accepts browser calls from the Hub by default. Allow the dev server too, in the `.env` at the repo root, then restart the API:

```bash
CORS_ORIGINS=http://localhost:3000,http://localhost:5173
```


#### 3. Start the server

```bash
npm run dev
```

### Development Mode

In development mode (as specified in .env file), a dummy website is loaded as the target. The dummy website is a component located at `ui/samples/SampleSite.tsx`
