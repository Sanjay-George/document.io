/* global chrome */
import { buildApiRequest, checkRequestSite, isSameSite, parseApiHost, API_ROUTES, SITE_DOCUMENTATIONS_ROUTES } from "./security.js";
import "./messages.js"; // populates globalThis.DOCIO_MESSAGES

const { RUNTIME_REQUEST } = globalThis.DOCIO_MESSAGES;

const DEFAULT_API_HOST = "http://localhost:5001";
// Stored for a tab opened from the toolbar before a documentation is picked.
const NO_DOCUMENTATION = "";

chrome.runtime.onInstalled.addListener(() => {
    console.log("[Document.io Companion] Extension installed.");
});

// ---- API Host Config ----
async function getApiHost() {
    const data = await chrome.storage.local.get("docio_api_host");
    return data.docio_api_host || DEFAULT_API_HOST;
}

// ---- Web Navigation Logic ----
function makeKey(tabId, domain) {
    return `docio_${tabId}_${domain}`;
}

function handleUrl(details) {
    // Top-level frames only. Not `frameId === 0`: prerendered pages get a non-zero frameId.
    if (details.frameType !== "outermost_frame") return;

    try {
        const urlObj = new URL(details.url);
        const domain = urlObj.hostname;
        const docId = urlObj.searchParams.get("documentation-id");

        // Any site can put an id in its address; it's checked before the companion opens.
        if (docId) {
            const key = makeKey(details.tabId, domain);

            chrome.storage.session.set({ [key]: docId }, () => {
                console.debug(
                    `[Document.io Companion] [Tab=${details.tabId}] [${domain}] Stored documentation-id=${docId}`
                );
            });
        }
    } catch (err) {
        console.warn("[Document.io Companion] Failed parsing URL:", err);
    }
}

chrome.action.onClicked.addListener(async (tab) => {
    if (!tab.id || !tab.url) return;
    const key = makeKey(tab.id, new URL(tab.url).hostname);
    const stored = await chrome.storage.session.get(key);
    if (!(key in stored)) await chrome.storage.session.set({ [key]: NO_DOCUMENTATION });
    chrome.tabs.sendMessage(tab.id, { type: RUNTIME_REQUEST.openCompanion }).catch(() => {
        console.debug("[Document.io Companion] No content script on this page.");
    });
});

// Listen to navigations. onBeforeNavigate sees the URL before a redirect drops its query.
chrome.webNavigation.onBeforeNavigate.addListener(handleUrl);
chrome.webNavigation.onCommitted.addListener(handleUrl);
chrome.webNavigation.onHistoryStateUpdated.addListener(handleUrl);

// Cleanup storage on tab close
chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
    chrome.storage.session.get(null).then((all) => {
        for (const key of Object.keys(all)) {
            if (key.startsWith(`docio_${tabId}_`)) {
                chrome.storage.session.remove(key);
            }
        }
    });
});

// ---- Message Handling ----
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === RUNTIME_REQUEST.getCurrentDocumentationId) {
        // Use sender.tab info
        if (!sender.tab?.id || !sender.tab?.url) {
            sendResponse({ open: false, documentationId: null });
            return false;
        }

        try {
            const urlObj = new URL(sender.tab.url);
            const key = makeKey(sender.tab.id, urlObj.hostname);

            chrome.storage.session.get(key).then(async ({ [key]: stored }) => {
                const open = stored === NO_DOCUMENTATION || (!!stored && await canOpen(stored, sender.origin));
                sendResponse({ open, documentationId: (open && stored) || null });
            });
        } catch (err) {
            console.warn("[Document.io Companion] Failed extracting domain:", err);
            sendResponse({ open: false, documentationId: null });
        }

        return true; // Keep response channel open
    }

    if (msg.type === RUNTIME_REQUEST.setDocumentationId) {
        if (!sender.tab?.id || !sender.tab?.url || typeof msg.documentationId !== "string") {
            sendResponse({ ok: false, error: "No tab or documentation" });
            return false;
        }
        const key = makeKey(sender.tab.id, new URL(sender.tab.url).hostname);
        canOpen(msg.documentationId, sender.origin)
            .then((allowed) => {
                if (!allowed) throw new Error("This documentation belongs to another site");
                return chrome.storage.session.set({ [key]: msg.documentationId });
            })
            .then(() => sendResponse({ ok: true }))
            .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
    }

    if (msg.type === RUNTIME_REQUEST.listSiteDocumentations) {
        // The site comes from the tab, not the page, so a page only sees its own site.
        if (!sender.tab?.url) {
            sendResponse({ ok: false, error: "No tab" });
            return false;
        }
        const site = new URL(sender.tab.url).origin;
        doFetch(`/documentations?site=${encodeURIComponent(site)}`, {}, SITE_DOCUMENTATIONS_ROUTES)
            .then((data) => sendResponse({ ok: true, data }))
            .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
    }

    if (msg.type === RUNTIME_REQUEST.fetchData) {
        fetchForPage(msg.url, msg.options, sender.origin)
            .then((data) => sendResponse({ ok: true, data }))
            .catch((err) => sendResponse({ ok: false, error: err.message }));

        return true; // async response
    }

    if (msg.type === RUNTIME_REQUEST.getApiHost) {
        getApiHost().then((host) => sendResponse({ host }));
        return true;
    }

    if (msg.type === RUNTIME_REQUEST.setApiHost) {
        // Every API call is pinned to this host, so only the extension's own pages may set it.
        if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(""))) {
            sendResponse({ ok: false, error: "Only the extension's settings page can set the API host" });
            return false;
        }
        let host;
        try {
            host = parseApiHost(msg.host);
        } catch (err) {
            sendResponse({ ok: false, error: err.message });
            return false;
        }
        chrome.storage.local.set({ docio_api_host: host }).then(() => sendResponse({ ok: true }));
        return true;
    }
});

/** Whether a page may show this documentation; when the API is down it may, so the panel can say so. */
async function canOpen(documentationId, pageOrigin) {
    try {
        const documentation = await doFetch(`/documentations/${documentationId}`);
        return isSameSite(documentation?.url, pageOrigin);
    } catch (err) {
        return err instanceof TypeError; // what fetch throws when it can't connect
    }
}

/** doFetch for a page: only notes and documentations saved for its own site. */
async function fetchForPage(url, options, pageOrigin) {
    await checkRequestSite(buildApiRequest(url, options, await getApiHost()), pageOrigin, doFetch);
    return doFetch(url, options);
}

/**
 * Fetches data from the document.io API for the companion.
 * @param {*} url Relative or absolute; must stay on the API host. See buildApiRequest().
 * @param {*} options Only method and a JSON string body are used.
 * @param {*} routes The [method, path] pairs allowed; pages get API_ROUTES.
 * @returns JSON-parsed response body
 * @throws if the call isn't allowed, redirects, or isn't 2xx
 */
async function doFetch(url, options, routes = API_ROUTES) {
    const request = buildApiRequest(url, options, await getApiHost(), routes);
    console.debug(`[Document.io Companion] Background fetching: ${request.url}`);

    const res = await fetch(request.url, request.init);
    if (res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400)) {
        throw new Error("API call redirected");
    }
    if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
    }

    return await res.json();
}
