import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildApiRequest, checkRequestSite } from "../../security.js";

const API_HOST = "http://localhost:5001";
const OTHER_SITE_ERROR = /belongs to another site/;

const OWN_SITE = "https://shop.example";
const OWN_NOTE = { id: "ownNote", documentationId: "own" };

const OTHER_SITE = "https://crm.example";
const OTHER_NOTE = { id: "otherNote", documentationId: "other" };

const API_DATA = new Map([
    ["/documentations/own", { url: `${OWN_SITE}/orders` }],
    ["/annotations/ownNote", OWN_NOTE],
    ["/documentations/other", { url: `${OTHER_SITE}/deals` }],
    ["/annotations/otherNote", OTHER_NOTE],
    ["/annotations/deletedNote", null],
]);

const OWN_SITE_CALLS = [
    ["GET", "/documentations/own/annotations"],
    ["POST", "/annotations/", { documentationId: "own" }],
    ["PUT", "/annotations/", [OWN_NOTE]],
    ["POST", "/annotations/ownNote/replies", { text: "Done" }],
    ["DELETE", "/annotations/ownNote"],
];

const OTHER_SITE_CALLS = [
    ["another site's documentation", "GET", "/documentations/other/annotations"],
    ["a new note on another site", "POST", "/annotations/", { documentationId: "other" }],
    ["another site's note", "DELETE", "/annotations/otherNote"],
    ["another site's note sent as one of the page's own", "PUT", "/annotations/otherNote", OWN_NOTE],
    ["another site's note among the page's own", "PUT", "/annotations/", [OWN_NOTE, { ...OTHER_NOTE, documentationId: "own" }]],
];

async function fetchData(path) {
    if (!API_DATA.has(path)) throw new Error(`HTTP 500 ${path}`);
    return API_DATA.get(path);
}

const checkCall = (method, path, body) =>
    checkRequestSite(buildApiRequest(path, { method, body: body && JSON.stringify(body) }, API_HOST), OWN_SITE, fetchData);

describe("checkRequestSite", () => {
    for (const [method, path, body] of OWN_SITE_CALLS) {
        it(`allows ${method} ${path} on the page's own site`, async () => {
            const act = () => checkCall(method, path, body);

            await assert.doesNotReject(act);
        });
    }

    for (const [scenario, method, path, body] of OTHER_SITE_CALLS) {
        it(`refuses ${scenario}`, async () => {
            const act = () => checkCall(method, path, body);

            await assert.rejects(act, OTHER_SITE_ERROR);
        });
    }

    it("refuses a call that names no note or documentation", async () => {
        const act = () => checkCall("PUT", "/annotations/", []);

        await assert.rejects(act, OTHER_SITE_ERROR);
    });

    it("refuses a note that no longer exists", async () => {
        const act = () => checkCall("DELETE", "/annotations/deletedNote");

        await assert.rejects(act);
    });
});
