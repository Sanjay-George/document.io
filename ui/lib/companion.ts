import { useSyncExternalStore } from "react"

const PROMPT_HIDDEN_KEY = "docio-companion-prompt-hidden"

const subscribeToNothing = () => () => {}

/** Whether the companion extension marked this page; its hub.js sets the marker before the Hub loads. */
export const isCompanionInstalled = (): boolean =>
    document.documentElement.dataset.docioCompanion !== undefined

/** Like isCompanionInstalled, but undefined during server rendering, when it isn't known yet. */
export const useCompanionInstalled = (): boolean | undefined =>
    useSyncExternalStore<boolean | undefined>(subscribeToNothing, isCompanionInstalled, () => undefined)

/** Whether "Don't show this again" was ticked in the install prompt, in this browser. */
export const isCompanionPromptHidden = (): boolean => localStorage.getItem(PROMPT_HIDDEN_KEY) !== null

export const setCompanionPromptHidden = (hidden: boolean): void =>
    hidden ? localStorage.setItem(PROMPT_HIDDEN_KEY, "true") : localStorage.removeItem(PROMPT_HIDDEN_KEY)
