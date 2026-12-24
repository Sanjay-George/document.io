import { getQuerySelector } from '@/utils';
import { MODAL_ROOT_ID } from '@/utils/constants';

/**
 * A resilient descriptor of the element a note is anchored to.
 *
 * A CSS selector alone is brittle: `div.ag-header-cell:nth-of-type(1)` can match
 * several elements and silently re-point a note at the wrong one when the DOM
 * shifts. `AnchorMeta` pairs that selector with identity signals (id, ARIA,
 * text, stable attributes) so resolution can *verify* a match and, when the
 * selector no longer resolves, *recover* by scoring nearby candidates.
 *
 * The `selector` mirrors the annotation's `target` field, so legacy notes that
 * only stored a selector keep working (see `resolveAnchoredElement`).
 */
export interface AnchorMeta {
    /** Primary CSS selector — same value stored in `Annotation.target`. */
    selector: string;
    /** Lowercased tag name, e.g. `button`. */
    tag: string;
    /** Element id, when present (strong identity signal). */
    id?: string;
    /** Explicit `role` attribute, when present. */
    role?: string;
    /** Accessible name from `aria-label` / `aria-labelledby`. */
    ariaLabel?: string;
    /** Normalised, truncated visible text. */
    text?: string;
    /** Stable, identifying attributes (test ids, name, placeholder, data-*, event handlers, …). */
    attributes?: Record<string, string>;
    /** Hand-written class names; generated and state classes are dropped. */
    classes?: string[];
    /** Page text just before the element, up to `TEXT_AROUND_MAX` characters. */
    textBefore?: string;
    /** Page text just after the element, up to `TEXT_AROUND_MAX` characters. */
    textAfter?: string;
    /**
     * Identifying ancestors (nearest-first), each carrying a strong signal. This
     * is what distinguishes two *visually identical* widgets that share the same
     * selector and text but live in different sections — e.g. the same card in
     * two tab panels: the panels differ by id / `role="tabpanel"` / accessible
     * name even when the cards inside them don't.
     */
    context?: AncestorRef[];
}

/** A compact, identity-bearing reference to an ancestor element. */
export interface AncestorRef {
    tag: string;
    id?: string;
    role?: string;
    ariaLabel?: string;
    /** `data-testid` / `data-test` / `data-cy`, whichever is present. */
    testid?: string;
}

/** Attributes stable enough to identify an element across DOM changes. */
const STABLE_ATTRS = [
    'data-testid', 'data-test', 'data-cy', 'data-id',
    'name', 'placeholder', 'title', 'alt', 'type', 'value', 'href', 'for',
];

