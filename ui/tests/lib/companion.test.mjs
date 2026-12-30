import assert from "node:assert/strict"
import { afterEach, beforeEach, describe, it } from "node:test"
import { isCompanionInstalled, isCompanionPromptHidden, setCompanionPromptHidden } from "../../lib/companion.ts"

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

describe("isCompanionPromptHidden", () => {
  beforeEach(() => {
    const stored = new Map()
    globalThis.localStorage = {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
      removeItem: (key) => stored.delete(key),
    }
  })

  afterEach(() => {
    delete globalThis.localStorage
  })

  it("returns false when nothing was chosen", () => {
    const hidden = isCompanionPromptHidden()

    assert.equal(hidden, false)
  })

  it("returns true after the prompt was hidden", () => {
    setCompanionPromptHidden(true)

    const hidden = isCompanionPromptHidden()

    assert.equal(hidden, true)
  })

  it("returns false after hiding the prompt was undone", () => {
    setCompanionPromptHidden(true)
    setCompanionPromptHidden(false)

    const hidden = isCompanionPromptHidden()

    assert.equal(hidden, false)
  })
})
