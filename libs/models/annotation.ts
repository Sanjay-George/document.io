/**
 * Resilient anchor descriptor persisted alongside an annotation's `target`
 * selector. Structurally mirrors the companion's `AnchorMeta`
 * (companion/ui/src/utils/anchor.ts); kept independent so the server carries no
 * front-end dependency. Optional for backward compatibility with legacy notes.
 */
export interface AnchorMeta {
    selector: string;
    tag: string;
    id?: string;
    role?: string;
    ariaLabel?: string;
    text?: string;
    attributes?: Record<string, string>;
    context?: AncestorRef[];
    classes?: string[];
    textBefore?: string;
    textAfter?: string;
}

export interface AncestorRef {
    tag: string;
    id?: string;
    role?: string;
    ariaLabel?: string;
    testid?: string;
}

/** Where the code behind a note lives (absolute path for now). */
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
    created: Date;
}

export interface Annotation {
    id: string;
    title?: string;
    value: string;
    target: string;
    anchor?: AnchorMeta;
    /** The fingerprint from the last sure placement; null once re-anchored by hand. */
    anchorAsLastSeen?: AnchorMeta | null;
    source?: SourceRef;
    replies?: Reply[];
    resolved?: boolean;
    url: string;
    urlPattern?: string;
    documentationId: string;
    created: Date;
    updated: Date;
    type: 'page' | 'component';
    index: number;
}
