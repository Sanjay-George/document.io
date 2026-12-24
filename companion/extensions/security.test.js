import { test } from "node:test";
import assert from "node:assert/strict";
import { isPrivateHost, assertAllowedAssetUrl, buildApiRequest, parseApiHost, SITE_DOCUMENTATIONS_ROUTES } from "./security.js";

test("isPrivateHost: loopback / localhost", () => {
    for (const h of ["localhost", "app.localhost", "127.0.0.1", "127.255.255.254", "0.0.0.0", "::1", "::"]) {
        assert.equal(isPrivateHost(h), true, h);
    }
});

test("isPrivateHost: link-local + cloud metadata", () => {
    assert.equal(isPrivateHost("169.254.169.254"), true);
    assert.equal(isPrivateHost("169.254.0.1"), true);
    assert.equal(isPrivateHost("fe80::1"), true);
});

test("isPrivateHost: RFC1918 ranges and their boundaries", () => {
    assert.equal(isPrivateHost("10.0.0.1"), true);
    assert.equal(isPrivateHost("192.168.1.1"), true);
    assert.equal(isPrivateHost("172.16.0.1"), true);
    assert.equal(isPrivateHost("172.31.255.255"), true);
    // Just outside 172.16/12 — must be treated as public.
    assert.equal(isPrivateHost("172.15.0.1"), false);
    assert.equal(isPrivateHost("172.32.0.1"), false);
});

test("isPrivateHost: IPv6 unique-local and IPv4-mapped", () => {
    assert.equal(isPrivateHost("fc00::1"), true);
    assert.equal(isPrivateHost("fd12:3456::1"), true);
    assert.equal(isPrivateHost("::ffff:169.254.169.254"), true);
    assert.equal(isPrivateHost("::ffff:10.0.0.1"), true);
});

test("isPrivateHost: public hosts and addresses", () => {
    for (const h of ["example.com", "cdn.jsdelivr.net", "8.8.8.8", "1.1.1.1", "2606:4700::1111"]) {
        assert.equal(isPrivateHost(h), false, h);
    }
});

const PAGE = "https://docs.example.com/guide";

test("assertAllowedAssetUrl: allows public cross-origin assets (CDN)", () => {
    const u = assertAllowedAssetUrl("https://cdn.example.net/font.woff2", PAGE);
    assert.equal(u.href, "https://cdn.example.net/font.woff2");
});

test("assertAllowedAssetUrl: resolves relative refs against the page", () => {
    const u = assertAllowedAssetUrl("/assets/logo.png", PAGE);
    assert.equal(u.href, "https://docs.example.com/assets/logo.png");
});

test("assertAllowedAssetUrl: blocks cross-origin internal hosts (SSRF)", () => {
    assert.throws(() => assertAllowedAssetUrl("http://169.254.169.254/latest/meta-data/", PAGE), /non-public/);
    assert.throws(() => assertAllowedAssetUrl("http://10.0.0.5/secret", PAGE), /non-public/);
    assert.throws(() => assertAllowedAssetUrl("http://localhost:5001/admin", PAGE), /non-public/);
});

test("assertAllowedAssetUrl: allows the page's OWN internal origin", () => {
    const intranet = "http://10.0.0.5/docs";
    const u = assertAllowedAssetUrl("http://10.0.0.5/style.css", intranet);
    assert.equal(u.href, "http://10.0.0.5/style.css");
});

test("assertAllowedAssetUrl: rejects non-http(s) schemes", () => {
    assert.throws(() => assertAllowedAssetUrl("file:///etc/passwd", PAGE), /scheme/);
    assert.throws(() => assertAllowedAssetUrl("chrome://settings", PAGE), /scheme/);
    // data: URIs are inlined by the serializer directly, never proxied.
    assert.throws(() => assertAllowedAssetUrl("data:text/plain,hi", PAGE), /scheme/);
});

test("assertAllowedAssetUrl: rejects malformed URLs", () => {
    assert.throws(() => assertAllowedAssetUrl("http://", PAGE), /Invalid asset URL/);
});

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
    ["PUT", "/annotations/abc123/resolved"],
];
for (const [method, path] of NOTE_ROUTES) {
    test(`buildApiRequest: allows ${method} ${path}`, () => {
        const { init } = buildApiRequest(path, { method, body: "{}" }, API);

        assert.equal(init.method, method);
    });
}

test("buildApiRequest: a page can't delete a note's replies", () => {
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
