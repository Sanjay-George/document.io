import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApiRequest, parseApiHost, SITE_DOCUMENTATIONS_ROUTES } from "./security.js";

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
