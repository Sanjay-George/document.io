import assert from "node:assert/strict"
import { afterEach, beforeEach, describe, it } from "node:test"
import { isCompanionInstalled, isCompanionPromptHidden, setCompanionPromptHidden } from "../../lib/companion.ts"

const MARKED_PAGE = { documentElement: { dataset: { docioCompanion: "installed" } } }
const UNMARKED_PAGE = { documentElement: { dataset: {} } }

beforeEach(() => {
  const stored = new Map()
  globalThis.localStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: (key) => stored.delete(key),
  }
})

afterEach(() => {
  delete globalThis.document
  delete globalThis.localStorage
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

describe("isCompanionPromptHidden", () => {
  it("returns false when nothing was chosen", () => {
    const hidden = isCompanionPromptHidden()

    assert.equal(hidden, false)
  })
})

describe("setCompanionPromptHidden", () => {
  it("hides the prompt when passed true", () => {
    setCompanionPromptHidden(true)

    assert.equal(isCompanionPromptHidden(), true)
  })

  it("shows a hidden prompt again when passed false", () => {
    setCompanionPromptHidden(true)

    setCompanionPromptHidden(false)

    assert.equal(isCompanionPromptHidden(), false)
  })
})
