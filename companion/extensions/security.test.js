import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApiRequest, checkRequestSite, isSameSite, parseApiHost, SITE_DOCUMENTATIONS_ROUTES } from "./security.js";

const API = "http://localhost:5001";

test("buildApiRequest: allows the companion's calls, relative or absolute", () => {
    assert.equal(buildApiRequest("/documentations/abc123", {}, API).url, `${API}/documentations/abc123`);
    assert.equal(buildApiRequest(`${API}/documentations/abc123/annotations?target=h1`, {}, API).init.method, "GET");
    assert.equal(buildApiRequest("/annotations/", { method: "post", body: "{}" }, API).init.method, "POST");
    assert.equal(buildApiRequest("/annotations/", { method: "PUT", body: "[]" }, API).init.method, "PUT");
    assert.equal(buildApiRequest("/annotations/abc123", { method: "DELETE" }, API).init.method, "DELETE");
});

test("buildApiRequest: refuses other hosts, including ones that parse as a host change", () => {
    for (const url of ["http://evil.com/annotations/1", "//evil.com/annotations/1", "\\\\evil.com/annotations/1", "http://localhost:5002/annotations/1"]) {
        assert.throws(() => buildApiRequest(url, {}, API), /leaves the API host/, url);
    }
});

test("buildApiRequest: refuses calls the companion never makes", () => {
    assert.throws(() => buildApiRequest("/projects", {}, API), /GET \/projects is not allowed/);
    assert.throws(() => buildApiRequest("/documentations/abc123", { method: "PUT", body: "{}" }, API), /not allowed/);
    assert.throws(() => buildApiRequest("/projects/abc123/import", { method: "POST", body: "{}" }, API), /not allowed/);
    assert.throws(() => buildApiRequest("/annotations/../projects", {}, API), /not allowed/);
});

const NOTE_ROUTES = [
    ["PUT", "/annotations/abc123"],
    ["PUT", "/annotations/abc123/anchor-as-last-seen"],
    ["POST", "/annotations/abc123/replies"],
    ["PUT", "/annotations/abc123/replies/def456"],
    ["DELETE", "/annotations/abc123/replies/def456"],
    ["PUT", "/annotations/abc123/resolved"],
];
for (const [method, path] of NOTE_ROUTES) {
    test(`buildApiRequest: allows ${method} ${path}`, () => {
        const { init } = buildApiRequest(path, { method, body: "{}" }, API);

        assert.equal(init.method, method);
    });
}

test("buildApiRequest: a page can't delete all of a note's replies at once", () => {
    const act = () => buildApiRequest("/annotations/abc123/replies", { method: "DELETE" }, API);

    assert.throws(act, /not allowed/);
});

test("buildApiRequest: a page can't list a site's documentations itself", () => {
    const act = () => buildApiRequest("/documentations?site=http://other", {}, API);

    assert.throws(act, /not allowed/);
});

test("buildApiRequest: the extension lists the tab's own site's documentations", () => {
    const { init } = buildApiRequest("/documentations?site=http://other", {}, API, SITE_DOCUMENTATIONS_ROUTES);

    assert.equal(init.method, "GET");
});

test("buildApiRequest: forwards only a JSON body; the page can't set credentials, headers or redirects", () => {
    const { init } = buildApiRequest("/annotations/", {
        method: "POST", body: "{}", credentials: "include", redirect: "follow", headers: { Cookie: "x", "X-Evil": "1" },
    }, API);
    assert.deepEqual(init, {
        method: "POST", credentials: "omit", redirect: "manual", body: "{}", headers: { "Content-Type": "application/json" },
    });
    assert.throws(() => buildApiRequest("/annotations/", { method: "POST", body: { a: 1 } }, API), /JSON string/);
});

test("parseApiHost: keeps an http(s) origin", () => {
    assert.equal(parseApiHost("http://localhost:5001"), "http://localhost:5001");
    assert.equal(parseApiHost("https://docio.example.com/"), "https://docio.example.com");
});

