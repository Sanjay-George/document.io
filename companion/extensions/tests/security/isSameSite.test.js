import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isSameSite } from "../../security.js";

const SAVED_SITE = "https://example.com";

const OTHER_SITES = [
    ["another host", "https://evil.com"],
    ["a host that starts with the saved one", `${SAVED_SITE}.evil.com`],
    ["another port", `${SAVED_SITE}:8080`],
    ["a subdomain", "https://shop.example.com"],
    ["the saved site over http", "http://example.com"],
];

const UNUSABLE_ADDRESSES = [
    ["missing", undefined],
    ["null", null],
    ["empty", ""],
    ["opaque", "null"],
];

describe("isSameSite", () => {
    it("ignores the path, www. and a move from http to https", () => {
        const isAllowed = isSameSite("http://example.com/orders?tab=2", "https://www.example.com");

        assert.equal(isAllowed, true);
    });

    for (const [scenario, pageOrigin] of OTHER_SITES) {
        it(`refuses ${scenario}`, () => {
            const isAllowed = isSameSite(SAVED_SITE, pageOrigin);

            assert.equal(isAllowed, false);
        });
    }

    for (const [scenario, address] of UNUSABLE_ADDRESSES) {
        it(`refuses two equal addresses that are ${scenario}`, () => {
            const isAllowed = isSameSite(address, address);

            assert.equal(isAllowed, false);
        });
    }
});
