import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { addQueryParams, parseWebAddress } from "../../lib/utils.ts"

const ACCEPTED_ADDRESSES = [
  { scenario: "a full address", typed: "http://example.com/orders", expected: "http://example.com/orders" },
  { scenario: "a domain", typed: "app.example.com", expected: "https://app.example.com/" },
  { scenario: "localhost with a port", typed: "localhost:3000", expected: "http://localhost:3000/" },
  { scenario: "a loopback IP", typed: "127.0.0.1:8080", expected: "http://127.0.0.1:8080/" },
  { scenario: "a hash route", typed: "example.com/#/orders", expected: "https://example.com/#/orders" },
  { scenario: "outer spaces", typed: "  example.com  ", expected: "https://example.com/" },
]

const REFUSED_ADDRESSES = [
  { scenario: "nothing typed", typed: "" },
  { scenario: "only spaces", typed: "   " },
  { scenario: "a plain word", typed: "orders" },
  { scenario: "a sentence with a dot", typed: "my app.example" },
  { scenario: "a script", typed: "javascript:alert(1)" },
  { scenario: "a script written like an address", typed: "javascript://example.com" },
  { scenario: "a file", typed: "file:///etc/hosts" },
]

const DOCUMENTATION_PARAMS = { "documentation-id": "1" }
const API_HOST_PARAMS = { "api-host": "http://localhost:5001" }

const URLS_WITH_PARAMS = [
  { scenario: "a plain address", url: "http://localhost/orders", expected: "http://localhost/orders?documentation-id=1" },
  { scenario: "a hash route", url: "http://localhost/#/orders", expected: "http://localhost/?documentation-id=1#/orders" },
  { scenario: "an existing query", url: "http://localhost/?tab=2", expected: "http://localhost/?tab=2&documentation-id=1" },
]

describe("parseWebAddress", () => {
  for (const { scenario, typed, expected } of ACCEPTED_ADDRESSES) {
    it(`returns ${expected} for ${scenario}`, () => {
      const address = parseWebAddress(typed)

      assert.equal(address, expected)
    })
  }

  for (const { scenario, typed } of REFUSED_ADDRESSES) {
    it(`returns null for ${scenario}`, () => {
      const address = parseWebAddress(typed)

      assert.equal(address, null)
    })
  }
})

describe("addQueryParams", () => {
  for (const { scenario, url, expected } of URLS_WITH_PARAMS) {
    it(`returns ${expected} for ${scenario}`, () => {
      const urlWithParams = addQueryParams(url, DOCUMENTATION_PARAMS)

      assert.equal(urlWithParams, expected)
    })
  }

  it("escapes an address used as a value", () => {
    const urlWithParams = addQueryParams("http://localhost/", API_HOST_PARAMS)

    assert.equal(urlWithParams, "http://localhost/?api-host=http%3A%2F%2Flocalhost%3A5001")
  })
})