test("parseApiHost: refuses paths, queries, logins and other schemes", () => {
    for (const host of ["http://localhost:5001/api", "http://localhost:5001?x=1", "http://user:pw@localhost:5001", "javascript:alert(1)", "file:///etc", "localhost:5001", ""]) {
        assert.throws(() => parseApiHost(host), /API host/, host);
    }
});

test("isSameSite: ignores the path, www. and a move from http to https", () => {
    const isAllowed = isSameSite("http://example.com/orders?tab=2", "https://www.example.com");

    assert.equal(isAllowed, true);
});

test("isSameSite: refuses an http page for a documentation saved on https", () => {
    const isAllowed = isSameSite("https://example.com/orders", "http://example.com");

    assert.equal(isAllowed, false);
});

const OTHER_SITES = [
    ["another host", "https://evil.com"],
    ["a host that starts with the saved one", "https://example.com.evil.com"],
    ["another port", "https://example.com:8080"],
    ["a subdomain", "https://shop.example.com"],
];
for (const [scenario, pageOrigin] of OTHER_SITES) {
    test(`isSameSite: refuses ${scenario}`, () => {
        const isAllowed = isSameSite("https://example.com", pageOrigin);

        assert.equal(isAllowed, false);
    });
}

const UNUSABLE_ADDRESSES = [
    ["a missing address", undefined],
    ["a null address", null],
    ["an empty address", ""],
    ["an opaque origin", "null"],
];
for (const [scenario, address] of UNUSABLE_ADDRESSES) {
    test(`isSameSite: refuses ${scenario}, even when both are the same`, () => {
        const isAllowed = isSameSite(address, address);

        assert.equal(isAllowed, false);
    });
}

const OWN_SITE = "https://shop.example";
const DATA = {
    "/documentations/own": { url: `${OWN_SITE}/orders` },
    "/documentations/foreign": { url: "https://crm.example/deals" },
    "/annotations/ownNote": { documentationId: "own" },
    "/annotations/foreignNote": { documentationId: "foreign" },
    "/annotations/deletedNote": null,
};
const fetchData = async (path) => {
    if (!(path in DATA)) throw new Error(`HTTP 500 ${path}`);
    return DATA[path];
};
const checkCall = (method, path, body) =>
    checkRequestSite(buildApiRequest(path, { method, body: body && JSON.stringify(body) }, API), OWN_SITE, fetchData);

const OWN_SITE_CALLS = [
    ["GET", "/documentations/own/annotations"],
    ["POST", "/annotations/", { documentationId: "own" }],
    ["PUT", "/annotations/", [{ id: "ownNote", documentationId: "own" }]],
    ["POST", "/annotations/ownNote/replies", { text: "Done" }],
    ["DELETE", "/annotations/ownNote"],
];
for (const [method, path, body] of OWN_SITE_CALLS) {
    test(`checkRequestSite: allows ${method} ${path} on the page's own site`, async () => {
        const act = () => checkCall(method, path, body);

        await assert.doesNotReject(act);
    });
}

const FOREIGN_CALLS = [
    ["a documentation", "GET", "/documentations/foreign/annotations"],
    ["a new note", "POST", "/annotations/", { documentationId: "foreign" }],
    ["a note", "DELETE", "/annotations/foreignNote"],
    ["a note sent with the page's own documentation", "PUT", "/annotations/foreignNote", { id: "ownNote", documentationId: "own" }],
    ["one note among the page's own", "PUT", "/annotations/", [{ id: "ownNote", documentationId: "own" }, { id: "foreignNote", documentationId: "own" }]],
];
for (const [scenario, method, path, body] of FOREIGN_CALLS) {
    test(`checkRequestSite: refuses ${scenario} from another site`, async () => {
        const act = () => checkCall(method, path, body);

        await assert.rejects(act, /belongs to another site/);
    });
}

test("checkRequestSite: refuses a call that names no note or documentation", async () => {
    const act = () => checkCall("PUT", "/annotations/", []);

    await assert.rejects(act, /belongs to another site/);
});

test("checkRequestSite: refuses a note that no longer exists", async () => {
    const act = () => checkCall("DELETE", "/annotations/deletedNote");

    await assert.rejects(act);
});
