interface Window {
    documentioAPI: {
        fetch: (url: string, options?: RequestInit) => Promise<any>;
    }
}