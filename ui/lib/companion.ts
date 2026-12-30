import { useSyncExternalStore } from "react"

const neverChanges = () => () => {}

/** Whether the companion extension marked this page; its hub.js sets the marker before the Hub loads. */
export const isCompanionInstalled = (): boolean =>
    document.documentElement.dataset.docioCompanion !== undefined

/** Like isCompanionInstalled, but undefined during server rendering, when it isn't known yet. */
export const useCompanionInstalled = (): boolean | undefined =>
    useSyncExternalStore<boolean | undefined>(neverChanges, isCompanionInstalled, () => undefined)