/** Inline handlers and framework event bindings, which name the code they run. */
const HANDLER_ATTR = /^(on[a-z]+|ng-[a-z]+|x-on:.+|@.+|v-on:.+|hx-[a-z-]+|wire:.+)$/;
/** Class names a build tool generated (CSS modules, CSS-in-JS, scoped styles). */
const GENERATED_CLASS = /^(_|sc-|css-|jsx-|svelte-|makeStyles-|ng-tns-|ng-star-inserted$)/;
/** A 5+ character run mixing letters and digits, e.g. a hash like `x7f3a`. */
const HASH_LIKE_CLASS = /(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{5,}/i;
/** Classes that come and go with UI state, plus the companion's own. */
const STATE_CLASS = /^(active|selected|open|disabled|checked|hidden|show|focus(ed)?|hover|(is|has)-.+|ng-(touched|untouched|pristine|dirty|valid|invalid|pending)|document-io-.+)$/;
/** Text inside these is never page text. */
const NON_TEXT = `script, style, noscript, #${MODAL_ROOT_ID}`;

const TEXT_MAX = 120;
const TEXT_AROUND_MAX = 60;
/** Minimum score for a *recovered* match (selector no longer resolves). Tuned so
 *  a single strong signal — id, a test id, or exact text — is enough, but tag or
 *  role alone is not, to avoid re-anchoring onto an unrelated element. */
const MIN_RECOVERY_SCORE = 30;
/** Cap the fallback candidate pool so scoring stays cheap on large pages. */
const MAX_POOL = 500;
/** How many identifying ancestors to record for context disambiguation. */
const MAX_CONTEXT = 3;
/** Roles worth recording on an ancestor even without an id (sectioning-ish). */
const SECTION_ROLE = /^(tabpanel|tab|dialog|region|navigation|menu|group|form|search|complementary|main)$/;
const TESTID_ATTRS = ['data-testid', 'data-test', 'data-cy'];
/** Attribute names an app rarely reuses across unrelated elements (test ids,
 *  `name`, `for`, `data-id`) — strong enough to identify an element on their own.
 *  Anchored to whole names: a substring match wrongly promotes framework-generic
 *  attrs that merely *contain* these words — e.g. PrimeVue tags every button with
 *  `data-pc-name="button"` (a shared component type, not an identity), and `for`
 *  hides inside `data-format`/`platform` — which would re-anchor a note onto any
 *  lookalike sibling. */
const STRONG_ATTR = /^(data-)?test(-?id)?$|^(data-)?cy$|^data-id$|^name$|^for$/;

/** Collapse runs of whitespace and trim — makes text comparisons robust. */
function normalizeText(raw: string | null | undefined): string {
    return (raw ?? '').replace(/\s+/g, ' ').trim();
}

/** Accessible name: `aria-label`, else the text of `aria-labelledby` targets. */
function ariaLabelOf(el: HTMLElement): string | undefined {
    const direct = el.getAttribute('aria-label');
    if (direct && direct.trim()) return direct.trim();
    const labelledby = el.getAttribute('aria-labelledby');
    if (labelledby) {
        const text = labelledby
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent ?? '')
            .join(' ');
        const normalized = normalizeText(text);
        if (normalized) return normalized;
    }
    return undefined;
}

/** First present `data-testid` / `data-test` / `data-cy` value, if any. */
function testidOf(el: HTMLElement): string | undefined {
    for (const attr of TESTID_ATTRS) {
        const value = el.getAttribute(attr);
        if (value && value.trim()) return value.trim();
    }
    return undefined;
}

/** An ancestor descriptor, but only when the ancestor carries a strong signal. */
function strongAncestorRef(el: HTMLElement): AncestorRef | null {
    const id = el.id || undefined;
    const testid = testidOf(el);
    const ariaLabel = ariaLabelOf(el);
    const role = el.getAttribute('role') || undefined;
    // Skip anonymous wrappers — only ancestors we can actually re-identify help.
    if (!id && !testid && !ariaLabel && !(role && SECTION_ROLE.test(role))) return null;
    return { tag: el.tagName.toLowerCase(), id, role, ariaLabel, testid };
}

/** Nearest-first list of identifying ancestors, capped at `MAX_CONTEXT`. */
function buildContext(el: HTMLElement): AncestorRef[] {
    const refs: AncestorRef[] = [];
    let node = el.parentElement;
    while (node && node !== document.body && refs.length < MAX_CONTEXT) {
        const ref = strongAncestorRef(node);
        if (ref) refs.push(ref);
        node = node.parentElement;
    }
    return refs;
}

/** The element's class names, minus generated and state ones. */
function getHandWrittenClasses(el: HTMLElement): string[] {
    return Array.from(el.classList).filter(
        (name) => !GENERATED_CLASS.test(name) && !HASH_LIKE_CLASS.test(name) && !STATE_CLASS.test(name),
    );
}

