import "./messages.js"; // populates globalThis.DOCIO_MESSAGES

const { RUNTIME_REQUEST } = globalThis.DOCIO_MESSAGES;

const DEFAULT_API_HOST = "http://localhost:5001";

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
    if (details.frameId !== 0) return; // only top-level frames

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

// Listen to navigations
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
            sendResponse({ documentationId: null });
            return false;
        }

        try {
            const urlObj = new URL(sender.tab.url);
            const key = makeKey(sender.tab.id, urlObj.hostname);

            chrome.storage.session.get(key).then((data) => {
                sendResponse({ documentationId: data[key] || null });
            });
        } catch (err) {
            console.warn("[Document.io Companion] Failed extracting domain:", err);
            sendResponse({ documentationId: null });
        }

        return true; // Keep response channel open
    }

    if (msg.type === RUNTIME_REQUEST.fetchData) {
        doFetch(msg.url, msg.options)
            .then((data) => sendResponse({ ok: true, data }))
            .catch((err) => sendResponse({ ok: false, error: err.message }));

        return true; // async response
    }

    if (msg.type === RUNTIME_REQUEST.getApiHost) {
        getApiHost().then((host) => sendResponse({ host }));
        return true;
    }

    if (msg.type === RUNTIME_REQUEST.setApiHost) {
        // TODO: (5) Don't blindly accept any host. 
        //  Requuire http(s) origin, no path. 
        //  Require sender.tab === undefined (ie. only popup.js can set it, not content.js)
        chrome.storage.local.set({ docio_api_host: msg.host }).then(() => sendResponse({ ok: true }));
        return true;
    }
});

/**
 * Fetches data from backend server (ie. hub).
 * @param {*} url Only relative URLs allowed. Absolute URLs will be rejected.
 * @param {*} options Only allowlisted options allowed. All others will be rejected.
 * @returns JSON-parsed response body
 * @throws on non-2xx responses
 */
async function doFetch(url, options) {
    const base = await getApiHost();

    // TODO: (1) Validate `url` against `base` (ie. getApiHost()). 
    //  If `url` is not relative, reject.
    //  If origin different after URL formation (ie. after URL()), reject.

    if (!/^https?:\/\//i.test(url)) url = base + url;  // TODO: Don't override, use new URL(url, base) instead.
    console.debug(`[Document.io Companion] Background fetching: ${url}`);

    // TODO: (2) Validate options. Don't spread options to fetch(). 
    //  Allowlist methods (GET, POST, DELETE, PUT) per specific paths (ie. PUT / POST annotations allowed, but no writes on project or documentation), 
    //  Allow only Content-Type: application/json.
    //  Validate body and limit supported body types & size (if possible)
    //  Reject any other options. 

    // TODO: (3) Allowlist path prefixes (eg: /documentations /annotations). Reject any other paths.

    // TODO: (4) Block redirects (redirect: "manual", reject 3xx / opaqueredirect).


    const res = await fetch(url, options);

    if (res.status === 401) {
        const err = new Error("HTTP 401");
        err.status = 401;
        throw err;
    }
    if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
    }

    return await res.json();
}