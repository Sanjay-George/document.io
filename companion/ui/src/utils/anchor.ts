import { getQuerySelector } from '@/utils';
import { MODAL_ROOT_ID } from '@/utils/constants';

/**
 * What a note stores about its element. `match` places the note; the rest
 * describes the element to the harness, and places notes that have no `match`.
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
    /** Identifying ancestors, nearest first. */
    context?: AncestorRef[];
    /** How to find the element again; null when it couldn't be told apart, absent on old and harness notes. */
    match?: AnchorMatch | null;
}

/** Everything that has to fit for an element to be the pinned one. */
export type AnchorMatch =
    /** Selector for a test id or real id that only this element had. */
    | { idSelector: string }
    | LookAlikes & {
        surroundings?: Surroundings;
        /** How far the pinned box is above the innermost element with its name. */
        levelsUp?: number;
    };

/** Elements with the same tag and name in the same labelled section. */
interface LookAlikes {
    tag: string;
    name: string;
    section: string;
    compare: Compare;
}

/** How much of the text counts: its first two pieces, all of it, or all of it with its numbers. */
type Compare = 'start' | 'whole' | 'exact';

/** First texts of the box `levels` up, which tell the element from its look-alikes. */
interface Surroundings {
    levels: number;
    exactNumbers: boolean;
    text: string;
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
/** A 5+ character run with a digit before a letter, e.g. `x7f3a` but not `step2`. */
const HASH_LIKE_CLASS = /(?=[a-z0-9]*\d[a-z])[a-z0-9]{5,}/i;
/** Classes that come and go with UI state, plus the companion's own. */
const STATE_CLASS = /^(active|selected|open|disabled|checked|hidden|show|focus(ed)?|hover|(is|has)-.+|ng-(touched|untouched|pristine|dirty|valid|invalid|pending)|document-io-.+)$/;
/** Text inside these is never page text. */
const NON_TEXT = `script, style, noscript, #${MODAL_ROOT_ID}`;

const TEXT_MAX = 120;
const TEXT_AROUND_MAX = 60;
/** Limit for the markup that names an element without any text. */
const MARKUP_MAX = 300;
/** How many identifying ancestors to record for context disambiguation. */
const MAX_CONTEXT = 3;
/** Roles worth recording on an ancestor even without an id (sectioning-ish). */
const SECTION_ROLE = /^(tabpanel|tab|dialog|region|navigation|menu|group|form|search|complementary|main)$/;
const TESTID_ATTRS = ['data-testid', 'data-test', 'data-cy'];
/** An id made only of words (`btnSave`); generated ones like `pv_id_4` move between elements. */
const REAL_ID = /^[a-z]{2,}([-_][a-z]{2,})*$/i;
/** A target that is just an id or test id. */
const ID_TARGET = /^(#[\w-]+|\[(id|data-testid|data-test|data-cy)=[^\]]+\])$/;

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

function createPageTextWalker(root: Node): TreeWalker {
    return document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => (node.parentElement?.closest(NON_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
}

/** Up to `TEXT_AROUND_MAX` characters of page text right before or after `el`. */
function collectTextAround(el: HTMLElement, side: 'before' | 'after'): string | undefined {
    const walker = createPageTextWalker(document.body);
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

/** Describe `el` as it is on the page now. */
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

const maskNumbers = (text: string) => text.replace(/\d+([.,:]\d+)*/g, '#');

/** Safe `querySelectorAll`: a malformed selector finds nothing instead of throwing. */
function queryAll(selector: string): HTMLElement[] {
    try {
        return Array.from(document.querySelectorAll<HTMLElement>(selector));
    } catch {
        return [];
    }
}

/** Drop elements that wrap another one; in document order that one comes right after. */
function keepInnermost(elements: HTMLElement[]): HTMLElement[] {
    return elements.filter((el, i) => !el.contains(elements[i + 1] ?? null));
}

/** The first two texts inside `root` that `accepts` lets through. */
function getFirstTexts(root: Element, accepts: (text: string, node: Node) => boolean = Boolean): string {
    const walker = createPageTextWalker(root);
    const texts: string[] = [];
    while (texts.length < 2 && walker.nextNode()) {
        const text = normalizeText(walker.currentNode.textContent);
        if (text && accepts(text, walker.currentNode)) texts.push(text);
    }
    return texts.join(' · ');
}

/** Selector for the element's test id or real id, else ''. */
function getIdSelector(el: Element): string {
    const attr = TESTID_ATTRS.find((name) => el.getAttribute(name));
    if (attr) return `[${attr}="${CSS.escape(el.getAttribute(attr)!)}"]`;
    return REAL_ID.test(el.id) ? `#${el.id}` : '';
}

/** The nearest ancestor with an id or an accessible name, else ''. */
function getSection(el: HTMLElement): string {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
        const name = getIdSelector(node) || ariaLabelOf(node);
        if (name) return maskNumbers(name);
    }
    return '';
}

/** What the element is called: label, text and `name`; its markup when it has none of them. */
function getName(el: HTMLElement, compare: Compare): string {
    const attribute = (name: string) => normalizeText(el.getAttribute(name));
    const label = ariaLabelOf(el) || attribute('title') || attribute('alt') || attribute('placeholder');
    const text = compare === 'start' ? getFirstTexts(el) : normalizeText(el.textContent);
    const parts = [label, text, attribute('name')].map((part) =>
        (compare === 'exact' ? part : maskNumbers(part)).slice(0, TEXT_MAX),
    );
    if (parts.some(Boolean)) return parts.join('|');
    return maskNumbers(normalizeText(el.innerHTML || el.getAttribute('class'))).slice(0, MARKUP_MAX);
}

function findLookAlikes({ tag, name, section, compare }: LookAlikes): HTMLElement[] {
    return keepInnermost(queryAll(tag).filter((el) => getName(el, compare) === name && getSection(el) === section));
}

function getAncestor(el: HTMLElement, levels: number): HTMLElement | null {
    let node: HTMLElement | null = el;
    for (let i = 0; i < levels && node; i++) node = node.parentElement;
    return node;
}

/** First two texts with letters in the box `levels` up, leaving out the element's own. */
function getSurroundingText(el: HTMLElement, { levels, exactNumbers }: Omit<Surroundings, 'text'>): string {
    const box = getAncestor(el, levels);
    if (!box) return '';
    const text = getFirstTexts(box, (t, node) => /\p{L}/u.test(t) && !el.contains(node));
    return exactNumbers ? text : maskNumbers(text);
}

/** The nearest box around `el` whose text no box around a look-alike shares. */
function findSurroundings(el: HTMLElement, lookAlikes: HTMLElement[]): Surroundings | undefined {
    const others = lookAlikes.filter((other) => other !== el);
    for (const exactNumbers of [false, true]) {
        let box = el.parentElement;
        for (let levels = 1; box && !others.some((other) => box!.contains(other)); levels++) {
            const text = getSurroundingText(el, { levels, exactNumbers });
            if (text && others.every((other) => getSurroundingText(other, { levels, exactNumbers }) !== text)) {
                return { levels, exactNumbers, text };
            }
            box = box.parentElement;
        }
    }
}

/** Store as little as it takes to be the only fit; null when nothing sets `el` apart. */
function buildMatch(el: HTMLElement): AnchorMatch | null {
    const idSelector = getIdSelector(el);
    if (idSelector && queryAll(idSelector).length === 1) return { idSelector };

    const section = getSection(el);
    for (const compare of ['start', 'whole', 'exact'] as const) {
        const own = { tag: el.tagName.toLowerCase(), name: getName(el, compare), section, compare };
        const lookAlikes = findLookAlikes(own);
        // A box can share its name with its heading row; the search finds only the innermost.
        const inner = lookAlikes.find((other) => el.contains(other));
        if (!inner) return null;
        let levelsUp = 0;
        while (getAncestor(inner, levelsUp) !== el) levelsUp++;
        if (lookAlikes.length === 1) return { ...own, levelsUp };
        const surroundings = findSurroundings(inner, lookAlikes);
        if (surroundings) return { ...own, levelsUp, surroundings };
    }
    return null;
}

/** Describe `el` and how to find it again, for a note pinned by hand. */
export function pinElement(el: HTMLElement): AnchorMeta {
    return { ...buildAnchor(el), match: buildMatch(el) };
}

/** The nearest ancestor that can be found again, pinned. */
export function pinNearestParent(el: HTMLElement): AnchorMeta | undefined {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
        const anchor = pinElement(node);
        if (anchor.match) return anchor;
    }
}

/** Matches of `target` with the described text and label; an id decides alone. */
function findDescribed(target: string, anchor?: AnchorMeta): HTMLElement[] {
    const matches = queryAll(target);
    if (!anchor || ID_TARGET.test(target)) return matches;
    const normalize = (text: string) => maskNumbers(normalizeText(text).slice(0, TEXT_MAX).trim());
    return keepInnermost(matches.filter((el) =>
        (!anchor.text || normalize(el.textContent ?? '') === normalize(anchor.text)) &&
        (!anchor.ariaLabel || ariaLabelOf(el) === anchor.ariaLabel),
    ));
}

/** The element a note belongs to: the only one that fits, else null. */
export function findElement(target: string, anchor?: AnchorMeta): HTMLElement | null {
    const match = anchor?.match;
    if (match === null) return null;

    let fits: HTMLElement[];
    let levelsUp = 0;
    if (!match) fits = findDescribed(target, anchor);
    else if ('idSelector' in match) fits = queryAll(match.idSelector);
    else {
        levelsUp = match.levelsUp ?? 0;
        fits = findLookAlikes(match).filter((el) =>
            !match.surroundings || getSurroundingText(el, match.surroundings) === match.surroundings.text,
        );
    }
    return fits.length === 1 ? getAncestor(fits[0], levelsUp) : null;
}

/** Where a lost note may belong: elements with the same name, else the one at its saved spot. */
export function findCandidates(target: string, anchor?: AnchorMeta): HTMLElement[] {
    const match = anchor?.match;
    const sameName = match && 'name' in match ? findLookAlikes(match) : findDescribed(target, anchor);
    if (sameName.length) return sameName;
    const atSavedSpot = queryAll(target);
    return atSavedSpot.length === 1 ? atSavedSpot : [];
}

/** Attributes `findElement` reads, apart from `class`, which changes on every hover. */
const MATCHED_ATTRS = ['id', ...TESTID_ATTRS, 'aria-label', 'aria-labelledby', 'title', 'alt', 'placeholder', 'name'];
const SEARCH_INTERVAL = 150;

/** Call `onChange` when elements may have moved, at most every `SEARCH_INTERVAL` ms. Returns a stop function. */
export function watchPage(onChange: () => void): () => void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver(() => {
        timer ??= setTimeout(() => {
            timer = undefined;
            onChange();
        }, SEARCH_INTERVAL);
    });
    // Apps reuse rows when sorting or paging, so only their text or labels may change.
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: MATCHED_ATTRS });
    return () => {
        observer.disconnect();
        clearTimeout(timer);
    };
}
