import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import "../messages.js"; // populates globalThis.DOCIO_MESSAGES

/** Runs the real background.js against a stubbed chrome and API, to check each request goes through the site check. */

const { RUNTIME_REQUEST } = globalThis.DOCIO_MESSAGES;

const OWN_SITE = "https://shop.example";
const OWN_DOCUMENTATION_ID = "own-documentation";
const OWN_NOTES_PATH = `/documentations/${OWN_DOCUMENTATION_ID}/annotations`;
const OWN_NOTES = [{ id: "own-note" }];

const OTHER_SITE = "https://crm.example";
const OTHER_DOCUMENTATION_ID = "other-documentation";
const OTHER_NOTES_PATH = `/documentations/${OTHER_DOCUMENTATION_ID}/annotations`;
const OTHER_NOTES = [{ id: "other-note" }];

const API_DATA = new Map([
    [`/documentations/${OWN_DOCUMENTATION_ID}`, { url: OWN_SITE }],
    [OWN_NOTES_PATH, OWN_NOTES],
    [`/documentations/${OTHER_DOCUMENTATION_ID}`, { url: OTHER_SITE }],
    [OTHER_NOTES_PATH, OTHER_NOTES],
]);
const REFUSED_RESPONSE = { ok: false, error: "This documentation belongs to another site" };
const PAGE = { origin: OWN_SITE, tab: { id: 1, url: `${OWN_SITE}/orders` } };

const sessionStorage = new Map();
const apiRequestPaths = [];
let receiveRequest;
let receiveNavigation;

const ignoredEvent = { addListener() {} };
globalThis.chrome = {
    action: { onClicked: ignoredEvent },
    runtime: { onInstalled: ignoredEvent, onMessage: { addListener(listener) { receiveRequest = listener; } } },
    storage: {
        local: { get: async () => ({}) },
        session: {
            get: async (key) => ({ [key]: sessionStorage.get(key) }),
            set: async (items) => Object.entries(items).forEach(([key, value]) => sessionStorage.set(key, value)),
        },
    },
    tabs: { onRemoved: ignoredEvent },
    webNavigation: {
        onBeforeNavigate: ignoredEvent,
        onCommitted: { addListener(listener) { receiveNavigation = listener; } },
        onHistoryStateUpdated: ignoredEvent,
    },
};
await import("../background.js");

beforeEach(() => {
    mock.method(console, "debug", () => {});
    mock.method(globalThis, "fetch", async (url) => {
        const { pathname } = new URL(url);
        apiRequestPaths.push(pathname);
        return Response.json(API_DATA.get(pathname));
    });
});

afterEach(() => {
    mock.restoreAll();
    sessionStorage.clear();
    apiRequestPaths.length = 0;
});

const sendRequest = (request) => new Promise((resolve) => receiveRequest(request, PAGE, resolve));

const openPageWithDocumentation = (documentationId) => receiveNavigation({
    frameType: "outermost_frame",
    tabId: PAGE.tab.id,
    url: `${PAGE.tab.url}?documentation-id=${documentationId}`,
});

describe("fetchData", () => {
    it("returns the notes of the page's own site", async () => {
        const ownNotesRequest = { type: RUNTIME_REQUEST.fetchData, url: OWN_NOTES_PATH };

        const response = await sendRequest(ownNotesRequest);

        assert.deepEqual(response, { ok: true, data: OWN_NOTES });
    });

    it("refuses a request for another site's notes, and never sends it to the API", async () => {
        const otherNotesRequest = { type: RUNTIME_REQUEST.fetchData, url: OTHER_NOTES_PATH };

        const response = await sendRequest(otherNotesRequest);

        assert.deepEqual(response, REFUSED_RESPONSE);
        assert.equal(apiRequestPaths.includes(OTHER_NOTES_PATH), false);
    });
});

describe("setDocumentationId", () => {
    it("stores a documentation of the page's own site for the tab", async () => {
        const pickOwnRequest = { type: RUNTIME_REQUEST.setDocumentationId, documentationId: OWN_DOCUMENTATION_ID };

        const response = await sendRequest(pickOwnRequest);

        assert.deepEqual(response, { ok: true });
        assert.deepEqual([...sessionStorage.values()], [OWN_DOCUMENTATION_ID]);
    });

    it("refuses another site's documentation, and stores nothing", async () => {
        const pickOtherRequest = { type: RUNTIME_REQUEST.setDocumentationId, documentationId: OTHER_DOCUMENTATION_ID };

        const response = await sendRequest(pickOtherRequest);

        assert.deepEqual(response, REFUSED_RESPONSE);
        assert.equal(sessionStorage.size, 0);
    });
});

describe("getCurrentDocumentationId", () => {
    const currentDocumentationRequest = { type: RUNTIME_REQUEST.getCurrentDocumentationId };

    it("opens the panel for a documentation of the page's own site", async () => {
        openPageWithDocumentation(OWN_DOCUMENTATION_ID);

        const response = await sendRequest(currentDocumentationRequest);

        assert.deepEqual(response, { open: true, documentationId: OWN_DOCUMENTATION_ID });
    });

    it("keeps the panel closed for another site's documentation", async () => {
        openPageWithDocumentation(OTHER_DOCUMENTATION_ID);

        const response = await sendRequest(currentDocumentationRequest);

        assert.deepEqual(response, { open: false, documentationId: null });
    });

    it("opens the panel when the API is unreachable", async () => {
        openPageWithDocumentation(OWN_DOCUMENTATION_ID);
        mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });

        const response = await sendRequest(currentDocumentationRequest);

        assert.deepEqual(response, { open: true, documentationId: OWN_DOCUMENTATION_ID });
    });
});
