import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const MANIFEST_URL = new URL("../manifest.json", import.meta.url);
const HUB_SCRIPT = "hub.js";
const HUB_PAGES = ["http://localhost:3000/*", "http://127.0.0.1:3000/*"];
const BEFORE_PAGE_LOADS = "document_start";
const INSTALLED_MARKER = { docioCompanion: "installed" };

afterEach(() => {
    delete globalThis.document;
});

describe("hub.js", () => {
    it("marks the page as having the companion installed", async () => {
        const dataset = {};
        globalThis.document = { documentElement: { dataset } };

        await import("../hub.js");

        assert.deepEqual(dataset, INSTALLED_MARKER);
    });

    it("runs only on the Hub's pages", async () => {
        const manifest = JSON.parse(await readFile(MANIFEST_URL, "utf8"));

        const entries = manifest.content_scripts.filter(({ js }) => js.includes(HUB_SCRIPT));

        assert.deepEqual(entries.flatMap(({ matches }) => matches), HUB_PAGES);
    });

    it("runs before the Hub loads", async () => {
        const manifest = JSON.parse(await readFile(MANIFEST_URL, "utf8"));

        const entry = manifest.content_scripts.find(({ js }) => js.includes(HUB_SCRIPT));

        assert.equal(entry.run_at, BEFORE_PAGE_LOADS);
    });
});
