// Security guards for the export asset proxy and the API proxy. Pure, dependency-free so they can
// be unit-tested outside the extension runtime (see security.test.js).

// True for private/loopback/link-local/metadata hosts we must never proxy to
// cross-origin (169.254.169.254, 10/8, 127/8, intranet, ::1, fc00::/7, …).
export function isPrivateHost(hostname) {
    const h = hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".localhost")) return true;

    if (h.includes(":")) {
        const s = h.replace(/^\[|\]$/g, "");
        if (s === "::1" || s === "::") return true;
        if (/^fe80:/.test(s) || /^f[cd][0-9a-f]{2}:/.test(s)) return true;
        // IPv4-mapped/embedded, e.g. ::ffff:169.254.169.254
        const embedded = s.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
        return embedded ? isPrivateHost(embedded[1]) : false;
    }

    const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (m) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        if (a === 0 || a === 10 || a === 127) return true;
        if (a === 169 && b === 254) return true; // link-local + cloud metadata
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        return false;
    }

    // TODO: FIX CASE WHERE DOMAIN NAME IS POINTED TO 127.0.0.1 OR ANY OTHER PRIVATE IPS (SSRF BYPASS)
    // ALSO HANDLE DNS REBINDING

    return false; // non-literal hostnames are treated as public
}

/**
 * Validate an asset URL requested by a page before the extension fetches it.
 * Allows only http(s), and blocks cross-origin fetches to private/internal
 * hosts (SSRF) while permitting the page's own origin. Returns the parsed URL.
 * @returns {URL}
 * @throws if the URL is malformed, non-http(s), or a blocked internal host.
 */
export function assertAllowedAssetUrl(rawUrl, tabUrl) {
    let target;
    try {
        target = new URL(rawUrl, tabUrl);
    } catch {
        throw new Error("Invalid asset URL");
    }
    if (target.protocol !== "http:" && target.protocol !== "https:") {
        throw new Error("Unsupported asset scheme. Only http(s) is allowed");
    }
    // Same-origin as the page is always fine (intranet/localhost docs load their
    // own assets); cross-origin to a private/internal host is blocked.
    if (target.origin !== new URL(tabUrl).origin && isPrivateHost(target.hostname)) {
        throw new Error("Blocked non-public asset host");
    }
    return target; // TODO: return resolved IP
}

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
