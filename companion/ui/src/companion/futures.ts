import { AnchorMeta, AnchorScope, resolveAnchoredElement } from '@/utils/anchor';

/**
 * "What happens to this note when the page changes?" — answered by running the
 * real resolver against mutated copies of the real page.
 *
 * The companion lives inside the host page, so a plausible future is just a
 * `cloneNode(true)` with one thing changed. That turns the anchoring question
 * from a prediction the user can't make ("will this id survive?") into a
 * judgement they can ("does this still land on the right thing?").
 */

/** A page change worth asking about. */
export type FutureKind =
    /** control — the page as it is today */
    | 'none'
    /** the element's copy is edited */
    | 'text'
    /** the section around it loses the name it was identified by */
    | 'context'
    /** the element is moved elsewhere in the page */
    | 'move';

export type FutureOutcome =
    /** lands on the element the note was made on */
    | 'found'
    /** lands on a different element — the worst case, and a silent one */
    | 'wrong'
    /** finds nothing, so the note shows as broken */
    | 'breaks';

export type Future = { kind: FutureKind; label: string; outcome: FutureOutcome };

const LABEL: Record<FutureKind, string> = {
    none: 'Nothing changes',
    text: 'The text is rewritten',
    context: 'The section is renamed',
    move: 'The element moves',
};

/** Attributes that make an ancestor identifiable — what a rename takes away. */
const NAMING_ATTRS = ['id', 'data-testid', 'data-test', 'data-cy', 'aria-label', 'role'];

/** Marks the anchored element so its copy is findable after a clone. Removed
 *  from the live element immediately, so the host page is never left altered. */
const PROBE = 'data-docio-probe';

function cloneWithProbe(root: HTMLElement, el: HTMLElement): { clone: HTMLElement; probe: HTMLElement } | null {
    el.setAttribute(PROBE, '');
    let clone: HTMLElement;
    try {
        clone = root.cloneNode(true) as HTMLElement;
    } finally {
        el.removeAttribute(PROBE);
    }
    const probe = clone.hasAttribute(PROBE) ? clone : clone.querySelector<HTMLElement>(`[${PROBE}]`);
    probe?.removeAttribute(PROBE);
    return probe ? { clone, probe } : null;
}

/** The nearest ancestor carrying a name the anchor could have been keyed to. */
function namedAncestor(probe: HTMLElement, clone: HTMLElement): HTMLElement | null {
    for (let node = probe.parentElement; node; node = node.parentElement) {
        if (NAMING_ATTRS.some((attr) => node!.hasAttribute(attr))) return node;
        if (node === clone) break;
    }
    return null;
}

/** Apply one page change to a clone. Returns false when it doesn't apply here —
 *  a future nothing can trigger isn't worth showing. */
function perturb(kind: FutureKind, probe: HTMLElement, clone: HTMLElement): boolean {
    switch (kind) {
        case 'none':
            return true;
        case 'text':
            if (!probe.textContent?.trim()) return false;
            probe.textContent = 'Rewritten copy';
            return true;
        case 'context': {
            const ancestor = namedAncestor(probe, clone);
            if (!ancestor) return false;
            NAMING_ATTRS.forEach((attr) => ancestor.removeAttribute(attr));
            return true;
        }
        case 'move':
            if (probe.parentElement === clone || !probe.parentElement) return false;
            clone.appendChild(probe);
            return true;
    }
}

const KINDS: FutureKind[] = ['none', 'text', 'context', 'move'];

/**
 * How the note fares under each plausible change to `root`.
 *
 * `el` is the element the note is on *now* — ground truth, so an outcome can
 * tell landing on the right element apart from landing on a convincing
 * lookalike. Futures that can't happen to this element are left out.
 */
export function anchorFutures(
    target: string,
    anchor: AnchorMeta,
    scope: AnchorScope,
    el: HTMLElement,
    root: HTMLElement,
): Future[] {
    const futures: Future[] = [];
    for (const kind of KINDS) {
        const cloned = cloneWithProbe(root, el);
        if (!cloned || !perturb(kind, cloned.probe, cloned.clone)) continue;
        const found = resolveAnchoredElement(target, anchor, scope, cloned.clone);
        futures.push({
            kind,
            label: LABEL[kind],
            outcome: !found ? 'breaks' : found === cloned.probe ? 'found' : 'wrong',
        });
    }
    return futures;
}
