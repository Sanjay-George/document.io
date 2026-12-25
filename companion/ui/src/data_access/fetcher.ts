// @ts-ignore
const directFetcher = (...args: any[]) => fetch(...args).then((res) => res.json());

/** Rejects on an error status, as the bridge does. */
const directFetch = async (...args: Parameters<typeof window.fetch>) => {
    const res = await window.fetch(...args);
    if (!res.ok) throw new Error(`${res.status} ${res.url}`);
    return res;
};

// @ts-expect-error Todo: fix this
// Bridged fetcher. See scripts/bridge.js
const bridgedFetcher = (...args: any[]) => window.documentioAPI.fetch(...args);

export const fetcher = (() => {
    if (window.documentioAPI) {
        return bridgedFetcher;
    }
    return directFetcher;
})();

export const fetch = (() => {
    if (window.documentioAPI) {
        return window.documentioAPI.fetch;
    }
    return directFetch;
})();