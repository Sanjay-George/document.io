import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildApiRequest, SITE_DOCUMENTATIONS_ROUTES } from "../../security.js";

const API_HOST = "http://localhost:5001";
const JSON_BODY = "{}";
const NOT_ALLOWED_ERROR = /is not allowed/;
const OTHER_HOST_ERROR = /leaves the API host/;
const SITE_DOCUMENTATIONS_PATH = "/documentations?site=http://other.example";

const COMPANION_CALLS = [
    ["GET", "/documentations/abc123"],
    ["GET", "/documentations/abc123/annotations?target=h1"],
    ["POST", "/annotations/"],
    ["PUT", "/annotations/"],
    ["PUT", "/annotations/abc123"],
    ["DELETE", "/annotations/abc123"],
    ["PUT", "/annotations/abc123/anchor-as-last-seen"],
    ["PUT", "/annotations/abc123/resolved"],
    ["POST", "/annotations/abc123/replies"],
    ["PUT", "/annotations/abc123/replies/def456"],
    ["DELETE", "/annotations/abc123/replies/def456"],
];

const OTHER_HOST_URLS = [
    ["another host", "http://evil.com/annotations/1"],
    ["another host without a scheme", "//evil.com/annotations/1"],
    ["another host written with backslashes", "\\\\evil.com/annotations/1"],
    ["another port", "http://localhost:5002/annotations/1"],
];

const REFUSED_CALLS = [
    ["listing projects", "GET", "/projects"],
    ["listing projects through a note's path", "GET", "/annotations/../projects"],
    ["changing a documentation", "PUT", "/documentations/abc123"],
    ["importing into a project", "POST", "/projects/abc123/import"],
    ["deleting all of a note's replies at once", "DELETE", "/annotations/abc123/replies"],
    ["listing a site's documentations", "GET", SITE_DOCUMENTATIONS_PATH],
];

describe("buildApiRequest", () => {
    for (const [method, path] of COMPANION_CALLS) {
        it(`allows ${method} ${path}`, () => {
            const { url, init } = buildApiRequest(path, { method }, API_HOST);

            assert.equal(url, `${API_HOST}${path}`);
            assert.equal(init.method, method);
        });
    }

    it("allows an absolute URL on the API host", () => {
        const absoluteUrl = `${API_HOST}/documentations/abc123`;

        const { url } = buildApiRequest(absoluteUrl, {}, API_HOST);

        assert.equal(url, absoluteUrl);
    });

    it("reads a lowercase method", () => {
        const { init } = buildApiRequest("/annotations/", { method: "post" }, API_HOST);

        assert.equal(init.method, "POST");
    });

    for (const [scenario, url] of OTHER_HOST_URLS) {
        it(`refuses ${scenario}`, () => {
            const act = () => buildApiRequest(url, {}, API_HOST);

            assert.throws(act, OTHER_HOST_ERROR);
        });
    }

    for (const [scenario, method, path] of REFUSED_CALLS) {
        it(`stops a page from ${scenario}`, () => {
            const act = () => buildApiRequest(path, { method }, API_HOST);

            assert.throws(act, NOT_ALLOWED_ERROR);
        });
    }

    it("allows the extension itself to list a site's documentations", () => {
        const { init } = buildApiRequest(SITE_DOCUMENTATIONS_PATH, {}, API_HOST, SITE_DOCUMENTATIONS_ROUTES);

        assert.equal(init.method, "GET");
    });

    it("ignores the page's own credentials, redirect and headers", () => {
        const pageOptions = {
            method: "POST", body: JSON_BODY, credentials: "include", redirect: "follow", headers: { Cookie: "x", "X-Evil": "1" },
        };

        const { init } = buildApiRequest("/annotations/", pageOptions, API_HOST);

        assert.deepEqual(init, {
            method: "POST", body: JSON_BODY, credentials: "omit", redirect: "manual", headers: { "Content-Type": "application/json" },
        });
    });

    it("refuses a body that isn't a JSON string", () => {
        const act = () => buildApiRequest("/annotations/", { method: "POST", body: { title: "Note" } }, API_HOST);

        assert.throws(act, /JSON string/);
    });
});
