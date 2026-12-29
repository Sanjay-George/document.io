import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import { promisify } from "node:util";
import express from "express";

const PROJECT_ID = "507f1f77bcf86cd799439011";
const PROJECT_TITLE = "document.io demo";
const demos = readdirSync("seeds").map((file) => JSON.parse(readFileSync(`seeds/${file}`, "utf8")));
let server;

afterEach(() => server?.close());

/** Stub API holding `projects` and `documentations`; returns its port and the paths posted to. */
async function startApi({ projects, documentations }) {
    const posted = [];
    const app = express().use(express.json());
    app.get("/projects", (_, res) => res.json(projects));
    app.get("/projects/:id/documentations", (_, res) => res.json(documentations));
    app.post("/projects", (req, res) => { posted.push(req.path); res.json(PROJECT_ID); });
    // Like the real API, import answers with the bare id, not JSON.
    app.post("/projects/:id/import", (req, res) => { posted.push(req.path); res.send(PROJECT_ID); });
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    return { port: server.address().port, posted };
}

/** A port nothing listens on: the stub API's, once it has stopped. */
async function getClosedPort() {
    const { port } = await startApi({ projects: [], documentations: [] });
    await new Promise((resolve) => server.close(resolve));
    return port;
}

const runSeed = (port) => promisify(execFile)("node", ["scripts/seed.mjs"], { env: { ...process.env, PORT: port } });

test("seed: creates the project and imports every demo into an empty Hub", async () => {
    const { port, posted } = await startApi({ projects: [], documentations: [] });

    await runSeed(port);

    assert.deepEqual(posted, ["/projects", ...demos.map(() => `/projects/${PROJECT_ID}/import`)]);
});

test("seed: adds nothing when the demos are already there", async () => {
    const { port, posted } = await startApi({
        projects: [{ _id: PROJECT_ID, title: PROJECT_TITLE }],
        documentations: demos.map((demo) => demo.documentation),
    });

    await runSeed(port);

    assert.deepEqual(posted, []);
});

test("seed: exits with an error when the API is down", async () => {
    const port = await getClosedPort();

    const run = runSeed(port);

    await assert.rejects(run, { code: 1, stderr: /ECONNREFUSED/ });
});