/** Up to `TEXT_AROUND_MAX` characters of page text right before or after `el`. */
function collectTextAround(el: HTMLElement, side: 'before' | 'after'): string | undefined {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => (node.parentElement?.closest(NON_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    // Walking forward from the element's last descendant skips its own text.
    let start: Node = el;
    if (side === 'after') while (start.lastChild) start = start.lastChild;
    walker.currentNode = start;

    const parts: string[] = [];
    let length = 0;
    while (length < TEXT_AROUND_MAX) {
        const node = side === 'before' ? walker.previousNode() : walker.nextNode();
        if (!node) break;
        const text = normalizeText(node.textContent);
        if (!text) continue;
        if (side === 'before') parts.unshift(text);
        else parts.push(text);
        length += text.length + 1;
    }
    const text = parts.join(' ');
    const cut = side === 'before' ? text.slice(-TEXT_AROUND_MAX) : text.slice(0, TEXT_AROUND_MAX);
    return cut.trim() || undefined;
}

/** Capture a resilient anchor descriptor for `el` at annotation time. */
export function buildAnchor(el: HTMLElement): AnchorMeta {
    const attributes: Record<string, string> = {};
    for (const name of STABLE_ATTRS) {
        const value = el.getAttribute(name);
        if (value && value.trim()) attributes[name] = value.trim();
    }
    // Remaining data-* attributes are usually app-assigned identifiers; handlers name the code.
    for (const attr of Array.from(el.attributes)) {
        const kept = attr.name.startsWith('data-') || HANDLER_ATTR.test(attr.name);
        if (kept && attr.value.trim() && !(attr.name in attributes)) {
            attributes[attr.name] = attr.value.trim();
        }
    }

    const text = normalizeText(el.textContent);
    const context = buildContext(el);
    const classes = getHandWrittenClasses(el);

    return {
        selector: getQuerySelector(el),
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        role: el.getAttribute('role') || undefined,
        ariaLabel: ariaLabelOf(el),
        text: text ? text.slice(0, TEXT_MAX) : undefined,
        attributes: Object.keys(attributes).length ? attributes : undefined,
        context: context.length ? context : undefined,
        classes: classes.length ? classes : undefined,
        textBefore: collectTextAround(el, 'before'),
        textAfter: collectTextAround(el, 'after'),
    };
}

/** True when `el` sits inside an ancestor matching `ref`'s strongest signal. */
function ancestorMatches(el: HTMLElement, ref: AncestorRef): boolean {
    if (ref.id) return el.closest(`#${CSS.escape(ref.id)}`) !== null;
    if (ref.testid) {
        return TESTID_ATTRS.some((attr) => el.closest(`[${attr}="${CSS.escape(ref.testid!)}"]`) !== null);
    }
    // role (+ optional accessible name) — walk ancestors since it needs both.
    if (ref.role) {
        for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
            if (node.getAttribute('role') === ref.role && (!ref.ariaLabel || ariaLabelOf(node) === ref.ariaLabel)) {
                return true;
            }
        }
    }
    // Accessible name alone — a section labelled by aria-label with no id/role
    // (which strongAncestorRef records) still distinguishes twins by their panel.
    if (ref.ariaLabel && !ref.role) {
        for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
            if (ariaLabelOf(node) === ref.ariaLabel) return true;
        }
    }
    return false;
}

/**
 * Reward candidates whose surrounding structure matches the stored context.
 * This is what pulls resolution toward the right copy when the element itself is
 * indistinguishable from a twin elsewhere on the page (e.g. per-tab widgets).
 */
function scoreContext(el: HTMLElement, context?: AncestorRef[]): number {
    if (!context?.length) return 0;
    let score = 0;
    for (const ref of context) {
        if (ancestorMatches(el, ref)) score += ref.id || ref.testid ? 25 : 10;
    }
    return score;
}

/**
 * How well `el` matches the stored anchor. Higher is better; 0 means no shared
 * identity signal. Weights favour signals an app is least likely to reuse across
 * unrelated elements (ids, test ids, accessible names, exact text) plus the
 * element's surrounding context.
 */
