import assert from "node:assert/strict";
import { test } from "node:test";
import { addQueryParams, parseWebAddress } from "../../lib/utils.ts";

const ACCEPTED_ADDRESSES = [
  { scenario: "a full address", typed: "http://example.com/orders", expected: "http://example.com/orders" },
  { scenario: "a domain", typed: "app.example.com", expected: "https://app.example.com/" },
  { scenario: "localhost with a port", typed: "localhost:3000", expected: "http://localhost:3000/" },
  { scenario: "a loopback IP", typed: "127.0.0.1:8080", expected: "http://127.0.0.1:8080/" },
  { scenario: "a hash route", typed: "example.com/#/orders", expected: "https://example.com/#/orders" },
  { scenario: "outer spaces", typed: "  example.com  ", expected: "https://example.com/" },
]
for (const { scenario, typed, expected } of ACCEPTED_ADDRESSES) {
  test(`parseWebAddress: with ${scenario}, returns ${expected}`, () => {
    const address = parseWebAddress(typed)

    assert.equal(address, expected)
  })
}

const REFUSED_ADDRESSES = [
  { scenario: "nothing typed", typed: "" },
  { scenario: "only spaces", typed: "   " },
  { scenario: "a plain word", typed: "orders" },
  { scenario: "a sentence with a dot", typed: "my app.example" },
  { scenario: "a script", typed: "javascript:alert(1)" },
  { scenario: "a script written like an address", typed: "javascript://example.com" },
  { scenario: "a file", typed: "file:///etc/hosts" },
]
for (const { scenario, typed } of REFUSED_ADDRESSES) {
  test(`parseWebAddress: with ${scenario}, returns null`, () => {
    const address = parseWebAddress(typed)

    assert.equal(address, null)
  })
}

const PARAMS = { "documentation-id": "1" }
const ADDED_PARAMS = [
  { scenario: "a plain address", url: "http://localhost/orders", expected: "http://localhost/orders?documentation-id=1" },
  { scenario: "a hash route", url: "http://localhost/#/orders", expected: "http://localhost/?documentation-id=1#/orders" },
  { scenario: "an existing query", url: "http://localhost/?tab=2", expected: "http://localhost/?tab=2&documentation-id=1" },
]
for (const { scenario, url, expected } of ADDED_PARAMS) {
  test(`addQueryParams: with ${scenario}, returns ${expected}`, () => {
    const urlWithParams = addQueryParams(url, PARAMS)

    assert.equal(urlWithParams, expected)
  })
}

test("addQueryParams: with an address as a value, escapes it", () => {
  const urlWithParams = addQueryParams("http://localhost/", { "api-host": "http://localhost:5001" })

  assert.equal(urlWithParams, "http://localhost/?api-host=http%3A%2F%2Flocalhost%3A5001")
})
