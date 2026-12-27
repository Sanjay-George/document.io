/* global chrome */
const { PAGE_REQUEST, PAGE_RESPONSE, RUNTIME_REQUEST } = globalThis.DOCIO_MESSAGES;

(async function () {
    const ROOT_ID = "document-io-root";

    // Page request -> [response type, background message]. Anything else from the page is ignored.
    const PAGE_HANDLERS = {
        [PAGE_REQUEST.fetchData]: [PAGE_RESPONSE.fetchData, (msg) => ({ type: RUNTIME_REQUEST.fetchData, url: msg.url, options: msg.options })],
        [PAGE_REQUEST.listDocumentations]: [PAGE_RESPONSE.listDocumentations, () => ({ type: RUNTIME_REQUEST.listSiteDocumentations })],
        [PAGE_REQUEST.setDocumentation]: [PAGE_RESPONSE.setDocumentation, (msg) => ({ type: RUNTIME_REQUEST.setDocumentationId, documentationId: msg.documentationId })],
    };

    chrome.runtime.onMessage.addListener((msg) => {
        if (msg?.type === RUNTIME_REQUEST.openCompanion) inject("");
    });

    const { open, documentationId } = await sendToBackground({ type: RUNTIME_REQUEST.getCurrentDocumentationId });
    if (open) inject(documentationId ?? "");

    /** Inject the companion once; with an empty id it asks which documentation to show. */
    function inject(docId) {
        const existing = document.getElementById(ROOT_ID);
        if (existing) return existing.dispatchEvent(new Event("docio-open"));
        keepOnPage(injectRoot(docId));
        injectBridge();
        setupMessageListener();
    }

    function injectRoot(docId) {
        const root = document.createElement("div");
        root.id = ROOT_ID;
        root.dataset.documentationId = docId;
        root.dataset.settingsUrl = chrome.runtime.getURL("settings/settings.html");
        document.body.appendChild(root);
        return root;
    }

    /** Put the companion back when the site swaps the whole body, as GitHub does on Back. */
    function keepOnPage(root) {
        new MutationObserver(() => {
            if (!root.isConnected) document.body?.appendChild(root);
        }).observe(document.documentElement, { childList: true });
    }

    function injectAssets() {
        const cssLink = document.createElement("link");
        cssLink.rel = "stylesheet";
        cssLink.href = chrome.runtime.getURL("dist/assets/index.css");
        document.head.appendChild(cssLink);

        const script = document.createElement("script");
        script.src = chrome.runtime.getURL("dist/assets/index.js");
        script.charset = "utf-8"; // else read in the page's own encoding
        script.onload = () => script.remove(); // sites that swap the body would run it again
        document.body.appendChild(script);
    }

    function injectBridge() {
        const bridge = document.createElement("script");
        bridge.src = chrome.runtime.getURL("scripts/bridge.js");
        bridge.onload = injectAssets; // bundle reads documentioAPI at load
        (document.head || document.documentElement).appendChild(bridge);
    }

    function setupMessageListener() {
        window.addEventListener("message", async (event) => {
            // Only accept messages from this page's own context — not cross-origin
            // frames or opener windows. The bridge runs in-page, so origin matches.
            if (event.source !== window || event.origin !== window.location.origin) return;
            const msg = event.data;
            const handler = msg && typeof msg === "object" && PAGE_HANDLERS[msg.type];
            if (!handler) return;

            const [responseType, toBackground] = handler;
            try {
                const resp = await sendToBackground(toBackground(msg));
                if (!resp?.ok) throw new Error(resp?.error || "Unknown error");
                window.postMessage({ type: responseType, reqId: msg.reqId, ok: true, data: resp.data });
            } catch (err) {
                window.postMessage({ type: responseType, reqId: msg.reqId, ok: false, error: err.message });
            }
        });
    }

    function sendToBackground(message) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(message, (resp) => {
                if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
                resolve(resp);
            });
        });
    }
})();
