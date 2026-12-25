import { AnchorMeta } from '@/utils/anchor';

/** Where the code behind a note lives; written by the harness. */
export interface SourceRef {
    file: string;
    line?: number;
}

/** A message under a note, from you or from an agent over MCP. */
export interface Reply {
    id: string;
    text: string;
    by: 'you' | 'agent';
    /** The agent's name, from its MCP client. */
    client?: string;
    created: Date | string;
}

export interface Annotation {
    id?: string;
    /** Short heading shown on cards/popovers. Optional for legacy notes — the
     *  companion derives one from `value` when absent (see companion/adapter). */
    title?: string;
    value: string;
    target: string;
    /** Resilient anchor descriptor (selector + identity signals). Optional —
     *  legacy notes only have `target`, which stays the source of truth. */
    anchor?: AnchorMeta;
    /** The fingerprint from the last sure placement; null once re-anchored by hand. */
    anchorAsLastSeen?: AnchorMeta | null;
    source?: SourceRef;
    replies?: Reply[];
    resolved?: boolean;
    /** Page the note was captured on (origin-independent path, plus the host's
     *  own query params — matching still compares paths). */
    url: string;
    /** Optional glob that generalises which pages the note shows on: `*` is one
     *  segment, `**` is any number, and a `?k=v` suffix requires that param.
     *  When absent, the note matches `url`'s path exactly. See `pageMatches`. */
    urlPattern?: string;
    documentationId: string;
    created: Date;
    updated: Date;
    type: 'page' | 'component';
    comments?: string[];
    index: number,
}