function scoreCandidate(el: HTMLElement, anchor: AnchorMeta): number {
    let score = scoreContext(el, anchor.context);

    if (anchor.id && el.id === anchor.id) score += 100;

    if (anchor.attributes) {
        for (const [name, value] of Object.entries(anchor.attributes)) {
            if (el.getAttribute(name) === value) {
                // Test ids and names are near-unique; generic attrs (type) weaker.
                score += STRONG_ATTR.test(name) ? 40 : 15;
            }
        }
    }

    if (anchor.ariaLabel && ariaLabelOf(el) === anchor.ariaLabel) score += 40;

    if (anchor.text) {
        const text = normalizeText(el.textContent).slice(0, TEXT_MAX);
        if (text === anchor.text) score += 30;
        else if (text && (text.startsWith(anchor.text) || anchor.text.startsWith(text))) score += 12;
    }

    if (anchor.role && el.getAttribute('role') === anchor.role) score += 8;
    if (el.tagName.toLowerCase() === anchor.tag) score += 5;

    return score;
}

/** Best-scoring element at or above `minScore`; ties resolve to the first. */
function bestByScore(candidates: HTMLElement[], anchor: AnchorMeta, minScore = 0): HTMLElement | null {
    let best: HTMLElement | null = null;
    let bestScore = minScore - 1;
    for (const el of candidates) {
        const score = scoreCandidate(el, anchor);
        if (score > bestScore) {
            best = el;
            bestScore = score;
        }
    }
    return bestScore >= minScore ? best : null;
}

/** Safe `querySelectorAll` — malformed selectors yield an empty list, not a throw. */
function queryAll(selector: string): HTMLElement[] {
    try {
        return Array.from(document.querySelectorAll<HTMLElement>(selector));
    } catch {
        return [];
    }
}

/**
 * Gather a candidate pool from the anchor's strongest identity signals, used
 * only when the primary selector resolves to nothing. Prefers narrow queries
 * (id, test ids) and falls back to tag/role, capped for performance.
 */
function gatherCandidates(anchor: AnchorMeta): HTMLElement[] {
    const found = new Set<HTMLElement>();
    const add = (els: HTMLElement[]) => els.forEach((el) => found.add(el));

    if (anchor.id) add(queryAll(`#${CSS.escape(anchor.id)}`));
    if (anchor.attributes) {
        for (const [name, value] of Object.entries(anchor.attributes)) {
            add(queryAll(`[${name}="${CSS.escape(value)}"]`));
        }
    }
    // Only widen to tag/role scans when narrow signals found nothing, to stay cheap.
    if (found.size === 0) {
        if (anchor.role) add(queryAll(`[role="${CSS.escape(anchor.role)}"]`));
        if (anchor.tag) add(queryAll(anchor.tag));
    }
    return Array.from(found).slice(0, MAX_POOL);
}

/** Whether the anchor carries a signal worth verifying against — one an app
 *  rarely shares across unrelated elements (id, accessible name, exact text, or
 *  a strong attr). When it has none, there's nothing to catch a rotted selector
 *  with, so we keep trusting the selector. */
function hasDiscriminatingIdentity(anchor: AnchorMeta): boolean {
    return Boolean(
        anchor.id ||
        anchor.ariaLabel ||
        anchor.text ||
        (anchor.attributes && Object.keys(anchor.attributes).some((name) => STRONG_ATTR.test(name)))
    );
}

/**
 * True when `el` corroborates at least one of the anchor's discriminating
 * signals. Used to reject a selector match that landed on a lookalike sibling
 * after the real target was removed (a class/`nth-of-type` selector rotting).
 * Text is matched exactly or by prefix, so minor label edits/truncation still
 * corroborate (e.g. `"Start Analysis"` ↔ `"Start Analysis (beta)"`).
 */
function sharesDiscriminatingSignal(el: HTMLElement, anchor: AnchorMeta): boolean {
    if (sharesExactSignal(el, anchor)) return true;
    if (!anchor.text) return false;
    const text = normalizeText(el.textContent).slice(0, TEXT_MAX);
    return Boolean(text) && (text.startsWith(anchor.text) || anchor.text.startsWith(text));
}

