// Guards for the API proxy. Pure, dependency-free so they can
// be unit-tested outside the extension runtime (see security.test.js).

// The only API calls the companion makes: [method, path]. The proxy refuses everything else.
export const API_ROUTES = [
    ["GET", /^\/documentations\/[\w-]+$/],
    ["GET", /^\/documentations\/[\w-]+\/annotations$/],
    ["GET", /^\/annotations\/[\w-]+$/],
    ["POST", /^\/annotations\/?$/],
    ["PUT", /^\/annotations\/?$/],
    ["PUT", /^\/annotations\/[\w-]+\/?$/],
    ["PUT", /^\/annotations\/[\w-]+\/anchor-as-last-seen$/],
    ["POST", /^\/annotations\/[\w-]+\/replies$/],
    ["PUT", /^\/annotations\/[\w-]+\/replies\/[\w-]+$/],
    ["DELETE", /^\/annotations\/[\w-]+\/replies\/[\w-]+$/],
    ["PUT", /^\/annotations\/[\w-]+\/resolved$/],
    ["DELETE", /^\/annotations\/[\w-]+$/],
];

// Only the extension calls this, with the tab's own origin.
export const SITE_DOCUMENTATIONS_ROUTES = [["GET", /^\/documentations$/]];

/**
 * Build the fetch for an API call, pinned to the API host and to `routes` (API_ROUTES for pages).
 * Only a JSON string body is forwarded; credentials and redirects are the extension's call.
 * @returns {{ url: string, init: RequestInit }}
 * @throws if the URL leaves the API host, or the method and path are not allowed.
 */
export function buildApiRequest(rawUrl, options, apiHost, routes = API_ROUTES) {
    const base = new URL(apiHost);
    let url;
    try {
        url = new URL(rawUrl, base);
    } catch {
        throw new Error("Invalid API URL");
    }
    if (url.origin !== base.origin) throw new Error("API URL leaves the API host");

    const method = String(options?.method ?? "GET").toUpperCase();
    if (!routes.some(([m, path]) => m === method && path.test(url.pathname))) {
        throw new Error(`${method} ${url.pathname} is not allowed`);
    }

    const init = { method, credentials: "omit", redirect: "manual" };
    if (options?.body !== undefined) {
        if (typeof options.body !== "string") throw new Error("API body must be a JSON string");
        init.body = options.body;
        init.headers = { "Content-Type": "application/json" };
    }
    return { url: url.href, init };
}

/**
 * Check an API host before it's saved: an http(s) origin with no path, query or login.
 * @returns {string} the origin
 * @throws on anything else
 */
export function parseApiHost(raw) {
    let url;
    try {
        url = new URL(raw);
    } catch {
        throw new Error("Invalid API host");
    }
    const isOrigin = url.pathname === "/" && !url.search && !url.hash && !url.username && !url.password;
    if ((url.protocol !== "http:" && url.protocol !== "https:") || !isOrigin) {
        throw new Error("API host must be an http(s) origin, such as http://localhost:5001");
    }
    return url.origin;
}

const getHost = (url) => url.host.replace(/^www\./, "");

/** Whether a page is on the site a documentation was saved for; www. doesn't matter. */
export function isSameSite(savedAddress, pageOrigin) {
    try {
        const saved = new URL(savedAddress);
        const page = new URL(pageOrigin);
        // Anyone on the network can add scripts to an http page.
        if (saved.protocol === "https:" && page.protocol !== "https:") return false;
        return getHost(saved) === getHost(page);
    } catch {
        return false;
    }
}

/**
 * Refuse a page's API call unless every note and documentation it names was saved for the page's site.
 * @param {{ url: string, init: RequestInit }} request From buildApiRequest().
 * @param {(path: string) => Promise<any>} fetchData Reads from the API.
 * @throws on another site's note or documentation, or one that doesn't exist
 */
export async function checkRequestSite({ url, init }, pageOrigin, fetchData) {
    const [, resource, pathId] = new URL(url).pathname.split("/");
    const items = init.body ? [JSON.parse(init.body)].flat() : [];
    const noteIds = items.map((item) => item?.id);
    const documentationIds = items.map((item) => item?.documentationId);
    (resource === "annotations" ? noteIds : documentationIds).push(pathId);

    const notes = await Promise.all(getUnique(noteIds).map((id) => fetchData(`/annotations/${id}`)));
    documentationIds.push(...notes.map((note) => String(note?.documentationId)));
    const documentations = await Promise.all(getUnique(documentationIds).map((id) => fetchData(`/documentations/${id}`)));
    if (!documentations.length || !documentations.every((doc) => isSameSite(doc?.url, pageOrigin))) {
        throw new Error("This documentation belongs to another site");
    }
}

const getUnique = (ids) => [...new Set(ids.filter(Boolean))];
