interface Window {
    documentioAPI?: {
        fetch: (url: string, options?: RequestInit) => Promise<any>;
        listDocumentations?: () => Promise<import('./src/data_access/documentations').SiteDocumentationData[]>;
        setDocumentation?: (documentationId: string) => Promise<void>;
    }
}