/** True when `el` has the anchor's exact id, accessible name, strong attribute or full text. */
function sharesExactSignal(el: HTMLElement, anchor: AnchorMeta): boolean {
    if (anchor.id && el.id === anchor.id) return true;
    if (anchor.ariaLabel && ariaLabelOf(el) === anchor.ariaLabel) return true;
    if (anchor.attributes) {
        for (const [name, value] of Object.entries(anchor.attributes)) {
            if (STRONG_ATTR.test(name) && el.getAttribute(name) === value) return true;
        }
    }
    return Boolean(anchor.text) && normalizeText(el.textContent).slice(0, TEXT_MAX) === anchor.text;
}

/**
 * Resolve the element a note points at, robustly.
 *
 * 1. Selector still resolves → use the best match that corroborates the anchor's
 *    discriminating identity (id / accessible name / strong attr / text). A bare
 *    CSS selector is a liar: a class/`nth-of-type` selector can rot onto a
 *    lookalike sibling once the real target is removed, so we never trust it
 *    alone when we stored something to verify against.
 * 2. Nothing corroborates (or the selector matches none) → recover by scoring
 *    candidates gathered from the anchor's identity signals, accepting only a
 *    confident match (`MIN_RECOVERY_SCORE`); otherwise `null` → note is "broken".
 *
 * The identity gate applies to *both* paths: `context`/`tag`/`role` are shared by
 * siblings and can't tell a target from its neighbour, so an element must share
 * an element-specific signal before it can be adopted. Anchors with no
 * discriminating identity keep plain selector-trust behaviour (there's nothing to
 * verify), as do legacy notes without `anchor`.
 */
export function resolveAnchoredElement(target: string, anchor?: AnchorMeta): HTMLElement | null {
    const candidates = queryAll(target);

    if (!anchor) return candidates[0] ?? null;

    // Only elements that corroborate an element-specific signal may be adopted —
    // context/tag alone can't distinguish the target from a sibling the selector
    // rotted onto, and they can reach MIN_RECOVERY_SCORE on their own.
    const gate = hasDiscriminatingIdentity(anchor)
        ? (els: HTMLElement[]) => els.filter((el) => sharesDiscriminatingSignal(el, anchor))
        : (els: HTMLElement[]) => els;

    const direct = gate(candidates);
    // bestByScore only returns null for an empty list, which direct.length excludes.
    if (direct.length) return bestByScore(direct, anchor);

    return bestByScore(gate(gatherCandidates(anchor)), anchor, MIN_RECOVERY_SCORE);
}

/** The one element that fits both `target` and the anchor's description; null when none or several do. */
function findOnlyFit(target: string, anchor?: AnchorMeta): HTMLElement | null {
    if (!anchor || !hasDiscriminatingIdentity(anchor)) return null;
    const fits = queryAll(target).filter((el) => sharesExactSignal(el, anchor));
    return fits.length === 1 ? fits[0] : null;
}

/** Resolve a note from its last-seen fingerprint, falling back to the one it was pinned with. */
export function resolveNoteElement(target: string, anchor?: AnchorMeta, anchorAsLastSeen?: AnchorMeta | null): HTMLElement | null {
    return (anchorAsLastSeen && resolveAnchoredElement(anchorAsLastSeen.selector, anchorAsLastSeen)) || resolveAnchoredElement(target, anchor);
}

/** A note's element only when exactly one element fits exactly; never a scored recovery. */
export function findSureElement(target: string, anchor?: AnchorMeta, anchorAsLastSeen?: AnchorMeta | null): HTMLElement | null {
    return (anchorAsLastSeen && findOnlyFit(anchorAsLastSeen.selector, anchorAsLastSeen)) || findOnlyFit(target, anchor);
}
