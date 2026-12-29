import { AnchorMeta } from '@/utils/anchor';
import { Reply, SourceRef } from '@/models/annotations';

/**
 * Types for the document.io in-context annotation companion.
 * Mirrors the state model documented in design/README.md.
 */

/**
 * A note is anchored either to a single element or to the whole page/URL.
 * Values match the persisted `Annotation.type` so the view-model maps 1:1.
 */
export type NoteType = 'component' | 'page';

/** Read (view) or Annotate (edit). */
export type Mode = 'view' | 'edit';

/** Scope filter for the note list. */
export type Tab = 'page' | 'all';

/** Toast tone — success is auto-dismissed, warn persists until state changes. */
export type Tone = 'ok' | 'warn';

/** A popover size the user dragged to, in px. */
export type PopoverSize = { width: number; height: number };

/** Where a popover's top-left corner sits in the viewport, in px. */
export type PopoverPosition = { left: number; top: number };

/** Which side of the target element a popover is rendered on. */
export type Placement = 'above' | 'below';

export interface Note {
    id: string;
    /** 1-based display number shown in badges and the number circle. */
    n: number;
    type: NoteType;
    /** CSS selector the note is anchored to (empty for whole-page notes). */
    selector: string;
    /** Describes the element and how to find it again. */
    anchor?: AnchorMeta;
    /** Page URL/path the note was captured on. */
    url: string;
    title: string;
    /** Markdown body. */
    body: string;
    /** Code behind the note; shown as a link that opens the editor. */
    source?: SourceRef;
    replies?: NoteReply[];
    resolved?: boolean;
    /** False when the note belongs to a different page than the one shown. */
    onPage?: boolean;
    /** True when the anchored element can no longer be found (stale). */
    broken?: boolean;
}

/** Where Previous or Next leads. */
export interface TourStep {
    title: string;
    /** Shown on the button, e.g. "On this page" or "Opens /stock". */
    place: string;
    leavesPage: boolean;
    onGo: () => void;
}

/** A reply under a note, ready to show. */
export interface NoteReply {
    id: string;
    by: Reply['by'];
    /** "You", or the agent's name. */
    author: string;
    text: string;
    created: Date | string;
}

/** A documentation the panel can switch to, with how many of its notes are on this page. */
export interface SiteDocumentation {
    id: string;
    title: string;
    projectTitle?: string;
    notesHere: number;
}

/** What the panel needs to list this site's documentations and switch between them. */
export interface DocumentationChoice {
    documentations: SiteDocumentation[];
    /** The documentation shown now, if any. */
    currentId?: string | null;
    onPick: (id: string) => void;
    /** Shown in the list's labels, e.g. 127.0.0.1:8000. */
    site: string;
    loadFailed?: boolean;
}

/** The in-progress note being written in the composer. */
export interface Draft {
    type: NoteType;
    selector: string;
    /** Anchor descriptor captured at pick time; carried through save. */
    anchor?: AnchorMeta;
    /** Offered instead when the picked element can't be found again. */
    parentAnchor?: AnchorMeta;
    url: string;
    /** Optional page glob (`*`/`**`); when absent the note matches `url` exactly. */
    urlPattern?: string;
    title: string;
    body: string;
}
