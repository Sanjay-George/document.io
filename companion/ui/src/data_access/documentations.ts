import useSWR from "swr";
import { fetcher } from "./fetcher";

// TODO: setup vite env variables
const API_URL = (import.meta.env.VITE_APP_ENV === 'development')
    ? 'http://localhost:5001'
    : '';

export const SINGLE_DOCUMENTATION_KEY = (id: string) =>
    `${API_URL}/documentations/${id}`;


/** A documentation on this site, with where its notes are, as GET /documentations?site= returns it. */
export type SiteDocumentationData = {
    id: string;
    title: string;
    projectTitle?: string;
    notes: { url: string; urlPattern?: string }[];
};

const SITE_DOCUMENTATIONS_KEY = 'site-documentations';

// The extension's worker adds the tab's site; dev builds ask the API directly.
const fetchSiteDocumentations = (): Promise<SiteDocumentationData[]> =>
    window.documentioAPI?.listDocumentations
        ? window.documentioAPI.listDocumentations()
        : window.fetch(`${API_URL}/documentations?site=${encodeURIComponent(window.location.origin)}`).then((res) => res.json());

/** Documentations on this page's site, for the panel's picker. Pass false to skip the fetch. */
export const useSiteDocumentations = (enabled: boolean) =>
    useSWR<SiteDocumentationData[]>(enabled ? SITE_DOCUMENTATIONS_KEY : null, fetchSiteDocumentations);

/** Keep showing this documentation in the tab as you move between pages. */
export const rememberDocumentation = (id: string) => window.documentioAPI?.setDocumentation?.(id);

export const useDocumentation = (id: string): { data: any | null, isLoading: boolean, error: any } => {
    if (!id) {
        useSWR(null);
        return { data: null, isLoading: false, error: 'ID not provided' };
    }
    return useSWR(SINGLE_DOCUMENTATION_KEY(id), fetcher);
}