import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { isCompanionInstalled } from "../../lib/companion.ts"

const MARKED_PAGE = { documentElement: { dataset: { docioCompanion: "installed" } } }
const UNMARKED_PAGE = { documentElement: { dataset: {} } }

afterEach(() => {
  delete globalThis.document
})

describe("isCompanionInstalled", () => {
  it("returns true for a page the extension marked", () => {
    globalThis.document = MARKED_PAGE

    const installed = isCompanionInstalled()

    assert.equal(installed, true)
  })

  it("returns false for a page without the marker", () => {
    globalThis.document = UNMARKED_PAGE

    const installed = isCompanionInstalled()

    assert.equal(installed, false)
  })
})
