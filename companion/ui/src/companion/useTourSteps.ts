import { useEffect, useState } from 'react';
import { Note, TourStep } from '@/companion/types';
import { capturePageUrl, safeUrl, toRelativeUrl } from '@/companion/helpers';

/** Kept for the tab, so a tour goes on after a page load. */
type Progress = {
    /** Opens once its element is on the page. */
    waitingId?: string;
    /** Where notes on a `*` page were last opened, by note id. */
    visited: Record<string, string>;
};

const STORAGE_KEY = 'docio:tour';
/** How long a page may take to render the element of a note it was opened for. */
const ELEMENT_TIMEOUT = 3000;

function readProgress(): Progress {
    try {
        return { visited: {}, ...JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}') };
    } catch {
        return { visited: {} };
    }
}

/**
 * Steps through the notes in order, across pages.
 * @param openNote Opens a note on this page: in the popover, or in the panel when its element is missing.
 */
export function useTourSteps(
    notes: Note[],
    selectedId: string | null,
    openNote: (id: string, place: 'panel' | 'popover') => void,
) {
    const [progress, setProgress] = useState(readProgress);
    const save = (changes: Partial<Progress>) => {
        const next = { ...readProgress(), ...changes };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setProgress(next);
    };
    const stopWaiting = () => save({ waitingId: undefined });

    const isOnPage = (note: Note) => note.onPage !== false;
    /** Null for a `*` page that wasn't opened yet. */
    const getAddress = (note: Note) => (note.url.includes('*') ? progress.visited[note.id] ?? null : note.url);
    /** A `*` address stays whole, as its `*` can be in the query. */
    const describeAddress = (note: Note) => {
        const address = getAddress(note);
        return address ? toRelativeUrl(address) : note.url;
    };

    const goToNote = (id: string) => {
        const note = notes.find((n) => n.id === id);
        if (!note) return;
        if (isOnPage(note)) {
            stopWaiting();
            return openNote(id, 'popover');
        }

        const address = getAddress(note);
        // Never follow javascript:/data: URLs that could ride in on stored note data.
        const target = address && safeUrl(address, { protocols: ['http:', 'https:'] });
        if (address && !target) return;
        save({ waitingId: id });
        if (target) window.location.assign(target);
    };

    const waiting = notes.find((n) => n.id === progress.waitingId);
    useEffect(() => {
        if (!waiting || !isOnPage(waiting)) return;
        const open = (place: 'panel' | 'popover') => {
            stopWaiting();
            openNote(waiting.id, place);
        };
        if (!waiting.broken) return open('popover');
        const timer = setTimeout(() => open('panel'), ELEMENT_TIMEOUT);
        return () => clearTimeout(timer);
        // eslint-disable-next-line
    }, [waiting?.id, waiting?.onPage, waiting?.broken]);

    const selected = notes.find((n) => n.id === selectedId);
    const visitedId = selected && isOnPage(selected) && selected.url.includes('*') ? selected.id : null;
    useEffect(() => {
        if (visitedId) save({ visited: { ...readProgress().visited, [visitedId]: capturePageUrl() } });
    }, [visitedId]);

    const buildStep = (note?: Note): TourStep | null => {
        if (!note) return null;
        return {
            title: note.title,
            page: isOnPage(note) ? undefined : describeAddress(note),
            onGo: () => goToNote(note.id),
        };
    };
    // A note whose element is missing here has nowhere to open.
    const steps = notes.filter((n) => !(isOnPage(n) && n.broken));
    const index = steps.findIndex((n) => n.id === selectedId);

    return {
        previousStep: index < 0 ? null : buildStep(steps[index - 1]),
        nextStep: index < 0 ? null : buildStep(steps[index + 1]),
        /** The note to open once its page is, and where that is. */
        waiting: waiting && !isOnPage(waiting) ? { n: waiting.n, url: describeAddress(waiting), hasAddress: !!getAddress(waiting) } : null,
        goToNote,
        stopWaiting,
    };
}
