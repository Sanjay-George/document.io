import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseApiHost } from "../../security.js";

const API_HOST_ERROR = /API host/;

const REFUSED_HOSTS = [
    ["a path", "http://localhost:5001/api"],
    ["a query", "http://localhost:5001?x=1"],
    ["a login", "http://user:pw@localhost:5001"],
    ["a script", "javascript:alert(1)"],
    ["a file", "file:///etc"],
    ["a host without http(s)", "localhost:5001"],
    ["an empty host", ""],
];

describe("parseApiHost", () => {
    it("keeps an http origin", () => {
        const origin = parseApiHost("http://localhost:5001");

        assert.equal(origin, "http://localhost:5001");
    });

    it("drops the last slash of an https origin", () => {
        const origin = parseApiHost("https://docio.example.com/");

        assert.equal(origin, "https://docio.example.com");
    });

    for (const [scenario, host] of REFUSED_HOSTS) {
        it(`refuses ${scenario}`, () => {
            const act = () => parseApiHost(host);

            assert.throws(act, API_HOST_ERROR);
        });
    }
});
