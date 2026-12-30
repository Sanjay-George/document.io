import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import "./messages.js"; // populates globalThis.DOCIO_MESSAGES

/** Runs the real background.js against a stubbed chrome and API, to check each message goes through the site check. */

const { RUNTIME_REQUEST } = globalThis.DOCIO_MESSAGES;
const OWN_SITE = "https://shop.example";
const OTHER_SITE = "https://crm.example";
const OWN_DOCUMENTATION_ID = "own-documentation";
const OTHER_DOCUMENTATION_ID = "other-documentation";
const OWN_NOTES_PATH = `/documentations/${OWN_DOCUMENTATION_ID}/annotations`;
const OTHER_NOTES_PATH = `/documentations/${OTHER_DOCUMENTATION_ID}/annotations`;
const OWN_NOTES = [{ id: "own-note" }];
const API_DATA = {
    [`/documentations/${OWN_DOCUMENTATION_ID}`]: { url: OWN_SITE },
    [`/documentations/${OTHER_DOCUMENTATION_ID}`]: { url: OTHER_SITE },
    [OWN_NOTES_PATH]: OWN_NOTES,
    [OTHER_NOTES_PATH]: [{ id: "other-note" }],
};
const REFUSED = { ok: false, error: "This documentation belongs to another site" };
const PAGE = { origin: OWN_SITE, tab: { id: 1, url: `${OWN_SITE}/orders` } };

const sessionStorage = new Map();
const apiRequestPaths = [];
let receiveMessage;
let receiveNavigation;

const ignoredEvent = { addListener() {} };
globalThis.chrome = {
    action: { onClicked: ignoredEvent },
    runtime: { onInstalled: ignoredEvent, onMessage: { addListener(listener) { receiveMessage = listener; } } },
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
await import("./background.js");

beforeEach(() => {
    mock.method(console, "debug", () => {});
    mock.method(globalThis, "fetch", async (url) => {
        const { pathname } = new URL(url);
        apiRequestPaths.push(pathname);
        return Response.json(API_DATA[pathname]);
    });
});

afterEach(() => {
    mock.restoreAll();
    sessionStorage.clear();
    apiRequestPaths.length = 0;
});

const sendMessage = (message) => new Promise((resolve) => receiveMessage(message, PAGE, resolve));

const openPageWithDocumentation = (documentationId) => receiveNavigation({
    frameType: "outermost_frame",
    tabId: PAGE.tab.id,
    url: `${PAGE.tab.url}?documentation-id=${documentationId}`,
});

test("fetchData: for the page's own site, returns the notes", async () => {
    const response = await sendMessage({ type: RUNTIME_REQUEST.fetchData, url: OWN_NOTES_PATH });

    assert.deepEqual(response, { ok: true, data: OWN_NOTES });
});

test("fetchData: for another site, refuses and never requests the notes", async () => {
    const response = await sendMessage({ type: RUNTIME_REQUEST.fetchData, url: OTHER_NOTES_PATH });

    assert.deepEqual(response, REFUSED);
    assert.equal(apiRequestPaths.includes(OTHER_NOTES_PATH), false);
});

test("setDocumentationId: for the page's own site, stores the documentation for the tab", async () => {
    const response = await sendMessage({ type: RUNTIME_REQUEST.setDocumentationId, documentationId: OWN_DOCUMENTATION_ID });

    assert.deepEqual(response, { ok: true });
    assert.deepEqual([...sessionStorage.values()], [OWN_DOCUMENTATION_ID]);
});

test("setDocumentationId: for another site, refuses and stores nothing", async () => {
    const response = await sendMessage({ type: RUNTIME_REQUEST.setDocumentationId, documentationId: OTHER_DOCUMENTATION_ID });

    assert.deepEqual(response, REFUSED);
    assert.equal(sessionStorage.size, 0);
});

test("getCurrentDocumentationId: for the page's own site, opens the panel", async () => {
    openPageWithDocumentation(OWN_DOCUMENTATION_ID);

    const response = await sendMessage({ type: RUNTIME_REQUEST.getCurrentDocumentationId });

    assert.deepEqual(response, { open: true, documentationId: OWN_DOCUMENTATION_ID });
});

test("getCurrentDocumentationId: for another site, keeps the panel closed", async () => {
    openPageWithDocumentation(OTHER_DOCUMENTATION_ID);

    const response = await sendMessage({ type: RUNTIME_REQUEST.getCurrentDocumentationId });

    assert.deepEqual(response, { open: false, documentationId: null });
});

test("getCurrentDocumentationId: when the API is down, opens the panel so it can say so", async () => {
    openPageWithDocumentation(OWN_DOCUMENTATION_ID);
    mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });

    const response = await sendMessage({ type: RUNTIME_REQUEST.getCurrentDocumentationId });

    assert.deepEqual(response, { open: true, documentationId: OWN_DOCUMENTATION_ID });
});
