/* global chrome */
import { assertAllowedAssetUrl, buildApiRequest, parseApiHost, API_ROUTES, SITE_DOCUMENTATIONS_ROUTES } from "./security.js";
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

        // CRITICAL ISSUE.
        
        // TODO: Add further checks here to check if docId + stored origin matches the current URL.
        // if not, don't store docID as it could be an attack. And don't let any API calls.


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

            chrome.storage.session.get(key).then(({ [key]: stored }) => {
                sendResponse({ open: stored !== undefined, documentationId: stored || null });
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
        chrome.storage.session.set({ [key]: msg.documentationId }).then(() => sendResponse({ ok: true }));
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
        doFetch(msg.url, msg.options)
            .then((data) => sendResponse({ ok: true, data }))
            .catch((err) => sendResponse({ ok: false, error: err.message }));

        return true; // async response
    }

    if (msg.type === RUNTIME_REQUEST.fetchAsset) {
        fetchAssetForExport(msg.url, sender.tab)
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

// ---- Export capability gate ----
// The asset proxy bypasses CORS/SOP, so it is only made available to pages whose
// project opted into export (beta), and never to internal/loopback hosts.

const EXPORT_FLAG_TTL_MS = 60_000;
const exportFlagCache = new Map(); // docId -> { enabled, at }


/**
 * Checks if export is enabled for given documentation ID.
 * Called by @see tabExportEnabled()
 * Cached for EXPORT_FLAG_TTL_MS to avoid excessive network calls.
 * @param {*} docId 
 * @returns boolean
 */
async function isExportEnabled(docId) {
    const cached = exportFlagCache.get(docId);
    if (cached && Date.now() - cached.at < EXPORT_FLAG_TTL_MS) return cached.enabled;

    let enabled = false;
    try {
        // TODO: (6) Verify this still works
        const doc = await doFetch(`/documentations/${encodeURIComponent(docId)}`, {});
        enabled = doc?.exportEnabled === true;
    } catch {
        enabled = false;
    }
    exportFlagCache.set(docId, { enabled, at: Date.now() });
    return enabled;
}

/**
 * Checks if export is enabled for the documentation associated with the given tab.
 * @param {*} tab 
 * @returns boolean
 */
async function tabExportEnabled(tab) {
    if (!tab?.id || !tab?.url) return false;
    try {
        const key = makeKey(tab.id, new URL(tab.url).hostname);
        const data = await chrome.storage.session.get(key);
        const docId = data[key] || null;
        return docId ? await isExportEnabled(docId) : false;
    } catch {
        return false;
    }
}

// ---- Asset Fetch (arbitrary bytes → base64, bypasses page CORS) ----
/**
 * Fetches an asset for export, bypassing CORS restrictions.
 * IMPORTANT: This feature is in beta and is susceptible to SSRF attacks (Read TODOs below). 
 *  USE WITH CAUTION!!! 
 * @param {*} url 
 * @param {*} tab 
 * @returns 
 */
async function fetchAssetForExport(url, tab) {
    if (!tab?.id || !tab?.url) throw new Error("No tab context");

    // Reject bad schemes / cross-origin internal hosts before doing anything.
    const target = assertAllowedAssetUrl(url, tab.url);

    // TODO: HAndle DNS rebinding issue. Use the IP resolved from assertAllowedAssetUrl call. 
    //  Discard new IP.

    // TODO: Check what this does.
    // Only proxy bytes for projects that opted into export (beta).
    if (!(await tabExportEnabled(tab))) {
        throw new Error("Export not enabled for this page");
    }

    // Don't follow redirects: the allowlist validated `target`, but a 3xx to an
    // internal host (169.254.169.254, localhost, …) would bypass it entirely.
    const res = await fetch(target.href, { redirect: "manual" });
    if (res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400)) {
        throw new Error("Asset URL redirected");
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    const CHUNK = 0x8000; // avoid arg-count limits on String.fromCharCode
    for (let i = 0; i < bytes.length; i += CHUNK) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return {
        contentType: res.headers.get("content-type") || "application/octet-stream",
        base64: btoa(binary),
    };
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
