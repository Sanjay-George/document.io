import useSWR from "swr";
import { fetch, fetcher } from "./fetcher";
import { Annotation } from "@/models/annotations";
import { AnchorMeta } from "@/utils/anchor";

// TODO: setup vite env variables
const API_URL = (import.meta.env.VITE_APP_ENV === 'development')
    ? 'http://localhost:5001'
    : '';

// Keys
export const ALL_ANNOTATIONS_KEY = (documentationId: string) =>
    `${API_URL}/documentations/${documentationId}/annotations`;


// Methods

export const useAnnotations = (documentationId: string): { data: any[], isLoading: boolean, error: any } => {
    if (!documentationId) {
        useSWR(null);
        return { data: [], isLoading: false, error: 'Documentation ID not provided' };
    }
    return useSWR(ALL_ANNOTATIONS_KEY(documentationId), fetcher);
}

export const addAnnotation = async (annotation: Annotation) => {
    await fetch(`${API_URL}/annotations/`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(annotation)
    });
}

export const updateAnnotation = async (annotationId: string, annotation: Annotation) => {
    await fetch(`${API_URL}/annotations/${annotationId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(annotation)
    });
}

/** Save how a placed note's element looks now, for the harness. */
export const saveAnchorAsLastSeen = async (annotationId: string, anchor: AnchorMeta) => {
    await fetch(`${API_URL}/annotations/${annotationId}/anchor-as-last-seen`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(anchor)
    });
}

export const addReply = async (annotationId: string, text: string) => {
    await fetch(`${API_URL}/annotations/${annotationId}/replies`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text, by: 'you' })
    });
}

export const updateReply = async (annotationId: string, replyId: string, text: string) => {
    await fetch(`${API_URL}/annotations/${annotationId}/replies/${replyId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text })
    });
}

export const deleteReply = async (annotationId: string, replyId: string) => {
    await fetch(`${API_URL}/annotations/${annotationId}/replies/${replyId}`, {
        method: 'DELETE'
    });
}

export const setResolved = async (annotationId: string, resolved: boolean) => {
    await fetch(`${API_URL}/annotations/${annotationId}/resolved`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ resolved })
    });
}

export const updateAnnotations = async (annotations: Annotation[]) => {
    await fetch(`${API_URL}/annotations/`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(annotations)
    });
}

export const deleteAnnotation = async (annotationId: string) => {
    await fetch(`${API_URL}/annotations/${annotationId}`, {
        method: 'DELETE'
    });
}